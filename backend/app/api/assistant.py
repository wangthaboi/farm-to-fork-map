"""The one address of Ask Kisan AI, the assistant. The team's notes for it are kept in api/admin.py."""

from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Cookie, Request, Response
from slowapi.util import get_remote_address

from app import assistant
from app.api.public import visitor_kind
from app.auth import Db, Visitor, limiter, token_digest
from app.config import COOKIE_SECURE, IS_DEMO
from app.models import AssistantUsage
from app.schemas import QuestionIn

router = APIRouter(prefix="/api")

ANON_COOKIE = "ask_kisan_demo_anon" if IS_DEMO else "f2f_anon_id"
ANON_COOKIE_MAX_AGE = 90 * 86400
# The cookie notice writes the visitor's choice here (frontend/src/cookies.js): "functional" or "statistics".
CHOICE_COOKIE = "f2f_cookies"
NO_COOKIE = "no-cookie"  # stands for every visitor who did not allow the statistics cookie


def _usage_mode(reply: dict) -> str:
    if reply.get("needs_location") or reply.get("why") == "location":
        return "location_prompt"
    why = reply.get("why")
    if why in ("local", "off"):
        return why
    provider = assistant.assistant_provider()
    return provider if provider in ("ask_kisan", "openai") else "off"


@router.post("/assistant")
@limiter.limit("10/minute;100/day")
def ask(
    request: Request,
    response: Response,
    asked: QuestionIn,
    db: Db,
    user: Visitor,
    anon_cookie: Annotated[str | None, Cookie(alias=ANON_COOKIE)] = None,
    choice: Annotated[str | None, Cookie(alias=CHOICE_COOKIE)] = None,
):
    page = assistant.page_facts(db, asked.page)
    meant = assistant.meaning(db, asked.question, page, asked.history)
    found = assistant.look(db, meant, page)
    draft_item = assistant.draft(asked.question, meant)
    reply = assistant.written_answer(
        db, asked, meant, found, page, visitor_kind(user),
        client_ip=get_remote_address(request), draft_item=draft_item,
    )

    clean_loc = assistant.clean_location(asked.location)
    declined = bool(asked.location_declined and not clean_loc)
    if user is not None:
        visitor_key = token_digest(f"user:{user.id}")
        user_id = user.id
        user_role = user.role
        if clean_loc and user.location != clean_loc:
            user.location = clean_loc
    elif choice != "statistics":
        visitor_key, user_id, user_role = NO_COOKIE, None, "visitor"
        if anon_cookie:
            response.delete_cookie(ANON_COOKIE)
    else:
        raw_anon = (anon_cookie or "").strip()
        if not raw_anon or len(raw_anon) > 128:
            raw_anon = str(uuid4())
            response.set_cookie(
                ANON_COOKIE,
                raw_anon,
                max_age=ANON_COOKIE_MAX_AGE,
                httponly=True,
                samesite="lax",
                secure=COOKIE_SECURE,
            )
        visitor_key = token_digest(raw_anon)
        user_id = None
        user_role = "visitor"

    db.add(AssistantUsage(
        visitor_key=visitor_key,
        user_id=user_id,
        user_role=user_role,
        session_id=(reply.get("session_id") or asked.session_id or None),
        location=clean_loc,
        location_declined=declined,
        language=asked.language,
        mode=_usage_mode(reply),
    ))
    db.commit()

    return {"meant": meant, "found": found, "draft": draft_item, **reply}


@router.delete("/assistant/visitor", status_code=204)
def forget_visitor(response: Response):
    """The visitor no longer allows statistics. Scripts cannot remove this cookie, so the page asks here."""
    response.delete_cookie(ANON_COOKIE)
