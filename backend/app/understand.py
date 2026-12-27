"""Reads a search such as "500 kg of ginger" or "कालिम्पोङमा सुन्तला" into crop, place, quantity and purpose. No AI."""

import re
import unicodedata

from sqlalchemy import select

from app.db import Session
from app.models import Commodity, District

DARJEELING, KALIMPONG = 309, 702
# Towns and regions people name that are not districts, and local spellings of the first districts.
PLACES = {
    "Darjeeling": ([DARJEELING], ["darjeeling", "darjiling", "दार्जिलिंग", "दार्जीलिंग", "दार्जिलिङ", "দার্জিলিং"]),
    "Kalimpong": ([KALIMPONG], ["kalimpong", "कालिम्पोंग", "कलिम्पोंग", "कालिम्पोङ", "কালিম্পং"]),
    "Kurseong": ([DARJEELING], ["kurseong", "कर्सियांग", "खर्साङ", "কার্শিয়াং"]),
    "Mirik": ([DARJEELING], ["mirik", "मिरिक", "মিরিক"]),
    "Siliguri": ([DARJEELING], ["siliguri", "सिलीगुड़ी", "सिलगढी", "शिलीगुड़ी", "শিলিগুড়ি"]),
}
STATES = {"Sikkim": ["sikkim", "सिक्किम", "সিকিম"], "North Bengal": ["north bengal", "उत्तर बंगाल", "উত্তরবঙ্গ", "উত্তর বঙ্গ"]}
NORTH_BENGAL = ["Darjeeling", "Kalimpong", "Jalpaiguri", "Alipurduar", "Cooch Behar", "Uttar Dinajpur", "Dakshin Dinajpur", "Malda"]
# First match wins: "price for buyers" is about price.
PURPOSES = {
    "price": ["price", "rate", "cost", "mandi", "भाव", "दाम", "कीमत", "मूल्य", "मोल", "দাম", "দর", "মূল্য"],
    "buyers": ["buyer", "purchaser", "businesses", "business", "purchases", "खरीदार", "खरिदकर्ता", "ক্রেতা"],
    "sell": ["sell", "selling", "बेचना", "बेचनी", "बेच्न", "बेच्ने", "বিক্রি", "বেচতে"],
    "producers": ["producer", "farmer", "grower", "supplier", "fpo", "shg", "उत्पादक", "किसान", "किसानों", "कृषक", "किसानहरू", "উৎপাদক", "কৃষক", "চাষি"],
    "buy": ["buy", "purchase", "want", "need", "खरीदना", "किन्न", "किन्ने", "চাই", "কিনতে"],
}
# "Who sells ginger?" looks for sellers, and "I want to sell ginger, who buys it?" does not. So these must be the whole sentence, without crop, place and quantity.
WHO_SELLS = re.compile(
    r"(?:(?:i|we) (?:need|want)(?: to buy)? )?"
    r"(?:(?:is )?anyone|who|which (?:farmer|producer|grower|supplier|fpo|shg)s?)(?: s| is| are)? sell(?:s|ing)?(?: (?:it|here|near|in|around|now|today))*(?: (?:i|we) (?:need|want))?"
    r"|who (?:can|will) sell me"
    r"|कौन बेचना चाहत\S* है|बेच्ने को(?: हो)?|(?:কে|কারা) বিক্রি (?:করে|করেন|করছে|করছেন)|বিক্রি (?:করে|করেন|করছে|করছেন) (?:কে|কারা)")
WHO_BUYS = re.compile(r"(?:who(?: else)?|which (?!to )\w+) buys?(?: (?:it|here|near|in|around))*")
UNITS = {
    "kg": ["kg", "kgs", "kilo", "kilos", "kilogram", "kilograms", "किलो", "किग्रा", "केजी", "কেজি", "কিলো"],
    "quintal": ["quintal", "quintals", "qtl", "क्विंटल", "क्विन्टल", "কুইন্টাল"],
    "tonne": ["tonne", "tonnes", "ton", "tons", "mt", "टन", "টন"],
}
KILOS = {"kg": 1, "quintal": 100, "tonne": 1000}
SPLIT = re.compile(r"[\s,?!;:'\"()/|।\-]+")


