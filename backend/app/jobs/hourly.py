import logging
import threading
from datetime import datetime, timedelta

from sqlalchemy import delete

from app import config
from app.db import SessionLocal
from app.jobs import mandi
from app.jobs.alerts import send_pending
from app.models import AssistantUsage, TripPosition, now
from app.services import setting

log = logging.getLogger(__name__)
KEEP_POSITIONS_DAYS = 7
# Markets report through the day, so one early run would miss most of them.
MANDI_EVERY = timedelta(hours=6)


def run_once() -> None:
    with SessionLocal() as db:
        db.execute(delete(TripPosition).where(TripPosition.at < now() - timedelta(days=KEEP_POSITIONS_DAYS)))
        if config.ASSISTANT_LOG_RETENTION_DAYS > 0:
            cutoff = now() - timedelta(days=config.ASSISTANT_LOG_RETENTION_DAYS)
            db.execute(delete(AssistantUsage).where(AssistantUsage.user_id.is_(None), AssistantUsage.created_at < cutoff))
        db.commit()
        last_run = setting(db, "mandi_last_run")
        if mandi.is_on(db) and (last_run is None or now() - datetime.fromisoformat(last_run) >= MANDI_EVERY):
            mandi.import_prices(db)
    send_pending()


def start(stop: threading.Event) -> None:
    # shortcut: runs inside the web process, so use one worker; move to a scheduled task when running several.
    def loop():
        while True:
            try:
                run_once()
            except Exception:
                log.exception("Hourly job failed")
            if stop.wait(3600):
                return

    threading.Thread(target=loop, daemon=True, name="hourly-jobs").start()
