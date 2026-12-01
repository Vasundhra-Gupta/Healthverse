"""Demo data seeder — only when ENABLE_DEMO_SEED is true."""
import json
import random
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import current_user, get_offset
from ..errors import DomainError
from ..models import (
    CheckIn, Chunk, DailyLog, Document, Meal, Metric, User,
)
from ..security import crypto
from ..services.meal_scoring import score_meal
from ..services.meal_vision import _fallback_coach
from ..services.profile import calorie_target
from ..timeutil import local_date

router = APIRouter(tags=["demo"])
settings = get_settings()

DISHES = [
    {"name": "Dal + roti + salad", "calories": 420, "protein_g": 18, "carbs_g": 55,
     "fat_g": 12, "sat_fat_g": 3, "fiber_g": 9, "sugar_g": 4, "sodium_mg": 380,
     "tags": ["vegetables", "whole_grain", "lean_protein"], "score_bias": 15},
    {"name": "Paneer + brown rice", "calories": 520, "protein_g": 24, "carbs_g": 58,
     "fat_g": 18, "sat_fat_g": 8, "fiber_g": 6, "sugar_g": 3, "sodium_mg": 460,
     "tags": ["lean_protein", "whole_grain"], "score_bias": 8},
    {"name": "Grilled chicken + veggies", "calories": 450, "protein_g": 38, "carbs_g": 20,
     "fat_g": 18, "sat_fat_g": 4, "fiber_g": 7, "sugar_g": 3, "sodium_mg": 520,
     "tags": ["vegetables", "lean_protein"], "score_bias": 18},
    {"name": "Masala dosa", "calories": 480, "protein_g": 9, "carbs_g": 72,
     "fat_g": 16, "sat_fat_g": 4, "fiber_g": 4, "sugar_g": 5, "sodium_mg": 700,
     "tags": ["vegetables"], "score_bias": -4},
    {"name": "Chole + rice", "calories": 560, "protein_g": 19, "carbs_g": 82,
     "fat_g": 14, "sat_fat_g": 3, "fiber_g": 12, "sugar_g": 6, "sodium_mg": 640,
     "tags": ["vegetables", "whole_grain"], "score_bias": 6},
    {"name": "Oats + banana + milk", "calories": 340, "protein_g": 15, "carbs_g": 52,
     "fat_g": 7, "sat_fat_g": 2, "fiber_g": 8, "sugar_g": 12, "sodium_mg": 120,
     "tags": ["whole_grain"], "score_bias": 14},
    # ── less healthy (picked less often as weeks go by) ──
    {"name": "Fried snacks + cola", "calories": 620, "protein_g": 6, "carbs_g": 88,
     "fat_g": 28, "sat_fat_g": 10, "fiber_g": 2, "sugar_g": 40, "sodium_mg": 950,
     "tags": ["fried", "sugary_drink", "ultra_processed"], "score_bias": -35},
    {"name": "Samosa + sweet chai", "calories": 380, "protein_g": 6, "carbs_g": 42,
     "fat_g": 19, "sat_fat_g": 5.5, "fiber_g": 2.5, "sugar_g": 12, "sodium_mg": 460,
     "tags": ["fried"], "score_bias": -20},
]
HEALTHY, UNHEALTHY = DISHES[:6], DISHES[6:]

LAB_REPORTS = [
    (75, {"ldl": 168, "glucose": 118, "hdl": 38, "triglycerides": 210, "vitamin d": 17}),
    (40, {"ldl": 152, "glucose": 108, "hdl": 41, "triglycerides": 185, "vitamin d": 24}),
    (4,  {"ldl": 138, "glucose": 101, "hdl": 44, "triglycerides": 160, "vitamin d": 29}),
]

RANGES = {
    "ldl": (0, 100, "mg/dL"), "glucose": (70, 99, "mg/dL"),
    "hdl": (40, 60, "mg/dL"), "triglycerides": (0, 150, "mg/dL"),
    "vitamin d": (30, 100, "ng/mL"),
}


def _require_enabled():
    if not settings.enable_demo_seed:
        raise DomainError("Demo mode is not enabled.", 404)


