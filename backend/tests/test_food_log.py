"""Tests for Phase 3: Food logging, nutrition estimation, daily totals, goals and weekly analytics."""
import pytest


def test_food_log_requires_auth(client):
    assert client.post("/food-log", json={"food_name": "roti", "meal_type": "lunch"}).status_code == 401
    assert client.get("/food-log").status_code == 401
    assert client.get("/food-log/weekly").status_code == 401
    assert client.put("/food-log/goals", json={"calories": 2000, "protein_g": 80, "carbs_g": 250, "fat_g": 60, "fibre_g": 25}).status_code == 401


def test_create_and_get_food_log_entries(client, auth_headers):
    # Log 2 rotis
    r = client.post(
        "/food-log",
        json={"food_name": "2 rotis", "meal_type": "lunch", "date": "2026-10-10"},
        headers=auth_headers,
    )
    assert r.status_code == 201, r.text
    data = r.json()
    assert data["food_key"] == "roti"
    assert data["meal_type"] == "lunch"
    assert data["servings"] == 2.0
    assert data["calories"] > 0
    assert data["protein_g"] > 0
    assert data["is_estimated"] is True
    entry_id = data["id"]

    # Log 1 bowl dal
    r2 = client.post(
        "/food-log",
        json={"food_name": "1 bowl dal", "meal_type": "lunch", "date": "2026-10-10"},
        headers=auth_headers,
    )
    assert r2.status_code == 201
    d2 = r2.json()
    assert d2["food_key"] == "dal_cooked"
    assert d2["calories"] > 0

    # Retrieve daily log
    get_res = client.get("/food-log?date=2026-10-10", headers=auth_headers)
    assert get_res.status_code == 200
    daily = get_res.json()
    assert daily["date"] == "2026-10-10"
    assert len(daily["entries"]) == 2
    assert len(daily["by_meal"]["lunch"]) == 2
    assert daily["totals"]["calories"] == round(data["calories"] + d2["calories"], 1)
    assert daily["totals"]["protein_g"] == round(data["protein_g"] + d2["protein_g"], 1)
    assert daily["progress"]["calories_pct"] > 0


def test_indian_foods_nutrition_estimation(client, auth_headers):
    foods_to_test = [
        ("roti", "dinner", 2, "piece"),
        ("1 bowl dal", "lunch", 1, "cup"),
        ("cooked rice", "lunch", 1, "cup"),
        ("poha", "breakfast", 1, "cup"),
        ("upma", "breakfast", 1, "cup"),
        ("2 idli", "breakfast", 2, "piece"),
        ("dosa", "breakfast", 1, "piece"),
        ("100g paneer", "snack", 100, "g"),
        ("1 apple", "snack", 1, "piece"),
    ]
    for food_desc, meal, expected_qty, expected_unit in foods_to_test:
        r = client.post(
            "/food-log",
            json={"food_name": food_desc, "meal_type": meal, "date": "2026-10-10"},
            headers=auth_headers,
        )
        assert r.status_code == 201, f"Failed for food: {food_desc}: {r.text}"
        res = r.json()
        assert res["calories"] > 0
        assert res["protein_g"] >= 0
        assert res["carbs_g"] >= 0
        assert res["fat_g"] >= 0
        assert res["is_estimated"] is True


def test_unknown_food_returns_structured_error(client, auth_headers):
    r = client.post(
        "/food-log",
        json={"food_name": "completely_unknown_mars_food_99", "meal_type": "lunch"},
        headers=auth_headers,
    )
    assert r.status_code == 400
    body = r.json()
    assert "error" in body
    assert body["error"]["code"] == "food_not_recognized"
    assert "Could not recognize" in body["error"]["message"]


def test_invalid_input_validation(client, auth_headers):
    # Empty food name
    r = client.post("/food-log", json={"food_name": "", "meal_type": "lunch"}, headers=auth_headers)
    assert r.status_code == 422

    # Negative or zero servings
    r2 = client.post("/food-log", json={"food_name": "roti", "meal_type": "lunch", "servings": 0}, headers=auth_headers)
    assert r2.status_code == 422

    # Invalid meal type
    r3 = client.post("/food-log", json={"food_name": "roti", "meal_type": "midnight_snack"}, headers=auth_headers)
    assert r3.status_code == 422

    # Invalid date format
    r4 = client.post("/food-log", json={"food_name": "roti", "meal_type": "lunch", "date": "10-10-2026"}, headers=auth_headers)
    assert r4.status_code == 422


