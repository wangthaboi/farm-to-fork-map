"""Members, crop pages, price labels, opportunities and the team's reports."""

from datetime import date, timedelta

import pytest

from app.api import public
from conftest import DARJEELING, KALIMPONG
from test_trade import publish

TODAY = date.today()


def ginger(visitor):
    return next(c["id"] for c in visitor.get("/api/commodities").json() if c["name"] == "Ginger")


@pytest.fixture
def group(admin, join, body):
    owner = join("producer")
    owner.pid = publish(admin, body, owner_id=owner.user_id, products=[
        {"name": "Adrak", "unit": "kg", "annual_quantity": 4000, "harvest_months": [11, 12], "farm_gate_price": 40}])
    return owner


def test_members_are_private_and_add_up(visitor, admin, group, join, body):
    add = lambda name, *produce: group.post("/api/my/members", json={  # noqa: E731
        "profile_id": group.pid, "name": name, "phone": "9800000001", "produce": [{"name": n, "quantity": q} for n, q in produce]})
    first = add("Asha", ("Ginger", 300), ("Turmeric", 50))
    assert first.status_code == 201 and add("Bina", ("adrak", 200)).status_code == 201
    listed = group.get(f"/api/my/members?profile_id={group.pid}").json()
    assert listed["combined"][0] == {"name": "Ginger", "unit": "kg", "quantity": 500, "members": 2}

    other = join("producer", "other@example.com")
    assert other.get(f"/api/my/members?profile_id={group.pid}").status_code == 404
    assert other.delete(f"/api/my/members/{first.json()['id']}").status_code == 404
    assert visitor.get(f"/api/my/members?profile_id={group.pid}").status_code == 401
    assert "Asha" not in visitor.get(f"/api/profiles/{group.pid}").text

    farmer = publish(admin, body, name="One farmer", type="farmer", owner_id=other.user_id)
    assert other.post("/api/my/members", json={"profile_id": farmer, "name": "Nobody"}).status_code == 409
    assert group.delete(f"/api/my/members/{first.json()['id']}").status_code == 204
    assert len(group.get(f"/api/my/members?profile_id={group.pid}").json()["members"]) == 1


def test_crop_page_marks_every_figure(visitor, admin, group, body):
    crop = ginger(visitor)
    publish(admin, body, name="A mill", type="processing", district_id=KALIMPONG, products=[{"name": "Ginger"}])
    publish(admin, body, name="A silent trader", type="trader", products=[])
    admin.post("/api/admin/estimates", json={"commodity_id": crop, "district_id": DARJEELING, "year": "2024-25", "quantity": 9e6, "source": "State report"})
    page = visitor.get(f"/api/intelligence/{crop}").json()
    assert page["regions"][0] | {"state": ""} == {
        "district_id": DARJEELING, "district": "Darjeeling", "state": "", "producers": 1, "quantity": 4000, "unit": "kg"}
    assert page["estimates"][0]["verified"] is False and page["estimates"][0]["source"] == "State report"
    stages = {s["stage"]: s for s in page["chain"]}
    assert (stages["grow"]["count"], stages["process"]["count"], stages["wholesale"]["count"], stages["wholesale"]["unsaid"]) == (1, 1, 0, 1)
    assert stages["grow"]["prices"][0]["median"] == 40
    for level, price in (("mandi", 60), ("wholesale", 75)):
        admin.post("/api/admin/prices", json={"product": "Ginger", "level": level, "price": price, "on_date": str(TODAY)})
    chain = {s["stage"]: s for s in visitor.get(f"/api/intelligence/{crop}").json()["chain"]}
    assert [(p["level"], p["median"]) for p in chain["wholesale"]["prices"]] == [("mandi", 60), ("wholesale", 75)]
    assert page["harvest"][10:] == [1, 1] and page["market"]["wanted"] == 0
    assert visitor.get("/api/intelligence/99999").status_code == 404
    assert [c["producers"] for c in visitor.get("/api/intelligence").json() if c["id"] == crop] == [1]


def test_home_prices_carry_a_label(visitor, admin, monkeypatch):
    monkeypatch.setattr(public, "weather_for", lambda district: None)
    for product, days, source in (("Ginger", 2, "Agmarknet via data.gov.in"), ("Orange", 2, "Our team"), ("Potato", 200, "Agmarknet via data.gov.in")):
        admin.post("/api/admin/prices", json={"product": product, "level": "mandi", "price": 50, "district_id": DARJEELING,
                                              "on_date": str(TODAY - timedelta(days=days)), "source": source})
    shown = visitor.get(f"/api/districts/{DARJEELING}/today").json()["prices"]
    assert {p["product"]: p["label"] for p in shown} == {"Ginger": "latest", "Orange": "indicative", "Potato": "historical"}


