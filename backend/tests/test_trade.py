import threading
from datetime import timedelta

import httpx
from conftest import DARJEELING
from sqlalchemy import select

from app import config, services
from app.db import SessionLocal
from app.jobs import alerts, hourly, mandi
from app.models import Alert, Event, Price, TripPosition, now


def publish(admin, body, **changes):
    return admin.post("/api/admin/profiles", json=body(status="published", **changes)).json()["id"]


def enquiry(pid, **changes):
    return {"profile_id": pid, "product": "Ginger", "quantity": 100, "offer_price": 50} | changes


def test_deal_is_private_to_its_parties(visitor, admin, join, body):
    producer, buyer, stranger = join("producer"), join("business"), join("consumer")
    pid = publish(admin, body, owner_id=producer.user_id, contact_phone="9822222222")
    assert visitor.post("/api/deals", json=enquiry(pid)).status_code == 401
    deal = buyer.post("/api/deals", json=enquiry(pid)).json()

    seen = producer.get("/api/my/deals")
    assert seen.json()[0]["side"] == "producer" and "9800000000" not in seen.text and "business@example.com" not in seen.text
    assert "9822222222" not in buyer.get("/api/my/deals").text
    assert stranger.get("/api/my/deals").json() == []
    assert admin.get("/api/admin/deals").json()[0]["buyer_phone"] == "9800000000"

    url = f"/api/admin/deals/{deal['id']}"
    assert admin.put(url, json={"status": "agreed"}).status_code == 422
    done = admin.put(url, json={"status": "delivered", "final_quantity": 90, "final_price": 48, "admin_notes": "secret"}).json()
    assert done["agreed_at"] and done["delivered_at"]
    assert "secret" not in buyer.get("/api/my/deals").text
    assert admin.delete(f"/api/admin/profiles/{pid}").status_code == 409


def test_drafts_cannot_be_enquired_about(admin, join, body):
    pid = admin.post("/api/admin/profiles", json=body()).json()["id"]
    assert join("business").post("/api/deals", json=enquiry(pid)).status_code == 404


def test_trip_tracking(visitor, admin, join, body):
    buyer, stranger = join("business"), join("consumer")
    pid = publish(admin, body)
    deal = buyer.post("/api/deals", json=enquiry(pid)).json()["id"]
    assert admin.post(f"/api/admin/deals/{deal}/trip", json={}).status_code == 409
    admin.put(f"/api/admin/deals/{deal}", json={"status": "agreed", "final_quantity": 1, "final_price": 1})
    link = admin.post(f"/api/admin/deals/{deal}/trip", json={}).json()["link"]
    trip = "/api/trips/" + link.rsplit("/", 1)[1]

    here = {"lat": 26.9, "lng": 88.3}
    assert visitor.post(f"{trip}/positions", json=here).status_code == 409
    assert visitor.get("/api/trips/wrong").status_code == 404
    visitor.post(f"{trip}/start")
    assert visitor.post(f"{trip}/positions", json=here).status_code == 204
    assert buyer.get(f"/api/deals/{deal}/trip").json()["points"][0]["lat"] == 26.9
    assert stranger.get(f"/api/deals/{deal}/trip").status_code == 404
    assert visitor.get(f"/api/deals/{deal}/trip").status_code == 401

    admin.put(f"/api/admin/deals/{deal}", json={"status": "delivered", "final_quantity": 1, "final_price": 1})
    assert visitor.post(f"{trip}/positions", json=here).status_code == 409

    with SessionLocal() as db:
        db.scalars(select(TripPosition)).one().at = now() - timedelta(days=8)
        db.commit()
    hourly.run_once()
    assert buyer.get(f"/api/deals/{deal}/trip").json()["points"] == []


def test_drivers_need_consent_and_keep_private_details(visitor, admin, body):
    driver = {"name": "Driver One", "vehicle_type": "Pickup", "phone": "9833333333", "licence_no": "WB-LIC", "registration_no": "WB73X"}
    did = admin.post("/api/admin/drivers", json=driver).json()["id"]
    pid = publish(admin, body)
    stops = [{"kind": "harvest", "name": "Field", "lat": 26.88, "lng": 88.28},
             {"kind": "mandi", "name": "Market", "lat": 26.71, "lng": 88.43, "mode": "pickup", "driver_id": did, "distance_km": 40}]
    assert admin.post("/api/admin/routes", json={"profile_id": pid, "name": "To market", "stops": stops}).status_code == 201
    assert visitor.get("/api/drivers").json() == [] and visitor.get(f"/api/drivers/{did}").status_code == 404
    leg = visitor.get(f"/api/profiles/{pid}").json()["routes"][0]["stops"][1]
    assert leg["driver"] is None and leg["path"] is None and leg["distance_km"] == 40

    admin.put(f"/api/admin/drivers/{did}", json=driver | {"consent": True})
    public = visitor.get(f"/api/drivers/{did}").text + visitor.get(f"/api/profiles/{pid}").text
    assert "Driver One" in public
    assert not any(secret in public for secret in ("9833333333", "WB-LIC", "WB73X"))


