"""Extract nutrition via LLM vision, then score deterministically, then coach."""
import base64
import io
import json
from datetime import datetime

from PIL import Image, ImageOps
from sqlalchemy.orm import Session

from ..errors import DomainError
from ..models import Meal, User
from ..security import crypto
from ..timeutil import local_date_str, local_now, to_iso_z, utc_now
from . import guardrails, meal_scoring
from .llm import llm
from .profile import calorie_target, goal_phrase

EXTRACT_SYSTEM = (
    "You analyse food photos. Return strict JSON only. Never invent numbers "
    "you cannot estimate. Never diagnose. Educational only."
)
EXTRACT_PROMPT = """TASK:EXTRACT_MEAL

Look at this meal photo and return JSON with these keys:
{
  "is_food": true,
  "meal_name": "short human name",
  "confidence": "low|medium|high",
  "items": [
    {"name": "item", "portion": "human portion", "calories": 0, "protein_g": 0,
     "carbs_g": 0, "fat_g": 0, "sat_fat_g": 0, "fiber_g": 0, "sugar_g": 0, "sodium_mg": 0}
  ],
  "tags": [],
  "allergens_detected": [],
  "notes": "short note"
}

Allowed tags ONLY: fried, sugary_drink, ultra_processed, whole_grain, vegetables, lean_protein.
If not food, set is_food=false and stop.
Max 15 items. All numeric fields must be numbers."""

COACH_PROMPT = """TASK:COACH_MEAL

User profile — goal: {goal}; calorie target: {cal}; calories already logged today: {consumed}.

Meal: {name}
Totals: {totals}
Score reasons: {reasons}
Score: {score} / 100
Lab flags: {flags}

Return strict JSON with:
{{
  "headline": "<= 12 words, warm and specific",
  "summary": "2 sentences, honest but kind",
  "swaps": ["3 short swaps you can try next time"],
  "tip": "one small actionable tip"
}}"""


def _default_meal_type(local_hour: int) -> str:
    if local_hour < 11:
        return "breakfast"
    if local_hour < 16:
        return "lunch"
    if local_hour < 19:
        return "snack"
    return "dinner"


def _prepare_image(image_bytes: bytes) -> Image.Image:
    try:
        img = Image.open(io.BytesIO(image_bytes))
    except Exception:
        raise DomainError("Not a readable image.", 400)
    img = ImageOps.exif_transpose(img).convert("RGB")
    img.thumbnail((1024, 1024))
    return img


def _encode_jpeg_b64(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=82)
    return base64.b64encode(buf.getvalue()).decode()


def _coerce_num(v) -> float:
    try:
        n = float(v)
        return max(0.0, n)
    except (TypeError, ValueError):
        return 0.0


def _normalise_items(raw: list) -> list[dict]:
    allowed_tags = {"fried", "sugary_drink", "ultra_processed", "whole_grain",
                    "vegetables", "lean_protein"}
    out = []
    for it in (raw or [])[:15]:
        if not isinstance(it, dict):
            continue
        name = (it.get("name") or "").strip()
        if not name:
            continue
        out.append({
            "name": name,
            "portion": (it.get("portion") or "").strip(),
            "calories": _coerce_num(it.get("calories")),
            "protein_g": _coerce_num(it.get("protein_g")),
            "carbs_g": _coerce_num(it.get("carbs_g")),
            "fat_g": _coerce_num(it.get("fat_g")),
            "sat_fat_g": _coerce_num(it.get("sat_fat_g")),
            "fiber_g": _coerce_num(it.get("fiber_g")),
            "sugar_g": _coerce_num(it.get("sugar_g")),
            "sodium_mg": _coerce_num(it.get("sodium_mg")),
        })
    return out


def _sum_totals(items: list[dict]) -> dict:
    keys = ["calories", "protein_g", "carbs_g", "fat_g", "sat_fat_g",
            "fiber_g", "sugar_g", "sodium_mg"]
    return {k: round(sum(i[k] for i in items), 1) for k in keys}


def _day_summary(db: Session, user_id: int, local_date: str, calorie_target_v: int) -> dict:
    rows = (
        db.query(Meal)
        .filter(Meal.user_id == user_id, Meal.local_date == local_date)
        .all()
    )
    calories = sum((r.calories or 0) for r in rows)
    scores = [r.score for r in rows if r.score is not None]
    return {
        "date": local_date,
        "meals": len(rows),
        "calories": round(calories, 1),
        "calorie_target": calorie_target_v,
        "remaining": max(0, round(calorie_target_v - calories, 1)),
        "avg_score": round(sum(scores) / len(scores), 1) if scores else None,
    }


def _meal_payload(m: Meal) -> dict:
    data = json.loads(crypto.decrypt(m.analysis_enc) or "{}")
    return {
        "id": m.id,
        "meal_type": m.meal_type,
        "source": m.source,
        "name": data.get("name"),
        "confidence": data.get("confidence"),
        "notes": data.get("notes"),
        "items": data.get("items", []),
        "totals": data.get("totals", {}),
        "tags": data.get("tags", []),
        "score": m.score,
        "grade": data.get("grade"),
        "reasons": data.get("reasons", []),
        "warnings": data.get("warnings", []),
        "coach": data.get("coach", {}),
        "has_image": bool(m.image_enc),
        "created_at": to_iso_z(m.created_at),
        "local_date": m.local_date,
    }


