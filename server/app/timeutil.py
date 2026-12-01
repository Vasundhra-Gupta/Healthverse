"""Timezone-aware helpers. All storage is UTC; 'today' is the user's local date."""
from datetime import date, datetime, timedelta, timezone


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(dt: datetime | None) -> datetime | None:
    """SQLite returns naive datetimes even for timezone=True columns — treat them as UTC."""
    if dt is None:
        return None
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def local_now(offset_minutes: int) -> datetime:
    return utc_now() + timedelta(minutes=offset_minutes)


def local_date(offset_minutes: int) -> date:
    return local_now(offset_minutes).date()


def local_date_str(offset_minutes: int) -> str:
    """YYYY-MM-DD for the user's current local date."""
    return local_now(offset_minutes).strftime("%Y-%m-%d")


def local_date_range(days: int, offset_minutes: int) -> list[str]:
    """The last `days` local dates, newest first (today included)."""
    end = local_date(offset_minutes)
    return [(end - timedelta(days=i)).strftime("%Y-%m-%d") for i in range(days)]


def to_iso_z(dt: datetime) -> str:
    """Render a datetime as ISO-8601 with a Z suffix (frontend-friendly)."""
    return as_utc(dt).isoformat().replace("+00:00", "Z")
