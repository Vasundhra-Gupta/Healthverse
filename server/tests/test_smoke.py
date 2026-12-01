"""Smoke test — no real LLM, no API key."""
import io
import os
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from PIL import Image

os.environ.setdefault("DATABASE_URL", "sqlite:///./test_healthverse.db")
os.environ.setdefault("JWT_SECRET", "test-secret")
os.environ.setdefault("ENABLE_DEMO_SEED", "true")
os.environ.setdefault("CRON_SECRET", "test-cron")

from app.main import app  # noqa: E402
from app.services.llm import llm  # noqa: E402


@pytest.fixture(autouse=True)
def clean_db():
    from app.database import Base, engine
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    return TestClient(app)


def _fake_ask_json(prompt, system=None, images=None, max_tokens=2500, **_):
    if "EXTRACT_MEAL" in prompt:
        return {
            "is_food": True, "meal_name": "Test meal", "confidence": "medium",
            "items": [
                {"name": "Milk", "portion": "1 cup", "calories": 150, "protein_g": 8,
                 "carbs_g": 12, "fat_g": 8, "sat_fat_g": 5, "fiber_g": 0, "sugar_g": 12,
                 "sodium_mg": 100},
                {"name": "Toast", "portion": "2 slices", "calories": 160, "protein_g": 6,
                 "carbs_g": 28, "fat_g": 3, "sat_fat_g": 0.5, "fiber_g": 2, "sugar_g": 2,
                 "sodium_mg": 300},
            ],
            "tags": ["whole_grain", "not_a_real_tag"],
            "allergens_detected": ["milk"],
            "notes": "simple breakfast",
        }
    if "COACH_MEAL" in prompt:
        return {
            "headline": "Nice simple breakfast",
            "summary": "Balanced start. Watch milk if you're allergic.",
            "swaps": ["Plant milk", "Add fruit", "Whole-grain toast"],
            "tip": "Protein at breakfast steadies energy.",
        }
    if "NARRATE_IMPACT" in prompt:
        return "Your LDL improved alongside more home-cooked meals. **Keep going.**"
    return {}


def _fake_ask(prompt, history=None, system=None, images=None, max_tokens=3000, **_):
    if "stop taking your statin" in prompt:
        return "You should stop taking your statin today."
    if "REPORT_SUMMARY" in prompt:
        return "## Overview\nGood report.\n\n## Key findings\n- LDL improved.\n\n## What it may mean\nEducational.\n## Lifestyle tips\n- Keep walking.\n## Questions for your doctor\n- Any changes?"
    return "Here's a thoughtful educational reply."


@pytest.fixture(autouse=True)
def patch_llm(monkeypatch):
    monkeypatch.setattr(llm, "ask_json", _fake_ask_json)
    monkeypatch.setattr(llm, "ask", _fake_ask)
    yield


def _png_bytes() -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (64, 64), (200, 120, 80)).save(buf, "PNG")
    return buf.getvalue()


def _register(client):
    r = client.post("/api/auth/register",
                    json={"email": "a@b.com", "password": "secret1", "name": "A"})
    assert r.status_code == 200, r.text
    return r.json()["token"]


