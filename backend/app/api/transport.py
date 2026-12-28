"""Shared vehicles: producers and businesses post free space or a load, the site finds what fits, and the team connects them."""

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request
from sqlalchemy import select

from app import transport
from app.api.account import own_profile
from app.auth import Db, SignedIn, admin_only, limiter
from app.jobs.alerts import admins, notify
from app.models import Driver, Haul, HaulMatch, Profile, User
from app.permissions import ensure_can
from app.schemas import AdminHaulIn, Answer, HaulIn
from app.services import find

router = APIRouter(prefix="/api")
team = APIRouter(prefix="/api/admin", dependencies=[Depends(admin_only)])
TOLD = 3  # the closest few fits get a notice, so that nobody is flooded
SAME_KM = 1
FIELDS = (
    "id", "kind", "status", "from_name", "from_lat", "from_lng", "to_name", "to_lat", "to_lng", "leave_on", "flexible_days", "kg", "refrigerated",
    "vehicle", "goods", "note",
)


def way(h: Haul) -> str:
    return f"{h.from_name} to {h.to_name}, {h.leave_on:%d-%m-%Y}"


def haul_out(h: Haul, free: dict) -> dict:
    """What other signed-in people see. The map points stay out: they may be somebody's home."""
    return {key: getattr(h, key) for key in FIELDS if not key.endswith(("_lat", "_lng"))} | {
        "free_kg": free.get(h.id), "profile_id": h.profile_id, "by": h.profile.name if h.profile else None,
    }


def match_out(m: HaulMatch, mine: Haul, free: dict) -> dict:
    space = m.space_id == mine.id
    return {
        "id": m.id, "status": m.status, "detour_km": m.detour_km, "other": haul_out(m.load if space else m.space, free),
        "my_answer": m.space_yes if space else m.load_yes, "their_answer": m.load_yes if space else m.space_yes,
    }


def with_matches(db: Db, hauls: list[Haul]) -> list[dict]:
    going = transport.open_hauls(db)
    arranged = db.scalars(select(HaulMatch).where(HaulMatch.status == "arranged")).all()
    ids = {h.id for h in hauls}
    arranged = [m for m in arranged if m.space_id in ids or m.load_id in ids]
    matches = transport.by_side([*arranged, *transport.live_matches(db, going)])
    free = transport.free_space(db, {h.id: h for h in [*going, *hauls, *(m.space for m in arranged)] if h.kind == "space"}.values())
    return [
        {key: getattr(h, key) for key in FIELDS} | {
            "profile_id": h.profile_id, "driver_id": h.driver_id, "by": h.profile.name if h.profile else h.driver.name if h.driver else None,
            "free_kg": free.get(h.id), "past": h.status == "open" and h not in going, "matches": [match_out(m, h, free) for m in matches[h.id]],
        }
        for h in hauls
    ]


def post(db: Db, tasks: BackgroundTasks, data: HaulIn, **who) -> list[Haul]:
    """Saves the journey, and the way back when the vehicle returns empty. Then tells the owners of the closest fits."""
    there = Haul(**data.model_dump(exclude={"returns_on", "profile_id", "driver_id"}), **who)
    if transport.trip_km(there) < SAME_KM:
        raise HTTPException(422, "The start and the end are the same place")
    made = [there]
    if data.returns_on and data.kind == "space":
        back = data.model_dump(exclude={"returns_on", "profile_id", "driver_id", "goods"}) | {"leave_on": data.returns_on}
        for part in ("name", "lat", "lng"):
            back[f"from_{part}"], back[f"to_{part}"] = back[f"to_{part}"], back[f"from_{part}"]
        made.append(Haul(**back, **who))
    db.add_all(made)
    db.flush()
    for haul in made:
        for m in transport.find_matches(db, haul)[:TOLD]:
            other = m.load if haul.kind == "space" else m.space
            words = "A vehicle can take your load" if haul.kind == "space" else "A load fits your vehicle"
            notify(db, tasks, [other.profile and other.profile.owner], f"{words}: {way(other)}", f"{haul.kg:.12g} kg, {way(haul)}. Open Transport on your dashboard to say yes or no.")
    db.commit()
    return made


