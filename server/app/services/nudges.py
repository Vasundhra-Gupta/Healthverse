"""Rule-based nudges, sorted by priority."""
from sqlalchemy.orm import Session

from ..models import Document, Meal, User
from ..timeutil import local_date_str, local_now
from .progress import summary as progress_summary


def build(db: Session, user: User, offset: int) -> list[dict]:
    now = local_now(offset)
    ldate = local_date_str(offset)
    items: list[dict] = []

    from .checkins import ensure_today
    today = ensure_today(db, user, offset)
    if today["pending"]:
        items.append({
            "id": "checkin_pending", "type": "checkin", "priority": 1,
            "title": f"{len(today['pending'])} quick question"
                     f"{'s' if len(today['pending']) > 1 else ''}",
            "message": "Two minutes to help your coach help you.",
            "cta": {"label": "Open check-in", "route": "/checkins"},
        })

    meals_today = (
        db.query(Meal).filter(Meal.user_id == user.id, Meal.local_date == ldate).count()
    )
    if meals_today == 0 and now.hour >= 9:
        label = "breakfast" if now.hour < 11 else "lunch" if now.hour < 16 else "dinner"
        items.append({
            "id": "log_meal", "type": "meal", "priority": 2,
            "title": f"Snap your {label}",
            "message": "A 5-second photo is enough — I'll do the rest.",
            "cta": {"label": "Log a meal", "route": "/meals/new"},
        })

    prog = progress_summary(db, user, offset)
    if prog["streak"]["at_risk"] and now.hour >= 18:
        items.append({
            "id": "streak_risk", "type": "streak", "priority": 1,
            "title": "Your streak is on the line",
            "message": "Log a quick meal or check-in to keep it alive.",
            "cta": {"label": "Log something", "route": "/meals/new"},
        })
    if prog["delta"] is not None and prog["delta"] >= 5:
        items.append({
            "id": "celebrate", "type": "celebrate", "priority": 3,
            "title": f"Your score is up {prog['delta']} points",
            "message": "Whatever you're doing, keep doing it.",
            "cta": {"label": "See progress", "route": "/progress"},
        })

    last_doc = (
        db.query(Document)
        .filter(Document.user_id == user.id)
        .order_by(Document.report_date.desc())
        .first()
    )
    from datetime import timedelta
    if last_doc is None or (now.replace(tzinfo=None) - last_doc.report_date.replace(tzinfo=None)) > timedelta(days=90):
        items.append({
            "id": "new_report", "type": "report", "priority": 4,
            "title": "Refresh your lab picture",
            "message": "A new report helps me connect habits to your numbers.",
            "cta": {"label": "Upload report", "route": "/reports"},
        })

    items.sort(key=lambda i: i["priority"])
    return items