def test_update_and_delete_entry(client, auth_headers):
    # Create entry
    create_res = client.post(
        "/food-log",
        json={"food_name": "1 roti", "meal_type": "breakfast", "date": "2026-10-10"},
        headers=auth_headers,
    )
    assert create_res.status_code == 201
    entry_id = create_res.json()["id"]
    initial_cal = create_res.json()["calories"]

    # Patch: update to 3 rotis and change meal to dinner
    patch_res = client.patch(
        f"/food-log/{entry_id}",
        json={"food_name": "3 rotis", "meal_type": "dinner"},
        headers=auth_headers,
    )
    assert patch_res.status_code == 200
    patched = patch_res.json()
    assert patched["meal_type"] == "dinner"
    assert patched["servings"] == 3.0
    assert patched["calories"] > initial_cal

    # Delete entry
    del_res = client.delete(f"/food-log/{entry_id}", headers=auth_headers)
    assert del_res.status_code == 204

    # Verify gone from daily log
    get_res = client.get("/food-log?date=2026-10-10", headers=auth_headers)
    assert len(get_res.json()["entries"]) == 0

    # Delete again returns 404
    del_again = client.delete(f"/food-log/{entry_id}", headers=auth_headers)
    assert del_again.status_code == 404
    assert del_again.json()["error"]["code"] == "food_log_not_found"


def test_user_ownership_isolation(client, auth_headers):
    # User 1 creates an entry
    r1 = client.post(
        "/food-log",
        json={"food_name": "paneer", "quantity": 100, "unit": "g", "meal_type": "lunch", "date": "2026-10-10"},
        headers=auth_headers,
    )
    entry_id = r1.json()["id"]

    # Register user 2
    reg2 = client.post(
        "/auth/register",
        json={"email": "user2@example.com", "password": "Passw0rd123", "name": "User Two"},
    )
    assert reg2.status_code == 201
    headers2 = {"Authorization": f"Bearer {reg2.json()['access_token']}"}

    # User 2 cannot see User 1's entries in daily log
    get2 = client.get("/food-log?date=2026-10-10", headers=headers2)
    assert get2.status_code == 200
    assert len(get2.json()["entries"]) == 0

    # User 2 cannot edit User 1's entry
    patch2 = client.patch(f"/food-log/{entry_id}", json={"food_name": "apple"}, headers=headers2)
    assert patch2.status_code == 404
    assert patch2.json()["error"]["code"] == "food_log_not_found"

    # User 2 cannot delete User 1's entry
    del2 = client.delete(f"/food-log/{entry_id}", headers=headers2)
    assert del2.status_code == 404
    assert del2.json()["error"]["code"] == "food_log_not_found"


def test_update_goals_endpoint(client, auth_headers):
    new_goals = {
        "calories": 2200,
        "protein_g": 120,
        "carbs_g": 220,
        "fat_g": 70,
        "fibre_g": 30,
    }
    r = client.put("/food-log/goals", json=new_goals, headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["calories"] == 2200
    assert data["protein_g"] == 120
    assert data["is_custom"] is True
    assert data["source"] == "custom"

    # Verify daily log reflects updated goals
    daily = client.get("/food-log", headers=auth_headers).json()
    assert daily["goals"]["calories"] == 2200


def test_weekly_analytics(client, auth_headers):
    # Log food on 2 specific dates in the week
    client.post(
        "/food-log",
        json={"food_name": "2 rotis", "meal_type": "lunch", "date": "2026-10-08"},
        headers=auth_headers,
    )
    client.post(
        "/food-log",
        json={"food_name": "1 bowl dal", "meal_type": "dinner", "date": "2026-10-10"},
        headers=auth_headers,
    )

    r = client.get("/food-log/weekly?end_date=2026-10-10", headers=auth_headers)
    assert r.status_code == 200
    analytics = r.json()
    assert analytics["start_date"] == "2026-10-04"
    assert analytics["end_date"] == "2026-10-10"
    assert len(analytics["days"]) == 7

    # Check unlogged days are represented accurately (zero intake, logged=False)
    unlogged_day = next(d for d in analytics["days"] if d["date"] == "2026-10-05")
    assert unlogged_day["logged"] is False
    assert unlogged_day["calories"] == 0.0
    assert unlogged_day["protein_g"] == 0.0

    # Check logged days
    day_08 = next(d for d in analytics["days"] if d["date"] == "2026-10-08")
    assert day_08["logged"] is True
    assert day_08["calories"] > 0

    assert analytics["logged_days_count"] == 2
    assert analytics["totals"]["calories"] > 0
    assert analytics["averages"]["calories"] == round(analytics["totals"]["calories"] / 7.0, 1)
    assert "calories" in analytics["goal_comparison"]
    assert analytics["goal_comparison"]["calories"]["actual_avg"] == analytics["averages"]["calories"]


def test_zero_or_missing_goals_division_by_zero_safety(client, auth_headers):
    # Set goals with 0 calories or delete goals to test division by zero safety
    r = client.post(
        "/food-log",
        json={"food_name": "2 rotis", "meal_type": "lunch", "date": "2026-10-10"},
        headers=auth_headers,
    )
    assert r.status_code == 201

    # Temporarily set zero calories goal via direct endpoint
    from app.services.food_log_service import calc_progress_pct
    assert calc_progress_pct(500, 0) == 0.0
    assert calc_progress_pct(500, None) == 0.0

    daily = client.get("/food-log?date=2026-10-10", headers=auth_headers).json()
    assert daily["progress"]["calories_pct"] >= 0

