"""supabase row security

Supabase answers web requests for any table in "public". Only this site's own server may read these, so every table is
closed to those requests. The server signs in as the tables' owner, which row security does not stop.
A later migration that adds a table must do the same for it; tests/test_supabase.py checks.
"""

from alembic import op

revision = '0006'
down_revision = '0005'
branch_labels = None
depends_on = None

TABLES = (
    'alembic_version', 'alerts', 'audit_log', 'commodities', 'customer_reviews', 'deals', 'districts', 'drivers', 'estimates',
    'events', 'favourites', 'invites', 'listings', 'login_sessions', 'member_produce', 'members', 'messages', 'offers',
    'opportunities', 'photos', 'prices', 'products', 'profiles', 'reports', 'requirements', 'route_stops', 'routes', 'settings',
    'soil_tests', 'trip_positions', 'trips', 'users', 'vector_embeddings',
)


def upgrade() -> None:
    if op.get_context().dialect.name != 'postgresql':
        return
    for table in TABLES:
        op.execute(f'ALTER TABLE {table} ENABLE ROW LEVEL SECURITY')
    # Only Supabase has these two roles; a plain Postgres server does not.
    op.execute(f"""DO $$ BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE {', '.join(TABLES)} FROM anon, authenticated;
    END IF;
END $$""")


def downgrade() -> None:
    if op.get_context().dialect.name != 'postgresql':
        return
    for table in TABLES:
        op.execute(f'ALTER TABLE {table} DISABLE ROW LEVEL SECURITY')
