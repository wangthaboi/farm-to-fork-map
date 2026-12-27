import io
from datetime import timedelta
from xml.etree import ElementTree

import httpx
from PIL import Image
from sqlalchemy import select

from app import config, main, services
from app.db import SessionLocal
from app.jobs import hourly, mandi
from app.models import Alert, District, Price, TripPosition, now

DARJEELING = 309


def profile(**extra):
    return {
        "type": "fpo", "name": "Test FPC", "district_id": DARJEELING, "lat": 27.0, "lng": 88.2,
        "contact_phone": "+91 98765 43210", "contact_email": "secret@example.com",
        "products": [{"name": "Ginger", "annual_quantity": 1000, "harvest_months": [11, 12], "cost_price": 20, "farm_gate_price": 30}],
    } | extra


def publish(admin, **extra):
    reply = admin.post("/api/admin/profiles", json=profile(status="published", **extra))
    assert reply.status_code == 201, reply.text
    return reply.json()["id"]


def jpeg_with_location():
    image, exif = Image.new("RGB", (2000, 1000), "green"), Image.Exif()
    exif[0x010F] = "SecretCamera"
    exif.get_ifd(0x8825)[2] = (27.0, 2.0, 3.0)
    raw = io.BytesIO()
    image.save(raw, "JPEG", exif=exif)
    return raw.getvalue()


def test_only_published_profiles_are_public_and_light_up_the_map(client, admin):
    visitor = client()
    launch = {d["name"]: d for d in visitor.get("/api/districts").json()}
    assert len(launch) == 8 and launch["Darjeeling"]["profiles"] == 0
    assert visitor.get("/api/profiles").json() == []  # nothing is added on its own

    draft = admin.post("/api/admin/profiles", json=profile()).json()["id"]
    assert visitor.get(f"/api/profiles/{draft}").status_code == 404
    live = publish(admin, name="Live FPC")
    assert [p["id"] for p in visitor.get("/api/profiles").json()] == [live]
    page = visitor.get(f"/api/profiles/{live}")
    assert "98765" not in page.text and "secret@" not in page.text
    assert {d["name"]: d for d in visitor.get("/api/districts").json()}["Darjeeling"]["profiles"] == 1


def test_admin_area_is_closed_to_everyone_else(client, join):
    for browser, code in ((client(), 401), (join("producer", "asha@example.com"), 403), (join("business", "ravi@example.com"), 403)):
        for path in ("profiles", "users", "deals", "drivers", "routes", "connections", "prices", "soil"):
            assert browser.get(f"/api/admin/{path}").status_code == code
        assert browser.post("/api/admin/profiles", json=profile()).status_code == code
    assert client().post("/api/register", json={
        "email": "x@example.com", "password": "long-enough-1", "name": "x", "role": "admin"}).status_code == 422


def test_producer_submission_and_edit_need_approval(client, admin, join):
    asha, other, visitor = join("producer", "asha@example.com"), join("producer", "other@example.com"), client()
    # Admin-only fields in a producer's payload are ignored.
    mine = asha.post("/api/my/profiles", json=profile(status="published", source="me")).json()
    pid = mine["id"]
    assert mine["status"] == "pending" and mine["source"] is None
    assert visitor.get(f"/api/profiles/{pid}").status_code == 404
    assert other.put(f"/api/my/profiles/{pid}", json=profile()).status_code == 404

    review = f"/api/admin/profiles/{pid}/review"
    assert asha.post(review, json={"token": mine["review_token"], "approve": True}).status_code == 403
    asha.put(f"/api/my/profiles/{pid}", json=profile(name="Changed after opening"))
    assert admin.post(review, json={"token": mine["review_token"], "approve": True}).status_code == 409
    token = admin.get(f"/api/admin/profiles/{pid}").json()["review_token"]
    assert admin.post(review, json={"token": token, "approve": True}).status_code == 200
    assert visitor.get(f"/api/profiles/{pid}").json()["name"] == "Changed after opening"

    edited = asha.put(f"/api/my/profiles/{pid}", json=profile(name="Edited")).json()
    assert visitor.get(f"/api/profiles/{pid}").json()["name"] == "Changed after opening"
    admin.post(review, json={"token": edited["review_token"], "approve": True})
    assert visitor.get(f"/api/profiles/{pid}").json()["name"] == "Edited"

    edited = asha.put(f"/api/my/profiles/{pid}", json=profile(name="Bad edit")).json()
    admin.post(review, json={"token": edited["review_token"], "approve": False, "note": "Wrong name"})
    assert visitor.get(f"/api/profiles/{pid}").json()["name"] == "Edited"
    assert asha.get("/api/my/profiles").json()[0]["review_note"] == "Wrong name"