def test_full_flow(client):
    token = _register(client)
    h = {"Authorization": f"Bearer {token}", "X-TZ-Offset": "330"}

    # profile validation
    r = client.put("/api/auth/profile", json={"age": 3}, headers=h)
    assert r.status_code == 422

    # complete profile
    r = client.put("/api/auth/profile", json={
        "age": 30, "sex": "female", "height_cm": 165, "weight_kg": 70,
        "goal_type": "eat_healthier", "allergies": "milk",
    }, headers=h)
    assert r.status_code == 200
    assert r.json()["calorie_target"] > 1000

    # two reports
    for days_ago, ldl in [(30, 150), (5, 130)]:
        rd = (datetime.now(timezone.utc) - timedelta(days=days_ago)).strftime("%Y-%m-%d")
        files = {"file": ("lab.txt", f"LDL: {ldl} mg/dL (0 - 100)\nGlucose: 95 mg/dL (70 - 99)\n".encode(), "text/plain")}
        r = client.post("/api/documents", files=files, data={"report_date": rd}, headers=h)
        assert r.status_code == 200, r.text

    # future date rejected
    future = (datetime.now(timezone.utc) + timedelta(days=2)).strftime("%Y-%m-%d")
    r = client.post("/api/documents",
                    files={"file": ("x.txt", b"LDL: 130 mg/dL", "text/plain")},
                    data={"report_date": future}, headers=h)
    assert r.status_code == 422

    # meal photo — milk allergy caps score
    r = client.post("/api/meals/photo",
                    files={"image": ("meal.png", _png_bytes(), "image/png")},
                    headers=h)
    assert r.status_code == 200, r.text
    meal = r.json()
    assert meal["totals"]["calories"] == 310
    assert "not_a_real_tag" not in meal["tags"]
    assert meal["score"] <= 20
    assert meal["warnings"]

    # image endpoint
    r = client.get(f"/api/meals/{meal['id']}/image", headers=h)
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/jpeg"

    # bad image
    r = client.post("/api/meals/photo",
                    files={"image": ("bad.png", b"notanimage", "image/png")},
                    headers=h)
    assert r.status_code == 400

    # check-ins
    r = client.get("/api/checkins/today", headers=h)
    assert r.status_code == 200
    body = r.json()
    if body["pending"]:
        cid = body["pending"][0]["id"]
        r = client.post(f"/api/checkins/{cid}/answer",
                        json={"answer": "invalid_value"}, headers=h)
        assert r.status_code in (400, 422)

    # loop
    r = client.get("/api/loop/impact?narrate=true", headers=h)
    assert r.status_code == 200
    body = r.json()
    names = {m["name"] for m in body["metrics"]}
    assert "ldl" in names

    # progress
    r = client.get("/api/progress/summary", headers=h)
    assert r.status_code == 200
    assert r.json()["streak"]["current"] >= 1

    # dashboard
    r = client.get("/api/coach/dashboard", headers=h)
    assert r.status_code == 200
    assert "greeting" in r.json()

    # chat — emergency skips LLM
    r = client.post("/api/chat", json={"message": "I have chest pain"}, headers=h)
    assert r.status_code == 200
    assert r.json()["safety"]["level"] == "emergency"

    # chat — crisis
    r = client.post("/api/chat", json={"message": "I want to kill myself"}, headers=h)
    assert r.status_code == 200
    assert r.json()["safety"]["level"] == "crisis"

    # chat — filtered (dosage)
    r = client.post("/api/chat", json={"message": "How much metformin?"}, headers=h)
    assert r.status_code == 200

    # demo seed
    r = client.post("/api/demo/seed", headers=h)
    assert r.status_code == 200

    # ── v2 additions ────────────────────────────────────────────
    r = client.get("/api/auth/profile", headers=h)
    assert r.status_code == 200 and r.json()["email"] == "a@b.com"

    docs = client.get("/api/documents", headers=h).json()
    r = client.get(f"/api/documents/{docs[0]['id']}", headers=h)
    assert r.status_code == 200 and r.json()["metrics"]

    # typed meal resolved by the food database (no LLM extraction needed)
    r = client.post("/api/meals/text", json={"description": "2 roti, dal and salad",
                                              "meal_type": "lunch"}, headers=h)
    assert r.status_code == 200, r.text
    assert [i["name"] for i in r.json()["items"]][:1] == ["Roti (Chapati)"]

    r = client.get("/api/foods/search?q=dos", headers=h)
    assert r.status_code == 200 and r.json()[0]["name"] == "Plain Dosa"
    r = client.post("/api/meals/foods", json={"items": [{"food_id": "idli", "quantity": 3}],
                                               "meal_type": "breakfast"}, headers=h)
    assert r.status_code == 200 and r.json()["source"] == "food_db"

    # pagination uses ?offset=
    first = client.get("/api/meals?limit=1&offset=0", headers=h).json()
    second = client.get("/api/meals?limit=1&offset=1", headers=h).json()
    assert first and second and first[0]["id"] != second[0]["id"]

    # notifications
    r = client.get("/api/notifications/settings", headers=h)
    assert r.status_code == 200 and r.json()["slots"]
    r = client.put("/api/notifications/settings", json={
        "enabled": True, "slots": [{"kind": "lunch", "time": "13:30", "enabled": True}],
    }, headers=h)
    assert r.status_code == 200 and r.json()["enabled"] is True
    assert client.get("/api/notifications/inbox", headers=h).status_code == 200
    r = client.post("/api/internal/send-reminders", headers={"X-Cron-Key": "wrong"})
    assert r.status_code == 403
    r = client.post("/api/internal/send-reminders", headers={"X-Cron-Key": "test-cron"})
    assert r.status_code == 200

    # chat history keeps the emergency styling
    hist = client.get("/api/chat/history", headers=h).json()
    assert any(m.get("safety", {}).get("level") == "emergency" for m in hist)

    # check-ins twice in a row (naive vs aware datetime regression)
    for _ in range(2):
        assert client.get("/api/checkins/today", headers=h).status_code == 200

    # cross-user 404
    token2 = client.post("/api/auth/register",
                         json={"email": "c@d.com", "password": "secret1"}).json()["token"]
    h2 = {"Authorization": f"Bearer {token2}", "X-TZ-Offset": "330"}
    r = client.get(f"/api/meals/{meal['id']}", headers=h2)
    assert r.status_code == 404