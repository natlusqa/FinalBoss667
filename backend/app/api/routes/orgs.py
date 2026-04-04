import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_user, get_db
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


@router.get("", response_model=list[OrgWithRoleResponse])
async def list_my_orgs(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """List organizations the current user belongs to, with their role."""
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
    """Create a new organization. The creator becomes the Founder."""
    from app.core.permissions import DEFAULT_ROLE_PERMISSIONS

    now = datetime.now(timezone.utc)
    org_id = uuid.uuid4()
    code = body.name.lower().replace(" ", "-")[:64]

    # Ensure unique code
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

    # Create founder role and assign
    founder_role = Role(
        id=uuid.uuid4(),
        name="founder",
        scope="org",
        permissions=DEFAULT_ROLE_PERMISSIONS.get("founder", []),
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
        role="founder",
    )
