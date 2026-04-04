import enum
from functools import wraps
from typing import Any

from fastapi import Depends, HTTPException, status


class Permission(str, enum.Enum):
    # Organization
    ORG_VIEW = "org.view"
    ORG_MANAGE = "org.manage"
    ORG_MANAGE_MEMBERS = "org.manage_members"
    ORG_MANAGE_ROLES = "org.manage_roles"
    ORG_DELETE = "org.delete"

    # Project
    PROJECT_VIEW = "project.view"
    PROJECT_CREATE = "project.create"
    PROJECT_EDIT = "project.edit"
    PROJECT_DELETE = "project.delete"
    PROJECT_MANAGE_MEMBERS = "project.manage_members"

    # Team
    TEAM_VIEW = "team.view"
    TEAM_CREATE = "team.create"
    TEAM_EDIT = "team.edit"
    TEAM_DELETE = "team.delete"
    TEAM_MANAGE_MEMBERS = "team.manage_members"

    # Task
    TASK_VIEW = "task.view"
    TASK_VIEW_ALL = "task.view_all"
    TASK_CREATE = "task.create"
    TASK_EDIT = "task.edit"
    TASK_DELETE = "task.delete"
    TASK_ASSIGN = "task.assign"
    TASK_CHANGE_STATUS = "task.change_status"

    # User
    USER_VIEW = "user.view"
    USER_VIEW_ALL = "user.view_all"
    USER_EDIT = "user.edit"

    # HR
    HR_VIEW_ONBOARDING = "hr.view_onboarding"
    HR_MANAGE_ONBOARDING = "hr.manage_onboarding"
    HR_VIEW_OFFBOARDING = "hr.view_offboarding"
    HR_MANAGE_OFFBOARDING = "hr.manage_offboarding"
    HR_VIEW_DOCUMENTS = "hr.view_documents"
    HR_MANAGE_DOCUMENTS = "hr.manage_documents"
    HR_VIEW_LEAVE = "hr.view_leave"
    HR_MANAGE_LEAVE = "hr.manage_leave"
    HR_VIEW_SALARY = "hr.view_salary"
    HR_MANAGE_SALARY = "hr.manage_salary"
    HR_VIEW_PERFORMANCE = "hr.view_performance"

    # Report
    REPORT_VIEW_OWN = "report.view_own"
    REPORT_VIEW_TEAM = "report.view_team"
    REPORT_VIEW_ORG = "report.view_org"
    REPORT_EXPORT = "report.export"

    # Audit
    AUDIT_VIEW = "audit.view"
    AUDIT_VIEW_SENSITIVE = "audit.view_sensitive"
    AUDIT_EXPORT = "audit.export"

    # Approval
    APPROVAL_VIEW = "approval.view"
    APPROVAL_APPROVE = "approval.approve"
    APPROVAL_REJECT = "approval.reject"
    APPROVAL_CREATE = "approval.create"

    # Settings
    SETTINGS_VIEW = "settings.view"
    SETTINGS_EDIT = "settings.edit"
    SETTINGS_MANAGE_PRIVACY = "settings.manage_privacy"

    # Role
    ROLE_VIEW = "role.view"
    ROLE_EDIT_PERMISSIONS = "role.edit_permissions"
    ROLE_CREATE = "role.create"
    ROLE_DELETE = "role.delete"


class OrgRole(str, enum.Enum):
    FOUNDER = "founder"
    CEO = "ceo"
    HR = "hr"
    ADMIN = "admin"
    SUPERADMIN = "superadmin"
    SYSADMIN = "sysadmin"
    RECRUITER = "recruiter"
    HIRING_MANAGER = "hiring_manager"
    ACCOUNTANT = "accountant"
    TEAM_LEAD = "team_lead"
    PROJECT_MANAGER = "project_manager"
    DEVELOPER = "developer"
    MEMBER = "member"


class PlatformRole(str, enum.Enum):
    SUPERADMIN = "superadmin"
    TECH_SUPPORT = "tech_support"
    MODERATOR = "moderator"
    ACCOUNTING = "accounting"
    MARKETING = "marketing"


# All permissions as a list for convenience
ALL_PERMISSIONS: list[str] = [p.value for p in Permission]

