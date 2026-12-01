"""Extract nutrition (food database first, LLM vision/text second), score
deterministically, then coach."""
import base64
import io
import json

from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy.orm import Session

from ..errors import DomainError, LLMUnavailable
from ..models import Meal, User
from ..security import crypto
from ..timeutil import local_date_str, local_now, to_iso_z, utc_now
from . import food_db, guardrails, meal_scoring
from .llm import llm
from .profile import calorie_target, goal_phrase

MEAL_TYPES = {"breakfast", "lunch", "dinner", "snack"}
ALLOWED_TAGS = {"fried", "sugary_drink", "ultra_processed", "whole_grain",
                "vegetables", "lean_protein"}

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
Max 15 items. All numeric fields must be numbers. Indian home-style portions are common."""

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


def _meal_type(meal_type: str | None, offset: int) -> str:
    mt = (meal_type or "").strip().lower()
    return mt if mt in MEAL_TYPES else _default_meal_type(local_now(offset).hour)


def _prepare_image(image_bytes: bytes) -> Image.Image:
    try:
        img = Image.open(io.BytesIO(image_bytes))
        img = ImageOps.exif_transpose(img).convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError):
        raise DomainError("Not a readable image.", 400)
    img.thumbnail((1024, 1024))
    return img


def _encode_jpeg_b64(img: Image.Image) -> str:
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=82)
    return base64.b64encode(buf.getvalue()).decode()


def _coerce_num(v) -> float:
    try:
        n = float(v)
        return max(0.0, n) if n == n else 0.0  # NaN guard
    except (TypeError, ValueError):
        return 0.0


def _normalise_items(raw: list) -> list[dict]:
    out = []
    for it in (raw if isinstance(raw, list) else [])[:15]:
        if not isinstance(it, dict):
            continue
        name = str(it.get("name") or "").strip()
        if not name:
            continue
        item = {"name": name[:80], "portion": str(it.get("portion") or "").strip()[:60]}
        for k in food_db.NUTRIENT_KEYS:
            item[k] = _coerce_num(it.get(k))
        if it.get("food_id"):
            item["food_id"] = str(it["food_id"])
            item["quantity"] = _coerce_num(it.get("quantity")) or 1.0
        out.append(item)
    return out


def _sum_totals(items: list[dict]) -> dict:
    return {k: round(sum(i[k] for i in items), 1) for k in food_db.NUTRIENT_KEYS}


def _confidence(value) -> str:
    v = str(value or "").lower()
    return v if v in ("low", "medium", "high") else "medium"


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
    try:
        data = json.loads(crypto.decrypt(m.analysis_enc) or "{}")
    except Exception:  # noqa: BLE001 — undecryptable row (e.g. key changed)
        data = {}
    return {
        "id": m.id,
        "meal_type": m.meal_type,
        "source": m.source,
        "name": data.get("name"),
        "confidence": data.get("confidence"),
        "notes": data.get("notes"),
        "description": m.description,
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
    positives = [r for r in reasons if r["delta"] > 0]
    if score >= 80:
        headline = "Lovely, balanced choice"
    elif score >= 60:
        headline = "A good meal with room to tweak"
    elif score >= 40:
        headline = "Okay meal — a few easy upgrades"
    else:
        headline = "Let's make the next one lighter"
    summary = " ".join(filter(None, [
        positives[0]["reason"] if positives else "",
        negatives[0]["reason"] if negatives else "A balanced choice for your goals.",
    ]))
    return {
        "headline": headline,
        "summary": summary,
        "swaps": [
            "Add a side of vegetables or salad next time.",
            "Choose water, chaas or unsweetened tea over sugary drinks.",
            "Try a smaller portion of the heaviest item.",
        ],
        "tip": "Small changes repeated are what move your numbers.",
    }


# ─── Extraction ───────────────────────────────────────────────────────────
def _extract_with_llm(description: str | None, image_b64: str | None) -> dict:
    prompt = EXTRACT_PROMPT
    if description:
        prompt += f"\n\nExtra context from the user: {description}"
    images = [llm._image_part(image_b64)] if image_b64 else None
    data = llm.ask_json(prompt, system=EXTRACT_SYSTEM, images=images)
    if not data.get("is_food", True):
        raise DomainError("I couldn't find food in that. Try a clearer photo or describe it.", 422)
    items = _normalise_items(data.get("items"))
    if not items:
        raise DomainError("I couldn't work out the foods. Try describing them, e.g. '2 roti, dal'.", 422)
    return {
        "name": str(data.get("meal_name") or "Meal")[:80],
        "confidence": _confidence(data.get("confidence")),
        "notes": str(data.get("notes") or "")[:300],
        "items": items,
        "tags": [t for t in (data.get("tags") or []) if t in ALLOWED_TAGS],
        "allergens": [a for a in (data.get("allergens_detected") or []) if isinstance(a, str)],
    }


def _from_food_db(parsed: dict, note: str) -> dict:
    return {
        "name": parsed["name"],
        "confidence": "high" if not parsed["unmatched"] else "medium",
        "notes": note,
        "items": _normalise_items(parsed["items"]),
        "tags": parsed["tags"],
        "allergens": parsed["allergens"],
    }


# ─── Scoring, coaching, saving ────────────────────────────────────────────
def _finalise(
    db: Session, user: User, data: dict, *, meal_type: str, source: str,
    description: str | None, image_b64: str | None, offset: int,
) -> dict:
    ldate = local_date_str(offset)
    items = data["items"]
    totals = _sum_totals(items)
    target, _ = calorie_target(user)
    flags = meal_scoring.lab_flags(db, user.id)

    scored = meal_scoring.score_meal(
        totals=totals,
        tags=data["tags"],
        meal_type=meal_type,
        calorie_target=target,
        flags=flags,
        allergies=user.allergies,
        item_names=[i["name"] for i in items],
        allergens_detected=data["allergens"],
    )

    day_so_far = _day_summary(db, user.id, ldate, target)
    coach_prompt = COACH_PROMPT.format(
        goal=goal_phrase(user),
        cal=target,
        consumed=int(day_so_far["calories"]),
        name=data["name"],
        totals=json.dumps(totals),
        reasons=json.dumps(scored["reasons"]),
        score=scored["score"],
        flags=", ".join(flags) or "none",
    )
    try:
        coach_raw = llm.ask_json(coach_prompt, fast=True)
        coach = {
            "headline": str(coach_raw.get("headline", ""))[:120],
            "summary": str(coach_raw.get("summary", "")),
            "swaps": [str(s) for s in (coach_raw.get("swaps") or [])][:3],
            "tip": str(coach_raw.get("tip", "")),
        }
        coach["headline"], _ = guardrails.apply(coach["headline"], add_disclaimer=False)
        coach["summary"], _ = guardrails.apply(coach["summary"], add_disclaimer=False)
        coach["tip"], _ = guardrails.apply(coach["tip"], add_disclaimer=False)
        if not coach["headline"] and not coach["summary"]:
            raise ValueError("empty coach")
    except Exception:  # noqa: BLE001 — coaching is optional, the score is not
        coach = _fallback_coach(scored["score"], scored["grade"], scored["reasons"])

    payload = {
        "name": data["name"],
        "confidence": data["confidence"],
        "notes": data["notes"],
        "items": items,
        "totals": totals,
        "tags": data["tags"],
        "grade": scored["grade"],
        "reasons": scored["reasons"],
        "warnings": scored["warnings"],
        "coach": coach,
        "meal_type": meal_type,
        "source": source,
        "description": description,
    }

    meal = Meal(
        user_id=user.id,
        meal_type=meal_type,
        source=source,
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


# ─── Public entry points ──────────────────────────────────────────────────
def analyse_meal(
    db: Session,
    user: User,
    *,
    description: str | None,
    image_bytes: bytes | None,
    meal_type: str | None,
    offset: int,
) -> dict:
    """Photo (optionally with a note) or free text."""
    mt = _meal_type(meal_type, offset)
    description = (description or "").strip() or None

    if image_bytes is not None:
        image_b64 = _encode_jpeg_b64(_prepare_image(image_bytes))
        data = _extract_with_llm(description, image_b64)
        return _finalise(db, user, data, meal_type=mt, source="photo",
                         description=description, image_b64=image_b64, offset=offset)

    if not description:
        raise DomainError("Provide an image or a description.", 422)

    # 1) Food database: instant, works without the AI
    parsed = food_db.analyse_text(description)
    if parsed["items"] and not parsed["unmatched"]:
        data = _from_food_db(parsed, "Matched from the HealthVerse food database.")
        return _finalise(db, user, data, meal_type=mt, source="text",
                         description=description, image_b64=None, offset=offset)

    # 2) AI for anything the database didn't recognise
    try:
        data = _extract_with_llm(description, None)
    except (LLMUnavailable, DomainError) as e:
        if parsed["items"]:
            missed = ", ".join(parsed["unmatched"])
            note = (f"Logged from the food database. Couldn't recognise: {missed}. "
                    "Add those separately if they matter.")
            data = _from_food_db(parsed, note)
        elif isinstance(e, LLMUnavailable):
            raise DomainError(
                "The AI is busy and I couldn't match those foods. Try simple names like "
                "'2 roti, dal, salad' or pick foods from the list.", 503)
        else:
            raise
    return _finalise(db, user, data, meal_type=mt, source="text",
                     description=description, image_b64=None, offset=offset)


def meal_from_text(
    db: Session, user: User, *, description: str, meal_type: str | None, offset: int
) -> dict:
    return analyse_meal(
        db, user, description=description, image_bytes=None,
        meal_type=meal_type, offset=offset,
    )


def meal_from_foods(
    db: Session, user: User, *, selection: list[dict], meal_type: str | None,
    note: str | None, offset: int,
) -> dict:
    """Log foods picked from the database UI: [{food_id, quantity}]."""
    parsed = food_db.items_from_selection(selection)
    if not parsed["items"]:
        raise DomainError("Pick at least one food from the list.", 422)
    data = _from_food_db(parsed, "Logged from the HealthVerse food database.")
    return _finalise(db, user, data, meal_type=_meal_type(meal_type, offset),
                     source="food_db", description=(note or "").strip() or None,
                     image_b64=None, offset=offset)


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