@router.post("/demo/seed")
def seed(user: User = Depends(current_user), db: Session = Depends(get_db),
         offset: int = Depends(get_offset)):
    _require_enabled()
    meal_count = db.query(Meal).filter(Meal.user_id == user.id).count()
    if meal_count > 5:
        raise DomainError("User already has real data — refusing to overwrite.", 409)

    rng = random.Random(7)

    # Fill profile
    if not user.age: user.age = 28
    if not user.sex: user.sex = "female"
    if not user.height_cm: user.height_cm = 165
    if not user.weight_kg: user.weight_kg = 70
    if not user.goal_type: user.goal_type = "eat_healthier"
    if user.baseline_satisfaction is None: user.baseline_satisfaction = 2

    target, _ = calorie_target(user)

    # 3 lab reports
    for days_ago, values in LAB_REPORTS:
        rd = datetime.now(timezone.utc) - timedelta(days=days_ago)
        doc = Document(
            user_id=user.id,
            filename=f"demo_lab_{days_ago}d.pdf",
            text_enc=crypto.encrypt("demo"),
            summary_enc=crypto.encrypt(
                "## Overview\nSample report loaded by demo mode.\n\n"
                "_This is educational information, not medical advice._"
            ),
            report_date=rd,
        )
        db.add(doc)
        db.commit()
        for name, val in values.items():
            low, high, unit = RANGES[name]
            status = "low" if val < low else "high" if val > high else "normal"
            db.add(Metric(
                document_id=doc.id, user_id=user.id, name=name, value=val,
                unit=unit, low=low, high=high, status=status, recorded_at=rd,
            ))
    db.commit()

    # 45 days of meals + logs (in the user's local calendar)
    today = local_date(offset)
    existing_logs = {
        r.date for r in db.query(DailyLog.date).filter(DailyLog.user_id == user.id).all()
    }
    for d in range(45, -1, -1):
        day = today - timedelta(days=d)
        ldate = day.strftime("%Y-%m-%d")
        if d > 4 and rng.random() < 0.18:
            continue
        meals_today = 2 if d > 20 else 3
        for slot in range(meals_today):
            unhealthy_weight = max(0.05, 0.4 - (45 - d) * 0.008)
            dish = (
                rng.choice(UNHEALTHY)
                if rng.random() < unhealthy_weight
                else rng.choice(HEALTHY)
            )
            totals = {k: dish[k] for k in
                      ["calories", "protein_g", "carbs_g", "fat_g", "sat_fat_g",
                       "fiber_g", "sugar_g", "sodium_mg"]}
            mtype = ["breakfast", "lunch", "dinner"][slot]
            scored = score_meal(
                totals=totals, tags=dish["tags"], meal_type=mtype,
                calorie_target=target, flags=[], allergies=None,
                item_names=[dish["name"]], allergens_detected=[],
            )
            hour = [8, 13, 20][slot]
            created = (datetime.combine(day, datetime.min.time(), tzinfo=timezone.utc)
                       + timedelta(hours=hour, minutes=-offset))
            if created > datetime.now(timezone.utc):
                continue  # don't invent meals later today
            db.add(Meal(
                user_id=user.id, meal_type=mtype, source="demo",
                description=dish["name"], local_date=ldate,
                created_at=created,
                score=scored["score"], calories=dish["calories"],
                analysis_enc=crypto.encrypt(json.dumps({
                    "name": dish["name"], "confidence": "high", "notes": "Demo data",
                    "items": [{"name": dish["name"], "portion": "1 serving", **totals}],
                    "totals": totals, "tags": dish["tags"],
                    "grade": scored["grade"], "reasons": scored["reasons"],
                    "warnings": [],
                    "coach": _fallback_coach(scored["score"], scored["grade"], scored["reasons"]),
                })),
                image_enc=None,
            ))
        if ldate not in existing_logs and rng.random() < 0.85:
            improvement = (45 - d) / 45
            db.add(DailyLog(
                user_id=user.id, date=ldate,
                sleep_hours=round(6.0 + 1.5 * improvement + rng.uniform(-0.4, 0.4), 1),
                energy=int(min(5, max(1, 2 + 2 * improvement + rng.randint(-1, 1)))),
                water_glasses=int(min(10, max(3, 4 + 3 * improvement + rng.randint(-1, 1)))),
                activity_minutes=int(max(0, 15 + 30 * improvement + rng.randint(-10, 10))),
                mood=rng.choice(["good", "great", "neutral"]),
            ))
    db.commit()

    # Clear pending check-ins so today's get generated fresh
    db.query(CheckIn).filter(CheckIn.user_id == user.id, CheckIn.status == "pending").delete()
    db.commit()

    return {"ok": True, "seeded": True}


@router.delete("/demo/reset")
def reset(user: User = Depends(current_user), db: Session = Depends(get_db)):
    """Clears meals, daily logs, check-ins and reports (keeps the account,
    profile and chat). The UI asks for confirmation first."""
    _require_enabled()
    db.query(Meal).filter(Meal.user_id == user.id).delete()
    db.query(DailyLog).filter(DailyLog.user_id == user.id).delete()
    db.query(CheckIn).filter(CheckIn.user_id == user.id).delete()
    db.query(Metric).filter(Metric.user_id == user.id).delete()
    db.query(Chunk).filter(Chunk.user_id == user.id).delete()
    db.query(Document).filter(Document.user_id == user.id).delete()
    db.commit()
    return {"ok": True}


@router.get("/demo/status")
def status(_: User = Depends(current_user)):
    return {"enabled": settings.enable_demo_seed}