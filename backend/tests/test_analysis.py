import csv
import json
from datetime import timedelta
from io import StringIO
from types import SimpleNamespace

import pytest
from conftest import DARJEELING
from openai import OpenAIError
from test_trade import publish
from test_transport import KALIMPONG, MELLI, SILIGURI, people, post, trip  # noqa: F401  (people is a fixture)

from app import analysis, config
from app.models import today

URL = "/api/admin/analysis"


@pytest.fixture
def records(admin, body, people):  # noqa: F811
    """A vehicle with room, a load that fits, a half-empty cold store and orange growers without one more."""
    asha, bina, _ = people
    post(asha, "space", KALIMPONG, SILIGURI, kg=3000, returns_on=str(today() + timedelta(days=4)))
    post(bina, "load", MELLI, SILIGURI, kg=1200, goods="Ginger")
    pid = publish(admin, body, name="Hill PACS", type="pacs", contact_phone="+91 91234 56789", products=[{"name": "Orange", "annual_quantity": 60000, "harvest_months": [11, 12]}],
                  herds=[{"animal": "cow", "count": 12, "litres_a_day": 90}],
                  facilities=[{"kind": "cold_storage", "name": "Hill cold room", "capacity": 200, "shared": True}, {"kind": "godown", "name": "Secret godown", "capacity": 50}])
    cold, godown = admin.get(f"/api/admin/profiles/{pid}").json()["facilities"]
    admin.put(f"/api/facilities/{cold['id']}/used", json={"used": 30})
    admin.put(f"/api/facilities/{godown['id']}/used", json={"used": 5})
    return admin


@pytest.fixture
def ai(monkeypatch):
    """Stands in for OpenAI and keeps what it was sent."""
    sent = SimpleNamespace(messages=None, calls=0, reply={"findings": [], "answer": "", "answer_facts": []})

    def complete(messages, **_):
        sent.messages, sent.calls = messages, sent.calls + 1
        if isinstance(sent.reply, Exception):
            raise sent.reply
        return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=sent.reply if isinstance(sent.reply, str) else json.dumps(sent.reply)))])

    monkeypatch.setattr(analysis, "OPENAI_API_KEY", "test")
    monkeypatch.setattr(config, "OPENAI_API_KEY", "test")
    monkeypatch.setattr(analysis, "OpenAI", lambda **_: SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=complete))))
    return sent


def finding(text, *facts, title="Title"):
    return {"topic": "storage", "title": title, "finding": text, "action": "Call them", "who": "A PACS", "facts": list(facts)}


def test_facts_work_without_a_key(records):
    run = records.post(URL, json={})
    assert run.status_code == 201, run.text
    run = run.json()
    assert run["why"] == "off" and run["result"] is None
    said = "\n".join(f["text"] for f in run["facts"])
    assert "1,200 kg of Ginger from Melli to Siliguri" in said and "3,000 kg free" in said
    assert "A vehicle goes from Siliguri to Kalimpong" in said  # the empty way back
    assert "Hill cold room (cold store) in Darjeeling is 15% full: 170 of 200 tonnes free" in said
    assert "in November: about 30 tonnes" in said
    assert "12 cows, giving 90 litres" in said
    assert len({f["id"] for f in run["facts"]}) == len(run["facts"])
    assert records.get(f"{URL}/{run['id']}").json()["facts"] == run["facts"]
    page = records.get(URL).json()
    assert page["on"] is False and page["used"] == 0 and page["runs"][0]["id"] == run["id"]
    assert {x["key"] for x in page["missing"]} >= {"products"} and "Ran the analysis" in records.get("/api/admin/activity").text


def test_a_finding_without_a_real_fact_or_figure_is_dropped(records, ai):
    facts = {f["text"]: f["id"] for f in records.post(URL, json={}).json()["facts"]}
    cold = next(i for text, i in facts.items() if "Hill cold room" in text)
    good = finding("The cold room is 15% full, 170 tonnes are free.", cold, cold, "Z9")
    ai.reply = {"findings": [good, finding("The cold room is 80% full.", cold), finding("Prices will rise."), finding("Build a store.", "Z1")],
                "answer": "Hill cold room has 170 tonnes free.", "answer_facts": [cold]}
    run = records.post(URL, json={"question": "Where is there room?"}).json()
    assert [f["finding"] for f in run["result"]["findings"]] == [good["finding"]] and run["result"]["findings"][0]["facts"] == [cold]
    assert run["result"]["dropped"] == 3 and run["result"]["answer"].startswith("Hill cold room")
    ai.reply = ai.reply | {"answer": "About 500 tonnes.", "answer_facts": [cold]}
    assert records.post(URL, json={"question": "How much?"}).json()["result"]["answer"] is None


