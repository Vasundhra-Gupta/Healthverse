"""Food database: search, categories, and a parse preview for typed meals."""
from fastapi import APIRouter, Depends, Query

from ..deps import current_user
from ..errors import DomainError
from ..models import User
from ..services import food_db

router = APIRouter(tags=["foods"])


@router.get("/foods/search")
def search(
    q: str = Query(default="", max_length=80),
    category: str | None = Query(default=None, max_length=40),
    limit: int = Query(default=30, ge=1, le=100),
    _: User = Depends(current_user),
):
    return food_db.search(q, category=category, limit=limit)


@router.get("/foods/categories")
def categories(_: User = Depends(current_user)):
    return food_db.categories()


@router.get("/foods/parse")
def parse(text: str = Query(min_length=1, max_length=500), _: User = Depends(current_user)):
    """Preview how a typed meal will be matched (before logging it)."""
    parts = food_db.parse_text(text)
    return [
        {
            "text": p["text"],
            "quantity": p["quantity"],
            "food": food_db.public(p["food"]) if p["food"] else None,
            "candidates": p.get("candidates", []),
        }
        for p in parts
    ]


@router.get("/foods/{food_id}")
def get_food(food_id: str, _: User = Depends(current_user)):
    food = food_db.get(food_id)
    if not food:
        raise DomainError("Food not found", 404)
    return food_db.public(food)
