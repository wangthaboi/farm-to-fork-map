from datetime import timedelta

from sqlalchemy import select

from app import config, supabase_sql
from app.api.assistant import ANON_COOKIE, CHOICE_COOKIE
from app.db import SessionLocal
from app.jobs import hourly
from app.models import AssistantUsage, User, now


def allowing(browser):
    """A browser whose visitor allowed statistics in the cookie notice."""
    browser.cookies.set(CHOICE_COOKIE, "statistics")
    return browser


def test_no_statistics_cookie_unless_allowed(client, admin):
    first, second = client(), client()
    second.cookies.set(CHOICE_COOKIE, "functional")
    for browser in (first, second):
        assert ANON_COOKIE not in browser.post("/api/assistant", json={"question": "Ginger in Darjeeling"}).cookies
    data = admin.get("/api/admin/assistant/usage?days=30").json()
    assert (data["summary"]["unique_anonymous_visitors"], data["summary"]["total_queries"]) == (1, 2)
    assert data["anonymous_visitors"][0]["visitor_id"] == "no-cookie"


def test_taking_back_the_choice_removes_the_cookie(client):
    browser = allowing(client())
    browser.post("/api/assistant", json={"question": "Ginger in Darjeeling"})
    assert browser.cookies.get(ANON_COOKIE)
    assert browser.delete("/api/assistant/visitor").status_code == 204
    assert browser.cookies.get(ANON_COOKIE) is None


def test_same_anonymous_browser_counts_once(client, admin):
    browser = allowing(client())
    r1 = browser.post("/api/assistant", json={"question": "What is PM-Kisan?", "language": "en"})
    assert r1.status_code == 200
    cookie = r1.cookies.get(ANON_COOKIE)
    assert cookie

    r2 = browser.post("/api/assistant", json={"question": "Tell me about ginger prices", "language": "hi"})
    assert r2.status_code == 200
    assert r2.cookies.get(ANON_COOKIE) is None  # reuses existing cookie

    data = admin.get("/api/admin/assistant/usage?days=30").json()
    assert data["summary"]["unique_anonymous_visitors"] == 1
    assert data["summary"]["unique_logged_in_users"] == 0
    assert data["summary"]["total_queries"] == 2
    assert len(data["anonymous_visitors"]) == 1
    assert data["anonymous_visitors"][0]["queries"] == 2
    assert data["anonymous_visitors"][0]["language"] == "hi"
    assert data["anonymous_visitors"][0]["visitor_id"] != cookie
    assert len(data["anonymous_visitors"][0]["visitor_id"]) == 10


def test_two_anonymous_browsers_count_as_two(client, admin):
    b1, b2 = allowing(client()), allowing(client())
    assert b1.post("/api/assistant", json={"question": "Ginger in Darjeeling"}).status_code == 200
    assert b2.post("/api/assistant", json={"question": "Cardamom in Kalimpong"}).status_code == 200

    data = admin.get("/api/admin/assistant/usage?days=30").json()
    assert data["summary"]["unique_anonymous_visitors"] == 2
    assert data["summary"]["total_queries"] == 2


def test_logged_in_user_tracking_and_saved_location(join, admin):
    producer = join("producer", email="farmer1@example.com")
    r = producer.post("/api/assistant", json={
        "question": "What crops can I grow?",
        "location": "Darjeeling, West Bengal",
        "language": "en",
    })
    assert r.status_code == 200
    assert r.cookies.get(ANON_COOKIE) is None

    # /api/me exposes the saved location so the frontend can pre-seed it.
    me = producer.get("/api/me").json()
    assert me["location"] == "Darjeeling, West Bengal"

    # Follow-up question keeps counting under logged-in user, not anonymous.
    assert producer.post("/api/assistant", json={"question": "And what about tea?"}).status_code == 200

    data = admin.get("/api/admin/assistant/usage?days=30").json()
    assert data["summary"]["unique_anonymous_visitors"] == 0
    assert data["summary"]["unique_logged_in_users"] == 1
    assert data["summary"]["total_queries"] == 2
    assert data["summary"]["queries_with_location"] == 1
    assert data["logged_in_users"][0]["email"] == "farmer1@example.com"
    assert data["logged_in_users"][0]["location"] == "Darjeeling, West Bengal"
    assert data["logged_in_users"][0]["queries"] == 2