def _fallback_coach(score: int, grade: str, reasons: list[dict]) -> dict:
    negatives = [r for r in reasons if r["delta"] < 0]
    summary = negatives[0]["reason"] if negatives else "A balanced choice for your goals."
    return {
        "headline": f"Solid effort — {grade.lower()}",
        "summary": summary,
        "swaps": [
            "Add a side of vegetables next time.",
            "Choose water or unsweetened tea over sugary drinks.",
            "Try a smaller portion of the heaviest item.",
        ],
        "tip": "Small changes repeated are what move your numbers.",
    }


def analyse_meal(
    db: Session,
    user: User,
    *,
    description: str | None,
    image_bytes: bytes | None,
    meal_type: str | None,
    offset: int,
) -> dict:
    now_local = local_now(offset)
    ldate = local_date_str(offset)
    mt = meal_type or _default_meal_type(now_local.hour)

    image_b64 = None
    thumbnail_img = None
    if image_bytes is not None:
        thumbnail_img = _prepare_image(image_bytes)
        image_b64 = _encode_jpeg_b64(thumbnail_img)

    images = [llm._image_part(image_b64)] if image_b64 else None

    if image_b64 or description:
        prompt = EXTRACT_PROMPT
        if description:
            prompt += f"\n\nExtra context from the user: {description}"
        data = llm.ask_json(prompt, system=EXTRACT_SYSTEM, images=images)
    else:
        raise DomainError("Provide an image or a description.", 422)

    if not data.get("is_food", True):
        raise DomainError("I couldn't find food in that. Try a clearer photo or describe it.", 422)

    items = _normalise_items(data.get("items"))
    totals = _sum_totals(items)
    tags = [t for t in (data.get("tags") or []) if t in {
        "fried", "sugary_drink", "ultra_processed", "whole_grain",
        "vegetables", "lean_protein",
    }]
    allergens = [a for a in (data.get("allergens_detected") or []) if isinstance(a, str)]

    target, _ = calorie_target(user)
    flags = meal_scoring.lab_flags(db, user.id)

    scored = meal_scoring.score_meal(
        totals=totals,
        tags=tags,
        meal_type=mt,
        calorie_target=target,
        flags=flags,
        allergies=user.allergies,
        item_names=[i["name"] for i in items],
        allergens_detected=allergens,
    )

    day_so_far = _day_summary(db, user.id, ldate, target)
    coach_prompt = COACH_PROMPT.format(
        goal=goal_phrase(user),
        cal=target,
        consumed=int(day_so_far["calories"]),
        name=(data.get("meal_name") or "Meal"),
        totals=json.dumps(totals),
        reasons=json.dumps(scored["reasons"]),
        score=scored["score"],
        flags=", ".join(flags) or "none",
    )
    try:
        coach_raw = llm.ask_json(coach_prompt)
        coach = {
            "headline": str(coach_raw.get("headline", ""))[:120],
            "summary": str(coach_raw.get("summary", "")),
            "swaps": [str(s) for s in (coach_raw.get("swaps") or [])][:3],
            "tip": str(coach_raw.get("tip", "")),
        }
        coach["headline"], _ = guardrails.apply(coach["headline"], add_disclaimer=False)
        coach["summary"], _ = guardrails.apply(coach["summary"], add_disclaimer=False)
    except Exception:
        coach = _fallback_coach(scored["score"], scored["grade"], scored["reasons"])

    payload = {
        "name": (data.get("meal_name") or "Meal")[:80],
        "confidence": data.get("confidence", "medium"),
        "notes": data.get("notes", ""),
        "items": items,
        "totals": totals,
        "tags": tags,
        "grade": scored["grade"],
        "reasons": scored["reasons"],
        "warnings": scored["warnings"],
        "coach": coach,
        "meal_type": mt,
        "source": "photo" if image_b64 else "text",
        "description": description,
    }

    meal = Meal(
        user_id=user.id,
        meal_type=mt,
        source=payload["source"],
        description=description,
        local_date=ldate,
        created_at=utc_now(),
        score=scored["score"],
        calories=totals.get("calories"),
        analysis_enc=crypto.encrypt(json.dumps(payload)),
        image_enc=crypto.encrypt(image_b64) if image_b64 else None,
    )
    db.add(meal)
    db.commit()
    db.refresh(meal)

    out = _meal_payload(meal)
    out["day"] = _day_summary(db, user.id, ldate, target)
    return out


def meal_from_text(
    db: Session, user: User, *, description: str, meal_type: str | None, offset: int
) -> dict:
    return analyse_meal(
        db, user, description=description, image_bytes=None,
        meal_type=meal_type, offset=offset,
    )


def meal_detail(db: Session, user: User, meal_id: int, offset: int) -> dict:
    m = db.query(Meal).filter(Meal.id == meal_id, Meal.user_id == user.id).first()
    if not m:
        raise DomainError("Meal not found", 404)
    payload = _meal_payload(m)
    target, _ = calorie_target(user)
    payload["day"] = _day_summary(db, user.id, m.local_date, target)
    return payload


def meal_image_bytes(db: Session, user: User, meal_id: int) -> bytes:
    m = db.query(Meal).filter(Meal.id == meal_id, Meal.user_id == user.id).first()
    if not m or not m.image_enc:
        raise DomainError("Meal image not found", 404)
    b64 = crypto.decrypt(m.image_enc)
    return base64.b64decode(b64)