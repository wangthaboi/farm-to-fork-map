"""The marketplace: only approved things are public, and buyers and producers meet only through the team."""

from datetime import timedelta

import pytest

from test_trade import enquiry, publish

from app.db import SessionLocal
from app.models import Alert, Event, now
from sqlalchemy import select

GINGER = {"name": "Ginger", "quantity": 500, "price": 60, "min_order": 20}
NEED = {"product": "Ginger", "quantity": 300, "target_price": 58, "delivery_place": "Siliguri"}


@pytest.fixture
def farm(admin, join, body):
    """A producer with an approved profile that grows ginger."""
    client = join("producer")
    client.pid = publish(admin, body, owner_id=client.user_id, contact_phone="9822222222", products=[{"name": "Ginger"}])
    return client


def approve(admin, item):
    reply = admin.post(f"/api/admin/listings/{item['id']}/review", json={"token": item["review_token"], "approve": True})
    assert reply.status_code == 200, reply.text


def on_sale(admin, farm, **changes):
    item = farm.post("/api/listings", json=GINGER | {"profile_id": farm.pid} | changes).json()
    approve(admin, item)
    return item["id"]


def test_listing_is_public_only_after_approval(visitor, admin, farm):
    item = farm.post("/api/listings", json=GINGER | {"profile_id": farm.pid, "certification": "Organic"}).json()
    assert item["status"] == "pending" and visitor.get("/api/listings").json() == []
    assert visitor.get(f"/api/listings/{item['id']}").status_code == 404
    assert admin.get("/api/admin/queue").json()["listings"][0]["name"] == "Ginger"
    approve(admin, item)
    shown = visitor.get("/api/listings")
    assert shown.json()[0]["crop"] == "Ginger" and "9822222222" not in shown.text
    # An unproven claim is not shown to buyers.
    assert shown.json()[0]["certification"] is None
    admin.put(f"/api/admin/listings/{item['id']}/certification", json={"verified": True})
    assert visitor.get(f"/api/listings/{item['id']}").json()["certification"] == "Organic"


def test_the_team_can_sell_for_a_producer(visitor, admin, body):
    """The producer has no account. The listing needs no approval, but a hidden profile keeps it hidden."""
    pid = publish(admin, body, name="No Account Farm")
    item = admin.post("/api/listings", json=GINGER | {"profile_id": pid}).json()
    assert item["status"] == "published" and visitor.get(f"/api/listings/{item['id']}").json()["price"] == 60
    assert admin.put(f"/api/listings/{item['id']}", json=item | {"price": 70}).status_code == 200
    assert visitor.get(f"/api/listings/{item['id']}").json()["price"] == 70
    log = [x["action"] for x in admin.get("/api/admin/activity").json()]
    assert "Added the listing Ginger" in log and "Changed the listing Ginger from No Account Farm" in log
    draft = admin.post("/api/admin/profiles", json=body(name="Hidden Farm", status="draft")).json()["id"]
    kept = admin.post("/api/listings", json=GINGER | {"profile_id": draft}).json()
    assert visitor.get(f"/api/listings/{kept['id']}").status_code == 404
    assert visitor.post("/api/listings", json=GINGER | {"profile_id": pid}).status_code == 401


def test_listing_edit_waits_but_stock_does_not(visitor, admin, farm, join):
    lid = on_sale(admin, farm)
    edited = farm.put(f"/api/listings/{lid}", json=GINGER | {"profile_id": farm.pid, "price": 99}).json()
    assert visitor.get(f"/api/listings/{lid}").json()["price"] == 60
    farm.put(f"/api/listings/{lid}/stock", json={"quantity": 10, "availability": "available"})
    shown = visitor.get(f"/api/listings/{lid}").json()
    assert shown["quantity"] == 10 and shown["min_order"] is None
    old = admin.post(f"/api/admin/listings/{lid}/review", json={"token": "0" * 32, "approve": True})
    assert old.status_code == 409
    # The waiting edit asks for at least 20 kg, more than the 10 kg left.
    farm.put(f"/api/listings/{lid}", json=GINGER | {"profile_id": farm.pid, "price": 99, "quantity": 10, "min_order": 5})
    approve(admin, farm.get("/api/my/listings").json()[0])
    assert visitor.get(f"/api/listings/{lid}").json()["price"] == 99 and edited["submission"]
    other = join("producer", "other@example.com")
    assert other.put(f"/api/listings/{lid}/stock", json={"quantity": 1, "availability": "available"}).status_code == 404
    assert other.delete(f"/api/listings/{lid}").status_code == 404
    assert other.post("/api/listings", json=GINGER | {"profile_id": farm.pid}).status_code == 404


