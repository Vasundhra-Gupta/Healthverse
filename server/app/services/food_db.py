"""Local food database: search, text parsing and nutrition maths. No LLM, no DB.

"2 roti, dal and a bowl of rice" -> matched foods + quantities -> meal items.
Used to log meals instantly (and when the AI is busy), and for the food search UI.
"""
import re
from functools import lru_cache

from ..data.foods import CATEGORIES, FOODS

NUTRIENT_KEYS = ["calories", "protein_g", "carbs_g", "fat_g", "sat_fat_g",
                 "fiber_g", "sugar_g", "sodium_mg"]

UNIT_LABELS = {"bowl": "bowl", "plate": "plate", "piece": "piece", "cup": "cup",
               "glass": "glass", "slice": "slice", "tbsp": "tbsp", "tsp": "tsp",
               "100g": "100 g"}

# ─── Allergen hints (matched against the user's free-text allergies) ───────
_DAIRY_WORDS = ("milk", "paneer", "curd", "dahi", "yogurt", "raita", "lassi", "chaas",
                "buttermilk", "butter", "ghee", "cheese", "kheer", "ice cream", "kulfi",
                "chai", "coffee", "halwa", "barfi", "ladoo", "rasgulla", "gulab jamun",
                "makhani", "malai", "kofta", "chocolate", "bournvita", "pongal", "avial")
_GLUTEN_WORDS = ("roti", "chapati", "naan", "paratha", "puri", "bhatura", "bread", "pav",
                 "thepla", "pasta", "maggi", "noodles", "chowmein", "burger", "pizza",
                 "samosa", "kachori", "momos", "upma", "biscuit", "daliya", "sandwich",
                 "roll", "toast", "missi", "muesli", "dabeli", "vada pav", "rava")
ALLERGEN_GROUPS = {
    "dairy": ["milk", "dairy", "lactose"],
    "gluten": ["gluten", "wheat"],
    "egg": ["egg", "eggs"],
    "peanut": ["peanut", "peanuts", "groundnut"],
    "tree_nut": ["nuts", "tree nuts", "almond", "cashew", "walnut"],
    "fish": ["fish"],
    "shellfish": ["shellfish", "prawn", "shrimp"],
    "soy": ["soy", "soya"],
}


