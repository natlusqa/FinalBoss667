from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from jose import JWTError, jwt
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_user, get_db
from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    get_password_hash,
    verify_password,
    verify_token,
)
from app.models.security import PasswordResetToken
from app.models.user import User
from app.schemas.auth import (
    ConfirmActionRequest,
    ForgotPasswordRequest,
    OAuthLoginRequest,
    RefreshRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
)
from app.utils.audit import audit_log

router = APIRouter(prefix="/auth", tags=["auth"])


def _hash_reset_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


async def _oauth_login(
    provider: str,
    body: OAuthLoginRequest,
    db: AsyncSession,
) -> TokenResponse:
    if not settings.OAUTH_DEV_MODE:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail=f"{provider.capitalize()} OAuth verification is not configured",
        )

    try:
        claims = jwt.get_unverified_claims(body.id_token)
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OAuth id_token format",
        ) from None

    email = claims.get("email")
    sub = claims.get("sub")
    full_name = body.full_name or claims.get("name")

    if not email and sub:
        email = f"{provider}_{sub}@oauth.local"

    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OAuth token does not contain email",
        )

    stmt = select(User).where(User.email == email)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if user is None:
        user = User(
            email=email,
            hashed_password=get_password_hash(secrets.token_urlsafe(24)),
            full_name=full_name,
            is_active=True,
        )
        db.add(user)
        await db.flush()
        audit_log(
            "oauth_user_register",
            user_id=str(user.id),
            details={"provider": provider, "email": email},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    access_token = create_access_token(subject=str(user.id))
    refresh_token = create_refresh_token(subject=str(user.id))

    audit_log(
        "oauth_login",
        user_id=str(user.id),
        details={"provider": provider, "email": email},
    )

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    body: RegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(User).where(User.email == body.email)
    result = await db.execute(stmt)
    existing = result.scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User with this email already exists",
        )

    hashed = get_password_hash(body.password)

    full_name = body.full_name
    if not full_name and (body.first_name or body.last_name):
        parts = [p for p in [body.first_name, body.last_name, body.patronymic] if p]
        full_name = " ".join(parts)

    user = User(
        email=body.email,
        hashed_password=hashed,
        full_name=full_name,
        first_name=body.first_name,
        last_name=body.last_name,
        patronymic=body.patronymic,
    )
    db.add(user)
    await db.flush()

    access_token = create_access_token(subject=str(user.id))
    refresh_token = create_refresh_token(subject=str(user.id))

    audit_log("user_register", user_id=str(user.id), details={"email": body.email})

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/login", response_model=TokenResponse)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db),
):
    email = form_data.username
    password = form_data.password

    stmt = select(User).where(User.email == email)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if user is None or not verify_password(password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    access_token = create_access_token(subject=str(user.id))
    refresh_token = create_refresh_token(subject=str(user.id))

    audit_log("user_login", user_id=str(user.id), details={"email": email})

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(
    body: RefreshRequest,
    db: AsyncSession = Depends(get_db),
):
    payload = verify_token(body.refresh_token, expected_type="refresh")
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired refresh token",
        )

    user_id = payload.get("sub")
    stmt = select(User).where(User.id == UUID(user_id))
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
        )

    access_token = create_access_token(subject=str(user.id))
    new_refresh_token = create_refresh_token(subject=str(user.id))

    audit_log("token_refresh", user_id=str(user.id))

    return TokenResponse(access_token=access_token, refresh_token=new_refresh_token)


@router.post("/logout")
async def logout(
    body: RefreshRequest,
    current_user: User = Depends(get_current_active_user),
):
    # Stateless JWT logout: client should discard tokens.
    audit_log("user_logout", user_id=str(current_user.id), details={"refresh_token_present": bool(body.refresh_token)})
    return {"success": True}


@router.post("/forgot-password")
async def forgot_password(
    body: ForgotPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(User).where(User.email == body.email)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()

    debug_token = None
    if user is not None and user.is_active:
        raw_token = secrets.token_urlsafe(32)
        debug_token = raw_token
        now = datetime.now(timezone.utc)
        reset_token = PasswordResetToken(
            user_id=user.id,
            token_hash=_hash_reset_token(raw_token),
            expires_at=now + timedelta(minutes=settings.PASSWORD_RESET_TOKEN_EXPIRE_MINUTES),
            used=False,
        )
        db.add(reset_token)
        await db.flush()

    audit_log(
        "password_reset_requested",
        user_id=str(user.id) if user else None,
        details={"email": body.email},
    )

    response = {
        "success": True,
        "message": "If the account exists, reset instructions were sent",
    }
    if settings.ENVIRONMENT != "production" and debug_token:
        response["reset_token"] = debug_token
    return response


@router.post("/reset-password")
async def reset_password(
    body: ResetPasswordRequest,
    db: AsyncSession = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    token_hash = _hash_reset_token(body.token)

    stmt = select(PasswordResetToken).where(
        PasswordResetToken.token_hash == token_hash,
        PasswordResetToken.used.is_(False),
    )
    result = await db.execute(stmt)
    token_row = result.scalar_one_or_none()

    if token_row is None or token_row.expires_at < now:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired reset token",
        )

    user_stmt = select(User).where(User.id == token_row.user_id)
    user_result = await db.execute(user_stmt)
    user = user_result.scalar_one_or_none()

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid reset request",
        )

    user.hashed_password = get_password_hash(body.new_password)
    token_row.used = True
    token_row.used_at = now
    await db.flush()

    audit_log(
        "password_reset_completed",
        user_id=str(user.id),
        details={"token_id": str(token_row.id)},
    )

    return {"success": True, "message": "Password has been reset"}


@router.post("/google", response_model=TokenResponse)
async def google_login(
    body: OAuthLoginRequest,
    db: AsyncSession = Depends(get_db),
):
    return await _oauth_login("google", body, db)


@router.post("/apple", response_model=TokenResponse)
async def apple_login(
    body: OAuthLoginRequest,
    db: AsyncSession = Depends(get_db),
):
    return await _oauth_login("apple", body, db)


@router.post("/confirm-action")
async def confirm_action(
    body: ConfirmActionRequest,
    current_user: User = Depends(get_current_active_user),
):
    if not current_user.is_superadmin and current_user.platform_role != "superadmin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperAdmin can use action confirmation",
        )

    if not verify_password(body.password, current_user.hashed_password):
        audit_log(
            "confirm_action_failed",
            user_id=str(current_user.id),
            details={"action": body.action, "reason": "wrong_password"},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid password",
        )

    audit_log(
        "confirm_action_success",
        user_id=str(current_user.id),
        details={"action": body.action, "payload": body.payload},
    )

    return {
        "confirmed": True,
        "action": body.action,
        "payload": body.payload,
    }