def test_declined_vs_provided_location(client, admin):
    b1, b2 = client(), client()
    assert b1.post("/api/assistant", json={
        "question": "What crops can I grow in my location?",
        "location_declined": True,
    }).status_code == 200
    assert b2.post("/api/assistant", json={
        "question": "What crops can I grow?",
        "location": "Kalimpong, West Bengal",
        "location_declined": False,
    }).status_code == 200

    data = admin.get("/api/admin/assistant/usage?days=30").json()
    assert data["summary"]["queries_declined_location"] == 1
    assert data["summary"]["queries_with_location"] == 1
    assert data["locations"] == [{"location": "Kalimpong, West Bengal", "queries": 1, "unique_users": 1}]

    with SessionLocal() as db:
        rows = db.scalars(select(AssistantUsage).order_by(AssistantUsage.id)).all()
        assert rows[0].location is None and rows[0].location_declined is True
        assert rows[1].location == "Kalimpong, West Bengal" and rows[1].location_declined is False


def test_no_pii_or_raw_cookie_stored(client, join):
    b = allowing(client())
    secret_q = "Call me at 9876543210 or email secret@example.com about ginger"
    r = b.post("/api/assistant", json={
        "question": secret_q,
        "location": "Darjeeling 9876543210",
    })
    assert r.status_code == 200
    raw_cookie = r.cookies.get(ANON_COOKIE)

    # Also test purely-PII location becomes None on User.
    consumer = join("consumer", email="buyer1@example.com")
    assert consumer.post("/api/assistant", json={
        "question": "Where to buy ginger?",
        "location": "secret@example.com",
    }).status_code == 200

    with SessionLocal() as db:
        rows = db.scalars(select(AssistantUsage).order_by(AssistantUsage.id)).all()
        assert rows[0].visitor_key != raw_cookie
        assert len(rows[0].visitor_key) == 64
        assert "9876543210" not in (rows[0].location or "")
        assert "secret@example.com" not in (rows[0].location or "")
        assert rows[1].location is None
        saved_user = db.get(User, consumer.user_id)
        assert saved_user.location is None


def test_admin_only_enforcement(visitor, join):
    assert visitor.get("/api/admin/assistant/usage").status_code == 401
    for role in ("producer", "business", "consumer"):
        client = join(role)
        assert client.get("/api/admin/assistant/usage").status_code == 403


def test_date_range_and_retention_cleanup(client, join, admin, monkeypatch):
    monkeypatch.setattr(config, "ASSISTANT_LOG_RETENTION_DAYS", 90)
    b = client()
    assert b.post("/api/assistant", json={"question": "Hello"}).status_code == 200
    producer = join("producer", email="olduser@example.com")
    assert producer.post("/api/assistant", json={"question": "Hello"}).status_code == 200

    with SessionLocal() as db:
        rows = db.scalars(select(AssistantUsage).order_by(AssistantUsage.id)).all()
        rows[0].created_at = now() - timedelta(days=120)  # old anonymous
        rows[1].created_at = now() - timedelta(days=120)  # old logged-in
        db.commit()

    # Before cleanup: 7 days shows 0, all-time (days=0) shows 2.
    assert admin.get("/api/admin/assistant/usage?days=7").json()["summary"]["total_queries"] == 0
    assert admin.get("/api/admin/assistant/usage?days=0").json()["summary"]["total_queries"] == 2

    hourly.run_once()

    # After cleanup: old anonymous row is deleted; logged-in row remains.
    after = admin.get("/api/admin/assistant/usage?days=0").json()
    assert after["summary"]["unique_anonymous_visitors"] == 0
    assert after["summary"]["unique_logged_in_users"] == 1
    assert after["summary"]["total_queries"] == 1


def test_rls_enabled_for_assistant_usage():
    sql = supabase_sql.tables_sql()
    assert "ALTER TABLE assistant_usage ENABLE ROW LEVEL SECURITY" in sql
    assert "REVOKE ALL ON TABLE assistant_usage FROM anon, authenticated" in sql
