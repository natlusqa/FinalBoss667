import uuid
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_user, get_db
from app.core.permissions import OrgRole
from app.models.org import Organization
from app.models.role import ActionApproval, Role, UserRole
from app.models.user import User
from app.schemas.role import ApprovalAction, ApprovalCreate, ApprovalResponse
from app.services.approval_service import (
    create_approval_request,
    determine_approver,
    execute_approved_action,
    process_approval,
)
from app.utils.audit import audit_log

router = APIRouter(tags=["approvals"])


async def _get_org_or_404(db: AsyncSession, org_id: uuid.UUID) -> Organization:
    stmt = select(Organization).where(Organization.id == org_id)
    result = await db.execute(stmt)
    org = result.scalar_one_or_none()
    if org is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Organization not found")
    return org


async def _get_user_role_name(
    db: AsyncSession, user_id: uuid.UUID, org_id: uuid.UUID
) -> str | None:
    stmt = (
        select(Role.name)
        .join(UserRole, UserRole.role_id == Role.id)
        .where(UserRole.user_id == user_id, UserRole.company_id == org_id)
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()



def _validate_approval_request(body: ApprovalCreate) -> None:
    """Validate approval payload so HR/Admin actions can't bypass required fields."""
    actions_requiring_target = {"hire", "fire", "move_department", "change_position", "change_role"}
    if body.action_type in actions_requiring_target and body.target_user_id is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "target_user_id is required for this action",
        )

    payload = body.payload or {}

    if body.action_type == "move_department":
        department = payload.get("department")
        if not isinstance(department, str) or not department.strip():
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "move_department requires payload.department",
            )

    if body.action_type == "change_position":
        position = payload.get("position")
        if not isinstance(position, str) or not position.strip():
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "change_position requires payload.position",
            )

    if body.action_type == "change_role":
        role_name = payload.get("role")
        if not isinstance(role_name, str) or not role_name.strip():
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "change_role requires payload.role",
            )
        if role_name == OrgRole.FOUNDER.value:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "Founder role cannot be reassigned via approval flow",
            )