def test_prices_carry_a_label_and_seasons(visitor, admin):
    save = lambda days, **more: admin.post("/api/admin/prices", json={  # noqa: E731
        "product": "Adrak", "level": "mandi", "price": 50, "on_date": str(TODAY - timedelta(days=days)), "place": "Siliguri"} | more)
    from_feed = {"source": "Agmarknet via data.gov.in"}
    assert save(400).status_code == save(100, place="Old market").status_code == 201
    save(2, **from_feed), save(30, place="Bazar", **from_feed), save(1, place="Typed in")
    shown = visitor.get("/api/prices?product=Ginger").json()
    assert {m["place"]: m["label"] for m in shown["markets"]} == {
        "Siliguri": "latest", "Bazar": "indicative", "Typed in": "indicative", "Old market": "historical"}
    assert shown["seasons"] is None and shown["levels"][0]["records"] == 4 and shown["levels"][0]["label"] == "indicative"
    assert visitor.get("/api/prices?product=Ginger&months=24").json()["levels"][0]["records"] == 5
    for month in range(1, 9):
        save(0, on_date=f"{TODAY.year - 1}-{month:02}-10", price=month * 10)
    seasons = visitor.get("/api/prices?product=Ginger").json()["seasons"]
    assert seasons["level"] == "mandi" and seasons["months"][1] == 20


def test_opportunities_are_drafted_and_published_by_the_team(visitor, admin, group, body):
    publish(admin, body, name="Second group", products=[{"name": "Ginger"}])
    found = [x for x in admin.get("/api/admin/opportunities/suggestions").json() if "processor" in x["gap"]]
    assert found[0]["district"] == "Darjeeling" and "2 producers" in found[0]["evidence"]
    assert visitor.get("/api/admin/opportunities/suggestions").status_code == 401
    draft = {k: found[0][k] for k in ("commodity_id", "district_id", "gap", "evidence", "stakeholders", "origin")}
    saved = admin.post("/api/admin/opportunities", json=draft).json()
    assert visitor.get("/api/opportunities").json() == []
    assert not [x for x in admin.get("/api/admin/opportunities/suggestions").json() if x["gap"] == draft["gap"]]
    assert admin.put(f"/api/admin/opportunities/{saved['id']}", json=draft | {"published": True, "potential": "Shared dryer", "gap": "Reworded by the team"}).status_code == 200
    assert visitor.get("/api/opportunities").json()[0]["potential"] == "Shared dryer"
    assert "origin" not in visitor.get("/api/opportunities").json()[0]
    assert not [x for x in admin.get("/api/admin/opportunities/suggestions").json() if x["origin"] == draft["origin"]]
    assert len(visitor.get(f"/api/intelligence/{ginger(visitor)}").json()["opportunities"]) == 1
    assert admin.post("/api/admin/opportunities", json=draft | {"commodity_id": 99999}).status_code == 422


def test_sales_and_reports(visitor, admin, group, join):
    buyer = join("business")
    ask = {"profile_id": group.pid, "product": "Ginger", "quantity": 100, "unit": "kg", "delivery_place": "=cmd()"}
    made = buyer.post("/api/deals", json=ask)
    assert made.status_code == 201, made.text
    assert group.get("/api/my/sales").json()["products"] == []
    admin.put(f"/api/admin/deals/{made.json()['id']}", json={"status": "delivered", "final_quantity": 90, "final_price": 50})
    sold = group.get("/api/my/sales").json()
    assert sold["products"] == [{"product": "Ginger", "unit": "kg", "quantity": 90, "value": 4500, "orders": 1}] and sold["months"][0]["value"] == 4500

    report = admin.get("/api/admin/analytics").json()
    assert report["delivered_value"] == 4500 and report["months"][-1] == {"month": f"{TODAY:%Y-%m}", "enquiries": 1, "delivered": 1}
    for what in ("profiles", "listings", "requirements", "deals", "prices", "users", "estimates", "opportunities", "soil"):
        assert admin.get(f"/api/admin/export/{what}.csv").status_code == 200, what
    people = admin.get("/api/admin/export/users.csv").text
    assert "password" not in people and "producer@example.com" in people
    assert admin.get("/api/admin/export/login_sessions.csv").status_code == 404
    assert group.get("/api/admin/export/users.csv").status_code == 403 and visitor.get("/api/admin/analytics").status_code == 401
