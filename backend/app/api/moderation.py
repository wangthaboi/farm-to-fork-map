"""The team's marketplace work: approve, pass on, verify. Every route here requires an administrator."""

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy import func, select

from app.activity import describe
from app.api.account import deal_out
from app.api.market import offer_out, requirement_out
from app.api.transport import waiting_matches
from app.auth import Db, admin_only
from app.jobs.alerts import notify
from app.models import (
    AuditLog, Cluster, Commodity, CustomerReview, Deal, Estimate, Listing, MemberProduce, Message, Offer, Opportunity, Price, Product, Profile, Report,
    Requirement, today,
)
from app.schemas import CommodityIn, CommodityOut, Decision, ListingIn, OwnerListingOut, PassOn, Review, TeamMessageIn, Verified
from app.services import apply_listing, decide_review, find, ratings, relink
from app.understand import commodity_for

router = APIRouter(prefix="/api/admin", dependencies=[Depends(admin_only)])


STALE = "This is no longer waiting for you. Open the page again to see the latest"


# --- The work queue -------------------------------------------------------------------------------------


def message_out(m: Message) -> dict:
    return {
        "id": m.id, "sender": m.sender, "body": m.body, "shared_body": m.shared_body, "price": m.price, "quantity": m.quantity,
        "to_buyer": m.to_buyer, "to_producer": m.to_producer, "handled": m.handled, "created_at": m.created_at,
        "product": m.deal.product, "producer": m.deal.profile.name, "buyer": m.deal.buyer_name,
    }


def buyer_contact(r: Requirement) -> dict:
    return {"buyer_name": r.buyer.organisation or r.buyer.name, "buyer_phone": r.buyer.phone, "buyer_email": r.buyer.email, "invited": [i.profile.name for i in r.invites]}


@router.get("/queue")
def queue(db: Db):
    """Everything that waits for a person, oldest first."""
    stars = ratings(db)
    return {
        "profiles": [{"id": p.id, "name": p.name, "new": p.status == "pending"} for p in db.scalars(select(Profile).where(Profile.review_token.is_not(None)).order_by(Profile.updated_at))],
        "listings": [
            OwnerListingOut.model_validate(x).model_dump() | {"producer": x.profile.name}
            for x in db.scalars(select(Listing).where(Listing.review_token.is_not(None)).order_by(Listing.updated_at))
        ],
        "requirements": [requirement_out(r) | buyer_contact(r) for r in db.scalars(select(Requirement).where(Requirement.status == "pending").order_by(Requirement.id))],
        "offers": [
            offer_out(o, stars) | {"product": o.requirement.product, "unit": o.requirement.unit, "wanted": o.requirement.quantity, "target_price": o.requirement.target_price}
            for o in db.scalars(select(Offer).where(Offer.status == "pending").order_by(Offer.id))
        ],
        "messages": [message_out(m) for m in db.scalars(select(Message).where(Message.sender != "team", Message.handled.is_(False)).order_by(Message.id))],
        "transport": waiting_matches(db),
        "deals": [deal_out(d) for d in db.scalars(select(Deal).where(Deal.status == "new").order_by(Deal.id))],
        "reviews": [
            {"id": r.id, "rating": r.rating, "comment": r.comment, "producer": r.deal.profile.name, "product": r.deal.product}
            for r in db.scalars(select(CustomerReview).where(CustomerReview.status == "pending").order_by(CustomerReview.id))
        ],
        "reports": [
            {"id": r.id, "reason": r.reason, "details": r.details, "listing_id": r.listing_id, "profile_id": r.profile_id, "name": (r.listing or r.profile).name, "created_at": r.created_at}
            for r in db.scalars(select(Report).where(Report.closed.is_(False)).order_by(Report.id))
        ],
    }


# --- Decisions --------------------------------------------------------------------------------------------


@router.get("/listings")
def all_listings(db: Db):
    return [
        OwnerListingOut.model_validate(x).model_dump() | {"producer": x.profile.name}
        for x in db.scalars(select(Listing).order_by(Listing.review_token.is_(None), Listing.updated_at.desc()).limit(1000))
    ]


