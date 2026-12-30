"""Tests for Supabase Auth JWT verification, admin lockout, and FGAC role permissions."""

from datetime import datetime, timedelta, timezone

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec

from app import config, supabase_auth
from app.auth import ACCESS_COOKIE, REFRESH_COOKIE
from app.db import SessionLocal
from app.models import Role, User


def test_admin_cannot_self_register(visitor):
    resp = visitor.post("/api/register", json={
        "email": "evil@example.com",
        "password": "Long-Password1!",
        "name": "Evil Admin",
        "role": "admin",
        "phone": "9800000000",
    })
    assert resp.status_code == 403
    with SessionLocal() as db:
        assert db.query(User).filter_by(email="evil@example.com").first() is None


def test_user_metadata_role_spoof_is_ignored(client, fake_supabase_auth):
    # Regular consumer whose editable user_metadata claims admin.
    fake_supabase_auth["users"]["spoof@example.com"] = {
        "id": "auth-spoof",
        "email": "spoof@example.com",
        "password": "long-password",
        "app_metadata": {},
        "user_metadata": {"name": "Spoofer", "role": "admin"},
    }
    browser = client()
    resp = browser.post("/api/register", json={
        "email": "newspoof@example.com",
        "password": "Long-Password1!",
        "name": "New Spoof",
        "role": "consumer",
        "phone": "9800000000",
    })
    assert resp.status_code == 201 and resp.json()["role"] == "consumer"
    assert browser.get("/api/admin/roles").status_code == 403

    # Manually forge user_metadata.role = admin on their active token claims.
    at = browser.cookies.get(ACCESS_COOKIE)
    fake_supabase_auth["tokens"][at]["user_metadata"]["role"] = "admin"
    assert browser.get("/api/me").json()["role"] == "consumer"
    assert browser.get("/api/admin/roles").status_code == 403


def test_app_metadata_admin_auto_provisions_on_login(client, fake_supabase_auth):
    fake_supabase_auth["users"]["newadmin@example.com"] = {
        "id": "auth-new-admin",
        "email": "newadmin@example.com",
        "password": "long-password",
        "app_metadata": {"role": "admin"},
        "user_metadata": {"name": "Ops Lead"},
    }
    browser = client()
    resp = browser.post("/api/login", json={"email": "newadmin@example.com", "password": "long-password"})
    assert resp.status_code == 200
    assert resp.json()["role"] == "admin"
    assert resp.json()["name"] == "Ops Lead"
    assert browser.get("/api/admin/roles").status_code == 200


def test_expired_access_token_refreshes_and_disabled_user_is_blocked(client, admin, join):
    producer = join("producer", email="p@example.com")
    # Clear access token cookie so middleware must use refresh token.
    producer.cookies.delete(ACCESS_COOKIE)
    assert producer.cookies.get(REFRESH_COOKIE)
    me = producer.get("/api/me")
    assert me.status_code == 200 and me.json()["email"] == "p@example.com"
    assert producer.cookies.get(ACCESS_COOKIE)

    # Disable user from admin panel -> immediately denied even with valid session cookie.
    assert admin.put(f"/api/admin/users/{producer.user_id}", json={"active": False}).status_code == 200
    assert producer.get("/api/me").json() is None
    assert producer.get("/api/my/profiles").status_code == 401


def test_fgac_toggle_blocks_and_allows_immediately(admin, join, body):
    producer = join("producer")
    # Allowed by default: producer can submit a profile.
    first = producer.post("/api/my/profiles", json=body())
    assert first.status_code == 201

    # Admin revokes producer's profiles.create permission.
    roles = {r["slug"]: r["permissions"] for r in admin.get("/api/admin/roles").json()}
    updated = [
        ({**p, "can_create": False} if p["resource"] == "profiles" else p)
        for p in roles["producer"]
    ]
    res = admin.put("/api/admin/roles/producer/permissions", json={"permissions": updated})
    assert res.status_code == 200

    # Producer is now blocked with 403, and /api/me reflects updated permissions.
    assert producer.post("/api/my/profiles", json=body(name="Blocked FPO")).status_code == 403
    assert producer.get("/api/me").json()["permissions"]["profiles"]["create"] is False

    # Admin always bypasses FGAC.
    assert admin.post("/api/admin/profiles", json=body(name="Admin FPO")).status_code == 201


def test_admin_permissions_cannot_be_restricted(admin):
    resp = admin.put("/api/admin/roles/admin/permissions", json={
        "permissions": [{"resource": "profiles", "can_view": False, "can_create": False, "can_edit": False, "can_delete": False, "scope": "none"}],
    })
    assert resp.status_code == 400


def test_forgot_password_and_admin_reset_trigger_recovery(visitor, admin, join, fake_supabase_auth):
    producer = join("producer", email="forgot@example.com")
    assert visitor.post("/api/forgot-password", json={"email": "forgot@example.com"}).status_code == 204
    assert admin.post(f"/api/admin/users/{producer.user_id}/password").json() == {"sent": True}
    assert fake_supabase_auth["recoveries"] == ["forgot@example.com", "forgot@example.com"]


