"""The one address of Ask Kisan AI, the assistant. The team's notes for it are kept in api/admin.py."""

from fastapi import APIRouter, Request
from slowapi.util import get_remote_address

from app import assistant
from app.api.public import visitor_kind
from app.auth import Db, Visitor, limiter
from app.schemas import QuestionIn

router = APIRouter(prefix="/api")


@router.post("/assistant")
@limiter.limit("10/minute;100/day")
def ask(request: Request, asked: QuestionIn, db: Db, user: Visitor):
    page = assistant.page_facts(db, asked.page)
    meant = assistant.meaning(db, asked.question, page, asked.history)
    found = assistant.look(db, meant, page)
    draft_item = assistant.draft(asked.question, meant)
    return {
        "meant": meant, "found": found, "draft": draft_item,
        **assistant.written_answer(
            db, asked, meant, found, page, visitor_kind(user),
            client_ip=get_remote_address(request), draft_item=draft_item,
        ),
    }
