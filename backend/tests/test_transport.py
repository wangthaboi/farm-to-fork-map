from datetime import timedelta
from itertools import permutations
from types import SimpleNamespace

import pytest
from test_trade import publish

from app import transport
from app.models import today

# Real places: Kalimpong, Melli on the way, and Siliguri.
KALIMPONG, MELLI, SILIGURI, NAMCHI = ("Kalimpong", 27.06, 88.47), ("Melli", 27.09, 88.45), ("Siliguri", 26.72, 88.42), ("Namchi", 27.17, 88.36)


def trip(kind, start, end, day=3, **more):
    return {
        "kind": kind, "from_name": start[0], "from_lat": start[1], "from_lng": start[2], "to_name": end[0], "to_lat": end[1], "to_lng": end[2],
        "leave_on": str(today() + timedelta(days=day)), "kg": 1000,
    } | more


@pytest.fixture
def people(admin, join, body):
    """Two producers and a business, each with an approved profile and a private phone number."""
    made = []
    for role, email in (("producer", "asha@example.com"), ("producer", "bina@example.com"), ("business", "ravi@example.com")):
        client = join(role, email)
        client.pid = publish(admin, body, name=f"Profile of {email[:4]}", owner_id=client.user_id, contact_phone="+91 98765 43210", contact_email=email)
        made.append(client)
    return made


def post(client, *args, **more):
    reply = client.post("/api/my/hauls", json=trip(*args, **more) | {"profile_id": client.pid})
    assert reply.status_code == 201, reply.text
    return reply.json()


def test_a_load_on_the_way_is_matched_and_the_team_connects_them(admin, people):
    asha, bina, _ = people
    space = post(asha, "space", KALIMPONG, SILIGURI, kg=3000, vehicle="Pickup")[0]
    assert space["matches"] == [] and space["free_kg"] == 3000
    load = post(bina, "load", MELLI, SILIGURI, kg=1200, goods="Ginger", day=4, flexible_days=1)[0]
    match = load["matches"][0]
    assert match["other"]["by"] == "Profile of asha" and match["detour_km"] <= 15
    told = asha.get("/api/my/notices").json()
    assert "A load fits your vehicle" in told[0]["subject"]
    answer = lambda who, haul, yes=True: who.post(f"/api/my/hauls/{haul['id']}/matches/{match['id']}", json={"yes": yes}).status_code  # noqa: E731
    assert (answer(bina, load), answer(asha, load)) == (204, 404)  # nobody answers for the other side
    assert admin.get("/api/admin/queue").json()["transport"] == []
    assert answer(asha, space) == 204
    waiting = admin.get("/api/admin/queue").json()["transport"]
    assert waiting[0]["load"]["contact"]["phone"] == "+91 98765 43210"

    everything = "".join(c.get(url).text for c in (asha, bina) for url in ("/api/my/hauls", "/api/hauls", "/api/my/notices"))
    assert "98765" not in everything and "@example.com" not in everything
    assert "from_lat" not in str(bina.get("/api/hauls").json())

    assert admin.post(f"/api/admin/matches/{match['id']}/arrange").status_code == 204
    assert admin.post(f"/api/admin/matches/{match['id']}/arrange").status_code == 409
    assert asha.get("/api/my/hauls").json()[0]["free_kg"] == 1800 and bina.get("/api/my/hauls").json()[0]["status"] == "arranged"
    assert asha.post(f"/api/my/hauls/{space['id']}/close").status_code == 409
    assert admin.post(f"/api/admin/matches/{match['id']}/undo").status_code == 204
    assert asha.get("/api/my/hauls").json()[0]["free_kg"] == 3000 and bina.get("/api/my/hauls").json()[0]["status"] == "open"
    assert "Called off the shared load Melli to Siliguri" in str([x["action"] for x in admin.get("/api/admin/activity").json()])


def test_the_empty_way_back_finds_a_load(people):
    asha, _, ravi = people
    out, back = post(asha, "space", KALIMPONG, SILIGURI, returns_on=str(today() + timedelta(days=4)), goods="Cabbage")
    assert (back["from_name"], back["to_name"], back["goods"]) == ("Siliguri", "Kalimpong", None)
    load = post(ravi, "load", SILIGURI, KALIMPONG, day=4, goods="Feed")[0]
    assert [m["other"]["id"] for m in load["matches"]] == [back["id"]]


