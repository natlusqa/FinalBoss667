from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_user, get_db
from app.models.user import User

router = APIRouter(prefix="/users", tags=["users"])


class UserMeResponse(BaseModel):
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
    position: str | None = None
    experience_years: int | None = None
    skills: list | None = None
    education: str | None = None
    city: str | None = None
    portfolio_url: str | None = None
    is_looking_for_job: bool = False
    desired_salary: str | None = None

    model_config = {"from_attributes": True}


class UserUpdateRequest(BaseModel):
    full_name: str | None = None
    first_name: str | None = None
    last_name: str | None = None
    patronymic: str | None = None
    phone: str | None = None
    bio: str | None = None
    specialty: str | None = None
    position: str | None = None
    experience_years: int | None = None
    skills: list | None = None
    education: str | None = None
    city: str | None = None
    portfolio_url: str | None = None
    is_looking_for_job: bool | None = None
    desired_salary: str | None = None


@router.get("/me", response_model=UserMeResponse)
async def get_me(
    current_user: User = Depends(get_current_active_user),
):
    return UserMeResponse(
        id=str(current_user.id),
        email=current_user.email,
        full_name=current_user.full_name,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        patronymic=current_user.patronymic,
        phone=current_user.phone,
        bio=current_user.bio,
        specialty=current_user.specialty,
        avatar_url=current_user.avatar_url,
        is_superadmin=current_user.is_superadmin,
        platform_role=current_user.platform_role,
        position=current_user.position,
        experience_years=current_user.experience_years,
        skills=current_user.skills,
        education=current_user.education,
        city=current_user.city,
        portfolio_url=current_user.portfolio_url,
        is_looking_for_job=current_user.is_looking_for_job,
        desired_salary=current_user.desired_salary,
    )


@router.patch("/me", response_model=UserMeResponse)
async def update_me(
    body: UserUpdateRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    update_data = body.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(current_user, field, value)

    await db.flush()
    await db.refresh(current_user)

    return UserMeResponse(
        id=str(current_user.id),
        email=current_user.email,
        full_name=current_user.full_name,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        patronymic=current_user.patronymic,
        phone=current_user.phone,
        bio=current_user.bio,
        specialty=current_user.specialty,
        avatar_url=current_user.avatar_url,
        is_superadmin=current_user.is_superadmin,
        platform_role=current_user.platform_role,
        position=current_user.position,
        experience_years=current_user.experience_years,
        skills=current_user.skills,
        education=current_user.education,
        city=current_user.city,
        portfolio_url=current_user.portfolio_url,
        is_looking_for_job=current_user.is_looking_for_job,
        desired_salary=current_user.desired_salary,
    )
