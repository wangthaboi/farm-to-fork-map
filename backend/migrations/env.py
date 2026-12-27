from alembic import context

from app import models  # noqa: F401  (registers every table)
from app.db import IS_SQLITE, Base, engine


def write_sql() -> None:
    """The same steps as SQL text for Supabase, without a database. See app/supabase_sql.py."""
    context.configure(dialect_name="postgresql", target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()


def update_database() -> None:
    with engine.connect() as connection:
        # SQLite rebuilds a table to change it. With foreign keys on, dropping the old copy would delete its child rows.
        if IS_SQLITE:
            connection.exec_driver_sql("PRAGMA foreign_keys=OFF")
            connection.commit()
        try:
            context.configure(connection=connection, target_metadata=Base.metadata, render_as_batch=IS_SQLITE, compare_type=True)
            with context.begin_transaction():
                context.run_migrations()
            connection.commit()
        finally:
            if IS_SQLITE:
                connection.rollback()
                connection.exec_driver_sql("PRAGMA foreign_keys=ON")


if context.is_offline_mode():
    write_sql()
else:
    update_database()
