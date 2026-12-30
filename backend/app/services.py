"""Rules shared by the public, account and admin routes."""

import math
import secrets
import warnings
from io import BytesIO

import httpx
from fastapi import HTTPException, UploadFile
from PIL import Image, ImageOps
from sqlalchemy import and_, func, select

from app import supabase_storage
from app.config import ORS_API_KEY
from app.db import Session
from app.models import (
    CustomerReview, Deal, District, Driver, Facility, Herd, Listing, MemberProduce, Photo, Price, Product, Profile, Requirement, Route, RouteStop,
    Setting, TreeStand,
)
from app.schemas import ListingIn, ProfileIn, Review, RouteIn
from app.understand import commodity_for

PUBLIC_NEED = and_(Requirement.status == "open", Requirement.invited_only.is_(False))  # Everyone may see these requirements.
MAX_PHOTOS = 8
MAX_PHOTO_BYTES = 8 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 50_000_000

ROAD_PROFILES = {
    "truck": "driving-hgv", "refrigerated": "driving-hgv", "tractor": "driving-car",
    "pickup": "driving-car", "two_wheeler": "driving-car",
}


def find(db: Session, model, item_id: int | None):
    item = db.get(model, item_id) if item_id is not None else None
    if item is None:
        raise HTTPException(404, f"{model.__name__} not found")
    return item


def setting(db: Session, key: str) -> str | None:
    row = db.get(Setting, key)
    return row.value if row else None


def save_setting(db: Session, key: str, value: str) -> None:
    db.merge(Setting(key=key, value=value))


def check_ref(db: Session, model, item_id: int | None) -> None:
    if item_id is not None and db.get(model, item_id) is None:
        raise HTTPException(422, f"That {model.__name__.lower()} does not exist")


def apply_profile(db: Session, profile: Profile, data: ProfileIn) -> None:
    """The one way profile content is written: admin forms, approved submissions and CSV rows."""
    check_ref(db, District, data.district_id)
    for key, value in data.model_dump(exclude={"products", "herds", "trees", "facilities"}).items():
        setattr(profile, key, value)
    profile.products = [
        Product(**item.model_dump(), commodity=commodity_for(db, item.name)) for item in data.products
    ]
    profile.herds = [Herd(**item.model_dump()) for item in data.herds]
    profile.trees = [TreeStand(**item.model_dump()) for item in data.trees]
    # The same facility keeps its row, and with it how full it is and was.
    known = {(f.kind, f.name.lower()): f for f in profile.facilities}
    facilities = []
    for item in data.facilities:
        facility = known.pop((item.kind, item.name.lower()), None) or Facility()
        for key, value in item.model_dump().items():
            setattr(facility, key, value)
        facilities.append(facility)
    profile.facilities = facilities


def apply_listing(db: Session, listing: Listing, data: ListingIn) -> None:
    if data.certification != listing.certification:
        listing.certification_verified = False
    for key, value in data.model_dump(exclude={"profile_id"}).items():
        setattr(listing, key, value)
    listing.commodity = commodity_for(db, data.name)


def relink(db: Session) -> None:
    """New names can match products typed earlier, so every unlinked record is looked at again."""
    for model, column in ((Product, Product.name), (Listing, Listing.name), (Requirement, Requirement.product), (Deal, Deal.product), (Price, Price.product), (MemberProduce, MemberProduce.name)):
        for name in db.scalars(select(column).where(model.commodity_id.is_(None)).distinct()).all():
            crop = commodity_for(db, name)
            if crop:
                for row in db.scalars(select(model).where(model.commodity_id.is_(None), column == name)):
                    row.commodity_id = crop.id


def decide_review(item: Profile | Listing, data: Review, apply) -> None:
    """Approve or refuse exactly what the admin looked at. A refused edit is dropped; the note tells the owner why."""
    if item.review_token is None or data.token != item.review_token:
        raise HTTPException(409, "This changed after you opened it. Open this section again and check the new version")
    if not data.approve and not data.note:
        raise HTTPException(422, "Write a note, so the owner knows what to change")
    if data.approve:
        if item.submission:
            apply(item.submission)
        item.status = "published"
        item.review_note = None
        for photo in item.photos:
            photo.approved = True
    else:
        if item.status == "pending":
            item.status = "rejected"
        item.review_note = data.note
    item.submission = item.review_token = None


def ratings(db: Session) -> dict[int, dict]:
    """Average stars and number of approved reviews, by producer."""
    rows = db.execute(
        select(CustomerReview.profile_id, func.avg(CustomerReview.rating), func.count())
        .where(CustomerReview.status == "published").group_by(CustomerReview.profile_id)
    )
    return {profile_id: {"average": round(float(average), 1), "count": count} for profile_id, average, count in rows}


def request_review(profile: Profile | Listing) -> None:
    """A fresh token each time, so an admin can only approve exactly what they looked at."""
    profile.review_token = secrets.token_hex(16)


def distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    h = (
        math.sin((p2 - p1) / 2) ** 2
        + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    )
    return 12742 * math.asin(math.sqrt(h))


# --- Photos ---------------------------------------------------------------------------------------


