"""Tests for Phase 5: Meal Planning & Smart Grocery List."""
import pytest


def test_meal_plan_requires_auth(client):
    assert client.get("/meal-plans/active").status_code == 401
    assert client.post("/meal-plans", json={"duration_days": 7}).status_code == 401
    assert client.get("/groceries").status_code == 401


def test_get_or_create_active_meal_plan(client, auth_headers):
    r = client.get("/meal-plans/active", headers=auth_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["duration_days"] == 7
    assert len(data["days"]) == 7
    day1 = data["days"][0]
    assert len(day1["meals"]) == 4
    assert day1["total_calories"] > 0
    assert day1["total_protein_g"] > 0


def test_create_custom_meal_plan(client, auth_headers):
    payload = {
        "duration_days": 3,
        "target_calories": 2200.0,
        "target_protein_g": 90.0,
    }
    r = client.post("/meal-plans", json=payload, headers=auth_headers)
    assert r.status_code == 201
    data = r.json()
    assert data["duration_days"] == 3
    assert len(data["days"]) == 3
    assert data["daily_calorie_target"] == 2200.0


def test_swap_meal_in_plan(client, auth_headers):
    plan = client.get("/meal-plans/active", headers=auth_headers).json()
    day1 = plan["days"][0]
    meal1 = day1["meals"][0]
    orig_name = meal1["dish_name"]

    r = client.post(
        "/meal-plans/swap-meal",
        json={"day_number": 1, "meal_id": meal1["id"]},
        headers=auth_headers,
    )
    assert r.status_code == 200
    updated_plan = r.json()
    updated_meal1 = updated_plan["days"][0]["meals"][0]
    assert updated_meal1["dish_name"] != orig_name


def test_log_planned_meal_creates_food_log(client, auth_headers):
    plan = client.get("/meal-plans/active", headers=auth_headers).json()
    day1 = plan["days"][0]
    meal = day1["meals"][0]

    r = client.post(
        "/meal-plans/log-meal",
        json={"day_number": 1, "meal_id": meal["id"], "date": "2026-10-10"},
        headers=auth_headers,
    )
    assert r.status_code == 200
    entry = r.json()
    assert entry["food_name"] == meal["dish_name"]
    assert entry["meal_type"] == meal["meal_type"]

    # Verify diary has it
    diary = client.get("/food-log?date=2026-10-10", headers=auth_headers).json()
    assert len(diary["by_meal"][meal["meal_type"]]) > 0


def test_grocery_list_workflow(client, auth_headers):
    # Ensure plan exists
    client.get("/meal-plans/active", headers=auth_headers)

    # Get grocery list
    g = client.get("/groceries", headers=auth_headers)
    assert g.status_code == 200
    gdata = g.json()
    assert gdata["total_items"] > 0
    item = gdata["items"][0]

    # Check item off
    patch_res = client.patch(
        f"/groceries/items/{item['id']}",
        json={"checked": True},
        headers=auth_headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["completed_items"] >= 1

    # Add custom grocery item
    add_res = client.post(
        "/groceries/items",
        json={"name": "Olive Oil", "quantity": 1.0, "unit": "bottle", "category": "Pantry & Grains"},
        headers=auth_headers,
    )
    assert add_res.status_code == 200
    names = [x["name"] for x in add_res.json()["items"]]
    assert "Olive Oil" in names

    # Clear completed
    clear_res = client.post("/groceries/clear-completed", headers=auth_headers)
    assert clear_res.status_code == 200
    assert clear_res.json()["completed_items"] == 0
