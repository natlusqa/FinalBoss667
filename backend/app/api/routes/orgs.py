from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_user, get_db
from app.core.permissions import DEFAULT_ROLE_PERMISSIONS, OrgRole
from app.models.join_request import JoinRequest
from app.models.org import Organization
from app.models.role import Role, UserRole
from app.models.user import User
from app.utils.audit import audit_log

router = APIRouter(prefix="/orgs", tags=["organizations"])


class OrgWithRoleResponse(BaseModel):
    id: str
    name: str
    code: str
    join_code: str
    description: str | None = None
    industry: str | None = None
    website: str | None = None
    logo_url: str | None = None
    is_active: bool = True
    role: str

    model_config = {"from_attributes": True}


class CreateOrgRequest(BaseModel):
    name: str


class OrgJoinRequest(BaseModel):
    org_code: str = Field(..., min_length=1, max_length=64)
    comment: str | None = Field(None, max_length=1000)


class JoinRequestDecisionBody(BaseModel):
    reason: str | None = Field(None, max_length=1000)


class UserRolePatchRequest(BaseModel):
    role: str = Field(..., min_length=1, max_length=128)


class OrgUserResponse(BaseModel):
    id: str
    email: str
    full_name: str | None = None
    first_name: str | None = None
    last_name: str | None = None
    patronymic: str | None = None
    phone: str | None = None
    bio: str | None = None
    specialty: str | None = None
    avatar_url: str | None = None
    is_superadmin: bool = False
    platform_role: str | None = None
    totp_enabled: bool = False
    position: str | None = None
    experience_years: int | None = None
    skills: list[str] | dict[str, Any] | None = None
    education: str | None = None
    city: str | None = None
    portfolio_url: str | None = None
    is_looking_for_job: bool = False
    desired_salary: str | None = None
    org_id: str
    org_role: str | None = None


def _serialize_org_user(user: User, org_id: uuid.UUID, org_role: str | None) -> OrgUserResponse:
    return OrgUserResponse(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        first_name=user.first_name,
        last_name=user.last_name,
        patronymic=user.patronymic,
        phone=user.phone,
        bio=user.bio,
        specialty=user.specialty,
        avatar_url=user.avatar_url,
        is_superadmin=user.is_superadmin,
        platform_role=user.platform_role,
        totp_enabled=user.totp_enabled,
        position=user.position,
        experience_years=user.experience_years,
        skills=user.skills,
        education=user.education,
        city=user.city,
        portfolio_url=user.portfolio_url,
        is_looking_for_job=user.is_looking_for_job,
        desired_salary=user.desired_salary,
        org_id=str(org_id),
        org_role=org_role,
    )


def _serialize_join_request(item: JoinRequest, user: User) -> dict[str, Any]:
    return {
        "id": str(item.id),
        "org_id": str(item.org_id),
        "user_id": str(item.user_id),
        "user_email": user.email,
        "user_full_name": user.full_name,
        "status": item.status,
        "comment": item.comment,
        "reviewed_by": str(item.reviewed_by) if item.reviewed_by else None,
        "created_at": item.created_at.isoformat() if item.created_at else None,
        "reviewed_at": item.reviewed_at.isoformat() if item.reviewed_at else None,
    }


async def _get_org_or_404(db: AsyncSession, org_id: uuid.UUID) -> Organization:
    stmt = select(Organization).where(Organization.id == org_id)
    result = await db.execute(stmt)
    org = result.scalar_one_or_none()
    if org is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Organization not found")
    return org


async def _get_user_org_role_name(
    db: AsyncSession, user_id: uuid.UUID, org_id: uuid.UUID
) -> str | None:
    stmt = (
        select(Role.name)
        .join(UserRole, UserRole.role_id == Role.id)
        .where(UserRole.user_id == user_id, UserRole.company_id == org_id)
    )
    result = await db.execute(stmt)
    return result.scalar_one_or_none()


async def _get_or_create_org_role(
    db: AsyncSession,
    org_id: uuid.UUID,
    role_name: str,
) -> Role:
    stmt = select(Role).where(Role.company_id == org_id, Role.name == role_name)
    result = await db.execute(stmt)
    role = result.scalar_one_or_none()
    if role is not None:
        return role

    role = Role(
        name=role_name,
        scope="org",
        permissions=DEFAULT_ROLE_PERMISSIONS.get(role_name, []),
        is_custom=False,
        company_id=org_id,
    )
    db.add(role)
    await db.flush()
    return role


