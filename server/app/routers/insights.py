from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import current_user, get_offset
from ..models import User
from ..services import guardrails, trends
from ..services.context import build_context
from ..services.llm import llm

router = APIRouter(tags=["insights"])


@router.get("/insights/trends")
def get_trends(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Per-metric lab trends."""
    return trends.trends(db, user.id)


@router.get("/insights/plan")
def plan(user: User = Depends(current_user), db: Session = Depends(get_db),
         offset: int = Depends(get_offset)):
    ctx = build_context(db, user, "7 day meal plan", offset)
    prompt = (
        "TASK:WEEK_PLAN\n\n"
        "Using the context below, write a warm 7-day plan in Markdown with short "
        "breakfast / lunch / dinner / snack ideas per day, matched to the user's "
        "goal, allergies and calorie target. Keep it under 400 words.\n\n" + ctx
    )
    text = llm.ask(prompt, raise_on_error=True)  # 503 -> client shows "try again"
    text, _ = guardrails.apply(text)
    return {"plan": text}