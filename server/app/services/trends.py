"""Compact per-metric trend summaries used in prompts."""
from sqlalchemy import desc
from sqlalchemy.orm import Session

from ..models import Metric


def _direction(change_pct: float) -> str:
    if abs(change_pct) < 3:
        return "stable"
    return "rising" if change_pct > 0 else "falling"


def trends(db: Session, user_id: int) -> list[dict]:
    rows = (
        db.query(Metric)
        .filter(Metric.user_id == user_id)
        .order_by(Metric.recorded_at.asc())
        .all()
    )
    grouped: dict[str, list[Metric]] = {}
    for r in rows:
        grouped.setdefault(r.name.lower(), []).append(r)

    out = []
    for name, series in grouped.items():
        if not series:
            continue
        first, last = series[0], series[-1]
        change_pct = (
            ((last.value - first.value) / first.value * 100) if first.value else 0.0
        )
        out.append({
            "name": name,
            "unit": last.unit,
            "low": last.low,
            "high": last.high,
            "latest_status": last.status,
            "direction": _direction(change_pct),
            "change_pct": round(change_pct, 1),
            "points": [{"date": s.recorded_at.strftime("%Y-%m-%d"), "value": s.value} for s in series],
        })
    return out


def trends_summary(db: Session, user_id: int, verbose: bool = False) -> str:
    data = trends(db, user_id)
    if not data:
        return "" if verbose else ""
    if verbose:
        return "\n".join(
            f"- {d['name']}: {d['points'][-1]['value']} {d['unit']} "
            f"({d['direction']}, {d['change_pct']:+.1f}%)"
            for d in data
        )
    return [
        f"{d['latest_status']}_{d['name']}".replace(" ", "_")
        for d in data
        if d["latest_status"] in ("low", "high")
    ]