"""Fills a separate demonstration database with made-up records, so full pages can be seen before real data exists.

    DATABASE_URL=sqlite:///demo.db python -m app.demo

Refuses to run on any database whose file name does not contain "demo". The site shows a banner on such a database.
"""

import json
import random
from datetime import timedelta

from sqlalchemy import select

from app.api.admin import load_chatbot_notes
from app.api.clusters import suggestions
from app.config import FRONTEND_DIR, IS_DEMO
from app.db import SessionLocal
from app.models import (
    Cluster, ClusterMember, CustomerReview, Deal, Driver, Estimate, FacilityUse, Haul, Listing, Member, MemberProduce, Message, Offer, Opportunity, Price, Profile,
    Report, Requirement, Route, User, now,
)
from app.schemas import PRODUCER_TYPES, AdminProfileIn, ListingIn, RouteIn
from app.seed import create_admin, prepare_database
from app.services import apply_listing, apply_profile, apply_route, commodity_for
from app.transport import find_matches

DARJEELING, KALIMPONG, GANGTOK, NAMCHI = 309, 702, 225, 227
SOURCE = "Demonstration data"
CROP = {  # sowing, harvest, yearly kg, cost, farm gate
    "Large cardamom": ([6, 7], [9, 10, 11], 4000, 700, 950), "Ginger": ([2, 3], [10, 11, 12], 32000, 28, 42),
    "Orange": ([6, 7], [11, 12, 1], 26000, 22, 38), "Tea": ([], [3, 4, 5, 6, 7, 8, 9, 10, 11], 18000, 210, 320),
    "Turmeric": ([4, 5], [12, 1, 2], 9000, 35, 58), "Cabbage": ([7, 8], [11, 12, 1], 40000, 9, 15),
    "Potato": ([1, 2], [5, 6], 52000, 12, 19), "Cauliflower": ([8, 9], [12, 1, 2], 21000, 14, 24),
    "Milk": ([], list(range(1, 13)), 73000, 32, 44), "Chhurpi": ([], [4, 5, 6, 7, 8, 9], 900, 420, 640), "Broom grass": ([5, 6], [2, 3], 6000, 30, 62),
}
# type, name, district, block, village, lat, lng, members, crops
PROFILES = [
    ("fpo", "Demo Algarah Spice Growers", KALIMPONG, "Kalimpong II", "Algarah", 27.1217, 88.5797, 212, ["Large cardamom", "Ginger"]),
    ("farmer", "Demo Farm, Pedong", KALIMPONG, "Kalimpong II", "Pedong", 27.1611, 88.6150, None, ["Large cardamom"]),
    ("shg", "Demo Lolaygaon Women's Group", KALIMPONG, "Kalimpong II", "Lolaygaon", 27.0170, 88.5630, 14, ["Turmeric", "Cabbage"]),
    ("farmer", "Demo Farm, Kaffer", KALIMPONG, "Kalimpong II", "Kaffer", 27.0290, 88.5520, None, ["Orange", "Ginger"]),
    ("cooperative", "Demo Gorubathan Producers", KALIMPONG, "Gorubathan", "Gorubathan", 26.9680, 88.7000, 96, ["Ginger", "Turmeric"]),
    ("fpo", "Demo Sittong Orange Growers", DARJEELING, "Kurseong", "Sittong", 26.9250, 88.3750, 148, ["Orange"]),
    ("farmer", "Demo Orchard, Latpanchar", DARJEELING, "Kurseong", "Latpanchar", 26.9190, 88.4090, None, ["Orange", "Large cardamom"]),
    ("shg", "Demo Mirik Growers", DARJEELING, "Mirik", "Mirik", 26.8870, 88.1870, 18, ["Orange", "Cauliflower"]),
    ("cluster", "Demo Tea Growers, Kurseong", DARJEELING, "Kurseong", "Kurseong", 26.8810, 88.2780, 64, ["Tea"]),
    ("farmer", "Demo Small Tea Farm, Lebong", DARJEELING, "Darjeeling Pulbazar", "Lebong", 27.0560, 88.2740, None, ["Tea"]),
    ("pacs", "Demo Society, Bijanbari", DARJEELING, "Darjeeling Pulbazar", "Bijanbari", 27.0720, 88.1960, 310, ["Potato", "Cabbage"]),
    ("dairy", "Demo Hill Dairy", DARJEELING, "Jorebunglow Sukhiapokhri", "Sukhiapokhri", 27.0010, 88.1660, 72, []),
    ("fpo", "Demo Namchi Ginger Growers", NAMCHI, "Namchi", "Namchi", 27.1667, 88.3639, 187, ["Ginger", "Orange"]),
    ("farmer", "Demo Farm, Ravangla", NAMCHI, "Ravangla", "Ravangla", 27.3060, 88.3640, None, ["Large cardamom", "Potato"]),
    ("shg", "Demo Rumtek Growers", GANGTOK, "Rumtek", "Rumtek", 27.2890, 88.5620, 12, ["Cauliflower", "Cabbage"]),
    ("collection", "Demo Collection Centre, Kalimpong", KALIMPONG, "Kalimpong I", "Kalimpong", 27.0594, 88.4706, None, ["Large cardamom", "Ginger"]),
    ("processing", "Demo Spice Drying Unit", KALIMPONG, "Kalimpong I", "Chandraloke", 27.0720, 88.4760, None, ["Large cardamom"]),
    ("cold_storage", "Demo Cold Store, Siliguri", DARJEELING, "Matigara", "Matigara", 26.7215, 88.3860, None, []),
    ("mandi", "Demo Wholesale Yard, Siliguri", DARJEELING, "Matigara", "Siliguri", 26.7240, 88.4175, None, []),
    ("wholesaler", "Demo Spice Traders, Siliguri", DARJEELING, "Matigara", "Siliguri", 26.7120, 88.4260, None, ["Large cardamom", "Ginger", "Turmeric"]),
    ("hotel", "Demo Hill Hotel, Darjeeling", DARJEELING, "Darjeeling Pulbazar", "Darjeeling", 27.0430, 88.2660, None, []),
    ("exporter", "Demo Tea Exporter", DARJEELING, "Matigara", "Siliguri", 26.7300, 88.4050, None, ["Tea"]),
    ("farmer", "Demo Orchard, Mungpoo", DARJEELING, "Rangli Rangliot", "Mungpoo", 26.9780, 88.3700, None, ["Orange", "Broom grass"]),
    ("shg", "Demo Milk Group, Pokhriabong", DARJEELING, "Jorebunglow Sukhiapokhri", "Pokhriabong", 26.9560, 88.1720, 16, ["Milk"]),
    ("farmer", "Demo Hill Farm, Maneybhanjang", DARJEELING, "Jorebunglow Sukhiapokhri", "Maneybhanjang", 26.9870, 88.1200, None, ["Milk", "Chhurpi"]),
    ("cooperative", "Demo Broom Growers, Bara Mangwa", KALIMPONG, "Kalimpong I", "Bara Mangwa", 27.0530, 88.4270, 58, ["Broom grass"]),
    ("veterinary", "Demo Animal Clinic, Kalimpong", KALIMPONG, "Kalimpong I", "Kalimpong", 27.0650, 88.4680, None, []),
    ("nursery", "Demo Forest Nursery, Kurseong", DARJEELING, "Kurseong", "Kurseong", 26.8790, 88.2830, None, []),
]
# profile: its animals, trees and facilities. The last number of a facility is how much is in use.
MORE = {
    1: {"herds": [{"animal": "goat", "breed": "Black Bengal", "count": 14}], "trees": [{"species": "Utis", "count": 220, "planted_year": 2014, "harvest_from_year": 2032, "crop_below": "Large cardamom"}]},
    2: {"trees": [{"species": "Bamboo", "acres": 1.5, "planted_year": 2019, "harvest_from_year": 2024}]},
    4: {"facilities": [("drying", "Demo solar dryer, Gorubathan", 600, True, "Ginger, turmeric", 180)]},
    10: {"facilities": [("godown", "Demo seed and fertiliser godown", 200, True, "Seed, fertiliser, potatoes", 62), ("machine_hire", "Demo power tillers", 4, True, "Power tillers", 1),
                        ("cold_storage", "Demo small cold room", 12, True, "Potatoes, cabbage", 3)]},
    11: {"herds": [{"animal": "cow", "breed": "Jersey cross", "count": 210, "in_milk": 128, "litres_a_day": 940}],
         "facilities": [("milk_chilling", "Demo bulk milk cooler", 2000, True, "Milk", 1240)]},
    16: {"facilities": [("drying", "Demo cardamom dryer", 900, True, "Large cardamom", 790)]},
    17: {"facilities": [("cold_storage", "Demo cold store, chamber A", 450, True, "Fruit, vegetables", 396), ("cold_storage", "Demo cold store, chamber B", 450, False, None, 240)]},
    23: {"herds": [{"animal": "cow", "breed": "Holstein cross", "count": 46, "in_milk": 31, "litres_a_day": 205}, {"animal": "goat", "count": 38}]},
    24: {"herds": [{"animal": "yak", "breed": "Dzo", "count": 9, "in_milk": 4, "litres_a_day": 14}, {"animal": "bees", "count": 12}]},
    25: {"trees": [{"species": "Broom grass", "acres": 24, "planted_year": 2021, "harvest_from_year": 2023}], "facilities": [("grading", "Demo broom sorting shed", 800, True, "Broom grass", 0)]},
}
ROUTES = [("cardamom", 0, "Large cardamom", [("harvest", "Algarah", 0), ("collection", "Demo Collection Centre, Kalimpong", 15), ("mandi", "Demo Wholesale Yard, Siliguri", 18)]),
          ("orange", 5, "Orange", [("harvest", "Sittong", 5), ("collection", "Collection point, Sevoke", None), ("mandi", "Demo Wholesale Yard, Siliguri", 18)]),
          ("ginger", 12, "Ginger", [("harvest", "Namchi", 12), ("collection", "Collection point, Melli", None), ("buyer", "Demo Spice Traders, Siliguri", 19)])]