@router.get("/orgs/{org_id}/approvals", response_model=list[ApprovalResponse])
async def list_approvals(
    org_id: uuid.UUID,
    status_filter: str | None = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """List approval requests for the org.
    CEO/Founder see all. HR sees own requests."""
    await _get_org_or_404(db, org_id)

    role_name = await _get_user_role_name(db, current_user.id, org_id)
    is_platform_admin = current_user.is_superadmin or current_user.platform_role == "superadmin"

    if role_name is None and not is_platform_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No role in this organization")

    stmt = select(ActionApproval).where(ActionApproval.org_id == org_id)

    # HR can only see their own approval requests
    if role_name == OrgRole.HR.value:
        stmt = stmt.where(ActionApproval.requester_id == current_user.id)

    if status_filter:
        stmt = stmt.where(ActionApproval.status == status_filter)

    stmt = stmt.order_by(ActionApproval.created_at.desc())
    result = await db.execute(stmt)
    approvals = result.scalars().all()

    # Enrich with user names
    user_ids: set[uuid.UUID] = set()
    for a in approvals:
        user_ids.add(a.requester_id)
        if a.target_user_id:
            user_ids.add(a.target_user_id)

    users_map: dict[uuid.UUID, User] = {}
    if user_ids:
        users_stmt = select(User).where(User.id.in_(user_ids))
        users_result = await db.execute(users_stmt)
        for u in users_result.scalars().all():
            users_map[u.id] = u

    enriched: list[ApprovalResponse] = []
    for a in approvals:
        resp = ApprovalResponse.model_validate(a)
        requester = users_map.get(a.requester_id)
        if requester:
            resp.requester_name = requester.full_name
            resp.requester_email = requester.email
        if a.target_user_id:
            target = users_map.get(a.target_user_id)
            if target:
                resp.target_user_name = target.full_name
                resp.target_user_email = target.email
        enriched.append(resp)

    return enriched


@router.post(
    "/orgs/{org_id}/approvals",
    response_model=ApprovalResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_approval(
    org_id: uuid.UUID,
    body: ApprovalCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Create an approval request. HR/Admin actions that need confirmation."""
    await _get_org_or_404(db, org_id)

    role_name = await _get_user_role_name(db, current_user.id, org_id)
    if role_name is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No role in this organization")

    # Only HR and Admin create approval requests; Founder/CEO can act directly
    if role_name not in [OrgRole.HR.value, OrgRole.ADMIN.value]:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            "Only HR and Admin roles require approval for actions",
        )

    valid_actions = {"hire", "fire", "move_department", "change_position", "change_role"}
    if body.action_type not in valid_actions:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Invalid action type. Must be one of: {valid_actions}",
        )

    _validate_approval_request(body)

    approver_role = await determine_approver(db, org_id)

    approval = await create_approval_request(
        db=db,
        org_id=org_id,
        action_type=body.action_type,
        target_user_id=body.target_user_id,
        payload=body.payload,
        requester_id=current_user.id,
        approver_role=approver_role,
    )

    audit_log(
        "approval_create",
        user_id=str(current_user.id),
        details={
            "org_id": str(org_id),
            "action_type": body.action_type,
            "approval_id": str(approval.id),
            "approver_role": approver_role,
        },
    )

    return approval


@router.post("/orgs/{org_id}/approvals/{approval_id}/approve", response_model=ApprovalResponse)
async def approve_action(
    org_id: uuid.UUID,
    approval_id: uuid.UUID,
    body: ApprovalAction | None = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Approve a pending action. Only the designated approver role (CEO or Founder) can approve."""
    await _get_org_or_404(db, org_id)

    role_name = await _get_user_role_name(db, current_user.id, org_id)
    is_platform_admin = current_user.is_superadmin or current_user.platform_role == "superadmin"

    # Load the approval
    stmt = select(ActionApproval).where(
        ActionApproval.id == approval_id,
        ActionApproval.org_id == org_id,
    )
    result = await db.execute(stmt)
    approval = result.scalar_one_or_none()
    if approval is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Approval request not found")

    if approval.status != "pending":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Approval is no longer pending")

    # Prevent requester from approving/rejecting their own request.
    if approval.requester_id == current_user.id:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Requester cannot approve their own approval request",
        )

    # Check that the approver has the right role
    if not is_platform_admin:
        if role_name != approval.approver_role:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                f"Only {approval.approver_role} can approve this action",
            )

    comment = body.comment if body else None
    approval = await process_approval(
        db=db,
        approval=approval,
        action="approve",
        approver=current_user,
        comment=comment,
    )

    # Execute the approved action
    await execute_approved_action(db, approval)

    audit_log(
        "approval_approve",
        user_id=str(current_user.id),
        details={
            "org_id": str(org_id),
            "approval_id": str(approval_id),
            "action_type": approval.action_type,
        },
    )

    return approval


@router.post("/orgs/{org_id}/approvals/{approval_id}/reject", response_model=ApprovalResponse)
async def reject_action(
    org_id: uuid.UUID,
    approval_id: uuid.UUID,
    body: ApprovalAction,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Reject a pending action with a comment."""
    await _get_org_or_404(db, org_id)

    role_name = await _get_user_role_name(db, current_user.id, org_id)
    is_platform_admin = current_user.is_superadmin or current_user.platform_role == "superadmin"

    stmt = select(ActionApproval).where(
        ActionApproval.id == approval_id,
        ActionApproval.org_id == org_id,
    )
    result = await db.execute(stmt)
    approval = result.scalar_one_or_none()
    if approval is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Approval request not found")

    if approval.status != "pending":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Approval is no longer pending")

    if approval.requester_id == current_user.id:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Requester cannot reject their own approval request",
        )

    if not is_platform_admin:
        if role_name != approval.approver_role:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                f"Only {approval.approver_role} can reject this action",
            )

    approval = await process_approval(
        db=db,
        approval=approval,
        action="reject",
        approver=current_user,
        comment=body.comment,
    )

    audit_log(
        "approval_reject",
        user_id=str(current_user.id),
        details={
            "org_id": str(org_id),
            "approval_id": str(approval_id),
            "action_type": approval.action_type,
            "comment": body.comment,
        },
    )

    return approval
