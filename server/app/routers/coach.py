# backend/app/routers/coach.py
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user, get_offset
from ..models import Meal, User
from ..services import meal_vision, nudges
from ..services.progress import summary as progress_summary
from ..services.trends import trends_summary
from ..services.context import build_context
from ..timeutil import local_date_str

router = APIRouter(tags=["coach"])

@router.get("/coach/nudges")
def get_nudges(user: User = Depends(current_user), db: Session = Depends(get_db),
               offset: int = Depends(get_offset)):
    return nudges.build(db, user, offset)


@router.get("/coach/dashboard")
def dashboard(user: User = Depends(current_user), db: Session = Depends(get_db),
              offset: int = Depends(get_offset)):
    prog = progress_summary(db, user, offset)
    ldate = local_date_str(offset)
    today_meals = (
        db.query(Meal).filter(Meal.user_id == user.id, Meal.local_date == ldate).all()
    )
    kcal = round(sum((m.calories or 0) for m in today_meals), 1)
    target = prog["week"]["components"].get("nutrition") and 2000 or 2000
    from ..services.profile import calorie_target
    target, _ = calorie_target(user)
    scores = [m.score for m in today_meals if m.score is not None]
    latest = (
        db.query(Meal).filter(Meal.user_id == user.id, Meal.local_date == ldate)
        .order_by(Meal.created_at.desc()).first()
    )
    latest_payload = meal_vision._meal_payload(latest) if latest else None
    flags = trends_summary(db, user.id)
    ndg = nudges.build(db, user, offset)
    check = __import__("app.services.checkins", fromlist=["ensure_today"]).ensure_today(db, user, offset)

    greeting_hour = __import__("app.timeutil", fromlist=["local_now"]).local_now(offset).hour
    greeting = (
        "Good morning" if greeting_hour < 12
        else "Good afternoon" if greeting_hour < 17
        else "Good evening"
    )
    if user.name:
        greeting += f", {user.name.split(' ')[0]}"

    from ..services.profile import profile_dict
    return {
        "greeting": greeting,
        "date": ldate,
        "profile": profile_dict(user),
        "today": {
            "calories": kcal,
            "calorie_target": target,
            "remaining": max(0, round(target - kcal, 1)),
            "avg_score": round(sum(scores) / len(scores), 1) if scores else None,
            "meals_logged": len(today_meals),
        },
        "week": prog["week"],
        "delta": prog["delta"],
        "streak": prog["streak"],
        "badges_earned": prog["badges_earned"],
        "pending_checkins": len(check["pending"]),
        "nudges": ndg[:3],
        "lab_flags": flags,
        "latest_meal": latest_payload,
    }