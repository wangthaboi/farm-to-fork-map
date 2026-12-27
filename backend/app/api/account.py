"""Sign-up, sign-in, and what producers and buyers do for themselves."""

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, Request, Response, UploadFile
from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError

from app.auth import COOKIE, Db, SignedIn, Visitor, check_password, end_sessions, hash_password, limiter, start_session
from app.jobs.alerts import admins, notify
from app.models import Alert, Deal, Listing, Message, Photo, Profile, User
from app.schemas import (
    DealIn, LoginIn, MeUpdate, OwnerProfileOut, PasswordChange, PhotoOut, ProfileIn, RegisterIn, UserOut, no_contacts,
)
from app.services import apply_profile, delete_photo_file, find, request_review, save_photo
from app.understand import commodity_for

router = APIRouter(prefix="/api")


@router.post("/register", response_model=UserOut, status_code=201)
@limiter.limit("5/minute")
def register(request: Request, response: Response, data: RegisterIn, db: Db):
    user = User(**data.model_dump(exclude={"password"}), password_hash=hash_password(data.password))
    db.add(user)
    try:
        db.commit()
    except IntegrityError as error:
        raise HTTPException(409, "An account with that email already exists") from error
    start_session(db, user, response)
    return user


@router.post("/login", response_model=UserOut)
@limiter.limit("10/minute")
def login(request: Request, response: Response, data: LoginIn, db: Db):
    user = db.scalar(select(User).where(User.email == data.email.strip().lower()))
    if not check_password(data.password, user.password_hash if user else None) or not user.active:
        raise HTTPException(401, "Wrong email or password")
    start_session(db, user, response)
    return user


@router.post("/logout", status_code=204)
def logout(response: Response, db: Db, user: Visitor):
    if user:
        end_sessions(db, user)
        db.commit()
    response.delete_cookie(COOKIE)


@router.get("/me", response_model=UserOut | None)
def me(user: Visitor):
    return user


@router.put("/me", response_model=UserOut)
def update_me(data: MeUpdate, db: Db, user: SignedIn):
    if data.sms_alerts and not data.phone:
        raise HTTPException(422, "Add a phone number to get SMS alerts")
    for key, value in data.model_dump().items():
        setattr(user, key, value)
    db.commit()
    return user


@router.post("/me/password", status_code=204)
@limiter.limit("5/minute")
def change_password(request: Request, response: Response, data: PasswordChange, db: Db, user: SignedIn):
    if not check_password(data.current, user.password_hash):
        raise HTTPException(403, "Your current password is not correct")
    user.password_hash = hash_password(data.new)
    end_sessions(db, user)
    start_session(db, user, response)


# --- A producer's own profiles ------------------------------------------------------------------


def own_profile(db: Db, user: User, profile_id: int) -> Profile:
    profile = find(db, Profile, profile_id)
    if profile.owner_id != user.id:
        raise HTTPException(404, "Profile not found")
    return profile


@router.get("/my/profiles", response_model=list[OwnerProfileOut])
def my_profiles(db: Db, user: SignedIn):
    return db.scalars(select(Profile).where(Profile.owner_id == user.id).order_by(Profile.name)).all()


