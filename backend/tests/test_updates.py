from pathlib import Path

from alembic import command
from alembic.config import Config
from conftest import DARJEELING
from sqlalchemy import func, select, text

from app import seed
from app.config import BACKEND_DIR
from app.db import IS_SQLITE, SessionLocal, engine
from app.models import District, Photo, Profile


def test_tables_match_the_code():
    command.check(Config(BACKEND_DIR / "alembic.ini"))


def test_updating_an_older_database_keeps_its_records():
    with SessionLocal() as db:
        profile = Profile(type="fpo", name="Kept FPO", district_id=DARJEELING, lat=27, lng=88)
        profile.photos = [Photo(filename="a.jpg")]
        db.add(profile)
        db.commit()
        districts = db.scalar(select(func.count(District.id)))
    setup = Config(BACKEND_DIR / "alembic.ini")
    command.downgrade(setup, "0001")
    if IS_SQLITE:  # Only SQLite files are old enough to have no version.
        with engine.begin() as connection:
            connection.execute(text("DROP TABLE alembic_version"))

    seed.prepare_database()

    with SessionLocal() as db:
        assert db.scalars(select(Profile)).one().photos[0].filename == "a.jpg"
        assert db.scalar(select(func.count(District.id))) == districts
        assert not IS_SQLITE or db.scalar(text("PRAGMA foreign_keys")) == 1
    assert not IS_SQLITE or list(Path(engine.url.database).parent.glob("test.before-*.db"))
