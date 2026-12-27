import os
import re
import shutil
import tempfile
from pathlib import Path

# Set before the app is imported: tests never touch the real database, uploads or keys.
_folder = tempfile.mkdtemp(prefix="f2f-test-")
# With TEST_DATABASE_URL, the address of any Postgres server, the tests use two databases of their own there and remove them afterwards.
SERVER = os.getenv("TEST_DATABASE_URL")
NAME = f"f2f_test_{os.getpid()}"
os.environ |= {
    "DATABASE_URL": re.sub(r"/[^/?]*(\?|$)", rf"/{NAME}\1", SERVER, count=1) if SERVER else f"sqlite:///{_folder}/test.db".replace("\\", "/"), "UPLOAD_DIR": f"{_folder}/uploads", "CACHE_DIR": f"{_folder}/cache",
    "SITE_URL": "http://testserver", "ORS_API_KEY": "", "DATA_GOV_API_KEY": "", "SMTP_HOST": "", "OPENAI_API_KEY": "",
    "ASK_KISAN_API_URL": "", "ASK_KISAN_SERVICE_KEY": "",
}

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, make_url

from app import seed
from app.auth import limiter
from app.db import engine
from app.jobs import hourly
from app.main import app

ADMIN = ("admin@example.com", "admin-password")
DARJEELING, KALIMPONG, GANGTOK = 309, 702, 225


def on_server(*commands: str) -> None:
    server = create_engine(make_url(SERVER).set(drivername="postgresql+psycopg"), isolation_level="AUTOCOMMIT")
    with server.connect() as connection:
        for sql in commands:
            connection.exec_driver_sql(sql)
    server.dispose()


@pytest.fixture(autouse=True, scope="session")
def own_databases():
    if SERVER:
        on_server(f"CREATE DATABASE {NAME}")
    yield
    if SERVER:
        engine.dispose()
        on_server(*(f"DROP DATABASE IF EXISTS {name} WITH (FORCE)" for name in (NAME, f"{NAME}_ready")))


def copy_database(source: Path, target: Path) -> None:
    if SERVER:
        source, target = (NAME if path.stem == "test" else f"{NAME}_ready" for path in (source, target))
        on_server(f"DROP DATABASE IF EXISTS {target} WITH (FORCE)", f"CREATE DATABASE {target} TEMPLATE {source}")
    else:
        shutil.copy(source, target)


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    limiter.enabled = False
    monkeypatch.setattr(hourly, "start", lambda stop: None)
    # Setting up 786 districts takes most of a second, so it is done once and copied for each test.
    test, ready, done = Path(_folder, "test.db"), Path(_folder, "ready.db"), Path(_folder, "done")
    engine.dispose()
    if not done.exists():
        seed.prepare_database()
        seed.create_admin(*ADMIN)
        engine.dispose()
        copy_database(test, ready)
        done.touch()
    copy_database(ready, test)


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
