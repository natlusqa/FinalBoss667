from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Body, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_active_user, get_db
from app.core.permissions import PlatformRole, require_platform_role
from app.models.org import Organization
from app.models.platform import (
    AuditLogEntry,
    BillingRecord,
    ContentBlock,
    MarketingCampaign,
    PlatformCertificate,
    SupportTicket,
)
from app.models.user import User
from app.utils.audit import audit_log

import json

router = APIRouter(tags=["platform"])


class ModerationActionBody(BaseModel):
    reason: str | None = None


class DiscountBody(BaseModel):
    discount_percent: int | None = None
    reason: str | None = None


class SuspendBody(BaseModel):
    reason: str | None = None


class ContentBlockBody(BaseModel):
    page: str
    section: str
    block_type: str = "text"
    title: str | None = None
    content: str | None = None
    image_url: str | None = None
    cta_text: str | None = None
    cta_url: str | None = None
    position: int = 0
    is_published: bool = True


async def _get_org_or_404(db: AsyncSession, org_id: UUID) -> Organization:
    stmt = select(Organization).where(Organization.id == org_id)
    result = await db.execute(stmt)
    org = result.scalar_one_or_none()
    if org is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Organization not found")
    return org


def _to_moderation_item(org: Organization) -> dict[str, Any]:
    moderation_status = org.moderation_status if org.moderation_status in {"pending", "approved", "rejected"} else "pending"
    return {
        "id": str(org.id),
        "org_id": str(org.id),
        "org_name": org.name,
        "type": "creation",
        "status": moderation_status,
        "submitted_at": org.created_at.isoformat() if org.created_at else datetime.now(timezone.utc).isoformat(),
        "reviewed_at": org.updated_at.isoformat() if moderation_status in {"approved", "rejected"} and org.updated_at else None,
        "reviewer_id": None,
        "details": org.moderation_comment,
    }


def _serialize_support_ticket(ticket: SupportTicket, org_name: str | None = None) -> dict[str, Any]:
    return {
        "id": str(ticket.id),
        "subject": ticket.subject,
        "requester_name": ticket.requester_name,
        "requester_email": ticket.requester_email,
        "org_id": str(ticket.org_id) if ticket.org_id else None,
        "org_name": org_name,
        "status": ticket.status,
        "priority": ticket.priority,
        "assigned_to": ticket.assigned_to,
        "created_at": ticket.created_at.isoformat() if ticket.created_at else None,
        "updated_at": ticket.updated_at.isoformat() if ticket.updated_at else None,
    }


def _to_billing_company(org: Organization, record: BillingRecord | None) -> dict[str, Any]:
    if record is None:
        active = bool(org.is_active)
        status_value = "active" if active else "cancelled"
        amount = float((org.max_members or 50) * 199) if active else 0.0
        now = datetime.now(timezone.utc)
        return {
            "id": str(org.id),
            "org_id": str(org.id),
            "org_name": org.name,
            "plan_name": "Custom",
            "status": status_value,
            "amount": amount,
            "currency": "RUB",
            "next_payment_at": (now + timedelta(days=30)).isoformat() if active else None,
            "last_payment_at": (now - timedelta(days=30)).isoformat() if active else None,
            "seats": org.max_members or 50,
            "discount_percent": None,
        }

    return {
        "id": str(record.id),
        "org_id": str(record.org_id),
        "org_name": org.name,
        "plan_name": record.plan_name,
        "status": record.status,
        "amount": float(record.amount),
        "currency": record.currency,
        "next_payment_at": record.next_payment_at.isoformat() if record.next_payment_at else None,
        "last_payment_at": record.last_payment_at.isoformat() if record.last_payment_at else None,
        "seats": record.seats,
        "discount_percent": record.discount_percent,
    }