@router.post("/listings/{listing_id}/review", response_model=OwnerListingOut)
def review_listing(listing_id: int, data: Review, db: Db, tasks: BackgroundTasks):
    item = find(db, Listing, listing_id)
    decide_review(item, data, lambda waiting: apply_listing(db, item, ListingIn(**waiting)))
    result = "approved" if data.approve else "not approved"
    notify(db, tasks, [item.profile.owner], f"Your listing {item.name} was {result}", data.note or f"Your listing {item.name} was {result}.")
    db.commit()
    return item


@router.put("/listings/{listing_id}/certification", response_model=OwnerListingOut)
def verify_certification(listing_id: int, data: Verified, db: Db):
    item = find(db, Listing, listing_id)
    item.certification_verified = data.verified and bool(item.certification)
    db.commit()
    return item


@router.put("/profiles/{profile_id}/verified", status_code=204)
def verify_profile(profile_id: int, data: Verified, db: Db):
    find(db, Profile, profile_id).verified_on = today() if data.verified else None
    db.commit()


@router.get("/requirements")
def all_requirements(db: Db):
    stars = ratings(db)
    return [
        requirement_out(r) | buyer_contact(r) | {"offers": [offer_out(o, stars) for o in r.offers]}
        for r in db.scalars(select(Requirement).order_by(Requirement.id.desc()).limit(1000))
    ]


def needs_note(data: Decision) -> None:
    if not data.approve and not data.note:
        raise HTTPException(422, "Write a note, so the person knows what to change")


def still_waiting(item: Requirement | Offer | CustomerReview) -> None:
    if item.status != "pending":
        raise HTTPException(409, STALE)


@router.post("/requirements/{requirement_id}/decision", status_code=204)
def decide_requirement(requirement_id: int, data: Decision, db: Db, tasks: BackgroundTasks):
    needs_note(data)
    item = find(db, Requirement, requirement_id)
    still_waiting(item)
    item.status = "open" if data.approve else "rejected"
    item.review_note = data.note
    result = "is now shown to producers" if data.approve else "was not approved"
    notify(db, tasks, [item.buyer], f"Your requirement for {item.product} {result}", data.note or f"Your requirement for {item.product} {result}.")
    if data.approve:
        # Without invites, tell the producers who grow this crop.
        told = [i.profile.owner for i in item.invites] if item.invited_only else [
            p.owner for p in db.scalars(select(Profile).where(
                Profile.status == "published", Profile.owner_id.is_not(None),
                Profile.products.any(Product.commodity_id == item.commodity_id)
                | Profile.id.in_(select(Listing.profile_id).where(Listing.commodity_id == item.commodity_id, Listing.status == "published")),
            ))
        ] if item.commodity_id else []
        notify(db, tasks, told, f"A buyer needs {item.product}", f"{item.quantity:.12g} {item.unit} of {item.product}. Sign in to send a quote.")
    db.commit()


@router.post("/offers/{offer_id}/decision", status_code=204)
def decide_offer(offer_id: int, data: Decision, db: Db, tasks: BackgroundTasks):
    needs_note(data)
    offer = find(db, Offer, offer_id)
    still_waiting(offer)
    offer.status = "shared" if data.approve else "rejected"
    if data.approve:
        notify(db, tasks, [offer.requirement.buyer], f"New quote for {offer.requirement.product}", f"{offer.profile.name} sent a quote. Sign in to compare.")
    else:
        notify(db, tasks, [offer.profile.owner], f"Your quote for {offer.requirement.product} needs a change", data.note or "Our team did not pass on this quote. You can send it again.")
    db.commit()


@router.get("/deals/{deal_id}/messages")
def deal_messages(deal_id: int, db: Db):
    return [message_out(m) for m in find(db, Deal, deal_id).messages]


