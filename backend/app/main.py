import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import select
from sqlalchemy.exc import DataError

from app.api import (
    account, admin, analysis, assistant, clusters, groups, hills, insights, intelligence, market, moderation, public, reports, transport, trips,
)
from app.auth import Db, limiter
from app.config import FRONTEND_DIR, SITE_URL, UPLOAD_DIR
from app.db import SessionLocal
from app.jobs import hourly
from app.models import Profile
from app.seed import prepare_database
from app.services import setting

# httpx logs full request addresses, and the mandi feed's address contains its key.
logging.getLogger("httpx").setLevel(logging.WARNING)
DIST = FRONTEND_DIR / "dist"
# Pages for search engines. /terms, /privacy and /data-retention join them once their texts are written.
PAGES = ("", "explore", "market", "requirements", "producers", "buyers", "drivers", "intelligence", "prices", "assistant", "about")


@asynccontextmanager
async def lifespan(_: FastAPI):
    prepare_database()
    stop = threading.Event()
    hourly.start(stop)
    yield
    stop.set()


app = FastAPI(title="AskKisan API", version="1.0.0", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(GZipMiddleware, minimum_size=1024)


@app.exception_handler(DataError)
def impossible_value(_: Request, error: DataError):
    """Postgres refuses what SQLite lets through, such as a number too large for its column."""
    return JSONResponse({"detail": "That value is not valid"}, 422)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    # Other sites get this site's name only, never a trip link. Map tile servers refuse requests without it.
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


for module in (public, account, market, groups, trips, insights, intelligence, assistant, hills, clusters, transport, analysis, reports, admin, moderation):
    app.include_router(module.router)
for module in (clusters, transport):
    app.include_router(module.team)

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=UPLOAD_DIR), name="media")


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.get("/sitemap.xml", include_in_schema=False)
def sitemap(db: Db):
    """The addresses a search engine may list: only what a visitor can open without signing in."""
    # shortcut: one file holds at most 50,000 addresses; split it when the site nears that.
    paths = [
        *PAGES,
        *(f"intelligence/{crop['id']}" for crop in intelligence.crops(db)),
        *(f"profiles/{id}" for id in db.scalars(select(Profile.id).where(Profile.status == "published"))),
        *(f"market/{listing.id}" for listing in db.scalars(market.live_listings())),
    ]
    urls = "".join(f"<url><loc>{SITE_URL}/{path}</loc></url>\n" for path in paths)
    return Response(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n', media_type="application/xml")


@app.get("/{path:path}", include_in_schema=False)
def website(path: str):
    """The built website. Unknown addresses get index.html so page links work when opened directly."""
    if path.startswith("api/"):
        raise HTTPException(404, "Not found")
    file = (DIST / path).resolve()
    if path and file.is_relative_to(DIST.resolve()) and file.is_file():
        return FileResponse(file)
    if not (DIST / "index.html").is_file():
        raise HTTPException(404, "The website is not built yet. Run: npm run build")
    with SessionLocal() as db:
        look = setting(db, "look") or "green"
    # The chosen design is written into the page, so the other one never shows first. No row means Green.
    page = (DIST / "index.html").read_text("utf-8").replace("<html", f'<html data-look="{look}"', 1)
    # no-store: a browser asks again each time, also for the Back button, so everyone gets a change of design the next time they open or refresh the site.
    return HTMLResponse(page, headers={"Cache-Control": "no-store"})
