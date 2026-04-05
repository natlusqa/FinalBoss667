import uuid
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_user, get_db
from app.core.permissions import (
    ALL_PERMISSIONS,
    DEFAULT_ROLE_PERMISSIONS,
    OrgRole,
    Permission,
)
from app.models.org import Organization
from app.models.role import Role, UserRole
from app.models.user import User
from app.schemas.role import (
    PermissionUpdate,
    RoleCreate,
    RoleResponse,
    RoleUpdate,
    UserRoleAssign,
)
from app.utils.audit import audit_log

router = APIRouter(tags=["roles"])


# ── Helper functions ─────────────────────────────────────────────────────────


async def _get_user_role_in_org(
    db: AsyncSession, user_id: uuid.UUID, org_id: uuid.UUID
) -> tuple[UserRole | None, Role | None]:
    """Return the UserRole and associated Role for a user in an org."""
    stmt = (
        select(UserRole, Role)
        .join(Role, UserRole.role_id == Role.id)
        .where(UserRole.user_id == user_id, UserRole.company_id == org_id)
    )
    result = await db.execute(stmt)
    row = result.one_or_none()
    if row is None:
        return None, None
    return row[0], row[1]


async def _require_org_role(
    db: AsyncSession,
    user: User,
    org_id: uuid.UUID,
    allowed_roles: list[str],
) -> Role:
    """Raise 403 if user does not have one of the allowed roles in the org."""
    if user.is_superadmin or user.platform_role == "superadmin":
        # Platform superadmin bypasses org role check; return a sentinel
        return Role(name="superadmin", permissions=ALL_PERMISSIONS, scope="platform")

    _, role = await _get_user_role_in_org(db, user.id, org_id)
    if role is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "No role in this organization")
    if role.name not in allowed_roles:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            f"Role '{role.name}' is not allowed. Required one of: {allowed_roles}",
        )
    return role


async def _get_org_or_404(db: AsyncSession, org_id: uuid.UUID) -> Organization:
    stmt = select(Organization).where(Organization.id == org_id)
    result = await db.execute(stmt)
    org = result.scalar_one_or_none()
    if org is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Organization not found")
    return org


async def _ensure_default_roles_exist(db: AsyncSession, org_id: uuid.UUID) -> None:
    """Create default (non-custom) roles for an org if they don't yet exist."""
    stmt = select(Role).where(Role.company_id == org_id, Role.is_custom == False)  # noqa: E712
    result = await db.execute(stmt)
    existing = {r.name for r in result.scalars().all()}

    for role_name, perms in DEFAULT_ROLE_PERMISSIONS.items():
        if role_name not in existing:
            db.add(
                Role(
                    name=role_name,
                    scope="org",
                    permissions=perms,
                    is_custom=False,
                    company_id=org_id,
                )
            )
    await db.flush()


# ── Permission listing endpoints ─────────────────────────────────────────────


@router.get("/roles/permissions")
async def list_permissions():
    """Return flat list of all available permission codenames."""
    return {"permissions": ALL_PERMISSIONS}


@router.get("/roles/permissions/by-category")
async def permissions_by_category():
    """Return permissions grouped by category (prefix before the dot)."""
    categories: dict[str, list[dict[str, str]]] = {}
    for p in Permission:
        category = p.value.split(".")[0].capitalize()
        categories.setdefault(category, []).append(
            {"codename": p.value, "name": p.name}
        )
    return {"categories": categories}


# ── Org role CRUD ────────────────────────────────────────────────────────────


@router.get("/orgs/{org_id}/roles", response_model=list[RoleResponse])
async def list_org_roles(
    org_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)
    await _ensure_default_roles_exist(db, org_id)

    stmt = select(Role).where(Role.company_id == org_id).order_by(Role.name)
    result = await db.execute(stmt)
    roles = result.scalars().all()
    return roles


