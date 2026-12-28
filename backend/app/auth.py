import hashlib
import json
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, Request, Response
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy import select

from app import supabase_auth
from app.activity import describe
from app.config import COOKIE_SECURE, IS_DEMO
from app.db import Session, get_db
from app.models import AuditLog, User

# Browsers share cookies between ports, so the demonstration copy needs its own or it signs people out of the real site.
ACCESS_COOKIE = "ask_kisan_demo_at" if IS_DEMO else "f2f_access_token"
REFRESH_COOKIE = "ask_kisan_demo_rt" if IS_DEMO else "f2f_refresh_token"
COOKIE = ACCESS_COOKIE
SESSION_DAYS = 14
limiter = Limiter(key_func=get_remote_address)
Db = Annotated[Session, Depends(get_db)]


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def set_auth_cookies(response: Response, session: dict) -> None:
    access_token = session.get("access_token")
    refresh_token = session.get("refresh_token")
    expires_in = int(session.get("expires_in") or 3600)
    if access_token:
        response.set_cookie(
            ACCESS_COOKIE,
            access_token,
            max_age=max(60, expires_in),
            httponly=True,
            samesite="lax",
            secure=COOKIE_SECURE,
        )
    if refresh_token:
        response.set_cookie(
            REFRESH_COOKIE,
            refresh_token,
            max_age=SESSION_DAYS * 86400,
            httponly=True,
            samesite="lax",
            secure=COOKIE_SECURE,
        )


def clear_auth_cookies(response: Response) -> None:
    response.delete_cookie(ACCESS_COOKIE)
    response.delete_cookie(REFRESH_COOKIE)


def sync_user_from_claims(db: Session, claims: dict) -> User | None:
    """Resolve and safely sync a `public.users` row from verified Supabase JWT claims.

    Only `app_metadata.role` is trusted for elevation to `admin` — never `user_metadata`.
    """
    auth_id = str(claims.get("sub") or "").strip()
    email = str(claims.get("email") or "").strip().lower()
    if not auth_id:
        return None
    app_meta = claims.get("app_metadata") if isinstance(claims.get("app_metadata"), dict) else {}
    user_meta = claims.get("user_metadata") if isinstance(claims.get("user_metadata"), dict) else {}
    is_jwt_admin = app_meta.get("role") == "admin"

    user = db.scalar(select(User).where(User.auth_user_id == auth_id))
    dirty = False
    if user is None and email:
        existing = db.scalar(select(User).where(User.email == email))
        if existing is not None and existing.auth_user_id is None:
            existing.auth_user_id = auth_id
            user = existing
            dirty = True
    if user is None:
        if not is_jwt_admin or not email:
            return None
        name = str(user_meta.get("name") or "Administrator").strip()[:120] or "Administrator"
        user = User(auth_user_id=auth_id, email=email, name=name, role="admin", active=True)
        db.add(user)
        dirty = True
    elif is_jwt_admin and user.role != "admin":
        user.role = "admin"
        dirty = True
    if dirty:
        db.commit()
    return user if user.active else None


def optional_user(
    response: Response,
    db: Db,
    access_token: Annotated[str | None, Cookie(alias=ACCESS_COOKIE)] = None,
    refresh_token: Annotated[str | None, Cookie(alias=REFRESH_COOKIE)] = None,
) -> User | None:
    if not access_token and not refresh_token:
        return None
    claims = None
    if access_token:
        try:
            claims = supabase_auth.verify_jwt(access_token)
        except supabase_auth.AuthInvalidError:
            claims = None
        except supabase_auth.AuthUnavailableError:
            return None
    if claims is None and refresh_token:
        try:
            refreshed = supabase_auth.refresh(refresh_token)
            claims = supabase_auth.verify_jwt(refreshed["access_token"])
            set_auth_cookies(response, refreshed)
        except (supabase_auth.AuthInvalidError, supabase_auth.AuthUnavailableError):
            clear_auth_cookies(response)
            return None
    if not claims:
        return None
    user = sync_user_from_claims(db, claims)
    if user is None:
        clear_auth_cookies(response)
    return user


Visitor = Annotated[User | None, Depends(optional_user)]


async def sent_form(request: Request) -> dict:
    """What a form sent. Files are left out, and a broken request is refused by the route itself."""
    if not request.headers.get("content-type", "").startswith("application/json"):
        return {}
    try:
        data = json.loads(await request.body())
    except ValueError:
        return {}
    return data if isinstance(data, dict) else {}


def signed_in(request: Request, user: Visitor, db: Db, sent: Annotated[dict, Depends(sent_form)]) -> User:
    if user is None:
        raise HTTPException(401, "Please sign in")
    # Each change by an administrator is logged. It is saved only if the change itself is saved.
    path = request.url.path.removeprefix("/api/")
    if user.role == "admin" and request.method != "GET" and not path.startswith("my/"):
        db.add(AuditLog(user_id=user.id, action=describe(db, request.method, path.removeprefix("admin/"), sent)[:160]))
    return user


SignedIn = Annotated[User, Depends(signed_in)]


def admin_only(user: SignedIn) -> User:
    if user.role != "admin":
        raise HTTPException(403, "Only administrators can do this")
    return user
