from conftest import DARJEELING
from test_sectors import crop_id
from test_trade import publish

GINGER = [{"name": "Ginger", "annual_quantity": 1000}]
CLUSTERS = "/api/admin/clusters"


def grower(admin, body, name, lat, lng=88.28, **more):
    return publish(admin, body, name=name, lat=lat, lng=lng, **{"products": GINGER} | more)


def inside(point, area):
    """Ray casting: is the point within the drawn area?"""
    hit = False
    for (y1, x1), (y2, x2) in zip(area, area[1:] + area[:1]):
        if (y1 > point[0]) != (y2 > point[0]) and point[1] < (x2 - x1) * (point[0] - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def test_growers_close_together_are_suggested(visitor, admin, body):
    # 0.05 degrees is about 5.5 km, so each is near the next one but the first and the last are 11 km apart.
    ids = [grower(admin, body, f"Farm {i}", 26.88 + i * 0.05, village="Sittong") for i in range(3)]
    grower(admin, body, "Too far", 27.4)
    grower(admin, body, "Other crop", 26.9, products=[{"name": "Tea"}])
    grower(admin, body, "Somewhere here", 26.9, location_approximate=True)
    found = admin.get(CLUSTERS).json()["suggested"]
    assert [x["name"] for x in found] == ["Ginger cluster, Sittong"]
    assert sorted(m["id"] for m in found[0]["members"]) == ids
    assert all(inside((m["lat"], m["lng"]), found[0]["boundary"]) for m in found[0]["members"])


def test_only_published_clusters_are_public_and_totals_follow_the_profiles(visitor, admin, join, body):
    ids = [grower(admin, body, f"Farm {i}", 26.88 + i * 0.01, contact_phone="+91 98765 43210", type="farmer") for i in range(3)]
    found = admin.get(CLUSTERS).json()["suggested"][0]
    data = {k: found[k] for k in ("name", "kind", "commodity_id", "district_id", "boundary")} | {"members": ids}
    made = admin.post(CLUSTERS, json=data)
    assert made.status_code == 201, made.text
    assert visitor.get("/api/clusters").json() == [] and admin.get(CLUSTERS).json()["suggested"] == []
    url = f"{CLUSTERS}/{made.json()['id']}"
    assert admin.put(url, json=data | {"published": True, "note": "Checked on foot"}).status_code == 200

    shown = visitor.get("/api/clusters")
    assert "98765" not in shown.text
    assert (shown.json()[0]["yearly"], shown.json()[0]["farmers"]) == ([{"unit": "kg", "quantity": 3000}], 3)
    assert visitor.get(f"/api/intelligence/{crop_id(visitor, 'Ginger')}").json()["clusters"][0]["name"] == data["name"]
    admin.put(f"/api/admin/profiles/{ids[0]}", json=body(type="farmer", name="Farm 0", status="draft", products=GINGER))
    assert visitor.get("/api/clusters").json()[0]["yearly"][0]["quantity"] == 2000

    assert admin.delete(f"/api/admin/commodities/{data['commodity_id']}").status_code == 409
    assert admin.put(url, json=data | {"members": [*ids, 99999]}).status_code == 422
    assert admin.put(url, json=data | {"commodity_id": None}).status_code == 422
    assert join("producer").get(CLUSTERS).status_code == 403 and visitor.post(CLUSTERS, json=data).status_code == 401
    assert admin.delete(url).status_code == 204 and visitor.get("/api/clusters").json() == []
    assert "the cluster Ginger cluster" in str([x["action"] for x in admin.get("/api/admin/activity").json()])


def test_societies_and_stores_form_a_processing_cluster(admin, body):
    publish(admin, body, name="PACS", type="pacs", facilities=[{"kind": "godown", "name": "Godown", "capacity": 100}])
    publish(admin, body, name="Dairy", type="dairy", lat=26.95)
    publish(admin, body, name="Farmer with a dryer", type="farmer", lat=27.0, facilities=[{"kind": "drying", "name": "Dryer", "capacity": 50}])
    publish(admin, body, name="Plain farmer", type="farmer", lat=26.9)
    found = admin.get(CLUSTERS).json()["suggested"]
    assert [(x["kind"], len(x["members"]), x["district_id"]) for x in found] == [("processing", 3, DARJEELING)]
    saved = admin.post(CLUSTERS, json={k: found[0][k] for k in ("name", "kind", "district_id", "boundary")} | {"members": [m["id"] for m in found[0]["members"]]}).json()
    assert {f["kind"]: (f["capacity"], f["unit"]) for f in saved["facilities"]} == {"godown": (100, "tonnes"), "drying": (50, "kg a day")}