@pytest.mark.parametrize("why, load", [
    ("another day", trip("load", KALIMPONG, SILIGURI, day=8)), ("too heavy", trip("load", KALIMPONG, SILIGURI, kg=1001)),
    ("other direction", trip("load", SILIGURI, KALIMPONG)), ("needs cooling", trip("load", KALIMPONG, SILIGURI, refrigerated=True)),
    ("far out of the way", trip("load", KALIMPONG, ("Gangtok", 27.33, 88.61))),
])
def test_what_does_not_fit_is_not_matched(people, why, load):
    asha, bina, _ = people
    post(asha, "space", KALIMPONG, SILIGURI)
    assert bina.post("/api/my/hauls", json=load | {"profile_id": bina.pid}).json()[0]["matches"] == [], why


def test_who_may_post(admin, visitor, join, body, people):
    asha, bina, _ = people
    good = trip("space", KALIMPONG, SILIGURI)
    refused = lambda client, **changes: client.post("/api/my/hauls", json=good | changes).status_code  # noqa: E731
    assert refused(visitor, profile_id=asha.pid) == 401 and refused(asha, profile_id=bina.pid) == 404
    assert refused(join("consumer"), profile_id=asha.pid) == 403 and refused(asha) == 404
    waiting = asha.post("/api/my/profiles", json=body(name="Not approved yet")).json()["id"]
    assert refused(asha, profile_id=waiting) == 409
    for changes in ({"leave_on": str(today() - timedelta(days=1))}, {"note": "Call 98765 43210"}, {"from_name": "a@b.in"}, {"to_name": "Same", "to_lat": 27.06, "to_lng": 88.47},
                    {"returns_on": str(today())}, {"kg": 0}):
        assert refused(asha, profile_id=asha.pid, **changes) == 422, changes
    assert visitor.get("/api/hauls").status_code == 401 and asha.get("/api/admin/transport").status_code == 403


def test_the_team_posts_for_a_driver_and_sees_a_shared_plan(admin, people):
    asha, bina, _ = people
    small, large = (admin.post("/api/admin/drivers", json={"name": f"Driver {kg}", "vehicle_type": "Truck", "capacity_kg": kg, "phone": "9811111111"}).json()["id"] for kg in (1500, 5000))
    post(asha, "load", NAMCHI, SILIGURI, kg=900), post(bina, "load", MELLI, SILIGURI, kg=800, day=4)
    plan = admin.get("/api/admin/transport").json()["plans"][0]
    assert [x["from_name"] for x in plan["loads"]] == ["Namchi", "Melli"] and plan["driver"]["id"] == large and plan["kg"] == 1700
    assert plan["km"] < plan["separate_km"]

    both = trip("space", KALIMPONG, SILIGURI)
    assert admin.post("/api/admin/hauls", json=both).status_code == 422
    made = admin.post("/api/admin/hauls", json=both | {"driver_id": small, "from_name": "Namchi", "from_lat": 27.17, "from_lng": 88.36})
    assert made.status_code == 201, made.text
    assert made.json()[0]["vehicle"] == "Truck" and made.json()[0]["matches"][0]["my_answer"] is True
    seen = asha.get("/api/my/hauls").text
    assert "Driver 1500" not in seen and "9811111111" not in seen


def test_the_pickup_order_is_the_shortest():
    points = [(27.0, 88.1), (27.3, 88.6), (26.9, 88.5), (27.1, 88.3), (27.2, 88.2)]
    finish = (26.72, 88.42)
    walk = lambda order: transport.length([*(points[i] for i in order), finish])  # noqa: E731
    assert walk(transport.pickup_order(points, finish)) == min(walk(o) for o in permutations(range(5)))
    many = [(27 + i / 50, 88.3) for i in range(9)]
    assert transport.pickup_order(many, finish) == [8, 7, 6, 5, 4, 3, 2, 1, 0]


def test_a_load_is_only_grouped_when_it_saves_distance():
    make = lambda start, **more: SimpleNamespace(id=1, from_lat=start[1], from_lng=start[2], to_lat=26.72, to_lng=88.42, to_name="Siliguri", leave_on=today(), flexible_days=0, kg=10, refrigerated=False, **more)  # noqa: E731
    west, east = ("West", 26.72, 88.0), ("East", 26.72, 88.84)
    assert transport.shared_plans([make(west), make(east)], []) == []
    assert transport.shared_plans([make(KALIMPONG), make(MELLI)], [])[0]["driver"] is None
    van = SimpleNamespace(capacity_kg=25, refrigerated=False)  # Room for two of the three, so the third is left for another trip.
    assert [(len(p["loads"]), p["driver"]) for p in transport.shared_plans([make(KALIMPONG), make(MELLI), make(NAMCHI)], [van])] == [(2, van)]