def _check_role_assignment_rules(caller_role_name: str, target_role_name: str) -> None:
    # Founder can assign roles (including CEO), CEO can assign only HR/Admin.
    # Admin role changes should go through approval workflow.
    if target_role_name == OrgRole.FOUNDER.value:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Founder role cannot be reassigned via this endpoint",
        )

    if caller_role_name == OrgRole.ADMIN.value:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Admin cannot assign roles directly. Create an approval request with action 'change_role'",
        )

    if caller_role_name == OrgRole.CEO.value:
        allowed = [OrgRole.HR.value, OrgRole.ADMIN.value]
        if target_role_name not in allowed:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                f"CEO can only assign HR or Admin roles, not '{target_role_name}'",
            )

    if target_role_name == OrgRole.CEO.value and caller_role_name != OrgRole.FOUNDER.value:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Only Founder can assign CEO role",
        )


def _can_manage_join_requests(role_name: str | None, is_platform_admin: bool) -> bool:
    if is_platform_admin:
        return True
    return role_name in {OrgRole.FOUNDER.value, OrgRole.CEO.value}


@router.get("", response_model=list[OrgWithRoleResponse])
async def list_my_orgs(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = (
        select(Organization, Role.name.label("role_name"))
        .join(UserRole, UserRole.company_id == Organization.id)
        .join(Role, Role.id == UserRole.role_id)
        .where(UserRole.user_id == current_user.id)
    )
    result = await db.execute(stmt)
    rows = result.all()

    return [
        OrgWithRoleResponse(
            id=str(org.id),
            name=org.name,
            code=org.code,
            join_code=org.join_code,
            description=org.description,
            industry=org.industry,
            website=org.website,
            logo_url=org.logo_url,
            is_active=org.is_active,
            role=role_name,
        )
        for org, role_name in rows
    ]


@router.post("", response_model=OrgWithRoleResponse, status_code=status.HTTP_201_CREATED)
async def create_org(
    body: CreateOrgRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    org_id = uuid.uuid4()
    code = body.name.lower().replace(" ", "-")[:64]

    existing = await db.execute(select(Organization).where(Organization.code == code))
    if existing.scalar_one_or_none():
        code = f"{code}-{str(org_id)[:8]}"

    join_code = str(uuid.uuid4())[:8].upper()

    org = Organization(
        id=org_id,
        name=body.name,
        code=code,
        join_code=join_code,
        owner_id=current_user.id,
        moderation_status="pending",
        created_at=now,
        updated_at=now,
    )
    db.add(org)
    await db.flush()

    founder_role = Role(
        id=uuid.uuid4(),
        name=OrgRole.FOUNDER.value,
        scope="org",
        permissions=DEFAULT_ROLE_PERMISSIONS.get(OrgRole.FOUNDER.value, []),
        is_custom=False,
        company_id=org.id,
        created_at=now,
    )
    db.add(founder_role)
    await db.flush()

    user_role = UserRole(
        id=uuid.uuid4(),
        user_id=current_user.id,
        role_id=founder_role.id,
        company_id=org.id,
        assigned_by=current_user.id,
        created_at=now,
    )
    db.add(user_role)

    audit_log("org_create", user_id=str(current_user.id), details={"org_name": body.name, "org_id": str(org_id)})

    return OrgWithRoleResponse(
        id=str(org.id),
        name=org.name,
        code=org.code,
        join_code=join_code,
        description=org.description,
        industry=org.industry,
        website=org.website,
        logo_url=org.logo_url,
        is_active=org.is_active,
        role=OrgRole.FOUNDER.value,
    )


@router.get("/{org_id}", response_model=OrgWithRoleResponse)
async def get_org(
    org_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)

    role_name = await _get_user_org_role_name(db, current_user.id, org_id)
    is_platform_admin = current_user.is_superadmin or current_user.platform_role == "superadmin"
    if role_name is None and not is_platform_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No role in this organization")

    return OrgWithRoleResponse(
        id=str(org.id),
        name=org.name,
        code=org.code,
        join_code=org.join_code,
        description=org.description,
        industry=org.industry,
        website=org.website,
        logo_url=org.logo_url,
        is_active=org.is_active,
        role=role_name or "superadmin",
    )


@router.post("/join-request")
async def join_org(
    body: OrgJoinRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    lookup = body.org_code.strip()

    org_stmt = select(Organization).where(
        or_(Organization.code == lookup, Organization.join_code == lookup)
    )
    org_result = await db.execute(org_stmt)
    org = org_result.scalar_one_or_none()
    if org is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Organization not found")

    existing_membership_stmt = select(UserRole).where(
        UserRole.user_id == current_user.id,
        UserRole.company_id == org.id,
    )
    existing_membership_result = await db.execute(existing_membership_stmt)
    if existing_membership_result.scalar_one_or_none() is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "User is already a member of this organization")

    existing_request_stmt = select(JoinRequest).where(
        JoinRequest.user_id == current_user.id,
        JoinRequest.org_id == org.id,
        JoinRequest.status == "pending",
    )
    existing_request_result = await db.execute(existing_request_stmt)
    existing_request = existing_request_result.scalar_one_or_none()
    if existing_request is not None:
        return {
            "id": str(existing_request.id),
            "org_id": str(existing_request.org_id),
            "user_id": str(existing_request.user_id),
            "status": existing_request.status,
            "comment": existing_request.comment,
            "created_at": existing_request.created_at.isoformat() if existing_request.created_at else None,
            "reviewed_at": existing_request.reviewed_at.isoformat() if existing_request.reviewed_at else None,
        }

    now = datetime.now(timezone.utc)
    join_request = JoinRequest(
        user_id=current_user.id,
        org_id=org.id,
        status="pending",
        comment=body.comment,
        created_at=now,
    )
    db.add(join_request)
    await db.flush()

    if org.auto_approve:
        role = await _get_or_create_org_role(db, org.id, OrgRole.MEMBER.value)
        user_role = UserRole(
            user_id=current_user.id,
            role_id=role.id,
            company_id=org.id,
            assigned_by=org.owner_id,
        )
        db.add(user_role)
        join_request.status = "approved"
        join_request.reviewed_by = org.owner_id
        join_request.reviewed_at = now
        await db.flush()

    audit_log(
        "org_join_request",
        user_id=str(current_user.id),
        details={"org_id": str(org.id), "request_id": str(join_request.id)},
    )

    return {
        "id": str(join_request.id),
        "org_id": str(join_request.org_id),
        "user_id": str(join_request.user_id),
        "status": join_request.status,
        "comment": join_request.comment,
        "created_at": join_request.created_at.isoformat() if join_request.created_at else None,
        "reviewed_at": join_request.reviewed_at.isoformat() if join_request.reviewed_at else None,
    }


@router.get("/{org_id}/join-requests")
async def list_join_requests(
    org_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)
    role_name = await _get_user_org_role_name(db, current_user.id, org_id)
    is_platform_admin = current_user.is_superadmin or current_user.platform_role == "superadmin"

    if not _can_manage_join_requests(role_name, is_platform_admin):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Insufficient permissions to view join requests")

    stmt = (
        select(JoinRequest, User)
        .join(User, User.id == JoinRequest.user_id)
        .where(JoinRequest.org_id == org_id)
        .order_by(JoinRequest.created_at.desc())
    )
    result = await db.execute(stmt)
    rows = result.all()
    return [_serialize_join_request(item, user) for item, user in rows]


@router.post("/{org_id}/join-requests/{request_id}/approve")
async def approve_join_request(
    org_id: uuid.UUID,
    request_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)

    role_name = await _get_user_org_role_name(db, current_user.id, org_id)
    is_platform_admin = current_user.is_superadmin or current_user.platform_role == "superadmin"
    if not _can_manage_join_requests(role_name, is_platform_admin):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Insufficient permissions to approve join requests")

    stmt = select(JoinRequest).where(JoinRequest.id == request_id, JoinRequest.org_id == org_id)
    result = await db.execute(stmt)
    join_request = result.scalar_one_or_none()
    if join_request is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Join request not found")
    if join_request.status != "pending":
        raise HTTPException(status.HTTP_409_CONFLICT, "Join request is already processed")

    membership_stmt = select(UserRole).where(
        UserRole.user_id == join_request.user_id,
        UserRole.company_id == org_id,
    )
    membership_result = await db.execute(membership_stmt)
    if membership_result.scalar_one_or_none() is None:
        member_role = await _get_or_create_org_role(db, org_id, OrgRole.MEMBER.value)
        db.add(
            UserRole(
                user_id=join_request.user_id,
                role_id=member_role.id,
                company_id=org_id,
                assigned_by=current_user.id,
            )
        )

    join_request.status = "approved"
    join_request.reviewed_by = current_user.id
    join_request.reviewed_at = datetime.now(timezone.utc)
    await db.flush()

    audit_log(
        "org_join_request_approved",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "request_id": str(request_id)},
    )

    return {"success": True, "request_id": str(request_id), "status": "approved"}


@router.post("/{org_id}/join-requests/{request_id}/reject")
async def reject_join_request(
    org_id: uuid.UUID,
    request_id: uuid.UUID,
    body: JoinRequestDecisionBody | None = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)

    role_name = await _get_user_org_role_name(db, current_user.id, org_id)
    is_platform_admin = current_user.is_superadmin or current_user.platform_role == "superadmin"
    if not _can_manage_join_requests(role_name, is_platform_admin):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Insufficient permissions to reject join requests")

    stmt = select(JoinRequest).where(JoinRequest.id == request_id, JoinRequest.org_id == org_id)
    result = await db.execute(stmt)
    join_request = result.scalar_one_or_none()
    if join_request is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Join request not found")
    if join_request.status != "pending":
        raise HTTPException(status.HTTP_409_CONFLICT, "Join request is already processed")

    join_request.status = "rejected"
    join_request.reviewed_by = current_user.id
    join_request.reviewed_at = datetime.now(timezone.utc)
    if body and body.reason:
        join_request.comment = body.reason
    await db.flush()

    audit_log(
        "org_join_request_rejected",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "request_id": str(request_id), "reason": body.reason if body else None},
    )

    return {"success": True, "request_id": str(request_id), "status": "rejected"}