def test_edit_stays_approvable_after_stock_falls(visitor, admin, farm):
    lid = on_sale(admin, farm)
    farm.put(f"/api/listings/{lid}", json=GINGER | {"profile_id": farm.pid, "price": 70})
    farm.put(f"/api/listings/{lid}/stock", json={"quantity": 5, "availability": "available"})
    approve(admin, farm.get("/api/my/listings").json()[0])
    assert visitor.get(f"/api/listings/{lid}").json()["quantity"] == 5


def test_enquiry_follows_the_listing(admin, farm, join):
    lid, buyer = on_sale(admin, farm, delivery=False), join("consumer")
    ask = lambda **c: buyer.post("/api/deals", json=enquiry(farm.pid, listing_id=lid) | c)  # noqa: E731
    assert ask(quantity=501).status_code == 409
    assert ask(quantity=5).status_code == 422
    assert ask(fulfilment="delivery").status_code == 422
    assert ask(listing_id=999).status_code == 404
    done = ask(product="Something else", fulfilment="pickup")
    assert done.status_code == 201 and done.json()["product"] == "Ginger"
    farm.put(f"/api/listings/{lid}/stock", json={"quantity": 500, "availability": "sold_out"})
    assert ask().status_code == 409


def test_nobody_deals_with_themselves(admin, farm):
    lid = on_sale(admin, farm)
    assert farm.post("/api/deals", json=enquiry(farm.pid, listing_id=lid)).status_code == 409
    need = farm.post("/api/requirements", json={"product": "Ginger", "quantity": 100, "unit": "kg"})
    assert need.status_code == 201
    rid = need.json()["id"]
    admin.post(f"/api/admin/requirements/{rid}/decision", json={"approve": True})
    refused = farm.post(f"/api/requirements/{rid}/offers", json={"profile_id": farm.pid, "quantity": 100, "price": 50})
    assert refused.status_code == 409 and "own request" in refused.text


def test_quotes_go_through_the_team(visitor, admin, farm, join, body):
    buyer, rival = join("business"), join("producer", "rival@example.com")
    rival.pid = publish(admin, body, name="Rival", owner_id=rival.user_id, products=[{"name": "Tea"}])
    need = buyer.post("/api/requirements", json=NEED).json()
    offers = f"/api/requirements/{need['id']}/offers"
    assert visitor.get("/api/requirements").json() == [] and farm.get("/api/my/demand").json() == []
    assert farm.post(offers, json={"profile_id": farm.pid, "price": 55, "quantity": 300}).status_code == 404

    admin.post(f"/api/admin/requirements/{need['id']}/decision", json={"approve": True})
    shown = visitor.get("/api/requirements")
    assert len(shown.json()) == 1 and "9800000000" not in shown.text and "business person" not in shown.text
    assert len(farm.get("/api/my/demand").json()) == 1 and rival.get("/api/my/demand").json() == []

    first = farm.post(offers, json={"profile_id": farm.pid, "price": 55, "quantity": 300}).json()
    rival.post(offers, json={"profile_id": rival.pid, "price": 50, "quantity": 100})
    assert buyer.get("/api/my/requirements").json()[0]["offers"] == []
    assert buyer.post(f"/api/offers/{first['id']}/accept").status_code == 404
    assert len(farm.get("/api/my/demand").json()[0]["my_offers"]) == 1

    for offer in admin.get("/api/admin/queue").json()["offers"]:
        admin.post(f"/api/admin/offers/{offer['id']}/decision", json={"approve": True})
    seen = buyer.get("/api/my/requirements")
    assert [o["price"] for o in seen.json()[0]["offers"]] == [50, 55] and "9822222222" not in seen.text
    assert farm.post(f"/api/offers/{first['id']}/accept").status_code == 404

    deal = buyer.post(f"/api/offers/{first['id']}/accept").json()
    assert deal["status"] == "new" and deal["offer_price"] == 55
    assert buyer.post(f"/api/offers/{first['id']}/accept").status_code == 409
    # Decided from a page opened earlier: neither may come back.
    for late in (f"offers/{first['id']}", f"requirements/{need['id']}"):
        assert admin.post(f"/api/admin/{late}/decision", json={"approve": True}).status_code == 409
    assert farm.post(offers, json={"profile_id": farm.pid, "price": 1, "quantity": 1}).status_code == 404
    assert visitor.get("/api/requirements").json() == []


