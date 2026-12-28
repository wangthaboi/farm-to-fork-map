"""Which load fits which vehicle, and which loads could share one. Only arithmetic: no AI, and nothing is sent anywhere.

Distances are straight lines, which are shorter than hill roads. They are good enough to compare one plan with another.
"""

from collections import defaultdict
from collections.abc import Iterable
from datetime import timedelta
from itertools import permutations

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.db import Session
from app.models import Driver, Haul, HaulMatch, today
from app.services import distance_km

DETOUR_KM, DETOUR_SHARE = 15, 0.25  # a vehicle goes this far out of its way, or this share of its trip if that is more
SAME_PLACE_KM = 15
SAME_TIME_DAYS = 2
EXACT_STOPS = 7
MOST_STOPS = 10  # more pick-ups than this take longer than a day

Point = tuple[float, float]


def start(h: Haul) -> Point:
    return h.from_lat, h.from_lng


def end(h: Haul) -> Point:
    return h.to_lat, h.to_lng


def km(a: Point, b: Point) -> float:
    return distance_km(*a, *b)


def trip_km(h: Haul) -> float:
    return km(start(h), end(h))


def days_apart(a: Haul, b: Haul) -> int:
    """How far apart the dates are once both have used the days they can wait. 0 or less: they can meet."""
    return abs((a.leave_on - b.leave_on).days) - a.flexible_days - b.flexible_days


def detour(space: Haul, load: Haul) -> float | None:
    """Extra distance for the vehicle if it takes the load on its way, or None when that is too far or the wrong direction."""
    if km(start(space), start(load)) > km(start(space), end(load)):
        return None
    extra = km(start(space), start(load)) + trip_km(load) + km(end(load), end(space)) - trip_km(space)
    return round(max(extra, 0), 1) if extra <= max(DETOUR_KM, DETOUR_SHARE * trip_km(space)) else None


def fits(space: Haul, load: Haul, free: float) -> float | None:
    """The detour when this load can travel in this vehicle, else None."""
    if load.kg > free or (load.refrigerated and not space.refrigerated) or days_apart(space, load) > 0:
        return None
    if space.profile_id is not None and space.profile_id == load.profile_id:
        return None
    return detour(space, load)


def open_hauls(db: Session) -> list[Haul]:
    """Journeys that can still happen."""
    now = today()
    rows = db.scalars(
        select(Haul).where(Haul.status == "open", Haul.leave_on >= now - timedelta(days=14))
        .options(selectinload(Haul.profile), selectinload(Haul.driver)).order_by(Haul.leave_on, Haul.id)
    )
    return [h for h in rows if h.leave_on + timedelta(days=h.flexible_days) >= now]


def free_space(db: Session, spaces: Iterable[Haul]) -> dict[int, float]:
    """What is left in each vehicle after the loads the team has arranged."""
    free = {h.id: h.kg for h in spaces}
    rows = db.execute(select(HaulMatch.space_id, Haul.kg).join(Haul, HaulMatch.load_id == Haul.id).where(HaulMatch.status == "arranged"))
    for space_id, taken in rows:
        if space_id in free:
            free[space_id] -= taken
    return free


def find_matches(db: Session, new: Haul) -> list[HaulMatch]:
    """Saves every fit for a journey that was just posted, nearest first."""
    others = [h for h in open_hauls(db) if h.kind != new.kind]
    free = free_space(db, [new] if new.kind == "space" else others)
    made = []
    for other in others:
        space, load = (new, other) if new.kind == "space" else (other, new)
        extra = fits(space, load, free[space.id])
        if extra is not None:
            # The team answers for its own drivers, so only the owner of the goods still has to.
            made.append(HaulMatch(space=space, load=load, detour_km=extra, space_yes=True if space.driver_id else None, load_yes=True if load.driver_id else None))
    db.add_all(made)
    return sorted(made, key=lambda m: m.detour_km)


def live_matches(db: Session, hauls: list[Haul]) -> list[HaulMatch]:
    """Matches that still hold: both journeys open, the load still fits, and nobody said no."""
    here = {h.id for h in hauls}
    free = free_space(db, [h for h in hauls if h.kind == "space"])
    rows = db.scalars(select(HaulMatch).where(HaulMatch.status == "found").order_by(HaulMatch.detour_km, HaulMatch.id))
    return [
        m for m in rows
        if m.space_id in here and m.load_id in here and m.load.kg <= free[m.space_id] and m.space_yes is not False and m.load_yes is not False
    ]


# --- One vehicle for several loads ----------------------------------------------------------------------


def length(stops: list[Point]) -> float:
    return sum(km(a, b) for a, b in zip(stops, stops[1:]))


def pickup_order(points: list[Point], finish: Point) -> list[int]:
    """The order of pick-ups with the shortest way to the finish. Exact for a few stops; for more, from the farthest to the nearest next one."""
    if len(points) <= EXACT_STOPS:
        return list(min(permutations(range(len(points))), key=lambda order: length([*(points[i] for i in order), finish])))
    left = set(range(len(points)))
    order = [max(left, key=lambda i: km(points[i], finish))]
    left -= set(order)
    while left:
        order.append(min(left, key=lambda i: km(points[order[-1]], points[i])))
        left.discard(order[-1])
    return order


def shared_plans(loads: list[Haul], drivers: list[Driver]) -> list[dict]:
    """Loads that go to the same place at about the same time, in one vehicle, when that is shorter than separate trips."""
    largest = max((d.capacity_kg for d in drivers if d.capacity_kg), default=float("inf"))
    groups: list[list[Haul]] = []
    for load in sorted(loads, key=lambda h: (h.leave_on, h.id)):
        group = next((g for g in groups if len(g) < MOST_STOPS and km(end(g[0]), end(load)) <= SAME_PLACE_KM
                      and sum(x.kg for x in g) + load.kg <= largest and all(days_apart(x, load) <= SAME_TIME_DAYS for x in g)), None)
        group.append(load) if group else groups.append([load])
    plans = []
    for group in groups:
        if len(group) < 2:
            continue
        finish = end(group[0])
        order = [group[i] for i in pickup_order([start(h) for h in group], finish)]
        together, separate = length([*map(start, order), finish]), sum(map(trip_km, group))
        if together >= separate:
            continue
        total, cold = sum(h.kg for h in group), any(h.refrigerated for h in group)
        able = [d for d in drivers if (d.capacity_kg or 0) >= total and (d.refrigerated or not cold)]
        vehicle = min(able, key=lambda d: d.capacity_kg, default=None)
        plans.append({
            "loads": order, "kg": total, "refrigerated": cold, "km": round(together, 1), "separate_km": round(separate, 1),
            "to": group[0].to_name, "finish": finish, "from_day": min(h.leave_on for h in group), "to_day": max(h.leave_on for h in group), "driver": vehicle,
        })
    return sorted(plans, key=lambda p: p["km"] - p["separate_km"])


def used_space(db: Session, since) -> tuple[float, float]:
    """Kilograms offered and kilograms filled, for journeys since this day."""
    spaces = db.scalars(select(Haul).where(Haul.kind == "space", Haul.leave_on >= since)).all()
    free = free_space(db, spaces)
    offered = sum(h.kg for h in spaces)
    return offered, offered - sum(free.values())


def by_side(matches: list[HaulMatch]) -> dict[int, list[HaulMatch]]:
    found = defaultdict(list)
    for m in matches:
        found[m.space_id].append(m)
        found[m.load_id].append(m)
    return found
