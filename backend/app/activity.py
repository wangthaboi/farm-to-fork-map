"""Says in plain words what an administrator changed, for the activity log."""

from app.db import Session
from app.models import (
    Cluster, Commodity, CustomerReview, Deal, District, Driver, Estimate, Facility, Haul, HaulMatch, Knowledge, Listing, Message, Offer, Opportunity,
    Price, Profile, Report, Requirement, Route, SoilTest, User,
)

# part of the address: (records, what one is called, how to name one)
THINGS = {
    "profiles": (Profile, "the profile", lambda x: x.name),
    "listings": (Listing, "the listing", lambda x: f"{x.name} from {x.profile.name}"),
    "requirements": (Requirement, "the requirement", lambda x: f"{x.product} for {x.buyer.organisation or x.buyer.name}"),
    "offers": (Offer, "the quote", lambda x: f"{x.requirement.product} from {x.profile.name}"),
    "reviews": (CustomerReview, "the customer review", lambda x: f"of {x.deal.profile.name}"),
    "reports": (Report, "the reported problem", lambda x: f"about {(x.listing or x.profile).name}" if x.listing or x.profile else ""),
    "deals": (Deal, "the deal", lambda x: f"{x.product}, {x.buyer_name} and {x.profile.name}"),
    "messages": (Message, "the message", lambda x: f"about {x.deal.product} from the {x.sender}"),
    "routes": (Route, "the route", lambda x: x.name),
    "facilities": (Facility, "the facility", lambda x: f"{x.name}, {x.profile.name}"),
    "clusters": (Cluster, "the cluster", lambda x: x.name),
    "hauls": (Haul, "the journey", lambda x: f"{x.from_name} to {x.to_name}, {x.leave_on:%d-%m-%Y}"),
    "matches": (HaulMatch, "the shared load", lambda x: f"{x.load.from_name} to {x.load.to_name}, {x.load.leave_on:%d-%m-%Y}"),
    "drivers": (Driver, "the driver", lambda x: x.name),
    "prices": (Price, "the price", lambda x: f"{x.product}, {x.on_date:%d-%m-%Y}"),
    "soil": (SoilTest, "the soil test", lambda x: f"{x.village or x.district.name}, {x.tested_on:%d-%m-%Y}"),
    "estimates": (Estimate, "the production figure", lambda x: f"{x.commodity.name}, {x.district.name}, {x.year}"),
    "opportunities": (Opportunity, "the opportunity", lambda x: x.gap),
    "commodities": (Commodity, "the crop", lambda x: x.name),
    "knowledge": (Knowledge, "the assistant note", lambda x: x.title),
    "users": (User, "the account", lambda x: x.name),
    "districts": (District, "the district", lambda x: x.name),
}
# last part of the address: (the answer that decides, words for yes, words for no)
CHOICES = {
    "review": ("approve", "Approved", "Did not approve"),
    "decision": ("approve", "Approved", "Did not approve"),
    "pass-on": ("share", "Passed on", "Closed without passing on"),
    "verified": ("verified", "Marked as verified:", "Removed the verified mark from"),
    "certification": ("verified", "Marked the proof as seen for", "Removed the proof mark from"),
}
DOING = {"POST": "Added", "PUT": "Changed", "DELETE": "Deleted"}
WHOLE = {
    "POST knowledge/load": "Loaded the chatbot's notes",
    "POST import": "Imported profiles from a file",
    "POST analysis": "Ran the analysis",
    "PUT me": "Changed their own details",
    "POST me/password": "Changed their own password",
}


def describe(db: Session, method: str, path: str, sent: dict) -> str:
    """path is the address after /api/ and admin/. sent is what the form held, or empty when it is not known."""
    code = f"{method} {path}"
    if code in WHOLE:
        return WHOLE[code]
    if path == "connections/mandi":
        return "Switched mandi prices " + ("on" if sent["on"] else "off") if "on" in sent else "Changed the mandi prices switch"
    if path == "connections/look":
        return f"Changed the design to {str(sent['look']).title()}" if "look" in sent else "Changed the design"
    part, _, rest = path.partition("/")
    if part == "photos":
        return "Deleted a photo"
    number, _, step = rest.partition("/")
    if part not in THINGS or (number and not number.isdecimal()):
        return code
    model, kind, name = THINGS[part]
    if not number:
        title = next((str(sent[key]) for key in ("name", "product", "gap", "title", "from_name") if sent.get(key)), "")
        return f"Added {kind} {title}".strip()
    item = db.get(model, int(number))
    what = f"{kind} {name(item)}" if item else f"{kind} number {number}, since deleted"
    if step in CHOICES:
        key, yes, no = CHOICES[step]
        return f"{yes if sent[key] else no} {what}" if key in sent else f"Decided on {what}"
    if part == "users":
        if step == "password":
            return f"Reset the password of {what}"
        if "active" in sent:
            return f"Switched {'on' if sent['active'] else 'off'} {what}"
    if part == "districts" and "mapping" in sent:
        return f"{'Marked' if sent['mapping'] else 'Removed the mark'} as being mapped: {what}"
    if part == "deals" and "status" in sent and item and sent["status"] != item.status:
        return f"Set to {sent['status']}: {what}"
    extra = {"arrange": "Arranged", "undo": "Called off", "used": "Changed how full it is:", "trip": "Made a driver link for", "messages": "Wrote a message in", "close": "Dealt with", "accept": "Accepted", "decline": "Declined"}
    if step in extra:
        return f"{extra[step]} {what}"
    if step.startswith("photos"):
        return f"{DOING.get(method, 'Changed')} a photo of {what}"
    return f"{DOING.get(method, 'Changed')} {what}"