PRICES = {"Large cardamom": (1150, 1500, 1900), "Ginger": (56, 72, 110), "Orange": (52, 68, 105), "Turmeric": (78, 96, 150), "Cabbage": (18, 24, 38), "Potato": (22, 27, 36)}

# profile, crop, kg, price, smallest order, availability, days to harvest, extra fields
LISTINGS = [
    (0, "Large cardamom", 640, 1240, 5, "available", -50, {"variety": "Varlangey", "grade": "A", "packaging": "25 kg lined sacks", "quality": "Smoke-free drying, 11% moisture", "certification": "Organic (PGS-India)", "delivery": True}),
    (0, "Ginger", 5200, 58, 50, "available", -20, {"grade": "Washed", "packaging": "50 kg mesh sacks", "sale": "bulk"}),
    (1, "Large cardamom", 85, 1290, 1, "available", -45, {"variety": "Sawney"}),
    (2, "Turmeric", 480, 92, 5, "upcoming", 20, {"quality": "Whole fingers, sun dried"}),
    (3, "Orange", 900, 64, 10, "available", -5, {"variety": "Darjeeling mandarin", "packaging": "20 kg crates"}),
    (5, "Orange", 12000, 56, 100, "available", -10, {"variety": "Darjeeling mandarin", "grade": "60 to 70 mm", "sale": "bulk", "delivery": True}),
    (8, "Tea", 380, 420, 2, "available", -40, {"variety": "Autumn flush", "grade": "Whole leaf", "packaging": "5 kg paper sacks"}),
    (10, "Cabbage", 7400, 21, 100, "available", -3, {"sale": "bulk"}),
    (12, "Ginger", 8800, 54, 100, "available", -15, {"delivery": True, "sale": "bulk", "quality": "Bold rhizomes, low fibre"}),
    (14, "Cauliflower", 650, 32, 10, "available", -2, {}),
    (6, "Orange", 40, None, 5, "sold_out", -25, {}),
]


