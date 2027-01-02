from datetime import UTC, date, datetime, timedelta

from sqlalchemy import JSON, Date, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def now() -> datetime:
    """Naive UTC, second precision: SQLite drops the zone, so Postgres keeps none either."""
    return datetime.now(UTC).replace(tzinfo=None, microsecond=0)


def today() -> date:
    """The date in India, where UTC still says yesterday until 5:30 in the morning."""
    return (datetime.now(UTC) + timedelta(hours=5, minutes=30)).date()


class Role(Base):
    __tablename__ = "roles"
    slug: Mapped[str] = mapped_column(String(20), primary_key=True)
    label: Mapped[str] = mapped_column(String(60))
    allow_self_register: Mapped[bool] = mapped_column(default=False)
    is_system: Mapped[bool] = mapped_column(default=True)


class RolePermission(Base):
    __tablename__ = "role_permissions"
    __table_args__ = (UniqueConstraint("role_slug", "resource"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    role_slug: Mapped[str] = mapped_column(ForeignKey("roles.slug", ondelete="CASCADE"), index=True)
    resource: Mapped[str] = mapped_column(String(40))
    can_view: Mapped[bool] = mapped_column(default=False)
    can_create: Mapped[bool] = mapped_column(default=False)
    can_edit: Mapped[bool] = mapped_column(default=False)
    can_delete: Mapped[bool] = mapped_column(default=False)
    scope: Mapped[str] = mapped_column(String(10), default="none")


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    auth_user_id: Mapped[str | None] = mapped_column(String(64), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(190), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(ForeignKey("roles.slug"))
    organisation: Mapped[str | None] = mapped_column(String(160))
    phone: Mapped[str | None] = mapped_column(String(20))
    email_alerts: Mapped[bool] = mapped_column(default=True)
    sms_alerts: Mapped[bool] = mapped_column(default=False)
    active: Mapped[bool] = mapped_column(default=True)
    location: Mapped[str | None] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(default=now)


class District(Base):
    __tablename__ = "districts"
    # The government LGD district code, so the map file and the database share one key.
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=False)
    name: Mapped[str] = mapped_column(String(100))
    state: Mapped[str] = mapped_column(String(100), index=True)
    lat: Mapped[float]
    lng: Mapped[float]
    mapping: Mapped[bool] = mapped_column(default=False)


class Commodity(Base):
    """One crop or product, so that "adrak", "Ginger" and "আদা" all count as the same thing."""

    __tablename__ = "commodities"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    category: Mapped[str] = mapped_column(String(20), index=True)
    # {"hi": ..., "ne": ..., "bn": ...}
    names: Mapped[dict] = mapped_column(JSON, default=dict)
    aliases: Mapped[list] = mapped_column(JSON, default=list)
    featured: Mapped[bool] = mapped_column(default=False)


class Profile(Base):
    __tablename__ = "profiles"
    id: Mapped[int] = mapped_column(primary_key=True)
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)
    type: Mapped[str] = mapped_column(String(30), index=True)
    name: Mapped[str] = mapped_column(String(160))
    district_id: Mapped[int] = mapped_column(ForeignKey("districts.id"))
    block: Mapped[str | None] = mapped_column(String(100))
    village: Mapped[str | None] = mapped_column(String(100))
    lat: Mapped[float]
    lng: Mapped[float]
    location_approximate: Mapped[bool] = mapped_column(default=False)
    description: Mapped[str | None] = mapped_column(Text)
    head_name: Mapped[str | None] = mapped_column(String(120))
    head_title: Mapped[str | None] = mapped_column(String(60))
    member_count: Mapped[int | None]
    established_year: Mapped[int | None]
    capacity_value: Mapped[float | None]
    capacity_unit: Mapped[str | None] = mapped_column(String(40))
    productivity: Mapped[str | None] = mapped_column(Text)
    logistics: Mapped[str | None] = mapped_column(Text)
    services: Mapped[str | None] = mapped_column(Text)
    certifications: Mapped[str | None] = mapped_column(Text)
    website: Mapped[str | None] = mapped_column(String(300))
    other: Mapped[list] = mapped_column(JSON, default=list)
    # Private: only the owner and admins see these two.
    contact_phone: Mapped[str | None] = mapped_column(String(20))
    contact_email: Mapped[str | None] = mapped_column(String(190))
    source: Mapped[str | None] = mapped_column(String(200))
    source_url: Mapped[str | None] = mapped_column(String(500))
    checked_on: Mapped[date | None] = mapped_column(Date)
    # Set by the team after checking who this is. Shown as "verified"; everything else is "not verified".
    verified_on: Mapped[date | None] = mapped_column(Date)
    # An owner's edit to a published profile waits here until an admin approves it.
    submission: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    # Set while something (a new profile, an edit or a photo) waits for review.
    review_token: Mapped[str | None] = mapped_column(String(32), index=True)
    review_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(default=now)
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)

    district: Mapped[District] = relationship()
    owner: Mapped[User | None] = relationship()
    products: Mapped[list["Product"]] = relationship(cascade="all, delete-orphan", order_by="Product.id")
    herds: Mapped[list["Herd"]] = relationship(cascade="all, delete-orphan", order_by="Herd.id")
    trees: Mapped[list["TreeStand"]] = relationship(cascade="all, delete-orphan", order_by="TreeStand.id")
    facilities: Mapped[list["Facility"]] = relationship(cascade="all, delete-orphan", order_by="Facility.id", back_populates="profile")
    photos: Mapped[list["Photo"]] = relationship(
        cascade="all, delete-orphan", order_by="Photo.id",
        primaryjoin="and_(Photo.profile_id == Profile.id, Photo.listing_id.is_(None))",
    )
    routes: Mapped[list["Route"]] = relationship(cascade="all, delete-orphan", order_by="Route.id")


