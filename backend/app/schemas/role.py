import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class RoleCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=128)
    permissions: list[str] = Field(default_factory=list)


class RoleUpdate(BaseModel):
    name: str | None = Field(None, max_length=128)
    permissions: list[str] | None = None


class RoleResponse(BaseModel):
    id: uuid.UUID
    name: str
    scope: str
    permissions: list[str]
    is_custom: bool
    company_id: uuid.UUID | None
    created_at: datetime

    model_config = {"from_attributes": True}


class UserRoleAssign(BaseModel):
    role_name: str = Field(..., max_length=128)


class PermissionUpdate(BaseModel):
    permissions: list[str]


class ApprovalCreate(BaseModel):
    action_type: str = Field(..., max_length=64)
    target_user_id: uuid.UUID | None = None
    payload: dict | None = None


class ApprovalResponse(BaseModel):
    id: uuid.UUID
    org_id: uuid.UUID
    action_type: str
    target_user_id: uuid.UUID | None
    payload: dict | None
    requester_id: uuid.UUID
    approver_role: str
    approver_id: uuid.UUID | None
    status: str
    comment: str | None
    created_at: datetime
    resolved_at: datetime | None
    # Enriched fields (set by the API layer, not from DB)
    target_user_name: str | None = None
    target_user_email: str | None = None
    requester_name: str | None = None
    requester_email: str | None = None

    model_config = {"from_attributes": True}


class ApprovalAction(BaseModel):
    comment: str | None = Field(None, max_length=1024)