def test_auth_outage_returns_503_without_leaking_url(client, monkeypatch):
    def boom(*_args, **_kwargs):
        raise supabase_auth.AuthUnavailableError("Authentication service is temporarily unavailable. Please try again.")

    monkeypatch.setattr(supabase_auth, "sign_in", boom)
    browser = client()
    resp = browser.post("/api/login", json={"email": "a@example.com", "password": "long-password"})
    assert resp.status_code == 503
    assert "supabase.co" not in resp.text


def test_verify_jwt_checks_es256_signature_issuer_and_audience(monkeypatch):
    """Test real cryptographic JWKS verification (not mocked)."""
    import importlib.util
    from pathlib import Path

    spec = importlib.util.spec_from_file_location(
        "supabase_auth_real",
        Path(__file__).resolve().parent.parent / "app" / "supabase_auth.py",
    )
    real_mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(real_mod)

    private_key = ec.generate_private_key(ec.SECP256R1())
    public_key = private_key.public_key()
    base = "https://proj.supabase.co/auth/v1"
    monkeypatch.setattr(config, "SUPABASE_URL", "https://proj.supabase.co")
    monkeypatch.setattr(config, "SUPABASE_PUBLISHABLE_KEY", "sb_publishable_testkey")

    class FakeJWK:
        key = public_key

    class FakeClient:
        def get_signing_key_from_jwt(self, _token):
            return FakeJWK()

    monkeypatch.setattr(real_mod, "_get_jwks_client", lambda _url: FakeClient())
    now = datetime.now(timezone.utc)
    good = jwt.encode(
        {"sub": "u-1", "email": "u@example.com", "aud": "authenticated", "iss": base, "exp": now + timedelta(minutes=5)},
        private_key,
        algorithm="ES256",
    )
    bad_aud = jwt.encode(
        {"sub": "u-1", "email": "u@example.com", "aud": "wrong", "iss": base, "exp": now + timedelta(minutes=5)},
        private_key,
        algorithm="ES256",
    )
    expired = jwt.encode(
        {"sub": "u-1", "email": "u@example.com", "aud": "authenticated", "iss": base, "exp": now - timedelta(minutes=5)},
        private_key,
        algorithm="ES256",
    )
    assert real_mod.verify_jwt(good)["sub"] == "u-1"
    with pytest.raises(real_mod.AuthInvalidError):
        real_mod.verify_jwt(bad_aud)
    with pytest.raises(real_mod.AuthInvalidError):
        real_mod.verify_jwt(expired)
    with pytest.raises(real_mod.AuthInvalidError):
        real_mod.verify_jwt("eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.")


def test_admin_roles_seed_flags():
    with SessionLocal() as db:
        assert db.get(Role, "admin").allow_self_register is False
        for slug in ("producer", "business", "consumer"):
            assert db.get(Role, slug).allow_self_register is True


def test_signup_name_parts_phone_password_rules_and_recaptcha(visitor, monkeypatch):
    import httpx

    base = {
        "email": "farmer1@example.com",
        "role": "producer",
        "first_name": "Asha",
        "middle_name": "Devi",
        "last_name": "Rai",
        "phone": "9800000001",
        "password": "Strong@Password1",
        "confirm_password": "Strong@Password1",
    }

    # Password strength checks (length, upper, lower, digit, special)
    for bad_pw in ("Short1!", "lowercase1!", "UPPERCASE1!", "NoDigits@Here", "NoSpecial123"):
        resp = visitor.post("/api/register", json={**base, "password": bad_pw, "confirm_password": bad_pw})
        assert resp.status_code == 422, bad_pw

    # Mismatched confirm_password rejected
    assert visitor.post("/api/register", json={**base, "confirm_password": "Different@Password1"}).status_code == 422

    # Missing phone rejected
    assert visitor.post("/api/register", json={**base, "phone": None}).status_code == 422
    assert visitor.post("/api/register", json={**base, "phone": "   "}).status_code == 422

    # Missing last_name rejected when using first_name
    assert visitor.post("/api/register", json={**base, "last_name": None}).status_code == 422

    # reCAPTCHA enforcement when configured
    monkeypatch.setattr(config, "RECAPTCHA_SECRET_KEY", "real-secret-value")
    assert visitor.post("/api/register", json=base).status_code == 400

    monkeypatch.setattr(httpx, "post", lambda *a, **kw: httpx.Response(200, json={"success": False}))
    assert visitor.post("/api/register", json={**base, "recaptcha_token": "bad-tok"}).status_code == 400

    monkeypatch.setattr(httpx, "post", lambda *a, **kw: httpx.Response(200, json={"success": True}))
    ok = visitor.post("/api/register", json={**base, "recaptcha_token": "good-tok"})
    assert ok.status_code == 201
    assert ok.json()["name"] == "Asha Devi Rai"
    assert ok.json()["phone"] == "9800000001"