class Product(Base):
    __tablename__ = "products"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(100), index=True)
    commodity_id: Mapped[int | None] = mapped_column(ForeignKey("commodities.id", ondelete="SET NULL"))
    variety: Mapped[str | None] = mapped_column(String(100))
    # Quantities and prices share one unit (kg, litre or piece) so every level can be compared.
    unit: Mapped[str] = mapped_column(String(10), default="kg")
    annual_quantity: Mapped[float | None]
    productivity: Mapped[str | None] = mapped_column(String(160))
    sowing_months: Mapped[list] = mapped_column(JSON, default=list)
    harvest_months: Mapped[list] = mapped_column(JSON, default=list)
    cost_price: Mapped[float | None]
    farm_gate_price: Mapped[float | None]
    commodity: Mapped[Commodity | None] = relationship()


class Herd(Base):
    """One kind of animal that a producer keeps. For bees, count is the number of hives."""

    __tablename__ = "herds"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    animal: Mapped[str] = mapped_column(String(20))
    breed: Mapped[str | None] = mapped_column(String(100))
    count: Mapped[int]
    in_milk: Mapped[int | None]
    litres_a_day: Mapped[float | None]
    vaccinated_on: Mapped[date | None] = mapped_column(Date)


class TreeStand(Base):
    """Trees grown for produce, fodder or timber, often with a crop underneath."""

    __tablename__ = "tree_stands"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    species: Mapped[str] = mapped_column(String(100))
    count: Mapped[int | None]
    acres: Mapped[float | None]
    planted_year: Mapped[int | None]
    harvest_from_year: Mapped[int | None]
    crop_below: Mapped[str | None] = mapped_column(String(100))


# Each kind is measured in one unit, so that capacities can be added up across an area.
FACILITY_UNITS = {
    "cold_storage": "tonnes", "godown": "tonnes", "milk_chilling": "litres", "processing": "kg a day", "drying": "kg a day",
    "grading": "kg a day", "machine_hire": "machines",
}


