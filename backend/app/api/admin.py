"""The team's area. Every route here requires an administrator."""

import json
import secrets
from datetime import timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, Response, UploadFile
from pydantic import BaseModel
from sqlalchemy import distinct, func, select

from app import config, supabase_auth
from app.api.account import deal_out
from app.api.trips import new_trip_expiry
from app.assistant import assistant_provider, used_today
from app.auth import Db, SignedIn, admin_only, token_digest
from app.jobs import csv_import, mandi
from app.jobs.alerts import notify
from app.models import (
    Alert, AssistantUsage, Commodity, Deal, District, Driver, Estimate, Knowledge, Opportunity, Photo, Price, Profile, Role, RolePermission, Route, SoilTest, Trip, User, now,
)
from app.permissions import RESOURCES
from app.schemas import (
    AdminDealIn, AdminDriverOut, AdminOpportunityOut, AdminProfileIn, DealUpdate, DriverIn, EstimateIn, EstimateOut, KnowledgeIn, KnowledgeOut, OpportunityIn,
    OwnerProfileOut, PriceIn, PriceOut, ProfileIn, Review, RoleOut, RolePermissionIn, RouteIn, SoilIn, SoilOut, UserOut,
)
from app.services import apply_profile, apply_route, check_ref, decide_review, delete_photo_file, find, relink, route_out, save_setting, setting
from app.understand import commodity_for

router = APIRouter(prefix="/api/admin", dependencies=[Depends(admin_only)])
MAX_CSV_BYTES = 2 * 1024 * 1024


# --- Profiles -------------------------------------------------------------------------------------


@router.get("/profiles")
def profiles(db: Db):
    rows = db.scalars(select(Profile).order_by(Profile.review_token.is_(None), Profile.updated_at.desc()))
    return [
        {"id": p.id, "name": p.name, "type": p.type, "status": p.status, "district": p.district.name,
         "state": p.district.state, "lat": p.lat, "lng": p.lng, "approximate": p.location_approximate,
         "needs_review": p.review_token is not None, "owner": p.owner.name if p.owner else None}
        for p in rows
    ]


@router.get("/profiles/{profile_id}", response_model=OwnerProfileOut)
def get_profile(profile_id: int, db: Db):
    return find(db, Profile, profile_id)


@router.post("/profiles", response_model=OwnerProfileOut, status_code=201)
def create_profile(data: AdminProfileIn, db: Db):
    check_ref(db, User, data.owner_id)
    profile = Profile()
    apply_profile(db, profile, data)
    db.add(profile)
    db.commit()
    return profile


@router.put("/profiles/{profile_id}", response_model=OwnerProfileOut)
def update_profile(profile_id: int, data: AdminProfileIn, db: Db):
    profile = find(db, Profile, profile_id)
    check_ref(db, User, data.owner_id)
    if profile.review_token and data.status != profile.status:
        raise HTTPException(409, "This profile is waiting for review. Approve or reject it first")
    apply_profile(db, profile, data)
    db.commit()
    return profile


@router.delete("/profiles/{profile_id}", status_code=204)
def delete_profile(profile_id: int, db: Db):
    profile = find(db, Profile, profile_id)
    # Includes the photos of this producer's listings, which are deleted with it.
    photos = db.scalars(select(Photo).where(Photo.profile_id == profile_id)).all()
    if db.scalar(select(Deal.id).where(Deal.profile_id == profile_id).limit(1)):
        raise HTTPException(409, "This profile has deals. Change it to draft to hide it instead")
    db.delete(profile)
    db.commit()
    for photo in photos:
        delete_photo_file(photo)


@router.post("/profiles/{profile_id}/review", response_model=OwnerProfileOut)
def review(profile_id: int, data: Review, db: Db, tasks: BackgroundTasks):
    profile = find(db, Profile, profile_id)
    decide_review(profile, data, lambda waiting: apply_profile(db, profile, ProfileIn(**waiting)))
    result = "approved" if data.approve else "not approved"
    notify(db, tasks, [profile.owner], f"{profile.name} was {result}", data.note or f"Your profile {profile.name} was {result}.")
    db.commit()
    return profile


# --- CSV import -------------------------------------------------------------------------------------


