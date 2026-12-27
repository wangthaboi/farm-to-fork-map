from app.jobs.csv_import import template

HEAD = "type,name,state,district,lat,lng,products,member_count,contact_phone\n"


def send(admin, text, save=False, encoding="utf-8"):
    return admin.post(f"/api/admin/import?save={str(save).lower()}", files={"file": ("p.csv", text.encode(encoding))})


def test_good_rows_become_drafts_and_bad_rows_are_explained(visitor, admin):
    text = HEAD + (
        "fpo,Good FPO,West Bengal,darjeeling,26.88,88.28,Ginger; Cardamom,120,\n"
        "shg,No pin SHG,Sikkim,Namchi,,,,,\n"
        "fpo,Good FPO,West Bengal,Darjeeling,,,,,\n"
        "bank,Bad type,Sikkim,Nowhere,,,,lots,\n"
        ",,,,,,,,\n"
    )
    check = send(admin, text).json()
    assert (check["ready"], check["saved"]) == (2, 0) and admin.get("/api/admin/profiles").json() == []
    assert [bool(r["errors"]) for r in check["rows"]] == [False, False, True, True]
    assert "already exists" in check["rows"][2]["errors"][0]
    assert len(check["rows"][3]["errors"]) == 3

    assert send(admin, text, save=True).json()["saved"] == 2
    saved = {p["name"]: p for p in admin.get("/api/admin/profiles").json()}
    assert {p["status"] for p in saved.values()} == {"draft"} and visitor.get("/api/profiles").json() == []
    assert saved["No pin SHG"]["approximate"] and not saved["Good FPO"]["approximate"]
    assert send(admin, text, save=True).json()["saved"] == 0


def test_unreadable_files(admin):
    assert send(admin, "name\nx\n").status_code == 422
    assert "UTF-8" in send(admin, HEAD + "fpo,दार्जिलिंग,Sikkim,Namchi,,,,,\n", encoding="utf-16").json()["detail"]
    assert send(admin, HEAD + "fpo,A,Sikkim,Namchi,1,2,3,4,5,6,7\n").json()["rows"][0]["errors"]
    assert send(admin, "\ufeff" + template() + "fpo,नमूना,Sikkim,Namchi" + "," * 22 + "\n").json()["ready"] == 1