def fill_market(db, people: list[Profile], today) -> None:
    """Made-up trade: something in every state, so each page and each part of the team's queue can be seen."""
    farmer, buyer, consumer = (
        User(email=f"{role}@demo.test", name=f"Demo {role}", role=kind, organisation=place, email_alerts=False)
        for role, kind, place in (("farmer", "producer", None), ("buyer", "business", "Demo Spice House, Siliguri"), ("consumer", "consumer", None))
    )
    db.add_all([farmer, buyer, consumer])
    people[0].owner = people[1].owner = farmer
    people[19].owner = buyer
    db.flush()

    def day(n):
        return today + timedelta(days=n)

    listings = []
    for who, crop, kg, price, least, when, harvest, extra in LISTINGS:
        item = Listing(profile_id=people[who].id, status="published")
        apply_listing(db, item, ListingIn(profile_id=people[who].id, name=crop, quantity=kg, price=price, min_order=least, availability=when, harvest_date=day(harvest), **extra))
        listings.append(item)
    waiting = Listing(profile_id=people[0].id, status="pending", review_token="demo-listing")
    apply_listing(db, waiting, ListingIn(profile_id=people[0].id, name="Turmeric", quantity=300, price=95, min_order=5, description="First harvest of the season."))
    db.add_all([*listings, waiting])

    def need(who, crop, kg, price, place, status="open", **more):
        item = Requirement(buyer_id=who.id, product=crop, commodity=commodity_for(db, crop), quantity=kg, unit="kg", target_price=price, delivery_place=place, status=status, **more)
        db.add(item)
        return item

    ginger = need(buyer, "Ginger", 2000, 60, "Siliguri", needed_by=day(14), quality="Washed, medium to bold, less than 2% broken", frequency="monthly")
    need(buyer, "Large cardamom", 300, 1200, "Siliguri", needed_by=day(30), quality="Grade A, moisture below 12%")
    need(consumer, "Orange", 20, 70, "Darjeeling", needed_by=day(5))
    need(buyer, "Turmeric", 800, 90, "Siliguri", status="pending", needed_by=day(40), frequency="season")
    db.flush()
    for who, price, kg, status, delivery, note in ((12, 55, 2000, "shared", True, "Can load within two days."), (0, 58, 2000, "shared", False, None), (4, 53, 900, "shared", False, "Rest after two weeks."), (3, 57, 600, "pending", False, None)):
        db.add(Offer(requirement_id=ginger.id, profile_id=people[who].id, price=price, quantity=kg, status=status, delivery=delivery, note=note, available_from=day(3)))

    def deal(who, person, crop, kg, price, status, **more):
        item = Deal(profile_id=people[who].id, buyer_id=person.id, buyer_name=person.organisation or person.name, buyer_type=person.role, product=crop,
                    commodity=commodity_for(db, crop), quantity=kg, unit="kg", offer_price=price, status=status, **more)
        db.add(item)
        return item

    done = deal(0, buyer, "Large cardamom", 120, 1200, "delivered", final_price=1220, final_quantity=120, fulfilment="delivery", delivery_place="Siliguri", created_at=now() - timedelta(days=21), agreed_at=now() - timedelta(days=16), delivered_at=now() - timedelta(days=12))
    deal(5, consumer, "Orange", 25, 60, "delivered", final_price=60, final_quantity=25, fulfilment="pickup", created_at=now() - timedelta(days=11), agreed_at=now() - timedelta(days=9), delivered_at=now() - timedelta(days=8))
    talk = deal(0, buyer, "Ginger", 1500, 52, "contacted", fulfilment="delivery", delivery_place="Siliguri", listing_id=listings[1].id)
    deal(1, consumer, "Large cardamom", 2, None, "new", fulfilment="pickup", listing_id=listings[2].id)
    deal(5, buyer, "Orange", 1000, 55, "agreed", final_price=56, final_quantity=1000, fulfilment="delivery", delivery_place="Siliguri", created_at=now() - timedelta(days=6), agreed_at=now() - timedelta(days=1))
    db.flush()
    db.add_all([
        CustomerReview(deal_id=done.id, profile_id=people[0].id, rating=5, comment="Dry, clean and well packed. Arrived on the day we agreed.", status="published"),
        Message(deal_id=talk.id, sender="buyer", body="Can you pack this in 25 kg sacks?", to_producer=True, handled=True),
        Message(deal_id=talk.id, sender="producer", body="Yes, 25 kg sacks are fine. We can give 55 rupees for 1,500 kg.", price=55, to_buyer=True, handled=True),
        Message(deal_id=talk.id, sender="buyer", body="We can do 54 if you load on Monday.", price=54, quantity=1500),
        Report(listing_id=listings[10].id, reason="not_available", details="Shown last week but nobody has oranges left."),
    ])


