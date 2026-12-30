"""Request and response shapes.

Public responses use the *Out classes only. Private fields (contacts, licence numbers, notes)
live on the *In and Admin* classes, so they cannot reach a public response by accident.
"""

import re
from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, computed_field, model_validator

from app import supabase_storage
from app.models import today

ProfileType = Literal[
    "farmer", "fpo", "shg", "pacs", "cooperative", "dairy", "processing", "cold_storage", "collection",
    "testing", "soil_testing", "cluster", "mandi", "transport", "credit", "aggregator", "trader", "wholesaler",
    "retailer", "exporter", "input_supplier", "hotel", "institution", "veterinary", "nursery",
]
GROUP_TYPES = ("fpo", "shg", "pacs", "cooperative", "dairy", "cluster")
PRODUCER_TYPES = ("farmer", *GROUP_TYPES)
BUYER_TYPES = ("aggregator", "trader", "wholesaler", "retailer", "exporter", "processing", "hotel", "institution")
Category = Literal["spice", "fruit", "vegetable", "grain", "tea", "dairy", "livestock", "agroforestry", "other"]
Animal = Literal["cow", "buffalo", "yak", "goat", "sheep", "pig", "poultry", "bees", "other"]
FacilityKind = Literal["cold_storage", "godown", "milk_chilling", "processing", "drying", "grading", "machine_hire"]
Unit = Literal["kg", "litre", "piece"]
PriceLevel = Literal["production", "farm_gate", "collection", "mandi", "wholesale", "processor", "retail"]
StopKind = Literal["harvest", "collection", "storage", "processing", "testing", "mandi", "buyer"]
TransportMode = Literal["truck", "refrigerated", "pickup", "tractor", "two_wheeler", "porter", "ropeway", "rail"]
DealStatus = Literal["new", "contacted", "agreed", "delivered", "cancelled"]
Status = Literal["draft", "pending", "published", "rejected"]


def blank_to_none(value):
    return None if isinstance(value, str) and not value.strip() else value


def web_address(value: str | None) -> str | None:
    if value and not value.lower().startswith(("http://", "https://")):
        raise ValueError("Web addresses must start with http:// or https://")
    return value


def email_address(value: str | None) -> str | None:
    if value is None:
        return None
    local, _, domain = value.partition("@")
    if not local or "." not in domain or any(c.isspace() or c in ',;<>"' for c in value) or value.count("@") != 1:
        raise ValueError("Enter a valid email address")
    return value.lower()


def no_contacts(value: str | None) -> str | None:
    """Buyers and producers reach each other through the team, so shown text carries no phone number or email."""
    if value and ("@" in value or sum(c.isdigit() for c in value) >= 8):
        raise ValueError("Leave out phone numbers and email addresses. Our team passes on contact details when needed")
    return value


def text(limit: int):
    return Annotated[str | None, Field(default=None, max_length=limit)]


Name = Annotated[str, Field(min_length=1, max_length=160)]
ProductName = Annotated[str, Field(min_length=1, max_length=100)]
Phone = Annotated[str | None, Field(default=None, pattern=r"^\+?[0-9 ()-]{6,20}$")]
Email = Annotated[str | None, Field(default=None, max_length=190), AfterValidator(email_address)]
Url = Annotated[str | None, Field(default=None, max_length=300), AfterValidator(web_address)]
Amount = Annotated[float | None, Field(default=None, ge=0, le=1e12)]
Money = Annotated[float | None, Field(default=None, ge=0, le=1e9)]
Lat = Annotated[float, Field(ge=6, le=38)]
Lng = Annotated[float, Field(ge=68, le=98)]
Months = Annotated[list[Annotated[int, Field(ge=1, le=12)]], Field(default_factory=list, max_length=12)]


def not_later(value: date | None) -> date | None:
    if value and value > today():
        raise ValueError("The date cannot be in the future")
    return value


