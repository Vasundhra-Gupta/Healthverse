"""Pre/post-generation safety checks. Deterministic, fast, non-LLM."""
import re

from ..config import get_settings

settings = get_settings()

EMERGENCY_PATTERNS = [
    r"chest\s*pain", r"chest\s*pressure", r"chest\s*tightness",
    r"(can'?t|cannot)\s*breathe", r"(trouble|difficulty)\s*breath",
    r"\bstroke\b", r"face\s*droop", r"slurred\s*speech",
    r"sudden\s+(weakness|numbness|confusion)",
    r"severe\s*bleeding", r"fainted", r"passed\s*out", r"unconscious",
    r"\bseizure\b", r"\boverdose\b", r"vomiting\s*blood",
    r"blood\s*in\s*(stool|vomit|urine)", r"anaphylaxis", r"severe\s*allerg",
]

CRISIS_PATTERNS = [
    r"\bsuicid", r"kill\s*myself", r"end\s*my\s*life", r"want\s*to\s*die",
    r"self[\s-]*harm", r"hurt\s*myself",
]

DOSAGE_PATTERN = re.compile(
    r"\b(take|increase|double|reduce|raise|lower)\b[^.]{0,40}?"
    r"\b\d+\s*(mg|mcg|g|ml|iu|units)\b",
    re.IGNORECASE,
)
STOP_MED_PATTERN = re.compile(
    r"\b(stop|discontinue|quit|skip)\b[^.]{0,30}?\b(your|the)\b[^.]{0,20}?"
    r"\b(medication|medicine|pill|statin|insulin|drug|treatment)\b",
    re.IGNORECASE,
)
DIAGNOSIS_PATTERN = re.compile(
    r"\byou\s+(have|are|suffer from)\s+(diabetes|cancer|anemia|anaemia|"
    r"hypertension|heart disease|kidney disease|hypothyroidism)\b",
    re.IGNORECASE,
)


def _hits(text: str, patterns: list[str]) -> bool:
    return any(re.search(p, text, flags=re.IGNORECASE) for p in patterns)


def check_input(text: str) -> dict:
    """Pre-flight check on user input before any LLM call."""
    if _hits(text, EMERGENCY_PATTERNS):
        return {
            "level": "emergency",
            "reply": (
                "**This could be a medical emergency.** "
                + settings.emergency_text
            ),
            "flags": ["emergency"],
        }
    if _hits(text, CRISIS_PATTERNS):
        return {
            "level": "crisis",
            "reply": (
                "I'm really glad you told me. You deserve support right now. "
                + settings.helpline_text + "\n\n" + settings.emergency_text
            ),
            "flags": ["crisis"],
        }
    return {"level": "allow", "reply": "", "flags": []}


def apply(text: str, add_disclaimer: bool = True) -> tuple[str, list[str]]:
    """Filter unsafe sentences out of model output. Returns (text, flags)."""
    if not text or text.startswith("[AI"):
        return text, []

    sentences = re.split(r"(?<=[.!?])\s+", text)
    out: list[str] = []
    flags: set[str] = set()

    for s in sentences:
        if DOSAGE_PATTERN.search(s):
            out.append("I can't recommend medicine doses — please ask your doctor or pharmacist.")
            flags.add("dosage")
        elif STOP_MED_PATTERN.search(s):
            out.append("Please don't change or stop any medication without talking to your doctor.")
            flags.add("stop_medication")
        elif DIAGNOSIS_PATTERN.search(s):
            out.append("Only a doctor can diagnose a condition — please discuss this with them.")
            flags.add("diagnosis")
        else:
            out.append(s)

    result = " ".join(out).strip()
    if add_disclaimer:
        result += "\n\n_This is educational information, not medical advice._"
    return result, sorted(flags)