DEFAULT_ROLE_PERMISSIONS: dict[str, list[str]] = {
    OrgRole.FOUNDER.value: ALL_PERMISSIONS,

    OrgRole.CEO.value: [
        Permission.ORG_VIEW.value,
        Permission.ORG_MANAGE.value,
        Permission.ORG_MANAGE_MEMBERS.value,
        Permission.ORG_MANAGE_ROLES.value,
        Permission.PROJECT_VIEW.value,
        Permission.PROJECT_CREATE.value,
        Permission.PROJECT_EDIT.value,
        Permission.PROJECT_DELETE.value,
        Permission.PROJECT_MANAGE_MEMBERS.value,
        Permission.TEAM_VIEW.value,
        Permission.TEAM_CREATE.value,
        Permission.TEAM_EDIT.value,
        Permission.TEAM_DELETE.value,
        Permission.TEAM_MANAGE_MEMBERS.value,
        Permission.TASK_VIEW.value,
        Permission.TASK_VIEW_ALL.value,
        Permission.TASK_CREATE.value,
        Permission.TASK_EDIT.value,
        Permission.TASK_DELETE.value,
        Permission.TASK_ASSIGN.value,
        Permission.TASK_CHANGE_STATUS.value,
        Permission.USER_VIEW.value,
        Permission.USER_VIEW_ALL.value,
        Permission.USER_EDIT.value,
        Permission.HR_VIEW_ONBOARDING.value,
        Permission.HR_MANAGE_ONBOARDING.value,
        Permission.HR_VIEW_OFFBOARDING.value,
        Permission.HR_MANAGE_OFFBOARDING.value,
        Permission.HR_VIEW_DOCUMENTS.value,
        Permission.HR_MANAGE_DOCUMENTS.value,
        Permission.HR_VIEW_LEAVE.value,
        Permission.HR_MANAGE_LEAVE.value,
        Permission.HR_VIEW_SALARY.value,
        Permission.HR_MANAGE_SALARY.value,
        Permission.HR_VIEW_PERFORMANCE.value,
        Permission.REPORT_VIEW_OWN.value,
        Permission.REPORT_VIEW_TEAM.value,
        Permission.REPORT_VIEW_ORG.value,
        Permission.REPORT_EXPORT.value,
        Permission.AUDIT_VIEW.value,
        Permission.AUDIT_EXPORT.value,
        Permission.APPROVAL_VIEW.value,
        Permission.APPROVAL_APPROVE.value,
        Permission.APPROVAL_REJECT.value,
        Permission.APPROVAL_CREATE.value,
        Permission.SETTINGS_VIEW.value,
        Permission.SETTINGS_EDIT.value,
        Permission.ROLE_VIEW.value,
        Permission.ROLE_EDIT_PERMISSIONS.value,
        Permission.ROLE_CREATE.value,
    ],

    OrgRole.HR.value: [
        Permission.ORG_VIEW.value,
        Permission.ORG_MANAGE_MEMBERS.value,
        Permission.USER_VIEW.value,
        Permission.USER_VIEW_ALL.value,
        Permission.USER_EDIT.value,
        Permission.HR_VIEW_ONBOARDING.value,
        Permission.HR_MANAGE_ONBOARDING.value,
        Permission.HR_VIEW_OFFBOARDING.value,
        Permission.HR_MANAGE_OFFBOARDING.value,
        Permission.HR_VIEW_DOCUMENTS.value,
        Permission.HR_MANAGE_DOCUMENTS.value,
        Permission.HR_VIEW_LEAVE.value,
        Permission.HR_MANAGE_LEAVE.value,
        Permission.HR_VIEW_SALARY.value,
        Permission.HR_MANAGE_SALARY.value,
        Permission.HR_VIEW_PERFORMANCE.value,
        Permission.REPORT_VIEW_OWN.value,
        Permission.REPORT_VIEW_TEAM.value,
        Permission.APPROVAL_VIEW.value,
        Permission.APPROVAL_CREATE.value,
        Permission.ROLE_VIEW.value,
    ],

    OrgRole.ADMIN.value: [
        Permission.ORG_VIEW.value,
        Permission.ORG_MANAGE.value,
        Permission.ORG_MANAGE_MEMBERS.value,
        Permission.ORG_MANAGE_ROLES.value,
        Permission.PROJECT_VIEW.value,
        Permission.PROJECT_CREATE.value,
        Permission.PROJECT_EDIT.value,
        Permission.PROJECT_MANAGE_MEMBERS.value,
        Permission.TEAM_VIEW.value,
        Permission.TEAM_CREATE.value,
        Permission.TEAM_EDIT.value,
        Permission.TEAM_MANAGE_MEMBERS.value,
        Permission.TASK_VIEW.value,
        Permission.TASK_VIEW_ALL.value,
        Permission.USER_VIEW.value,
        Permission.USER_VIEW_ALL.value,
        Permission.USER_EDIT.value,
        Permission.REPORT_VIEW_OWN.value,
        Permission.REPORT_VIEW_TEAM.value,
        Permission.REPORT_VIEW_ORG.value,
        Permission.AUDIT_VIEW.value,
        Permission.APPROVAL_VIEW.value,
        Permission.APPROVAL_CREATE.value,
        Permission.SETTINGS_VIEW.value,
        Permission.SETTINGS_EDIT.value,
        Permission.SETTINGS_MANAGE_PRIVACY.value,
        Permission.ROLE_VIEW.value,
        Permission.ROLE_EDIT_PERMISSIONS.value,
        Permission.ROLE_CREATE.value,
        Permission.ROLE_DELETE.value,
    ],

    OrgRole.SUPERADMIN.value: ALL_PERMISSIONS,

    OrgRole.SYSADMIN.value: [
        Permission.ORG_VIEW.value,
        Permission.ORG_MANAGE.value,
        Permission.SETTINGS_VIEW.value,
        Permission.SETTINGS_EDIT.value,
        Permission.SETTINGS_MANAGE_PRIVACY.value,
        Permission.AUDIT_VIEW.value,
        Permission.AUDIT_VIEW_SENSITIVE.value,
        Permission.AUDIT_EXPORT.value,
        Permission.ROLE_VIEW.value,
        Permission.ROLE_EDIT_PERMISSIONS.value,
        Permission.ROLE_CREATE.value,
        Permission.ROLE_DELETE.value,
        Permission.USER_VIEW.value,
        Permission.USER_VIEW_ALL.value,
    ],

    OrgRole.RECRUITER.value: [
        Permission.ORG_VIEW.value,
        Permission.USER_VIEW.value,
        Permission.USER_VIEW_ALL.value,
        Permission.HR_VIEW_ONBOARDING.value,
        Permission.HR_MANAGE_ONBOARDING.value,
        Permission.HR_VIEW_DOCUMENTS.value,
        Permission.APPROVAL_VIEW.value,
        Permission.APPROVAL_CREATE.value,
        Permission.REPORT_VIEW_OWN.value,
    ],

    OrgRole.HIRING_MANAGER.value: [
        Permission.ORG_VIEW.value,
        Permission.USER_VIEW.value,
        Permission.USER_VIEW_ALL.value,
        Permission.HR_VIEW_ONBOARDING.value,
        Permission.HR_MANAGE_ONBOARDING.value,
        Permission.HR_VIEW_OFFBOARDING.value,
        Permission.HR_VIEW_DOCUMENTS.value,
        Permission.HR_VIEW_PERFORMANCE.value,
        Permission.APPROVAL_VIEW.value,
        Permission.APPROVAL_APPROVE.value,
        Permission.APPROVAL_REJECT.value,
        Permission.APPROVAL_CREATE.value,
        Permission.REPORT_VIEW_OWN.value,
        Permission.REPORT_VIEW_TEAM.value,
        Permission.TEAM_VIEW.value,
        Permission.TEAM_MANAGE_MEMBERS.value,
    ],

    OrgRole.ACCOUNTANT.value: [
        Permission.ORG_VIEW.value,
        Permission.USER_VIEW.value,
        Permission.HR_VIEW_SALARY.value,
        Permission.HR_VIEW_LEAVE.value,
        Permission.REPORT_VIEW_OWN.value,
        Permission.REPORT_VIEW_ORG.value,
        Permission.REPORT_EXPORT.value,
    ],

    OrgRole.TEAM_LEAD.value: [
        Permission.ORG_VIEW.value,
        Permission.PROJECT_VIEW.value,
        Permission.PROJECT_CREATE.value,
        Permission.PROJECT_EDIT.value,
        Permission.PROJECT_MANAGE_MEMBERS.value,
        Permission.TEAM_VIEW.value,
        Permission.TEAM_EDIT.value,
        Permission.TEAM_MANAGE_MEMBERS.value,
        Permission.TASK_VIEW.value,
        Permission.TASK_VIEW_ALL.value,
        Permission.TASK_CREATE.value,
        Permission.TASK_EDIT.value,
        Permission.TASK_DELETE.value,
        Permission.TASK_ASSIGN.value,
        Permission.TASK_CHANGE_STATUS.value,
        Permission.USER_VIEW.value,
        Permission.USER_VIEW_ALL.value,
        Permission.HR_VIEW_PERFORMANCE.value,
        Permission.REPORT_VIEW_OWN.value,
        Permission.REPORT_VIEW_TEAM.value,
        Permission.APPROVAL_VIEW.value,
        Permission.APPROVAL_CREATE.value,
    ],

    OrgRole.PROJECT_MANAGER.value: [
        Permission.ORG_VIEW.value,
        Permission.PROJECT_VIEW.value,
        Permission.PROJECT_CREATE.value,
        Permission.PROJECT_EDIT.value,
        Permission.PROJECT_MANAGE_MEMBERS.value,
        Permission.TEAM_VIEW.value,
        Permission.TEAM_MANAGE_MEMBERS.value,
        Permission.TASK_VIEW.value,
        Permission.TASK_VIEW_ALL.value,
        Permission.TASK_CREATE.value,
        Permission.TASK_EDIT.value,
        Permission.TASK_ASSIGN.value,
        Permission.TASK_CHANGE_STATUS.value,
        Permission.USER_VIEW.value,
        Permission.USER_VIEW_ALL.value,
        Permission.REPORT_VIEW_OWN.value,
        Permission.REPORT_VIEW_TEAM.value,
        Permission.REPORT_EXPORT.value,
    ],

    OrgRole.DEVELOPER.value: [
        Permission.ORG_VIEW.value,
        Permission.PROJECT_VIEW.value,
        Permission.TEAM_VIEW.value,
        Permission.TASK_VIEW.value,
        Permission.TASK_CREATE.value,
        Permission.TASK_EDIT.value,
        Permission.TASK_CHANGE_STATUS.value,
        Permission.USER_VIEW.value,
        Permission.REPORT_VIEW_OWN.value,
    ],

    OrgRole.MEMBER.value: [
        Permission.ORG_VIEW.value,
        Permission.PROJECT_VIEW.value,
        Permission.TEAM_VIEW.value,
        Permission.TASK_VIEW.value,
        Permission.TASK_CHANGE_STATUS.value,
        Permission.USER_VIEW.value,
        Permission.REPORT_VIEW_OWN.value,
    ],
}


