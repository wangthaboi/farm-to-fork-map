from sqlalchemy import create_engine, event, make_url
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import DATABASE_URL

url = make_url(DATABASE_URL)
IS_SQLITE = url.get_backend_name() == "sqlite"
# Supabase writes "postgresql://", which SQLAlchemy would open with another driver.
if url.drivername in ("postgres", "postgresql"):
    url = url.set(drivername="postgresql+psycopg")
# Supabase's transaction pooler (port 6543) cannot keep prepared statements. Few connections, as Supabase's own services share the limit.
OPTIONS = {"connect_args": {"check_same_thread": False}} if IS_SQLITE else {"connect_args": {"prepare_threshold": None}, "pool_size": 5, "max_overflow": 5}
engine = create_engine(
    url,
    pool_pre_ping=True,
    **OPTIONS,
)
SessionLocal = sessionmaker(engine, expire_on_commit=False)


if IS_SQLITE:

    @event.listens_for(engine, "connect")
    def enable_foreign_keys(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")


class Base(DeclarativeBase):
    pass


def get_db():
    with SessionLocal() as db:
        yield db

