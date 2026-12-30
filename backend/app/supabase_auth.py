"""Backend-managed Supabase Auth adapter (publishable key + JWKS JWT verification).

Never uses legacy anon/service_role keys and never leaks URLs, keys, or raw upstream bodies.
"""

from __future__ import annotations

import logging
from urllib.parse import urlsplit

import httpx
import jwt
from jwt import PyJWKClient

from app import config

log = logging.getLogger(__name__)
ALLOWED_ALGS = ("ES256", "RS256")
_jwks_clients: dict[str, PyJWKClient] = {}


class AuthError(Exception):
    """Base error for Supabase Auth operations."""


class AuthInvalidError(AuthError):
    """Invalid credentials or invalid/expired token."""


class AuthConflictError(AuthError):
    """Email already registered."""


class AuthUnavailableError(AuthError):
    """Supabase Auth is unconfigured or temporarily unreachable."""


def _is_real_url(url: str) -> bool:
    if not url or "<" in url or ">" in url:
        return False
    try:
        parts = urlsplit(url)
    except ValueError:
        return False
    return parts.scheme in ("http", "https") and bool(parts.netloc) and parts.username is None and parts.password is None


def is_configured() -> bool:
    key = (config.SUPABASE_PUBLISHABLE_KEY or "").strip()
    return _is_real_url((config.SUPABASE_URL or "").strip()) and bool(key) and "<" not in key and ">" not in key


def _auth_base() -> str:
    if not is_configured():
        raise AuthUnavailableError("Authentication service is not configured")
    return f"{config.SUPABASE_URL.strip().rstrip('/')}/auth/v1"


def _headers(access_token: str | None = None) -> dict[str, str]:
    headers = {
        "apikey": config.SUPABASE_PUBLISHABLE_KEY.strip(),
        "Content-Type": "application/json",
    }
    if access_token:
        headers["Authorization"] = f"Bearer {access_token}"
    return headers


def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    client = _jwks_clients.get(jwks_url)
    if client is None:
        client = PyJWKClient(jwks_url, cache_keys=True, lifespan=300, timeout=config.SUPABASE_AUTH_TIMEOUT_SECONDS)
        _jwks_clients[jwks_url] = client
    return client


def _session_out(data: dict) -> dict:
    user = data.get("user") if isinstance(data.get("user"), dict) else {}
    return {
        "access_token": data.get("access_token"),
        "refresh_token": data.get("refresh_token"),
        "expires_in": data.get("expires_in"),
        "user": user,
    }


def _post(path: str, payload: dict, *, access_token: str | None = None, conflict_msg: str | None = None, params: dict | None = None) -> dict:
    base = _auth_base()
    try:
        resp = httpx.post(
            f"{base}{path}",
            params=params,
            json=payload,
            headers=_headers(access_token),
            timeout=config.SUPABASE_AUTH_TIMEOUT_SECONDS,
        )
    except httpx.HTTPError as err:
        log.warning("Supabase Auth request failed: %s", type(err).__name__)
        raise AuthUnavailableError("Authentication service is temporarily unavailable. Please try again.") from err

    if resp.status_code == 429:
        raise AuthUnavailableError("Too many authentication attempts. Please wait a little.")
    if resp.status_code >= 500:
        log.warning("Supabase Auth returned HTTP %s", resp.status_code)
        raise AuthUnavailableError("Authentication service is temporarily unavailable. Please try again.")
    if resp.status_code == 422 and conflict_msg:
        try:
            body = resp.json()
            code = str(body.get("error_code") or body.get("code") or "").lower()
            msg = str(body.get("msg") or body.get("message") or "").lower()
        except ValueError:
            code, msg = "", ""
        if "exists" in code or "already" in msg or "registered" in msg:
            raise AuthConflictError(conflict_msg)
    if resp.status_code in (400, 401, 403, 422):
        raise AuthInvalidError("Wrong email or password")
    if not 200 <= resp.status_code < 300:
        log.warning("Supabase Auth unexpected HTTP %s", resp.status_code)
        raise AuthUnavailableError("Authentication service is temporarily unavailable. Please try again.")
    if resp.status_code == 204 or not resp.content:
        return {}
    try:
        data = resp.json()
    except ValueError as err:
        raise AuthUnavailableError("Authentication service returned an unexpected response.") from err
    return data if isinstance(data, dict) else {}


def sign_up(email: str, password: str, metadata: dict | None = None, redirect_to: str | None = None) -> dict:
    params = {"redirect_to": redirect_to} if redirect_to else None
    data = _post(
        "/signup",
        {"email": email, "password": password, "data": metadata or {}},
        params=params,
        conflict_msg="An account with that email already exists",
    )
    # Some Supabase configs wrap user at top-level without a session when email confirmation is enabled.
    user = data.get("user") if isinstance(data.get("user"), dict) else (data if data.get("id") else {})
    return {
        "access_token": data.get("access_token"),
        "refresh_token": data.get("refresh_token"),
        "expires_in": data.get("expires_in"),
        "user": user,
    }


def sign_in(email: str, password: str) -> dict:
    data = _post("/token?grant_type=password", {"email": email, "password": password})
    out = _session_out(data)
    if not out["access_token"]:
        raise AuthInvalidError("Wrong email or password")
    return out


def refresh(refresh_token: str) -> dict:
    data = _post("/token?grant_type=refresh_token", {"refresh_token": refresh_token})
    out = _session_out(data)
    if not out["access_token"]:
        raise AuthInvalidError("Please sign in")
    return out


def sign_out(access_token: str) -> None:
    try:
        _post("/logout", {}, access_token=access_token)
    except AuthError:
        # Clearing local cookies always succeeds even if the remote session already expired.
        pass


def recover_password(email: str, redirect_to: str | None = None) -> None:
    payload: dict = {"email": email}
    if redirect_to:
        payload["redirect_to"] = redirect_to
    try:
        _post("/recover", payload)
    except AuthInvalidError:
        # Never reveal whether an email address exists on password reset requests.
        pass


def verify_jwt(token: str) -> dict:
    """Verify a Supabase JWT via public JWKS (ES256/RS256 only), issuer, audience, and expiration."""
    base = _auth_base()
    try:
        header = jwt.get_unverified_header(token)
        alg = header.get("alg")
        if alg not in ALLOWED_ALGS:
            raise AuthInvalidError("Invalid authentication token")
        signing_key = _get_jwks_client(f"{base}/.well-known/jwks.json").get_signing_key_from_jwt(token)
        claims = jwt.decode(
            token,
            signing_key.key,
            algorithms=list(ALLOWED_ALGS),
            audience="authenticated",
            issuer=base,
            options={"require": ["sub", "exp", "iss", "aud"]},
        )
    except AuthError:
        raise
    except jwt.PyJWTError as err:
        raise AuthInvalidError("Invalid or expired authentication token") from err
    return claims