MAX_PHOTO_DIMENSION = 1600
PHOTO_WEBP_QUALITY = 82


def compress_photo(raw: bytes) -> tuple[bytes, str, str]:
    """Normalize orientation, resize with LANCZOS, strip EXIF/GPS, and encode as crisp WebP."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(BytesIO(raw), formats=("JPEG", "PNG", "WEBP")) as source:
                image = ImageOps.exif_transpose(source).convert("RGB")
    except Exception as error:
        raise HTTPException(422, "That file is not a JPEG, PNG or WebP photo we can read") from error
    image.thumbnail((MAX_PHOTO_DIMENSION, MAX_PHOTO_DIMENSION), Image.Resampling.LANCZOS)
    # Re-saving the pixels alone drops the camera's hidden location data.
    clean = Image.new("RGB", image.size)
    clean.paste(image)
    out = BytesIO()
    clean.save(out, format="WEBP", quality=PHOTO_WEBP_QUALITY, method=6)
    return out.getvalue(), "webp", "image/webp"


async def save_photo(profile: Profile | Listing, upload: UploadFile, caption: str | None, approved: bool) -> Photo:
    if len(profile.photos) >= MAX_PHOTOS:
        raise HTTPException(409, f"You can add up to {MAX_PHOTOS} photos")
    raw = await upload.read(MAX_PHOTO_BYTES + 1)
    if len(raw) > MAX_PHOTO_BYTES:
        raise HTTPException(413, "Photos can be up to 8 MB")
    data, ext, content_type = compress_photo(raw)
    filename = f"{secrets.token_hex(16)}.{ext}"
    supabase_storage.upload_photo(filename, data, content_type)
    photo = Photo(filename=filename, caption=(caption or "").strip()[:160] or None, approved=approved)
    profile.photos.append(photo)
    return photo


def delete_photo_file(photo: Photo) -> None:
    supabase_storage.delete_photo(photo.filename)


# --- Routes ---------------------------------------------------------------------------------------


def road_leg(mode: str | None, start: tuple[float, float], end: tuple[float, float]) -> dict | None:
    """Ask openrouteservice for the real road between two stops. None means draw a straight line."""
    if not ORS_API_KEY or mode not in ROAD_PROFILES:
        return None
    try:
        reply = httpx.post(
            f"https://api.openrouteservice.org/v2/directions/{ROAD_PROFILES[mode]}/geojson",
            headers={"Authorization": ORS_API_KEY},
            json={"coordinates": [[start[1], start[0]], [end[1], end[0]]]},
            timeout=15,
        )
        reply.raise_for_status()
        feature = reply.json()["features"][0]
        summary = feature["properties"]["summary"]
        return {
            "road_km": round(summary["distance"] / 1000, 1),
            "road_min": round(summary["duration"] / 60),
            "path": [[round(p[1], 5), round(p[0], 5)] for p in feature["geometry"]["coordinates"]],
        }
    except (httpx.HTTPError, KeyError, IndexError, ValueError):
        return None


def apply_route(db: Session, route: Route, data: RouteIn) -> None:
    check_ref(db, Profile, data.profile_id)
    for stop in data.stops:
        check_ref(db, Profile, stop.profile_id)
        check_ref(db, Driver, stop.driver_id)
    known = {}
    for before, stop in zip(route.stops, route.stops[1:]):
        if stop.path:
            key = (stop.mode, before.lat, before.lng, stop.lat, stop.lng)
            known[key] = {"road_km": stop.road_km, "road_min": stop.road_min, "path": stop.path}

    stops = []
    for seq, item in enumerate(data.stops):
        road = None
        if seq:
            before = data.stops[seq - 1]
            key = (item.mode, before.lat, before.lng, item.lat, item.lng)
            road = known.get(key) or road_leg(item.mode, (before.lat, before.lng), (item.lat, item.lng))
        stops.append(RouteStop(seq=seq, **item.model_dump(), **(road or {})))
    for key in ("profile_id", "name", "product", "notes"):
        setattr(route, key, getattr(data, key))
    route.stops = stops


def route_out(route: Route, private: bool = False) -> dict:
    stops = []
    for stop in route.stops:
        linked = stop.profile if stop.profile and (private or stop.profile.status == "published") else None
        driver = stop.driver if stop.driver and (private or stop.driver.consent) else None
        stops.append(
            {
                "kind": stop.kind, "name": stop.name, "lat": stop.lat, "lng": stop.lng, "mode": stop.mode,
                "distance_km": stop.distance_km if stop.distance_km is not None else stop.road_km,
                "duration_min": stop.duration_min if stop.duration_min is not None else stop.road_min,
                "cost": stop.cost, "path": stop.path,
                "profile_id": linked.id if linked else None,
                "driver": {"id": driver.id, "name": driver.name, "vehicle_type": driver.vehicle_type} if driver else None,
            }
            | ({"entered_km": stop.distance_km, "entered_min": stop.duration_min, "driver_id": stop.driver_id} if private else {})
        )
    return {
        "id": route.id, "profile_id": route.profile_id, "name": route.name, "product": route.product,
        "notes": route.notes, "stops": stops,
    }

