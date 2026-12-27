import hashlib
import hmac
import json
import secrets
from datetime import timedelta
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, Request, Response
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy import delete

from app.activity import describe
from app.config import COOKIE_SECURE, IS_DEMO
from app.db import Session, get_db
from app.models import AuditLog, LoginSession, User, now

# Browsers share cookies between ports, so the demonstration copy needs its own or it signs people out of the real site.
COOKIE = "ask_kisan_demo" if IS_DEMO else "f2f_session"
SESSION_DAYS = 14
limiter = Limiter(key_func=get_remote_address)
Db = Annotated[Session, Depends(get_db)]


def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _scrypt(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=5, dklen=32)


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}${_scrypt(password, salt).hex()}"


# Checked when the email is unknown, so timing does not reveal which emails have accounts.
_DUMMY_HASH = hash_password(secrets.token_hex(8))


def check_password(password: str, stored: str | None) -> bool:
    salt, digest = (stored or _DUMMY_HASH).split("$")
    return hmac.compare_digest(_scrypt(password, bytes.fromhex(salt)).hex(), digest) and stored is not None


def start_session(db: Session, user: User, response: Response) -> None:
    token = secrets.token_urlsafe(32)
    db.execute(delete(LoginSession).where(LoginSession.expires_at < now()))
    db.add(LoginSession(token_hash=token_digest(token), user_id=user.id, expires_at=now() + timedelta(days=SESSION_DAYS)))
    db.commit()
    response.set_cookie(
        COOKIE, token, max_age=SESSION_DAYS * 86400, httponly=True, samesite="lax", secure=COOKIE_SECURE
    )


def end_sessions(db: Session, user: User) -> None:
    db.execute(delete(LoginSession).where(LoginSession.user_id == user.id))


def optional_user(db: Db, token: Annotated[str | None, Cookie(alias=COOKIE)] = None) -> User | None:
    session = db.get(LoginSession, token_digest(token)) if token else None
    if session is None or session.expires_at < now() or not session.user.active:
        return None
    return session.user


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
