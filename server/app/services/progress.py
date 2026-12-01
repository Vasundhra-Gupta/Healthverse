"""Weekly score, streaks, calendar, badges."""
from datetime import datetime, timedelta

from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models import CheckIn, DailyLog, Document, Meal, Metric, User
from ..timeutil import local_date_range, local_date_str


def _date_range(days: int, offset: int) -> list[str]:
    """Last `days` dates in the user's LOCAL timezone (newest first)."""
    return local_date_range(days, offset)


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
        db.query(DailyLog)
        .filter(DailyLog.user_id == user_id, DailyLog.date.in_(dates))
        .all()
    )
    out = {d: {"meals": 0, "avg_score": None, "checkins": 0, "has_log": False, "log": None}
           for d in dates}
    for d, cnt, avg in meals:
        out[d]["meals"] = cnt
        out[d]["avg_score"] = round(avg, 1) if avg is not None else None
    for d, cnt in checkins:
        out[d]["checkins"] = cnt
    for log in logs:
        out[log.date]["has_log"] = True
        out[log.date]["log"] = log
    for v in out.values():
        v["active"] = v["meals"] > 0 or v["checkins"] > 0 or v["has_log"]
    return out


def _streak(activity: dict[str, dict], today: str) -> dict:
    active = sorted(d for d, v in activity.items() if v["active"])
    if not active:
        return {"current": 0, "longest": 0, "active_today": False, "at_risk": False}

    longest = cur = 1
    for prev_s, curr_s in zip(active, active[1:]):
        prev = datetime.strptime(prev_s, "%Y-%m-%d")
        curr = datetime.strptime(curr_s, "%Y-%m-%d")
        cur = cur + 1 if (curr - prev).days == 1 else 1
        longest = max(longest, cur)

    # Current streak ending today (or yesterday — today isn't over yet)
    active_set = set(active)
    current = 0
    today_dt = datetime.strptime(today, "%Y-%m-%d")
    for start_back in (0, 1):
        probe = today_dt - timedelta(days=start_back)
        if probe.strftime("%Y-%m-%d") in active_set:
            while probe.strftime("%Y-%m-%d") in active_set:
                current += 1
                probe -= timedelta(days=1)
            break

    active_today = today in active_set
    return {
        "current": current,
        "longest": max(longest, current),
        "active_today": active_today,
        "at_risk": current > 0 and not active_today,
    }


def _wellbeing(activity: dict[str, dict], days: list[str]) -> float | None:
    """0–100 from sleep, water, energy and movement logged this week."""
    logs = [activity[d]["log"] for d in days if activity[d]["log"] is not None]
    parts: list[float] = []
    sleep = [l.sleep_hours for l in logs if l.sleep_hours is not None]
    if sleep:
        avg = sum(sleep) / len(sleep)
        parts.append(100 if 7 <= avg <= 9 else max(0.0, 100 - abs(avg - 8) * 25))
    water = [l.water_glasses for l in logs if l.water_glasses is not None]
    if water:
        parts.append(min(100.0, sum(water) / len(water) / 8 * 100))
    energy = [l.energy for l in logs if l.energy is not None]
    if energy:
        parts.append((sum(energy) / len(energy) - 1) / 4 * 100)
    moves = [l.activity_minutes for l in logs if l.activity_minutes is not None]
    if moves:
        parts.append(min(100.0, sum(moves) / len(moves) / 30 * 100))
    return round(sum(parts) / len(parts), 1) if parts else None