@router.get("/import/template")
def import_template():
    return Response(
        csv_import.template(), media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="profiles-template.csv"'},
    )


@router.post("/import")
async def import_csv(db: Db, file: Annotated[UploadFile, File()], save: bool = False):
    raw = await file.read(MAX_CSV_BYTES + 1)
    if len(raw) > MAX_CSV_BYTES:
        raise HTTPException(413, "CSV files can be up to 2 MB")
    try:
        return csv_import.run(db, raw, save)
    except ValueError as error:
        raise HTTPException(422, str(error)) from error


# --- Supply chain routes ------------------------------------------------------------------------------


@router.get("/routes")
def routes(db: Db):
    return [route_out(r, private=True) for r in db.scalars(select(Route).order_by(Route.id.desc()))]


@router.post("/routes", status_code=201)
def create_route(data: RouteIn, db: Db):
    route = Route()
    apply_route(db, route, data)
    db.add(route)
    db.commit()
    return route_out(route, private=True)


@router.put("/routes/{route_id}")
def update_route(route_id: int, data: RouteIn, db: Db):
    route = find(db, Route, route_id)
    apply_route(db, route, data)
    db.commit()
    return route_out(route, private=True)


@router.delete("/routes/{route_id}", status_code=204)
def delete_route(route_id: int, db: Db):
    db.delete(find(db, Route, route_id))
    db.commit()


# --- Drivers, prices and soil tests ---------------------------------------------------------------------


def simple_records(path: str, model, shape_in, shape_out, order) -> None:
    """List, create, update and delete for records with no rules beyond their own fields."""

    def check(db, data):
        for key, target in (("district_id", District), ("profile_id", Profile), ("commodity_id", Commodity)):
            check_ref(db, target, getattr(data, key, None))

    def finish(db, item):
        if model is Knowledge:
            item.vector = None  # made again from the new text when the assistant next needs it
        if model is Price:
            # The product name decides which crop a price belongs to.
            item.commodity_id = None
            db.flush()
            relink(db)
        db.commit()
        db.refresh(item)
        return item

    def listing(db: Db):
        return db.scalars(select(model).order_by(order).limit(1000)).all()

    def create(data: shape_in, db: Db):
        check(db, data)
        item = model(**data.model_dump())
        db.add(item)
        return finish(db, item)

    def update(item_id: int, data: shape_in, db: Db):
        check(db, data)
        item = find(db, model, item_id)
        for key, value in data.model_dump().items():
            setattr(item, key, value)
        return finish(db, item)

    def remove(item_id: int, db: Db):
        db.delete(find(db, model, item_id))
        db.commit()

    router.add_api_route(f"/{path}", listing, methods=["GET"], response_model=list[shape_out])
    router.add_api_route(f"/{path}", create, methods=["POST"], response_model=shape_out, status_code=201)
    router.add_api_route(f"/{path}/{{item_id}}", update, methods=["PUT"], response_model=shape_out)
    router.add_api_route(f"/{path}/{{item_id}}", remove, methods=["DELETE"], status_code=204)


simple_records("drivers", Driver, DriverIn, AdminDriverOut, Driver.name)
simple_records("prices", Price, PriceIn, PriceOut, Price.on_date.desc())
simple_records("soil", SoilTest, SoilIn, SoilOut, SoilTest.tested_on.desc())
simple_records("estimates", Estimate, EstimateIn, EstimateOut, Estimate.id.desc())
simple_records("opportunities", Opportunity, OpportunityIn, AdminOpportunityOut, Opportunity.updated_at.desc())


# --- Deals and trips --------------------------------------------------------------------------------------


def admin_deal(deal: Deal) -> dict:
    return deal_out(deal) | {
        "buyer_phone": deal.buyer_phone, "buyer_email": deal.buyer_email, "admin_notes": deal.admin_notes,
        "producer_phone": deal.profile.contact_phone, "producer_email": deal.profile.contact_email,
    }


@router.get("/deals")
def deals(db: Db):
    return [admin_deal(d) for d in db.scalars(select(Deal).order_by(Deal.id.desc()).limit(1000))]


