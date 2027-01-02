"""Everything a visitor can see without signing in."""

from fastapi import APIRouter, HTTPException, Query, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import selectinload

from app.auth import Db, Visitor, limiter
from app.config import IS_DEMO
from app.jobs.mandi import price_label
from app.jobs.weather import weather_for
from app.models import Commodity, District, Driver, Event, Listing, Price, Product, Profile, Requirement, Route, SoilTest, now
from app.schemas import PRODUCER_TYPES, DriverOut, PhotoOut, ProfileOut, SearchIn, SoilOut
from app.services import PUBLIC_NEED, distance_km, find, route_out, setting
from app.understand import understand

router = APIRouter(prefix="/api")
NEARBY_KM = 60


def visitor_kind(user) -> str:
    return user.role if user else "visitor"


def matches(term: str):
    pattern = f"%{term.replace('!', '!!').replace('%', '!%').replace('_', '!_')}%"
    return or_(
        Profile.name.ilike(pattern, escape="!"),
        Profile.products.any(or_(Product.name.ilike(pattern, escape="!"), Product.variety.ilike(pattern, escape="!"))),
    )


@router.get("/districts")
def districts(db: Db):
    """Districts that light up (they have a published profile) or are being mapped now."""
    counts = dict(
        db.execute(
            select(Profile.district_id, func.count()).where(Profile.status == "published").group_by(Profile.district_id)
        ).all()
    )
    rows = db.scalars(select(District).where(or_(District.mapping, District.id.in_(counts))).order_by(District.state, District.name))
    return [
        {"id": d.id, "name": d.name, "state": d.state, "profiles": counts.get(d.id, 0)} for d in rows
    ]


@router.get("/profiles")
def profiles(db: Db):
    # shortcut: the map filters this full list in the browser, fine to a few thousand profiles; page by map area beyond that.
    rows = db.scalars(
        select(Profile)
        .where(Profile.status == "published")
        .options(selectinload(Profile.products).selectinload(Product.commodity), selectinload(Profile.district), selectinload(Profile.facilities),
                 selectinload(Profile.routes).selectinload(Route.stops))
        .order_by(Profile.name)
    )
    return [
        {
            "id": p.id, "type": p.type, "name": p.name, "lat": p.lat, "lng": p.lng, "approximate": p.location_approximate,
            "district_id": p.district_id, "district": p.district.name, "block": p.block,
            "village": p.village, "verified": p.verified_on is not None,
            "markets": sorted({s.name for r in p.routes for s in r.stops if s.kind in ("mandi", "buyer")}),
            "members": p.member_count, "facilities": sorted({f.kind for f in p.facilities}),
            "products": [{"name": x.name, "variety": x.variety, "crop": x.commodity.name if x.commodity else None} for x in p.products],
        }
        for p in rows
    ]


@router.get("/commodities")
def commodities(db: Db):
    return [
        {"id": c.id, "name": c.name, "category": c.category}
        for c in db.scalars(select(Commodity).order_by(Commodity.featured.desc(), Commodity.name))
    ]


@router.get("/understand")
@limiter.limit("60/minute")
def read_search(request: Request, db: Db, q: str = Query(max_length=200)):
    return understand(db, q)


@router.get("/overview")
def overview(db: Db):
    """Real counts for the homepage (zero is shown as zero), and the design in use, which the development server reads."""
    live = Profile.status == "published"
    count = lambda *where: db.scalar(select(func.count()).select_from(Profile).where(live, *where))  # noqa: E731
    return {
        "demo": IS_DEMO,
        "look": setting(db, "look") or "green",
        "producers": count(Profile.type.in_(PRODUCER_TYPES)),
        "businesses": count(Profile.type.not_in(PRODUCER_TYPES)),
        "districts": db.scalar(select(func.count(func.distinct(Profile.district_id))).where(live)),
        "listings": db.scalar(select(func.count()).select_from(Listing).join(Profile).where(live, Listing.status == "published", Listing.availability != "sold_out")),
        "requirements": db.scalar(select(func.count()).select_from(Requirement).where(PUBLIC_NEED)),
    }