async def _ensure_billing_records(db: AsyncSession, orgs: list[Organization]) -> dict[UUID, BillingRecord]:
    org_ids = [org.id for org in orgs]
    if not org_ids:
        return {}

    stmt = select(BillingRecord).where(BillingRecord.org_id.in_(org_ids)).order_by(BillingRecord.created_at.desc())
    result = await db.execute(stmt)
    rows = result.scalars().all()

    by_org: dict[UUID, BillingRecord] = {}
    for row in rows:
        if row.org_id not in by_org:
            by_org[row.org_id] = row

    now = datetime.now(timezone.utc)
    for org in orgs:
        if org.id in by_org:
            continue
        default_record = BillingRecord(
            org_id=org.id,
            plan_name="Custom",
            status="active" if org.is_active else "cancelled",
            amount=float((org.max_members or 50) * 199) if org.is_active else 0.0,
            currency="RUB",
            seats=org.max_members or 50,
            discount_percent=None,
            next_payment_at=(now + timedelta(days=30)) if org.is_active else None,
            last_payment_at=(now - timedelta(days=30)) if org.is_active else None,
        )
        db.add(default_record)
        await db.flush()
        by_org[org.id] = default_record

    return by_org


# ── Platform moderation ────────────────────────────────────────────────────────


@router.get(
    "/platform/moderation",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MODERATOR))],
)
async def list_moderation_queue(
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Organization).order_by(Organization.created_at.desc())
    result = await db.execute(stmt)
    orgs = result.scalars().all()
    return [_to_moderation_item(org) for org in orgs]


@router.post(
    "/platform/moderation/{org_id}/approve",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MODERATOR))],
)
async def approve_moderation_request(
    org_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    org.moderation_status = "approved"
    org.moderation_comment = None
    await db.flush()

    audit_log(
        "platform_moderation_approve",
        user_id=str(current_user.id),
        details={"org_id": str(org_id)},
    )

    return {"success": True, "org_id": str(org_id), "status": "approved"}


@router.post(
    "/platform/moderation/{org_id}/reject",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MODERATOR))],
)
async def reject_moderation_request(
    org_id: UUID,
    body: ModerationActionBody | None = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    org.moderation_status = "rejected"
    org.moderation_comment = body.reason if body else None
    await db.flush()

    audit_log(
        "platform_moderation_reject",
        user_id=str(current_user.id),
        details={"org_id": str(org_id), "reason": body.reason if body else None},
    )

    return {"success": True, "org_id": str(org_id), "status": "rejected"}


# ── Platform billing ───────────────────────────────────────────────────────────


@router.get(
    "/platform/billing/companies",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.ACCOUNTING))],
)
async def list_platform_billing_companies(
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Organization).order_by(Organization.created_at.desc())
    result = await db.execute(stmt)
    orgs = result.scalars().all()

    by_org = await _ensure_billing_records(db, orgs)
    return [_to_billing_company(org, by_org.get(org.id)) for org in orgs]


@router.get(
    "/platform/billing/stats",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.ACCOUNTING))],
)
async def get_platform_billing_stats(
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Organization)
    result = await db.execute(stmt)
    orgs = result.scalars().all()
    by_org = await _ensure_billing_records(db, orgs)
    billing_rows = [_to_billing_company(org, by_org.get(org.id)) for org in orgs]

    total_revenue = sum(float(row["amount"]) for row in billing_rows)
    active_subscriptions = len([r for r in billing_rows if r["status"] == "active"])
    trial_accounts = len([r for r in billing_rows if r["status"] == "trial"])
    expired_accounts = len([r for r in billing_rows if r["status"] in {"expired", "cancelled"}])

    return {
        "total_revenue": total_revenue,
        "active_subscriptions": active_subscriptions,
        "trial_accounts": trial_accounts,
        "expired_accounts": expired_accounts,
    }


# ── Platform marketing ─────────────────────────────────────────────────────────


