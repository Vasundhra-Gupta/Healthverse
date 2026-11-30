"""Check-in endpoints."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user, get_offset
from ..models import DailyLog, User
from ..schemas import CheckinAnswerIn
from ..services import checkins as checkins_service
from ..timeutil import local_date_str

router = APIRouter(tags=["checkins"])


@router.get("/checkins/today")
def today(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    return checkins_service.ensure_today(db, user, offset)


@router.post("/checkins/{checkin_id}/answer")
def answer(
    checkin_id: int,
    body: CheckinAnswerIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    return checkins_service.apply_answer(db, user, checkin_id, body.answer)


@router.post("/checkins/{checkin_id}/skip")
def skip(
    checkin_id: int,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    return checkins_service.skip(db, user, checkin_id)


@router.get("/checkins/log")
def log(
    days: int = 14,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(DailyLog)
        .filter(DailyLog.user_id == user.id)
        .order_by(DailyLog.date.desc())
        .limit(days)
        .all()
    )
    return [
        {
            "date": r.date,
            "sleep_hours": r.sleep_hours,
            "energy": r.energy,
            "mood": r.mood,
            "water_glasses": r.water_glasses,
            "activity_minutes": r.activity_minutes,
            "weight_kg": r.weight_kg,
            "goal_progress": r.goal_progress,
        }
        for r in rows
    ]