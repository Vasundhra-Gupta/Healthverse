"""Regex lab-value parser with sane adult ranges as fallback."""
import re
from dataclasses import dataclass


@dataclass
class ParsedMetric:
    name: str
    value: float
    unit: str
    low: float | None
    high: float | None
    status: str


RANGES = {
    "hemoglobin": ("g/dL", 12.0, 17.0),
    "glucose": ("mg/dL", 70.0, 99.0),
    "hba1c": ("%", 4.0, 5.6),
    "cholesterol": ("mg/dL", 125.0, 200.0),
    "total cholesterol": ("mg/dL", 125.0, 200.0),
    "ldl": ("mg/dL", 0.0, 100.0),
    "hdl": ("mg/dL", 40.0, 60.0),
    "triglycerides": ("mg/dL", 0.0, 150.0),
    "creatinine": ("mg/dL", 0.6, 1.3),
    "tsh": ("mIU/L", 0.4, 4.0),
    "vitamin d": ("ng/mL", 30.0, 100.0),
    "vitamin b12": ("pg/mL", 200.0, 900.0),
    "platelets": ("10^3/µL", 150.0, 450.0),
    "wbc": ("10^3/µL", 4.0, 11.0),
    "uric acid": ("mg/dL", 3.5, 7.2),
}

LINE_RE = re.compile(
    r"^\s*(?P<name>[A-Za-z][A-Za-z0-9 /%\-]{1,40}?)\s*[:\-]\s*"
    r"(?P<value>-?\d+(?:\.\d+)?)\s*(?P<unit>[A-Za-z%µ/^0-9\.]+)?"
    r"(?:\s*\((?P<low>-?\d+(?:\.\d+)?)\s*[-–to]+\s*(?P<high>-?\d+(?:\.\d+)?)\))?",
    re.IGNORECASE,
)


def _status(value: float, low: float | None, high: float | None) -> str:
    if low is not None and value < low:
        return "low"
    if high is not None and value > high:
        return "high"
    return "normal"


def parse(text: str) -> list[ParsedMetric]:
    found: dict[str, ParsedMetric] = {}
    for raw in (text or "").splitlines():
        m = LINE_RE.match(raw.strip())
        if not m:
            continue
        raw_name = m.group("name").strip().lower()
        key = None
        for candidate in RANGES:
            if candidate in raw_name:
                key = candidate
                break
        if not key:
            continue
        value = float(m.group("value"))
        unit = m.group("unit") or RANGES[key][0]
        low = float(m.group("low")) if m.group("low") else RANGES[key][1]
        high = float(m.group("high")) if m.group("high") else RANGES[key][2]
        status = _status(value, low, high)
        found[key] = ParsedMetric(key, value, unit, low, high, status)
    return list(found.values())