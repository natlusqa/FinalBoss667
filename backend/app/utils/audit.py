import logging
from datetime import datetime, timezone
from typing import Any

logger = logging.getLogger("audit")
logger.setLevel(logging.INFO)

if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setLevel(logging.INFO)
    formatter = logging.Formatter(
        "[%(asctime)s] AUDIT %(levelname)s: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    handler.setFormatter(formatter)
    logger.addHandler(handler)

    # Also log to file if possible
    try:
        file_handler = logging.FileHandler("audit.log", encoding="utf-8")
        file_handler.setLevel(logging.INFO)
        file_handler.setFormatter(formatter)
        logger.addHandler(file_handler)
    except OSError:
        pass


def audit_log(
    event: str,
    user_id: str | None = None,
    details: dict[str, Any] | None = None,
    ip_address: str | None = None,
    level: str = "info",
) -> None:
    """Log an audit event.

    Args:
        event: The event name (e.g., 'user_login', 'role_assign', 'approval_create').
        user_id: The ID of the user performing the action.
        details: Additional details about the event.
        ip_address: The IP address of the request.
        level: Log level ('info', 'warning', 'error').
    """
    timestamp = datetime.now(timezone.utc).isoformat()
    message_parts = [
        f"event={event}",
        f"timestamp={timestamp}",
    ]

    if user_id:
        message_parts.append(f"user_id={user_id}")
    if ip_address:
        message_parts.append(f"ip={ip_address}")
    if details:
        for key, value in details.items():
            message_parts.append(f"{key}={value}")

    message = " | ".join(message_parts)

    log_func = getattr(logger, level, logger.info)
    log_func(message)


def audit_access_attempt(
    method: str,
    path: str,
    user_id: str | None = None,
    ip_address: str | None = None,
    status_code: int | None = None,
) -> None:
    """Log an access attempt to a protected resource."""
    audit_log(
        event="access_attempt",
        user_id=user_id,
        details={
            "method": method,
            "path": path,
            "status_code": status_code or 0,
        },
        ip_address=ip_address,
    )