def test_nothing_private_is_sent(records, ai, join):
    buyer = join("business", "secret-buyer@example.com")
    pid = records.get("/api/admin/profiles").json()[0]["id"]
    for _ in range(2):
        deal = buyer.post("/api/deals", json={"profile_id": pid, "product": "Orange", "quantity": 400, "delivery_place": "Siliguri", "fulfilment": "delivery"}).json()["id"]
        records.put(f"/api/admin/deals/{deal}", json={"status": "agreed", "final_quantity": 400, "final_price": 40})
    records.post("/api/my/members", json={"profile_id": pid, "name": "Pemba Private", "phone": "9800000009"})
    records.post("/api/admin/drivers", json={"name": "Driver Dorje", "vehicle_type": "Truck", "capacity_kg": 9000, "phone": "9811111111"})
    records.post(URL, json={"question": "Ask 98765 43210 or x@y.in"})
    sent = json.dumps(ai.messages)
    assert "2 agreed orders go to the same place, Siliguri: 800 kg together" in sent
    for secret in ("98765", "91234", "@example.com", "business person", "secret-buyer", "Pemba", "Dorje", "9811111111", "x@y.in", "Secret godown"):
        assert secret not in sent, secret


def test_failures_and_the_daily_limit(records, ai, monkeypatch):
    for broken in (OpenAIError("no"), "not json", '{"findings": 3}'):
        ai.reply = broken
        run = records.post(URL, json={}).json()
        assert run["why"] == "error" and run["facts"]
    monkeypatch.setattr(analysis, "DAILY_RUNS", 3)
    assert records.post(URL, json={}).json()["why"] == "limit" and ai.calls == 3


def test_a_run_can_be_about_one_district_or_crop(records, visitor, join):
    ginger = next(c["id"] for c in visitor.get("/api/commodities").json() if c["name"] == "Ginger")
    about = lambda **what: "\n".join(f["text"] for f in records.post(URL, json=what).json()["facts"])  # noqa: E731
    assert "Hill cold room" in about(district_id=DARJEELING) and "Hill cold room" not in about(district_id=225)
    assert "largest harvest" not in about(commodity_id=ginger)
    assert [records.post(URL, json=wrong).status_code for wrong in ({"district_id": 999999}, {"commodity_id": 999999})] == [422, 422]
    assert join("producer", "p@example.com").post(URL, json={}).status_code == 403 and visitor.get(URL).status_code == 401


def test_an_empty_site_says_so(admin, ai):
    run = admin.post(URL, json={}).json()
    assert run["facts"] == [] and run["why"] == "empty" and ai.calls == 0


def test_the_combined_table_and_new_downloads(records):
    rows = list(csv.DictReader(StringIO(records.get("/api/admin/export/combined.csv").text.lstrip("\ufeff"))))
    orange = [r for r in rows if r["crop"] == "Orange"]
    assert [(r["month"], r["expected_harvest"], r["free_cold_storage_tonnes"]) for r in orange] == [("11", "30000.0", "170.0"), ("12", "30000.0", "170.0")]
    for what in ("herds", "trees", "facilities", "facility_use", "clusters", "cluster_members", "hauls", "haul_matches"):
        assert records.get(f"/api/admin/export/{what}.csv").status_code == 200, what
    assert "98765" not in records.get("/api/admin/export/hauls.csv").text


def test_figures_are_compared_as_numbers():
    known = {"T1": "3,000 kg free on 05 January, 12.5 km"}
    assert analysis.grounded("3000 kg on 5 January", ["T1"], known) and analysis.grounded("Room to share", ["T1"], known)
    assert not analysis.grounded("3 tonnes", ["T1"], known) and not analysis.grounded("3,000 kg", ["T2"], known) and not analysis.grounded(" ", ["T1"], known)
