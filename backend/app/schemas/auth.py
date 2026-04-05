from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=320)
    password: str = Field(..., min_length=6, max_length=128)


class RegisterRequest(BaseModel):
    email: str = Field(..., max_length=320)
    password: str = Field(..., min_length=8, max_length=128)
    full_name: str | None = Field(None, max_length=255)
    first_name: str | None = Field(None, max_length=128)
    last_name: str | None = Field(None, max_length=128)
    patronymic: str | None = Field(None, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str | None
    token_type: str = "bearer"


class RefreshRequest(BaseModel):
    refresh_token: str


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., max_length=320)


class ResetPasswordRequest(BaseModel):
    token: str = Field(..., min_length=1)
    new_password: str = Field(..., min_length=8, max_length=128)


class OAuthLoginRequest(BaseModel):
    id_token: str = Field(..., min_length=1)
    full_name: str | None = Field(None, max_length=255)


class ConfirmActionRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=128)
    action: str = Field(..., max_length=256)
    payload: dict | None = None