@router.get(
    "/platform/marketing/campaigns",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MARKETING))],
)
async def list_marketing_campaigns(
    db: AsyncSession = Depends(get_db),
):
    stmt = select(MarketingCampaign).order_by(MarketingCampaign.created_at.desc())
    result = await db.execute(stmt)
    campaigns = result.scalars().all()

    if not campaigns:
        now = datetime.now(timezone.utc)
        campaigns = [
            MarketingCampaign(
                name="Весенний запуск",
                campaign_type="banner",
                status="active",
                reach=120000,
                clicks=7200,
                conversions=640,
                created_at=now - timedelta(days=14),
                started_at=now - timedelta(days=10),
            ),
            MarketingCampaign(
                name="Email для новых компаний",
                campaign_type="email",
                status="draft",
                reach=15000,
                clicks=0,
                conversions=0,
                created_at=now - timedelta(days=3),
                started_at=None,
            ),
        ]
        db.add_all(campaigns)
        await db.flush()

    return [
        {
            "id": str(c.id),
            "name": c.name,
            "type": c.campaign_type,
            "status": c.status,
            "reach": c.reach,
            "clicks": c.clicks,
            "conversions": c.conversions,
            "created_at": c.created_at.isoformat() if c.created_at else None,
            "started_at": c.started_at.isoformat() if c.started_at else None,
        }
        for c in campaigns
    ]


@router.get(
    "/platform/marketing/stats",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MARKETING))],
)
async def get_marketing_stats(
    db: AsyncSession = Depends(get_db),
):
    stmt = select(MarketingCampaign)
    result = await db.execute(stmt)
    campaigns = result.scalars().all()

    total_campaigns = len(campaigns)
    active_campaigns = len([c for c in campaigns if c.status == "active"])
    total_reach = sum(c.reach for c in campaigns)
    total_conversions = sum(c.conversions for c in campaigns)
    avg_conversion_rate = (total_conversions / total_reach * 100) if total_reach else 0.0

    return {
        "total_campaigns": total_campaigns,
        "active_campaigns": active_campaigns,
        "total_reach": total_reach,
        "avg_conversion_rate": round(avg_conversion_rate, 2),
    }


# ── Platform support ───────────────────────────────────────────────────────────


@router.get(
    "/platform/support-tickets",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.TECH_SUPPORT))],
)
async def list_support_tickets(
    db: AsyncSession = Depends(get_db),
):
    tickets_result = await db.execute(select(SupportTicket).order_by(SupportTicket.created_at.desc()))
    tickets = tickets_result.scalars().all()

    org_names: dict[UUID, str] = {}
    org_ids = [ticket.org_id for ticket in tickets if ticket.org_id]
    if org_ids:
        org_result = await db.execute(select(Organization).where(Organization.id.in_(org_ids)))
        for org in org_result.scalars().all():
            org_names[org.id] = org.name

    return [_serialize_support_ticket(ticket, org_names.get(ticket.org_id) if ticket.org_id else None) for ticket in tickets]


@router.post(
    "/platform/support-tickets/{ticket_id}/assign",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.TECH_SUPPORT))],
)
async def assign_support_ticket(
    ticket_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(SupportTicket).where(SupportTicket.id == ticket_id)
    result = await db.execute(stmt)
    ticket = result.scalar_one_or_none()
    if ticket is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ticket not found")

    ticket.status = "in_progress"
    ticket.assigned_to = current_user.email
    ticket.updated_at = datetime.now(timezone.utc)
    await db.flush()

    return {"success": True, "ticket_id": str(ticket_id), "status": ticket.status}


@router.post(
    "/platform/support-tickets/{ticket_id}/resolve",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.TECH_SUPPORT))],
)
async def resolve_support_ticket(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(SupportTicket).where(SupportTicket.id == ticket_id)
    result = await db.execute(stmt)
    ticket = result.scalar_one_or_none()
    if ticket is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Ticket not found")

    ticket.status = "resolved"
    ticket.updated_at = datetime.now(timezone.utc)
    await db.flush()

    return {"success": True, "ticket_id": str(ticket_id), "status": ticket.status}


# ── Admin org management (for superadmin panel) ───────────────────────────────


@router.get(
    "/admin/orgs",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MODERATOR, PlatformRole.ACCOUNTING))],
)
async def list_admin_orgs(
    db: AsyncSession = Depends(get_db),
):
    stmt = select(Organization).order_by(Organization.created_at.desc())
    result = await db.execute(stmt)
    orgs = result.scalars().all()
    return [
        {
            "id": str(org.id),
            "name": org.name,
            "code": org.code,
            "join_code": org.join_code,
            "owner_id": str(org.owner_id),
            "description": org.description,
            "industry": org.industry,
            "website": org.website,
            "logo_url": org.logo_url,
            "is_active": org.is_active,
            "suspended_at": org.suspended_at.isoformat() if org.suspended_at else None,
            "max_members": org.max_members,
            "auto_approve": org.auto_approve,
            "welcome_message": org.welcome_message,
            "theme_color": org.theme_color,
            "moderation_status": org.moderation_status,
            "moderation_comment": org.moderation_comment,
            "created_at": org.created_at.isoformat() if org.created_at else None,
            "updated_at": org.updated_at.isoformat() if org.updated_at else None,
        }
        for org in orgs
    ]


