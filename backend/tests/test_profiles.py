import io

from conftest import DARJEELING, GANGTOK, KALIMPONG
from PIL import Image


def names(client):
    return [p["name"] for p in client.get("/api/profiles").json()]


def test_starts_empty_with_launch_districts_marked(visitor):
    assert names(visitor) == []
    districts = visitor.get("/api/districts").json()
    assert {d["name"] for d in districts} == {
        "Darjeeling", "Kalimpong", "Gangtok", "Gyalshing", "Mangan", "Namchi", "Pakyong", "Soreng"}
    assert all(d["profiles"] == 0 for d in districts)


def test_only_published_profiles_are_public_and_contacts_never_are(visitor, admin, body):
    made = admin.post("/api/admin/profiles", json=body(contact_phone="9811111111", contact_email="p@example.com")).json()
    assert made["contact_phone"] == "9811111111"
    assert names(visitor) == [] and visitor.get(f"/api/profiles/{made['id']}").status_code == 404
    admin.put(f"/api/admin/profiles/{made['id']}", json=body(status="published", contact_phone="9811111111"))
    assert names(visitor) == ["Test FPO"]
    page = visitor.get(f"/api/profiles/{made['id']}")
    assert page.status_code == 200 and "9811111111" not in page.text and "contact" not in page.text
    assert "9811111111" not in visitor.get("/api/profiles").text


def test_a_district_outside_the_launch_area_lights_up_when_published(visitor, admin, body):
    admin.post("/api/admin/profiles", json=body(district_id=549, lat=13.3, lng=74.7, status="published"))
    assert next(d for d in visitor.get("/api/districts").json() if d["id"] == 549)["profiles"] == 1


def test_blank_and_bad_values(admin, body):
    made = admin.post("/api/admin/profiles", json=body(description="  ", website="", member_count="")).json()
    assert made["description"] is None and made["member_count"] is None
    for bad in ({"website": "javascript:alert(1)"}, {"lat": 60}, {"district_id": 1_000_000}, {"type": "bank"}, {"name": " "}):
        assert admin.post("/api/admin/profiles", json=body(**bad)).status_code == 422, bad


def test_admin_area_is_closed_to_everyone_else(visitor, join, body):
    producer = join("producer")
    for method, path in (("get", "profiles"), ("get", "deals"), ("get", "users"), ("get", "drivers"), ("get", "connections")):
        assert getattr(visitor, method)(f"/api/admin/{path}").status_code == 401
        assert getattr(producer, method)(f"/api/admin/{path}").status_code == 403
    assert producer.post("/api/admin/profiles", json=body()).status_code == 403


def test_producer_submission_and_edit_need_approval(visitor, admin, join, body):
    producer, other = join("producer"), join("producer", "other@example.com")
    made = producer.post("/api/my/profiles", json=body(status="published", source="me")).json()
    pid = made["id"]
    assert made["status"] == "pending" and made["source"] is None and names(visitor) == []
    assert producer.post(f"/api/admin/profiles/{pid}/review", json={"token": made["review_token"], "approve": True}).status_code == 403
    assert other.put(f"/api/my/profiles/{pid}", json=body(name="Stolen")).status_code == 404

    assert admin.post(f"/api/admin/profiles/{pid}/review", json={"token": made["review_token"], "approve": True}).status_code == 200
    assert names(visitor) == ["Test FPO"]

    edit = producer.put(f"/api/my/profiles/{pid}", json=body(name="New name", products=[{"name": "Ginger"}])).json()
    assert names(visitor) == ["Test FPO"]
    # The producer changes it again after the admin opened it: the old approval must not go through.
    newer = producer.put(f"/api/my/profiles/{pid}", json=body(name="Newer name", products=[{"name": "Ginger"}])).json()
    assert admin.post(f"/api/admin/profiles/{pid}/review", json={"token": edit["review_token"], "approve": True}).status_code == 409
    admin.post(f"/api/admin/profiles/{pid}/review", json={"token": newer["review_token"], "approve": True})
    assert names(visitor) == ["Newer name"]
    assert visitor.get(f"/api/profiles/{pid}").json()["products"][0]["name"] == "Ginger"

    last = producer.put(f"/api/my/profiles/{pid}", json=body(name="Bad name")).json()
    admin.post(f"/api/admin/profiles/{pid}/review", json={"token": last["review_token"], "approve": False, "note": "Wrong name"})
    assert names(visitor) == ["Newer name"]
    mine = producer.get("/api/my/profiles").json()[0]
    assert mine["review_note"] == "Wrong name" and mine["submission"] is None


