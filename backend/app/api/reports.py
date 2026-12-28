"""How the marketplace is doing, and downloads. Every route here requires an administrator."""

import csv
from collections import Counter
from datetime import timedelta
from io import StringIO

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import func, select

from app.analysis import COMBINED, combined
from app.api.intelligence import gaps
from app.auth import Db, admin_only
from app.models import (
    Cluster, ClusterMember, Deal, District, Estimate, Facility, FacilityUse, Haul, HaulMatch, Herd, Listing, Opportunity, Price, Profile, Requirement, SoilTest,
    TreeStand, User, now,
)

router = APIRouter(prefix="/api/admin", dependencies=[Depends(admin_only)])
DOWNLOADS = {
    "profiles": Profile, "listings": Listing, "requirements": Requirement, "deals": Deal, "prices": Price,
    "users": User, "estimates": Estimate, "opportunities": Opportunity, "soil": SoilTest, "herds": Herd, "trees": TreeStand,
    "facilities": Facility, "facility_use": FacilityUse, "clusters": Cluster, "cluster_members": ClusterMember, "hauls": Haul, "haul_matches": HaulMatch,
}
PRIVATE = {"password_hash", "review_token", "submission", "feed_key"}


@router.get("/analytics")
def analytics(db: Db):
    grouped = lambda column: dict(db.execute(select(column, func.count()).group_by(column)).all())  # noqa: E731
    since = (now().replace(day=1) - timedelta(days=334)).replace(day=1, hour=0, minute=0, second=0)
    deals = db.scalars(select(Deal)).all()
    delivered = [d for d in deals if d.status == "delivered"]
    asked = Counter(d.created_at.strftime("%Y-%m") for d in deals if d.created_at >= since)
    done = Counter((d.delivered_at or d.created_at).strftime("%Y-%m") for d in delivered if (d.delivered_at or d.created_at) >= since)
    months = [(since + timedelta(days=31 * i)).replace(day=1).strftime("%Y-%m") for i in range(12)]
    districts = db.execute(
        select(District.name, District.state, func.count(Profile.id)).join(Profile, Profile.district_id == District.id)
        .where(Profile.status == "published").group_by(District.id, District.name, District.state).order_by(func.count(Profile.id).desc()).limit(15)
    )
    return {
        "users": grouped(User.role), "new_users": db.scalar(select(func.count()).select_from(User).where(User.created_at >= now() - timedelta(days=30))),
        "profiles": grouped(Profile.status), "verified": db.scalar(select(func.count()).select_from(Profile).where(Profile.verified_on.is_not(None))),
        "listings": grouped(Listing.status), "requirements": grouped(Requirement.status), "deals": Counter(d.status for d in deals),
        "delivered_value": sum((d.final_quantity or d.quantity) * (d.final_price or 0) for d in delivered),
        "months": [{"month": m, "enquiries": asked[m], "delivered": done[m]} for m in months],
        "products": [{"product": p, "enquiries": n} for p, n in Counter(d.product for d in deals).most_common(10)],
        "districts": [{"name": name, "state": state, "profiles": n} for name, state, n in districts],
    }


@router.get("/opportunities/suggestions")
def suggestions(db: Db):
    return gaps(db)


def cell(value):
    """Spreadsheets run text that starts like a formula, and people type some of this text themselves."""
    return f"'{value}" if isinstance(value, str) and value.startswith(("=", "+", "-", "@", "\t", "\r")) else value


@router.get("/export/{what}.csv")
def export(what: str, db: Db):
    out = StringIO()
    writer = csv.writer(out)
    if what == "combined":
        writer.writerows([COMBINED, *combined(db)])
    elif what in DOWNLOADS:
        model = DOWNLOADS[what]
        columns = [c.name for c in model.__table__.columns if c.name not in PRIVATE]
        writer.writerow(columns)
        for row in db.scalars(select(model).order_by(model.id)):
            writer.writerow([cell(getattr(row, c)) for c in columns])
    else:
        raise HTTPException(404, "Not found")
    # The first character tells Excel that the text is UTF-8, so Hindi, Nepali and Bengali names survive.
    return Response("\ufeff" + out.getvalue(), media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="AskKisan-{what}.csv"'})
