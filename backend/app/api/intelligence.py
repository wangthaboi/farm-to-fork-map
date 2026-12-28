"""One page of facts per crop, and the gaps in its supply chain.

Every figure carries a mark: "verified" (checked by the team), "estimated" (a named source, not checked)
or "user" (typed by the producer or buyer it belongs to).
"""

from collections import Counter, defaultdict

from fastapi import APIRouter
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.api.clusters import cluster_out, published_clusters
from app.api.insights import open_demand, prices
from app.api.market import live_listings, requirement_out
from app.auth import Db
from app.models import Commodity, Estimate, Listing, Opportunity, Product, Profile, Requirement, Route
from app.schemas import PRODUCER_TYPES, EstimateOut, OpportunityOut
from app.services import PUBLIC_NEED, find

router = APIRouter(prefix="/api")

# stage: (who does it, the facilities that do it whoever runs them, the prices recorded at that point, in the order the crop meets them)
STAGES = {
    "nursery": (("nursery",), (), ()),
    "grow": (PRODUCER_TYPES, (), ("farm_gate",)),
    "care": (("veterinary",), (), ()),
    "gather": (("aggregator",), (), ("collection",)),
    "collect": (("collection",), ("grading",), ("collection",)),
    "chill": ((), ("milk_chilling",), ("collection",)),
    "keep": ((), ("godown",), ()),
    "store": (("cold_storage",), ("cold_storage",), ()),
    "process": (("processing",), ("processing", "drying"), ("processor",)),
    "wholesale": (("mandi", "wholesaler", "trader"), (), ("mandi", "wholesale")),
    "export": (("exporter",), (), ()),
    "retail": (("retailer", "hotel", "institution"), (), ("retail",)),
}
# What each kind of crop passes through on its way to the consumer.
CHAINS = {
    "spice": ("grow", "gather", "collect", "process", "wholesale", "export", "retail"),
    "tea": ("grow", "collect", "process", "wholesale", "export", "retail"),
    "fruit": ("grow", "gather", "collect", "store", "wholesale", "retail"),
    "vegetable": ("grow", "gather", "collect", "store", "wholesale", "retail"),
    "grain": ("grow", "gather", "keep", "process", "wholesale", "retail"),
    "dairy": ("grow", "care", "chill", "process", "wholesale", "retail"),
    "livestock": ("grow", "care", "gather", "process", "wholesale", "retail"),
    "agroforestry": ("nursery", "grow", "gather", "process", "wholesale", "export", "retail"),
    "other": ("grow", "gather", "collect", "process", "wholesale", "retail"),
}
# These serve every product of the sector, so their profiles need not name one.
ANY_PRODUCT = {"nursery", "care", "chill"}
# The steps whose absence is worth telling the team about: (stage, the first part of the suggestion's origin, what is missing)
MISSING = (
    ("process", "processing", "processor"), ("store", "cold_storage", "cold store"), ("collect", "collection", "collection centre"),
    ("chill", "chill", "milk chilling centre"), ("keep", "keep", "godown"), ("care", "care", "veterinary centre"), ("nursery", "nursery", "tree nursery"),
)


def live_profiles():
    return select(Profile).where(Profile.status == "published").options(
        selectinload(Profile.district), selectinload(Profile.products), selectinload(Profile.facilities))


def does(p: Profile, stage: str) -> bool:
    types, kinds, _ = STAGES[stage]
    return p.type in types or any(f.kind in kinds for f in p.facilities)


