from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import current_user, get_offset
from ..models import User
from ..services import progress as progress_service

router = APIRouter(tags=["progress"])


@router.get("/progress/summary")
def summary(user: User = Depends(current_user), db: Session = Depends(get_db),
            offset: int = Depends(get_offset)):
    return progress_service.summary(db, user, offset)


@router.get("/progress/history")
def history(weeks: int = 8, user: User = Depends(current_user),
            db: Session = Depends(get_db), offset: int = Depends(get_offset)):
    return progress_service.history(db, user, offset, weeks)


@router.get("/progress/calendar")
def calendar(days: int = 60, user: User = Depends(current_user),
             db: Session = Depends(get_db), offset: int = Depends(get_offset)):
    return progress_service.calendar(db, user, offset, days)