"""Live GPS. The driver has no account: a random, expiring link is their key to one trip."""

from datetime import timedelta

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select

from app.auth import Db, SignedIn, limiter, token_digest
from app.models import Deal, Trip, TripPosition, now
from app.schemas import Position
from app.services import find

router = APIRouter(prefix="/api")
TRIP_HOURS = 72


def driver_trip(db: Db, token: str) -> Trip:
    trip = db.scalar(select(Trip).where(Trip.token_hash == token_digest(token)))
    if trip is None or trip.expires_at < now():
        raise HTTPException(404, "This trip link is not valid any more")
    return trip


def driver_view(trip: Trip) -> dict:
    return {
        "product": trip.deal.product, "from": trip.deal.profile.name, "to": trip.deal.delivery_place,
        "started": trip.started_at is not None, "ended": trip.ended_at is not None,
    }


@router.get("/trips/{token}")
@limiter.limit("60/minute")
def show(request: Request, token: str, db: Db):
    return driver_view(driver_trip(db, token))


@router.post("/trips/{token}/start")
@limiter.limit("20/minute")
def begin(request: Request, token: str, db: Db):
    trip = driver_trip(db, token)
    if trip.ended_at:
        raise HTTPException(409, "This trip has ended")
    trip.started_at = trip.started_at or now()
    db.commit()
    return driver_view(trip)


@router.post("/trips/{token}/positions", status_code=204)
@limiter.limit("30/minute")
def report(request: Request, token: str, data: Position, db: Db):
    trip = driver_trip(db, token)
    if trip.started_at is None or trip.ended_at:
        raise HTTPException(409, "This trip is not running")
    db.add(TripPosition(trip_id=trip.id, lat=data.lat, lng=data.lng))
    db.commit()


@router.post("/trips/{token}/end")
@limiter.limit("20/minute")
def finish(request: Request, token: str, db: Db):
    trip = driver_trip(db, token)
    trip.ended_at = trip.ended_at or now()
    db.commit()
    return driver_view(trip)


@router.get("/deals/{deal_id}/trip")
def follow(deal_id: int, db: Db, user: SignedIn):
    deal = find(db, Deal, deal_id)
    if user.role != "admin" and user.id not in (deal.buyer_id, deal.profile.owner_id):
        raise HTTPException(404, "Deal not found")
    trip = deal.trips[-1] if deal.trips else None
    if trip is None:
        raise HTTPException(404, "This deal has no trip yet")
    points = db.scalars(
        select(TripPosition).where(TripPosition.trip_id == trip.id).order_by(TripPosition.id.desc()).limit(2000)
    ).all()[::-1]
    return {
        "driver": trip.driver.name if trip.driver else None,
        "started_at": trip.started_at, "ended_at": trip.ended_at,
        "origin": [deal.profile.lat, deal.profile.lng],
        "points": [{"lat": p.lat, "lng": p.lng, "at": p.at} for p in points],
    }


def new_trip_expiry():
    return now() + timedelta(hours=TRIP_HOURS)