def chain_for(crop: Commodity, everyone: list[Profile], people: list[Profile], levels: dict) -> list[dict]:
    chain, unsaid = [], [p for p in everyone if not p.products]
    for stage in CHAINS.get(crop.category, CHAINS["other"]):
        price_levels = STAGES[stage][2]
        here = [p for p in (everyone if stage in ANY_PRODUCT else people) if does(p, stage)]
        chain.append({
            "stage": stage, "count": len(here),
            # Mapped, but the profile does not say which crops it handles.
            "unsaid": 0 if stage in ANY_PRODUCT else sum(does(p, stage) for p in unsaid),
            "prices": [{key: levels[x][key] for key in ("level", "median")} for x in price_levels if x in levels],
            "people": [
                {"id": p.id, "name": p.name, "type": p.type, "district": p.district.name, "verified": p.verified_on is not None}
                for p in sorted(here, key=lambda p: (p.verified_on is None, p.name))[:12]
            ],
        })
    return chain


@router.get("/intelligence")
def crops(db: Db):
    """Every crop with something recorded about it."""
    producers, others, stock, wanted = Counter(), Counter(), Counter(), Counter()
    rows = select(Product.commodity_id, Profile.type, Profile.id).join(Profile).where(Profile.status == "published").distinct()
    for commodity_id, kind, _ in db.execute(rows):
        (producers if kind in PRODUCER_TYPES else others)[commodity_id] += 1
    for listing in db.scalars(live_listings().where(Listing.availability != "sold_out")):
        stock[listing.commodity_id] += 1
    for commodity_id in db.scalars(select(Requirement.commodity_id).where(PUBLIC_NEED)):
        wanted[commodity_id] += 1
    estimated = set(db.scalars(select(Estimate.commodity_id)))
    return [
        {"id": c.id, "name": c.name, "category": c.category, "producers": producers[c.id], "businesses": others[c.id]}
        for c in db.scalars(select(Commodity).order_by(Commodity.featured.desc(), Commodity.name))
        if c.featured or c.id in estimated or producers[c.id] + others[c.id] + stock[c.id] + wanted[c.id]
    ]


@router.get("/intelligence/{commodity_id}")
def crop_page(commodity_id: int, db: Db):
    crop = find(db, Commodity, commodity_id)
    everyone = db.scalars(live_profiles()).all()
    people = [p for p in everyone if any(x.commodity_id == crop.id for x in p.products)]
    price = prices(crop.name, db)

    regions = defaultdict(lambda: {"producers": 0, "quantity": Counter()})
    harvest, sowing = Counter(), Counter()
    for p in people:
        if p.type not in PRODUCER_TYPES:
            continue
        region = regions[(p.district_id, p.district.name, p.district.state)]
        region["producers"] += 1
        for item in (x for x in p.products if x.commodity_id == crop.id):
            region["quantity"][item.unit] += item.annual_quantity or 0
            harvest.update(set(item.harvest_months))
            sowing.update(set(item.sowing_months))

    needs = [requirement_out(r) for r in db.scalars(select(Requirement).where(PUBLIC_NEED, Requirement.commodity_id == crop.id))]
    names = {crop.name.lower()} | {x.name.lower() for p in people for x in p.products if x.commodity_id == crop.id}
    routes = db.scalars(
        select(Route).join(Profile, Route.profile_id == Profile.id)
        .where(Profile.status == "published", func.lower(Route.product).in_(names)).options(selectinload(Route.stops))
    ).all()
    trips = [
        {"id": r.id, "name": r.name, "profile_id": r.profile_id, "stops": [{"kind": s.kind, "name": s.name} for s in r.stops],
         "km": round(sum(s.distance_km or s.road_km or 0 for s in r.stops), 1) or None, "cost": sum(s.cost or 0 for s in r.stops) or None}
        for r in routes
    ]
    destinations = Counter(r["delivery_place"] for r in needs if r["delivery_place"])
    destinations.update(t["stops"][-1]["name"] for t in trips if t["stops"])
    levels = {x["level"]: x for x in price["levels"]}
    return {
        "id": crop.id, "name": crop.name, "category": crop.category,
        "regions": [
            {"district_id": key[0], "district": key[1], "state": key[2], "producers": r["producers"],
             "quantity": max(r["quantity"].values(), default=0) or None, "unit": max(r["quantity"], key=r["quantity"].get, default=None)}
            for key, r in sorted(regions.items(), key=lambda i: -i[1]["producers"])
        ],
        "estimates": [
            EstimateOut.model_validate(x)
            for x in db.scalars(select(Estimate).where(Estimate.commodity_id == crop.id).order_by(Estimate.year.desc(), Estimate.quantity.desc()))
        ],
        "chain": chain_for(crop, everyone, people, levels),
        "harvest": [harvest[m] for m in range(1, 13)], "sowing": [sowing[m] for m in range(1, 13)],
        "price": {"unit": price["unit"], "trend": price["trend"]}, "market": open_demand(db, crop.id),
        "clusters": [cluster_out(c) for c in published_clusters(db) if c.commodity_id == crop.id],
        "routes": trips[:12], "destinations": [{"name": n} for n, _ in destinations.most_common(8)],
        "opportunities": [
            OpportunityOut.model_validate(x)
            for x in db.scalars(select(Opportunity).where(Opportunity.published, Opportunity.commodity_id == crop.id).order_by(Opportunity.updated_at.desc()))
        ],
    }