def test_a_listing_is_enough_to_hear_about_a_requirement(admin, join, body):
    seller, buyer = join("producer", "seller@example.com"), join("business")
    seller.pid = publish(admin, body, name="No crops on the profile", owner_id=seller.user_id, products=[])
    on_sale(admin, seller)
    need = buyer.post("/api/requirements", json=NEED).json()
    admin.post(f"/api/admin/requirements/{need['id']}/decision", json={"approve": True})
    assert [x["id"] for x in seller.get("/api/my/demand").json()] == [need["id"]]
    assert "A buyer needs Ginger" in [x["subject"] for x in seller.get("/api/my/notices").json()]


def test_invited_requirement_stays_between_the_invited(visitor, admin, farm, join, body):
    buyer, rival = join("business"), join("producer", "rival@example.com")
    rival.pid = publish(admin, body, name="Rival", owner_id=rival.user_id, products=[{"name": "Ginger"}])
    need = buyer.post("/api/requirements", json=NEED | {"invite": [farm.pid]}).json()
    admin.post(f"/api/admin/requirements/{need['id']}/decision", json={"approve": True})
    assert visitor.get("/api/requirements").json() == [] and rival.get("/api/my/demand").json() == []
    assert farm.get("/api/my/demand").json()[0]["asked_you"] is True
    offers = f"/api/requirements/{need['id']}/offers"
    assert rival.post(offers, json={"profile_id": rival.pid, "price": 1, "quantity": 1}).status_code == 404
    assert farm.post(offers, json={"profile_id": farm.pid, "price": 60, "quantity": 300}).status_code == 201


def test_messages_wait_for_the_team(admin, farm, join):
    buyer, stranger = join("business"), join("consumer")
    deal = buyer.post("/api/deals", json=enquiry(farm.pid, message="Call me on 9811111111")).json()["id"]
    url = f"/api/deals/{deal}"
    assert "9811111111" not in farm.get(url).text and "9811111111" not in farm.get("/api/my/deals").text
    assert stranger.get(url).status_code == 404 and stranger.post(f"{url}/messages", json={"body": "hi"}).status_code == 404

    waiting = admin.get("/api/admin/queue").json()["messages"][0]
    admin.post(f"/api/admin/messages/{waiting['id']}/pass-on", json={"share": True, "body": "Can you deliver on Monday?"})
    seen = farm.get(url)
    assert seen.json()["messages"][0]["body"] == "Can you deliver on Monday?" and "9811111111" not in seen.text
    assert buyer.get(url).json()["messages"][0] | {"body": "Call me on 9811111111", "from": "you", "passed_on": True} == buyer.get(url).json()["messages"][0]

    farm.post(f"{url}/messages", json={"body": "Yes, at 62", "price": 62})
    assert len(buyer.get(url).json()["messages"]) == 1
    admin.post(f"/api/admin/deals/{deal}/messages", json={"to": "buyer", "body": "The producer offers 62"})
    assert buyer.get(url).json()["messages"][-1]["from"] == "team" and "The producer offers" not in farm.get(url).text


def test_reviews_need_a_delivered_order(visitor, admin, farm, join):
    buyer = join("consumer")
    deal = buyer.post("/api/deals", json=enquiry(farm.pid)).json()["id"]
    stars = {"rating": 4, "comment": "Fresh"}
    assert buyer.post(f"/api/deals/{deal}/review", json=stars).status_code == 409
    admin.put(f"/api/admin/deals/{deal}", json={"status": "delivered", "final_quantity": 90, "final_price": 48})
    assert farm.post(f"/api/deals/{deal}/review", json=stars).status_code == 409
    assert buyer.post(f"/api/deals/{deal}/review", json=stars).status_code == 201
    assert buyer.get(f"/api/deals/{deal}").json()["review"]["status"] == "pending"
    assert "Fresh" not in farm.get(f"/api/deals/{deal}").text  # Not checked by the team yet.
    assert buyer.post(f"/api/deals/{deal}/review", json=stars).status_code == 409
    assert visitor.get(f"/api/profiles/{farm.pid}/reviews").json() == []
    waiting = admin.get("/api/admin/queue").json()["reviews"][0]["id"]
    admin.post(f"/api/admin/reviews/{waiting}/decision", json={"approve": True})
    assert visitor.get(f"/api/profiles/{farm.pid}/reviews").json()[0]["rating"] == 4
    assert admin.post(f"/api/admin/reviews/{waiting}/decision", json={"approve": False, "note": "Late"}).status_code == 409