@router.get("/{org_id}/users", response_model=list[OrgUserResponse])
async def list_org_users(
    org_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)
    caller_role_name = await _get_user_org_role_name(db, current_user.id, org_id)
    is_platform_admin = current_user.is_superadmin or current_user.platform_role == "superadmin"
    if caller_role_name is None and not is_platform_admin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No role in this organization")

    stmt = (
        select(User, Role.name)
        .join(UserRole, UserRole.user_id == User.id)
        .join(Role, Role.id == UserRole.role_id)
        .where(UserRole.company_id == org_id)
        .order_by(User.created_at.desc())
    )
    result = await db.execute(stmt)
    rows = result.all()

    return [_serialize_org_user(user, org_id, role_name) for user, role_name in rows]


@router.patch("/{org_id}/users/{user_id}/role", response_model=OrgUserResponse)
async def update_org_user_role(
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    body: UserRolePatchRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)

    is_platform_admin = current_user.is_superadmin or current_user.platform_role == "superadmin"
    caller_role_name = await _get_user_org_role_name(db, current_user.id, org_id)

    if not is_platform_admin:
        if caller_role_name not in [OrgRole.FOUNDER.value, OrgRole.CEO.value, OrgRole.ADMIN.value]:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Insufficient role to assign permissions")
        _check_role_assignment_rules(caller_role_name, body.role)

    target_stmt = select(User).where(User.id == user_id)
    target_result = await db.execute(target_stmt)
    target_user = target_result.scalar_one_or_none()
    if target_user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")

    role_stmt = select(Role).where(Role.company_id == org_id, Role.name == body.role)
    role_result = await db.execute(role_stmt)
    role = role_result.scalar_one_or_none()

    if role is None:
        if body.role in DEFAULT_ROLE_PERMISSIONS:
            role = Role(
                name=body.role,
                scope="org",
                permissions=DEFAULT_ROLE_PERMISSIONS[body.role],
                is_custom=False,
                company_id=org_id,
            )
            db.add(role)
            await db.flush()
        else:
            raise HTTPException(status.HTTP_404_NOT_FOUND, f"Role '{body.role}' not found in org")

    existing_stmt = select(UserRole).where(UserRole.user_id == user_id, UserRole.company_id == org_id)
    existing_result = await db.execute(existing_stmt)
    existing = existing_result.scalar_one_or_none()
    if existing is not None:
        await db.delete(existing)
        await db.flush()

    user_role = UserRole(
        user_id=user_id,
        role_id=role.id,
        company_id=org_id,
        assigned_by=current_user.id,
    )
    db.add(user_role)
    await db.flush()

    audit_log(
        "role_assign",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "target_user_id": str(user_id), "role": body.role},
    )

    return _serialize_org_user(target_user, org_id, body.role)