@router.post(
    "/admin/orgs/{org_id}/suspend",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.ACCOUNTING))],
)
async def suspend_admin_org(
    org_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    org.is_active = False
    org.suspended_at = datetime.now(timezone.utc)
    await db.flush()

    audit_log("admin_org_suspend", user_id=str(current_user.id), details={"org_id": str(org_id)})
    return {"success": True, "org_id": str(org_id), "is_active": False}


@router.post(
    "/admin/orgs/{org_id}/activate",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.ACCOUNTING))],
)
async def activate_admin_org(
    org_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    org.is_active = True
    org.suspended_at = None
    await db.flush()

    audit_log("admin_org_activate", user_id=str(current_user.id), details={"org_id": str(org_id)})
    return {"success": True, "org_id": str(org_id), "is_active": True}


@router.post(
    "/admin/orgs/{org_id}/certificate",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN))],
)
async def issue_certificate(
    org_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)
    cert = PlatformCertificate(
        org_id=org_id,
        status="issued",
        reason=None,
        issued_at=datetime.now(timezone.utc),
    )
    db.add(cert)
    await db.flush()
    return {
        "id": str(cert.id),
        "org_id": str(cert.org_id),
        "status": cert.status,
        "reason": cert.reason,
        "issued_at": cert.issued_at.isoformat() if cert.issued_at else None,
    }


@router.post(
    "/admin/orgs/{org_id}/certificate/renew",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN))],
)
async def renew_certificate(
    org_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)
    cert = PlatformCertificate(
        org_id=org_id,
        status="renewed",
        reason=None,
        issued_at=datetime.now(timezone.utc),
    )
    db.add(cert)
    await db.flush()
    return {
        "id": str(cert.id),
        "org_id": str(cert.org_id),
        "status": cert.status,
        "reason": cert.reason,
        "issued_at": cert.issued_at.isoformat() if cert.issued_at else None,
    }


@router.post(
    "/admin/orgs/{org_id}/certificate/revoke",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN))],
)
async def revoke_certificate(
    org_id: UUID,
    reason: dict[str, Any] | None = Body(default=None),
    db: AsyncSession = Depends(get_db),
):
    await _get_org_or_404(db, org_id)
    cert = PlatformCertificate(
        org_id=org_id,
        status="revoked",
        reason=reason.get("reason") if isinstance(reason, dict) else None,
        issued_at=datetime.now(timezone.utc),
    )
    db.add(cert)
    await db.flush()
    return {
        "id": str(cert.id),
        "org_id": str(cert.org_id),
        "status": cert.status,
        "reason": cert.reason,
        "issued_at": cert.issued_at.isoformat() if cert.issued_at else None,
    }


@router.get(
    "/admin/certificates",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN))],
)
async def list_certificates(
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(PlatformCertificate).order_by(PlatformCertificate.issued_at.desc()))
    certs = result.scalars().all()
    return [
        {
            "id": str(cert.id),
            "org_id": str(cert.org_id),
            "status": cert.status,
            "reason": cert.reason,
            "issued_at": cert.issued_at.isoformat() if cert.issued_at else None,
        }
        for cert in certs
    ]


# ── Helper: persist audit log to DB ──────────────────────────────────────────