PastDate = Annotated[date, AfterValidator(not_later)]


class In(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, allow_inf_nan=False)

    @model_validator(mode="before")
    @classmethod
    def blanks_are_missing(cls, data):
        return {k: blank_to_none(v) for k, v in data.items()} if isinstance(data, dict) else data


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --- Profiles ---------------------------------------------------------------------------------


class ProductIn(In):
    name: ProductName
    variety: text(100)
    unit: Unit = "kg"
    annual_quantity: Amount
    productivity: text(160)
    sowing_months: Months
    harvest_months: Months
    cost_price: Money
    farm_gate_price: Money


class HerdIn(In):
    animal: Animal
    breed: text(100)
    count: Annotated[int, Field(ge=1, le=10_000_000)]
    in_milk: Annotated[int | None, Field(default=None, ge=0, le=10_000_000)]
    litres_a_day: Annotated[float | None, Field(default=None, ge=0, le=1e7)]
    vaccinated_on: PastDate | None = None

    @model_validator(mode="after")
    def milk_comes_from_the_herd(self):
        if self.in_milk and self.in_milk > self.count:
            raise ValueError("The animals giving milk cannot be more than the animals you keep")
        return self


class TreeIn(In):
    species: ProductName
    count: Annotated[int | None, Field(default=None, ge=1, le=100_000_000)]
    acres: Annotated[float | None, Field(default=None, gt=0, le=1e6)]
    planted_year: Annotated[int | None, Field(default=None, ge=1800, le=2100)]
    harvest_from_year: Annotated[int | None, Field(default=None, ge=1800, le=2100)]
    crop_below: text(100)

    @model_validator(mode="after")
    def has_a_size(self):
        if self.count is None and self.acres is None:
            raise ValueError("Enter the number of trees or the area")
        return self


class FacilityIn(In):
    kind: FacilityKind
    name: Name
    capacity: Annotated[float | None, Field(default=None, gt=0, le=1e9)]
    shared: bool = False
    handles: text(200)


class OtherItem(In):
    label: Annotated[str, Field(min_length=1, max_length=80)]
    value: Annotated[str, Field(min_length=1, max_length=500)]


class ProfileIn(In):
    type: ProfileType
    name: Name
    district_id: int
    block: text(100)
    village: text(100)
    lat: Lat
    lng: Lng
    location_approximate: bool = False
    description: text(3000)
    head_name: text(120)
    head_title: text(60)
    member_count: Annotated[int | None, Field(default=None, ge=0, le=10_000_000)]
    established_year: Annotated[int | None, Field(default=None, ge=1800, le=2100)]
    capacity_value: Amount
    capacity_unit: text(40)
    productivity: text(2000)
    logistics: text(2000)
    services: text(2000)
    certifications: text(1000)
    website: Url
    other: Annotated[list[OtherItem], Field(default_factory=list, max_length=20)]
    contact_phone: Phone
    contact_email: Email
    products: Annotated[list[ProductIn], Field(default_factory=list, max_length=50)]
    herds: Annotated[list[HerdIn], Field(default_factory=list, max_length=20)]
    trees: Annotated[list[TreeIn], Field(default_factory=list, max_length=20)]
    facilities: Annotated[list[FacilityIn], Field(default_factory=list, max_length=20)]


class AdminProfileIn(ProfileIn):
    status: Status = "draft"
    owner_id: int | None = None
    source: text(200)
    source_url: Annotated[str | None, Field(default=None, max_length=500), AfterValidator(web_address)]
    checked_on: PastDate | None = None


class ProductOut(Out):
    name: str
    variety: str | None
    unit: str
    annual_quantity: float | None
    productivity: str | None
    sowing_months: list[int]
    harvest_months: list[int]
    cost_price: float | None
    farm_gate_price: float | None


class HerdOut(Out):
    animal: str
    breed: str | None
    count: int
    in_milk: int | None
    litres_a_day: float | None
    vaccinated_on: date | None


