"""Prices at each level, demand, and behaviour.

Visitors only see demand and search figures that rest on several records, so one buyer's
enquiry cannot be read off the page. Administrators see everything.
"""

from collections import Counter, defaultdict
from datetime import timedelta
from statistics import mean, median
from typing import Annotated, get_args

from fastapi import APIRouter, Query
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.api.public import matches
from app.auth import Db, Visitor
from app.jobs.mandi import price_label
from app.models import Deal, Event, Listing, Price, Product, Profile, Requirement, now
from app.schemas import PriceLevel, PriceOut
from app.services import PUBLIC_NEED
from app.understand import commodity_for

router = APIRouter(prefix="/api")
LEVELS = get_args(PriceLevel)
MIN_RECORDS = 3


@router.get("/prices/products")
def priced_products(db: Db):
    """Products with any price, most recorded first. Includes the prices written on profiles."""
    counts = Counter()
    names = {}
    for name, n in db.execute(select(Price.product, func.count()).group_by(Price.product)):
        counts[name.lower()] += n
        names.setdefault(name.lower(), name)
    for item in profile_prices(db):
        counts[item["product"].lower()] += 1
        names.setdefault(item["product"].lower(), item["product"])
    return [names[key] for key, _ in counts.most_common()]


def profile_prices(db: Db, product: str | None = None, commodity_id: int | None = None) -> list[dict]:
    query = select(Product, Profile.updated_at).join(Profile).where(Profile.status == "published")
    if product:
        same = func.lower(Product.name) == product.lower()
        query = query.where(same | (Product.commodity_id == commodity_id) if commodity_id else same)
    return [
        {"product": p.name, "level": level, "price": value, "unit": p.unit, "on_date": updated.date()}
        for p, updated in db.execute(query)
        for level, value in (("production", p.cost_price), ("farm_gate", p.farm_gate_price))
        if value
    ]


def open_demand(db: Db, commodity_id: int | None) -> dict:
    """What buyers ask for in public against what is for sale, in the unit used most."""
    needs = db.execute(
        select(Requirement.unit, Requirement.quantity)
        .where(PUBLIC_NEED, Requirement.commodity_id == commodity_id)
    ).all()
    stock = db.execute(
        select(Listing.unit, Listing.quantity).join(Profile)
        .where(Listing.status == "published", Profile.status == "published", Listing.availability != "sold_out", Listing.commodity_id == commodity_id)
    ).all()
    unit = Counter(u for u, _ in [*needs, *stock]).most_common(1)[0][0] if needs or stock else "kg"
    return {
        "unit": unit, "wanted": sum(q for u, q in needs if u == unit), "requirements": sum(u == unit for u, _ in needs),
        "for_sale": sum(q for u, q in stock if u == unit), "listings": sum(u == unit for u, _ in stock),
    }


@router.get("/prices")
def prices(product: str, db: Db, months: Annotated[int, Query(ge=1, le=60)] = 12):
    crop = commodity_for(db, product)
    same = func.lower(Price.product) == product.lower()
    if crop:
        same |= Price.commodity_id == crop.id
    everything = db.scalars(select(Price).where(same).options(selectinload(Price.district)).order_by(Price.on_date, Price.id)).all()
    since = now().date() - timedelta(days=round(months * 30.5))
    recorded = [p for p in everything if p.on_date >= since]
    # kg, litre and piece prices are never mixed: the unit with the most records wins.
    rows = [{"level": p.level, "price": p.price, "unit": p.unit, "on_date": p.on_date, "source": p.source} for p in recorded]
    rows += [r | {"source": None} for r in profile_prices(db, product, crop and crop.id) if r["on_date"] >= since]
    demand = open_demand(db, crop.id) if crop else None
    if not rows:
        return {"product": product, "unit": None, "levels": [], "trend": [], "latest": [], "markets": [], "seasons": None, "demand": demand}
    unit = Counter(r["unit"] for r in rows).most_common(1)[0][0]
    by_level, by_day, markets = defaultdict(list), defaultdict(list), {}
    for row in rows:
        if row["unit"] == unit:
            by_level[row["level"]].append(row)
    for p in recorded:
        if p.unit == unit:
            by_day[(p.level, p.on_date)].append(p.price)
            if p.place:
                markets[(p.level, p.place, p.district_id)] = p
    levels = []
    for level in LEVELS:
        if level not in by_level:
            continue
        group = by_level[level]
        newest = max(group, key=lambda r: r["on_date"])
        levels.append({
            "level": level, "median": round(median(r["price"] for r in group), 2), "low": min(r["price"] for r in group),
            "high": max(r["price"] for r in group), "records": len(group), "latest": newest["on_date"],
            # A middle value over the whole period is never "the latest price", even when the newest record is fresh.
            "label": "historical" if price_label(newest["source"], newest["on_date"]) == "historical" else "indicative", "sources": sorted({r["source"] or "Producers’ profiles" for r in group})[:4],
        })
    return {
        "product": product, "unit": unit, "levels": levels, "seasons": seasons([p for p in everything if p.unit == unit]), "demand": demand,
        "trend": [{"level": k[0], "date": k[1], "price": round(mean(v), 2)} for k, v in sorted(by_day.items(), key=lambda i: i[0][1])],
        "markets": [labelled(p) for p in sorted(markets.values(), key=lambda p: p.on_date, reverse=True)[:40]],
        "latest": [labelled(p) for p in recorded[-20:][::-1]],
    }