def fill_intelligence(db, people: list[Profile]) -> None:
    for name, village, produce in (
        ("Demo member Asha", "Algarah", [("Ginger", 420), ("Large cardamom", 35)]), ("Demo member Bina", "Algarah", [("Ginger", 260)]),
        ("Demo member Chewang", "Pedong", [("Large cardamom", 60), ("Turmeric", 90)]), ("Demo member Dawa", "Pedong", [("Ginger", 310), ("Turmeric", 45)]),
    ):
        db.add(Member(profile_id=people[0].id, name=name, village=village, produce=[
            MemberProduce(name=crop, quantity=kg, unit="kg", commodity=commodity_for(db, crop)) for crop, kg in produce]))
    for crop, district, tonnes, verified in (
        ("Large cardamom", KALIMPONG, 900, True), ("Large cardamom", DARJEELING, 420, False), ("Ginger", KALIMPONG, 7600, True), ("Ginger", DARJEELING, 5100, False),
        ("Orange", DARJEELING, 9800, True), ("Tea", DARJEELING, 6200, True), ("Turmeric", KALIMPONG, 640, False),
    ):
        db.add(Estimate(commodity=commodity_for(db, crop), district_id=district, year="2025-26", quantity=tonnes * 1000, unit="kg", verified=verified, source=SOURCE))
    for crop, district, gap, evidence, who, idea, potential in (
        ("Ginger", KALIMPONG, "No washing and grading unit near Kalimpong", "Made up: several groups sell unwashed ginger, and buyers ask for washed roots.",
         "Producer groups, Siliguri wholesalers", "One shared washing line at a collection centre", "A better grade could sell to buyers who now refuse unwashed roots"),
        ("Orange", DARJEELING, "Fruit is lost between picking and the market", "Made up: no cold store is mapped within 60 km of the orchards.",
         "Orchard groups, transporters", "Small cold rooms near the road head", "Longer selling season"),
    ):
        db.add(Opportunity(published=True, commodity=commodity_for(db, crop), district_id=district, gap=gap, evidence=evidence, stakeholders=who, intervention=idea, potential=potential))