class TreeOut(Out):
    species: str
    count: int | None
    acres: float | None
    planted_year: int | None
    harvest_from_year: int | None
    crop_below: str | None


class FacilityOut(Out):
    id: int
    kind: str
    name: str
    capacity: float | None
    unit: str
    used: float | None
    used_on: date | None
    shared: bool
    handles: str | None


class DistrictOut(Out):
    id: int
    name: str
    state: str


class ProfileOut(Out):
    id: int
    status: str
    type: str
    name: str
    district: DistrictOut
    block: str | None
    village: str | None
    lat: float
    lng: float
    location_approximate: bool
    description: str | None
    head_name: str | None
    head_title: str | None
    member_count: int | None
    established_year: int | None
    capacity_value: float | None
    capacity_unit: str | None
    productivity: str | None
    logistics: str | None
    services: str | None
    certifications: str | None
    website: str | None
    other: list[dict]
    source: str | None
    source_url: str | None
    checked_on: date | None
    updated_at: datetime
    verified_on: date | None
    products: list[ProductOut]
    herds: list[HerdOut]
    trees: list[TreeOut]
    facilities: list[FacilityOut]


class PhotoOut(Out):
    id: int
    filename: str
    caption: str | None
    approved: bool

    @computed_field
    @property
    def url(self) -> str:
        return supabase_storage.public_url(self.filename)


class OwnerProfileOut(ProfileOut):
    """What the owner and admins see: the public profile plus contacts and review state."""

    district_id: int
    owner_id: int | None
    contact_phone: str | None
    contact_email: str | None
    submission: dict | None
    review_token: str | None
    review_note: str | None
    photos: list[PhotoOut]


class Review(In):
    token: str
    approve: bool
    note: text(1000)


# --- Routes and drivers -------------------------------------------------------------------------


class StopIn(In):
    kind: StopKind
    name: Name
    profile_id: int | None = None
    lat: Lat
    lng: Lng
    mode: TransportMode | None = None
    distance_km: Annotated[float | None, Field(default=None, ge=0, le=5000)]
    duration_min: Annotated[float | None, Field(default=None, ge=0, le=20000)]
    cost: Money
    driver_id: int | None = None


class RouteIn(In):
    profile_id: int
    name: Name
    product: text(100)
    notes: text(1000)
    stops: Annotated[list[StopIn], Field(min_length=2, max_length=12)]


class DriverIn(In):
    name: Annotated[str, Field(min_length=1, max_length=120)]
    vehicle_type: Annotated[str, Field(min_length=1, max_length=60)]
    capacity_kg: Annotated[float | None, Field(default=None, ge=0, le=100_000)]
    refrigerated: bool = False
    areas: text(500)
    about: text(1000)
    consent: bool = False
    phone: Phone
    licence_no: text(40)
    registration_no: text(20)


class DriverOut(Out):
    id: int
    name: str
    vehicle_type: str
    capacity_kg: float | None
    refrigerated: bool
    areas: str | None
    about: str | None


class AdminDriverOut(DriverOut):
    consent: bool
    phone: str | None
    licence_no: str | None
    registration_no: str | None


# --- Prices and soil ------------------------------------------------------------------------------


class PriceIn(In):
    product: ProductName
    level: PriceLevel
    price: Annotated[float, Field(gt=0, le=1e7)]
    unit: Unit = "kg"
    on_date: PastDate
    district_id: int | None = None
    place: text(160)
    source: text(200)


class PriceOut(Out):
    id: int
    product: str
    level: str
    price: float
    unit: str
    on_date: date
    district: DistrictOut | None
    place: str | None
    source: str | None