def _norm(s: str) -> str:
    s = s.lower().replace("&", " and ")
    s = re.sub(r"[^a-z0-9\s./]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _strip_parens(s: str) -> str:
    return re.sub(r"\(.*?\)", " ", s)


def _slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def _allergens(name: str, aliases: list[str], category: str, veg: str) -> list[str]:
    text = " ".join([name, *aliases]).lower()
    groups = set()
    if category == "paneer_dairy" and "tofu" not in text:
        groups.add("dairy")
    dairy_text = text.replace("peanut butter", "")
    if any(w in dairy_text for w in _DAIRY_WORDS) and "black coffee" not in text \
            and "coconut" not in text and "green tea" not in text:
        groups.add("dairy")
    if any(w in text for w in _GLUTEN_WORDS):
        groups.add("gluten")
    if veg == "egg" or "egg" in text or "omelette" in text:
        groups.add("egg")
    if "peanut" in text or "groundnut" in text:
        groups.add("peanut")
    if any(w in text for w in ("almond", "walnut", "cashew", "kaju", "mixed nuts", "badam")):
        groups.add("tree_nut")
    if "fish" in text:
        groups.add("fish")
    if "prawn" in text or "shrimp" in text:
        groups.add("shellfish")
    if "soya" in text or "tofu" in text or "soy" in text:
        groups.add("soy")
    words: list[str] = []
    for g in sorted(groups):
        words.extend(ALLERGEN_GROUPS[g])
    return words


@lru_cache
def _catalogue() -> tuple[list[dict], dict[str, dict]]:
    foods, by_id = [], {}
    for row in FOODS:
        (name, aliases, category, unit, grams, kcal, protein, carbs, fat, sat,
         fiber, sugar, sodium, veg, tags) = row
        fid = _slug(name)
        food = {
            "id": fid,
            "name": name,
            "aliases": list(aliases),
            "category": category,
            "category_label": CATEGORIES.get(category, category),
            "unit": unit,
            "unit_label": UNIT_LABELS.get(unit, unit),
            "grams_per_unit": grams,
            "per_unit": dict(zip(NUTRIENT_KEYS,
                                 [kcal, protein, carbs, fat, sat, fiber, sugar, sodium])),
            "veg": veg,
            "tags": list(tags),
            "allergens": _allergens(name, list(aliases), category, veg),
        }
        # Strings this food can be matched by
        food["_keys"] = sorted({
            _norm(name), _norm(_strip_parens(name)), *(_norm(a) for a in aliases)
        } - {""})
        foods.append(food)
        by_id[fid] = food
    return foods, by_id


def public(food: dict) -> dict:
    """Food without private matching keys (API shape)."""
    return {k: v for k, v in food.items() if not k.startswith("_")}


def categories() -> list[dict]:
    return [{"id": k, "label": v} for k, v in CATEGORIES.items()]


def get(food_id: str) -> dict | None:
    return _catalogue()[1].get(food_id)


# ─── Matching ─────────────────────────────────────────────────────────────
def _singular(tok: str) -> str:
    if len(tok) > 3 and tok.endswith("es") and tok[:-2] in _VOCAB():
        return tok[:-2]
    if len(tok) > 3 and tok.endswith("s") and tok[:-1] in _VOCAB():
        return tok[:-1]
    return tok


@lru_cache
def _VOCAB() -> frozenset:
    words = set()
    for f in _catalogue()[0]:
        for k in f["_keys"]:
            words.update(k.split())
    return frozenset(words)


def _score(q_tokens: list[str], key: str) -> float:
    k_tokens = key.split()
    q = " ".join(q_tokens)
    if q == key:
        return 100.0
    hits = 0
    for t in q_tokens:
        if any(t == k or (len(t) >= 4 and (k.startswith(t) or t.startswith(k) and len(k) >= 4))
               for k in k_tokens):
            hits += 1
    if not hits:
        return 0.0
    s = 55 * hits / len(q_tokens) + 35 * hits / len(k_tokens)
    if key.startswith(q):
        s += 8
    return s


def match(query: str, limit: int = 5) -> list[tuple[dict, float]]:
    q_tokens = [_singular(t) for t in _norm(query).split()]
    if not q_tokens:
        return []
    ranked = []
    for idx, food in enumerate(_catalogue()[0]):
        best = max(_score(q_tokens, k) for k in food["_keys"])
        if best > 0:
            ranked.append((food, best, idx))
    # Ties go to the food listed first in data/foods.py (the most common version)
    ranked.sort(key=lambda x: (-x[1], x[2]))
    return [(f, s) for f, s, _ in ranked[:limit]]


def search(q: str = "", category: str | None = None, limit: int = 30) -> list[dict]:
    foods = _catalogue()[0]
    if category:
        foods = [f for f in foods if f["category"] == category]
    if not q.strip():
        return [public(f) for f in foods[:limit]]
    qn = _norm(q)
    scored = []
    for idx, f in enumerate(foods):
        best = 0.0
        for k in f["_keys"]:
            if k.startswith(qn):
                best = max(best, 95 - min(len(k) - len(qn), 30) * 0.5)
            elif any(tok.startswith(qn) for tok in k.split()):
                best = max(best, 75)
            elif len(qn) >= 3 and qn in k:
                best = max(best, 55)
        if best == 0 and len(qn) >= 4:
            best = max(_score([_singular(t) for t in qn.split()], k) for k in f["_keys"])
            best = best if best >= 45 else 0
        if best:
            scored.append((best, idx, f))
    scored.sort(key=lambda x: (-x[0], x[1]))
    return [public(f) for _, _, f in scored[:limit]]


# ─── Quantities ───────────────────────────────────────────────────────────
_WORD_QTY = {"a": 1, "an": 1, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
             "six": 6, "seven": 7, "eight": 8, "half": 0.5, "quarter": 0.25,
             "couple": 2, "few": 3}
_SIZE = {"small": 0.75, "little": 0.75, "large": 1.5, "big": 1.5, "medium": 1.0,
         "full": 1.0, "extra": 1.25}
_FILLER = {"some", "of", "the", "my", "had", "ate", "i", "with", "plus", "also", "fresh",
           "homemade", "home", "made", "cooked", "hot", "cold"}
_UNITS = r"(katori|katoris|bowl|bowls|plate|plates|piece|pieces|pcs|pc|cup|cups|glass|glasses|" \
         r"slice|slices|tbsp|tablespoon|tablespoons|tsp|teaspoon|teaspoons|spoon|spoons|" \
         r"serving|servings|scoop|scoops|handful|pack|packet)"


def _parse_quantity(text: str) -> tuple[float | None, float | None, str]:
    """Returns (qty, grams, remainder)."""
    t = _norm(text)
    qty: float | None = None
    grams: float | None = None

    m = re.match(r"^(\d+(?:\.\d+)?)\s*(?:g|gm|gms|gram|grams|ml)\b\s*(?:of\s+)?", t)
    if m:
        grams = float(m.group(1))
        t = t[m.end():]
    else:
        m = re.match(r"^(\d+)\s*/\s*(\d+)\s*", t) or None
        if m and int(m.group(2)):
            qty = int(m.group(1)) / int(m.group(2))
            t = t[m.end():]
        else:
            m = re.match(r"^(\d+(?:\.\d+)?)\s*(?:x\s*)?", t)
            if m:
                qty = float(m.group(1))
                t = t[m.end():]
            else:
                m = re.match(r"^(a|an|one|two|three|four|five|six|seven|eight|half|quarter|couple|few)\b\s*(?:of\s+)?", t)
                if m:
                    qty = float(_WORD_QTY[m.group(1)])
                    t = t[m.end():]
    m = re.search(r"\s*(\d+(?:\.\d+)?)\s*(?:g|gm|gms|grams|ml)$", t)
    if m and grams is None:
        grams = float(m.group(1))
        t = t[:m.start()]
    m = re.search(r"\s*x\s*(\d+)$", t)
    if m:
        qty = float(m.group(1))
        t = t[:m.start()]

    words = t.split()
    scale = 1.0
    while words and (words[0] in _SIZE or words[0] in _FILLER):
        scale *= _SIZE.get(words[0], 1.0)
        words.pop(0)
    t = " ".join(words)
    m = re.match(rf"^{_UNITS}\b\s*(?:of\s+)?", t)
    if m:
        t = t[m.end():]
    words = [w for w in t.split() if w not in _FILLER]
    while words and words[0] in _SIZE:
        scale *= _SIZE[words.pop(0)]
    if scale != 1.0:
        qty = (qty or 1.0) * scale
    return qty, grams, " ".join(words)


def nutrition(food: dict, qty: float) -> dict:
    return {k: round(v * qty, 1) for k, v in food["per_unit"].items()}


def portion_label(food: dict, qty: float) -> str:
    q = f"{qty:g}"
    unit = food["unit_label"]
    if food["unit"] == "100g":
        return f"{round(qty * 100)} g"
    if qty > 1 and unit not in ("tbsp", "tsp", "100 g"):
        unit = unit + ("es" if unit.endswith("ch") else "s")
    return f"{q} {unit}"


def make_item(food: dict, qty: float) -> dict:
    qty = max(0.25, min(20.0, round(qty * 4) / 4))
    return {
        "food_id": food["id"],
        "name": food["name"],
        "portion": portion_label(food, qty),
        "quantity": qty,
        **nutrition(food, qty),
    }


_SPLIT = re.compile(r",|;|\+|\n|\band\b|\bwith\b|\balong with\b|&", re.IGNORECASE)


def parse_text(text: str, min_score: float = 50.0) -> list[dict]:
    """Split a free-text meal into parts and match each part to a food."""
    whole = _norm(text)
    if whole:
        exact = [f for f in _catalogue()[0] if whole in f["_keys"]]
        if exact:  # e.g. "dal chawal", "bread and butter"
            return [{"text": text.strip(), "food": exact[0], "quantity": 1.0, "score": 100.0}]
    out = []
    for part in (p.strip() for p in _SPLIT.split(text or "")):
        if not part:
            continue
        qty, grams, rest = _parse_quantity(part)
        ranked = match(rest or part, limit=3)
        food, score = (ranked[0] if ranked else (None, 0.0))
        if food is not None and score < min_score:
            food = None
        quantity = qty if qty is not None else 1.0
        if grams and food:
            quantity = grams / food["grams_per_unit"]
        out.append({"text": part, "food": food, "quantity": quantity, "score": score,
                    "candidates": [public(f) for f, _ in ranked]})
    return out


def analyse_text(text: str) -> dict:
    """Free text -> {items, tags, allergens, name, unmatched} using only the local DB."""
    parts = parse_text(text)
    items, tags, allergens, names, unmatched = [], [], [], [], []
    for p in parts:
        f = p["food"]
        if f is None:
            unmatched.append(p["text"])
            continue
        items.append(make_item(f, p["quantity"]))
        names.append(f["name"].split(" (")[0])
        for t in f["tags"]:
            if t not in tags:
                tags.append(t)
        for a in f["allergens"]:
            if a not in allergens:
                allergens.append(a)
    if len(names) <= 3:
        name = " + ".join(names)
    else:
        name = f"{', '.join(names[:2])} + {len(names) - 2} more"
    return {"items": items, "tags": tags, "allergens": allergens,
            "name": name[:80] or "Meal", "unmatched": unmatched}


def items_from_selection(selection: list[dict]) -> dict:
    """[{food_id, quantity}] -> same shape as analyse_text (for the quick-add UI)."""
    items, tags, allergens, names, missing = [], [], [], [], []
    for sel in selection:
        f = get(str(sel.get("food_id", "")))
        if f is None:
            missing.append(str(sel.get("food_id")))
            continue
        qty = float(sel.get("quantity") or 1)
        items.append(make_item(f, qty))
        names.append(f["name"].split(" (")[0])
        tags.extend(t for t in f["tags"] if t not in tags)
        allergens.extend(a for a in f["allergens"] if a not in allergens)
    name = " + ".join(names) if len(names) <= 3 else f"{', '.join(names[:2])} + {len(names) - 2} more"
    return {"items": items, "tags": tags, "allergens": allergens,
            "name": name[:80] or "Meal", "unmatched": missing}
