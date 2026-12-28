"""Listings, buyer requirements, quotes and the conversation around a deal. The team stands between both sides."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Request, UploadFile
from sqlalchemy import or_, select
from sqlalchemy.orm import contains_eager, selectinload

from app.api.account import buyer_of, deal_out, own_profile
from app.auth import Db, SignedIn, Visitor, limiter
from app.jobs.alerts import admins, notify
from app.models import (
    CustomerReview, Deal, District, Favourite, Invite, Listing, Message, Offer, Profile, Report, Requirement, User,
)
from app.permissions import ensure_can
from app.schemas import (
    CustomerReviewIn, FavouriteIn, ListingIn, MessageIn, OfferIn, OfferOut, OwnerListingOut, PhotoOut, ReportIn, RequirementIn, StockIn,
)
from app.services import PUBLIC_NEED, apply_listing, check_ref, delete_photo_file, find, ratings, request_review, save_photo
from app.understand import commodity_for

router = APIRouter(prefix="/api")


# --- Listings ---------------------------------------------------------------------------------------


def listing_out(listing: Listing, rating: dict | None = None) -> dict:
    p = listing.profile
    return {
        **{key: getattr(listing, key) for key in (
            "id", "name", "variety", "sale", "quantity", "unit", "price", "min_order", "grade", "quality", "packaging", "harvest_date",
            "availability", "pickup", "delivery", "description", "updated_at",
        )},
        "crop": listing.commodity.name if listing.commodity else None,
        "certification": listing.certification if listing.certification_verified else None,
        "photos": [PhotoOut.model_validate(x) for x in listing.photos if x.approved],
        "producer": {
            "id": p.id, "name": p.name, "type": p.type, "verified": p.verified_on is not None, "village": p.village,
            "district_id": p.district_id, "district": p.district.name, "state": p.district.state, "rating": rating,
        },
    }


def live_listings():
    return (
        select(Listing).join(Listing.profile).where(Listing.status == "published", Profile.status == "published")
        .options(contains_eager(Listing.profile).selectinload(Profile.district), selectinload(Listing.commodity), selectinload(Listing.photos))
        .order_by(Listing.availability == "sold_out", Listing.updated_at.desc())
    )


@router.get("/listings")
def listings(db: Db):
    # shortcut: the page filters this full list in the browser, fine to a few thousand listings; page on the server beyond that.
    stars = ratings(db)
    return [listing_out(x, stars.get(x.profile_id)) for x in db.scalars(live_listings())]


@router.get("/listings/{listing_id}")
def listing(listing_id: int, db: Db):
    item = db.scalar(live_listings().where(Listing.id == listing_id))
    if item is None:
        raise HTTPException(404, "Listing not found")
    return listing_out(item, ratings(db).get(item.profile_id))


def own_listing(db: Db, user: User, listing_id: int) -> Listing:
    item = find(db, Listing, listing_id)
    if user.role != "admin" and item.profile.owner_id != user.id:
        raise HTTPException(404, "Listing not found")
    return item


@router.get("/my/listings", response_model=list[OwnerListingOut])
def my_listings(db: Db, user: SignedIn):
    return db.scalars(select(Listing).join(Profile).where(Profile.owner_id == user.id).order_by(Listing.updated_at.desc())).all()


@router.post("/listings", response_model=OwnerListingOut, status_code=201)
@limiter.limit("30/hour")
def add_listing(request: Request, data: ListingIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    team = user.role == "admin"
    scope = "all" if team else ensure_can(db, user, "listings", "create")
    item = Listing(profile=find(db, Profile, data.profile_id) if scope == "all" else own_profile(db, user, data.profile_id))
    apply_listing(db, item, data)
    item.status = "published" if team else "pending"
    db.add(item)
    if not team:
        request_review(item)
        notify(db, tasks, admins(db), f"New listing to review: {item.name}", f"{item.profile.name} wants to sell {item.name}.")
    db.commit()
    return item


@router.put("/listings/{listing_id}", response_model=OwnerListingOut)
@limiter.limit("60/hour")
def edit_listing(request: Request, listing_id: int, data: ListingIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    scope = ensure_can(db, user, "listings", "edit")
    item = find(db, Listing, listing_id) if scope == "all" else own_listing(db, user, listing_id)
    if data.profile_id != item.profile_id:
        raise HTTPException(422, "A listing stays with its producer")
    if user.role == "admin":
        if item.review_token:
            raise HTTPException(409, "This listing is waiting for review. Approve or reject it first")
        apply_listing(db, item, data)
        db.commit()
        return item
    if item.status == "published":
        # The approved version stays public; the edit waits in "submission".
        item.submission = data.model_dump(mode="json")
    else:
        apply_listing(db, item, data)
        item.status = "pending"
    item.review_note = None
    request_review(item)
    notify(db, tasks, admins(db), f"Listing edit to review: {item.name}", f"{item.profile.name} edited {item.name}.")
    db.commit()
    return item


@router.put("/listings/{listing_id}/stock", response_model=OwnerListingOut)
def update_stock(listing_id: int, data: StockIn, db: Db, user: SignedIn):
    """How much is left changes often, so it goes live at once."""
    scope = ensure_can(db, user, "listings", "edit")
    item = find(db, Listing, listing_id) if scope == "all" else own_listing(db, user, listing_id)
    changes = data.model_dump()
    if (item.min_order or 0) > data.quantity:
        item.min_order = None
    for key, value in changes.items():
        setattr(item, key, value)
    if item.submission:
        smallest = item.submission["min_order"]
        item.submission = item.submission | changes | {"min_order": None if (smallest or 0) > data.quantity else smallest}
    db.commit()
    return item


@router.delete("/listings/{listing_id}", status_code=204)
def remove_listing(listing_id: int, db: Db, user: SignedIn):
    scope = ensure_can(db, user, "listings", "delete")
    item = find(db, Listing, listing_id) if scope == "all" else own_listing(db, user, listing_id)
    photos = list(item.photos)
    db.delete(item)
    db.commit()
    for photo in photos:
        delete_photo_file(photo)


@router.post("/listings/{listing_id}/photos", response_model=PhotoOut, status_code=201)
@limiter.limit("60/hour")
async def add_listing_photo(
    request: Request, listing_id: int, db: Db, user: SignedIn, file: Annotated[UploadFile, File()], caption: Annotated[str | None, Form()] = None,
):
    scope = ensure_can(db, user, "listings", "edit")
    item = find(db, Listing, listing_id) if scope == "all" else own_listing(db, user, listing_id)
    team = user.role == "admin"
    photo = await save_photo(item, file, caption, approved=team)
    photo.profile_id = item.profile_id
    if not team:
        request_review(item)
    db.commit()
    return photo


# --- Buyer requirements and quotes ------------------------------------------------------------------------


def requirement_out(r: Requirement) -> dict:
    """What producers see. A person's own name is never shown; a business is shown by its organisation."""
    return {
        **{key: getattr(r, key) for key in (
            "id", "status", "product", "quantity", "unit", "quality", "target_price", "delivery_place", "frequency", "needed_by", "details",
            "invited_only",
        )},
        "crop": r.commodity.name if r.commodity else None,
        "district_id": r.district_id, "district": r.district.name if r.district else None,
        "buyer": r.buyer.organisation if r.buyer.role == "business" else None, "buyer_type": r.buyer.role,
    }