@router.post("/messages/{message_id}/pass-on", status_code=204)
def pass_on(message_id: int, data: PassOn, db: Db, tasks: BackgroundTasks):
    """Share a message with the other side, in the team's wording if given, or mark it as dealt with."""
    message = find(db, Message, message_id)
    if message.handled:
        raise HTTPException(409, STALE)
    message.handled = True
    if data.share:
        message.shared_body = data.body
        other = "producer" if message.sender == "buyer" else "buyer"
        setattr(message, f"to_{other}", True)
        deal = message.deal
        notify(db, tasks, [deal.profile.owner if other == "producer" else deal.buyer], f"New message about {deal.product}", "Sign in to read it and reply.")
    db.commit()


@router.post("/deals/{deal_id}/messages", status_code=201)
def team_message(deal_id: int, data: TeamMessageIn, db: Db, tasks: BackgroundTasks):
    deal = find(db, Deal, deal_id)
    to_buyer, to_producer = data.to != "producer", data.to != "buyer"
    deal.messages.append(Message(sender="team", **data.model_dump(exclude={"to"}), to_buyer=to_buyer, to_producer=to_producer, handled=True))
    notify(
        db, tasks, [deal.buyer if to_buyer else None, deal.profile.owner if to_producer else None],
        f"New message about {deal.product}", "Sign in to read it and reply.",
    )
    db.commit()
    return [message_out(m) for m in deal.messages]


@router.post("/reviews/{review_id}/decision", status_code=204)
def decide_customer_review(review_id: int, data: Decision, db: Db):
    review = find(db, CustomerReview, review_id)
    still_waiting(review)
    review.status = "published" if data.approve else "rejected"
    db.commit()


@router.post("/reports/{report_id}/close", status_code=204)
def close_report(report_id: int, db: Db):
    find(db, Report, report_id).closed = True
    db.commit()


# --- Commodities and the activity log ------------------------------------------------------------------------


@router.get("/commodities", response_model=list[CommodityOut])
def commodities(db: Db):
    return db.scalars(select(Commodity).order_by(Commodity.name)).all()


def save_commodity(db: Db, item: Commodity, data: CommodityIn) -> Commodity:
    for name in [data.name, *data.names.values(), *data.aliases]:
        other = commodity_for(db, name)
        if other is not None and other.id != item.id:
            raise HTTPException(409, f'"{name}" already belongs to {other.name}')
    for key, value in data.model_dump().items():
        setattr(item, key, value)
    db.add(item)
    db.flush()
    relink(db)
    db.commit()
    return item


@router.post("/commodities", response_model=CommodityOut, status_code=201)
def add_commodity(data: CommodityIn, db: Db):
    return save_commodity(db, Commodity(), data)


@router.put("/commodities/{commodity_id}", response_model=CommodityOut)
def edit_commodity(commodity_id: int, data: CommodityIn, db: Db):
    return save_commodity(db, find(db, Commodity, commodity_id), data)


@router.delete("/commodities/{commodity_id}", status_code=204)
def remove_commodity(commodity_id: int, db: Db):
    """For a crop added by mistake. One that records use stays: they would lose their crop, or be deleted with it."""
    item = find(db, Commodity, commodity_id)
    used = sum(
        db.scalar(select(func.count()).select_from(model).where(model.commodity_id == commodity_id))
        for model in (Product, Listing, Requirement, Deal, Price, MemberProduce, Estimate, Opportunity, Cluster)
    )
    if used:
        raise HTTPException(409, f"{item.name} is used in {used} {'record' if used == 1 else 'records'}, so it cannot be deleted. You can rename it instead")
    db.delete(item)
    db.commit()


def plain(db: Db, action: str) -> str:
    """Older entries hold only the address that was called, such as "PUT users/1"."""
    method, _, path = action.partition(" ")
    return describe(db, method, path, {}) if method in ("POST", "PUT", "DELETE") else action


@router.get("/activity")
def activity(db: Db):
    rows = db.scalars(select(AuditLog).order_by(AuditLog.id.desc()).limit(300))
    return [{"id": a.id, "who": a.user.name if a.user else None, "action": plain(db, a.action), "at": a.at} for a in rows]
