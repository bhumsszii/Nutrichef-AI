import app.services.auth_service as auth_service


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["database"] == "ok"


def test_register_returns_tokens_and_free_plan(registered):
    assert registered["access_token"] and registered["refresh_token"]
    user = registered["user"]
    assert user["email"] == "asha@example.com"  # normalised
    assert user["plan"] == "free"
    assert user["goals"]["source"] == "default"
    assert user["preferences"]["onboarding_completed"] is False
    assert "password" not in str(user).lower()


def test_duplicate_email_rejected(client, registered):
    r = client.post("/auth/register", json={"email": "asha@example.com", "password": "Another123"})
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "email_taken"


def test_weak_password_rejected(client):
    for pw in ["short1", "onlyletters", "12345678"]:
        r = client.post("/auth/register", json={"email": "x@example.com", "password": pw})
        assert r.status_code == 422, pw
        assert r.json()["error"]["code"] == "validation_error"


def test_login_success_and_failure(client, registered):
    ok = client.post("/auth/login", json={"email": "ASHA@example.com", "password": "Passw0rd123"})
    assert ok.status_code == 200
    bad = client.post("/auth/login", json={"email": "asha@example.com", "password": "wrongpass1"})
    assert bad.status_code == 401
    unknown = client.post("/auth/login", json={"email": "nobody@example.com", "password": "Passw0rd123"})
    assert unknown.status_code == 401
    assert bad.json()["error"]["message"] == unknown.json()["error"]["message"]  # no account enumeration


def test_protected_route_requires_token(client):
    assert client.get("/users/me").status_code == 401
    assert client.get("/users/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_refresh_token_cannot_be_used_as_access_token(client, registered):
    r = client.get("/users/me", headers={"Authorization": f"Bearer {registered['refresh_token']}"})
    assert r.status_code == 401


def test_refresh_flow(client, registered):
    r = client.post("/auth/refresh", json={"refresh_token": registered["refresh_token"]})
    assert r.status_code == 200
    me = client.get("/users/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"})
    assert me.status_code == 200


def test_logout_revokes_existing_tokens(client, registered, auth_headers):
    assert client.post("/auth/logout", headers=auth_headers).status_code == 204
    assert client.get("/users/me", headers=auth_headers).status_code == 401
    assert client.post("/auth/refresh", json={"refresh_token": registered["refresh_token"]}).status_code == 401


def test_password_reset_flow(client, registered, monkeypatch):
    sent = {}
    monkeypatch.setattr(auth_service, "send_password_reset_email", lambda email, token: sent.update(email=email, token=token))

    # unknown email gives the same generic response and sends nothing
    r = client.post("/auth/forgot-password", json={"email": "ghost@example.com"})
    assert r.status_code == 202 and not sent

    assert client.post("/auth/forgot-password", json={"email": "asha@example.com"}).status_code == 202
    assert sent["email"] == "asha@example.com"

    bad = client.post("/auth/reset-password", json={"token": "nope", "new_password": "NewPass123"})
    assert bad.status_code == 400

    ok = client.post("/auth/reset-password", json={"token": sent["token"], "new_password": "NewPass123"})
    assert ok.status_code == 200
    # token is single-use
    again = client.post("/auth/reset-password", json={"token": sent["token"], "new_password": "Third1234"})
    assert again.status_code == 400
    # old sessions are dead; old password no longer works; new one does
    assert client.post("/auth/refresh", json={"refresh_token": registered["refresh_token"]}).status_code == 401
    assert client.post("/auth/login", json={"email": "asha@example.com", "password": "Passw0rd123"}).status_code == 401
    assert client.post("/auth/login", json={"email": "asha@example.com", "password": "NewPass123"}).status_code == 200
