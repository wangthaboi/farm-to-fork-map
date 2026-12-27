from datetime import timedelta

from conftest import ADMIN, DARJEELING, KALIMPONG

from app.db import SessionLocal
from app.models import AuditLog, today
from test_import import send
from test_market import farm  # noqa: F401  The fixture.
from test_trade import publish


def said(admin):
    return [x["action"] for x in admin.get("/api/admin/activity").json()]


def test_dates_cannot_be_in_the_future(admin, body):
    ahead = str(today() + timedelta(days=1))
    price = {"product": "Ginger", "level": "mandi", "price": 90, "district_id": DARJEELING}
    soil = {"district_id": DARJEELING, "ph": 5.5}
    for path, form, day in (("prices", price, "on_date"), ("soil", soil, "tested_on"), ("profiles", body(), "checked_on")):
        refused = admin.post(f"/api/admin/{path}", json=form | {day: ahead})
        assert refused.status_code == 422 and "cannot be in the future" in refused.text
        assert admin.post(f"/api/admin/{path}", json=form | {day: str(today())}).status_code == 201


def test_a_soil_test_needs_a_result(admin):
    empty = {"district_id": DARJEELING, "tested_on": "2026-01-05"}
    assert "at least one result" in admin.post("/api/admin/soil", json=empty).text
    assert admin.post("/api/admin/soil", json=empty | {"nitrogen": 0}).status_code == 201


def test_only_an_unused_crop_can_be_deleted(visitor, admin):
    kind = visitor.get("/api/commodities").json()[0]["category"]
    crop = admin.post("/api/admin/commodities", json={"name": "Added by mistake", "category": kind})
    path = f"/api/admin/commodities/{crop.json()['id']}"
    estimate = {"commodity_id": crop.json()["id"], "district_id": DARJEELING, "year": "2025", "quantity": 5, "source": "Report"}
    saved = admin.post("/api/admin/estimates", json=estimate).json()
    assert visitor.delete(path).status_code == 401
    refused = admin.delete(path)
    assert refused.status_code == 409 and "Added by mistake" in refused.text
    admin.delete(f"/api/admin/estimates/{saved['id']}")
    assert admin.delete(path).status_code == 204 and admin.delete(path).status_code == 404
    assert "Deleted the crop Added by mistake" in said(admin)


def test_a_crop_in_an_order_typed_by_the_team_stays(admin, body):
    crop = admin.post("/api/admin/commodities", json={"name": "Test crop", "category": "other"}).json()["id"]
    deal = {"profile_id": publish(admin, body), "buyer_name": "Hotel", "buyer_type": "business", "product": "test crop", "quantity": 5}
    assert admin.post("/api/admin/deals", json=deal).status_code == 201
    assert admin.delete(f"/api/admin/commodities/{crop}").status_code == 409


def test_a_refusal_needs_a_reason(admin, farm, body):
    farm.put(f"/api/my/profiles/{farm.pid}", json=body(name="Renamed"))
    token = admin.get(f"/api/admin/profiles/{farm.pid}").json()["review_token"]
    review = f"/api/admin/profiles/{farm.pid}/review"
    refused = admin.post(review, json={"token": token, "approve": False, "note": "   "})
    assert refused.status_code == 422 and "Write a note" in refused.text
    assert admin.post(review, json={"token": token, "approve": False, "note": "Wrong name"}).status_code < 300
    assert said(admin)[0] == "Did not approve the profile Test FPO"


def test_the_activity_log_reads_plainly(admin, join):
    join("producer")
    person = next(u for u in admin.get("/api/admin/users").json() if u["email"] != ADMIN[0])
    for active in (False, True):
        assert admin.put(f"/api/admin/users/{person['id']}", json={"active": active}).status_code < 300
    admin.put(f"/api/admin/districts/{KALIMPONG}", json={"mapping": True})
    with SessionLocal() as db:
        db.add(AuditLog(user_id=None, action=f"PUT users/{person['id']}"))  # Written before this wording.
        db.commit()
    name = person["name"]
    assert said(admin)[:4] == [
        f"Changed the account {name}", "Marked as being mapped: the district Kalimpong",
        f"Switched on the account {name}", f"Switched off the account {name}",
    ]
    admin.put("/api/me", json={"name": "Team", "email_alerts": False, "sms_alerts": False})
    assert said(admin)[0] == "Changed their own details"
    assert {"id": KALIMPONG, "name": "Kalimpong", "state": "West Bengal"} in admin.get("/api/admin/connections").json()["mapping"]


def test_import_reads_what_people_write(admin):
    text = "type,name,state,district,checked_on,lat,lng\n"
    text += "FPO,One,West Bengal,Darjeeling,25-12-2025,27.04,88.26\nself-help Group,Two,West Bengal,Darjeeling,5/1/2026,,\n"
    text += "Cold storage,Three,West Bengal,Darjeeling,2026-01-05,,\n"
    done = send(admin, text, save=True).json()
    assert done["saved"] == 3 and [r["errors"] for r in done["rows"]] == [[], [], []]
    assert done["rows"][0]["at"] and done["rows"][0]["district_id"] == DARJEELING and done["rows"][1]["at"] is None
    listed = admin.get("/api/admin/profiles").json()
    kept = {p["name"]: (p["type"], admin.get(f"/api/admin/profiles/{p['id']}").json()["checked_on"]) for p in listed}
    assert kept == {"One": ("fpo", "2025-12-25"), "Two": ("shg", "2026-01-05"), "Three": ("cold_storage", "2026-01-05")}

    bad = "type,name,state,district,checked_on,lat,lng\nshop,Four,West Bengal,Darjeeling,31-02-2026,27.04,\n"
    errors = send(admin, bad).json()["rows"][0]["errors"]
    assert len(errors) == 3 and "not a type" in errors[0] and "not a date" in errors[1] and "both the latitude" in errors[2]
