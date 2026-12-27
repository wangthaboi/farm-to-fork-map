"""Daily mandi prices from the government's Agmarknet dataset on data.gov.in."""

import hashlib
from datetime import date, datetime

import httpx
from sqlalchemy import select

from app import config
from app.db import Session
from app.models import District, Price, Profile, now, today
from app.services import relink, save_setting, setting

URL = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"
SOURCE = "Agmarknet via data.gov.in"
PAGE, MAX_PAGES = 1000, 20


def price_label(source: str | None, on_date: date) -> str:
    """How far to trust a price: a fresh mandi record, an old record, or anything else."""
    age = (today() - on_date).days
    if age > 90:
        return "historical"
    return "latest" if source == SOURCE and age <= 7 else "indicative"


def is_on(db: Session) -> bool:
    return setting(db, "mandi_feed") == "on"


def fetch_state(state: str) -> list[dict]:
    records = []
    for page in range(MAX_PAGES):
        reply = httpx.get(
            URL,
            params={"api-key": config.DATA_GOV_API_KEY, "format": "json", "limit": PAGE, "offset": page * PAGE,
                    "filters[state]": state},
            timeout=30,
        )
        reply.raise_for_status()
        batch = reply.json().get("records", [])
        records += batch
        if len(batch) < PAGE:
            break
    return records


def import_prices(db: Session) -> dict:
    """Add today's prices for districts that are being mapped or already have profiles."""
    if not config.DATA_GOV_API_KEY:
        return {"ok": False, "message": "Add DATA_GOV_API_KEY to the settings file first"}
    live = select(Profile.district_id).where(Profile.status == "published")
    wanted = {
        (d.state.lower(), d.name.lower()): d
        for d in db.scalars(select(District).where(District.mapping | District.id.in_(live)))
    }
    added = seen = 0
    try:
        # Everything is downloaded before the first save: a save half way would keep the database locked meanwhile.
        for record in [record for state in sorted({d.state for d in wanted.values()}) for record in fetch_state(state)]:
            district = wanted.get((str(record.get("state", "")).lower(), str(record.get("district", "")).lower()))
            if district is None:
                continue
            seen += 1
            added += save_record(db, district, record)
    except (httpx.HTTPError, ValueError) as error:
        db.rollback()
        # The request address contains the key, so only the error type is reported.
        message = f"The price service did not answer properly ({type(error).__name__})"
        save_setting(db, "mandi_last_result", message)
        db.commit()
        return {"ok": False, "message": message}
    relink(db)
    message = f"{added} new prices from {seen} records"
    save_setting(db, "mandi_last_run", now().isoformat())
    save_setting(db, "mandi_last_result", message)
    db.commit()
    return {"ok": True, "message": message}


def save_record(db: Session, district: District, record: dict) -> int:
    try:
        # Agmarknet quotes rupees per quintal; the site compares prices per kg.
        price = round(float(record["modal_price"]) / 100, 2)
        day = datetime.strptime(record["arrival_date"], "%d/%m/%Y").date()
        product, market = str(record["commodity"]).strip()[:100], str(record["market"]).strip()[:160]
    except (KeyError, ValueError, TypeError):
        return 0
    if price <= 0 or not product:
        return 0
    parts = (district.id, market, product, record.get("variety"), record.get("grade"), day)
    key = hashlib.sha256("|".join(map(str, parts)).encode()).hexdigest()
    if db.scalar(select(Price.id).where(Price.feed_key == key)):
        return 0
    db.add(Price(product=product, level="mandi", price=price, unit="kg", on_date=day, district_id=district.id,
                 place=market, source=SOURCE, feed_key=key))
    db.flush()
    return 1
