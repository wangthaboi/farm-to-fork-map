"""Sign-up, sign-in (via Supabase Auth), and what producers and buyers do for themselves."""

import logging
from typing import Annotated

import httpx
from fastapi import APIRouter, BackgroundTasks, Cookie, File, Form, HTTPException, Request, Response, UploadFile
from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError

from app import config, supabase_auth
from app.auth import (
    ACCESS_COOKIE, Db, SignedIn, Visitor, clear_auth_cookies, limiter, set_auth_cookies, sync_user_from_claims,
)
from app.jobs.alerts import admins, notify
from app.models import Alert, Deal, Facility, FacilityUse, Listing, Message, Photo, Profile, User, today
from app.permissions import ensure_can, is_self_register_allowed, permissions_for
from app.schemas import (
    DealIn, FacilityOut, ForgotPasswordIn, LoginIn, MeOut, MeUpdate, OwnerProfileOut, PhotoOut, ProfileIn, RegisterIn, UsedIn, UserOut, no_contacts,
)
from app.services import apply_profile, delete_photo_file, find, request_review, save_photo
from app.understand import commodity_for

router = APIRouter(prefix="/api")
log = logging.getLogger(__name__)


def _recaptcha_configured() -> bool:
    secret = (config.RECAPTCHA_SECRET_KEY or "").strip()
    return bool(secret) and "<" not in secret and ">" not in secret


def verify_recaptcha(token: str | None, remote_ip: str | None = None) -> None:
    """Verify Google reCAPTCHA v2 token server-side when RECAPTCHA_SECRET_KEY is configured."""
    if not _recaptcha_configured():
        return
    if not token or not token.strip():
        raise HTTPException(400, "Please complete the reCAPTCHA check")
    form = {"secret": config.RECAPTCHA_SECRET_KEY.strip(), "response": token.strip()}
    if remote_ip:
        form["remoteip"] = remote_ip
    try:
        resp = httpx.post("https://www.google.com/recaptcha/api/siteverify", data=form, timeout=10)
        data = resp.json() if 200 <= resp.status_code < 300 else {}
    except (httpx.HTTPError, ValueError) as err:
        log.warning("reCAPTCHA verification failed: %s", type(err).__name__)
        raise HTTPException(503, "Could not verify reCAPTCHA. Please try again.") from err
    if not data.get("success"):
        raise HTTPException(400, "reCAPTCHA verification failed. Please try again.")


def _me_out(db: Db, user: User, *, verification_required: bool = False) -> dict:
    return MeOut.model_validate(user).model_dump() | {
        "permissions": permissions_for(db, user.role),
        "verification_required": verification_required,
    }