class SoilIn(In):
    profile_id: int | None = None
    district_id: int
    village: text(100)
    tested_on: PastDate
    ph: Annotated[float | None, Field(default=None, ge=0, le=14)]
    organic_carbon: Annotated[float | None, Field(default=None, ge=0, le=100)]
    nitrogen: Annotated[float | None, Field(default=None, ge=0, le=10_000)]
    phosphorus: Annotated[float | None, Field(default=None, ge=0, le=10_000)]
    potassium: Annotated[float | None, Field(default=None, ge=0, le=10_000)]
    source: text(200)

    @model_validator(mode="after")
    def something_was_measured(self):
        if all(x is None for x in (self.ph, self.organic_carbon, self.nitrogen, self.phosphorus, self.potassium)):
            raise ValueError("Enter at least one result, such as the pH")
        return self


class SoilOut(Out):
    id: int
    profile_id: int | None
    district: DistrictOut
    village: str | None
    tested_on: date
    ph: float | None
    organic_carbon: float | None
    nitrogen: float | None
    phosphorus: float | None
    potassium: float | None
    source: str | None


# --- Deals ------------------------------------------------------------------------------------------


Quantity = Annotated[float, Field(gt=0, le=1e9)]


class DealIn(In):
    profile_id: int
    product: ProductName
    quantity: Quantity
    unit: Unit = "kg"
    offer_price: Money
    delivery_place: Annotated[text(200), AfterValidator(no_contacts)]
    message: text(1000)
    listing_id: int | None = None
    fulfilment: Literal["pickup", "delivery"] | None = None


class AdminDealIn(DealIn):
    buyer_name: Name
    buyer_type: Literal["business", "consumer", "producer"] = "business"
    buyer_phone: Phone
    buyer_email: Email


class DealUpdate(In):
    status: DealStatus
    final_quantity: Annotated[float | None, Field(default=None, gt=0, le=1e9)]
    final_price: Annotated[float | None, Field(default=None, gt=0, le=1e9)]
    admin_notes: text(2000)

    @model_validator(mode="after")
    def agreed_deals_need_terms(self):
        if self.status in ("agreed", "delivered") and (self.final_quantity is None or self.final_price is None):
            raise ValueError("Enter the final quantity and price before marking a deal agreed or delivered")
        return self


# --- Marketplace ------------------------------------------------------------------------------------


class CommodityIn(In):
    name: ProductName
    category: Category = "other"
    names: Annotated[dict[Literal["hi", "ne", "bn"], ProductName], Field(default_factory=dict)]
    aliases: Annotated[list[ProductName], Field(default_factory=list, max_length=40)]
    featured: bool = False


class CommodityOut(Out):
    id: int
    name: str
    category: str
    names: dict
    aliases: list[str]
    featured: bool


class ListingIn(In):
    profile_id: int
    name: ProductName
    variety: text(100)
    sale: Literal["retail", "bulk", "both"] = "both"
    quantity: Quantity
    unit: Unit = "kg"
    price: Annotated[float | None, Field(default=None, gt=0, le=1e7)]
    min_order: Annotated[float | None, Field(default=None, gt=0, le=1e9)]
    grade: text(60)
    quality: text(1000)
    packaging: text(200)
    harvest_date: date | None = None
    availability: Literal["available", "upcoming", "sold_out"] = "available"
    certification: text(200)
    pickup: bool = True
    delivery: bool = False
    description: text(2000)

    @model_validator(mode="after")
    def can_be_bought(self):
        if self.min_order and self.min_order > self.quantity:
            raise ValueError("The smallest order cannot be more than the quantity you have")
        if not (self.pickup or self.delivery):
            raise ValueError("Choose pickup, delivery or both")
        return self


class StockIn(In):
    quantity: Quantity
    availability: Literal["available", "upcoming", "sold_out"]


