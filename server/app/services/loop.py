"""Closed-loop: relate lab changes to habits between reports."""
import json
from datetime import timedelta

import numpy as np
from sqlalchemy.orm import Session

from ..models import DailyLog, Meal, Metric, User
from ..security import crypto
from . import guardrails
from .llm import llm

CAVEAT = (
    "These are patterns in your own data, not proof of cause. "
    "Many things affect lab numbers — always discuss changes with your doctor."
)


def _dist(v: float, low: float | None, high: float | None) -> float:
    if low is not None and v < low:
        return low - v
    if high is not None and v > high:
        return v - high
    return 0.0


def _verdict(a: Metric, b: Metric) -> str:
    d0 = _dist(a.value, a.low, a.high)
    d1 = _dist(b.value, b.low, b.high)
    if d0 == 0 and d1 == 0:
        return "in_range"
    if d0 > 0 and d1 == 0:
        return "improved"
    if d0 == 0 and d1 > 0:
        return "worsened"
    if d0 > 0:
        rel = (d0 - d1) / d0
        if rel >= 0.03:
            return "improved"
        if rel <= -0.03:
            return "worsened"
    return "stable"


def _behavior(db: Session, user_id: int, start, end) -> dict:
    meals = (
        db.query(Meal)
        .filter(Meal.user_id == user_id, Meal.created_at > start, Meal.created_at <= end)
        .all()
    )
    logs = (
        db.query(DailyLog)
        .filter(DailyLog.user_id == user_id, DailyLog.date >= start.strftime("%Y-%m-%d"),
                DailyLog.date <= end.strftime("%Y-%m-%d"))
        .all()
    )
    tags = []
    for m in meals:
        data = json.loads(crypto.decrypt(m.analysis_enc) or "{}")
        tags.append(set(data.get("tags", [])))
    n = max(1, len(meals))
    fried = sum(1 for t in tags if "fried" in t)
    sugary = sum(1 for t in tags if "sugary_drink" in t)
    veg = sum(1 for t in tags if "vegetables" in t)
    scores = [m.score for m in meals if m.score is not None]
    sleep = [l.sleep_hours for l in logs if l.sleep_hours is not None]
    water = [l.water_glasses for l in logs if l.water_glasses is not None]
    energy = [l.energy for l in logs if l.energy is not None]
    quality = "good" if len(meals) >= 10 else "limited" if len(meals) >= 3 else "none"
    return {
        "meals_logged": len(meals),
        "avg_meal_score": round(sum(scores) / len(scores), 1) if scores else None,
        "avg_calories": round(sum((m.calories or 0) for m in meals) / n, 1),
        "pct_fried": round(fried / n * 100, 1),
        "pct_sugary_drink": round(sugary / n * 100, 1),
        "pct_with_vegetables": round(veg / n * 100, 1),
        "avg_sleep_hours": round(sum(sleep) / len(sleep), 1) if sleep else None,
        "avg_water_glasses": round(sum(water) / len(water), 1) if water else None,
        "avg_energy": round(sum(energy) / len(energy), 1) if energy else None,
        "days_logged": len(logs),
        "quality": quality,
    }


def impact(db: Session, user: User, offset: int, narrate: bool = True) -> dict:
    rows = (
        db.query(Metric)
        .filter(Metric.user_id == user.id)
        .order_by(Metric.name.asc(), Metric.recorded_at.asc())
        .all()
    )
    grouped: dict[str, list[Metric]] = {}
    for r in rows:
        grouped.setdefault(r.name, []).append(r)

    metrics = []
    for name, series in grouped.items():
        if len(series) < 2:
            continue
        intervals = []
        for a, b in zip(series, series[1:]):
            days = max(1, (b.recorded_at - a.recorded_at).days)
            intervals.append({
                "from": a.recorded_at.strftime("%Y-%m-%d"),
                "to": b.recorded_at.strftime("%Y-%m-%d"),
                "days": days,
                "start_value": a.value,
                "end_value": b.value,
                "change": round(b.value - a.value, 2),
                "change_pct": round((b.value - a.value) / a.value * 100, 1) if a.value else 0,
                "verdict": _verdict(a, b),
                "behavior": _behavior(db, user.id, a.recorded_at, b.recorded_at),
            })

        points = [{"date": m.recorded_at.strftime("%Y-%m-%d"), "value": m.value} for m in series]
        overall = _verdict(series[0], series[-1])

        proj = None
        if len(series) >= 2:
            x = np.array([(m.recorded_at - series[0].recorded_at).days for m in series], dtype=float)
            y = np.array([m.value for m in series], dtype=float)
            try:
                a1, a0 = np.polyfit(x, y, 1)
                future = 90.0
                pv = float(a1 * future + a0)
                status = (
                    "low" if series[-1].low is not None and pv < series[-1].low
                    else "high" if series[-1].high is not None and pv > series[-1].high
                    else "normal"
                )
                proj = {
                    "horizon_days": int(future),
                    "projected_value": round(pv, 2),
                    "projected_status": status,
                    "confidence": "low" if len(series) < 3 else "medium",
                    "note": "Linear trend from your own readings — not a prediction.",
                }
            except Exception:
                proj = None

        metrics.append({
            "name": name,
            "unit": series[-1].unit,
            "low": series[-1].low,
            "high": series[-1].high,
            "points": points,
            "overall_verdict": overall,
            "intervals": intervals,
            "projection": proj,
        })

    needs_more = not any(len(s) >= 2 for s in grouped.values())
    narrative = ""
    if narrate and metrics:
        facts = json.dumps([
            {"name": m["name"], "overall": m["overall_verdict"],
             "intervals": [{"verdict": i["verdict"], "behavior": i["behavior"]} for i in m["intervals"]]}
            for m in metrics
        ], default=str)
        prompt = (
            "TASK:NARRATE_IMPACT\n\n"
            "Turn these REAL facts into an encouraging, <=180-word Markdown story. "
            "Only associations, never causes. End with a doctor question.\n\n" + facts
        )
        try:
            text = llm.ask(prompt)
            text, _ = guardrails.apply(text)
            narrative = text if not text.startswith("[AI") else ""
        except Exception:
            narrative = ""

    return {
        "metrics": metrics,
        "narrative": narrative,
        "caveat": CAVEAT,
        "needs_more_reports": needs_more,
    }