def _weekly_score(activity: dict[str, dict], days: list[str], checkins_total: int) -> dict:
    active_days = sum(1 for d in days if activity[d]["active"])
    if active_days == 0:
        return {"score": None, "label": "Getting started",
                "components": {}, "confidence": 0}

    scores = [activity[d]["avg_score"] for d in days if activity[d]["avg_score"] is not None]
    nutrition = round(sum(scores) / len(scores), 1) if scores else None
    consistency = round(active_days / 7 * 100, 1)
    wellbeing = _wellbeing(activity, days)
    engagement = round(min(1.0, checkins_total / 14) * 100, 1)

    components = {}
    total_w = 0.0
    total = 0.0

    if nutrition is not None:
        components["nutrition"] = {
            "value": nutrition, "weight": 0.40, "available": True,
            "detail": f"Average meal score {nutrition:g}",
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

    if wellbeing is not None:
        components["wellbeing"] = {
            "value": wellbeing, "weight": 0.25, "available": True,
            "detail": "Based on your sleep, water, energy and movement",
        }
        total += wellbeing * 0.25
        total_w += 0.25
    else:
        components["wellbeing"] = {
            "value": 0, "weight": 0.25, "available": False,
            "detail": "Answer sleep / water / energy check-ins to include",
        }

    components["engagement"] = {
        "value": engagement, "weight": 0.15, "available": True,
        "detail": f"{checkins_total} check-in{'s' if checkins_total != 1 else ''} answered",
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
        label = "Building"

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

    today_dt = datetime.strptime(today, "%Y-%m-%d")
    prev_days = [(today_dt - timedelta(days=7 + i)).strftime("%Y-%m-%d") for i in range(7)]
    prev_activity = _activity_map(db, user.id, prev_days)
    prev_checkins = sum(prev_activity[d]["checkins"] for d in prev_days)
    prev = _weekly_score(prev_activity, prev_days, prev_checkins)

    delta = None
    if week["score"] is not None and prev["score"] is not None:
        delta = round(week["score"] - prev["score"], 1)

    streak_days = _date_range(400, offset)
    streak = _streak(_activity_map(db, user.id, streak_days), today)

    badges = _badges(db, user.id, streak, week)

    return {
        "week": {**week, "delta": delta},
        "previous_week_score": prev["score"],
        "delta": delta,
        "streak": streak,
        "badges": badges,
        "badges_earned": sum(1 for b in badges if b["earned"]),
    }


def _any_metric_improved(db: Session, user_id: int) -> bool:
    from .loop import _verdict  # local import: loop imports llm

    grouped: dict[str, list[Metric]] = {}
    for r in db.query(Metric).filter(Metric.user_id == user_id).all():
        grouped.setdefault(r.name, []).append(r)
    for series in grouped.values():
        if len(series) < 2:
            continue
        series.sort(key=lambda m: m.recorded_at)
        if _verdict(series[0], series[-1]) == "improved":
            return True
    return False


def _badges(db: Session, user_id: int, streak: dict, week: dict) -> list[dict]:
    meals_count = db.query(func.count(Meal.id)).filter(Meal.user_id == user_id).scalar() or 0
    docs_count = db.query(func.count(Document.id)).filter(Document.user_id == user_id).scalar() or 0
    nutrition = (week.get("components") or {}).get("nutrition", {})
    nutrition = nutrition.get("value", 0) if nutrition.get("available") else 0
    try:
        improved = _any_metric_improved(db, user_id)
    except Exception:  # noqa: BLE001
        improved = False

    recent_logs = (
        db.query(DailyLog)
        .filter(DailyLog.user_id == user_id)
        .order_by(DailyLog.date.desc())
        .limit(7)
        .all()
    )
    sleep_vals = [l.sleep_hours for l in recent_logs if l.sleep_hours is not None]
    water_vals = [l.water_glasses for l in recent_logs if l.water_glasses is not None]

    def badge(bid, title, description, have, need, icon):
        return {"id": bid, "title": title, "description": description, "icon": icon,
                "earned": have >= need, "progress": f"{min(int(have), need)}/{need}"}

    sleep_ok = len(sleep_vals) >= 5 and sum(sleep_vals) / len(sleep_vals) >= 7
    water_ok = len(water_vals) >= 5 and sum(water_vals) / len(water_vals) >= 6
    return [
        badge("first_meal", "First meal", "Log your first meal", meals_count, 1, "utensils"),
        badge("meals_10", "10 meals", "Log 10 meals", meals_count, 10, "utensils"),
        badge("meals_50", "50 meals", "Log 50 meals", meals_count, 50, "chef"),
        badge("streak_3", "3-day streak", "Stay active 3 days in a row", streak["longest"], 3, "flame"),
        badge("streak_7", "7-day streak", "A full week of activity", streak["longest"], 7, "flame"),
        badge("streak_30", "30-day streak", "A whole month of consistency", streak["longest"], 30, "crown"),
        {**badge("balanced_week", "Balanced week", "Nutrition ≥ 75 for the week",
                 nutrition, 75, "leaf")},
        {"id": "sleep_champ", "title": "Sleep champ", "icon": "moon",
         "description": "Average ≥7h over 5 sleep logs",
         "earned": sleep_ok, "progress": f"{min(len(sleep_vals), 5)}/5"},
        {"id": "hydrated", "title": "Hydrated", "icon": "droplets",
         "description": "Average ≥6 glasses over 5 water logs",
         "earned": water_ok, "progress": f"{min(len(water_vals), 5)}/5"},
        badge("reporter", "Reporter", "Upload your first lab report", docs_count, 1, "file"),
        {"id": "lab_improver", "title": "Lab improver", "icon": "trending",
         "description": "Any metric improved between reports", "earned": improved,
         "progress": "1/1" if improved else "0/1"},
    ]


def history(db: Session, user: User, offset: int, weeks: int = 8) -> list[dict]:
    weeks = max(1, min(weeks, 26))
    today = datetime.strptime(local_date_str(offset), "%Y-%m-%d").date()
    out = []
    for w in range(weeks):
        end = today - timedelta(days=w * 7)
        days = [(end - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(7)]
        activity = _activity_map(db, user.id, days)
        checkins_total = sum(activity[d]["checkins"] for d in days)
        score = _weekly_score(activity, days, checkins_total)["score"]
        out.append({"week_end": end.strftime("%Y-%m-%d"), "score": score})
    out.reverse()
    return out


def calendar(db: Session, user: User, offset: int, days: int = 60) -> list[dict]:
    dates = _date_range(max(7, min(days, 370)), offset)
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