def test_unsafe_values_are_refused(admin):
    for bad in ({"website": "javascript:alert(1)"}, {"district_id": 1_000_000}, {"lat": 60}, {"name": "  "}, {"contact_email": "a@b"}):
        assert admin.post("/api/admin/profiles", json=profile(**bad)).status_code == 422, bad
    assert admin.post("/api/admin/profiles", json=profile(website="", member_count="")).status_code == 201


def test_photos_lose_their_location_and_wait_for_approval(client, admin, join):
    asha, visitor = join("producer", "asha@example.com"), client()
    pid = asha.post("/api/my/profiles", json=profile()).json()["id"]
    path = f"/api/admin/profiles/{pid}"
    admin.post(f"{path}/review", json={"token": admin.get(path).json()["review_token"], "approve": True})
    photo = asha.post(f"/api/profiles/{pid}/photos", files={"file": ("a.jpg", jpeg_with_location())}).json()
    saved = config.UPLOAD_DIR / photo["filename"]
    assert Image.open(saved).size == (1600, 800) and not Image.open(saved).getexif() and b"SecretCamera" not in saved.read_bytes()
    assert visitor.get(f"/api/profiles/{pid}").json()["photos"] == []
    admin.post(f"{path}/review", json={"token": admin.get(path).json()["review_token"], "approve": True})
    assert len(visitor.get(f"/api/profiles/{pid}").json()["photos"]) == 1
    assert asha.post(f"/api/profiles/{pid}/photos", files={"file": ("a.jpg", b"<script>")}).status_code == 422
    assert visitor.delete(f"/api/photos/{photo['id']}").status_code == 401
    assert asha.delete(f"/api/photos/{photo['id']}").status_code == 204 and not saved.exists()


def test_csv_rows_arrive_as_drafts_and_bad_rows_are_reported(client, admin):
    def send(content, save=False):
        return admin.post(f"/api/admin/import?save={save}", files={"file": ("p.csv", content.encode("utf-8-sig"))})

    rows = (
        "type,name,state,district,products,member_count\n"
        "fpo,Good One,West Bengal,Darjeeling,Ginger; Large cardamom,120\n"
        "fpo,Good One,West Bengal,Darjeeling,,\n"
        "farm,Bad Type,Sikkim,Namchi,,\n"
        "shg,Bad Place,Sikkim,Atlantis,,many\n"
    )
    preview = send(rows).json()
    assert preview["ready"] == 1 and preview["saved"] == 0 and [bool(r["errors"]) for r in preview["rows"]] == [False, True, True, True]
    assert admin.get("/api/admin/profiles").json() == []
    assert send(rows, save=True).json()["saved"] == 1
    [saved] = admin.get("/api/admin/profiles").json()
    assert saved["status"] == "draft" and saved["approximate"]
    assert client().get("/api/profiles").json() == []
    assert send("name\nx\n").status_code == 422
    assert admin.get("/api/admin/import/template").text.startswith("type,name,state,district")


def test_routes_hide_private_drivers_and_drafts(client, admin, monkeypatch):
    pid = publish(admin)
    draft = admin.post("/api/admin/profiles", json=profile(name="Hidden store", type="cold_storage")).json()["id"]
    driver = {"name": "Karma", "vehicle_type": "Pickup", "phone": "9876500000", "licence_no": "WB-LIC", "consent": False}
    did = admin.post("/api/admin/drivers", json=driver).json()["id"]
    calls = []

    def fake_post(url, **kwargs):
        calls.append(url)
        return httpx.Response(200, request=httpx.Request("POST", url), json={"features": [{
            "properties": {"summary": {"distance": 41200, "duration": 5400}}, "geometry": {"coordinates": [[88.2, 27.0], [88.4, 26.7]]}}]})

    monkeypatch.setattr(services, "ORS_API_KEY", "key")
    monkeypatch.setattr(services.httpx, "post", fake_post)
    route = {"profile_id": pid, "name": "To Siliguri", "stops": [
        {"kind": "harvest", "name": "Farm", "lat": 27.0, "lng": 88.2},
        {"kind": "storage", "name": "Store", "lat": 26.7, "lng": 88.4, "mode": "truck", "driver_id": did, "profile_id": draft},
        {"kind": "mandi", "name": "Mandi", "lat": 26.71, "lng": 88.42, "mode": "porter", "distance_km": 2},
    ]}
    rid = admin.post("/api/admin/routes", json=route).json()["id"]
    admin.put(f"/api/admin/routes/{rid}", json=route)
    assert len(calls) == 1  # an unchanged leg is not looked up twice
    visitor = client()
    stops = visitor.get(f"/api/profiles/{pid}").json()["routes"][0]["stops"]
    assert stops[1]["distance_km"] == 41.2 and stops[1]["path"] == [[27.0, 88.2], [26.7, 88.4]] and stops[2]["path"] is None
    assert stops[1]["driver"] is None and stops[1]["profile_id"] is None and "driver_id" not in stops[1]
    assert visitor.get("/api/drivers").json() == [] and visitor.get(f"/api/drivers/{did}").status_code == 404
    admin.put(f"/api/admin/drivers/{did}", json=driver | {"consent": True})
    shown = visitor.get(f"/api/drivers/{did}")
    assert shown.json()["name"] == "Karma" and "9876500000" not in shown.text and "WB-LIC" not in shown.text


