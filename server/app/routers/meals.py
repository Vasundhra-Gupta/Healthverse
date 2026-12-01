"""Meals: photo upload, text, food-database picks, today, list, detail, image, delete."""
import re

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import current_user, get_offset
from ..errors import DomainError
from ..models import Meal, User
from ..schemas import FoodMealIn, TextMealIn
from ..services import meal_vision
from ..services.profile import calorie_target
from ..timeutil import local_date_str

router = APIRouter(tags=["meals"])
settings = get_settings()

_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


@router.post("/meals/photo")
async def upload_photo(
    image: UploadFile = File(...),
    meal_type: str | None = Form(default=None),
    note: str | None = Form(default=None),
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    data = await image.read()
    if not data:
        raise DomainError("Empty image.", 422)
    if len(data) > settings.max_image_mb * 1024 * 1024:
        raise DomainError("Image too large.", 413)
    return meal_vision.analyse_meal(
        db, user, description=note, image_bytes=data, meal_type=meal_type, offset=offset
    )


@router.post("/meals/text")
def analyse_text(
    body: TextMealIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    return meal_vision.meal_from_text(
        db, user, description=body.description, meal_type=body.meal_type, offset=offset
    )


@router.post("/meals/foods")
def log_from_foods(
    body: FoodMealIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    """Log foods picked from the food database (no AI needed for the numbers)."""
    return meal_vision.meal_from_foods(
        db, user,
        selection=[i.model_dump() for i in body.items],
        meal_type=body.meal_type, note=body.note, offset=offset,
    )


@router.get("/meals/today")
def today(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    ldate = local_date_str(offset)
    rows = (
        db.query(Meal)
        .filter(Meal.user_id == user.id, Meal.local_date == ldate)
        .order_by(Meal.created_at.asc())
        .all()
    )
    target, _ = calorie_target(user)
    meals = [meal_vision._meal_payload(m) for m in rows]
    kcal = sum((m["totals"] or {}).get("calories", 0) or 0 for m in meals)
    scores = [m["score"] for m in meals if m["score"] is not None]
    return {
        "summary": {
            "date": ldate,
            "meals": len(meals),
            "calories": round(kcal, 1),
            "calorie_target": target,
            "remaining": max(0, round(target - kcal, 1)),
            "avg_score": round(sum(scores) / len(scores), 1) if scores else None,
        },
        "meals": meals,
    }


@router.get("/meals")
def list_meals(
    date: str | None = None,
    limit: int = 20,
    skip: int = Query(default=0, alias="offset", ge=0),
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Meal).filter(Meal.user_id == user.id)
    if date:
        if not _DATE.match(date):
            raise DomainError("date must be YYYY-MM-DD.", 422)
        q = q.filter(Meal.local_date == date)
    rows = (
        q.order_by(Meal.created_at.desc(), Meal.id.desc())
        .offset(skip)
        .limit(max(1, min(limit, 100)))
        .all()
    )
    target, _ = calorie_target(user)
    items = []
    for m in rows:
        payload = meal_vision._meal_payload(m)
        payload["day"] = {"calorie_target": target}
        items.append(payload)
    return items


@router.get("/meals/{meal_id}")
def detail(
    meal_id: int,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
    offset: int = Depends(get_offset),
):
    return meal_vision.meal_detail(db, user, meal_id, offset)


@router.get("/meals/{meal_id}/image")
def image(
    meal_id: int,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    data = meal_vision.meal_image_bytes(db, user, meal_id)
    return Response(
        content=data, media_type="image/jpeg",
        headers={"Cache-Control": "private, max-age=86400"},
    )


@router.delete("/meals/{meal_id}")
def delete(
    meal_id: int,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    m = db.query(Meal).filter(Meal.id == meal_id, Meal.user_id == user.id).first()
    if not m:
        raise DomainError("Meal not found", 404)
    db.delete(m)
    db.commit()
    return {"ok": True}