@router.post("/orgs/{org_id}/roles", response_model=RoleResponse, status_code=status.HTTP_201_CREATED)
async def create_custom_role(
    org_id: uuid.UUID,
    body: RoleCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a custom role. Only Founder or Admin can do this."""
    await _get_org_or_404(db, org_id)
    await _require_org_role(
        db, current_user, org_id,
        [OrgRole.FOUNDER.value, OrgRole.ADMIN.value, OrgRole.SUPERADMIN.value],
    )

    # Validate permissions
    invalid = set(body.permissions) - set(ALL_PERMISSIONS)
    if invalid:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Invalid permissions: {invalid}",
        )

    # Check for duplicate name within org
    stmt = select(Role).where(Role.company_id == org_id, Role.name == body.name)
    result = await db.execute(stmt)
    if result.scalar_one_or_none() is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Role '{body.name}' already exists")

    role = Role(
        name=body.name,
        scope="org",
        permissions=body.permissions,
        is_custom=True,
        company_id=org_id,
    )
    db.add(role)
    await db.flush()

    audit_log(
        "role_create",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "role": body.name},
    )
    return role


@router.put("/orgs/{org_id}/roles/{role_id}", response_model=RoleResponse)
async def update_role(
    org_id: uuid.UUID,
    role_id: uuid.UUID,
    body: RoleUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)
    await _require_org_role(
        db, current_user, org_id,
        [OrgRole.FOUNDER.value, OrgRole.ADMIN.value, OrgRole.SUPERADMIN.value],
    )

    stmt = select(Role).where(Role.id == role_id, Role.company_id == org_id)
    result = await db.execute(stmt)
    role = result.scalar_one_or_none()
    if role is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Role not found")

    if body.name is not None:
        role.name = body.name
    if body.permissions is not None:
        invalid = set(body.permissions) - set(ALL_PERMISSIONS)
        if invalid:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Invalid permissions: {invalid}")
        role.permissions = body.permissions

    await db.flush()

    audit_log(
        "role_update",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "role_id": str(role_id)},
    )
    return role


@router.delete("/orgs/{org_id}/roles/{role_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_custom_role(
    org_id: uuid.UUID,
    role_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)
    await _require_org_role(
        db, current_user, org_id,
        [OrgRole.FOUNDER.value, OrgRole.ADMIN.value, OrgRole.SUPERADMIN.value],
    )

    stmt = select(Role).where(Role.id == role_id, Role.company_id == org_id)
    result = await db.execute(stmt)
    role = result.scalar_one_or_none()
    if role is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Role not found")
    if not role.is_custom:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Cannot delete a default role")

    # Remove user-role assignments for this role
    del_stmt = select(UserRole).where(UserRole.role_id == role_id)
    del_result = await db.execute(del_stmt)
    for ur in del_result.scalars().all():
        await db.delete(ur)

    await db.delete(role)
    await db.flush()

    audit_log(
        "role_delete",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "role_id": str(role_id)},
    )


# ── Permission matrix endpoints ─────────────────────────────────────────────


@router.get("/orgs/{org_id}/role-permissions")
async def get_permission_matrix(
    org_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Return a matrix of role_name -> permissions for all roles in the org."""
    await _get_org_or_404(db, org_id)
    await _ensure_default_roles_exist(db, org_id)

    stmt = select(Role).where(Role.company_id == org_id).order_by(Role.name)
    result = await db.execute(stmt)
    roles = result.scalars().all()

    matrix = {}
    for role in roles:
        matrix[role.name] = {
            "role_id": str(role.id),
            "is_custom": role.is_custom,
            "permissions": role.permissions or [],
        }

    return {"org_id": str(org_id), "roles": matrix, "all_permissions": ALL_PERMISSIONS}


@router.put("/orgs/{org_id}/role-permissions/{role_name}")
async def update_role_permissions_by_name(
    org_id: uuid.UUID,
    role_name: str,
    body: PermissionUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Update the permissions for a named role in an org."""
    await _get_org_or_404(db, org_id)
    await _require_org_role(
        db, current_user, org_id,
        [OrgRole.FOUNDER.value, OrgRole.ADMIN.value, OrgRole.SUPERADMIN.value],
    )

    # Admin cannot change tariff, delete company, or assign CEO
    _, caller_role = await _get_user_role_in_org(db, current_user.id, org_id)
    if caller_role and caller_role.name == OrgRole.ADMIN.value:
        if role_name in [OrgRole.CEO.value, OrgRole.FOUNDER.value]:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "Admin cannot modify Founder or CEO role permissions",
            )

    invalid = set(body.permissions) - set(ALL_PERMISSIONS)
    if invalid:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Invalid permissions: {invalid}")

    stmt = select(Role).where(Role.company_id == org_id, Role.name == role_name)
    result = await db.execute(stmt)
    role = result.scalar_one_or_none()
    if role is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Role '{role_name}' not found")

    role.permissions = body.permissions
    await db.flush()

    audit_log(
        "role_permissions_update",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "role": role_name},
    )
    return {"role": role_name, "permissions": role.permissions}


@router.post("/orgs/{org_id}/role-permissions/{role_name}/reset")
async def reset_role_permissions(
    org_id: uuid.UUID,
    role_name: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Reset a role's permissions to defaults."""
    await _get_org_or_404(db, org_id)
    await _require_org_role(
        db, current_user, org_id,
        [OrgRole.FOUNDER.value, OrgRole.SUPERADMIN.value],
    )

    if role_name not in DEFAULT_ROLE_PERMISSIONS:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"No default permissions defined for role '{role_name}'",
        )

    stmt = select(Role).where(Role.company_id == org_id, Role.name == role_name)
    result = await db.execute(stmt)
    role = result.scalar_one_or_none()
    if role is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, f"Role '{role_name}' not found")

    role.permissions = DEFAULT_ROLE_PERMISSIONS[role_name]
    await db.flush()

    audit_log(
        "role_permissions_reset",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "role": role_name},
    )
    return {"role": role_name, "permissions": role.permissions}


