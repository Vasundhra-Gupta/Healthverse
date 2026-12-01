"""Pure-logic tests: no FastAPI, no DB, no LLM. Run:  python -m pytest tests/test_pure.py"""
from app.services import food_db, lab_parser, reminders


# ─── Food database ────────────────────────────────────────────────────────
def _names(text):
    return [(i["name"], i["quantity"]) for i in food_db.analyse_text(text)["items"]]


def test_food_db_parses_common_indian_meals():
    assert _names("2 roti, dal and salad") == [
        ("Roti (Chapati)", 2.0), ("Dal Fry", 1.0), ("Green Salad", 1.0)]
    assert _names("3 idlis + sambar") == [("Idli", 3.0), ("Sambar", 1.0)]
    assert _names("dal chawal") == [("Dal Chawal", 1.0)]
    assert _names("chai") == [("Masala Chai (with sugar)", 1.0)]
    assert _names("half plate biryani") == [("Chicken Biryani", 0.5)]
    assert _names("samosa x2") == [("Samosa", 2.0)]


def test_food_db_grams_and_sizes():
    (item,) = food_db.analyse_text("200g grilled chicken")["items"]
    assert item["name"] == "Grilled Chicken Breast"
    assert item["calories"] == 330.0
    (rice,) = food_db.analyse_text("large bowl of rice")["items"]
    assert rice["quantity"] == 1.5


def test_food_db_unmatched_and_tags():
    r = food_db.analyse_text("2 roti and zzqx blorp")
    assert r["unmatched"] == ["zzqx blorp"]
    assert "whole_grain" in r["tags"]
    assert "sugary_drink" in food_db.analyse_text("cold drink")["tags"]


def test_food_db_allergens():
    assert "milk" in food_db.get("paneer-butter-masala")["allergens"]
    assert "gluten" in food_db.get("roti-chapati")["allergens"]
    assert "milk" not in food_db.get("peanut-butter-toast")["allergens"]
    assert food_db.get("black-coffee")["allergens"] == []


def test_food_db_search_prefix_and_category():
    assert food_db.search("pan")[0]["name"].lower().startswith("pan")
    assert [f["name"] for f in food_db.search("dos")][:2] == ["Plain Dosa", "Masala Dosa"]
    fruits = food_db.search("", category="fruits")
    assert fruits and all(f["category"] == "fruits" for f in fruits)


def test_food_ids_unique_and_nutrients_sane():
    foods = food_db._catalogue()[0]
    assert len({f["id"] for f in foods}) == len(foods) >= 150
    for f in foods:
        n = f["per_unit"]
        assert all(v >= 0 for v in n.values()), f["name"]
        assert n["sat_fat_g"] <= n["fat_g"] + 0.01, f["name"]
        assert n["sugar_g"] <= n["carbs_g"] + 0.01, f["name"]
        # Energy roughly matches macros (4/4/9 kcal per g), allowing for rounding
        est = 4 * n["protein_g"] + 4 * n["carbs_g"] + 9 * n["fat_g"]
        assert abs(est - n["calories"]) <= max(25, 0.25 * n["calories"]), f["name"]


# ─── Lab parser ───────────────────────────────────────────────────────────
def test_lab_parser_specific_names_win():
    text = (
        "HDL Cholesterol    38   mg/dL   40 - 60\n"
        "LDL Cholesterol    142  mg/dL   0 - 100\n"
        "Total Cholesterol  210 mg/dL\n"
        "Hemoglobin A1c: 6.1 %\n"
        "Haemoglobin\t13.2\tg/dL\t13.0 - 17.0\n"
    )
    got = {m.name: (m.value, m.status) for m in lab_parser.parse(text)}
    assert got == {
        "hdl": (38.0, "low"),
        "ldl": (142.0, "high"),
        "total cholesterol": (210.0, "high"),
        "hba1c": (6.1, "high"),
        "hemoglobin": (13.2, "normal"),
    }


def test_lab_parser_original_format_still_works():
    (ldl, glu) = lab_parser.parse("LDL: 150 mg/dL (0 - 100)\nGlucose: 95 mg/dL (70 - 99)\n")
    assert (ldl.name, ldl.status) == ("ldl", "high")
    assert (glu.name, glu.status) == ("glucose", "normal")


# ─── Reminders ────────────────────────────────────────────────────────────
def test_reminder_due_slots_window_and_once_per_day():
    slots = [{"kind": "lunch", "time": "13:30", "enabled": True},
             {"kind": "dinner", "time": "20:30", "enabled": False}]
    now = 13 * 60 + 40
    assert reminders.due_slots(slots, {}, now, "2026-12-01", 15) == [slots[0]]
    sent = {reminders.slot_key(slots[0]): "2026-12-01"}
    assert reminders.due_slots(slots, sent, now, "2026-12-01", 15) == []
    assert reminders.due_slots(slots, {}, 13 * 60 + 50, "2026-12-01", 15) == []  # too late
    assert reminders.due_slots(slots, {}, 20 * 60 + 31, "2026-12-01", 15) == []  # disabled


def test_reminder_clean_slots():
    raw = [{"kind": "lunch", "time": "25:00"}, {"kind": "nap", "time": "10:00"},
           {"kind": "water", "time": "16:00"}, {"kind": "water", "time": "16:00"}, "junk"]
    assert reminders.clean_slots(raw) == [{"kind": "water", "time": "16:00", "enabled": True}]