def test_road_routing_reads_the_service_and_is_reused(visitor, admin, body, monkeypatch):
    calls = []

    def reply(url, **kwargs):
        calls.append(kwargs["json"])
        return httpx.Response(200, request=httpx.Request("POST", url), json={"features": [{
            "properties": {"summary": {"distance": 41234.5, "duration": 5400}},
            "geometry": {"coordinates": [[88.28, 26.88], [88.35, 26.8], [88.43, 26.71]]}}]})

    monkeypatch.setattr(services, "ORS_API_KEY", "test")
    monkeypatch.setattr(services.httpx, "post", reply)
    pid = publish(admin, body)
    route = {"profile_id": pid, "name": "R", "stops": [
        {"kind": "harvest", "name": "Field", "lat": 26.88, "lng": 88.28},
        {"kind": "mandi", "name": "Market", "lat": 26.71, "lng": 88.43, "mode": "truck"}]}
    rid = admin.post("/api/admin/routes", json=route).json()["id"]
    assert calls == [{"coordinates": [[88.28, 26.88], [88.43, 26.71]]}]
    leg = visitor.get(f"/api/profiles/{pid}").json()["routes"][0]["stops"][1]
    assert (leg["distance_km"], leg["duration_min"], leg["path"][1]) == (41.2, 90, [26.8, 88.35])
    admin.put(f"/api/admin/routes/{rid}", json=route | {"name": "Renamed"})
    assert len(calls) == 1

    monkeypatch.setattr(services.httpx, "post", lambda *a, **k: (_ for _ in ()).throw(httpx.ConnectError("down")))
    route["stops"][1]["lat"] = 26.72
    assert admin.put(f"/api/admin/routes/{rid}", json=route).json()["stops"][1]["path"] is None


def test_mandi_feed(visitor, admin, monkeypatch):
    assert admin.put("/api/admin/connections/mandi", json={"on": True}).status_code == 409
    record = {"state": "West Bengal", "district": "Darjeeling", "market": "Siliguri", "commodity": "Ginger(Green)",
              "variety": "Green", "grade": "FAQ", "arrival_date": "20/12/2026", "modal_price": "5200"}
    records = [record, record | {"district": "Malda"}, record | {"commodity": "Potato", "modal_price": "NR"}]
    monkeypatch.setattr(config, "DATA_GOV_API_KEY", "test")
    monkeypatch.setattr(mandi, "fetch_state", lambda state: records if state == "West Bengal" else [])
    assert admin.put("/api/admin/connections/mandi", json={"on": True}).json()["message"] == "1 new prices from 2 records"
    with SessionLocal() as db:
        assert mandi.import_prices(db)["message"].startswith("0 new")
        price = db.scalars(select(Price)).one()
        assert (price.price, price.unit, price.district_id, price.place) == (52.0, "kg", DARJEELING, "Siliguri")

    def broken(state):
        raise httpx.ConnectError("https://x/?api-key=test")

    monkeypatch.setattr(mandi, "fetch_state", broken)
    with SessionLocal() as db:
        result = mandi.import_prices(db)
    assert not result["ok"] and "api-key" not in result["message"]


def test_prices_do_not_mix_units(visitor, admin, body):
    publish(admin, body, products=[{"name": "ginger", "cost_price": 20, "farm_gate_price": 30}])
    day = now().date().isoformat()
    for level, price, unit in (("mandi", 50, "kg"), ("mandi", 60, "kg"), ("retail", 100, "kg"), ("retail", 9999, "piece")):
        assert admin.post("/api/admin/prices", json={"product": "Ginger", "level": level, "price": price, "unit": unit, "on_date": day}).status_code == 201
    result = visitor.get("/api/prices", params={"product": "GINGER"}).json()
    assert {x["level"]: x["median"] for x in result["levels"]} == {"production": 20, "farm_gate": 30, "mandi": 55, "retail": 100}
    assert visitor.get("/api/prices/products").json() == ["Ginger"]


def test_insights_hide_single_buyers_from_visitors(visitor, admin, join, body):
    buyer = join("business")
    pid = publish(admin, body, products=[{"name": "Ginger", "annual_quantity": 5000, "harvest_months": [11, 12]}])
    for _ in range(2):
        buyer.post("/api/deals", json=enquiry(pid))
    assert visitor.get("/api/insights").json()["demand"] == []
    assert admin.get("/api/insights").json()["demand"][0]["wanted"] == 200
    buyer.post("/api/deals", json=enquiry(pid))
    result = visitor.get("/api/insights").json()
    assert result["demand"] == [{"product": "Ginger", "unit": "kg", "wanted": 300, "enquiries": 3, "capacity": 5000}]
    assert result["season"][0]["months"][10:] == [1, 1]


