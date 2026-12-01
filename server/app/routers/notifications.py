"""Notifications: in-app inbox, reminder settings, Web Push subscriptions, cron job."""
import hmac
import json

from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import current_user, get_offset
from ..errors import DomainError
from ..models import Meal, PushSubscription, ReminderSetting, User
from ..schemas import PushSubscribeIn, PushUnsubscribeIn, ReminderSettingsIn
from ..services import notify, nudges
from ..timeutil import local_now, utc_now

router = APIRouter(tags=["notifications"])
settings = get_settings()
MAX_DEVICES = 5


def _get_settings_row(db: Session, user: User, offset: int) -> ReminderSetting:
    row = db.get(ReminderSetting, user.id)
    if row is None:
        row = ReminderSetting(
            user_id=user.id, enabled=False, tz_offset_minutes=offset,
            slots=json.dumps(notify.DEFAULT_SLOTS), sent="{}",
        )
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def _settings_dict(db: Session, row: ReminderSetting) -> dict:
    devices = db.query(PushSubscription).filter(PushSubscription.user_id == row.user_id).count()
    return {
        "enabled": row.enabled,
        "slots": json.loads(row.slots or "[]"),
        "tz_offset_minutes": row.tz_offset_minutes,
        "push_configured": notify.push_available(),
        "devices": devices,
    }


# ─── In-app inbox ─────────────────────────────────────────────────────────
@router.get("/notifications/inbox")
def inbox(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    """Today's nudges, shaped as notifications. `id` is stable per day so the
    client can remember what was read."""
    day = local_now(offset).strftime("%Y-%m-%d")
    return [
        {**n, "key": f"{day}:{n['id']}"} for n in nudges.build(db, user, offset)
    ]


# ─── Reminder settings ────────────────────────────────────────────────────
@router.get("/notifications/settings")
def get_reminder_settings(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    return _settings_dict(db, _get_settings_row(db, user, offset))


@router.put("/notifications/settings")
def put_reminder_settings(
    body: ReminderSettingsIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    row = _get_settings_row(db, user, offset)
    slots = notify.clean_slots([s.model_dump() for s in body.slots])
    if body.slots and not slots:
        raise DomainError("Reminder times must look like 08:30 (24-hour).", 422)
    row.enabled = body.enabled
    row.slots = json.dumps(slots)
    row.tz_offset_minutes = body.tz_offset_minutes if body.tz_offset_minutes is not None else offset
    row.updated_at = utc_now()
    db.commit()
    return _settings_dict(db, row)


# ─── Web Push ─────────────────────────────────────────────────────────────
@router.get("/notifications/public-key")
def public_key():
    if not notify.push_available():
        raise DomainError("Push notifications are not configured on this server.", 503)
    return {"key": settings.vapid_public_key}


@router.post("/notifications/subscribe")
def subscribe(
    body: PushSubscribeIn,
    user_agent: str | None = Header(default=None),
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    sub = db.query(PushSubscription).filter(PushSubscription.endpoint == body.endpoint).first()
    if sub is None:
        sub = PushSubscription(endpoint=body.endpoint, user_id=user.id,
                               p256dh=body.keys.p256dh, auth=body.keys.auth)
        db.add(sub)
    # Same browser re-subscribing, or another account on this browser: re-assign
    sub.user_id = user.id
    sub.p256dh = body.keys.p256dh
    sub.auth = body.keys.auth
    sub.user_agent = (user_agent or "")[:255] or None
    sub.updated_at = utc_now()
    db.commit()

    extra = (
        db.query(PushSubscription)
        .filter(PushSubscription.user_id == user.id)
        .order_by(PushSubscription.updated_at.desc())
        .offset(MAX_DEVICES)
        .all()
    )
    for e in extra:
        db.delete(e)
    db.commit()
    return {"subscribed": True}


@router.post("/notifications/unsubscribe")
def unsubscribe(
    body: PushUnsubscribeIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    db.query(PushSubscription).filter(
        PushSubscription.endpoint == body.endpoint, PushSubscription.user_id == user.id
    ).delete()
    db.commit()
    return {"subscribed": False}


@router.post("/notifications/test")
def test_push(user: User = Depends(current_user), db: Session = Depends(get_db)):
    if not notify.push_available():
        raise DomainError("Push notifications are not configured on this server.", 503)
    sent = notify.send_to_user(
        db, user.id, "HealthVerse 🎉", "Notifications are working on this device.", "/",
        tag="healthverse-test",
    )
    if not sent:
        raise DomainError("No device could be reached. Turn notifications on first.", 400)
    return {"sent": sent}


# ─── Cron: call every 15 minutes ──────────────────────────────────────────
@router.post("/internal/send-reminders", include_in_schema=False)
def send_reminders(
    window: int = Query(15, ge=5, le=60),
    x_cron_key: str = Header(default=""),
    db: Session = Depends(get_db),
):
    """Cron (cron-job.org / GitHub Actions / Render cron):
    POST /api/internal/send-reminders?window=15  with header  X-Cron-Key: <CRON_SECRET>"""
    if not settings.cron_secret or not hmac.compare_digest(x_cron_key, settings.cron_secret):
        raise DomainError("Forbidden", 403)

    pushed = skipped = 0
    rows = db.query(ReminderSetting).filter(ReminderSetting.enabled.is_(True)).all()
    for row in rows:
        now = local_now(row.tz_offset_minutes or settings.default_tz_offset_minutes)
        today = now.strftime("%Y-%m-%d")
        sent = json.loads(row.sent or "{}")
        sent = {k: v for k, v in sent.items() if v == today}  # forget older days
        slots = json.loads(row.slots or "[]")
        due = notify.due_slots(slots, sent, now.hour * 60 + now.minute, today, window)
        for slot in due:
            sent[notify.slot_key(slot)] = today
            if slot["kind"] in notify.MEAL_KINDS and db.query(Meal).filter(
                Meal.user_id == row.user_id, Meal.local_date == today,
                Meal.meal_type == slot["kind"],
            ).first():
                skipped += 1  # already logged that meal — don't nag
                continue
            title, body, path = notify.message_for(slot["kind"])
            pushed += notify.send_to_user(
                db, row.user_id, title, body, path, tag=f"healthverse-{slot['kind']}"
            )
        row.sent = json.dumps(sent)
    db.commit()
    return {"users": len(rows), "pushed": pushed, "skipped": skipped}
