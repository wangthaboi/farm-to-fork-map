"""Clusters: producers of one product close together, and processing and storage close together.

The site finds them from the map, the team checks and names them, and only published ones are public.
"""

from collections import Counter, defaultdict
from math import cos, pi, radians, sin

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.auth import Db, admin_only
from app.models import FACILITY_UNITS, Cluster, ClusterMember, Commodity, District, Product, Profile
from app.schemas import PRODUCER_TYPES, ClusterIn
from app.services import check_ref, distance_km, find

router = APIRouter(prefix="/api")
team = APIRouter(prefix="/api/admin/clusters", dependencies=[Depends(admin_only)])
MIN_MEMBERS = 3
PRODUCTION_KM, PROCESSING_KM = 8, 15
EDGE_KM = 1  # the drawn area reaches this far past its outermost members
PROCESSING_TYPES = ("pacs", "cooperative", "dairy", "processing", "cold_storage", "collection")


def groups(people: list[Profile], km: float) -> list[list[Profile]]:
    """People who are each within this distance of another one in the group."""
    # shortcut: compares every pair, fine to a few thousand profiles; use a grid of map squares beyond that.
    left, found = list(people), []
    while left:
        group = [left.pop()]
        for person in group:
            near = [p for p in left if distance_km(person.lat, person.lng, p.lat, p.lng) <= km]
            group += near
            left = [p for p in left if p not in near]
        found.append(group)
    return [g for g in found if len(g) >= MIN_MEMBERS]


def outline(points: list[tuple[float, float]]) -> list[list[float]]:
    """The smallest area without dents that holds every point and a little ground around each."""
    around = {
        (round(lat + EDGE_KM / 111 * sin(turn * pi / 4), 5), round(lng + EDGE_KM / (111 * cos(radians(lat))) * cos(turn * pi / 4), 5))
        for lat, lng in points for turn in range(8)
    }
    def side(corners):
        line = []
        for c in corners:
            while len(line) > 1 and (line[-1][0] - line[-2][0]) * (c[1] - line[-2][1]) <= (line[-1][1] - line[-2][1]) * (c[0] - line[-2][0]):
                line.pop()
            line.append(c)
        return line[:-1]

    ordered = sorted(around)
    return [list(c) for c in side(ordered) + side(ordered[::-1])]


def everyone(db: Db) -> list[Profile]:
    return db.scalars(
        select(Profile).where(Profile.status == "published")
        .options(selectinload(Profile.district), selectinload(Profile.products).selectinload(Product.commodity), selectinload(Profile.facilities))
        .order_by(Profile.id)
    ).all()


def person_out(p: Profile) -> dict:
    return {"id": p.id, "name": p.name, "type": p.type, "village": p.village, "verified": p.verified_on is not None, "lat": p.lat, "lng": p.lng}


def suggestions(db: Db) -> list[dict]:
    """Groups the team has not saved yet. A pin at the middle of a district would make a false group, so those are left out."""
    people = [p for p in everyone(db) if not p.location_approximate]
    taken = defaultdict(set)
    for cluster in db.scalars(select(Cluster).options(selectinload(Cluster.members))):
        taken[(cluster.kind, cluster.commodity_id)] |= {m.profile_id for m in cluster.members}
    found = []

    def add(kind, crop, group):
        place = Counter(p.village or p.block or p.district.name for p in group).most_common(1)[0][0]
        found.append({
            "kind": kind, "commodity_id": crop and crop.id, "commodity": crop and crop.name, "name": f"{crop.name if crop else 'Processing'} cluster, {place}",
            "district_id": Counter(p.district_id for p in group).most_common(1)[0][0], "boundary": outline([(p.lat, p.lng) for p in group]),
            "members": [person_out(p) for p in sorted(group, key=lambda p: p.name)],
        })

    growers = defaultdict(dict)
    for p in people:
        if p.type in PRODUCER_TYPES:
            for item in p.products:
                if item.commodity and p.id not in taken[("production", item.commodity_id)]:
                    growers[item.commodity][p.id] = p
    for crop, here in growers.items():
        for group in groups(list(here.values()), PRODUCTION_KM):
            add("production", crop, group)
    places = [p for p in people if (p.type in PROCESSING_TYPES or p.facilities) and p.id not in taken[("processing", None)]]
    for group in groups(places, PROCESSING_KM):
        add("processing", None, group)
    return sorted(found, key=lambda x: -len(x["members"]))


