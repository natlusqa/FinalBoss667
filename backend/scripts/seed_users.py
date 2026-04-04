"""
Seed script: creates test users, a demo company, and assigns roles.

Usage:
    cd backend
    python -m scripts.seed_users

All users have password: Test1234
"""

import asyncio
import uuid
from datetime import datetime, timezone

from sqlalchemy import select

from app.core.security import get_password_hash
from app.db.base import async_session_factory, engine, Base
from app.models.user import User
from app.models.org import Organization
from app.models.role import Role, UserRole
from app.core.permissions import DEFAULT_ROLE_PERMISSIONS, ALL_PERMISSIONS

PASSWORD = "Test1234"
HASHED = get_password_hash(PASSWORD)
NOW = datetime.now(timezone.utc)


# ── Test users ──────────────────────────────────────────────────────────────

PLATFORM_USERS = [
    {
        "email": "superadmin@test.com",
        "full_name": "Super Admin",
        "first_name": "Super",
        "last_name": "Admin",
        "is_superadmin": True,
        "platform_role": "superadmin",
    },
    {
        "email": "moderator@test.com",
        "full_name": "Модератор Тест",
        "first_name": "Модератор",
        "last_name": "Тест",
        "platform_role": "moderator",
    },
    {
        "email": "support@test.com",
        "full_name": "Тех Поддержка",
        "first_name": "Тех",
        "last_name": "Поддержка",
        "platform_role": "tech_support",
    },
    {
        "email": "accounting@test.com",
        "full_name": "Бухгалтер Тест",
        "first_name": "Бухгалтер",
        "last_name": "Тест",
        "platform_role": "accounting",
    },
    {
        "email": "marketing@test.com",
        "full_name": "Маркетолог Тест",
        "first_name": "Маркетолог",
        "last_name": "Тест",
        "platform_role": "marketing",
    },
]

ORG_USERS = [
    {
        "email": "founder@test.com",
        "full_name": "Иван Основатель",
        "first_name": "Иван",
        "last_name": "Основатель",
        "org_role": "founder",
    },
    {
        "email": "ceo@test.com",
        "full_name": "Пётр Директор",
        "first_name": "Пётр",
        "last_name": "Директор",
        "org_role": "ceo",
    },
    {
        "email": "hr@test.com",
        "full_name": "Мария Кадрова",
        "first_name": "Мария",
        "last_name": "Кадрова",
        "org_role": "hr",
    },
    {
        "email": "admin@test.com",
        "full_name": "Алексей Админов",
        "first_name": "Алексей",
        "last_name": "Админов",
        "org_role": "admin",
    },
]


async def seed():
    async with async_session_factory() as session:
        # Check if already seeded
        result = await session.execute(
            select(User).where(User.email == "founder@test.com")
        )
        if result.scalar_one_or_none():
            print("Seed data already exists. Skipping.")
            return

        created_users: dict[str, User] = {}

        # ── Create platform users ──
        for u in PLATFORM_USERS:
            user = User(
                id=uuid.uuid4(),
                email=u["email"],
                hashed_password=HASHED,
                full_name=u["full_name"],
                first_name=u["first_name"],
                last_name=u["last_name"],
                is_superadmin=u.get("is_superadmin", False),
                platform_role=u.get("platform_role"),
                is_active=True,
                created_at=NOW,
                updated_at=NOW,
            )
            session.add(user)
            created_users[u["email"]] = user
            print(f"  + User: {u['email']} (platform: {u.get('platform_role', '-')})")

        # ── Create org users ──
        for u in ORG_USERS:
            user = User(
                id=uuid.uuid4(),
                email=u["email"],
                hashed_password=HASHED,
                full_name=u["full_name"],
                first_name=u["first_name"],
                last_name=u["last_name"],
                is_superadmin=False,
                is_active=True,
                created_at=NOW,
                updated_at=NOW,
            )
            session.add(user)
            created_users[u["email"]] = user
            print(f"  + User: {u['email']} (org role: {u['org_role']})")

        await session.flush()

        # ── Create demo organization ──
        founder = created_users["founder@test.com"]
        org = Organization(
            id=uuid.uuid4(),
            name="Demo Company",
            code="demo-company",
            join_code="DEMO2026",
            owner_id=founder.id,
            description="Демонстрационная компания для тестирования",
            industry="IT",
            is_active=True,
            max_members=50,
            moderation_status="approved",
            created_at=NOW,
            updated_at=NOW,
        )
        session.add(org)
        await session.flush()
        print(f"  + Organization: {org.name} (code: {org.code}, join: {org.join_code})")

        # ── Create roles and assign to users ──
        for u in ORG_USERS:
            role_name = u["org_role"]
            permissions = DEFAULT_ROLE_PERMISSIONS.get(role_name, [])

            role = Role(
                id=uuid.uuid4(),
                name=role_name,
                scope="org",
                permissions=permissions,
                is_custom=False,
                company_id=org.id,
                created_at=NOW,
            )
            session.add(role)
            await session.flush()

            user_role = UserRole(
                id=uuid.uuid4(),
                user_id=created_users[u["email"]].id,
                role_id=role.id,
                company_id=org.id,
                assigned_by=founder.id,
                created_at=NOW,
            )
            session.add(user_role)
            print(f"  + Role assigned: {u['email']} → {role_name}")

        await session.commit()

        print()
        print("=" * 60)
        print("  SEED COMPLETED SUCCESSFULLY")
        print("=" * 60)
        print()
        print("  All users password: Test1234")
        print()
        print("  Platform users:")
        for u in PLATFORM_USERS:
            print(f"    {u['email']:30s} → {u.get('platform_role', '-')}")
        print()
        print("  Company users (Demo Company):")
        for u in ORG_USERS:
            print(f"    {u['email']:30s} → {u['org_role']}")
        print()
        print(f"  Join code: DEMO2026")
        print("=" * 60)


if __name__ == "__main__":
    asyncio.run(seed())