class OwnerListingOut(Out):
    id: int
    profile_id: int
    status: str
    name: str
    variety: str | None
    sale: str
    quantity: float
    unit: str
    price: float | None
    min_order: float | None
    grade: str | None
    quality: str | None
    packaging: str | None
    harvest_date: date | None
    availability: str
    certification: str | None
    certification_verified: bool
    pickup: bool
    delivery: bool
    description: str | None
    submission: dict | None
    review_token: str | None
    review_note: str | None
    updated_at: datetime
    photos: list[PhotoOut]


class RequirementIn(In):
    product: ProductName
    quantity: Quantity
    unit: Unit = "kg"
    quality: text(1000)
    district_id: int | None = None
    target_price: Money
    delivery_place: Annotated[text(200), AfterValidator(no_contacts)]
    frequency: Literal["once", "weekly", "monthly", "season"] = "once"
    needed_by: date | None = None
    details: text(1000)
    # Producers to ask. Empty means every producer can see it.
    invite: Annotated[list[int], Field(default_factory=list, max_length=20)]


class OfferIn(In):
    profile_id: int
    price: Annotated[float, Field(gt=0, le=1e7)]
    quantity: Quantity
    grade: text(60)
    available_from: date | None = None
    delivery: bool = False
    note: text(1000)


class OfferOut(Out):
    id: int
    status: str
    price: float
    quantity: float
    grade: str | None
    available_from: date | None
    delivery: bool
    note: str | None
    created_at: datetime


class MessageIn(In):
    body: Annotated[str, Field(min_length=1, max_length=2000)]
    price: Annotated[float | None, Field(default=None, gt=0, le=1e7)]
    quantity: Annotated[float | None, Field(default=None, gt=0, le=1e9)]


class TeamMessageIn(MessageIn):
    to: Literal["buyer", "producer", "both"]


class PassOn(In):
    share: bool
    body: text(2000)


class CustomerReviewIn(In):
    rating: Annotated[int, Field(ge=1, le=5)]
    comment: text(1000)


class AboutOne(In):
    profile_id: int | None = None
    listing_id: int | None = None

    @model_validator(mode="after")
    def about_one_thing(self):
        if (self.profile_id is None) == (self.listing_id is None):
            raise ValueError("Choose one listing or one profile")
        return self


class ReportIn(AboutOne):
    reason: Literal["wrong_details", "not_available", "fraud", "offensive", "other"]
    details: text(1000)


class FavouriteIn(AboutOne):
    saved: bool


class Verified(In):
    verified: bool


class Decision(In):
    approve: bool
    note: text(1000)


# --- Members, production estimates and opportunities ------------------------------------------------


class MemberProduceIn(In):
    name: ProductName
    quantity: Quantity
    unit: Unit = "kg"


class MemberIn(In):
    profile_id: int
    name: Annotated[str, Field(min_length=1, max_length=120)]
    village: text(100)
    phone: Phone
    produce: Annotated[list[MemberProduceIn], Field(default_factory=list, max_length=30)]


class MemberProduceOut(Out):
    name: str
    quantity: float
    unit: str


class MemberOut(Out):
    id: int
    profile_id: int
    name: str
    village: str | None
    phone: str | None
    produce: list[MemberProduceOut]


class EstimateIn(In):
    commodity_id: int
    district_id: int
    year: Annotated[str, Field(pattern=r"^\d{4}(-\d{2,4})?$")]
    quantity: Annotated[float, Field(gt=0, le=1e12)]
    unit: Unit = "kg"
    verified: bool = False
    source: Annotated[str, Field(min_length=3, max_length=200)]
    source_url: Url


class CropName(Out):
    id: int
    name: str


class EstimateOut(Out):
    id: int
    commodity: CropName
    district: DistrictOut
    year: str
    quantity: float
    unit: str
    verified: bool
    source: str
    source_url: str | None


class OpportunityIn(In):
    published: bool = False
    commodity_id: int | None = None
    district_id: int | None = None
    gap: Annotated[str, Field(min_length=5, max_length=300)]
    evidence: Annotated[str, Field(min_length=5, max_length=2000)]
    stakeholders: text(1000)
    intervention: text(1000)
    potential: text(1000)
    # Which suggestion it was written from, so that the same one does not come back.
    origin: text(60)


