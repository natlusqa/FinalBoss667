from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_user, get_db
from app.core.security import (
    create_access_token,
    create_refresh_token,
    get_password_hash,
    verify_password,
    verify_token,
)
from app.models.user import User
from app.schemas.auth import (
    ConfirmActionRequest,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
)
from app.utils.audit import audit_log

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(
    body: RegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    # Check if user already exists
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
    email = form_data.username  # frontend sends email in the 'username' field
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
    from uuid import UUID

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


@router.post("/confirm-action")
async def confirm_action(
    body: ConfirmActionRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """SuperAdmin password re-entry for sensitive actions.
    Every SuperAdmin action requires password confirmation."""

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