@router.post("/register", response_model=MeOut, status_code=201)
@limiter.limit("5/minute")
def register(request: Request, response: Response, data: RegisterIn, db: Db):
    role_slug = data.role.strip().lower()
    if role_slug == "admin" or not is_self_register_allowed(db, role_slug):
        raise HTTPException(403, "This role cannot self-register")
    verify_recaptcha(data.recaptcha_token, request.client.host if request.client else None)
    email = data.email.strip().lower()
    if db.scalar(select(User.id).where(User.email == email)):
        raise HTTPException(409, "An account with that email already exists")
    meta = {"name": data.name}
    if data.first_name:
        meta["first_name"] = data.first_name
    if data.middle_name:
        meta["middle_name"] = data.middle_name
    if data.last_name:
        meta["last_name"] = data.last_name
    try:
        session = supabase_auth.sign_up(email, data.password, meta, redirect_to=f"{config.SITE_URL}/account")
    except supabase_auth.AuthConflictError as err:
        raise HTTPException(409, str(err)) from err
    except supabase_auth.AuthInvalidError as err:
        raise HTTPException(422, str(err)) from err
    except supabase_auth.AuthUnavailableError as err:
        raise HTTPException(503, str(err)) from err

    auth_id = str((session.get("user") or {}).get("id") or "").strip() or None
    user = User(
        auth_user_id=auth_id,
        email=email,
        name=data.name,
        role=role_slug,
        organisation=data.organisation,
        phone=data.phone,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(409, "An account with that email already exists") from error
    has_session = bool(session.get("access_token"))
    if has_session:
        set_auth_cookies(response, session)
    return _me_out(db, user, verification_required=not has_session)


@router.post("/login", response_model=MeOut)
@limiter.limit("10/minute")
def login(request: Request, response: Response, data: LoginIn, db: Db):
    email = data.email.strip().lower()
    try:
        session = supabase_auth.sign_in(email, data.password)
        claims = supabase_auth.verify_jwt(session["access_token"])
    except supabase_auth.AuthInvalidError as err:
        raise HTTPException(401, "Wrong email or password") from err
    except supabase_auth.AuthUnavailableError as err:
        raise HTTPException(503, str(err)) from err

    user = sync_user_from_claims(db, claims)
    if user is None:
        raise HTTPException(401, "Wrong email or password")
    set_auth_cookies(response, session)
    return _me_out(db, user)


@router.post("/logout", status_code=204)
def logout(
    response: Response,
    access_token: Annotated[str | None, Cookie(alias=ACCESS_COOKIE)] = None,
):
    if access_token:
        supabase_auth.sign_out(access_token)
    clear_auth_cookies(response)


@router.post("/forgot-password", status_code=204)
@limiter.limit("5/minute")
def forgot_password(request: Request, data: ForgotPasswordIn):
    try:
        supabase_auth.recover_password(data.email.strip().lower(), f"{config.SITE_URL}/account")
    except supabase_auth.AuthUnavailableError as err:
        raise HTTPException(503, str(err)) from err


@router.get("/me", response_model=MeOut | None)
def me(db: Db, user: Visitor):
    return _me_out(db, user) if user else None


@router.put("/me", response_model=UserOut)
def update_me(data: MeUpdate, db: Db, user: SignedIn):
    if data.sms_alerts and not data.phone:
        raise HTTPException(422, "Add a phone number to get SMS alerts")
    for key, value in data.model_dump().items():
        setattr(user, key, value)
    db.commit()
    return user


# --- A producer's own profiles ------------------------------------------------------------------


def own_profile(db: Db, user: User, profile_id: int) -> Profile:
    profile = find(db, Profile, profile_id)
    if user.role != "admin" and profile.owner_id != user.id:
        raise HTTPException(404, "Profile not found")
    return profile


@router.get("/my/profiles", response_model=list[OwnerProfileOut])
def my_profiles(db: Db, user: SignedIn):
    return db.scalars(select(Profile).where(Profile.owner_id == user.id).order_by(Profile.name)).all()


@router.post("/my/profiles", response_model=OwnerProfileOut, status_code=201)
@limiter.limit("10/hour")
def submit_profile(request: Request, data: ProfileIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    ensure_can(db, user, "profiles", "create")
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
    scope = ensure_can(db, user, "profiles", "edit")
    profile = find(db, Profile, profile_id) if scope == "all" else own_profile(db, user, profile_id)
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


@router.put("/facilities/{facility_id}/used", response_model=FacilityOut)
def update_used(facility_id: int, data: UsedIn, db: Db, user: SignedIn):
    """How full a store or machine is changes often, so it goes live at once. One reading a day is kept for the analysis."""
    scope = ensure_can(db, user, "profiles", "edit")
    facility = find(db, Facility, facility_id)
    if scope != "all":
        own_profile(db, user, facility.profile_id)
    if facility.capacity is not None and data.used > facility.capacity:
        raise HTTPException(422, "This is more than the capacity")
    facility.used, facility.used_on = data.used, today()
    reading = next((r for r in facility.history if r.on_date == facility.used_on), None)
    if reading is None:
        facility.history.append(FacilityUse(on_date=facility.used_on, used=data.used))
    else:
        reading.used = data.used
    db.commit()
    return facility


@router.post("/profiles/{profile_id}/photos", response_model=PhotoOut, status_code=201)
@limiter.limit("60/hour")
async def add_photo(
    request: Request, profile_id: int, db: Db, user: SignedIn,
    file: Annotated[UploadFile, File()], caption: Annotated[str | None, Form()] = None,
):
    is_admin = user.role == "admin"
    scope = "all" if is_admin else ensure_can(db, user, "profiles", "edit")
    profile = find(db, Profile, profile_id) if scope == "all" else own_profile(db, user, profile_id)
    photo = await save_photo(profile, file, caption, approved=is_admin)
    if not is_admin:
        request_review(profile)
    db.commit()
    return photo


@router.delete("/photos/{photo_id}", status_code=204)
def remove_photo(photo_id: int, db: Db, user: SignedIn):
    photo = find(db, Photo, photo_id)
    if user.role != "admin":
        scope = ensure_can(db, user, "profiles", "edit")
        if scope != "all":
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
    ensure_can(db, user, "deals", "create")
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
    ensure_can(db, user, "deals", "view")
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