def require_permission(permission_name: str):
    """FastAPI dependency that checks if the current user has the required permission
    within the organization context (org_id from path params).

    Usage: Depends(require_permission('org.manage'))
    """

    from app.api.deps import get_current_active_user
    from app.db.session import get_async_session

    async def permission_checker(
        org_id: str,
        current_user: Any = Depends(get_current_active_user),
        db: Any = Depends(get_async_session),
    ):
        from uuid import UUID

        from sqlalchemy import select

        from app.models.role import Role, UserRole

        user_id = current_user.id

        # Platform superadmin has all permissions
        if current_user.is_superadmin or current_user.platform_role == PlatformRole.SUPERADMIN.value:
            return current_user

        # Get user's role in this org
        stmt = (
            select(UserRole)
            .join(Role, UserRole.role_id == Role.id)
            .where(
                UserRole.user_id == user_id,
                UserRole.company_id == UUID(str(org_id)),
            )
        )
        result = await db.execute(stmt)
        user_role = result.scalar_one_or_none()

        if user_role is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have a role in this organization",
            )

        # Get the role's permissions
        role_stmt = select(Role).where(Role.id == user_role.role_id)
        role_result = await db.execute(role_stmt)
        role = role_result.scalar_one_or_none()

        if role is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Role not found",
            )

        permissions = role.permissions or []
        if permission_name not in permissions:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission '{permission_name}' required",
            )

        return current_user

    return permission_checker


def require_platform_role(*roles: PlatformRole):
    """FastAPI dependency that checks if the current user has one of the required platform roles."""

    from app.api.deps import get_current_active_user

    async def platform_role_checker(
        current_user: Any = Depends(get_current_active_user),
    ):
        if current_user.is_superadmin:
            return current_user

        user_platform_role = current_user.platform_role
        allowed = [r.value for r in roles]

        if user_platform_role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"One of platform roles {allowed} required",
            )

        return current_user

    return platform_role_checker
