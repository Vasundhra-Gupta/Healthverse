"""Timezone-aware helpers. All storage is UTC; 'today' is the user's local date."""
from datetime import datetime, timedelta, timezone


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def local_now(offset_minutes: int) -> datetime:
    return utc_now() + timedelta(minutes=offset_minutes)


def local_date_str(offset_minutes: int) -> str:
    """YYYY-MM-DD for the user's current local date."""
    return local_now(offset_minutes).strftime("%Y-%m-%d")


def to_iso_z(dt: datetime) -> str:
    """Render a datetime as ISO-8601 with a Z suffix (frontend-friendly)."""
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")