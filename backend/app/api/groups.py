"""For producers: a group's private member list, members' produce added up, and what has been sold."""

from collections import defaultdict

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.api.account import own_profile
from app.auth import Db, SignedIn
from app.models import Deal, Event, Listing, Member, MemberProduce, Offer, Profile, User
from app.schemas import GROUP_TYPES, MemberIn, MemberOut
from app.services import find
from app.understand import commodity_for

router = APIRouter(prefix="/api/my")


def own_member(db: Db, user: User, member_id: int) -> Member:
    member = find(db, Member, member_id)
    own_profile(db, user, member.profile_id)
    return member


def save_member(db: Db, user: User, member: Member, data: MemberIn) -> Member:
    if own_profile(db, user, data.profile_id).type not in GROUP_TYPES:
        raise HTTPException(409, "Only groups such as an FPO, SHG or co-operative have a member list")
    for key, value in data.model_dump(exclude={"produce"}).items():
        setattr(member, key, value)
    member.produce = [MemberProduce(**x.model_dump(), commodity=commodity_for(db, x.name)) for x in data.produce]
    db.add(member)
    db.commit()
    return member


@router.get("/members")
def members(profile_id: int, db: Db, user: SignedIn):
    own_profile(db, user, profile_id)
    rows = db.scalars(
        select(Member).where(Member.profile_id == profile_id).options(selectinload(Member.produce).selectinload(MemberProduce.commodity)).order_by(Member.name)
    ).all()
    totals = {}
    for member in rows:
        for item in member.produce:
            name = item.commodity.name if item.commodity else item.name
            total = totals.setdefault((name.lower(), item.unit), {"name": name, "unit": item.unit, "quantity": 0, "members": set()})
            total["quantity"] += item.quantity
            total["members"].add(member.id)
    return {
        "members": [MemberOut.model_validate(m) for m in rows],
        "combined": sorted((t | {"members": len(t["members"])} for t in totals.values()), key=lambda t: -t["quantity"]),
    }


@router.post("/members", response_model=MemberOut, status_code=201)
def add_member(data: MemberIn, db: Db, user: SignedIn):
    return save_member(db, user, Member(), data)


@router.put("/members/{member_id}", response_model=MemberOut)
def edit_member(member_id: int, data: MemberIn, db: Db, user: SignedIn):
    return save_member(db, user, own_member(db, user, member_id), data)


@router.delete("/members/{member_id}", status_code=204)
def remove_member(member_id: int, db: Db, user: SignedIn):
    db.delete(own_member(db, user, member_id))
    db.commit()


@router.get("/sales")
def sales(db: Db, user: SignedIn):
    """Only delivered orders count as sales."""
    ids = db.scalars(select(Profile.id).where(Profile.owner_id == user.id)).all()
    deals = db.scalars(select(Deal).where(Deal.profile_id.in_(ids))).all()
    by_product = defaultdict(lambda: {"quantity": 0.0, "value": 0.0, "orders": 0})
    by_month = defaultdict(float)
    for d in deals:
        if d.status != "delivered":
            continue
        quantity = d.final_quantity or d.quantity
        value = quantity * (d.final_price or 0)
        row = by_product[(d.product, d.unit)]
        row["quantity"] += quantity
        row["value"] += value
        row["orders"] += 1
        by_month[(d.delivered_at or d.created_at).strftime("%Y-%m")] += value
    count = lambda model, *where: db.scalar(select(func.count()).select_from(model).where(model.profile_id.in_(ids), *where))  # noqa: E731
    return {
        "products": sorted(({"product": k[0], "unit": k[1], **v} for k, v in by_product.items()), key=lambda r: -r["value"]),
        "months": [{"month": m, "value": v} for m, v in sorted(by_month.items())][-12:],
        "views": count(Event, Event.kind == "view"),
        "listings": count(Listing, Listing.status == "published"),
        "quotes": count(Offer),
        "quotes_accepted": count(Offer, Offer.status == "accepted"),
    }
