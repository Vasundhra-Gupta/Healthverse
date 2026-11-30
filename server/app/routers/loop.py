from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..deps import current_user, get_offset
from ..models import User
from ..services import loop

router = APIRouter(tags=["loop"])


@router.get("/loop/impact")
def impact(
    narrate: bool = True,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    return loop.impact(db, user, offset, narrate)