def words_of(text: str) -> list[str]:
    text = unicodedata.normalize("NFC", text).lower()
    text = "".join(str(unicodedata.digit(c)) if c.isdigit() and not c.isascii() else c for c in text)
    text = re.sub(r"(?<=\d),(?=\d)", "", text)
    text = re.sub(r"(\d)([^\d.\s])", r"\1 \2", text)
    return [w.strip(".") for w in SPLIT.split(text) if w.strip(".")]


def same(word: str, name: str) -> bool:
    """A Hindi, Nepali or Bengali word may carry a short ending ("कालिम्पोङमा" is "in Kalimpong")."""
    if word == name or (name.isascii() and word in (name + "s", name + "es")):
        return True
    return not name.isascii() and len(name) >= 3 and word.startswith(name) and len(word) - len(name) <= 4


def take(words: list[str], names: list[str]) -> bool:
    """Find any of these names in the words, longest first, and remove it."""
    for name in sorted(names, key=len, reverse=True):
        parts = words_of(name)
        for i in range(len(words) - len(parts) + 1):
            if words[i : i + len(parts) - 1] == parts[:-1] and same(words[i + len(parts) - 1], parts[-1]):
                del words[i : i + len(parts)]
                return True
    return False


def names_of(commodity: Commodity) -> list[str]:
    return [commodity.name, *commodity.names.values(), *commodity.aliases]


def commodity_for(db: Session, name: str) -> Commodity | None:
    """The crop a typed product name means, only when it is exactly one of its known names."""
    wanted = " ".join(words_of(name))
    return next((c for c in db.scalars(select(Commodity)) if wanted in (" ".join(words_of(n)) for n in names_of(c))), None)


def understand(db: Session, text: str) -> dict:
    words = words_of(text[:200])
    kilos = None
    for i, (number, unit) in enumerate(zip(words, words[1:])):
        factor = next((KILOS[key] for key, names in UNITS.items() if unit in names), None)
        if factor and re.fullmatch(r"\d+(\.\d+)?", number):
            kilos = float(number) * factor
            del words[i : i + 2]
            break

    # Longest name first over every crop, so "Darjeeling tea" is tea and not a place.
    crops = sorted(db.scalars(select(Commodity)), key=lambda c: -max(len(n) for n in names_of(c)))
    crop = next((c for c in crops if take(words, names_of(c))), None)

    districts = db.scalars(select(District)).all()
    place = None
    for name, (ids, names) in PLACES.items():
        if take(words, names):
            place = {"name": name, "districts": ids}
            break
    if place is None and take(words, STATES["Sikkim"]):
        place = {"name": "Sikkim", "districts": [d.id for d in districts if d.state == "Sikkim"]}
    if place is None and take(words, STATES["North Bengal"]):
        place = {"name": "North Bengal", "districts": [d.id for d in districts if d.state == "West Bengal" and d.name in NORTH_BENGAL]}
    if place is None:
        found = next((d for d in sorted(districts, key=lambda d: -len(d.name)) if take(words, [d.name])), None)
        place = found and {"name": found.name, "districts": [found.id]}

    purpose = next((key for key, names in PURPOSES.items() if any(same(w, n) for w in words for n in names)), None)
    said = " ".join(words)
    if purpose == "sell" and WHO_SELLS.fullmatch(said):
        purpose = "producers"
    elif purpose == "buy" and WHO_BUYS.fullmatch(said):
        purpose = "buyers"
    return {
        "crop": crop and crop.name, "place": place, "kilos": kilos, "purpose": purpose,
        # With no crop or place, the words may be a name ("Himalaya Growers").
        "text": "" if crop or place else said,
    }