def fill_transport(db, people: list[Profile], today) -> None:
    """Journeys that match each other, a cluster for the public map, and a year of readings for one cold store."""
    db.add_all([
        Driver(name="Demo driver Pasang", vehicle_type="Pickup", capacity_kg=1500, areas="Kalimpong to Siliguri", consent=True, phone="+91 90000 00001"),
        Driver(name="Demo driver Sunil", vehicle_type="Small truck", capacity_kg=4000, areas="Darjeeling hills", consent=True, phone="+91 90000 00002"),
        Driver(name="Demo driver Tashi", vehicle_type="Refrigerated truck", capacity_kg=6000, refrigerated=True, areas="Sikkim and North Bengal", phone="+91 90000 00003"),
    ])
    town = {"Siliguri": (26.7120, 88.4260), "Kalimpong": (27.0594, 88.4706)}
    for who, kind, start, end, days, kg, extra in (
        (0, "space", "Kalimpong", "Siliguri", 4, 2500, {"vehicle": "Pickup", "note": "Leaves at six in the morning"}),
        (0, "space", "Siliguri", "Kalimpong", 5, 4000, {"vehicle": "Pickup"}),
        (3, "load", None, "Siliguri", 4, 800, {"goods": "Orange", "flexible_days": 1}),
        (2, "load", None, "Siliguri", 5, 480, {"goods": "Turmeric", "flexible_days": 2}),
        (25, "load", None, "Siliguri", 5, 950, {"goods": "Broom grass", "flexible_days": 2}),
        (19, "load", "Siliguri", "Kalimpong", 6, 1800, {"goods": "Packing sacks", "flexible_days": 1}),
        (12, "load", None, "Siliguri", 7, 5200, {"goods": "Ginger", "flexible_days": 2}),
    ):
        p = people[who]
        a, b = town.get(start, (p.lat, p.lng)), town[end]
        haul = Haul(profile_id=p.id, kind=kind, from_name=start or p.village, from_lat=a[0], from_lng=a[1], to_name=end, to_lat=b[0], to_lng=b[1],
                    leave_on=today + timedelta(days=days), kg=kg, **{"flexible_days": 0, **extra})
        db.add(haul)
        db.flush()
        for match in find_matches(db, haul)[:1]:
            if haul.goods == "Orange":
                match.space_yes = match.load_yes = True
    for group in suggestions(db):
        if group["commodity"] in ("Orange", "Milk"):
            db.add(Cluster(published=True, name=group["name"], kind=group["kind"], commodity_id=group["commodity_id"], district_id=group["district_id"], boundary=group["boundary"],
                           note="Made up, to show how a cluster looks.", members=[ClusterMember(profile_id=m["id"]) for m in group["members"]]))
    for store in people[17].facilities:
        for month in range(1, 12):
            store.history.append(FacilityUse(on_date=today - timedelta(days=30 * month), used=round(store.capacity * (0.35 + 0.05 * month))))


