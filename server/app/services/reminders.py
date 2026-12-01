"""Pure reminder-scheduling logic (no DB, no network) — unit-tested in tests/test_pure.py."""
import re

_TIME = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")

SLOT_KINDS = ("breakfast", "lunch", "dinner", "checkin", "water", "weekly")

DEFAULT_SLOTS = [
    {"kind": "breakfast", "time": "09:00", "enabled": True},
    {"kind": "lunch", "time": "13:30", "enabled": True},
    {"kind": "dinner", "time": "20:30", "enabled": True},
    {"kind": "checkin", "time": "11:00", "enabled": True},
    {"kind": "water", "time": "16:00", "enabled": False},
]

MESSAGES = {
    "breakfast": ("Breakfast time 🍳", "Snap or type what you ate — it takes 10 seconds.", "/meals/new"),
    "lunch": ("Lunch time 🍛", "Log your lunch and see how it scores.", "/meals/new"),
    "dinner": ("Dinner time 🍽️", "Log dinner to close out your day.", "/meals/new"),
    "checkin": ("Quick check-in 💬", "Two questions so your coach can help you better.", "/checkins"),
    "water": ("Water break 💧", "Had a glass recently? Aim for 6–8 a day.", "/checkins"),
    "weekly": ("Your week in review 📈", "See how your health score moved this week.", "/progress"),
}

MEAL_KINDS = {"breakfast", "lunch", "dinner"}


def minutes_of(time_str: str) -> int:
    m = _TIME.match(time_str or "")
    if not m:
        raise ValueError("Time must be HH:MM (24h)")
    return int(m.group(1)) * 60 + int(m.group(2))


def slot_key(slot: dict) -> str:
    return f"{slot['kind']}@{slot['time']}"


def clean_slots(raw) -> list[dict]:
    """Validate user-submitted slots; drops anything malformed. Max 8 slots."""
    out, seen = [], set()
    for s in raw if isinstance(raw, list) else []:
        if not isinstance(s, dict):
            continue
        kind = str(s.get("kind", "")).lower()
        time = str(s.get("time", ""))
        if kind not in SLOT_KINDS:
            continue
        try:
            minutes_of(time)
        except ValueError:
            continue
        key = f"{kind}@{time}"
        if key in seen:
            continue
        seen.add(key)
        out.append({"kind": kind, "time": time, "enabled": bool(s.get("enabled", True))})
    return out[:8]


def due_slots(slots: list[dict], sent: dict, now_minutes: int, today: str,
              window: int) -> list[dict]:
    """Enabled slots whose time passed within the last `window` minutes and
    that weren't sent yet today. The cron runs every `window` minutes."""
    due = []
    for slot in slots or []:
        if not slot.get("enabled", True):
            continue
        try:
            start = minutes_of(slot["time"])
        except (KeyError, ValueError):
            continue
        if 0 <= now_minutes - start < window and sent.get(slot_key(slot)) != today:
            due.append(slot)
    return due


def message_for(kind: str) -> tuple[str, str, str]:
    return MESSAGES.get(kind, MESSAGES["checkin"])