async def _db_audit(
    db: AsyncSession,
    event: str,
    user: User | None = None,
    org: Organization | None = None,
    details: dict[str, Any] | None = None,
    severity: str = "info",
    ip_address: str | None = None,
) -> AuditLogEntry:
    entry = AuditLogEntry(
        event=event,
        user_id=user.id if user else None,
        user_email=user.email if user else None,
        user_name=user.full_name if user else None,
        role=user.platform_role if user else None,
        org_id=org.id if org else None,
        org_name=org.name if org else None,
        details=json.dumps(details, default=str) if details else None,
        severity=severity,
        ip_address=ip_address,
    )
    db.add(entry)
    await db.flush()
    return entry


def _serialize_audit(entry: AuditLogEntry) -> dict[str, Any]:
    return {
        "id": str(entry.id),
        "event": entry.event,
        "user_id": str(entry.user_id) if entry.user_id else None,
        "user_email": entry.user_email,
        "user_name": entry.user_name,
        "role": entry.role,
        "org_id": str(entry.org_id) if entry.org_id else None,
        "org_name": entry.org_name,
        "details": json.loads(entry.details) if entry.details else None,
        "severity": entry.severity,
        "ip_address": entry.ip_address,
        "created_at": entry.created_at.isoformat() if entry.created_at else None,
    }


# ── Audit Log API ────────────────────────────────────────────────────────────


@router.get(
    "/platform/audit-log",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN))],
)
async def list_audit_log(
    event: str | None = None,
    user_id: str | None = None,
    org_id: str | None = None,
    severity: str | None = None,
    limit: int = 100,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(AuditLogEntry).order_by(AuditLogEntry.created_at.desc())
    if event:
        stmt = stmt.where(AuditLogEntry.event.ilike(f"%{event}%"))
    if user_id:
        stmt = stmt.where(AuditLogEntry.user_id == UUID(user_id))
    if org_id:
        stmt = stmt.where(AuditLogEntry.org_id == UUID(org_id))
    if severity:
        stmt = stmt.where(AuditLogEntry.severity == severity)

    stmt = stmt.offset(offset).limit(min(limit, 500))
    result = await db.execute(stmt)
    entries = result.scalars().all()

    # total count
    count_stmt = select(func.count(AuditLogEntry.id))
    if event:
        count_stmt = count_stmt.where(AuditLogEntry.event.ilike(f"%{event}%"))
    if severity:
        count_stmt = count_stmt.where(AuditLogEntry.severity == severity)
    count_result = await db.execute(count_stmt)
    total = count_result.scalar() or 0

    return {"items": [_serialize_audit(e) for e in entries], "total": total}


# ── Enhanced Moderation: revision flow ────────────────────────────────────────


@router.post(
    "/platform/moderation/{org_id}/revise",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MODERATOR))],
)
async def request_revision(
    org_id: UUID,
    body: ModerationActionBody | None = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    org.moderation_status = "revision"
    org.moderation_comment = body.reason if body else None
    await db.flush()

    await _db_audit(db, "moderation_revision", user=current_user, org=org,
                    details={"reason": body.reason if body else None})

    return {"success": True, "org_id": str(org_id), "status": "revision"}


@router.get(
    "/platform/moderation/{org_id}/detail",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MODERATOR))],
)
async def get_moderation_detail(
    org_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)

    # Get members count
    from app.models.role import UserRole
    members_stmt = select(func.count(UserRole.id)).where(UserRole.company_id == org_id)
    members_result = await db.execute(members_stmt)
    members_count = members_result.scalar() or 0

    # Get billing
    billing_stmt = select(BillingRecord).where(BillingRecord.org_id == org_id).order_by(BillingRecord.created_at.desc()).limit(1)
    billing_result = await db.execute(billing_stmt)
    billing = billing_result.scalar_one_or_none()

    return {
        "id": str(org.id),
        "name": org.name,
        "description": org.description,
        "industry": org.industry,
        "website": org.website,
        "logo_url": org.logo_url,
        "is_active": org.is_active,
        "max_members": org.max_members,
        "members_count": members_count,
        "moderation_status": org.moderation_status or "pending",
        "moderation_comment": org.moderation_comment,
        "owner_id": str(org.owner_id) if org.owner_id else None,
        "join_code": org.join_code,
        "auto_approve": org.auto_approve,
        "theme_color": org.theme_color,
        "welcome_message": org.welcome_message,
        "created_at": org.created_at.isoformat() if org.created_at else None,
        "updated_at": org.updated_at.isoformat() if org.updated_at else None,
        "suspended_at": org.suspended_at.isoformat() if org.suspended_at else None,
        "billing": _to_billing_company(org, billing) if billing else None,
    }


