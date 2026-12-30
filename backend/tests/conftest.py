import os
import re
import shutil
import tempfile
from pathlib import Path
from uuid import uuid4

# Set before the app is imported: tests never touch the real database, storage or keys.
_folder = tempfile.mkdtemp(prefix="f2f-test-")
# With TEST_DATABASE_URL, the address of any Postgres server, the tests use two databases of their own there and remove them afterwards.
SERVER = os.getenv("TEST_DATABASE_URL")
NAME = f"f2f_test_{os.getpid()}"
os.environ |= {
    "DATABASE_URL": re.sub(r"/[^/?]*(\?|$)", rf"/{NAME}\1", SERVER, count=1) if SERVER else f"sqlite:///{_folder}/test.db".replace("\\", "/"), "CACHE_DIR": f"{_folder}/cache",
    "SITE_URL": "http://testserver", "ORS_API_KEY": "", "DATA_GOV_API_KEY": "", "SMTP_HOST": "", "OPENAI_API_KEY": "",
    "ASK_KISAN_API_URL": "", "ASK_KISAN_SERVICE_KEY": "",
    "SUPABASE_URL": "", "SUPABASE_PUBLISHABLE_KEY": "", "RECAPTCHA_SECRET_KEY": "",
    "S3_ENDPOINT_URL": "", "S3_REGION": "ap-southeast-1", "S3_BUCKET": "photos",
    "S3_ACCESS_KEY_ID": "", "S3_SECRET_ACCESS_KEY": "",
}

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, make_url

from app import seed, supabase_auth, supabase_storage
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
def fake_supabase_auth(monkeypatch):
    """In-memory stand-in for Supabase Auth so tests stay fast and completely offline."""
    users: dict[str, dict] = {
        ADMIN[0]: {"id": "auth-admin-1", "email": ADMIN[0], "password": ADMIN[1], "app_metadata": {"role": "admin"}, "user_metadata": {"name": "Administrator"}},
    }
    tokens: dict[str, dict] = {}
    refreshes: dict[str, str] = {}
    recoveries: list[str] = []

    def make_session(record: dict) -> dict:
        at = f"at-{uuid4().hex}"
        rt = f"rt-{uuid4().hex}"
        claims = {
            "sub": record["id"],
            "email": record["email"],
            "app_metadata": record.get("app_metadata", {}),
            "user_metadata": record.get("user_metadata", {}),
        }
        tokens[at] = claims
        refreshes[rt] = record["email"]
        return {"access_token": at, "refresh_token": rt, "expires_in": 3600, "user": {"id": record["id"], "email": record["email"]}}

    def sign_up(email: str, password: str, metadata: dict | None = None, redirect_to: str | None = None) -> dict:
        email = email.strip().lower()
        if email in users:
            raise supabase_auth.AuthConflictError("An account with that email already exists")
        record = {"id": f"auth-{uuid4().hex[:12]}", "email": email, "password": password, "app_metadata": {}, "user_metadata": metadata or {}}
        users[email] = record
        return make_session(record)

    def sign_in(email: str, password: str) -> dict:
        record = users.get(email.strip().lower())
        if not record or record["password"] != password:
            raise supabase_auth.AuthInvalidError("Wrong email or password")
        return make_session(record)

    def refresh(refresh_token: str) -> dict:
        email = refreshes.get(refresh_token)
        if not email or email not in users:
            raise supabase_auth.AuthInvalidError("Please sign in")
        return make_session(users[email])

    def sign_out(access_token: str) -> None:
        tokens.pop(access_token, None)

    def recover_password(email: str, redirect_to: str | None = None) -> None:
        recoveries.append(email.strip().lower())

    def verify_jwt(token: str) -> dict:
        if token not in tokens:
            raise supabase_auth.AuthInvalidError("Invalid or expired authentication token")
        return tokens[token]

    monkeypatch.setattr(supabase_auth, "sign_up", sign_up)
    monkeypatch.setattr(supabase_auth, "sign_in", sign_in)
    monkeypatch.setattr(supabase_auth, "refresh", refresh)
    monkeypatch.setattr(supabase_auth, "sign_out", sign_out)
    monkeypatch.setattr(supabase_auth, "recover_password", recover_password)
    monkeypatch.setattr(supabase_auth, "verify_jwt", verify_jwt)
    return {"users": users, "tokens": tokens, "refreshes": refreshes, "recoveries": recoveries, "make_session": make_session}


@pytest.fixture(autouse=True)
def fake_s3_storage(monkeypatch):
    """In-memory stand-in for Supabase Storage so tests stay fast and completely offline."""
    store: dict[str, tuple[bytes, str]] = {}

    def upload_photo(filename: str, data: bytes, content_type: str) -> None:
        supabase_storage.validate_filename(filename)
        store[filename] = (data, content_type)

    def delete_photo(filename: str) -> None:
        store.pop(filename, None)

    monkeypatch.setattr(supabase_storage, "upload_photo", upload_photo)
    monkeypatch.setattr(supabase_storage, "delete_photo", delete_photo)
    return store


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    limiter.enabled = False
    monkeypatch.setattr(hourly, "start", lambda stop: None)
    # Setting up 786 districts takes most of a second, so it is done once and copied for each test.
    test, ready, done = Path(_folder, "test.db"), Path(_folder, "ready.db"), Path(_folder, "done")
    engine.dispose()
    if not done.exists():
        seed.prepare_database()
        seed.create_admin(ADMIN[0], auth_user_id="auth-admin-1")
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
            "email": email or f"{role}@example.com", "password": "Long-Password1!", "name": f"{role} person",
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
