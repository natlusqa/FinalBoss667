"""Tests for the role and permission system."""

import pytest

from app.core.permissions import (
    ALL_PERMISSIONS,
    DEFAULT_ROLE_PERMISSIONS,
    OrgRole,
    PlatformRole,
    Permission,
)


class TestPermissionEnum:
    """Test that Permission enum is properly defined."""

    def test_all_permissions_list(self):
        assert len(ALL_PERMISSIONS) > 0
        assert all(isinstance(p, str) for p in ALL_PERMISSIONS)

    def test_permissions_have_category_prefix(self):
        for p in Permission:
            assert "." in p.value, f"Permission {p.name} missing category prefix"

    def test_no_duplicate_permissions(self):
        values = [p.value for p in Permission]
        assert len(values) == len(set(values))


class TestOrgRoles:
    """Test organization roles."""

    def test_founder_has_all_permissions(self):
        founder_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.FOUNDER.value]
        assert founder_perms == ALL_PERMISSIONS

    def test_ceo_permissions_subset_of_all(self):
        ceo_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.CEO.value]
        assert set(ceo_perms).issubset(set(ALL_PERMISSIONS))

    def test_ceo_cannot_delete_org(self):
        ceo_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.CEO.value]
        assert Permission.ORG_DELETE.value not in ceo_perms

    def test_hr_has_hr_permissions(self):
        hr_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.HR.value]
        assert Permission.HR_VIEW_ONBOARDING.value in hr_perms
        assert Permission.HR_MANAGE_ONBOARDING.value in hr_perms
        assert Permission.HR_VIEW_OFFBOARDING.value in hr_perms
        assert Permission.HR_MANAGE_OFFBOARDING.value in hr_perms

    def test_hr_can_create_approvals(self):
        hr_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.HR.value]
        assert Permission.APPROVAL_CREATE.value in hr_perms
        assert Permission.APPROVAL_VIEW.value in hr_perms

    def test_hr_cannot_approve(self):
        hr_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.HR.value]
        assert Permission.APPROVAL_APPROVE.value not in hr_perms

    def test_admin_has_role_management(self):
        admin_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.ADMIN.value]
        assert Permission.ROLE_VIEW.value in admin_perms
        assert Permission.ROLE_EDIT_PERMISSIONS.value in admin_perms
        assert Permission.ROLE_CREATE.value in admin_perms
        assert Permission.ROLE_DELETE.value in admin_perms

    def test_admin_cannot_delete_org(self):
        admin_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.ADMIN.value]
        assert Permission.ORG_DELETE.value not in admin_perms

    def test_member_has_minimal_permissions(self):
        member_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.MEMBER.value]
        assert Permission.ORG_VIEW.value in member_perms
        assert Permission.TASK_VIEW.value in member_perms
        assert len(member_perms) < len(ALL_PERMISSIONS) / 2

    def test_all_default_roles_have_permissions(self):
        for role in OrgRole:
            assert role.value in DEFAULT_ROLE_PERMISSIONS, f"Missing permissions for role {role.value}"


class TestPlatformRoles:
    """Test platform roles."""

    def test_platform_roles_defined(self):
        assert PlatformRole.SUPERADMIN.value == "superadmin"
        assert PlatformRole.TECH_SUPPORT.value == "tech_support"
        assert PlatformRole.MODERATOR.value == "moderator"
        assert PlatformRole.ACCOUNTING.value == "accounting"
        assert PlatformRole.MARKETING.value == "marketing"


class TestApprovalWorkflow:
    """Test approval workflow logic."""

    def test_ceo_can_approve(self):
        ceo_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.CEO.value]
        assert Permission.APPROVAL_APPROVE.value in ceo_perms
        assert Permission.APPROVAL_REJECT.value in ceo_perms

    def test_founder_can_approve(self):
        founder_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.FOUNDER.value]
        assert Permission.APPROVAL_APPROVE.value in founder_perms
        assert Permission.APPROVAL_REJECT.value in founder_perms

    def test_hr_cannot_approve_only_create(self):
        hr_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.HR.value]
        assert Permission.APPROVAL_CREATE.value in hr_perms
        assert Permission.APPROVAL_APPROVE.value not in hr_perms
        assert Permission.APPROVAL_REJECT.value not in hr_perms

    def test_admin_cannot_approve(self):
        admin_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.ADMIN.value]
        assert Permission.APPROVAL_CREATE.value in admin_perms
        assert Permission.APPROVAL_APPROVE.value not in admin_perms


class TestRoleAssignmentRules:
    """Test who can assign what roles."""

    def test_founder_role_value(self):
        assert OrgRole.FOUNDER.value == "founder"

    def test_ceo_role_value(self):
        assert OrgRole.CEO.value == "ceo"

    def test_no_super_ceo_role(self):
        """Verify SuperCeo has been replaced with Founder."""
        role_values = [r.value for r in OrgRole]
        assert "super_ceo" not in role_values
        assert "superceo" not in role_values
        assert "SuperCeo" not in role_values
        assert "founder" in role_values


class TestCustomRoles:
    """Test custom role creation constraints."""

    def test_admin_has_role_create_permission(self):
        admin_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.ADMIN.value]
        assert Permission.ROLE_CREATE.value in admin_perms

    def test_founder_has_role_create_permission(self):
        founder_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.FOUNDER.value]
        assert Permission.ROLE_CREATE.value in founder_perms

    def test_member_cannot_create_roles(self):
        member_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.MEMBER.value]
        assert Permission.ROLE_CREATE.value not in member_perms

    def test_hr_cannot_create_roles(self):
        hr_perms = DEFAULT_ROLE_PERMISSIONS[OrgRole.HR.value]
        assert Permission.ROLE_CREATE.value not in hr_perms
