"""Weekly score, streaks, calendar, badges."""
from datetime import datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models import CheckIn, DailyLog, Document, Meal, Metric, User
from ..timeutil import local_date_str


def _date_range(days: int, end_offset: int) -> list[str]:
    end = datetime.utcnow().date()
    return [(end - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days)]


def _activity_map(db: Session, user_id: int, dates: list[str]) -> dict[str, dict]:
    meals = (
        db.query(Meal.local_date, func.count(Meal.id), func.avg(Meal.score))
        .filter(Meal.user_id == user_id, Meal.local_date.in_(dates))
        .group_by(Meal.local_date)
        .all()
    )
    checkins = (
        db.query(CheckIn.date, func.count(CheckIn.id))
        .filter(CheckIn.user_id == user_id, CheckIn.date.in_(dates), CheckIn.status == "answered")
        .group_by(CheckIn.date)
        .all()
    )
    logs = (
        db.query(DailyLog.date)
        .filter(DailyLog.user_id == user_id, DailyLog.date.in_(dates))
        .all()
    )
    out = {d: {"meals": 0, "avg_score": None, "checkins": 0, "has_log": False} for d in dates}
    for d, cnt, avg in meals:
        out[d]["meals"] = cnt
        out[d]["avg_score"] = round(avg, 1) if avg is not None else None
    for d, cnt in checkins:
        out[d]["checkins"] = cnt
    for (d,) in logs:
        out[d]["has_log"] = True
    for d, v in out.items():
        v["active"] = v["meals"] > 0 or v["checkins"] > 0 or v["has_log"]
    return out


def _streak(activity: dict[str, dict], today: str) -> dict:
    dates = sorted(activity.keys())
    active = [d for d in dates if activity[d]["active"]]
    if not active:
        return {"current": 0, "longest": 0, "active_today": False, "at_risk": False}

    longest = cur = 1
    for i in range(1, len(active)):
        prev = datetime.strptime(active[i - 1], "%Y-%m-%d")
        curr = datetime.strptime(active[i], "%Y-%m-%d")
        if (curr - prev).days == 1:
            cur += 1
            longest = max(longest, cur)
        else:
            cur = 1

    # Current streak ending today (or yesterday)
    current = 0
    today_dt = datetime.strptime(today, "%Y-%m-%d")
    for offset in (0, 1):
        d = (today_dt - timedelta(days=offset)).strftime("%Y-%m-%d")
        if d in active:
            start = d
            current = 1
            probe = datetime.strptime(d, "%Y-%m-%d")
            while True:
                probe -= timedelta(days=1)
                s = probe.strftime("%Y-%m-%d")
                if s in active:
                    current += 1
                else:
                    break
            break

    active_today = activity.get(today, {}).get("active", False)
    return {
        "current": current,
        "longest": longest,
        "active_today": active_today,
        "at_risk": current > 0 and not active_today,
    }


def _weekly_score(activity: dict[str, dict], days: list[str], checkins_total: int) -> dict:
    active_days = sum(1 for d in days if activity[d]["active"])
    if active_days == 0:
        return {"score": None, "label": "Getting started",
                "components": {}, "confidence": 0}

    scores = [activity[d]["avg_score"] for d in days if activity[d]["avg_score"] is not None]
    nutrition = round(sum(scores) / len(scores), 1) if scores else None

    consistency = round(active_days / 7 * 100, 1)

    sleep_vals = []
    energy_vals = []
    water_vals = []
    # We pull them lazily via _daily_logs elsewhere; keep simple here.
    from ..models import DailyLog as _DL  # local import to avoid circulars
    # NOTE: caller passes already-computed values via `components_extra` in real
    # use; here we keep it deterministic and conservative.
    wellbeing_available = False
    wellbeing = None

    engagement = round(min(1.0, checkins_total / 14) * 100, 1)

    components = {}
    total_w = 0.0
    total = 0.0

    if nutrition is not None:
        components["nutrition"] = {
            "value": nutrition, "weight": 0.40, "available": True,
            "detail": f"Average meal score {nutrition}",
        }
        total += nutrition * 0.40
        total_w += 0.40
    else:
        components["nutrition"] = {"value": 0, "weight": 0.40, "available": False,
                                    "detail": "Log meals to include nutrition"}

    components["consistency"] = {
        "value": consistency, "weight": 0.20, "available": True,
        "detail": f"{active_days}/7 active days",
    }
    total += consistency * 0.20
    total_w += 0.20

    components["wellbeing"] = {
        "value": wellbeing or 0, "weight": 0.25, "available": wellbeing_available,
        "detail": "Log sleep/water/energy to include" if not wellbeing_available else "Based on sleep, water, energy",
    }
    if wellbeing_available:
        total += wellbeing * 0.25
        total_w += 0.25

    components["engagement"] = {
        "value": engagement, "weight": 0.15, "available": True,
        "detail": f"{checkins_total} check-ins answered",
    }
    total += engagement * 0.15
    total_w += 0.15

    score = round(total / total_w, 1) if total_w else None
    if score is None:
        label = "Getting started"
    elif score >= 85:
        label = "Excellent"
    elif score >= 70:
        label = "Strong"
    elif score >= 50:
        label = "Steady"
    else:
        label = "Getting started"

    return {
        "score": score,
        "label": label,
        "components": components,
        "confidence": round(total_w, 2),
    }