# ── Moderation templates ─────────────────────────────────────────────────────


@router.get("/platform/moderation/templates")
async def get_moderation_templates():
    return [
        {"id": "insufficient_data", "label": "Недостаточно данных", "text": "Для рассмотрения заявки необходимо заполнить все обязательные поля."},
        {"id": "incorrect_field", "label": "Некорректные данные", "text": "Обнаружены некорректно заполненные поля. Пожалуйста, проверьте данные."},
        {"id": "document_required", "label": "Нужен документ", "text": "Требуется подтверждающий документ для завершения проверки."},
        {"id": "data_conflict", "label": "Противоречие в данных", "text": "Данные противоречат друг другу. Уточните информацию."},
        {"id": "additional_check", "label": "Дополнительная проверка", "text": "Изменение требует дополнительной проверки модератором."},
        {"id": "non_compliant", "label": "Не соответствует требованиям", "text": "Заявка не соответствует требованиям платформы."},
        {"id": "resubmit", "label": "Повторная подача", "text": "Необходимо исправить замечания и подать заявку повторно."},
    ]


# ── Billing: Discount management ─────────────────────────────────────────────


@router.post(
    "/platform/billing/{org_id}/discount",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.ACCOUNTING))],
)
async def set_discount(
    org_id: UUID,
    body: DiscountBody,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    by_org = await _ensure_billing_records(db, [org])
    record = by_org.get(org.id)
    if record:
        record.discount_percent = body.discount_percent
        await db.flush()

    await _db_audit(db, "billing_discount_set", user=current_user, org=org,
                    details={"discount_percent": body.discount_percent, "reason": body.reason})

    return {"success": True, "org_id": str(org_id), "discount_percent": body.discount_percent}


@router.post(
    "/platform/billing/{org_id}/suspend",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.ACCOUNTING))],
)
async def billing_suspend_company(
    org_id: UUID,
    body: SuspendBody | None = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    org.is_active = False
    org.suspended_at = datetime.now(timezone.utc)
    await db.flush()

    # Update billing status
    by_org = await _ensure_billing_records(db, [org])
    record = by_org.get(org.id)
    if record:
        record.status = "suspended"
        await db.flush()

    await _db_audit(db, "billing_company_suspended", user=current_user, org=org,
                    details={"reason": body.reason if body else None}, severity="warning")

    return {"success": True, "org_id": str(org_id), "is_active": False}


@router.post(
    "/platform/billing/{org_id}/restore",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.ACCOUNTING))],
)
async def billing_restore_company(
    org_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    org.is_active = True
    org.suspended_at = None
    await db.flush()

    by_org = await _ensure_billing_records(db, [org])
    record = by_org.get(org.id)
    if record:
        record.status = "active"
        await db.flush()

    await _db_audit(db, "billing_company_restored", user=current_user, org=org)

    return {"success": True, "org_id": str(org_id), "is_active": True}


@router.post(
    "/platform/billing/{org_id}/mark-overdue",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.ACCOUNTING))],
)
async def mark_overdue(
    org_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    by_org = await _ensure_billing_records(db, [org])
    record = by_org.get(org.id)
    if record:
        record.status = "expired"
        await db.flush()

    await _db_audit(db, "billing_marked_overdue", user=current_user, org=org, severity="warning")

    return {"success": True, "org_id": str(org_id), "status": "expired"}


@router.post(
    "/platform/billing/{org_id}/mark-paid",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.ACCOUNTING))],
)
async def mark_paid(
    org_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    org = await _get_org_or_404(db, org_id)
    by_org = await _ensure_billing_records(db, [org])
    record = by_org.get(org.id)
    if record:
        record.status = "active"
        record.last_payment_at = datetime.now(timezone.utc)
        record.next_payment_at = datetime.now(timezone.utc) + timedelta(days=30)
        await db.flush()

    await _db_audit(db, "billing_marked_paid", user=current_user, org=org)

    return {"success": True, "org_id": str(org_id), "status": "active"}


# ── Content management (Marketing CMS) ───────────────────────────────────────


def _serialize_content_block(block: ContentBlock) -> dict[str, Any]:
    return {
        "id": str(block.id),
        "page": block.page,
        "section": block.section,
        "block_type": block.block_type,
        "title": block.title,
        "content": block.content,
        "image_url": block.image_url,
        "cta_text": block.cta_text,
        "cta_url": block.cta_url,
        "position": block.position,
        "is_published": block.is_published,
        "version": block.version,
        "updated_by": block.updated_by,
        "created_at": block.created_at.isoformat() if block.created_at else None,
        "updated_at": block.updated_at.isoformat() if block.updated_at else None,
    }


@router.get(
    "/platform/content",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MARKETING))],
)
async def list_content_blocks(
    page: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    stmt = select(ContentBlock).order_by(ContentBlock.page, ContentBlock.position)
    if page:
        stmt = stmt.where(ContentBlock.page == page)
    result = await db.execute(stmt)
    blocks = result.scalars().all()

    if not blocks:
        # Seed default content blocks
        defaults = [
            ContentBlock(page="landing", section="hero", block_type="hero", title="Build your company's operating system", content="Roles, approvals, billing, employees, and content — unified in one premium platform.", cta_text="Register company", cta_url="/register", position=0),
            ContentBlock(page="landing", section="trust", block_type="stats", title="Trusted by growing companies", content='{"companies": "120+", "requests": "50K+", "uptime": "99.9%"}', position=1),
            ContentBlock(page="landing", section="features", block_type="feature", title="Unified company management", content="One platform for companies, employees, roles, approvals, reports, and access control.", position=2),
            ContentBlock(page="landing", section="roles", block_type="feature", title="Role-based control", content="Founder, CEO, HR, Admin, Moderator, Accountant, Support, Marketing — each with their own workspace.", position=3),
            ContentBlock(page="landing", section="workflow", block_type="feature", title="Workflow and approvals", content="Every critical action goes through a transparent approval chain with full audit trail.", position=4),
            ContentBlock(page="landing", section="cta", block_type="cta", title="Start your company on a platform built for scale", content="Register, submit your company, and launch your operations.", cta_text="Get started", cta_url="/register", position=5),
        ]
        db.add_all(defaults)
        await db.flush()
        blocks = defaults

    return [_serialize_content_block(b) for b in blocks]


@router.post(
    "/platform/content",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MARKETING))],
)
async def create_content_block(
    body: ContentBlockBody,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    block = ContentBlock(
        page=body.page,
        section=body.section,
        block_type=body.block_type,
        title=body.title,
        content=body.content,
        image_url=body.image_url,
        cta_text=body.cta_text,
        cta_url=body.cta_url,
        position=body.position,
        is_published=body.is_published,
        updated_by=current_user.email,
    )
    db.add(block)
    await db.flush()

    await _db_audit(db, "content_block_created", user=current_user,
                    details={"page": body.page, "section": body.section})

    return _serialize_content_block(block)


@router.put(
    "/platform/content/{block_id}",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MARKETING))],
)
async def update_content_block(
    block_id: UUID,
    body: ContentBlockBody,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(ContentBlock).where(ContentBlock.id == block_id)
    result = await db.execute(stmt)
    block = result.scalar_one_or_none()
    if block is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Content block not found")

    block.page = body.page
    block.section = body.section
    block.block_type = body.block_type
    block.title = body.title
    block.content = body.content
    block.image_url = body.image_url
    block.cta_text = body.cta_text
    block.cta_url = body.cta_url
    block.position = body.position
    block.is_published = body.is_published
    block.version += 1
    block.updated_by = current_user.email
    await db.flush()

    await _db_audit(db, "content_block_updated", user=current_user,
                    details={"block_id": str(block_id), "page": body.page})

    return _serialize_content_block(block)


@router.delete(
    "/platform/content/{block_id}",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MARKETING))],
)
async def delete_content_block(
    block_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(ContentBlock).where(ContentBlock.id == block_id)
    result = await db.execute(stmt)
    block = result.scalar_one_or_none()
    if block is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Content block not found")

    await db.delete(block)
    await db.flush()

    await _db_audit(db, "content_block_deleted", user=current_user,
                    details={"block_id": str(block_id)})

    return {"success": True}


@router.post(
    "/platform/content/{block_id}/toggle-publish",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MARKETING))],
)
async def toggle_publish_content_block(
    block_id: UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(ContentBlock).where(ContentBlock.id == block_id)
    result = await db.execute(stmt)
    block = result.scalar_one_or_none()
    if block is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Content block not found")

    block.is_published = not block.is_published
    block.updated_by = current_user.email
    await db.flush()

    await _db_audit(db, "content_block_toggled", user=current_user,
                    details={"block_id": str(block_id), "is_published": block.is_published})

    return _serialize_content_block(block)


# ── Platform dashboard stats (aggregated) ────────────────────────────────────


@router.get(
    "/platform/dashboard-stats",
    dependencies=[Depends(require_platform_role(PlatformRole.SUPERADMIN, PlatformRole.MODERATOR, PlatformRole.ACCOUNTING, PlatformRole.TECH_SUPPORT, PlatformRole.MARKETING))],
)
async def get_dashboard_stats(
    db: AsyncSession = Depends(get_db),
):
    # Companies
    orgs_result = await db.execute(select(func.count(Organization.id)))
    total_companies = orgs_result.scalar() or 0

    active_result = await db.execute(select(func.count(Organization.id)).where(Organization.is_active == True))
    active_companies = active_result.scalar() or 0

    pending_result = await db.execute(select(func.count(Organization.id)).where(Organization.moderation_status == "pending"))
    pending_moderation = pending_result.scalar() or 0

    # Users
    users_result = await db.execute(select(func.count(User.id)))
    total_users = users_result.scalar() or 0

    # Tickets
    open_tickets_result = await db.execute(select(func.count(SupportTicket.id)).where(SupportTicket.status.in_(["open", "in_progress"])))
    open_tickets = open_tickets_result.scalar() or 0

    # Billing
    billing_result = await db.execute(select(BillingRecord).where(BillingRecord.status == "expired"))
    overdue_count = len(billing_result.scalars().all())

    revenue_result = await db.execute(select(func.sum(BillingRecord.amount)).where(BillingRecord.status == "active"))
    total_revenue = revenue_result.scalar() or 0

    # Recent audit
    recent_audit_result = await db.execute(
        select(AuditLogEntry).order_by(AuditLogEntry.created_at.desc()).limit(10)
    )
    recent_audit = recent_audit_result.scalars().all()

    return {
        "total_companies": total_companies,
        "active_companies": active_companies,
        "pending_moderation": pending_moderation,
        "total_users": total_users,
        "open_tickets": open_tickets,
        "overdue_companies": overdue_count,
        "total_revenue": float(total_revenue),
        "recent_activity": [_serialize_audit(e) for e in recent_audit],
    }


# ── Password verification for Super Admin ────────────────────────────────────


class PasswordVerifyBody(BaseModel):
    password: str


@router.post("/platform/verify-password")
async def verify_superadmin_password(
    body: PasswordVerifyBody,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    if not current_user.is_superadmin:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Super Admin only")

    from app.core.security import verify_password
    if not verify_password(body.password, current_user.hashed_password):
        await _db_audit(db, "password_verify_failed", user=current_user, severity="warning")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid password")

    await _db_audit(db, "password_verify_success", user=current_user)
    return {"verified": True}