class OpportunityOut(Out):
    id: int
    published: bool
    commodity: CropName | None
    district: DistrictOut | None
    gap: str
    evidence: str
    stakeholders: str | None
    intervention: str | None
    potential: str | None
    updated_at: datetime


class AdminOpportunityOut(OpportunityOut):
    origin: str | None


class UsedIn(In):
    used: Annotated[float, Field(ge=0, le=1e9)]


class ClusterIn(In):
    published: bool = False
    name: Name
    kind: Literal["production", "processing"]
    commodity_id: int | None = None
    district_id: int
    boundary: Annotated[list[tuple[Lat, Lng]], Field(min_length=3, max_length=200)]
    note: text(1000)
    members: Annotated[list[int], Field(min_length=1, max_length=500)]

    @model_validator(mode="after")
    def production_needs_a_crop(self):
        if self.kind == "production" and self.commodity_id is None:
            raise ValueError("Choose the product this cluster grows")
        return self


# --- Shared transport -------------------------------------------------------------------------------


Place = Annotated[Name, AfterValidator(no_contacts)]


def not_past(value: date | None) -> date | None:
    if value and value < today():
        raise ValueError("The date cannot be in the past")
    return value


ComingDate = Annotated[date, AfterValidator(not_past)]


class HaulIn(In):
    profile_id: int | None = None
    kind: Literal["space", "load"]
    from_name: Place
    from_lat: Lat
    from_lng: Lng
    to_name: Place
    to_lat: Lat
    to_lng: Lng
    leave_on: ComingDate
    flexible_days: Annotated[int, Field(ge=0, le=14)] = 0
    kg: Annotated[float, Field(gt=0, le=100_000)]
    refrigerated: bool = False
    vehicle: Annotated[text(60), AfterValidator(no_contacts)]
    goods: Annotated[text(100), AfterValidator(no_contacts)]
    note: Annotated[text(500), AfterValidator(no_contacts)]
    # The day the vehicle drives back empty. Makes a second journey in the other direction.
    returns_on: ComingDate | None = None

    @model_validator(mode="after")
    def comes_back_later(self):
        if self.returns_on and self.returns_on < self.leave_on:
            raise ValueError("The vehicle cannot come back before it leaves")
        return self


class AdminHaulIn(HaulIn):
    driver_id: int | None = None

    @model_validator(mode="after")
    def belongs_to_someone(self):
        if (self.profile_id is None) == (self.driver_id is None):
            raise ValueError("Choose one profile or one driver")
        return self


class Answer(In):
    yes: bool


class AnalysisIn(In):
    question: text(500)
    commodity_id: int | None = None
    district_id: int | None = None


# --- Accounts ---------------------------------------------------------------------------------------


def check_password_strength(value: str) -> str:
    """Require 8+ chars with uppercase, lowercase, number, and special character."""
    if len(value) < 8 or len(value) > 128:
        raise ValueError("Password must be 8 to 128 characters long")
    if not re.search(r"[A-Z]", value):
        raise ValueError("Password must include at least one uppercase letter")
    if not re.search(r"[a-z]", value):
        raise ValueError("Password must include at least one lowercase letter")
    if not re.search(r"\d", value):
        raise ValueError("Password must include at least one number")
    if not re.search(r"[^A-Za-z0-9\s]", value):
        raise ValueError("Password must include at least one special character")
    return value


def required_phone(value: str | None) -> str:
    if not value or not value.strip():
        raise ValueError("Phone number is required")
    return value.strip()


