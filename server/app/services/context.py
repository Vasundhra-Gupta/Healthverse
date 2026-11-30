"""Build a compact user-context blob for every LLM call."""
from sqlalchemy import desc
from sqlalchemy.orm import Session

from ..models import ChatMessage, DailyLog, Meal, User
from ..security import crypto
from ..timeutil import local_date_str
from .profile import calorie_target, goal_phrase, profile_dict
from .trends import trends_summary
from .vector_store import VectorStore


def build_context(db: Session, user: User, query: str, offset: int) -> str:
    ldate = local_date_str(offset)
    profile = profile_dict(user)
    target = profile["calorie_target"]

    today_meals = (
        db.query(Meal).filter(Meal.user_id == user.id, Meal.local_date == ldate).all()
    )
    kcal = sum((m.calories or 0) for m in today_meals)
    scores = [m.score for m in today_meals if m.score is not None]
    avg = round(sum(scores) / len(scores), 1) if scores else None

    sleep = db.query(DailyLog).filter(
        DailyLog.user_id == user.id, DailyLog.date == ldate
    ).first()

    lines = [
        f"User: {user.name or 'User'}",
        f"Goal: {goal_phrase(user)}",
        f"Age/Sex: {profile['age'] or '?'} / {profile['sex'] or '?'}",
        f"Conditions: {user.conditions or 'none'}",
        f"Allergies: {user.allergies or 'none'}",
        f"Diet: {user.preferences or 'none'}",
        f"Calorie target: {target} kcal",
        f"Today: {len(today_meals)} meals, {round(kcal)} kcal, avg score {avg if avg is not None else '—'}",
    ]
    if sleep:
        lines.append(
            f"Sleep: {sleep.sleep_hours or '?'} h; energy: {sleep.energy or '?'} /5; "
            f"water: {sleep.water_glasses or '?'} glasses"
        )

    flags = trends_summary(db, user.id)
    if flags:
        lines.append("Lab flags: " + ", ".join(flags))

    trends_text = trends_summary(db, user.id, verbose=True)
    if trends_text:
        lines.append("\nLab trends:\n" + trends_text)

    try:
        passages = VectorStore(db).search(user.id, query, top_k=4)
        if passages:
            lines.append("\nRelevant report excerpts:\n" + "\n---\n".join(passages))
    except Exception:
        pass

    return "\n".join(lines)