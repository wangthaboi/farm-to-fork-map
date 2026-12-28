"""Dairy, animals, trees, and the facilities that a PACS or co-operative runs."""

from conftest import DARJEELING, KALIMPONG
from sqlalchemy import delete, select
from test_trade import publish

from app import seed
from app.db import SessionLocal
from app.models import Commodity, FacilityUse, Product, Profile, today

DRYER = {"kind": "drying", "name": "Solar dryer", "capacity": 500, "shared": True, "handles": "Ginger, turmeric"}


def crop_id(visitor, name):
    return next(c["id"] for c in visitor.get("/api/commodities").json() if c["name"] == name)


def test_a_dairy_herd_and_trees_are_shown_on_the_profile(visitor, admin, body):
    pid = publish(admin, body, type="dairy", products=[{"name": "दूध", "unit": "litre", "annual_quantity": 90000}],
                  herds=[{"animal": "cow", "breed": "Jersey cross", "count": 40, "in_milk": 25, "litres_a_day": 210, "vaccinated_on": str(today())}],
                  trees=[{"species": "Utis", "acres": 3.5, "planted_year": 2015, "harvest_from_year": 2030, "crop_below": "Large cardamom"}])
    page = visitor.get(f"/api/profiles/{pid}").json()
    assert page["herds"][0]["litres_a_day"] == 210 and page["trees"][0]["crop_below"] == "Large cardamom"
    chain = [s["stage"] for s in visitor.get(f"/api/intelligence/{crop_id(visitor, 'Milk')}").json()["chain"]]
    assert chain == ["grow", "care", "chill", "process", "wholesale", "retail"]
    # A clinic serves every herd, so it counts without naming a product.
    publish(admin, body, name="Hill clinic", type="veterinary", products=[])
    care = visitor.get(f"/api/intelligence/{crop_id(visitor, 'Milk')}").json()["chain"][1]
    assert (care["count"], care["people"][0]["name"]) == (1, "Hill clinic")
    for wrong in ({"herds": [{"animal": "cow", "count": 2, "in_milk": 3}]}, {"trees": [{"species": "Utis"}]}, {"herds": [{"animal": "dragon", "count": 1}]}):
        assert admin.post("/api/admin/profiles", json=body(**wrong)).status_code == 422


def test_a_society_with_a_dryer_closes_the_gap(visitor, admin, body):
    for name in ("One", "Two"):
        publish(admin, body, name=name, products=[{"name": "Ginger"}])
    gaps = lambda: [x["origin"] for x in admin.get("/api/admin/opportunities/suggestions").json()]  # noqa: E731
    ginger = crop_id(visitor, "Ginger")
    assert f"processing:{ginger}:{DARJEELING}" in gaps()
    publish(admin, body, name="Hill PACS", type="pacs", products=[{"name": "Ginger"}], facilities=[DRYER])
    assert f"processing:{ginger}:{DARJEELING}" not in gaps()
    stages = {s["stage"]: s for s in visitor.get(f"/api/intelligence/{ginger}").json()["chain"]}
    assert [p["name"] for p in stages["process"]["people"]] == ["Hill PACS"] and stages["grow"]["count"] == 3


def test_how_full_it_is_saves_at_once_and_keeps_its_history(visitor, admin, join, body):
    owner, other = join("producer"), join("producer", "other@example.com")
    private = {"kind": "godown", "name": "Back store", "capacity": 20}
    pid = publish(admin, body, type="pacs", owner_id=owner.user_id, facilities=[DRYER, private])
    dryer, store = owner.get("/api/my/profiles").json()[0]["facilities"]
    use = lambda client, f, used: client.put(f"/api/facilities/{f['id']}/used", json={"used": used}).status_code  # noqa: E731
    assert (use(owner, dryer, 100), use(owner, dryer, 150), use(owner, store, 5)) == (200, 200, 200)
    assert (use(owner, dryer, 501), use(other, dryer, 1), use(visitor, dryer, 1)) == (422, 404, 401)
    shown = {f["name"]: f for f in visitor.get(f"/api/profiles/{pid}").json()["facilities"]}
    assert shown["Solar dryer"]["used"] == 150 and shown["Solar dryer"]["unit"] == "kg a day"
    assert shown["Back store"]["used"] is None  # not open to others, so only the owner and the team see it

    # An edit waits for the team, and afterwards the same dryer still knows its readings.
    mine = owner.get("/api/my/profiles").json()[0]
    edit = body(type="pacs", facilities=[DRYER | {"capacity": 600}, {"kind": "grading", "name": "Grader"}])
    assert owner.put(f"/api/my/profiles/{pid}", json=edit).status_code == 200
    token = admin.get(f"/api/admin/profiles/{pid}").json()["review_token"]
    after = admin.post(f"/api/admin/profiles/{pid}/review", json={"token": token, "approve": True}).json()["facilities"]
    assert [(f["name"], f["capacity"], f["used"]) for f in after] == [("Solar dryer", 600, 150), ("Grader", None, None)]
    assert after[0]["id"] == mine["facilities"][0]["id"]
    with SessionLocal() as db:  # The second reading of a day replaces the first. The godown's went with it.
        assert [(r.used, r.on_date) for r in db.scalars(select(FacilityUse))] == [(150, today())]


def test_a_new_sector_reaches_a_database_in_use():
    """Products of a sector that has none are added once; a product the team already typed in is left alone and linked."""
    with SessionLocal() as db:
        db.execute(delete(Commodity).where(Commodity.category.in_(("dairy", "livestock", "agroforestry"))))
        db.add(Commodity(name="Cow's milk", category="other", names={}, aliases=["Milk"]))
        db.add(Profile(type="dairy", name="Old dairy", district_id=KALIMPONG, lat=27, lng=88.4, products=[Product(name="Ghiu", unit="kg")]))
        db.commit()
        before = len(db.scalars(select(Commodity)).all())
    for _ in range(2):
        seed.prepare_database()
    with SessionLocal() as db:
        names = db.scalars(select(Commodity.name)).all()
        assert len(names) == before + 11 and "Ghee" in names and "Milk" not in names
        assert db.scalar(select(Product)).commodity.name == "Ghee"


def test_new_profile_types_can_be_imported(admin):
    rows = "type,name,state,district\nVeterinary centre,Hill Vet,West Bengal,Kalimpong\nnursery,Green Nursery,West Bengal,Kalimpong\n"
    reply = admin.post("/api/admin/import?save=true", files={"file": ("p.csv", rows.encode(), "text/csv")}).json()
    assert reply["saved"] == 2 and {p["type"] for p in admin.get("/api/admin/profiles").json()} == {"nursery", "veterinary"}