def test_searches_are_anonymous_and_unmet_ones_surface(visitor, admin, join, body):
    publish(admin, body, products=[{"name": "Ginger"}])
    buyer = join("business")
    for term in ("kiwi", "Kiwi ", "KIWI", "ginger", "ginger", "ginger"):
        assert buyer.post("/api/searches", json={"term": term}).status_code == 204
    result = visitor.get("/api/insights").json()
    assert result["unmet_searches"] == [{"term": "kiwi", "searches": 3}]
    assert {s["term"] for s in result["top_searches"]} == {"kiwi", "ginger"}
    with SessionLocal() as db:
        assert {e.visitor for e in db.scalars(select(Event))} == {"business"}
        assert "user_id" not in Event.__table__.columns
    assert visitor.post("/api/searches", json={"term": "100%"}).status_code == 204


def test_alerts_respect_choices_and_send(admin, join, body, monkeypatch):
    sent = []

    class Server:
        def __init__(self, *a, **k): ...
        def __enter__(self): return self
        def __exit__(self, *a): ...
        def starttls(self): ...
        def send_message(self, message): sent.append((message["To"], message["Subject"]))

    monkeypatch.setattr(config, "SMTP_HOST", "mail.test")
    monkeypatch.setattr(config, "SMTP_FROM", "map@example.com")
    monkeypatch.setattr(alerts.smtplib, "SMTP", Server)
    producer, buyer = join("producer"), join("business")
    producer.put("/api/me", json={"name": "P", "phone": "9800000000", "email_alerts": False, "sms_alerts": True})
    pid = publish(admin, body, owner_id=producer.user_id, name="Line\nbreak FPO")
    buyer.post("/api/deals", json=enquiry(pid))
    assert sent == [("admin@example.com", "New enquiry for Line break FPO")]
    with SessionLocal() as db:
        assert sorted((a.channel, a.status) for a in db.scalars(select(Alert).where(Alert.channel != "site"))) == [("email", "sent"), ("sms", "off")]


def test_two_senders_never_send_an_email_twice(admin, monkeypatch):
    sent, entered, go_on = [], threading.Event(), threading.Event()

    class SlowServer:
        def __init__(self, *a, **k): ...
        def __enter__(self): return self
        def __exit__(self, *a): ...
        def starttls(self): ...
        def send_message(self, message):
            sent.append(message["Subject"])
            entered.set()
            go_on.wait(5)

    def queue(subject):
        with SessionLocal() as db:
            db.add(Alert(user_id=1, channel="email", subject=subject, body="x", status="pending"))
            db.commit()

    monkeypatch.setattr(config, "SMTP_HOST", "mail.test")
    monkeypatch.setattr(config, "SMTP_FROM", "map@example.com")
    monkeypatch.setattr(alerts.smtplib, "SMTP", SlowServer)
    queue("first")
    first = threading.Thread(target=alerts.send_pending)
    first.start()
    assert entered.wait(5)
    queue("second")
    alerts.send_pending()  # Returns at once: the first sender takes the second email too.
    assert sent == ["first"]
    go_on.set()
    first.join(5)
    assert sent == ["first", "second"]


def test_accounts(visitor, admin, join):
    spaced = {"email": "spaced@example.com", "password": " kept as typed "}
    assert visitor.post("/api/register", json=spaced | {"name": "S", "role": "consumer"}).status_code == 201
    assert visitor.post("/api/login", json=spaced).status_code == 200
    visitor.post("/api/logout")
    buyer = join("business")
    assert buyer.get("/api/me").json()["role"] == "business"
    assert visitor.get("/api/me").json() is None
    assert visitor.post("/api/register", json={"email": "x@example.com", "password": "long-password", "name": "x", "role": "admin"}).status_code == 422
    assert visitor.post("/api/register", json={"email": "BUSINESS@example.com", "password": "long-password", "name": "x", "role": "business"}).status_code == 409
    assert visitor.post("/api/login", json={"email": "business@example.com", "password": "wrong"}).status_code == 401
    cookie = visitor.post("/api/login", json={"email": "business@example.com", "password": "long-password"}).headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie
    new = admin.post(f"/api/admin/users/{buyer.user_id}/password").json()["password"]
    assert buyer.get("/api/me").json() is None
    assert buyer.post("/api/login", json={"email": "business@example.com", "password": new}).status_code == 200
    admin.put(f"/api/admin/users/{buyer.user_id}", json={"active": False})
    assert buyer.get("/api/me").json() is None
    assert buyer.post("/api/login", json={"email": "business@example.com", "password": new}).status_code == 401
