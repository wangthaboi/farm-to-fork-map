"""CSV import. Rows are checked with the same rules as the forms and always arrive as drafts."""

import csv
import io
import re
from datetime import datetime

from pydantic import ValidationError
from sqlalchemy import func, select

from app.db import Session
from app.models import District, Profile
from app.schemas import AdminProfileIn
from app.services import apply_profile

COLUMNS = [
    "type", "name", "state", "district", "block", "village", "lat", "lng", "products", "member_count",
    "capacity_value", "capacity_unit", "head_name", "head_title", "established_year", "description", "productivity",
    "logistics", "services", "certifications", "website", "contact_phone", "contact_email", "source", "source_url",
    "checked_on",
]
REQUIRED = ("type", "name", "state", "district")
MAX_ROWS = 1000
# The names the site shows for each type, beside its short code.
TYPE_NAMES = {
    "fpo": "FPO / FPC", "shg": "Self-help group", "farmer": "Farmer", "pacs": "PACS", "cooperative": "Co-operative", "dairy": "Dairy",
    "cluster": "Production cluster", "processing": "Processing unit", "cold_storage": "Cold storage", "collection": "Collection / segregation centre",
    "testing": "Testing centre", "soil_testing": "Soil testing", "mandi": "Mandi", "transport": "Transport provider", "credit": "Credit provider",
    "aggregator": "Aggregator", "trader": "Trader", "wholesaler": "Wholesaler", "retailer": "Retailer", "exporter": "Exporter",
    "input_supplier": "Input supplier", "hotel": "Hotel or restaurant", "institution": "Institution",
    "veterinary": "Veterinary centre", "nursery": "Tree nursery",
}


def letters(value: str) -> str:
    return re.sub(r"[^a-z]", "", value.lower())


# "FPO / FPC" also counts as "FPO" and as "FPC".
TYPES = {letters(word): code for code, name in TYPE_NAMES.items() for word in (code, name, *name.split("/"))}


def read_date(value: str) -> str:
    """Spreadsheets in India write the day first. The year-first form is what the site's own downloads use."""
    for style in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%d.%m.%Y", "%Y/%m/%d"):
        try:
            return datetime.strptime(value, style).date().isoformat()
        except ValueError:
            pass
    raise ValueError(f'"{value}" is not a date we can read. Write the day first, like 25-12-2026')


def problem(error: dict) -> dict:
    """What the website needs to say it in plain words, the same way as for a form."""
    return {"type": error["type"], "loc": ["row", *error["loc"]], "msg": error["msg"],
            "ctx": {k: v for k, v in error.get("ctx", {}).items() if isinstance(v, int | float | str)}}


def template() -> str:
    return ",".join(COLUMNS) + "\n"


def read_rows(raw: bytes) -> list[dict]:
    try:
        content = raw.decode("utf-8-sig")
    except UnicodeDecodeError as error:
        raise ValueError('Save the file as "CSV UTF-8" and try again') from error
    reader = csv.DictReader(io.StringIO(content, newline=""))
    header = [h.strip().lower() for h in reader.fieldnames or []]
    missing = [c for c in REQUIRED if c not in header]
    if missing:
        raise ValueError(f"Missing columns: {', '.join(missing)}")
    unknown = [h for h in header if h and h not in COLUMNS]
    if unknown:
        raise ValueError(f"Unknown columns: {', '.join(unknown)}")
    reader.fieldnames = header
    try:
        rows = [row for row in reader if any((v or "").strip() for k, v in row.items() if k is not None and v)]
    except csv.Error as error:
        raise ValueError(f"The file could not be read near line {reader.line_num}") from error
    if len(rows) > MAX_ROWS:
        raise ValueError(f"Import up to {MAX_ROWS} rows at a time")
    return rows


def run(db: Session, raw: bytes, save: bool) -> dict:
    districts = {(d.state.lower(), d.name.lower()): d for d in db.scalars(select(District))}
    existing = {(name, district) for name, district in db.execute(select(func.lower(Profile.name), Profile.district_id))}
    results, good = [], []
    for number, row in enumerate(read_rows(raw), start=2):
        errors = []
        if None in row:
            errors.append("This row has more values than there are columns")
        values = {k: (v or "").strip() for k, v in row.items() if k}
        district = districts.get((values.pop("state", "").lower(), values.pop("district", "").lower()))
        if district is None:
            errors.append("State and district not recognised")
        products = [p.strip() for p in values.pop("products", "").split(";") if p.strip()]
        if values.get("type"):
            if letters(values["type"]) not in TYPES:
                errors.append(f'"{values["type"]}" is not a type on this site. Use one of: {", ".join(TYPE_NAMES.values())}')
            values["type"] = TYPES.get(letters(values["type"]), "farmer")
        if values.get("checked_on"):
            try:
                values["checked_on"] = read_date(values["checked_on"])
            except ValueError as error:
                errors.append(str(error))
                values["checked_on"] = ""
        located = bool(values.get("lat") and values.get("lng"))
        if bool(values.get("lat")) != bool(values.get("lng")):
            errors.append("Give both the latitude and the longitude, or leave both empty")
        if not located:
            # An unknown district is already reported; a stand-in point keeps it from adding map errors too.
            values["lat"], values["lng"] = (district.lat, district.lng) if district else (20, 78)
        try:
            data = AdminProfileIn(
                **values, district_id=district.id if district else 0, status="draft",
                location_approximate=not located, products=[{"name": p} for p in products],
            )
        except ValidationError as error:
            errors += [problem(e) for e in error.errors()]
        else:
            key = (data.name.lower(), data.district_id)
            if key in existing:
                errors.append("A profile with this name already exists in this district")
            existing.add(key)
            if not errors:
                good.append(data)
        results.append({"row": number, "name": values.get("name", ""), "errors": errors, "approximate": not located,
                        "district_id": district and district.id, "at": [values["lat"], values["lng"]] if located else None})
    if save:
        for data in good:
            profile = Profile()
            apply_profile(db, profile, data)
            db.add(profile)
        db.commit()
    return {"rows": results, "ready": len(good), "saved": len(good) if save else 0}