class Facility(Base):
    """Something a PACS, co-operative or other profile runs that others could use, such as a godown or a dryer."""

    __tablename__ = "facilities"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(20), index=True)
    name: Mapped[str] = mapped_column(String(160))
    capacity: Mapped[float | None]
    # How much is taken now, and since when. Kept up to date by the owner without a review.
    used: Mapped[float | None]
    used_on: Mapped[date | None] = mapped_column(Date)
    shared: Mapped[bool] = mapped_column(default=False)
    handles: Mapped[str | None] = mapped_column(String(200))
    profile: Mapped[Profile] = relationship(back_populates="facilities")
    history: Mapped[list["FacilityUse"]] = relationship(cascade="all, delete-orphan", order_by="FacilityUse.on_date")

    @property
    def unit(self) -> str:
        return FACILITY_UNITS[self.kind]


class FacilityUse(Base):
    """How full a facility was on one day."""

    __tablename__ = "facility_use"
    __table_args__ = (UniqueConstraint("facility_id", "on_date", name="one_reading_a_day"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    facility_id: Mapped[int] = mapped_column(ForeignKey("facilities.id", ondelete="CASCADE"))
    on_date: Mapped[date] = mapped_column(Date)
    used: Mapped[float]


class Photo(Base):
    __tablename__ = "photos"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    # Empty for a photo of the producer; set for a photo of one listing.
    listing_id: Mapped[int | None] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"))
    filename: Mapped[str] = mapped_column(String(60))
    caption: Mapped[str | None] = mapped_column(String(160))
    approved: Mapped[bool] = mapped_column(default=False)


class Driver(Base):
    __tablename__ = "drivers"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    vehicle_type: Mapped[str] = mapped_column(String(60))
    capacity_kg: Mapped[float | None]
    refrigerated: Mapped[bool] = mapped_column(default=False)
    areas: Mapped[str | None] = mapped_column(Text)
    about: Mapped[str | None] = mapped_column(Text)
    consent: Mapped[bool] = mapped_column(default=False)
    # Private: admins only.
    phone: Mapped[str | None] = mapped_column(String(20))
    licence_no: Mapped[str | None] = mapped_column(String(40))
    registration_no: Mapped[str | None] = mapped_column(String(20))


class Route(Base):
    __tablename__ = "routes"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(160))
    product: Mapped[str | None] = mapped_column(String(100))
    notes: Mapped[str | None] = mapped_column(Text)
    stops: Mapped[list["RouteStop"]] = relationship(cascade="all, delete-orphan", order_by="RouteStop.seq")


class RouteStop(Base):
    """A stop, plus the leg that leads to it from the previous stop."""

    __tablename__ = "route_stops"
    id: Mapped[int] = mapped_column(primary_key=True)
    route_id: Mapped[int] = mapped_column(ForeignKey("routes.id", ondelete="CASCADE"))
    seq: Mapped[int]
    kind: Mapped[str] = mapped_column(String(20))
    name: Mapped[str] = mapped_column(String(160))
    profile_id: Mapped[int | None] = mapped_column(ForeignKey("profiles.id", ondelete="SET NULL"))
    lat: Mapped[float]
    lng: Mapped[float]
    mode: Mapped[str | None] = mapped_column(String(20))
    distance_km: Mapped[float | None]
    duration_min: Mapped[float | None]
    cost: Mapped[float | None]
    driver_id: Mapped[int | None] = mapped_column(ForeignKey("drivers.id", ondelete="SET NULL"))
    # Filled from the road routing service; distance_km and duration_min above win when entered.
    road_km: Mapped[float | None]
    road_min: Mapped[float | None]
    path: Mapped[list | None] = mapped_column(JSON(none_as_null=True))
    profile: Mapped[Profile | None] = relationship()
    driver: Mapped[Driver | None] = relationship()


class Price(Base):
    __tablename__ = "prices"
    id: Mapped[int] = mapped_column(primary_key=True)
    product: Mapped[str] = mapped_column(String(100), index=True)
    commodity_id: Mapped[int | None] = mapped_column(ForeignKey("commodities.id", ondelete="SET NULL"))
    level: Mapped[str] = mapped_column(String(20))
    price: Mapped[float]
    unit: Mapped[str] = mapped_column(String(10), default="kg")
    on_date: Mapped[date] = mapped_column(Date, index=True)
    district_id: Mapped[int | None] = mapped_column(ForeignKey("districts.id"))
    place: Mapped[str | None] = mapped_column(String(160))
    source: Mapped[str | None] = mapped_column(String(200))
    # Identifies a mandi feed record, so a repeated import never duplicates it.
    feed_key: Mapped[str | None] = mapped_column(String(64), unique=True)
    district: Mapped[District | None] = relationship()


class SoilTest(Base):
    __tablename__ = "soil_tests"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int | None] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    district_id: Mapped[int] = mapped_column(ForeignKey("districts.id"))
    village: Mapped[str | None] = mapped_column(String(100))
    tested_on: Mapped[date] = mapped_column(Date)
    ph: Mapped[float | None]
    organic_carbon: Mapped[float | None]
    nitrogen: Mapped[float | None]
    phosphorus: Mapped[float | None]
    potassium: Mapped[float | None]
    source: Mapped[str | None] = mapped_column(String(200))
    district: Mapped[District] = relationship()