def fill() -> None:
    random.seed(7)
    chains = json.loads((FRONTEND_DIR / "src/data/chains.json").read_text("utf-8"))
    today = now().date()
    with SessionLocal() as db:
        if db.scalar(select(Profile.id).limit(1)):
            raise SystemExit("This demonstration database already has records")
        people = []
        for number, (kind, name, district, block, village, lat, lng, members, crops) in enumerate(PROFILES):
            more = MORE.get(number, {})
            stores = more.get("facilities", [])
            products = []
            for crop in crops:
                if kind not in PRODUCER_TYPES:
                    products.append({"name": crop})
                    continue
                sowing, harvest, amount, cost, farm = CROP[crop]
                products.append({"name": crop, "unit": "litre" if crop == "Milk" else "kg", "annual_quantity": amount * (1 if members else 0.05), "sowing_months": sowing,
                                 "harvest_months": harvest, "cost_price": cost, "farm_gate_price": farm})
            data = AdminProfileIn(type=kind, name=name, district_id=district, block=block, village=village, lat=lat, lng=lng, member_count=members,
                                  description="A made-up record that shows how this page looks.", source=SOURCE, status="published", products=products, herds=more.get("herds", []), trees=more.get("trees", []),
                                  facilities=[dict(zip(("kind", "name", "capacity", "shared", "handles"), x)) for x in stores])
            profile = Profile()
            apply_profile(db, profile, data)
            for facility, (*_, used) in zip(profile.facilities, stores):
                facility.used, facility.used_on, facility.history = used, today, [FacilityUse(on_date=today, used=used)]
            db.add(profile)
            people.append(profile)
        for person in people[::3]:
            person.verified_on = today
        db.flush()

        for chain, owner, crop, stops in ROUTES:
            path = chains[chain]["path"]
            middle = min(range(len(path)), key=lambda i: abs(i / len(path) - chains[chain]["middle"]))
            points = [path[0], path[middle], path[-1]]
            route = Route()
            apply_route(db, route, RouteIn(profile_id=people[owner].id, name=f"{stops[0][1]} to Siliguri", product=crop, stops=[
                {"kind": kind, "name": name, "profile_id": people[who].id if who is not None else None, "lng": at[0], "lat": at[1],
                 **({"mode": "pickup", "distance_km": chains[chain]["km"][i - 1]} if i else {})}
                for i, ((kind, name, who), at) in enumerate(zip(stops, points))]))
            db.add(route)
            for stop, line in zip(route.stops[1:], (path[: middle + 1], path[middle:])):
                stop.path = [[lat, lng] for lng, lat in line]

        for crop, levels in PRICES.items():
            crop_id = commodity_for(db, crop).id
            for level, base in zip(("mandi", "wholesale", "retail"), levels):
                for week in range(65):
                    swing = 1 + 0.12 * ((week % 13) / 13 - 0.5) + random.uniform(-0.04, 0.04)
                    for district in (DARJEELING, KALIMPONG):
                        db.add(Price(product=crop, commodity_id=crop_id, level=level, price=round(base * swing), on_date=today - timedelta(days=7 * week),
                                     district_id=district, place="Demo market", source=SOURCE))
        fill_market(db, people, today)
        fill_intelligence(db, people)
        fill_transport(db, people, today)
        load_chatbot_notes(db)
        db.commit()


if __name__ == "__main__":
    if not IS_DEMO:
        raise SystemExit('Set DATABASE_URL to a file with "demo" in its name, for example sqlite:///demo.db')
    prepare_database()
    fill()
    create_admin("admin@demo.test")
    print("Demonstration database ready. To sign in, add admin@, farmer@, buyer@ or consumer@demo.test as a user in Supabase Auth.")