@router.post("/deals", status_code=201)
def create_deal(data: AdminDealIn, db: Db):
    deal = Deal(**data.model_dump(exclude={"profile_id"}), profile=find(db, Profile, data.profile_id), commodity=commodity_for(db, data.product))
    db.add(deal)
    db.commit()
    return admin_deal(deal)


@router.put("/deals/{deal_id}")
def update_deal(deal_id: int, data: DealUpdate, db: Db, tasks: BackgroundTasks):
    deal = find(db, Deal, deal_id)
    changed = deal.status != data.status
    for key, value in data.model_dump().items():
        setattr(deal, key, value)
    if data.status in ("agreed", "delivered"):
        deal.agreed_at = deal.agreed_at or now()
    else:
        deal.agreed_at = None
    deal.delivered_at = (deal.delivered_at or now()) if data.status == "delivered" else None
    if data.status in ("delivered", "cancelled"):
        for trip in deal.trips:
            trip.ended_at = trip.ended_at or now()
    if changed:
        notify(
            db, tasks, [deal.buyer, deal.profile.owner], f"Deal update: {deal.product} from {deal.profile.name}",
            f"The deal for {deal.quantity:.12g} {deal.unit} of {deal.product} is now: {deal.status}.",
        )
    db.commit()
    return admin_deal(deal)


class TripIn(BaseModel):
    driver_id: int | None = None


@router.post("/deals/{deal_id}/trip", status_code=201)
def create_trip(deal_id: int, data: TripIn, db: Db):
    """Makes the driver's private link. It is shown once; only its fingerprint is stored."""
    deal = find(db, Deal, deal_id)
    if deal.status != "agreed":
        raise HTTPException(409, "Tracking can start once the deal is agreed")
    check_ref(db, Driver, data.driver_id)
    for trip in deal.trips:
        trip.ended_at = trip.ended_at or now()
    token = secrets.token_urlsafe(24)
    deal.trips.append(Trip(driver_id=data.driver_id, token_hash=token_digest(token), expires_at=new_trip_expiry()))
    db.commit()
    return {"link": f"{config.SITE_URL}/trip/{token}"}


# --- People -----------------------------------------------------------------------------------------------------


@router.get("/users", response_model=list[UserOut])
def users(db: Db):
    return db.scalars(select(User).order_by(User.name)).all()


class UserUpdate(BaseModel):
    active: bool | None = None
    role: str | None = None


@router.put("/users/{user_id}", response_model=UserOut)
def update_user(user_id: int, data: UserUpdate, db: Db, me: SignedIn):
    user = find(db, User, user_id)
    if user.id == me.id and data.active is False:
        raise HTTPException(409, "You cannot switch off your own account")
    if user.id == me.id and data.role is not None and data.role != user.role:
        raise HTTPException(409, "You cannot change your own role")
    if data.active is not None:
        user.active = data.active
    if data.role is not None:
        slug = data.role.strip().lower()
        if db.get(Role, slug) is None:
            raise HTTPException(422, "Unknown role")
        user.role = slug
    db.commit()
    return user


@router.post("/users/{user_id}/password")
def reset_password(user_id: int, db: Db):
    user = find(db, User, user_id)
    try:
        supabase_auth.recover_password(user.email, f"{config.SITE_URL}/account")
    except supabase_auth.AuthUnavailableError as err:
        raise HTTPException(503, str(err)) from err
    return {"sent": True}


# --- Roles & FGAC -----------------------------------------------------------------------------------------------


@router.get("/roles", response_model=list[RoleOut])
def list_roles(db: Db):
    roles = db.scalars(select(Role).order_by(Role.allow_self_register.desc(), Role.slug)).all()
    perms = db.scalars(select(RolePermission).order_by(RolePermission.role_slug, RolePermission.resource)).all()
    by_role: dict[str, list[RolePermission]] = {}
    for p in perms:
        by_role.setdefault(p.role_slug, []).append(p)
    return [
        RoleOut.model_validate(r).model_dump() | {"permissions": by_role.get(r.slug, [])}
        for r in roles
    ]


class RolePermissionsUpdate(BaseModel):
    permissions: list[RolePermissionIn]


