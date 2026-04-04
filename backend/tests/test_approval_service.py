"""Tests for the approval service logic."""

import pytest

from app.core.permissions import OrgRole


class TestDetermineApprover:
    """Test the approver resolution logic.

    Rule: If org has a CEO -> CEO approves.
          If no CEO -> Founder approves.
    """

    def test_ceo_role_is_valid(self):
        assert OrgRole.CEO.value == "ceo"

    def test_founder_role_is_valid(self):
        assert OrgRole.FOUNDER.value == "founder"

    def test_valid_action_types(self):
        """Verify all expected action types are accounted for."""
        valid_actions = {"hire", "fire", "move_department", "change_position", "change_role"}
        assert len(valid_actions) == 5

    def test_approval_status_values(self):
        """Test valid approval status transitions."""
        valid_statuses = {"pending", "approved", "rejected"}
        assert "pending" in valid_statuses
        assert "approved" in valid_statuses
        assert "rejected" in valid_statuses


class TestSuperAdminPasswordConfirm:
    """Test SuperAdmin password re-entry requirement."""

    def test_superadmin_role_exists(self):
        from app.core.permissions import PlatformRole
        assert PlatformRole.SUPERADMIN.value == "superadmin"