def test_deals_and_gps_stay_between_their_parties(client, admin, join):
    asha, ravi, stranger = join("producer", "asha@example.com"), join("business", "ravi@example.com"), join("business", "nosy@example.com")
    pid = asha.post("/api/my/profiles", json=profile()).json()["id"]
    path = f"/api/admin/profiles/{pid}"
    ask = {"profile_id": pid, "product": "Ginger", "quantity": 100, "offer_price": 32}
    assert ravi.post("/api/deals", json=ask).status_code == 404  # not approved yet
    admin.post(f"{path}/review", json={"token": admin.get(path).json()["review_token"], "approve": True})
    assert client().post("/api/deals", json=ask).status_code == 401
    did = ravi.post("/api/deals", json=ask).json()["id"]
    seen = asha.get("/api/my/deals")
    assert seen.json()[0]["side"] == "producer" and "ravi@example.com" not in seen.text and "90000" not in seen.text
    assert stranger.get("/api/my/deals").json() == []

    deal = f"/api/admin/deals/{did}"
    assert admin.put(deal, json={"status": "agreed"}).status_code == 422
    assert admin.post(f"{deal}/trip", json={}).status_code == 409
    assert admin.put(deal, json={"status": "agreed", "final_quantity": 100, "final_price": 34, "admin_notes": "private note"}).status_code == 200
    assert "private note" not in ravi.get("/api/my/deals").text

    trip = "/api/trips/" + admin.post(f"{deal}/trip", json={}).json()["link"].rsplit("/", 1)[1]
    driver, here = client(), {"lat": 26.9, "lng": 88.3}
    assert driver.post(f"{trip}/positions", json=here).status_code == 409
    driver.post(f"{trip}/start")
    assert driver.post(f"{trip}/positions", json=here).status_code == 204
    for browser in (ravi, asha, admin):
        assert len(browser.get(f"/api/deals/{did}/trip").json()["points"]) == 1
    assert stranger.get(f"/api/deals/{did}/trip").status_code == 404
    assert client().get(f"/api/deals/{did}/trip").status_code == 401
    assert driver.get("/api/trips/wrong").status_code == 404

    admin.put(deal, json={"status": "delivered", "final_quantity": 100, "final_price": 34})
    assert driver.post(f"{trip}/positions", json=here).status_code == 409
    with SessionLocal() as db:
        db.scalar(select(TripPosition)).at = now() - timedelta(days=8)
        db.commit()
    hourly.run_once()
    assert ravi.get(f"/api/deals/{did}/trip").json()["points"] == []
    assert admin.delete(path).status_code == 409


def test_insights_total_correctly_and_hide_thin_data(client, admin):
    pid, visitor = publish(admin), client()
    for quantity in (100, 200):
        admin.post("/api/admin/deals", json={"profile_id": pid, "product": "ginger", "quantity": quantity, "buyer_name": "Cafe"})
    for _ in range(3):
        visitor.post("/api/searches", json={"term": "Kiwi"})
        visitor.post("/api/searches", json={"term": "GINGER"})
    assert visitor.get("/api/insights").json()["demand"] == []
    [row] = admin.get("/api/insights").json()["demand"]
    assert (row["wanted"], row["capacity"], row["enquiries"]) == (300, 1000, 2)
    admin.post("/api/admin/deals", json={"profile_id": pid, "product": "Ginger", "quantity": 1, "buyer_name": "Cafe"})
    seen = visitor.get("/api/insights").json()
    assert seen["demand"][0]["wanted"] == 301 and seen["unmet_searches"] == [{"term": "kiwi", "searches": 3}]
    assert seen["season"][0]["months"] == [0] * 10 + [1, 1]

    today = now().date().isoformat()
    for price, unit in ((50, "kg"), (70, "kg"), (900, "piece")):
        admin.post("/api/admin/prices", json={"product": "Ginger", "level": "retail", "price": price, "unit": unit, "on_date": today})
    levels = {x["level"]: x for x in visitor.get("/api/prices?product=ginger").json()["levels"]}
    assert levels["production"]["median"] == 20 and levels["farm_gate"]["median"] == 30
    assert (levels["retail"]["median"], levels["retail"]["records"]) == (60, 2)