@router.put("/roles/{slug}/permissions", response_model=RoleOut)
def update_role_permissions(slug: str, data: RolePermissionsUpdate, db: Db):
    role = db.get(Role, slug.strip().lower())
    if role is None:
        raise HTTPException(404, "Role not found")
    if role.slug == "admin":
        raise HTTPException(400, "Administrator always has full access and cannot be restricted")
    valid = set(RESOURCES)
    existing = {
        p.resource: p
        for p in db.scalars(select(RolePermission).where(RolePermission.role_slug == role.slug)).all()
    }
    for item in data.permissions:
        if item.resource not in valid:
            raise HTTPException(422, f"Unknown resource: {item.resource}")
        row = existing.get(item.resource)
        if row is None:
            row = RolePermission(role_slug=role.slug, resource=item.resource)
            db.add(row)
        row.can_view = item.can_view
        row.can_create = item.can_create
        row.can_edit = item.can_edit
        row.can_delete = item.can_delete
        row.scope = item.scope
    db.commit()
    rows = db.scalars(select(RolePermission).where(RolePermission.role_slug == role.slug).order_by(RolePermission.resource)).all()
    return RoleOut.model_validate(role).model_dump() | {"permissions": rows}


# --- Connections --------------------------------------------------------------------------------------------------


@router.get("/connections")
def connections(db: Db):
    provider = assistant_provider(config.ASK_KISAN_API_URL, config.OPENAI_API_KEY)
    return {
        "look": setting(db, "look") or "green",
        "routing": bool(config.ORS_API_KEY),
        "email": bool(config.SMTP_HOST),
        "mandi_key": bool(config.DATA_GOV_API_KEY),
        "mandi_on": mandi.is_on(db),
        "mandi_last_result": setting(db, "mandi_last_result"),
        "assistant": {"on": provider != "off", "provider": provider, "used": used_today(db), "limit": config.ASSISTANT_DAILY_LIMIT},
        "mapping": [{"id": d.id, "name": d.name, "state": d.state} for d in db.scalars(select(District).where(District.mapping).order_by(District.state, District.name))],
        "alerts": dict(db.execute(select(Alert.status, func.count()).where(Alert.channel != "site").group_by(Alert.status)).all()),
    }


class MandiSwitch(BaseModel):
    on: bool


@router.put("/connections/mandi")
def switch_mandi(data: MandiSwitch, db: Db):
    if data.on and not config.DATA_GOV_API_KEY:
        raise HTTPException(409, "Add DATA_GOV_API_KEY to the settings file first")
    save_setting(db, "mandi_feed", "on" if data.on else "off")
    db.commit()
    return mandi.import_prices(db) if data.on else {"ok": True, "message": "The mandi feed is off"}


class Look(BaseModel):
    look: Literal["green", "paper"]


@router.put("/connections/look", status_code=204)
def choose_look(data: Look, db: Db):
    save_setting(db, "look", data.look)
    db.commit()


class DistrictSwitch(BaseModel):
    mapping: bool


@router.put("/districts/{district_id}", status_code=204)
def switch_district(district_id: int, data: DistrictSwitch, db: Db):
    find(db, District, district_id).mapping = data.mapping
    db.commit()


simple_records("knowledge", Knowledge, KnowledgeIn, KnowledgeOut, Knowledge.id)


@router.post("/knowledge/load")
def load_chatbot_notes(db: Db):
    """Copies the earlier chatbot's content, marked as not checked. Notes already here stay as the team wrote them."""
    have = {tuple(row) for row in db.execute(select(Knowledge.source_table, Knowledge.source_id))}
    new = [
        Knowledge(source_table=table, source_id=number, title=title, content=content, source=source or "Ask Kisan AI")
        for table, number, title, content, source in json.loads((config.BACKEND_DIR / "app/data_ask_kisan.json").read_text("utf-8"))
        if (table, number) not in have
    ]
    db.add_all(new)
    db.commit()
    return {"added": len(new)}


