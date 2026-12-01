"""Proactive, adaptive daily check-ins."""
import json
from datetime import timedelta

from sqlalchemy.orm import Session

from ..errors import DomainError
from ..models import CheckIn, DailyLog, Meal, User
from ..timeutil import as_utc, local_date_str, local_now, utc_now
from .profile import goal_phrase

MAX_PENDING = 4
MAX_TOTAL = 8

GOAL_OPTIONS = ["lose_weight", "gain_muscle", "maintain", "eat_healthier", "manage_condition"]
GOAL_TITLES = ["Lose weight", "Gain muscle", "Maintain", "Eat healthier", "Manage a condition"]

MOODS = ["great", "good", "neutral", "low", "stressed"]


INT_KEYS = {"energy", "water_glasses", "activity_minutes", "goal_progress"}
LOG_KEYS = {"sleep_hours", "energy", "water_glasses", "activity_minutes", "weight_kg",
            "goal_progress", "mood"}


def _candidates(db: Session, user: User, offset: int, date: str) -> list[dict]:
    now = local_now(offset)
    log = db.query(DailyLog).filter(DailyLog.user_id == user.id, DailyLog.date == date).first()
    items: list[dict] = []

    if not user.goal_type:
        items.append({
            "key": "goal_type", "kind": "choice",
            "prompt": "What's your main goal right now?",
            "meta": {"options": GOAL_OPTIONS, "titles": GOAL_TITLES},
        })
    if user.baseline_satisfaction is None:
        items.append({
            "key": "baseline_satisfaction", "kind": "scale",
            "prompt": "How do you feel about your current health overall?",
            "meta": {"min": 1, "max": 5, "labels": [
                {"emoji": "😞", "label": "Struggling"},
                {"emoji": "😐", "label": "Okay"},
                {"emoji": "🙂", "label": "Fine"},
                {"emoji": "😄", "label": "Good"},
                {"emoji": "🤩", "label": "Great"},
            ]},
        })

    latest_meal = (
        db.query(Meal)
        .filter(Meal.user_id == user.id, Meal.local_date == date)
        .order_by(Meal.created_at.desc())
        .first()
    )
    if latest_meal:
        items.append({
            "key": f"meal_feel_{latest_meal.id}", "kind": "choice",
            "prompt": f"How did {latest_meal.meal_type or 'your meal'} leave you feeling?",
            "meta": {
                "options": ["energized", "satisfied", "heavy", "still_hungry"],
                "titles": ["Energized", "Satisfied", "Heavy", "Still hungry"],
            },
        })

    if now.hour < 15 and (not log or log.sleep_hours is None):
        items.append({
            "key": "sleep_hours", "kind": "number",
            "prompt": "How many hours did you sleep last night?",
            "meta": {"min": 0, "max": 14, "step": 0.5, "unit": "h"},
        })
    if not log or log.energy is None:
        items.append({
            "key": "energy", "kind": "scale",
            "prompt": "How's your energy right now?",
            "meta": {"min": 1, "max": 5, "labels": [
                {"emoji": "🪫", "label": "Drained"},
                {"emoji": "😴", "label": "Low"},
                {"emoji": "🙂", "label": "Okay"},
                {"emoji": "⚡", "label": "Good"},
                {"emoji": "🚀", "label": "Great"},
            ]},
        })
    if now.hour >= 12 and (not log or log.water_glasses is None):
        items.append({
            "key": "water_glasses", "kind": "number",
            "prompt": "How many glasses of water so far?",
            "meta": {"min": 0, "max": 20, "step": 1, "unit": "glasses"},
        })
    if now.hour >= 17 and (not log or log.activity_minutes is None):
        items.append({
            "key": "activity_minutes", "kind": "number",
            "prompt": "How active have you been today?",
            "meta": {"min": 0, "max": 300, "step": 5, "unit": "min"},
        })
    if now.hour >= 18 and (not log or log.mood is None):
        items.append({
            "key": "mood", "kind": "choice",
            "prompt": "How's your mood?",
            "meta": {"options": MOODS, "titles": [m.capitalize() for m in MOODS]},
        })

    last_gp = (
        db.query(CheckIn)
        .filter(CheckIn.user_id == user.id, CheckIn.key == "goal_progress",
                CheckIn.answered_at.isnot(None))
        .order_by(CheckIn.answered_at.desc())
        .first()
    )
    stale = not last_gp or as_utc(last_gp.answered_at) < utc_now() - timedelta(days=7)
    if user.goal_type and stale:
        items.append({
            "key": "goal_progress", "kind": "scale",
            "prompt": f"How is progress toward your goal to {goal_phrase(user)}?",
            "meta": {"min": 1, "max": 5, "labels": [
                {"emoji": "😔", "label": "Off track"},
                {"emoji": "🙁", "label": "Slow"},
                {"emoji": "😐", "label": "Okay"},
                {"emoji": "🙂", "label": "Good"},
                {"emoji": "🎯", "label": "On track"},
            ]},
        })

    return items