@router.get("/opportunities", response_model=list[OpportunityOut])
def opportunities(db: Db):
    return db.scalars(select(Opportunity).where(Opportunity.published).order_by(Opportunity.updated_at.desc())).all()


def gaps(db: Db) -> list[dict]:
    """Drafts for the team, from this site's own records. Each says exactly which records it rests on."""
    found = []

    def add(kind, crop, district, gap, evidence, stakeholders):
        found.append({
            "commodity_id": crop.id, "commodity": crop.name, "district_id": district and district.id, "district": district and district.name,
            "gap": gap, "evidence": evidence, "stakeholders": stakeholders,
            "origin": f"{kind}:{crop.id}:{district.id if district else ''}",
        })

    everyone = db.scalars(live_profiles()).all()
    for crop in db.scalars(select(Commodity).order_by(Commodity.name)):
        people = [p for p in everyone if any(x.commodity_id == crop.id for x in p.products)]
        growers = defaultdict(list)
        for p in people:
            if p.type in PRODUCER_TYPES:
                growers[p.district].append(p)
        stages = CHAINS.get(crop.category, CHAINS["other"])
        for stage, kind, name in MISSING:
            if stage not in stages:
                continue
            for district, group in growers.items():
                if len(group) >= 2 and not any(p.district_id == district.id and does(p, stage) for p in everyone):
                    add(kind, crop, district, f"No {name} mapped in {district.name} for {crop.name}",
                        f"{len(group)} producers of {crop.name} are mapped in {district.name}, and no {name}. "
                        "One may exist that is not on the map yet: check before publishing.",
                        ", ".join(p.name for p in group[:6]))
        levels = {x["level"]: x for x in prices(crop.name, db)["levels"]}
        farm, shop = levels.get("farm_gate"), levels.get("retail")
        if farm and shop and min(farm["records"], shop["records"]) >= 3 and shop["median"] >= 2 * farm["median"]:
            add("price", crop, None, f"Shoppers pay {shop['median'] / farm['median']:.1f} times the farm price for {crop.name}",
                f"Middle price at the farm ₹{farm['median']:.12g} ({farm['records']} records), in shops ₹{shop['median']:.12g} ({shop['records']} records), past 12 months.",
                None)
        market = open_demand(db, crop.id)
        if market["wanted"] > market["for_sale"]:
            add("demand", crop, None, f"Buyers want more {crop.name} than is for sale",
                f"Open requirements: {market['wanted']:.12g} {market['unit']} in {market['requirements']} open requests. For sale now: {market['for_sale']:.12g} {market['unit']}.", None)
    # The heading is compared too, for those written before the origin was kept.
    written = {x for row in db.execute(select(Opportunity.gap, Opportunity.origin)) for x in row}
    return [x for x in found if x["gap"] not in written and x["origin"] not in written]