def test_mandi_feed_is_off_until_switched_on_and_never_duplicates(admin, monkeypatch):
    def fake_get(url, params, timeout):
        record = {"state": params["filters[state]"], "district": "Darjeeling", "market": "Siliguri", "commodity": "Ginger(Green)",
                  "variety": "Other", "grade": "FAQ", "arrival_date": "22/12/2026", "modal_price": "4500"}
        return httpx.Response(200, request=httpx.Request("GET", url), json={"records": [record, record | {"modal_price": "NR"}]})

    monkeypatch.setattr(mandi.httpx, "get", fake_get)
    switch = "/api/admin/connections/mandi"
    assert admin.put(switch, json={"on": True}).status_code == 409
    monkeypatch.setattr(config, "DATA_GOV_API_KEY", "key")
    hourly.run_once()
    with SessionLocal() as db:
        assert db.scalar(select(Price)) is None
    assert admin.put(switch, json={"on": True}).json()["ok"]
    admin.put(switch, json={"on": True})
    with SessionLocal() as db:
        [price] = db.scalars(select(Price)).all()
        assert (price.price, price.unit, price.level, price.place) == (45, "kg", "mandi", "Siliguri")


def test_alerts_and_sessions(client, admin, join):
    ravi = join("business", "ravi@example.com")
    me = {"name": "Ravi", "email_alerts": True, "sms_alerts": True, "phone": None}
    assert ravi.put("/api/me", json=me).status_code == 422
    assert ravi.put("/api/me", json=me | {"phone": "9000000000"}).status_code == 200
    did = ravi.post("/api/deals", json={"profile_id": publish(admin), "product": "Tea", "quantity": 1}).json()["id"]
    admin.put(f"/api/admin/deals/{did}", json={"status": "contacted"})
    with SessionLocal() as db:
        # No email or SMS account is connected, so alerts are recorded as off, not reported as sent.
        assert {(a.channel, a.status) for a in db.scalars(select(Alert))} == {("site", "new"), ("email", "off"), ("sms", "off")}
        assert db.scalar(select(District).where(District.id == DARJEELING)).mapping
    uid = next(u["id"] for u in admin.get("/api/admin/users").json() if u["email"] == "ravi@example.com")
    temporary = admin.post(f"/api/admin/users/{uid}/password").json()["password"]
    assert ravi.get("/api/me").json() is None
    assert client().post("/api/login", json={"email": "ravi@example.com", "password": "long-enough-1"}).status_code == 401
    assert ravi.post("/api/login", json={"email": "ravi@example.com", "password": temporary}).status_code == 200
    admin.put(f"/api/admin/users/{uid}", json={"active": False})
    assert ravi.get("/api/my/deals").status_code == 401


def test_only_an_administrator_changes_the_design_and_it_is_written_into_the_page(client, admin, join, monkeypatch, tmp_path):
    (tmp_path / "index.html").write_text('<!doctype html>\n<html lang="en"></html>', "utf-8")
    monkeypatch.setattr(main, "DIST", tmp_path)
    switch, visitor = "/api/admin/connections/look", client()

    def shown(path="/"):
        return visitor.get(path).text.split('data-look="')[1].split('"')[0]

    assert shown() == admin.get("/api/admin/connections").json()["look"] == "green"
    assert visitor.put(switch, json={"look": "paper"}).status_code == 401
    for role in ("producer", "business", "consumer"):
        assert join(role, f"{role}@example.com").put(switch, json={"look": "paper"}).status_code == 403
    assert admin.put(switch, json={"look": 'x" onload="'}).status_code == 422
    assert shown() == "green"
    assert admin.put(switch, json={"look": "paper"}).status_code == 204
    # "/admin?look=off" is where Admin lands after a change, and it must already be the new design.
    assert shown() == shown("/market/7") == shown("/admin?look=off") == admin.get("/api/admin/connections").json()["look"] == "paper"
    assert visitor.get("/").headers["cache-control"] == "no-store"
    assert admin.get("/api/admin/activity").json()[0]["action"] == "Changed the design to Paper"
    admin.put(switch, json={"look": "green"})
    assert shown() == "green"


def test_sitemap_lists_only_what_visitors_can_open(client, admin):
    live = publish(admin, name="Live FPC")
    draft = admin.post("/api/admin/profiles", json=profile()).json()["id"]
    reply = client().get("/sitemap.xml")
    assert reply.headers["content-type"].startswith("application/xml")
    found = [x.text.removeprefix("http://testserver") for x in ElementTree.fromstring(reply.content).iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc")]
    assert "/" in found and "/market" in found and f"/profiles/{live}" in found and any(x.startswith("/intelligence/") for x in found)
    assert f"/profiles/{draft}" not in found and not any(x.startswith(("/admin", "/dashboard", "/terms")) for x in found)