def test_saved_reported_and_verified(visitor, admin, farm, join):
    lid, buyer = on_sale(admin, farm), join("consumer")
    for _ in range(2):
        assert buyer.put("/api/my/favourites", json={"listing_id": lid, "saved": True}).status_code == 204
    assert len(buyer.get("/api/my/favourites").json()["listings"]) == 1
    buyer.put("/api/my/favourites", json={"listing_id": lid, "saved": False})
    assert buyer.get("/api/my/favourites").json()["listings"] == []

    assert visitor.post("/api/reports", json={"reason": "fraud"}).status_code == 422
    assert visitor.post("/api/reports", json={"reason": "fraud", "listing_id": lid}).status_code == 204
    report = admin.get("/api/admin/queue").json()["reports"][0]
    admin.post(f"/api/admin/reports/{report['id']}/close")
    assert admin.get("/api/admin/queue").json()["reports"] == []

    assert visitor.get(f"/api/listings/{lid}").json()["producer"]["verified"] is False
    admin.put(f"/api/admin/profiles/{farm.pid}/verified", json={"verified": True})
    assert visitor.get(f"/api/listings/{lid}").json()["producer"]["verified"] is True
    assert "Marked as verified: the profile Test FPO" in admin.get("/api/admin/activity").text and farm.get("/api/admin/activity").status_code == 403


def test_hidden_producer_hides_the_listings(visitor, admin, farm, body):
    lid = on_sale(admin, farm)
    admin.put(f"/api/admin/profiles/{farm.pid}", json=body(status="draft", owner_id=farm.user_id))
    assert visitor.get("/api/listings").json() == [] and visitor.get(f"/api/listings/{lid}").status_code == 404


def test_new_commodity_names_link_old_records(visitor, admin, farm):
    lid = on_sale(admin, farm, name="Dalle khursani")
    assert visitor.get(f"/api/listings/{lid}").json()["crop"] is None
    data = {"name": "Round chilli", "category": "spice", "names": {"ne": "डल्ले खुर्सानी"}, "aliases": ["Dalle khursani"]}
    assert admin.post("/api/admin/commodities", json=data).status_code == 201
    assert visitor.get(f"/api/listings/{lid}").json()["crop"] == "Round chilli"
    assert admin.post("/api/admin/commodities", json={"name": "Adrak"}).status_code == 409


def test_contact_details_stay_out_of_public_fields(admin, farm, join):
    buyer = join("business")
    assert buyer.post("/api/requirements", json=NEED | {"delivery_place": "Ring 98111 11111"}).status_code == 422
    assert buyer.post("/api/deals", json=enquiry(farm.pid, delivery_place="me@example.com")).status_code == 422
    assert buyer.post("/api/deals", json=enquiry(farm.pid, product="Ginger call 9811111111")).status_code == 422
    lid = on_sale(admin, farm, name="Cabbage", quantity=1_250_000)
    refused = buyer.post("/api/deals", json=enquiry(farm.pid, product="Cabbage", quantity=2_000_000, listing_id=lid))
    assert refused.json()["detail"] == "Only 1250000 kg is available"
    lid = on_sale(admin, farm, name="First flush tea 2026-03-15")  # Checked by the team: a date in the name is fine.
    assert buyer.post("/api/deals", json=enquiry(farm.pid, product="First flush tea 2026-03-15", listing_id=lid)).status_code == 201
    settings = {"name": "Asha 9811111111", "email_alerts": True, "sms_alerts": False}
    assert buyer.put("/api/me", json=settings).status_code == 422


def test_notices_and_searches(visitor, admin, farm):
    on_sale(admin, farm)
    notices = farm.get("/api/my/notices").json()
    assert notices[0]["new"] and "approved" in notices[0]["subject"]
    farm.post("/api/my/notices/read")
    assert not farm.get("/api/my/notices").json()[0]["new"]
    for term in ("500 kg of ginger in Kalimpong", "9811111111", "me@example.com"):
        assert visitor.post("/api/searches", json={"term": term}).status_code == 204
    with SessionLocal() as db:
        assert db.scalars(select(Event.term)).all() == ["ginger"]
        assert db.scalar(select(Alert.id).where(Alert.channel == "site", Alert.created_at > now() - timedelta(hours=1)))

