import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.permissions import DEFAULT_ROLE_PERMISSIONS, OrgRole
from app.models.role import ActionApproval, Role, UserRole
from app.models.user import User
from app.utils.audit import audit_log


async def determine_approver(db: AsyncSession, org_id: uuid.UUID) -> str:
    """Determine who should approve HR/Admin actions.

    If the org has a CEO, the CEO approves.
    Otherwise, the Founder approves.
    """
    # Check if org has a user with CEO role
    stmt = (
        select(UserRole)
        .join(Role, UserRole.role_id == Role.id)
        .where(
            UserRole.company_id == org_id,
            Role.name == OrgRole.CEO.value,
        )
    )
    result = await db.execute(stmt)
    ceo_assignment = result.scalar_one_or_none()

    if ceo_assignment is not None:
        return OrgRole.CEO.value
    return OrgRole.FOUNDER.value


async def create_approval_request(
    db: AsyncSession,
    org_id: uuid.UUID,
    action_type: str,
    target_user_id: uuid.UUID | None,
    payload: dict | None,
    requester_id: uuid.UUID,
    approver_role: str,
) -> ActionApproval:
    """Create a new approval request."""
    approval = ActionApproval(
        org_id=org_id,
        action_type=action_type,
        target_user_id=target_user_id,
        payload=payload,
        requester_id=requester_id,
        approver_role=approver_role,
        status="pending",
    )
    db.add(approval)
    await db.flush()
    return approval


async def process_approval(
    db: AsyncSession,
    approval: ActionApproval,
    action: str,
    approver: User,
    comment: str | None = None,
) -> ActionApproval:
    """Process an approval request (approve or reject)."""
    now = datetime.now(timezone.utc)

    if action == "approve":
        approval.status = "approved"
    elif action == "reject":
        approval.status = "rejected"
    else:
        raise ValueError(f"Invalid action: {action}")

    approval.approver_id = approver.id
    approval.comment = comment
    approval.resolved_at = now

    await db.flush()
    return approval


async def execute_approved_action(
    db: AsyncSession, approval: ActionApproval
) -> None:
    """Execute the actual action after an approval has been granted.

    Supported action types:
    - hire: Add user to the org with a role
    - fire: Remove user from the org
    - move_department: Update user's department in payload
    - change_position: Update user's position
    - change_role: Change user's role in the org
    """
    if approval.status != "approved":
        return

    action_type = approval.action_type
    target_user_id = approval.target_user_id
    payload = approval.payload or {}
    org_id = approval.org_id

    if action_type == "hire":
        # Add user to org with specified role
        role_name = payload.get("role", OrgRole.MEMBER.value)
        await _assign_role_to_user(db, target_user_id, org_id, role_name, approval.approver_id)
        audit_log(
            "action_executed_hire",
            user_id=str(approval.approver_id),
            details={
                "target_user_id": str(target_user_id),
                "org_id": str(org_id),
                "role": role_name,
            },
        )

    elif action_type == "fire":
        # Remove user's role assignment from the org
        if target_user_id:
            stmt = select(UserRole).where(
                UserRole.user_id == target_user_id,
                UserRole.company_id == org_id,
            )
            result = await db.execute(stmt)
            user_role = result.scalar_one_or_none()
            if user_role:
                await db.delete(user_role)
                await db.flush()
            audit_log(
                "action_executed_fire",
                user_id=str(approval.approver_id),
                details={
                    "target_user_id": str(target_user_id),
                    "org_id": str(org_id),
                },
            )

    elif action_type == "move_department":
        # Update department in user metadata.
        new_department = payload.get("department")
        if target_user_id and new_department:
            stmt = select(User).where(User.id == target_user_id)
            result = await db.execute(stmt)
            user = result.scalar_one_or_none()
            if user:
                existing_meta = user.skills if isinstance(user.skills, dict) else {}
                existing_meta["department"] = new_department
                user.skills = existing_meta
                await db.flush()
            audit_log(
                "action_executed_move_department",
                user_id=str(approval.approver_id),
                details={
                    "target_user_id": str(target_user_id),
                    "org_id": str(org_id),
                    "department": new_department,
                },
            )

    elif action_type == "change_position":
        new_position = payload.get("position")
        if target_user_id and new_position:
            stmt = select(User).where(User.id == target_user_id)
            result = await db.execute(stmt)
            user = result.scalar_one_or_none()
            if user:
                user.position = new_position
                await db.flush()
            audit_log(
                "action_executed_change_position",
                user_id=str(approval.approver_id),
                details={
                    "target_user_id": str(target_user_id),
                    "org_id": str(org_id),
                    "position": new_position,
                },
            )

    elif action_type == "change_role":
        new_role = payload.get("role")
        if target_user_id and new_role and new_role != OrgRole.FOUNDER.value:
            await _assign_role_to_user(db, target_user_id, org_id, new_role, approval.approver_id)
            audit_log(
                "action_executed_change_role",
                user_id=str(approval.approver_id),
                details={
                    "target_user_id": str(target_user_id),
                    "org_id": str(org_id),
                    "role": new_role,
                },
            )


async def _assign_role_to_user(
    db: AsyncSession,
    user_id: uuid.UUID | None,
    org_id: uuid.UUID,
    role_name: str,
    assigned_by: uuid.UUID | None,
) -> None:
    """Assign or reassign a role to a user in an org."""
    if user_id is None or assigned_by is None:
        return

    # Find the role
    stmt = select(Role).where(Role.company_id == org_id, Role.name == role_name)
    result = await db.execute(stmt)
    role = result.scalar_one_or_none()

    if role is None:
        # Create default role if it exists in defaults
        if role_name in DEFAULT_ROLE_PERMISSIONS:
            role = Role(
                name=role_name,
                scope="org",
                permissions=DEFAULT_ROLE_PERMISSIONS[role_name],
                is_custom=False,
                company_id=org_id,
            )
            db.add(role)
            await db.flush()
        else:
            return

    # Remove existing role
    existing_stmt = select(UserRole).where(
        UserRole.user_id == user_id,
        UserRole.company_id == org_id,
    )
    existing_result = await db.execute(existing_stmt)
    existing = existing_result.scalar_one_or_none()
    if existing:
        await db.delete(existing)
        await db.flush()

    # Assign new role
    user_role = UserRole(
        user_id=user_id,
        role_id=role.id,
        company_id=org_id,
        assigned_by=assigned_by,
    )
    db.add(user_role)
    await db.flush()
