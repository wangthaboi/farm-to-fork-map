"""Admin > Analysis: facts from every record, and the AI's reading of them. Every route here requires an administrator."""

from fastapi import APIRouter, Depends
from sqlalchemy import select

from app import analysis, config
from app.auth import Db, admin_only
from app.models import Analysis, Commodity, District
from app.schemas import AnalysisIn
from app.services import check_ref, find

router = APIRouter(prefix="/api/admin/analysis", dependencies=[Depends(admin_only)])


def run_out(item: Analysis, whole: bool = True) -> dict:
    result = item.result or {}
    return {
        "id": item.id, "created_at": item.created_at, "question": item.question, "why": item.why, "model": item.model,
        "commodity": item.commodity and {"id": item.commodity.id, "name": item.commodity.name},
        "district": item.district and {"id": item.district.id, "name": item.district.name},
        "count": len(result.get("findings", [])),
    } | ({"facts": item.facts, "result": item.result} if whole else {})


@router.get("")
def past_runs(db: Db):
    return {
        "on": bool(config.OPENAI_API_KEY.strip()), "used": analysis.runs_today(db), "limit": analysis.DAILY_RUNS, "roads": bool(config.ORS_API_KEY),
        "runs": [run_out(x, whole=False) for x in db.scalars(select(Analysis).order_by(Analysis.id.desc()).limit(30))],
        "missing": analysis.missing(analysis.Records(db)),
    }


@router.get("/{run_id}")
def past_run(run_id: int, db: Db):
    return run_out(find(db, Analysis, run_id))


@router.post("", status_code=201)
def new_run(data: AnalysisIn, db: Db):
    check_ref(db, Commodity, data.commodity_id)
    check_ref(db, District, data.district_id)
    return run_out(analysis.run(db, data.question, data.district_id, data.commodity_id))