# --- For producers and businesses ----------------------------------------------------------------------------


@router.get("/hauls")
def board(db: Db, user: SignedIn):
    """Everything that is going, from other people."""
    ensure_can(db, user, "transport", "view")
    going = [h for h in transport.open_hauls(db) if h.profile is None or (h.profile.owner_id != user.id and h.profile.status == "published")]
    free = transport.free_space(db, [h for h in going if h.kind == "space"])
    return [haul_out(h, free) for h in going if free.get(h.id, 1) > 0]


@router.get("/my/hauls")
def my_hauls(db: Db, user: SignedIn):
    ensure_can(db, user, "transport", "view")
    return with_matches(db, db.scalars(select(Haul).join(Profile).where(Profile.owner_id == user.id).order_by(Haul.leave_on.desc(), Haul.id.desc()).limit(100)).all())


@router.post("/my/hauls", status_code=201)
@limiter.limit("20/hour")
def post_haul(request: Request, data: HaulIn, db: Db, user: SignedIn, tasks: BackgroundTasks):
    ensure_can(db, user, "transport", "create")
    profile = own_profile(db, user, data.profile_id)
    if profile.status != "published":
        raise HTTPException(409, "Our team has to approve this profile before you can share transport")
    return with_matches(db, post(db, tasks, data, profile_id=profile.id))


def own_haul(db: Db, user: User, haul_id: int) -> Haul:
    haul = find(db, Haul, haul_id)
    if ensure_can(db, user, "transport", "edit") != "all" and (haul.profile is None or haul.profile.owner_id != user.id):
        raise HTTPException(404, "Haul not found")
    return haul


def close(db: Db, haul: Haul) -> None:
    if haul.status == "arranged":
        raise HTTPException(409, "Our team has already arranged this load. Send them a message to change it")
    if db.scalar(select(HaulMatch.id).where(HaulMatch.space_id == haul.id, HaulMatch.status == "arranged").limit(1)):
        raise HTTPException(409, "Our team has already arranged a load for this vehicle. Send them a message to change it")
    haul.status = "closed"
    db.commit()


@router.post("/my/hauls/{haul_id}/close", status_code=204)
def close_own(haul_id: int, db: Db, user: SignedIn):
    close(db, own_haul(db, user, haul_id))


@router.post("/my/hauls/{haul_id}/matches/{match_id}", status_code=204)
def answer(haul_id: int, match_id: int, data: Answer, db: Db, user: SignedIn, tasks: BackgroundTasks):
    """Yes or no from one side. When both say yes, the team is told and connects them."""
    haul, m = own_haul(db, user, haul_id), find(db, HaulMatch, match_id)
    if haul.id not in (m.space_id, m.load_id):
        raise HTTPException(404, "Haul match not found")
    if m not in transport.live_matches(db, transport.open_hauls(db)):
        raise HTTPException(409, "This is no longer available. Open this page again to see the latest")
    mine, theirs, other = ("space_yes", "load_yes", m.load) if haul.id == m.space_id else ("load_yes", "space_yes", m.space)
    setattr(m, mine, data.yes)
    if data.yes and getattr(m, theirs) is None:
        notify(db, tasks, [other.profile and other.profile.owner], f"Someone wants to share transport with you: {way(other)}", "Open Transport on your dashboard to say yes or no.")
    if m.space_yes and m.load_yes:
        notify(db, tasks, admins(db), f"Shared transport to arrange: {way(m.load)}", "Both sides said yes. Their contacts are in Work.")
    db.commit()


# --- For the team ----------------------------------------------------------------------------------------------


def contact(h: Haul) -> dict:
    """Who to call. For the team only."""
    if h.driver:
        return {"name": h.driver.name, "phone": h.driver.phone, "email": None}
    owner = h.profile.owner
    return {"name": h.profile.name, "phone": h.profile.contact_phone or (owner and owner.phone), "email": h.profile.contact_email or (owner and owner.email)}