def offer_out(offer: Offer, stars: dict) -> dict:
    p = offer.profile
    return OfferOut.model_validate(offer).model_dump() | {
        "profile_id": p.id, "producer": p.name, "type": p.type, "verified": p.verified_on is not None, "district": p.district.name,
        "rating": stars.get(p.id),
    }




@router.get("/requirements")
def requirements(db: Db):
    rows = db.scalars(select(Requirement).where(PUBLIC_NEED).order_by(Requirement.id.desc()).limit(500))
    return [requirement_out(r) for r in rows]


@router.get("/my/requirements")
def my_requirements(db: Db, user: SignedIn):
    """The buyer's own requirements, with the quotes the team has shared, cheapest first."""
    stars = ratings(db)
    return [
        requirement_out(r) | {
            "review_note": r.review_note, "invited": [i.profile.name for i in r.invites],
            "offers": [offer_out(o, stars) for o in r.offers if o.status in ("shared", "accepted", "declined")],
        }
        for r in db.scalars(select(Requirement).where(Requirement.buyer_id == user.id).order_by(Requirement.id.desc()))
    ]


@router.post("/requirements", status_code=201)
@limiter.limit("20/hour")
def add_requirement(request: Request, data: RequirementIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    ensure_can(db, user, "requirements", "create")
    check_ref(db, District, data.district_id)
    invited = list(db.scalars(select(Profile).where(Profile.id.in_(data.invite), Profile.status == "published")))
    if len(invited) != len(set(data.invite)):
        raise HTTPException(422, "One of the producers you chose is no longer on the site")
    item = Requirement(
        **data.model_dump(exclude={"invite"}), buyer=user, commodity=commodity_for(db, data.product), invited_only=bool(invited),
        invites=[Invite(profile=p) for p in invited],
    )
    db.add(item)
    notify(db, tasks, admins(db), f"New requirement to review: {item.product}", f"A buyer needs {item.quantity:.12g} {item.unit} of {item.product}.")
    db.commit()
    return requirement_out(item)


def own_requirement(db: Db, user: User, requirement_id: int) -> Requirement:
    item = find(db, Requirement, requirement_id)
    if item.buyer_id != user.id:
        raise HTTPException(404, "Requirement not found")
    return item


@router.post("/requirements/{requirement_id}/close", status_code=204)
def close_requirement(requirement_id: int, db: Db, user: SignedIn):
    scope = ensure_can(db, user, "requirements", "edit")
    item = find(db, Requirement, requirement_id) if scope == "all" else own_requirement(db, user, requirement_id)
    item.status = "closed"
    db.commit()


@router.get("/my/demand")
def my_demand(db: Db, user: SignedIn):
    """For a producer: requirements sent to them, and open ones for crops they grow, with their own quote if they gave one."""
    mine = db.scalars(select(Profile).where(Profile.owner_id == user.id, Profile.status == "published")).all()
    ids = {p.id for p in mine}
    crops = {x.commodity_id for p in mine for x in p.products} | set(db.scalars(select(Listing.commodity_id).where(Listing.profile_id.in_(ids), Listing.status == "published")))
    rows = db.scalars(
        select(Requirement)
        .where(Requirement.status == "open", or_(
            Requirement.invites.any(Invite.profile_id.in_(ids)),
            Requirement.invited_only.is_(False) & Requirement.commodity_id.in_(crops - {None}),
            Requirement.offers.any(Offer.profile_id.in_(ids)),
        ))
        .order_by(Requirement.id.desc())
    )
    return [
        requirement_out(r) | {
            "asked_you": any(i.profile_id in ids for i in r.invites),
            "my_offers": [OfferOut.model_validate(o).model_dump() | {"profile_id": o.profile_id} for o in r.offers if o.profile_id in ids],
        }
        for r in rows
    ]


@router.post("/requirements/{requirement_id}/offers", status_code=201, response_model=OfferOut)
@limiter.limit("30/hour")
def make_offer(request: Request, requirement_id: int, data: OfferIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    ensure_can(db, user, "offers", "create")
    need = find(db, Requirement, requirement_id)
    profile = own_profile(db, user, data.profile_id)
    if need.status != "open" or (need.invited_only and profile.id not in [i.profile_id for i in need.invites]):
        raise HTTPException(404, "Requirement not found")
    if profile.status != "published":
        raise HTTPException(409, "Your profile must be approved before you can send a quote")
    if need.buyer_id == user.id:
        raise HTTPException(409, "You cannot quote for your own request")
    offer = next((o for o in need.offers if o.profile_id == profile.id), None)
    if offer and offer.status in ("accepted", "declined"):
        raise HTTPException(409, "The buyer has already answered your quote")
    if offer is None:
        offer = Offer(profile=profile)
        need.offers.append(offer)
    for key, value in data.model_dump(exclude={"profile_id"}).items():
        setattr(offer, key, value)
    # A changed quote is checked again before the buyer sees it.
    offer.status = "pending"
    notify(db, tasks, admins(db), f"New quote to check: {need.product}", f"{profile.name} quoted for {data.quantity:.12g} {need.unit} of {need.product}.")
    db.commit()
    return offer


def shared_offer(db: Db, user: User, offer_id: int) -> Offer:
    offer = find(db, Offer, offer_id)
    if offer.requirement.buyer_id != user.id or offer.status == "pending":
        raise HTTPException(404, "Offer not found")
    if offer.status != "shared":
        raise HTTPException(409, "You have already answered this quote")
    return offer


@router.post("/offers/{offer_id}/accept", status_code=201)
def accept_offer(offer_id: int, db: Db, user: SignedIn, tasks: BackgroundTasks):
    """Starts an order for the team to confirm. It is not a sale until it is delivered."""
    ensure_can(db, user, "deals", "create")
    offer = shared_offer(db, user, offer_id)
    need = offer.requirement
    offer.status = "accepted"
    deal = Deal(
        **buyer_of(user), profile=offer.profile, product=need.product, commodity_id=need.commodity_id, requirement_id=need.id,
        quantity=offer.quantity, unit=need.unit, offer_price=offer.price, delivery_place=need.delivery_place,
        fulfilment="delivery" if offer.delivery else "pickup",
    )
    db.add(deal)
    if sum(o.quantity for o in need.offers if o.status == "accepted") >= need.quantity:
        need.status = "closed"
    notify(db, tasks, [*admins(db), offer.profile.owner], f"Quote accepted: {need.product}", f"The buyer accepted {offer.profile.name}'s quote. Our team will confirm the order.")
    db.commit()
    return deal_out(deal)


@router.post("/offers/{offer_id}/decline", status_code=204)
def decline_offer(offer_id: int, db: Db, user: SignedIn, tasks: BackgroundTasks):
    offer = shared_offer(db, user, offer_id)
    offer.status = "declined"
    notify(db, tasks, [offer.profile.owner], f"Quote not accepted: {offer.requirement.product}", "The buyer chose not to accept your quote this time.")
    db.commit()


# --- Messages and reviews of a deal ------------------------------------------------------------------------


def review_out(review: CustomerReview) -> dict:
    return {"rating": review.rating, "comment": review.comment, "status": review.status}


def deal_side(db: Db, user: User, deal_id: int) -> tuple[Deal, str]:
    deal = find(db, Deal, deal_id)
    if deal.buyer_id == user.id:
        return deal, "buyer"
    if deal.profile.owner_id == user.id:
        return deal, "producer"
    raise HTTPException(404, "Deal not found")


def conversation(deal: Deal, side: str) -> list[dict]:
    """Your own words, what the team wrote to you, and what the team passed on from the other side."""
    seen = []
    for m in deal.messages:
        if m.sender == side or getattr(m, f"to_{side}"):
            other = m.sender not in (side, "team")
            seen.append({
                "id": m.id, "from": "you" if m.sender == side else m.sender, "body": (m.shared_body or m.body) if other else m.body, "price": m.price,
                "quantity": m.quantity, "passed_on": m.to_producer if side == "buyer" else m.to_buyer, "created_at": m.created_at,
            })
    return seen


@router.get("/deals/{deal_id}")
def one_deal(deal_id: int, db: Db, user: SignedIn):
    ensure_can(db, user, "deals", "view")
    deal, side = deal_side(db, user, deal_id)
    return deal_out(deal, side) | {
        "side": side, "messages": conversation(deal, side),
        # The producer sees a review only on the site, once the team has checked it.
        "review": review_out(deal.review) if deal.review and side == "buyer" else None,
    }


@router.post("/deals/{deal_id}/messages", status_code=201)
@limiter.limit("60/hour")
def send_message(request: Request, deal_id: int, data: MessageIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    ensure_can(db, user, "deals", "edit")
    deal, side = deal_side(db, user, deal_id)
    if deal.status == "cancelled":
        raise HTTPException(409, "This enquiry was cancelled")
    deal.messages.append(Message(sender=side, **data.model_dump()))
    notify(db, tasks, admins(db), f"Message to pass on: {deal.product}", f"The {side} wrote about {deal.product} from {deal.profile.name}.")
    db.commit()
    return conversation(deal, side)


@router.post("/deals/{deal_id}/review", status_code=201)
def review_deal(deal_id: int, data: CustomerReviewIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    ensure_can(db, user, "reviews", "create")
    deal, side = deal_side(db, user, deal_id)
    if side != "buyer" or deal.status != "delivered":
        raise HTTPException(409, "You can review an order after it is delivered")
    if deal.review:
        raise HTTPException(409, "You have already reviewed this order")
    deal.review = CustomerReview(profile_id=deal.profile_id, **data.model_dump())
    notify(db, tasks, admins(db), f"Review to check: {deal.profile.name}", f"A buyer gave {data.rating} of 5.")
    db.commit()
    return review_out(deal.review)


@router.get("/profiles/{profile_id}/reviews")
def profile_reviews(profile_id: int, db: Db):
    rows = db.scalars(
        select(CustomerReview).where(CustomerReview.profile_id == profile_id, CustomerReview.status == "published").order_by(CustomerReview.id.desc()).limit(50)
    )
    return [{"id": r.id, "rating": r.rating, "comment": r.comment, "product": r.deal.product, "on": r.created_at} for r in rows]


# --- Saved items and reports --------------------------------------------------------------------------------


@router.get("/my/favourites")
def favourites(db: Db, user: SignedIn):
    rows = db.scalars(select(Favourite).where(Favourite.user_id == user.id)).all()
    ids = [f.profile_id for f in rows if f.profile_id]
    producers = db.scalars(select(Profile).where(Profile.id.in_(ids), Profile.status == "published").order_by(Profile.name))
    return {
        "profiles": [{"id": p.id, "name": p.name, "type": p.type, "district": p.district.name, "verified": p.verified_on is not None} for p in producers],
        "listings": [listing_out(x) for x in db.scalars(live_listings().where(Listing.id.in_([f.listing_id for f in rows if f.listing_id])))],
    }


@router.put("/my/favourites", status_code=204)
def save_favourite(data: FavouriteIn, db: Db, user: SignedIn):
    ensure_can(db, user, "favourites", "create" if data.saved else "delete")
    find(db, Profile if data.profile_id else Listing, data.profile_id or data.listing_id)
    saved = db.scalars(select(Favourite).where(
        Favourite.user_id == user.id, Favourite.profile_id == data.profile_id, Favourite.listing_id == data.listing_id,
    )).all()
    if data.saved and not saved:
        db.add(Favourite(user_id=user.id, profile_id=data.profile_id, listing_id=data.listing_id))
    if not data.saved:
        for item in saved:
            db.delete(item)
    db.commit()


@router.post("/reports", status_code=204)
@limiter.limit("5/hour")
def report(request: Request, data: ReportIn, db: Db, user: Visitor, tasks: BackgroundTasks):
    item = find(db, Profile if data.profile_id else Listing, data.profile_id or data.listing_id)
    if item.status != "published":
        raise HTTPException(404, f"{type(item).__name__} not found")
    db.add(Report(**data.model_dump()))
    notify(db, tasks, admins(db), f"Reported: {item.name}", f"Someone reported {item.name}: {data.reason.replace('_', ' ')}.")
    db.commit()
