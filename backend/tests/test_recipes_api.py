"""API tests for Phase 2. Run with `pytest` (needs the backend requirements installed).
They use the deterministic mock AI (AI_PROVIDER=mock in conftest), so no API key or network is needed."""
import pytest

from app.config import get_settings

REQ = {"ingredients": ["paneer", "spinach", "tomato", "onion"], "servings": 2, "diet_type": "vegetarian",
       "cuisine": "Any", "allergies": []}


def _first_suggestion(client, headers, **over):
    r = client.post("/recipes/suggestions", json={**REQ, **over}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()["suggestions"][0]


def _generate(client, headers, **over):
    s = _first_suggestion(client, headers, **over)
    body = {**REQ, **over, "suggestion": {k: s[k] for k in ("name", "description", "cook_time_minutes", "difficulty", "components")}}
    return client.post("/recipes/generate", json=body, headers=headers)


def test_suggestions_require_auth(client):
    assert client.post("/recipes/suggestions", json=REQ).status_code == 401
    assert client.get("/recipes/favorites").status_code == 401


def test_suggestions_return_3_to_5_cards_with_nutrition(client, auth_headers):
    r = client.post("/recipes/suggestions", json=REQ, headers=auth_headers)
    assert r.status_code == 200
    body = r.json()
    assert body["source"] == "mock" and body["disclaimer"]
    assert 3 <= len(body["suggestions"]) <= 5
    for s in body["suggestions"]:
        assert s["name"] and s["cook_time_minutes"] > 0 and s["difficulty"] in ("Easy", "Medium", "Hard")
        assert s["nutrition"]["calories"] > 0 and s["main_ingredients"] and s["components"]


@pytest.mark.parametrize("override", [
    {"ingredients": []},
    {"ingredients": ["<script>alert(1)</script>"]},
    {"ingredients": ["x" * 41]},
    {"servings": 0}, {"servings": 13},
    {"cuisine": "Martian"},
    {"targets": {"calories": 5}},
])
def test_invalid_requests_get_422_in_the_standard_error_shape(client, auth_headers, override):
    r = client.post("/recipes/suggestions", json={**REQ, **override}, headers=auth_headers)
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "validation_error" and r.json()["error"]["message"]


def test_ingredient_that_breaks_diet_or_allergy_is_rejected_with_a_clear_message(client, auth_headers):
    r = client.post("/recipes/suggestions", json={**REQ, "diet_type": "vegan"}, headers=auth_headers)
    assert r.status_code == 422 and r.json()["error"]["code"] == "ingredient_conflict"
    assert "paneer" in r.json()["error"]["message"].lower()
    r2 = client.post("/recipes/suggestions", json={**REQ, "allergies": ["dairy"]}, headers=auth_headers)
    assert r2.status_code == 422


def test_allergy_none_is_ignored_and_any_cuisine_accepted(client, auth_headers):
    r = client.post("/recipes/suggestions", json={**REQ, "allergies": ["None"], "cuisine": "Any"}, headers=auth_headers)
    assert r.status_code == 200


def test_generate_full_recipe(client, auth_headers):
    r = _generate(client, auth_headers, targets={"calories": 500, "protein_g": 30})
    assert r.status_code == 201, r.text
    rec = r.json()
    assert rec["id"] and rec["servings"] == 2 and rec["base_servings"] == 2 and rec["is_favorite"] is False
    assert len(rec["steps"]) >= 3 and rec["ingredients"] and rec["substitutions"] and rec["safety_note"]
    assert all(i["display"] for i in rec["ingredients"])
    n = rec["nutrition"]
    assert n["is_estimate"] is True and n["label"] and n["confidence"] in ("good", "fair", "low")
    assert n["per_serving"]["calories"] > 0 and n["per_serving"]["fibre_g"] > 0
    assert rec["target"]["calories"]["target"] == 500


def test_serving_scaling_is_deterministic(client, auth_headers):
    rid = _generate(client, auth_headers).json()["id"]
    base = client.get(f"/recipes/{rid}", headers=auth_headers).json()
    four = client.get(f"/recipes/{rid}?servings=4", headers=auth_headers).json()
    assert four["servings"] == 4 and four["base_servings"] == 2
    assert abs(four["nutrition"]["total"]["calories"] - 2 * base["nutrition"]["total"]["calories"]) <= 2
    assert abs(four["nutrition"]["per_serving"]["calories"] - base["nutrition"]["per_serving"]["calories"]) <= 1
    assert client.get(f"/recipes/{rid}?servings=0", headers=auth_headers).status_code == 422
    assert client.get(f"/recipes/{rid}?servings=13", headers=auth_headers).status_code == 422


def test_favorite_flow(client, auth_headers):
    assert client.get("/recipes/favorites", headers=auth_headers).json() == []   # also proves route order
    rid = _generate(client, auth_headers).json()["id"]

    assert client.post(f"/recipes/{rid}/favorite", headers=auth_headers).json() == {"recipe_id": rid, "is_favorite": True}
    assert client.post(f"/recipes/{rid}/favorite", headers=auth_headers).status_code == 200   # idempotent
    favs = client.get("/recipes/favorites", headers=auth_headers).json()
    assert [f["id"] for f in favs] == [rid] and favs[0]["calories"] > 0 and favs[0]["total_minutes"] > 0
    assert client.get(f"/recipes/{rid}", headers=auth_headers).json()["is_favorite"] is True

    assert client.delete(f"/recipes/{rid}/favorite", headers=auth_headers).json()["is_favorite"] is False
    assert client.delete(f"/recipes/{rid}/favorite", headers=auth_headers).status_code == 200  # idempotent
    assert client.get("/recipes/favorites", headers=auth_headers).json() == []


def test_recipes_are_private_to_their_owner(client, auth_headers):
    rid = _generate(client, auth_headers).json()["id"]
    other = client.post("/auth/register", json={"email": "ravi@example.com", "password": "Passw0rd123"}).json()
    h2 = {"Authorization": f"Bearer {other['access_token']}"}
    assert client.get(f"/recipes/{rid}", headers=h2).status_code == 404
    assert client.post(f"/recipes/{rid}/favorite", headers=h2).status_code == 404
    assert client.get("/recipes/999999", headers=auth_headers).status_code == 404
    assert client.get("/recipes/999999", headers=auth_headers).json()["error"]["code"] == "recipe_not_found"


def test_gluten_free_vegan_request_returns_only_compliant_dishes(client, auth_headers):
    r = client.post("/recipes/suggestions", headers=auth_headers, json={
        "ingredients": ["tofu", "spinach", "tomato"], "servings": 2, "diet_type": "vegan", "allergies": ["gluten", "tree nuts"]})
    assert r.status_code == 200
    for s in r.json()["suggestions"]:
        text = (s["name"] + " " + " ".join(c["name"] for c in s["components"])).lower()
        assert not any(w in text for w in ("roti", "wrap", "tortilla", "paneer", "ghee", "noodle"))


def test_account_deletion_still_works_with_recipes(client, auth_headers):
    rid = _generate(client, auth_headers).json()["id"]
    client.post(f"/recipes/{rid}/favorite", headers=auth_headers)
    assert client.delete("/users/me", headers=auth_headers).status_code == 204


def test_mock_ai_is_refused_in_production(client, auth_headers, monkeypatch):
    monkeypatch.setenv("ENV", "production")
    get_settings.cache_clear()
    try:
        r = client.post("/recipes/suggestions", json=REQ, headers=auth_headers)
        assert r.status_code == 503 and r.json()["error"]["code"] == "ai_not_configured"
    finally:
        monkeypatch.undo()
        get_settings.cache_clear()