@router.post("/my/profiles", response_model=OwnerProfileOut, status_code=201)
@limiter.limit("10/hour")
def submit_profile(request: Request, data: ProfileIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    if user.role not in ("producer", "business"):
        raise HTTPException(403, "Only producer and business accounts can add a profile")
    profile = Profile(owner_id=user.id, status="pending")
    apply_profile(db, profile, data)
    request_review(profile)
    db.add(profile)
    notify(db, tasks, admins(db), f"New profile to review: {profile.name}", f"{user.name} submitted {profile.name}.")
    db.commit()
    return profile


@router.put("/my/profiles/{profile_id}", response_model=OwnerProfileOut)
@limiter.limit("30/hour")
def edit_profile(request: Request, profile_id: int, data: ProfileIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    profile = own_profile(db, user, profile_id)
    if profile.status == "published":
        # The approved version stays public; the edit waits in "submission".
        profile.submission = data.model_dump(mode="json")
    else:
        apply_profile(db, profile, data)
        profile.status = "pending"
    profile.review_note = None
    request_review(profile)
    notify(db, tasks, admins(db), f"Profile edit to review: {profile.name}", f"{user.name} edited {profile.name}.")
    db.commit()
    return profile


@router.post("/profiles/{profile_id}/photos", response_model=PhotoOut, status_code=201)
@limiter.limit("60/hour")
async def add_photo(
    request: Request, profile_id: int, db: Db, user: SignedIn,
    file: Annotated[UploadFile, File()], caption: Annotated[str | None, Form()] = None,
):
    is_admin = user.role == "admin"
    profile = find(db, Profile, profile_id) if is_admin else own_profile(db, user, profile_id)
    photo = await save_photo(profile, file, caption, approved=is_admin)
    if not is_admin:
        request_review(profile)
    db.commit()
    return photo


@router.delete("/photos/{photo_id}", status_code=204)
def remove_photo(photo_id: int, db: Db, user: SignedIn):
    photo = find(db, Photo, photo_id)
    if user.role != "admin":
        own_profile(db, user, photo.profile_id)
    db.delete(photo)
    db.commit()
    delete_photo_file(photo)


# --- Enquiries and deals ------------------------------------------------------------------------


def buyer_of(user: User) -> dict:
    """The buyer as an order keeps them: later changes to the account do not change the order."""
    return {
        "buyer_id": user.id, "buyer_name": user.organisation or user.name, "buyer_type": "business" if user.role == "admin" else user.role,
        "buyer_phone": user.phone, "buyer_email": user.email,
    }


def deal_out(deal: Deal, side: str = "buyer") -> dict:
    """What each side sees. No contacts and no admin notes; the producer gets the buyer's words only once the team passes them on."""
    trip = deal.trips[-1] if deal.trips else None
    return {
        "id": deal.id, "profile_id": deal.profile_id, "profile_name": deal.profile.name, "buyer_name": deal.buyer_name,
        "buyer_type": deal.buyer_type, "product": deal.product, "quantity": deal.quantity, "unit": deal.unit,
        "offer_price": deal.offer_price, "delivery_place": deal.delivery_place, "message": deal.message if side == "buyer" else None,
        "fulfilment": deal.fulfilment, "status": deal.status, "final_quantity": deal.final_quantity, "final_price": deal.final_price,
        "created_at": deal.created_at, "agreed_at": deal.agreed_at, "delivered_at": deal.delivered_at,
        "tracking": None if trip is None else "ended" if trip.ended_at else "live" if trip.started_at else "waiting",
    }


@router.post("/deals", status_code=201)
@limiter.limit("20/hour")
def enquire(request: Request, data: DealIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    profile = find(db, Profile, data.profile_id)
    if profile.status != "published":
        raise HTTPException(404, "Profile not found")
    if profile.owner_id == user.id:  # Would inflate demand, and let a producer review themselves.
        raise HTTPException(409, "You cannot order from yourself")
    if data.listing_id is not None:
        listing = find(db, Listing, data.listing_id)
        if listing.profile_id != profile.id or listing.status != "published":
            raise HTTPException(404, "Listing not found")
        if listing.availability == "sold_out" or data.quantity > listing.quantity:
            raise HTTPException(409, f"Only {0 if listing.availability == 'sold_out' else listing.quantity:.12g} {listing.unit} is available")
        if listing.min_order and data.quantity < listing.min_order:
            raise HTTPException(422, f"The smallest order is {listing.min_order:.12g} {listing.unit}")
        if data.fulfilment and not getattr(listing, data.fulfilment):
            raise HTTPException(422, "This producer does not offer that")
        data.product, data.unit = listing.name, listing.unit
    elif data.product not in [p.name for p in profile.products]:  # Typed by the buyer, and the producer reads it at once.
        try:
            no_contacts(data.product)
        except ValueError as error:
            raise HTTPException(422, str(error)) from error
    deal = Deal(
        **data.model_dump(), **buyer_of(user), commodity=commodity_for(db, data.product), profile=profile,
    )
    if data.message:
        deal.messages.append(Message(sender="buyer", body=data.message, price=data.offer_price))
    db.add(deal)
    notify(
        db, tasks, [*admins(db), profile.owner], f"New enquiry for {profile.name}",
        f"{deal.buyer_name} asked for {deal.quantity:.12g} {deal.unit} of {deal.product}.",
    )
    db.commit()
    return deal_out(deal)


@router.get("/my/deals")
def my_deals(db: Db, user: SignedIn):
    rows = db.scalars(
        select(Deal).join(Profile).where(or_(Deal.buyer_id == user.id, Profile.owner_id == user.id)).order_by(Deal.id.desc())
    )
    sides = [(d, "buyer" if d.buyer_id == user.id else "producer") for d in rows]
    return [deal_out(d, side) | {"side": side} for d, side in sides]


# --- Notices on the site -------------------------------------------------------------------------------


@router.get("/my/notices")
def notices(db: Db, user: SignedIn):
    rows = db.scalars(select(Alert).where(Alert.user_id == user.id, Alert.channel == "site").order_by(Alert.id.desc()).limit(30))
    return [{"id": a.id, "subject": a.subject, "body": a.body, "new": a.status == "new", "created_at": a.created_at} for a in rows]


@router.post("/my/notices/read", status_code=204)
def read_notices(db: Db, user: SignedIn):
    db.execute(update(Alert).where(Alert.user_id == user.id, Alert.channel == "site").values(status="read"))
    db.commit()
