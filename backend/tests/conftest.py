import os
import shutil
import tempfile
from pathlib import Path

# Set before the app is imported: tests never touch the real database, uploads or keys.
_folder = tempfile.mkdtemp(prefix="f2f-test-")
os.environ |= {
    "DATABASE_URL": f"sqlite:///{_folder}/test.db".replace("\\", "/"), "UPLOAD_DIR": f"{_folder}/uploads", "CACHE_DIR": f"{_folder}/cache",
    "SITE_URL": "http://testserver", "ORS_API_KEY": "", "DATA_GOV_API_KEY": "", "SMTP_HOST": "", "OPENAI_API_KEY": "",
    "ASK_KISAN_API_URL": "", "ASK_KISAN_SERVICE_KEY": "",
}

import pytest
from fastapi.testclient import TestClient

from app import seed
from app.auth import limiter
from app.db import engine
from app.jobs import hourly
from app.main import app

ADMIN = ("admin@example.com", "admin-password")
DARJEELING, KALIMPONG, GANGTOK = 309, 702, 225


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    limiter.enabled = False
    monkeypatch.setattr(hourly, "start", lambda stop: None)
    # Setting up 786 districts takes most of a second, so it is done once and copied for each test.
    ready = Path(_folder, "ready.db")
    engine.dispose()
    if not ready.exists():
        seed.prepare_database()
        seed.create_admin(*ADMIN)
        engine.dispose()
        shutil.copy(engine.url.database, ready)
    shutil.copy(ready, engine.url.database)


@pytest.fixture
def client():
    """Makes separate browsers, for tests with several people."""
    return lambda: TestClient(app)


@pytest.fixture
def visitor():
    return TestClient(app)


@pytest.fixture
def admin():
    client = TestClient(app)
    assert client.post("/api/login", json={"email": ADMIN[0], "password": ADMIN[1]}).status_code == 200
    return client


@pytest.fixture
def join():
    def make(role, email=None):
        client = TestClient(app)
        reply = client.post("/api/register", json={
            "email": email or f"{role}@example.com", "password": "long-password", "name": f"{role} person",
            "role": role, "phone": "9800000000"})
        assert reply.status_code == 201, reply.text
        client.user_id = reply.json()["id"]
        return client

    return make


@pytest.fixture
def body():
    def make(**changes):
        return {"type": "fpo", "name": "Test FPO", "district_id": DARJEELING, "lat": 26.88, "lng": 88.28} | changes

    return make