@router.get("/districts/{district_id}/today")
@limiter.limit("60/minute")
def district_today(request: Request, district_id: int, db: Db):
    """Weather, and the newest mandi price of each product, for one district."""
    district = find(db, District, district_id)
    newest = {}
    for price in db.scalars(
        select(Price).where(Price.district_id == district.id, Price.level == "mandi").order_by(Price.on_date.desc(), Price.id.desc()).limit(200)
    ):
        newest.setdefault(price.product.lower(), price)
    return {
        "id": district.id, "name": district.name, "state": district.state, "weather": weather_for(district),
        "prices": [
            {"product": p.product, "price": p.price, "unit": p.unit, "place": p.place, "on_date": p.on_date, "source": p.source,
             "label": price_label(p.source, p.on_date)}
            for p in list(newest.values())[:6]
        ],
    }


@router.post("/searches", status_code=204)
@limiter.limit("30/minute")
def record_search(request: Request, data: SearchIn, db: Db, user: Visitor):
    """Keeps only the crop, or short words without numbers, so nobody's phone number or address is stored."""
    meant = understand(db, data.term)
    term = meant["crop"] or meant["text"]
    if not 2 <= len(term) <= 40 or "@" in term or any(c.isdigit() for c in term):
        return
    found = db.scalar(select(func.count()).select_from(Profile).where(Profile.status == "published", matches(term)))
    db.add(Event(kind="search", term=term.lower(), results=found, visitor=visitor_kind(user), on_date=now().date()))
    db.commit()


@router.get("/profiles/{profile_id}")
def profile(profile_id: int, db: Db, user: Visitor):
    p = find(db, Profile, profile_id)
    insider = user is not None and (user.role == "admin" or user.id == p.owner_id)
    if p.status != "published" and not insider:
        raise HTTPException(404, "Profile not found")
    if not insider:
        db.add(Event(kind="view", profile_id=p.id, visitor=visitor_kind(user), on_date=now().date()))
        db.commit()

    others = db.scalars(select(Profile).where(Profile.status == "published", Profile.id != p.id)).all()
    nearby = sorted(
        (
            {"id": o.id, "name": o.name, "type": o.type, "km": round(distance_km(p.lat, p.lng, o.lat, o.lng), 1)}
            for o in others
        ),
        key=lambda item: item["km"],
    )
    nearby = [n for n in nearby if n["km"] <= NEARBY_KM]
    soil = db.scalars(
        select(SoilTest)
        .where(or_(SoilTest.profile_id == p.id, (SoilTest.profile_id.is_(None)) & (SoilTest.district_id == p.district_id)))
        .order_by(SoilTest.profile_id.is_(None), SoilTest.tested_on.desc())
        .limit(10)
    )
    shown = ProfileOut.model_validate(p).model_dump()
    for facility in shown["facilities"]:
        if not facility["shared"] and not insider:  # How full it is matters only to people who may use it.
            facility["used"] = facility["used_on"] = None
    return shown | {
        "photos": [PhotoOut.model_validate(x) for x in p.photos if x.approved or insider],
        "routes": [route_out(r) for r in p.routes],
        "nearby_services": [n for n in nearby if n["type"] not in PRODUCER_TYPES][:12],
        "nearby_producers": [n for n in nearby if n["type"] in PRODUCER_TYPES][:8],
        "soil": [SoilOut.model_validate(s) for s in soil],
    }


@router.get("/drivers", response_model=list[DriverOut])
def drivers(db: Db):
    return db.scalars(select(Driver).where(Driver.consent).order_by(Driver.name)).all()


@router.get("/drivers/{driver_id}", response_model=DriverOut)
def driver(driver_id: int, db: Db):
    item = find(db, Driver, driver_id)
    if not item.consent:
        raise HTTPException(404, "Driver not found")
    return item