@router.post("/orgs/{org_id}/role-permissions/reset-all")
async def reset_all_role_permissions(
    org_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Reset all default roles to their default permissions."""
    await _get_org_or_404(db, org_id)
    await _require_org_role(
        db, current_user, org_id,
        [OrgRole.FOUNDER.value, OrgRole.SUPERADMIN.value],
    )

    stmt = select(Role).where(Role.company_id == org_id, Role.is_custom == False)  # noqa: E712
    result = await db.execute(stmt)
    roles = result.scalars().all()

    updated = []
    for role in roles:
        if role.name in DEFAULT_ROLE_PERMISSIONS:
            role.permissions = DEFAULT_ROLE_PERMISSIONS[role.name]
            updated.append(role.name)

    await db.flush()

    audit_log(
        "role_permissions_reset_all",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "updated_roles": updated},
    )
    return {"reset_roles": updated}


# ── Assign role to member ────────────────────────────────────────────────────


@router.post("/orgs/{org_id}/members/{user_id}/role")
async def assign_role_to_member(
    org_id: uuid.UUID,
    user_id: uuid.UUID,
    body: UserRoleAssign,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """Assign a role to a user within an org.

    Rules:
    - Founder: can assign roles, including CEO.
    - CEO: can independently assign HR and Admin only.
    - Admin: should submit approval requests for role changes.
    """
    await _get_org_or_404(db, org_id)
    caller_role_obj = await _require_org_role(
        db, current_user, org_id,
        [
            OrgRole.FOUNDER.value,
            OrgRole.CEO.value,
            OrgRole.ADMIN.value,
            OrgRole.SUPERADMIN.value,
        ],
    )

    caller_role_name = caller_role_obj.name

    # Enforce assignment restrictions aligned with business workflow.
    if body.role_name == OrgRole.FOUNDER.value:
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
        allowed_assign = [OrgRole.HR.value, OrgRole.ADMIN.value]
        if body.role_name not in allowed_assign:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                f"CEO can only assign HR or Admin roles, not '{body.role_name}'",
            )

    # Only Founder can assign CEO
    if body.role_name == OrgRole.CEO.value and caller_role_name not in [
        OrgRole.FOUNDER.value,
        "superadmin",
    ]:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "Only Founder can assign CEO role",
        )

    # Verify the target user exists
    target_stmt = select(User).where(User.id == user_id)
    target_result = await db.execute(target_stmt)
    target_user = target_result.scalar_one_or_none()
    if target_user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found")

    # Find the role (default or custom) in the org
    role_stmt = select(Role).where(Role.company_id == org_id, Role.name == body.role_name)
    role_result = await db.execute(role_stmt)
    role = role_result.scalar_one_or_none()

    if role is None:
        # If it's a default role name, create it
        if body.role_name in DEFAULT_ROLE_PERMISSIONS:
            role = Role(
                name=body.role_name,
                scope="org",
                permissions=DEFAULT_ROLE_PERMISSIONS[body.role_name],
                is_custom=False,
                company_id=org_id,
            )
            db.add(role)
            await db.flush()
        else:
            raise HTTPException(status.HTTP_404_NOT_FOUND, f"Role '{body.role_name}' not found in org")

    # Remove existing role assignment for the user in this org
    existing_stmt = select(UserRole).where(
        UserRole.user_id == user_id, UserRole.company_id == org_id
    )
    existing_result = await db.execute(existing_stmt)
    existing_ur = existing_result.scalar_one_or_none()
    if existing_ur is not None:
        await db.delete(existing_ur)
        await db.flush()

    # Create new assignment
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
        details={
            "org_id": str(org_id),
            "target_user_id": str(user_id),
            "role": body.role_name,
        },
    )

    return {
        "user_id": str(user_id),
        "org_id": str(org_id),
        "role": body.role_name,
        "assigned_by": str(current_user.id),
    }