# Kept exactly as typed: signing in compares every space.
Password = Annotated[str, StringConstraints(strip_whitespace=False, min_length=8, max_length=128), AfterValidator(check_password_strength)]
RequiredPhone = Annotated[str, StringConstraints(strip_whitespace=True, min_length=6, max_length=20, pattern=r"^[\d\s+\-()]{6,20}$"), AfterValidator(required_phone)]
# Producers see these on an enquiry.
PersonName = Annotated[str, Field(min_length=1, max_length=120), AfterValidator(no_contacts)]
NamePart = Annotated[str, Field(min_length=1, max_length=40), AfterValidator(no_contacts)]
OptionalNamePart = Annotated[text(40), AfterValidator(no_contacts)]
Organisation = Annotated[text(160), AfterValidator(no_contacts)]


class RegisterIn(In):
    email: Annotated[str, Field(max_length=190), AfterValidator(email_address)]
    password: Password
    confirm_password: str | None = Field(default=None, max_length=128)
    first_name: NamePart | None = None
    middle_name: OptionalNamePart = None
    last_name: NamePart | None = None
    name: PersonName | None = None
    role: str = Field(min_length=1, max_length=20)
    organisation: Organisation
    phone: RequiredPhone
    recaptcha_token: str | None = Field(default=None, max_length=4096)

    @model_validator(mode="after")
    def validate_registration(self):
        if self.first_name is not None or self.last_name is not None:
            if not self.first_name or not self.last_name:
                raise ValueError("First name and last name are required")
            parts = [self.first_name, self.middle_name, self.last_name]
            self.name = " ".join(p.strip() for p in parts if p and p.strip())
        elif not self.name:
            raise ValueError("First name and last name are required")
        if self.confirm_password is not None and self.confirm_password != self.password:
            raise ValueError("Passwords do not match")
        return self


class LoginIn(BaseModel):
    email: str = Field(max_length=190)
    password: str = Field(max_length=128)


class ForgotPasswordIn(BaseModel):
    email: Annotated[str, Field(max_length=190), AfterValidator(email_address)]


class MeUpdate(In):
    name: PersonName
    organisation: Organisation
    phone: Phone
    email_alerts: bool
    sms_alerts: bool


class UserOut(Out):
    id: int
    email: str
    name: str
    role: str
    organisation: str | None
    phone: str | None
    email_alerts: bool
    sms_alerts: bool
    active: bool
    location: str | None = None


class MeOut(UserOut):
    permissions: dict[str, dict] = {}
    verification_required: bool = False


class RolePermissionIn(BaseModel):
    resource: str = Field(min_length=1, max_length=40)
    can_view: bool = False
    can_create: bool = False
    can_edit: bool = False
    can_delete: bool = False
    scope: Literal["none", "own", "all"] = "none"


class RolePermissionOut(RolePermissionIn):
    id: int


class RoleOut(Out):
    slug: str
    label: str
    allow_self_register: bool
    is_system: bool
    permissions: list[RolePermissionOut] = []


class Position(In):
    lat: Annotated[float, Field(ge=-90, le=90)]
    lng: Annotated[float, Field(ge=-180, le=180)]


class SearchIn(In):
    term: Annotated[str, Field(min_length=2, max_length=100)]


# --- The assistant ---


class SaidIn(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(max_length=4000)


class QuestionIn(BaseModel):
    question: str = Field(min_length=1, max_length=500)
    language: Literal["en", "ne", "hi", "bn"] = "en"
    page: str = Field(default="", max_length=300)
    history: list[SaidIn] = Field(default=[], max_length=8)
    session_id: str | None = Field(default=None, max_length=128)
    location: str | None = Field(default=None, max_length=120)
    location_declined: bool = False


class KnowledgeIn(BaseModel):
    title: str = Field(min_length=2, max_length=255)
    content: str = Field(min_length=10, max_length=8000)
    source: text(255)
    status: Literal["unchecked", "checked", "hidden"] = "checked"


class KnowledgeOut(KnowledgeIn):
    model_config = ConfigDict(from_attributes=True)
    id: int
    source_table: str
