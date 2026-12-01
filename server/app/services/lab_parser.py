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

# Checked IN ORDER — specific names must come before generic ones
# ("hdl cholesterol" before "cholesterol", "hemoglobin a1c" before "hemoglobin").
ALIASES: list[tuple[str, str]] = [
    (r"\bhba1c\b|\ba1c\b|glycated|glycosylated|hemoglobin a1c|haemoglobin a1c", "hba1c"),
    (r"\bhdl\b", "hdl"),
    (r"\bldl\b", "ldl"),
    (r"\bvldl\b", "__skip__"),
    (r"triglycerides?|\btg\b", "triglycerides"),
    (r"(total\s+)?cholesterol", "total cholesterol"),
    (r"h(a)?emoglobin|\bhb\b|\bhgb\b", "hemoglobin"),
    (r"(fasting|random|blood|plasma)?\s*(glucose|sugar)|\bfbs\b|\brbs\b", "glucose"),
    (r"creatinine", "creatinine"),
    (r"\btsh\b|thyroid stimulating", "tsh"),
    (r"vitamin\s*d|25.?oh|vit\.?\s*d", "vitamin d"),
    (r"vitamin\s*b\s*12|\bb12\b|cobalamin|vit\.?\s*b12", "vitamin b12"),
    (r"platelet", "platelets"),
    (r"\bwbc\b|white blood|leucocyte|leukocyte|\btlc\b", "wbc"),
    (r"uric acid", "uric acid"),
]

NUM = r"-?\d+(?:[.,]\d+)?"
LINE_RE = re.compile(
    rf"^\s*(?P<name>[A-Za-z][A-Za-z0-9 ()/%.,\-]{{1,60}}?)\s*(?:[:=\-–]|\s{{2,}}|\t)\s*"
    rf"(?P<value>{NUM})\s*(?P<unit>[A-Za-zµ%/^0-9.]+(?:/[A-Za-zµ]+)?)?"
    rf"(?:.*?\(?\s*(?P<low>{NUM})\s*(?:-|–|to)\s*(?P<high>{NUM})\s*\)?)?",
    re.IGNORECASE,
)
# Fallback: "LDL 130 mg/dL" with single spaces
LOOSE_RE = re.compile(
    rf"^\s*(?P<name>[A-Za-z][A-Za-z0-9 ()/%.\-]{{1,60}}?)\s+(?P<value>{NUM})\s*"
    rf"(?P<unit>[A-Za-zµ%/^0-9.]+(?:/[A-Za-zµ]+)?)?"
    rf"(?:.*?\(?\s*(?P<low>{NUM})\s*(?:-|–|to)\s*(?P<high>{NUM})\s*\)?)?",
    re.IGNORECASE,
)


def _num(s: str | None) -> float | None:
    if s is None:
        return None
    try:
        return float(s.replace(",", "."))
    except ValueError:
        return None


def canonical(raw_name: str) -> str | None:
    name = raw_name.strip().lower()
    for pattern, key in ALIASES:
        if re.search(pattern, name):
            return None if key == "__skip__" else key
    return None


def _status(value: float, low: float | None, high: float | None) -> str:
    if low is not None and value < low:
        return "low"
    if high is not None and value > high:
        return "high"
    return "normal"


def parse(text: str) -> list[ParsedMetric]:
    found: dict[str, ParsedMetric] = {}
    for raw in (text or "").splitlines():
        line = raw.strip()
        if not line:
            continue
        m = LINE_RE.match(line) or LOOSE_RE.match(line)
        if not m:
            continue
        key = canonical(m.group("name"))
        if not key or key in found:
            continue
        value = _num(m.group("value"))
        if value is None:
            continue
        unit = (m.group("unit") or "").strip()
        if not unit or not re.search(r"[A-Za-zµ%]", unit):
            unit = RANGES[key][0]
        low, high = _num(m.group("low")), _num(m.group("high"))
        if low is None or high is None or low >= high:
            low, high = RANGES[key][1], RANGES[key][2]
        found[key] = ParsedMetric(key, value, unit, low, high, _status(value, low, high))
    return list(found.values())