@router.get("/assistant/usage")
def assistant_usage(db: Db, days: Annotated[int, Query(ge=0, le=3650)] = 30):
    """Privacy-safe assistant usage summary: unique anonymous visitors, logged-in users, and shared locations."""
    filters = [AssistantUsage.created_at >= now() - timedelta(days=days)] if days > 0 else []

    total_queries = db.scalar(select(func.count()).select_from(AssistantUsage).where(*filters)) or 0
    unique_anon = db.scalar(
        select(func.count(distinct(AssistantUsage.visitor_key))).where(*filters, AssistantUsage.user_id.is_(None))
    ) or 0
    unique_logged_in = db.scalar(
        select(func.count(distinct(AssistantUsage.user_id))).where(*filters, AssistantUsage.user_id.is_not(None))
    ) or 0
    queries_with_location = db.scalar(
        select(func.count()).select_from(AssistantUsage).where(*filters, AssistantUsage.location.is_not(None))
    ) or 0
    queries_declined_location = db.scalar(
        select(func.count()).select_from(AssistantUsage).where(*filters, AssistantUsage.location_declined.is_(True))
    ) or 0

    location_rows = db.execute(
        select(
            AssistantUsage.location,
            func.count().label("queries"),
            func.count(distinct(AssistantUsage.visitor_key)).label("unique_users"),
        )
        .where(*filters, AssistantUsage.location.is_not(None))
        .group_by(AssistantUsage.location)
        .order_by(func.count().desc(), AssistantUsage.location)
        .limit(25)
    ).all()

    logged_rows = db.execute(
        select(
            User.id,
            User.name,
            User.email,
            User.role,
            User.location,
            func.count(AssistantUsage.id).label("queries"),
            func.max(AssistantUsage.created_at).label("last_seen"),
        )
        .join(User, User.id == AssistantUsage.user_id)
        .where(*filters)
        .group_by(User.id, User.name, User.email, User.role, User.location)
        .order_by(func.max(AssistantUsage.created_at).desc())
        .limit(200)
    ).all()

    anon_rows = db.execute(
        select(
            AssistantUsage.visitor_key,
            func.count(AssistantUsage.id).label("queries"),
            func.max(AssistantUsage.created_at).label("last_seen"),
        )
        .where(*filters, AssistantUsage.user_id.is_(None))
        .group_by(AssistantUsage.visitor_key)
        .order_by(func.max(AssistantUsage.created_at).desc())
        .limit(200)
    ).all()

    anon_keys = [row.visitor_key for row in anon_rows]
    anon_locations: dict[str, set[str]] = {}
    anon_language: dict[str, str] = {}
    if anon_keys:
        loc_pairs = db.execute(
            select(AssistantUsage.visitor_key, AssistantUsage.location)
            .where(*filters, AssistantUsage.user_id.is_(None), AssistantUsage.visitor_key.in_(anon_keys), AssistantUsage.location.is_not(None))
            .distinct()
        ).all()
        for key, loc in loc_pairs:
            anon_locations.setdefault(key, set()).add(loc)
        lang_rows = db.execute(
            select(AssistantUsage.visitor_key, AssistantUsage.language)
            .where(*filters, AssistantUsage.user_id.is_(None), AssistantUsage.visitor_key.in_(anon_keys))
            .order_by(AssistantUsage.created_at.desc(), AssistantUsage.id.desc())
        ).all()
        for key, lang in lang_rows:
            anon_language.setdefault(key, lang)

    return {
        "days": days,
        "summary": {
            "unique_anonymous_visitors": unique_anon,
            "unique_logged_in_users": unique_logged_in,
            "total_queries": total_queries,
            "queries_with_location": queries_with_location,
            "queries_declined_location": queries_declined_location,
        },
        "locations": [
            {"location": row.location, "queries": row.queries, "unique_users": row.unique_users}
            for row in location_rows
        ],
        "logged_in_users": [
            {
                "id": row.id,
                "name": row.name,
                "email": row.email,
                "role": row.role,
                "location": row.location,
                "queries": row.queries,
                "last_seen": row.last_seen.isoformat() if row.last_seen else None,
            }
            for row in logged_rows
        ],
        "anonymous_visitors": [
            {
                "visitor_id": row.visitor_key[:10],
                "queries": row.queries,
                "locations": sorted(anon_locations.get(row.visitor_key, set())),
                "language": anon_language.get(row.visitor_key, "en"),
                "last_seen": row.last_seen.isoformat() if row.last_seen else None,
            }
            for row in anon_rows
        ],
    }
