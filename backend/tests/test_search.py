import pytest

from app.api import public


@pytest.mark.parametrize("text, expected", [
    ("Find large cardamom producers in Darjeeling", ("Large cardamom", "Darjeeling", None, "producers")),
    ("I want to purchase 500 kg of ginger", ("Ginger", None, 500, "buy")),
    ("Find orange farmers in Kalimpong", ("Orange", "Kalimpong", None, "producers")),
    ("What is the current market price of large cardamom?", ("Large cardamom", None, None, "price")),
    ("Which businesses purchase fresh ginger?", ("Ginger", None, None, "buyers")),
    ("Who sells ginger near Kalimpong?", ("Ginger", "Kalimpong", None, "producers")),
    ("কে আদা বিক্রি করে?", ("Ginger", None, None, "producers")),
    ("Who can I sell ginger to?", ("Ginger", None, None, "sell")),
    ("Which farmers sell ginger?", ("Ginger", None, None, "producers")),
    ("Who's selling ginger? I need 50 kg", ("Ginger", None, 50, "producers")),
    ("who buys ginger", ("Ginger", None, None, "buyers")),
    # The seller's own words keep their draft.
    ("I want to sell 200 kg of ginger, who buys it?", ("Ginger", None, 200, "sell")),
    ("Our FPO sells ginger, who wants it?", ("Ginger", None, None, "sell")),
    ("Who can sell my ginger for me?", ("Ginger", None, None, "sell")),
    ("আমি আদা বিক্রি করতে চাই, কে কিনবে?", ("Ginger", None, None, "sell")),
    ("Who is buying ginger? Selling 200 kg", ("Ginger", None, 200, "sell")),
    ("Who can help me sell ginger?", ("Ginger", None, None, "sell")),
    ("कौन खरीदेगा अदरक? 200 किलो बेचना चाहता हूँ", ("Ginger", None, 200, "sell")),
    ("अदुवा बेच्ने, को किन्छ?", ("Ginger", None, None, "sell")),
    ("My hotel buys 500 kg of ginger", ("Ginger", None, 500, "buy")),
    ("I am a farmer who sells ginger", ("Ginger", None, None, "sell")),
    ("Anyone in Siliguri? Selling ginger 100 kg", ("Ginger", "Siliguri", 100, "sell")),
    ("कौन लेता है अदरक? हम 200 किलो बेचना चाहते हैं", ("Ginger", None, 200, "sell")),
    ("Which ginger to buy?", ("Ginger", None, None, "buy")),
    ("Is there a discount for those who buy 100 kg ginger?", ("Ginger", None, 100, "buy")),
    # A buyer who asks for sellers, in the four languages.
    ("I need 50 kg ginger, who sells it?", ("Ginger", None, 50, "producers")),
    ("कौन अदरक बेचना चाहता है?", ("Ginger", None, None, "producers")),
    ("अदुवा बेच्ने को हो?", ("Ginger", None, None, "producers")),
    ("আদা বিক্রি করে কে?", ("Ginger", None, None, "producers")),
    ("Darjeeling tea", ("Tea", None, None, None)),
    ("2 quintals turmeric Siliguri", ("Turmeric", "Siliguri", 200, None)),
    ("कालिम्पोङमा सुन्तला", ("Orange", "Kalimpong", None, None)),
    ("५०० किलो अदरक", ("Ginger", None, 500, None)),
    ("দার্জিলিংয়ে আদার দাম", ("Ginger", "Darjeeling", None, "price")),
    ("1,000kg potatoes in Udupi", ("Potato", "Udupi", 1000, None)),
])
def test_a_search_is_understood(visitor, text, expected):
    found = visitor.get("/api/understand", params={"q": text}).json()
    assert (found["crop"], (found["place"] or {}).get("name"), found["kilos"], found["purpose"]) == expected


def test_unknown_words_stay_a_name_search(visitor):
    assert visitor.get("/api/understand", params={"q": "Himalaya Growers Trust"}).json()["text"] == "himalaya growers trust"
    assert visitor.get("/api/understand", params={"q": "a" * 201}).status_code == 422


def test_overview_and_district_today(visitor, monkeypatch):
    monkeypatch.setattr(public, "weather_for", lambda district: None)
    assert visitor.get("/api/overview").json() == {"demo": False, "look": "green", "producers": 0, "businesses": 0, "districts": 0, "listings": 0, "requirements": 0}
    today = visitor.get("/api/districts/309/today").json()
    assert (today["name"], today["weather"], today["prices"]) == ("Darjeeling", None, [])
    assert visitor.get("/api/districts/999999/today").status_code == 404
    assert [c["name"] for c in visitor.get("/api/commodities").json()][:5] == ["Ginger", "Large cardamom", "Orange", "Tea", "Turmeric"]
