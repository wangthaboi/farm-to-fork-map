from datetime import date

import pytest
from conftest import NAME, SERVER, on_server
from sqlalchemy import create_engine, inspect, select, text

from app import supabase_sql
from app.config import BACKEND_DIR
from app.db import Base, engine
from app.models import User
from app.seed import prepare_database

on_postgres = pytest.mark.skipif(not SERVER, reason="Needs TEST_DATABASE_URL")


def test_every_table_is_closed_to_supabase_web_requests():
    sql = supabase_sql.tables_sql()
    for table in [*Base.metadata.tables, "alembic_version"]:
        assert f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY" in sql, table


def test_the_ready_made_file_is_up_to_date_and_holds_no_accounts():
    file = (BACKEND_DIR / "supabase.sql").read_text("utf-8")
    assert supabase_sql.tables_sql() in file, "Make supabase.sql again: see README, Supabase"
    filled = {line.split()[2] for line in file.splitlines() if line.startswith("INSERT INTO ")}
    assert filled == {"alembic_version", "commodities", "districts", "roles", "role_permissions"}


def test_values_are_written_safely():
    assert [supabase_sql.literal(x) for x in (None, True, 3, 1.5, "O'Neil \\ 5%", date(2026, 1, 2), {"hi": "अ'"})] == [
        "NULL", "TRUE", "3", "1.5", "'O''Neil \\ 5%'", "'2026-01-02'", "'{\"hi\": \"अ''\"}'"]
    with pytest.raises(TypeError):
        supabase_sql.literal(b"x")


def test_a_number_too_large_for_the_database_is_not_a_crash(visitor):
    assert visitor.get("/api/profiles/99999999999999").status_code in (404, 422)


@on_postgres
def test_the_file_rebuilds_the_same_database(tmp_path):
    file = tmp_path / "all.sql"
    supabase_sql.write(file)
    on_server(f"DROP DATABASE IF EXISTS {NAME}_copy WITH (FORCE)", f"CREATE DATABASE {NAME}_copy")
    copy = create_engine(engine.url.set(database=f"{NAME}_copy"))
    try:
        with copy.connect() as there, engine.connect() as here:
            there.connection.driver_connection.execute(file.read_text("utf-8"))
            for table in Base.metadata.sorted_tables:
                rows = select(table).order_by(*table.primary_key)
                assert there.execute(rows).all() == here.execute(rows).all(), table.name
            new = there.execute(User.__table__.insert().returning(User.id), {
                "email": "next@example.com", "name": "Next", "role": "consumer", "password_hash": "x"}).scalar()
            assert new == there.scalar(text("SELECT count(*) FROM users"))
    finally:
        copy.dispose()
        on_server(f"DROP DATABASE {NAME}_copy WITH (FORCE)")


@on_postgres
def test_another_projects_tables_are_left_alone():
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
        connection.execute(text("CREATE TABLE districts (id integer)"))
    with pytest.raises(Exception, match="already exists"):
        prepare_database()
    assert inspect(engine).get_table_names() == ["districts"]
