"""Deterministic, explainable meal scoring. No LLM here."""
from sqlalchemy import desc
from sqlalchemy.orm import Session

from ..models import Metric

# Meal-calorie share of the daily budget
SHARE = {"breakfast": 0.25, "lunch": 0.35, "dinner": 0.30, "snack": 0.10}

# Metabolically-sensitive flags
GLUCOSE_FLAGS = {"high_glucose", "high_hba1c", "high_triglycerides"}
CHOLESTEROL_FLAGS = {"high_ldl", "high_total_cholesterol", "high_cholesterol"}


def grade_for(score: int) -> str:
    if score >= 80:
        return "Great"
    if score >= 60:
        return "Good"
    if score >= 40:
        return "Okay"
    return "Needs work"


def lab_flags(db: Session, user_id: int) -> list[str]:
    """Latest status per metric name; return e.g. ['high_ldl', 'low_hdl']."""
    rows = (
        db.query(Metric)
        .filter(Metric.user_id == user_id)
        .order_by(desc(Metric.recorded_at))
        .all()
    )
    latest: dict[str, Metric] = {}
    for r in rows:
        latest.setdefault(r.name.lower().replace(" ", "_"), r)
    flags = []
    for name, m in latest.items():
        if m.status == "high":
            flags.append(f"high_{name}")
        elif m.status == "low":
            flags.append(f"low_{name}")
    return flags


def _allergy_hit(user_allergies: str | None, allergens: list[str],
                 items: list[str]) -> list[str]:
    if not user_allergies:
        return []
    user_set = {a.strip().lower() for a in user_allergies.split(",") if a.strip()}
    hits = []
    for a in allergens or []:
        if a.strip().lower() in user_set:
            hits.append(a.strip())
    for item in items or []:
        lo = item.lower()
        for ua in user_set:
            if ua in lo and ua not in [h.lower() for h in hits]:
                hits.append(ua)
    return hits


def score_meal(
    *,
    totals: dict,
    tags: list[str],
    meal_type: str,
    calorie_target: int,
    flags: list[str],
    allergies: str | None,
    item_names: list[str],
    allergens_detected: list[str],
) -> dict:
    score = 100
    reasons: list[dict] = []
    warnings: list[str] = []
    tagset = {t.lower() for t in tags or []}
    flagset = set(flags or [])

    def add(label: str, delta: int, reason: str):
        nonlocal score
        score += delta
        reasons.append({"label": label, "delta": delta, "reason": reason})

    target = calorie_target * SHARE.get(meal_type, 0.30)
    cal = float(totals.get("calories") or 0)

    if cal > 1.5 * target:
        add("Very calorie-heavy", -25, f"{round(cal)} kcal vs a {round(target)} kcal target for this meal.")
    elif cal > 1.3 * target:
        add("Calorie-heavy", -15, f"{round(cal)} kcal — a bit above what fits this time of day.")
    elif cal < 0.3 * target and meal_type != "snack":
        add("Very small meal", -8, "Quite small — you may end up hungry and snack later.")

    sugar = float(totals.get("sugar_g") or 0)
    if sugar > 25:
        if flagset & GLUCOSE_FLAGS:
            add("High sugar (glucose-sensitive)", -20, f"{round(sugar)}g sugar — worth watching given your lab flags.")
        else:
            add("High sugar", -10, f"{round(sugar)}g sugar.")

    if "sugary_drink" in tagset:
        delta = -18 if flagset & GLUCOSE_FLAGS else -10
        add("Sugary drink", delta, "Sugary drinks spike blood sugar and add empty calories.")

    sat = float(totals.get("sat_fat_g") or 0)
    if sat > 7:
        delta = -15 if flagset & CHOLESTEROL_FLAGS else -8
        add("High saturated fat", delta, f"{round(sat)}g saturated fat.")

    sodium = float(totals.get("sodium_mg") or 0)
    if sodium > 900:
        add("High sodium", -8, f"{round(sodium)}mg sodium.")

    if "fried" in tagset:
        add("Fried", -10, "Fried foods add calories and unhealthy fats.")
    if "ultra_processed" in tagset:
        add("Ultra-processed", -10, "Ultra-processed foods are usually worth minimising.")

    fibre = float(totals.get("fiber_g") or 0)
    protein = float(totals.get("protein_g") or 0)
    if fibre >= 6:
        add("Good fibre", 8, f"{round(fibre)}g fibre supports digestion and fullness.")
    if protein >= 20:
        add("Good protein", 6, f"{round(protein)}g protein helps with satiety and muscles.")
    if "vegetables" in tagset:
        add("Vegetables", 8, "Nice — vegetables add fibre and micronutrients.")
    if "whole_grain" in tagset:
        add("Whole grain", 5, "Whole grains digest more slowly — steadier energy.")
    if "lean_protein" in tagset:
        add("Lean protein", 5, "Lean protein supports muscle and keeps you full.")

    hits = _allergy_hit(allergies, allergens_detected, item_names)
    if hits:
        for h in hits:
            warnings.append(f"Possible allergen: {h}")
        score = min(score, 20)

    score = max(0, min(100, score))
    return {"score": score, "grade": grade_for(score), "reasons": reasons, "warnings": warnings}