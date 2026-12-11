import os

# Must be set before the app is imported.
os.environ.update(
    DATABASE_URL="sqlite://",
    RATE_LIMIT_ENABLED="false",
    BCRYPT_ROUNDS="4",
    AI_PROVIDER="mock",
    GEMINI_API_KEY="",
    JWT_SECRET="test-secret-test-secret-test-secret-123456",
)

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

import app.models  # noqa: E402,F401
from app.database.base import Base  # noqa: E402
from app.database.session import get_db  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest.fixture()
def client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    TestSession = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_db():
        db = TestSession()
        try:
            yield db
        finally:
            db.close()

    application = create_app()
    application.dependency_overrides[get_db] = override_db
    with TestClient(application) as c:
        yield c


@pytest.fixture()
def registered(client):
    """A registered user: returns the register response JSON."""
    r = client.post("/auth/register", json={"email": "Asha@Example.com", "password": "Passw0rd123", "name": "Asha"})
    assert r.status_code == 201, r.text
    return r.json()


@pytest.fixture()
def auth_headers(registered):
    return {"Authorization": f"Bearer {registered['access_token']}"}