class Listing(Base):
    """Produce for sale. Public once the team approves it."""

    __tablename__ = "listings"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    commodity_id: Mapped[int | None] = mapped_column(ForeignKey("commodities.id", ondelete="SET NULL"), index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    name: Mapped[str] = mapped_column(String(100))
    variety: Mapped[str | None] = mapped_column(String(100))
    sale: Mapped[str] = mapped_column(String(10))
    quantity: Mapped[float]
    unit: Mapped[str] = mapped_column(String(10), default="kg")
    price: Mapped[float | None]
    min_order: Mapped[float | None]
    grade: Mapped[str | None] = mapped_column(String(60))
    quality: Mapped[str | None] = mapped_column(Text)
    packaging: Mapped[str | None] = mapped_column(String(200))
    harvest_date: Mapped[date | None] = mapped_column(Date)
    availability: Mapped[str] = mapped_column(String(20), default="available")
    # A claim such as "organic" stays hidden from buyers until the team has seen proof.
    certification: Mapped[str | None] = mapped_column(String(200))
    certification_verified: Mapped[bool] = mapped_column(default=False)
    pickup: Mapped[bool] = mapped_column(default=True)
    delivery: Mapped[bool] = mapped_column(default=False)
    description: Mapped[str | None] = mapped_column(Text)
    submission: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    review_token: Mapped[str | None] = mapped_column(String(32), index=True)
    review_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(default=now)
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)
    profile: Mapped[Profile] = relationship()
    commodity: Mapped[Commodity | None] = relationship()
    photos: Mapped[list[Photo]] = relationship(cascade="all, delete-orphan", order_by="Photo.id")


class Requirement(Base):
    """What a buyer needs. With invites it goes to those producers only; without, to everyone."""

    __tablename__ = "requirements"
    id: Mapped[int] = mapped_column(primary_key=True)
    buyer_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    commodity_id: Mapped[int | None] = mapped_column(ForeignKey("commodities.id", ondelete="SET NULL"), index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    product: Mapped[str] = mapped_column(String(100))
    quantity: Mapped[float]
    unit: Mapped[str] = mapped_column(String(10), default="kg")
    quality: Mapped[str | None] = mapped_column(Text)
    district_id: Mapped[int | None] = mapped_column(ForeignKey("districts.id"))
    target_price: Mapped[float | None]
    delivery_place: Mapped[str | None] = mapped_column(String(200))
    frequency: Mapped[str] = mapped_column(String(10), default="once")
    needed_by: Mapped[date | None] = mapped_column(Date)
    details: Mapped[str | None] = mapped_column(Text)
    invited_only: Mapped[bool] = mapped_column(default=False)
    review_note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(default=now)
    buyer: Mapped[User] = relationship()
    commodity: Mapped[Commodity | None] = relationship()
    district: Mapped[District | None] = relationship()
    invites: Mapped[list["Invite"]] = relationship(cascade="all, delete-orphan")
    offers: Mapped[list["Offer"]] = relationship(cascade="all, delete-orphan", order_by="Offer.price", back_populates="requirement")


class Invite(Base):
    __tablename__ = "invites"
    requirement_id: Mapped[int] = mapped_column(ForeignKey("requirements.id", ondelete="CASCADE"), primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), primary_key=True)
    profile: Mapped[Profile] = relationship()