def test_who_can_add_profiles(join, body):
    assert join("consumer").post("/api/my/profiles", json=body()).status_code == 403
    # A business waits for the same approval as a producer.
    assert join("business").post("/api/my/profiles", json=body(type="wholesaler")).json()["status"] == "pending"


def test_photos_lose_location_data_and_wait_for_approval(visitor, admin, join, body, fake_s3_storage):
    producer = join("producer")
    pid = producer.post("/api/my/profiles", json=body()).json()["id"]
    token = producer.get("/api/my/profiles").json()[0]["review_token"]
    admin.post(f"/api/admin/profiles/{pid}/review", json={"token": token, "approve": True})

    exif = Image.Exif()
    exif.get_ifd(0x8825)[1] = "N"
    exif[0x010F] = "SecretCamera"
    raw = io.BytesIO()
    Image.new("RGB", (2400, 1200), "green").save(raw, "JPEG", exif=exif)
    assert b"SecretCamera" in raw.getvalue()
    photo = producer.post(f"/api/profiles/{pid}/photos", files={"file": ("x.jpg", raw.getvalue())}).json()
    assert photo["filename"].endswith(".webp")
    assert photo["url"].endswith(f"/photos/{photo['filename']}")
    saved, content_type = fake_s3_storage[photo["filename"]]
    assert content_type == "image/webp"
    assert b"SecretCamera" not in saved and not Image.open(io.BytesIO(saved)).getexif()
    assert Image.open(io.BytesIO(saved)).size == (1600, 800)

    assert visitor.get(f"/api/profiles/{pid}").json()["photos"] == []
    token = producer.get("/api/my/profiles").json()[0]["review_token"]
    admin.post(f"/api/admin/profiles/{pid}/review", json={"token": token, "approve": True})
    assert len(visitor.get(f"/api/profiles/{pid}").json()["photos"]) == 1

    assert producer.post(f"/api/profiles/{pid}/photos", files={"file": ("x.jpg", b"<script>")}).status_code == 422
    assert join("producer", "b@example.com").delete(f"/api/photos/{photo['id']}").status_code == 404
    assert producer.delete(f"/api/photos/{photo['id']}").status_code == 204
    assert photo["filename"] not in fake_s3_storage


def test_nearby_is_sorted_and_split(visitor, admin, body):
    main = admin.post("/api/admin/profiles", json=body(status="published")).json()["id"]
    for name, kind, lat, lng, district in (
        ("Far store", "cold_storage", 27.33, 88.61, GANGTOK), ("Near store", "cold_storage", 26.90, 88.28, DARJEELING),
        ("Neighbour", "shg", 27.06, 88.47, KALIMPONG), ("Other end of India", "mandi", 13.3, 74.7, 549),
    ):
        admin.post("/api/admin/profiles", json=body(name=name, type=kind, lat=lat, lng=lng, district_id=district, status="published"))
    page = visitor.get(f"/api/profiles/{main}").json()
    assert [n["name"] for n in page["nearby_services"]] == ["Near store", "Far store"]
    assert [n["name"] for n in page["nearby_producers"]] == ["Neighbour"]
    assert abs(page["nearby_services"][0]["km"] - 2.2) < 0.1