def ensure_today(db: Session, user: User, offset: int) -> dict:
    date = local_date_str(offset)
    existing = (
        db.query(CheckIn)
        .filter(CheckIn.user_id == user.id, CheckIn.date == date)
        .order_by(CheckIn.created_at.asc())
        .all()
    )
    existing_keys = {c.key for c in existing}
    pending_count = sum(1 for c in existing if c.status == "pending")
    total = len(existing)

    if pending_count < MAX_PENDING and total < MAX_TOTAL:
        added = False
        for cand in _candidates(db, user, offset, date):
            if cand["key"] in existing_keys:
                continue
            db.add(CheckIn(
                user_id=user.id, date=date, key=cand["key"], kind=cand["kind"],
                prompt=cand["prompt"], meta=json.dumps(cand["meta"]), status="pending",
            ))
            existing_keys.add(cand["key"])
            pending_count += 1
            total += 1
            added = True
            if pending_count >= MAX_PENDING or total >= MAX_TOTAL:
                break
        if added:
            db.commit()

    rows = (
        db.query(CheckIn)
        .filter(CheckIn.user_id == user.id, CheckIn.date == date)
        .order_by(CheckIn.created_at.asc())
        .all()
    )
    return {
        "date": date,
        "pending": [_serialize(c) for c in rows if c.status == "pending"],
        "done": [_serialize(c) for c in rows if c.status in ("answered", "skipped")],
    }


def _serialize(c: CheckIn) -> dict:
    return {
        "id": c.id, "key": c.key, "kind": c.kind, "prompt": c.prompt,
        "meta": json.loads(c.meta or "{}"), "status": c.status, "answer": c.answer,
    }


def _validate(c: CheckIn, answer):
    meta = json.loads(c.meta or "{}")
    if c.kind == "scale":
        try:
            v = int(answer)
        except (ValueError, TypeError):
            raise DomainError("Answer must be a number.", 422)
        if v < meta.get("min", 1) or v > meta.get("max", 5):
            raise DomainError("Answer out of range.", 422)
        return v
    if c.kind == "number":
        try:
            v = float(answer)
        except (ValueError, TypeError):
            raise DomainError("Answer must be a number.", 422)
        if v < meta.get("min", 0) or v > meta.get("max", 999):
            raise DomainError("Answer out of range.", 422)
        return v
    if c.kind == "choice":
        opts = meta.get("options", [])
        if answer not in opts:
            raise DomainError("Answer must be one of the options.", 422)
        return answer
    return str(answer)


def _feedback(key: str, value) -> str:
    if key == "sleep_hours":
        return ("Sleep under 6 h can make you hungrier — try a protein-rich breakfast."
                if float(value) < 6 else "Nice — steady sleep is doing a lot of good.")
    if key == "water_glasses":
        return "Every glass counts — aim for 6–8 across the day."
    if key == "energy":
        return ("Low energy tip: a short walk or a glass of water can help."
                if int(value) <= 2 else "Good energy — keep the momentum.")
    if key == "activity_minutes":
        return ("Nice moving today — even 10-minute walks after meals add up."
                if float(value) >= 20 else "A 10-minute walk after dinner is an easy win.")
    if key == "mood":
        return ("Rough day? Be gentle with yourself — a short walk or early night helps."
                if value in ("low", "stressed") else "Love that. Keep doing what's working.")
    if key == "goal_progress":
        return ("Progress isn't linear — pick one small habit for this week."
                if int(value) <= 2 else "You're moving in the right direction.")
    if key.startswith("meal_feel_"):
        if value == "heavy":
            return "Feeling heavy? A slightly smaller portion next time often helps."
        if value == "still_hungry":
            return "Still hungry? Add fibre or protein to the next meal."
        return "Thanks for the check-in."
    return "Got it — thanks for telling me."


def apply_answer(db: Session, user: User, checkin_id: int, answer) -> dict:
    c = (
        db.query(CheckIn)
        .filter(CheckIn.id == checkin_id, CheckIn.user_id == user.id)
        .first()
    )
    if not c:
        raise DomainError("Check-in not found", 404)
    if c.status != "pending":
        raise DomainError("Already answered.", 409)

    value = _validate(c, answer)
    if c.key in INT_KEYS:
        value = int(round(float(value)))
    c.answer = str(value)
    c.status = "answered"
    c.answered_at = utc_now()

    key = c.key
    if key == "goal_type":
        user.goal_type = str(value)
    elif key == "baseline_satisfaction":
        user.baseline_satisfaction = int(value)
    elif key in LOG_KEYS:
        log = (
            db.query(DailyLog)
            .filter(DailyLog.user_id == user.id, DailyLog.date == c.date)
            .first()
        )
        if log is None:
            log = DailyLog(user_id=user.id, date=c.date)
            db.add(log)
        setattr(log, key, str(value) if key == "mood" else value)
        if key == "weight_kg":
            user.weight_kg = float(value)

    db.commit()
    remaining = (
        db.query(CheckIn)
        .filter(CheckIn.user_id == user.id, CheckIn.date == c.date, CheckIn.status == "pending")
        .all()
    )
    return {
        "feedback": _feedback(key, value),
        "profile": {
            "goal_type": user.goal_type,
            "baseline_satisfaction": user.baseline_satisfaction,
            "weight_kg": user.weight_kg,
        },
        "pending": [_serialize(x) for x in remaining],
    }


def skip(db: Session, user: User, checkin_id: int) -> dict:
    c = (
        db.query(CheckIn)
        .filter(CheckIn.id == checkin_id, CheckIn.user_id == user.id)
        .first()
    )
    if not c:
        raise DomainError("Check-in not found", 404)
    if c.status != "pending":
        raise DomainError("Already resolved.", 409)
    c.status = "skipped"
    db.commit()
    return {"ok": True}