def labelled(p: Price) -> dict:
    return PriceOut.model_validate(p).model_dump() | {"label": price_label(p.source, p.on_date)}


def seasons(rows: list[Price]) -> dict | None:
    """The usual price in each calendar month, at the level with the most records. Needs half a year of them."""
    if not rows:
        return None
    level = Counter(p.level for p in rows).most_common(1)[0][0]
    by_month = defaultdict(list)
    for p in rows:
        if p.level == level:
            by_month[p.on_date.month].append(p.price)
    if len(by_month) < 6:
        return None
    return {
        "level": level, "from": min(p.on_date for p in rows), "to": max(p.on_date for p in rows),
        "months": [round(median(by_month[m]), 2) if m in by_month else None for m in range(1, 13)],
    }


@router.get("/insights")
def insights(db: Db, user: Visitor):
    admin = user is not None and user.role == "admin"
    enough = 1 if admin else MIN_RECORDS
    since = now() - timedelta(days=365)

    profiles = db.scalars(
        select(Profile).where(Profile.status == "published").options(selectinload(Profile.products))
    ).all()
    deals = db.scalars(select(Deal).where(Deal.created_at >= since)).all()

    supply = defaultdict(lambda: {"capacity": 0.0, "producers": 0, "with_capacity": 0, "months": Counter()})
    labels = {}
    for profile in profiles:
        for item in profile.products:
            key = (item.name.lower(), item.unit)
            labels.setdefault(key, item.name)
            entry = supply[key]
            entry["producers"] += 1
            if item.annual_quantity is not None:
                entry["capacity"] += item.annual_quantity
                entry["with_capacity"] += 1
            entry["months"].update(set(item.harvest_months))

    demand = defaultdict(lambda: {"quantity": 0.0, "enquiries": 0})
    for deal in deals:
        if deal.status != "cancelled":
            key = (deal.product.lower(), deal.unit)
            labels.setdefault(key, deal.product)
            demand[key]["quantity"] += deal.final_quantity or deal.quantity
            demand[key]["enquiries"] += 1

    searches = db.execute(
        select(Event.term, func.count())
        .where(Event.kind == "search", Event.on_date >= since.date())
        .group_by(Event.term)
        .having(func.count() >= enough)
        .order_by(func.count().desc())
        .limit(200)
    ).all()
    views = db.execute(
        select(Profile.id, Profile.name, func.count())
        .join(Event, Event.profile_id == Profile.id)
        .where(Event.kind == "view", Event.on_date >= since.date(), Profile.status == "published")
        .group_by(Profile.id, Profile.name)
        .order_by(func.count().desc())
        .limit(8)
    ).all()

    delivered = [d for d in deals if d.status == "delivered"]
    closed = len(delivered) + sum(d.status == "cancelled" for d in deals)
    agreed = [d for d in deals if d.agreed_at]
    offers = [d.final_price / d.offer_price for d in agreed if d.offer_price and d.final_price]

    return {
        "demand": sorted(
            (
                {
                    "product": labels[key], "unit": key[1], "wanted": d["quantity"], "enquiries": d["enquiries"],
                    "capacity": supply[key]["capacity"] if key in supply and supply[key]["with_capacity"] else None,
                }
                for key, d in demand.items()
                if d["enquiries"] >= enough
            ),
            key=lambda row: -row["enquiries"],
        )[:12],
        "season": [
            {"product": labels[key], "months": [s["months"][m] for m in range(1, 13)]}
            for key, s in sorted(supply.items(), key=lambda i: -i[1]["producers"])
            if s["months"]
        ][:15],
        "top_searches": [{"term": t, "searches": n} for t, n in searches[:10]],
        "unmet_searches": [{"term": t, "searches": n} for t, n in unmet(db, searches)],
        "most_viewed": [{"id": i, "name": n, "views": c} for i, n, c in views],
        "buyers": Counter(d.buyer_type for d in deals) if len(deals) >= enough else {},
        "deals": {
            "closed": closed if closed >= enough else None,
            "delivered_share": len(delivered) / closed if closed >= enough else None,
            "days_to_agree": round(mean((d.agreed_at - d.created_at).total_seconds() / 86400 for d in agreed), 1)
            if len(agreed) >= enough else None,
            "price_against_offer": round(mean(offers), 2) if len(offers) >= enough else None,
        },
    }


def unmet(db: Db, searches):
    """Popular searches that no published producer matches today."""
    found = 0
    for row in searches:
        if db.scalar(select(Profile.id).where(Profile.status == "published", matches(row[0])).limit(1)) is None:
            yield row
            found += 1
            if found == 10:
                return
