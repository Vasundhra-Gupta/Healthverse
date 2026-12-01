"""Coach: nudges + the home dashboard in one call."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user, get_offset
from ..models import Meal, User
from ..services import meal_vision, nudges
from ..services.checkins import ensure_today
from ..services.profile import calorie_target, profile_dict
from ..services.progress import summary as progress_summary
from ..services.trends import trends_summary
from ..timeutil import local_date_str, local_now

router = APIRouter(tags=["coach"])


@router.get("/coach/nudges")
def get_nudges(user: User = Depends(current_user), db: Session = Depends(get_db),
               offset: int = Depends(get_offset)):
    return nudges.build(db, user, offset)


def _greeting(user: User, offset: int) -> str:
    hour = local_now(offset).hour
    greeting = (
        "Good morning" if 5 <= hour < 12
        else "Good afternoon" if 12 <= hour < 17
        else "Good evening" if 17 <= hour < 22
        else "Hello, night owl"
    )
    if user.name:
        greeting += f", {user.name.split(' ')[0]}"
    return greeting


@router.get("/coach/dashboard")
def dashboard(user: User = Depends(current_user), db: Session = Depends(get_db),
              offset: int = Depends(get_offset)):
    prog = progress_summary(db, user, offset)
    ldate = local_date_str(offset)
    today_meals = (
        db.query(Meal)
        .filter(Meal.user_id == user.id, Meal.local_date == ldate)
        .order_by(Meal.created_at.desc())
        .all()
    )
    kcal = round(sum((m.calories or 0) for m in today_meals), 1)
    target, _ = calorie_target(user)
    scores = [m.score for m in today_meals if m.score is not None]

    macros = {"protein_g": 0.0, "carbs_g": 0.0, "fat_g": 0.0, "fiber_g": 0.0}
    payloads = [meal_vision._meal_payload(m) for m in today_meals]
    for p in payloads:
        for k in macros:
            macros[k] += float((p.get("totals") or {}).get(k) or 0)
    macros = {k: round(v, 1) for k, v in macros.items()}

    check = ensure_today(db, user, offset)
    ndg = nudges.build(db, user, offset, prog=prog, today=check)

    return {
        "greeting": _greeting(user, offset),
        "date": ldate,
        "profile": profile_dict(user),
        "today": {
            "calories": kcal,
            "calorie_target": target,
            "remaining": max(0, round(target - kcal, 1)),
            "avg_score": round(sum(scores) / len(scores), 1) if scores else None,
            "meals_logged": len(today_meals),
            "macros": macros,
        },
        "week": prog["week"],
        "delta": prog["delta"],
        "streak": prog["streak"],
        "badges_earned": prog["badges_earned"],
        "pending_checkins": len(check["pending"]),
        "nudges": ndg[:3],
        "lab_flags": trends_summary(db, user.id) or [],
        "latest_meal": payloads[0] if payloads else None,
        "today_meals": payloads[:6],
    }