class Offer(Base):
    """A producer's quote. The buyer sees it only after the team shares it."""

    __tablename__ = "offers"
    __table_args__ = (UniqueConstraint("requirement_id", "profile_id", name="one_offer_each"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    requirement_id: Mapped[int] = mapped_column(ForeignKey("requirements.id", ondelete="CASCADE"))
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    price: Mapped[float]
    quantity: Mapped[float]
    grade: Mapped[str | None] = mapped_column(String(60))
    available_from: Mapped[date | None] = mapped_column(Date)
    delivery: Mapped[bool] = mapped_column(default=False)
    note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(default=now)
    profile: Mapped[Profile] = relationship()
    requirement: Mapped[Requirement] = relationship(back_populates="offers")


class Deal(Base):
    __tablename__ = "deals"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id"))
    buyer_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    buyer_name: Mapped[str] = mapped_column(String(160))
    buyer_type: Mapped[str] = mapped_column(String(20))
    buyer_phone: Mapped[str | None] = mapped_column(String(20))
    buyer_email: Mapped[str | None] = mapped_column(String(190))
    product: Mapped[str] = mapped_column(String(100), index=True)
    commodity_id: Mapped[int | None] = mapped_column(ForeignKey("commodities.id", ondelete="SET NULL"))
    listing_id: Mapped[int | None] = mapped_column(ForeignKey("listings.id", ondelete="SET NULL"))
    requirement_id: Mapped[int | None] = mapped_column(ForeignKey("requirements.id", ondelete="SET NULL"))
    fulfilment: Mapped[str | None] = mapped_column(String(10))
    quantity: Mapped[float]
    unit: Mapped[str] = mapped_column(String(10))
    offer_price: Mapped[float | None]
    delivery_place: Mapped[str | None] = mapped_column(String(200))
    message: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="new", index=True)
    final_quantity: Mapped[float | None]
    final_price: Mapped[float | None]
    admin_notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(default=now)
    agreed_at: Mapped[datetime | None]
    delivered_at: Mapped[datetime | None]
    profile: Mapped[Profile] = relationship()
    buyer: Mapped[User | None] = relationship()
    commodity: Mapped[Commodity | None] = relationship()
    trips: Mapped[list["Trip"]] = relationship(cascade="all, delete-orphan", order_by="Trip.id")
    messages: Mapped[list["Message"]] = relationship(cascade="all, delete-orphan", order_by="Message.id")
    review: Mapped["CustomerReview | None"] = relationship(cascade="all, delete-orphan")


class Message(Base):
    """Part of a deal's conversation. The other side sees it only once the team passes it on."""

    __tablename__ = "messages"
    id: Mapped[int] = mapped_column(primary_key=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id", ondelete="CASCADE"), index=True)
    sender: Mapped[str] = mapped_column(String(10))
    body: Mapped[str] = mapped_column(Text)
    # The team's wording for the other side, for example with a phone number taken out.
    shared_body: Mapped[str | None] = mapped_column(Text)
    price: Mapped[float | None]
    quantity: Mapped[float | None]
    to_buyer: Mapped[bool] = mapped_column(default=False)
    to_producer: Mapped[bool] = mapped_column(default=False)
    handled: Mapped[bool] = mapped_column(default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(default=now)
    deal: Mapped[Deal] = relationship(back_populates="messages")


class CustomerReview(Base):
    __tablename__ = "customer_reviews"
    id: Mapped[int] = mapped_column(primary_key=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id", ondelete="CASCADE"), unique=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    rating: Mapped[int]
    comment: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    created_at: Mapped[datetime] = mapped_column(default=now)
    deal: Mapped[Deal] = relationship(back_populates="review")


class Favourite(Base):
    __tablename__ = "favourites"
    __table_args__ = (UniqueConstraint("user_id", "profile_id", "listing_id", name="saved_once"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    profile_id: Mapped[int | None] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    listing_id: Mapped[int | None] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"))


class Report(Base):
    __tablename__ = "reports"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int | None] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    listing_id: Mapped[int | None] = mapped_column(ForeignKey("listings.id", ondelete="CASCADE"))
    reason: Mapped[str] = mapped_column(String(20))
    details: Mapped[str | None] = mapped_column(Text)
    closed: Mapped[bool] = mapped_column(default=False, index=True)
    created_at: Mapped[datetime] = mapped_column(default=now)
    profile: Mapped[Profile | None] = relationship()
    listing: Mapped[Listing | None] = relationship()


class Member(Base):
    """A farmer inside a group. Private: only the group's owner and the team see members."""

    __tablename__ = "members"
    id: Mapped[int] = mapped_column(primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    village: Mapped[str | None] = mapped_column(String(100))
    phone: Mapped[str | None] = mapped_column(String(20))
    produce: Mapped[list["MemberProduce"]] = relationship(cascade="all, delete-orphan", order_by="MemberProduce.id")


class MemberProduce(Base):
    """What one member has ready to sell through the group."""

    __tablename__ = "member_produce"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id", ondelete="CASCADE"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    commodity_id: Mapped[int | None] = mapped_column(ForeignKey("commodities.id", ondelete="SET NULL"))
    quantity: Mapped[float]
    unit: Mapped[str] = mapped_column(String(10), default="kg")
    commodity: Mapped[Commodity | None] = relationship()


class Estimate(Base):
    """A year's production of one crop in one district, from a named source."""

    __tablename__ = "estimates"
    id: Mapped[int] = mapped_column(primary_key=True)
    commodity_id: Mapped[int] = mapped_column(ForeignKey("commodities.id", ondelete="CASCADE"), index=True)
    district_id: Mapped[int] = mapped_column(ForeignKey("districts.id"))
    year: Mapped[str] = mapped_column(String(9))
    quantity: Mapped[float]
    unit: Mapped[str] = mapped_column(String(10), default="kg")
    # True for an official figure the team has checked; everything else shows as an estimate.
    verified: Mapped[bool] = mapped_column(default=False)
    source: Mapped[str] = mapped_column(String(200))
    source_url: Mapped[str | None] = mapped_column(String(500))
    district: Mapped[District] = relationship()
    commodity: Mapped[Commodity] = relationship()


class Opportunity(Base):
    """A gap in a supply chain, written up by the team. Never a promise of returns."""

    __tablename__ = "opportunities"
    id: Mapped[int] = mapped_column(primary_key=True)
    published: Mapped[bool] = mapped_column(default=False, index=True)
    commodity_id: Mapped[int | None] = mapped_column(ForeignKey("commodities.id", ondelete="SET NULL"))
    district_id: Mapped[int | None] = mapped_column(ForeignKey("districts.id"))
    gap: Mapped[str] = mapped_column(String(300))
    evidence: Mapped[str] = mapped_column(Text)
    stakeholders: Mapped[str | None] = mapped_column(Text)
    intervention: Mapped[str | None] = mapped_column(Text)
    potential: Mapped[str | None] = mapped_column(Text)
    # The suggestion it was written from, such as "processor:12:309".
    origin: Mapped[str | None] = mapped_column(String(60))
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)
    commodity: Mapped[Commodity | None] = relationship()
    district: Mapped[District | None] = relationship()


class Cluster(Base):
    """Producers of one product close together, or processing and storage close together. Found by the site, confirmed by the team."""

    __tablename__ = "clusters"
    id: Mapped[int] = mapped_column(primary_key=True)
    published: Mapped[bool] = mapped_column(default=False, index=True)
    name: Mapped[str] = mapped_column(String(160))
    kind: Mapped[str] = mapped_column(String(12))  # production, processing
    commodity_id: Mapped[int | None] = mapped_column(ForeignKey("commodities.id", ondelete="SET NULL"))
    district_id: Mapped[int] = mapped_column(ForeignKey("districts.id"))
    boundary: Mapped[list] = mapped_column(JSON)  # [[lat, lng], ...]
    note: Mapped[str | None] = mapped_column(Text)
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)
    commodity: Mapped[Commodity | None] = relationship()
    district: Mapped[District] = relationship()
    members: Mapped[list["ClusterMember"]] = relationship(cascade="all, delete-orphan", order_by="ClusterMember.id")


class ClusterMember(Base):
    __tablename__ = "cluster_members"
    __table_args__ = (UniqueConstraint("cluster_id", "profile_id", name="in_a_cluster_once"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    cluster_id: Mapped[int] = mapped_column(ForeignKey("clusters.id", ondelete="CASCADE"))
    profile_id: Mapped[int] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    profile: Mapped[Profile] = relationship()


class Haul(Base):
    """One journey in one direction: free space in a vehicle ("space"), or goods that need one ("load")."""

    __tablename__ = "hauls"
    id: Mapped[int] = mapped_column(primary_key=True)
    # Who offers or needs it: a profile, or a driver the team entered.
    profile_id: Mapped[int | None] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"), index=True)
    driver_id: Mapped[int | None] = mapped_column(ForeignKey("drivers.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(10))
    status: Mapped[str] = mapped_column(String(10), default="open", index=True)  # open, arranged, closed
    from_name: Mapped[str] = mapped_column(String(160))
    from_lat: Mapped[float]
    from_lng: Mapped[float]
    to_name: Mapped[str] = mapped_column(String(160))
    to_lat: Mapped[float]
    to_lng: Mapped[float]
    leave_on: Mapped[date] = mapped_column(Date, index=True)
    flexible_days: Mapped[int] = mapped_column(default=0)
    kg: Mapped[float]
    refrigerated: Mapped[bool] = mapped_column(default=False)
    vehicle: Mapped[str | None] = mapped_column(String(60))
    goods: Mapped[str | None] = mapped_column(String(100))
    note: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(default=now)
    profile: Mapped[Profile | None] = relationship()
    driver: Mapped[Driver | None] = relationship()


class HaulMatch(Base):
    """A load that fits a vehicle's journey. Both sides say yes here; the team then connects them."""

    __tablename__ = "haul_matches"
    __table_args__ = (UniqueConstraint("space_id", "load_id", name="matched_once"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    space_id: Mapped[int] = mapped_column(ForeignKey("hauls.id", ondelete="CASCADE"))
    load_id: Mapped[int] = mapped_column(ForeignKey("hauls.id", ondelete="CASCADE"), index=True)
    detour_km: Mapped[float]
    # None until that side answers.
    space_yes: Mapped[bool | None]
    load_yes: Mapped[bool | None]
    status: Mapped[str] = mapped_column(String(10), default="found", index=True)  # found, arranged, declined
    created_at: Mapped[datetime] = mapped_column(default=now)
    space: Mapped[Haul] = relationship(foreign_keys=space_id)
    load: Mapped[Haul] = relationship(foreign_keys=load_id)


class Analysis(Base):
    """One run of the analysis: the facts the site worked out, and what the AI made of them."""

    __tablename__ = "analyses"
    id: Mapped[int] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(default=now, index=True)
    question: Mapped[str | None] = mapped_column(Text)
    commodity_id: Mapped[int | None] = mapped_column(ForeignKey("commodities.id", ondelete="SET NULL"))
    district_id: Mapped[int | None] = mapped_column(ForeignKey("districts.id"))
    model: Mapped[str | None] = mapped_column(String(60))
    why: Mapped[str | None] = mapped_column(String(10))  # why there is no advice: off, limit, error
    facts: Mapped[list] = mapped_column(JSON)
    result: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    commodity: Mapped[Commodity | None] = relationship()
    district: Mapped[District | None] = relationship()


class AuditLog(Base):
    """Every change an administrator makes."""

    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    action: Mapped[str] = mapped_column(String(160))
    at: Mapped[datetime] = mapped_column(default=now)
    user: Mapped[User | None] = relationship()


class Trip(Base):
    __tablename__ = "trips"
    id: Mapped[int] = mapped_column(primary_key=True)
    deal_id: Mapped[int] = mapped_column(ForeignKey("deals.id", ondelete="CASCADE"))
    driver_id: Mapped[int | None] = mapped_column(ForeignKey("drivers.id", ondelete="SET NULL"))
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    expires_at: Mapped[datetime]
    started_at: Mapped[datetime | None]
    ended_at: Mapped[datetime | None]
    driver: Mapped[Driver | None] = relationship()
    deal: Mapped[Deal] = relationship(back_populates="trips")


class TripPosition(Base):
    __tablename__ = "trip_positions"
    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    lat: Mapped[float]
    lng: Mapped[float]
    at: Mapped[datetime] = mapped_column(default=now, index=True)


class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    channel: Mapped[str] = mapped_column(String(10))
    subject: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(10), default="pending", index=True)
    created_at: Mapped[datetime] = mapped_column(default=now)
    user: Mapped[User] = relationship()


class Event(Base):
    """Anonymous behaviour data: no user, no IP address."""

    __tablename__ = "events"
    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(10), index=True)
    term: Mapped[str | None] = mapped_column(String(100))
    results: Mapped[int | None]
    profile_id: Mapped[int | None] = mapped_column(ForeignKey("profiles.id", ondelete="CASCADE"))
    visitor: Mapped[str] = mapped_column(String(20))
    on_date: Mapped[date] = mapped_column(Date)


class Knowledge(Base):
    """What the assistant may quote. The table and its first columns are the ones the ASK KISAN chatbot used."""

    __tablename__ = "vector_embeddings"
    __table_args__ = (UniqueConstraint("source_table", "source_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    source_table: Mapped[str] = mapped_column(String(100), default="team")
    source_id: Mapped[int | None]  # empty for what the team writes here
    title: Mapped[str] = mapped_column(String(255))
    content: Mapped[str] = mapped_column(Text)
    source: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(10), default="unchecked", index=True)  # unchecked, checked, hidden
    # Empty until the assistant next needs it, and emptied again when the text changes.
    vector: Mapped[list | None] = mapped_column(JSON(none_as_null=True))
    created_at: Mapped[datetime] = mapped_column(default=now)


class AssistantUsage(Base):
    """Privacy-safe chatbot usage tracking: hashed visitor cookie (only if the visitor allows it) or user ID, plus optional district/state."""

    __tablename__ = "assistant_usage"
    id: Mapped[int] = mapped_column(primary_key=True)
    visitor_key: Mapped[str] = mapped_column(String(64), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), index=True)
    user_role: Mapped[str] = mapped_column(String(20), default="visitor")
    session_id: Mapped[str | None] = mapped_column(String(128), index=True)
    location: Mapped[str | None] = mapped_column(String(120))
    location_declined: Mapped[bool] = mapped_column(default=False)
    language: Mapped[str] = mapped_column(String(16), default="en")
    mode: Mapped[str] = mapped_column(String(20), default="off")
    created_at: Mapped[datetime] = mapped_column(default=now, index=True)
    user: Mapped[User | None] = relationship()


class Setting(Base):
    __tablename__ = "settings"
    key: Mapped[str] = mapped_column(String(40), primary_key=True)
    value: Mapped[str] = mapped_column(String(200))
