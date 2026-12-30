"""Writes one SQL file that builds every table in an empty Supabase project and fills them with this database's records.

    python -m app.supabase_sql [file] [--notes]

Paste the file into Supabase's SQL Editor. Without a name it writes supabase.private.sql, which Git ignores because it holds accounts.
--notes first loads the assistant's farming notes into this database, as Admin > Assistant does.
"""

import json
import sys
from datetime import date
from io import StringIO
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import select

from app.api.admin import load_chatbot_notes
from app.config import BACKEND_DIR
from app.db import Base, SessionLocal, engine
from app.seed import prepare_database

TOP = """-- AskKisan (farm-to-fork-map) for Supabase: all tables, then their records. Made by backend/app/supabase_sql.py.
-- Paste all of it into the SQL Editor of an EMPTY project and run it once.
-- It is one transaction: if anything fails, for example because a table already exists, nothing is changed.

"""


def literal(value) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, bool | int | float):
        return str(value).upper() if isinstance(value, bool) else repr(value)
    if isinstance(value, dict | list):
        value = json.dumps(value, ensure_ascii=False)
    elif not isinstance(value, str | date):
        raise TypeError(f"No SQL form for {type(value).__name__}")
    return "'" + str(value).replace("'", "''") + "'"


def tables_sql() -> str:
    """The migrations themselves, so the tables are exactly those the site would make."""
    out = StringIO()
    command.upgrade(Config(BACKEND_DIR / "alembic.ini", output_buffer=out), "head", sql=True)
    return out.getvalue().strip().removesuffix("COMMIT;")


def records_sql(connection) -> str:
    parts = []
    for table in Base.metadata.sorted_tables:
        rows = connection.execute(select(table).order_by(*table.primary_key)).all()
        if not rows:
            continue
        lines = ",\n".join(f"({', '.join(map(literal, row))})" for row in rows)
        conflict = " ON CONFLICT DO NOTHING" if table.name in ("roles", "role_permissions") else ""
        parts.append(f"INSERT INTO {table.name} ({', '.join(table.columns.keys())}) VALUES\n{lines}{conflict};")
        number = table.autoincrement_column
        if number is not None:
            # The numbers above were given by hand, so the counter has to continue after them.
            parts.append(f"SELECT setval(pg_get_serial_sequence('{table.name}', '{number.name}'), (SELECT max({number.name}) FROM {table.name}));")
    return "\n\n".join(parts)


def write(file: Path) -> None:
    prepare_database()
    with engine.connect() as connection:
        file.write_text(f"{TOP}{tables_sql()}{records_sql(connection)}\n\nCOMMIT;\n", "utf-8", newline="\n")


if __name__ == "__main__":
    names = [word for word in sys.argv[1:] if word != "--notes"]
    target = Path(names[0]) if names else BACKEND_DIR / "supabase.private.sql"
    if "--notes" in sys.argv:
        prepare_database()
        with SessionLocal() as db:
            load_chatbot_notes(db)
    write(target)
    print(f"Written: {target}")