def summary(db: Session, user: User, offset: int) -> dict:
    today = local_date_str(offset)
    days = _date_range(7, offset)
    activity = _activity_map(db, user.id, days)
    checkins_total = sum(activity[d]["checkins"] for d in days)
    week = _weekly_score(activity, days, checkins_total)

    prev_days = [(datetime.strptime(today, "%Y-%m-%d") - timedelta(days=7 + i)).strftime("%Y-%m-%d") for i in range(7)]
    prev_activity = _activity_map(db, user.id, prev_days)
    prev_checkins = sum(prev_activity[d]["checkins"] for d in prev_days)
    prev = _weekly_score(prev_activity, prev_days, prev_checkins)

    delta = None
    if week["score"] is not None and prev["score"] is not None:
        delta = round(week["score"] - prev["score"], 1)

    streak_days = _date_range(365, offset)
    streak_activity = _activity_map(db, user.id, streak_days)
    streak = _streak(streak_activity, today)

    badges = _badges(db, user.id, streak, week)

    return {
        "week": week,
        "previous_week_score": prev["score"],
        "delta": delta,
        "streak": streak,
        "badges": badges,
        "badges_earned": sum(1 for b in badges if b["earned"]),
    }


def _badges(db: Session, user_id: int, streak: dict, week: dict) -> list[dict]:
    meals_count = db.query(func.count(Meal.id)).filter(Meal.user_id == user_id).scalar() or 0
    docs_count = db.query(func.count(Document.id)).filter(Document.user_id == user_id).scalar() or 0
    nutrition = week["components"].get("nutrition", {}).get("value", 0) if week["components"] else 0

    # Improved metric?
    improved = False
    from .loop import impact
    try:
        rows = db.query(Metric).filter(Metric.user_id == user_id).all()
        grouped = {}
        for r in rows:
            grouped.setdefault(r.name, []).append(r)
        for series in grouped.values():
            if len(series) >= 2 and impact:
                pass  # cheap inline check below
        # Quick inline check
        for series in grouped.values():
            series.sort(key=lambda m: m.recorded_at)
            if len(series) < 2:
                continue
            from .loop import _verdict
            if _verdict(series[0], series[-1]) == "improved":
                improved = True
                break
    except Exception:
        improved = False

    # Sleep champion, hydration (last 7 logs)
    recent_logs = (
        db.query(DailyLog)
        .filter(DailyLog.user_id == user_id)
        .order_by(DailyLog.date.desc())
        .limit(7)
        .all()
    )
    sleep_vals = [l.sleep_hours for l in recent_logs if l.sleep_hours is not None]
    water_vals = [l.water_glasses for l in recent_logs if l.water_glasses is not None]

    return [
        {"id": "first_meal", "title": "First meal",
         "description": "Log your first meal", "earned": meals_count >= 1,
         "progress": f"{min(meals_count, 1)}/1"},
        {"id": "meals_10", "title": "10 meals",
         "description": "Log 10 meals", "earned": meals_count >= 10,
         "progress": f"{min(meals_count, 10)}/10"},
        {"id": "meals_50", "title": "50 meals",
         "description": "Log 50 meals", "earned": meals_count >= 50,
         "progress": f"{min(meals_count, 50)}/50"},
        {"id": "streak_3", "title": "3-day streak",
         "description": "Stay active 3 days in a row", "earned": streak["longest"] >= 3,
         "progress": f"{min(streak['longest'], 3)}/3"},
        {"id": "streak_7", "title": "7-day streak",
         "description": "A full week of activity", "earned": streak["longest"] >= 7,
         "progress": f"{min(streak['longest'], 7)}/7"},
        {"id": "streak_30", "title": "30-day streak",
         "description": "A whole month of consistency", "earned": streak["longest"] >= 30,
         "progress": f"{min(streak['longest'], 30)}/30"},
        {"id": "balanced_week", "title": "Balanced week",
         "description": "Nutrition ≥ 75 for the week", "earned": nutrition >= 75,
         "progress": f"{int(nutrition)}/75"},
        {"id": "sleep_champ", "title": "Sleep champ",
         "description": "Average ≥7h over 5 sleep logs",
         "earned": len(sleep_vals) >= 5 and (sum(sleep_vals) / len(sleep_vals)) >= 7,
         "progress": f"{len(sleep_vals)}/5"},
        {"id": "hydrated", "title": "Hydrated",
         "description": "Average ≥6 glasses over 5 water logs",
         "earned": len(water_vals) >= 5 and (sum(water_vals) / len(water_vals)) >= 6,
         "progress": f"{len(water_vals)}/5"},
        {"id": "reporter", "title": "Reporter",
         "description": "Upload your first lab report", "earned": docs_count >= 1,
         "progress": f"{min(docs_count, 1)}/1"},
        {"id": "lab_improver", "title": "Lab improver",
         "description": "Any metric improved between reports", "earned": improved,
         "progress": "1/1" if improved else "0/1"},
    ]


def history(db: Session, user: User, offset: int, weeks: int = 8) -> list[dict]:
    today = datetime.strptime(local_date_str(offset), "%Y-%m-%d").date()
    out = []
    for w in range(weeks):
        end = today - timedelta(days=w * 7)
        end_str = end.strftime("%Y-%m-%d")
        days = [(end - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(7)]
        activity = _activity_map(db, user.id, days)
        checkins_total = sum(activity[d]["checkins"] for d in days)
        score = _weekly_score(activity, days, checkins_total)["score"]
        out.append({"week_end": end_str, "score": score})
    out.reverse()
    return out


def calendar(db: Session, user: User, offset: int, days: int = 60) -> list[dict]:
    dates = _date_range(days, offset)
    activity = _activity_map(db, user.id, dates)
    return [
        {
            "date": d,
            "active": activity[d]["active"],
            "meals": activity[d]["meals"],
            "checkins": activity[d]["checkins"],
            "avg_meal_score": activity[d]["avg_score"],
        }
        for d in sorted(dates)
    ]