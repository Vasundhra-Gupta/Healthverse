"""Web Push delivery. Scheduling rules live in reminders.py."""
import json
import logging

from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import PushSubscription
from .reminders import (  # noqa: F401 — re-exported for routers
    DEFAULT_SLOTS, MEAL_KINDS, MESSAGES, SLOT_KINDS, clean_slots, due_slots,
    message_for, minutes_of, slot_key,
)

settings = get_settings()
logger = logging.getLogger("healthverse.notify")

# ─── Web Push ─────────────────────────────────────────────────────────────
def push_available() -> bool:
    if not settings.push_configured:
        return False
    try:
        import pywebpush  # noqa: F401
    except ImportError:
        logger.warning("pywebpush is not installed — push notifications disabled.")
        return False
    return True


def _send_one(sub: PushSubscription, payload: dict) -> None:
    from pywebpush import webpush  # lazy: the API still boots without the package

    webpush(
        subscription_info={"endpoint": sub.endpoint,
                           "keys": {"p256dh": sub.p256dh, "auth": sub.auth}},
        data=json.dumps(payload),
        vapid_private_key=settings.vapid_private_key,
        vapid_claims={"sub": settings.vapid_subject},
        ttl=3600,  # a meal reminder is useless after an hour
    )


def send_to_user(db: Session, user_id: int, title: str, body: str,
                 url: str = "/", tag: str = "healthverse") -> int:
    """Send to every device of a user. Returns successful deliveries."""
    if not push_available():
        return 0
    delivered = 0
    subs = db.query(PushSubscription).filter(PushSubscription.user_id == user_id).all()
    payload = {"title": title, "body": body, "url": url, "tag": tag}
    for sub in subs:
        try:
            _send_one(sub, payload)
            delivered += 1
        except Exception as exc:  # noqa: BLE001
            status = getattr(getattr(exc, "response", None), "status_code", None)
            if status in (404, 410):  # expired / permission revoked
                db.delete(sub)
                logger.info("Removed expired push subscription")
            else:
                logger.warning("Push failed (%s): %s", status, exc)
    db.commit()
    return delivered
