def test_get_me(client, auth_headers):
    r = client.get("/users/me", headers=auth_headers)
    assert r.status_code == 200
    assert r.json()["name"] == "Asha"


def test_update_name(client, auth_headers):
    r = client.patch("/users/me", json={"name": "  Asha K  "}, headers=auth_headers)
    assert r.json()["name"] == "Asha K"


def test_preferences_partial_update_and_goal_recalculation(client, auth_headers):
    r = client.patch("/users/me/preferences", headers=auth_headers, json={
        "age": 30, "sex": "male", "height_cm": 175, "weight_kg": 70,
        "activity_level": "moderate", "goal": "weight_loss",
        "diet_type": "vegetarian", "allergies": ["Peanuts", "peanuts ", "Dairy"],
        "onboarding_completed": True,
    })
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["preferences"]["allergies"] == ["peanuts", "dairy"]  # cleaned + deduped
    assert body["preferences"]["onboarding_completed"] is True
    assert body["goals"]["source"] == "calculated"
    assert body["goals"]["calories"] < 2560

    # a later partial update keeps earlier values
    r2 = client.patch("/users/me/preferences", headers=auth_headers, json={"meals_per_day": 4})
    assert r2.json()["preferences"]["age"] == 30
    assert r2.json()["preferences"]["meals_per_day"] == 4


def test_invalid_preference_values_rejected(client, auth_headers):
    assert client.patch("/users/me/preferences", headers=auth_headers, json={"age": 5}).status_code == 422
    assert client.patch("/users/me/preferences", headers=auth_headers, json={"goal": "bulk_up_fast"}).status_code == 422


def test_custom_goals_are_not_overwritten_by_preference_changes(client, auth_headers):
    custom = {"calories": 1800, "protein_g": 120, "carbs_g": 180, "fat_g": 50, "fibre_g": 30}
    r = client.put("/users/me/goals", json=custom, headers=auth_headers)
    assert r.status_code == 200 and r.json()["is_custom"] is True

    client.patch("/users/me/preferences", headers=auth_headers,
                 json={"age": 30, "sex": "male", "height_cm": 175, "weight_kg": 70})
    assert client.get("/users/me/goals", headers=auth_headers).json()["calories"] == 1800

    reset = client.post("/users/me/goals/recalculate", headers=auth_headers)
    assert reset.json()["is_custom"] is False and reset.json()["calories"] != 1800


def test_delete_account(client, auth_headers):
    assert client.delete("/users/me", headers=auth_headers).status_code == 204
    assert client.post("/auth/login", json={"email": "asha@example.com", "password": "Passw0rd123"}).status_code == 401