def team_match(m: HaulMatch, free: dict) -> dict:
    return {
        "id": m.id, "status": m.status, "detour_km": m.detour_km, "space_yes": m.space_yes, "load_yes": m.load_yes,
        **{side: {key: getattr(h, key) for key in FIELDS} | {"free_kg": free.get(h.id), "contact": contact(h)} for side, h in (("space", m.space), ("load", m.load))},
    }


def waiting_matches(db: Db) -> list[dict]:
    """For the work queue: both sides said yes."""
    going = transport.open_hauls(db)
    free = transport.free_space(db, [h for h in going if h.kind == "space"])
    return [team_match(m, free) for m in transport.live_matches(db, going) if m.space_yes and m.load_yes]


@team.get("/transport")
def overview(db: Db):
    going = transport.open_hauls(db)
    arranged = db.scalars(select(HaulMatch).where(HaulMatch.status == "arranged").order_by(HaulMatch.id.desc()).limit(50)).all()
    free = transport.free_space(db, {h.id: h for h in [*going, *(m.space for m in arranged)] if h.kind == "space"}.values())
    drivers = db.scalars(select(Driver)).all()
    return {
        "hauls": with_matches(db, db.scalars(select(Haul).order_by(Haul.leave_on.desc(), Haul.id.desc()).limit(300)).all()),
        "matches": [team_match(m, free) for m in transport.live_matches(db, going)], "arranged": [team_match(m, free) for m in arranged],
        "plans": [
            {key: p[key] for key in ("kg", "refrigerated", "km", "separate_km", "to", "finish", "from_day", "to_day")} | {
                "loads": [{key: getattr(h, key) for key in FIELDS} | {"profile_id": h.profile_id, "by": h.profile and h.profile.name} for h in p["loads"]],
                "driver": p["driver"] and {"id": p["driver"].id, "name": p["driver"].name, "vehicle_type": p["driver"].vehicle_type,
                                           "capacity_kg": p["driver"].capacity_kg, "refrigerated": p["driver"].refrigerated},
            }
            for p in transport.shared_plans([h for h in going if h.kind == "load"], drivers)
        ],
    }


@team.post("/hauls", status_code=201)
def post_for_someone(data: AdminHaulIn, db: Db, tasks: BackgroundTasks):
    """For a driver, or for a producer who called."""
    if data.driver_id is not None:
        driver = find(db, Driver, data.driver_id)
        data.vehicle, data.refrigerated = data.vehicle or driver.vehicle_type, data.refrigerated or driver.refrigerated
        return with_matches(db, post(db, tasks, data, driver_id=driver.id))
    return with_matches(db, post(db, tasks, data, profile_id=find(db, Profile, data.profile_id).id))


@team.post("/hauls/{haul_id}/close", status_code=204)
def close_any(haul_id: int, db: Db):
    close(db, find(db, Haul, haul_id))


def owners(m: HaulMatch) -> list[User | None]:
    return [h.profile and h.profile.owner for h in (m.space, m.load)]


@team.post("/matches/{match_id}/arrange", status_code=204)
def arrange(match_id: int, db: Db, tasks: BackgroundTasks):
    """The team has spoken to both. The load is taken, and the vehicle has less space."""
    m = find(db, HaulMatch, match_id)
    if m not in transport.live_matches(db, transport.open_hauls(db)):
        raise HTTPException(409, "This is no longer available. Open this page again to see the latest")
    m.status, m.space_yes, m.load_yes, m.load.status = "arranged", True, True, "arranged"
    notify(db, tasks, owners(m), f"Transport arranged: {way(m.load)}", f"Our team has arranged {m.load.kg:.12g} kg from {m.load.from_name} to {m.load.to_name}. We will call you with the details.")
    db.commit()


@team.post("/matches/{match_id}/undo", status_code=204)
def undo(match_id: int, db: Db, tasks: BackgroundTasks):
    """Not going ahead. An arranged load is open again and can match another vehicle."""
    m = find(db, HaulMatch, match_id)
    if m.status == "arranged":
        m.load.status = "open"
        notify(db, tasks, owners(m), f"Transport called off: {way(m.load)}", "This shared trip is not going ahead. The load is open again.")
    m.status = "declined"
    db.commit()