def cluster_out(cluster: Cluster) -> dict:
    """Totals are worked out each time, so they follow the profiles. Members who are not published are left out."""
    people = [m.profile for m in cluster.members if m.profile.status == "published"]
    yearly, stores = Counter(), defaultdict(lambda: {"count": 0, "capacity": 0.0})
    for p in people:
        for item in p.products:
            if item.commodity_id == cluster.commodity_id and item.annual_quantity and cluster.kind == "production":
                yearly[item.unit] += item.annual_quantity
        for f in p.facilities:
            stores[f.kind]["count"] += 1
            stores[f.kind]["capacity"] += f.capacity or 0
    return {
        "id": cluster.id, "name": cluster.name, "kind": cluster.kind, "note": cluster.note, "boundary": cluster.boundary, "published": cluster.published,
        "commodity_id": cluster.commodity_id, "commodity": cluster.commodity and cluster.commodity.name,
        "district_id": cluster.district_id, "district": cluster.district.name,
        "members": [person_out(p) for p in people], "farmers": sum(p.member_count or 1 for p in people if p.type in PRODUCER_TYPES),
        "yearly": [{"unit": unit, "quantity": quantity} for unit, quantity in yearly.most_common()],
        "facilities": [{"kind": kind, "unit": FACILITY_UNITS[kind], **total} for kind, total in stores.items()],
    }


def saved_clusters():
    member = selectinload(Cluster.members).selectinload(ClusterMember.profile)
    return select(Cluster).options(member.selectinload(Profile.products), member.selectinload(Profile.facilities)).order_by(Cluster.name)


def published_clusters(db: Db) -> list[Cluster]:
    return db.scalars(saved_clusters().where(Cluster.published)).all()


@router.get("/clusters")
def clusters(db: Db):
    return [cluster_out(c) for c in published_clusters(db)]


@team.get("")
def all_clusters(db: Db):
    return {
        "saved": [cluster_out(c) | {"member_ids": [m.profile_id for m in c.members]} for c in db.scalars(saved_clusters())],
        "suggested": suggestions(db),
    }


def save_cluster(db: Db, cluster: Cluster, data: ClusterIn) -> dict:
    check_ref(db, Commodity, data.commodity_id)
    check_ref(db, District, data.district_id)
    wanted = dict.fromkeys(data.members)
    if len(db.scalars(select(Profile.id).where(Profile.id.in_(wanted))).all()) != len(wanted):
        raise HTTPException(422, "One of these members no longer exists. Open this page again")
    for key, value in data.model_dump(mode="json", exclude={"members"}).items():
        setattr(cluster, key, value)
    if data.kind == "processing":
        cluster.commodity_id = None
    have = {m.profile_id: m for m in cluster.members}
    cluster.members = [have.get(i) or ClusterMember(profile_id=i) for i in wanted]
    db.add(cluster)
    db.commit()
    db.refresh(cluster)
    return cluster_out(cluster)


@team.post("", status_code=201)
def add_cluster(data: ClusterIn, db: Db):
    return save_cluster(db, Cluster(), data)


@team.put("/{cluster_id}")
def edit_cluster(cluster_id: int, data: ClusterIn, db: Db):
    return save_cluster(db, find(db, Cluster, cluster_id), data)


@team.delete("/{cluster_id}", status_code=204)
def remove_cluster(cluster_id: int, db: Db):
    db.delete(find(db, Cluster, cluster_id))
    db.commit()
