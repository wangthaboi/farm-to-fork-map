"""herds, trees, facilities, clusters, shared transport and the analysis"""

import sqlalchemy as sa
from alembic import op

revision = '0009'
down_revision = '0008'
branch_labels = None
depends_on = None

TABLES = (
    'haul_matches', 'facility_use', 'tree_stands', 'herds', 'hauls', 'facilities', 'cluster_members', 'clusters', 'analyses',
)


def upgrade() -> None:
    op.create_table(
        'analyses',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.Column('question', sa.Text(), nullable=True),
        sa.Column('commodity_id', sa.Integer(), nullable=True),
        sa.Column('district_id', sa.Integer(), nullable=True),
        sa.Column('model', sa.String(length=60), nullable=True),
        sa.Column('why', sa.String(length=10), nullable=True),
        sa.Column('facts', sa.JSON(), nullable=False),
        sa.Column('result', sa.JSON(none_as_null=True), nullable=True),
        sa.ForeignKeyConstraint(['commodity_id'], ['commodities.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['district_id'], ['districts.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_analyses_created_at', 'analyses', ['created_at'])

    op.create_table(
        'clusters',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('published', sa.Boolean(), nullable=False),
        sa.Column('name', sa.String(length=160), nullable=False),
        sa.Column('kind', sa.String(length=12), nullable=False),
        sa.Column('commodity_id', sa.Integer(), nullable=True),
        sa.Column('district_id', sa.Integer(), nullable=False),
        sa.Column('boundary', sa.JSON(), nullable=False),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['commodity_id'], ['commodities.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['district_id'], ['districts.id']),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_clusters_published', 'clusters', ['published'])

    op.create_table(
        'cluster_members',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('cluster_id', sa.Integer(), nullable=False),
        sa.Column('profile_id', sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(['cluster_id'], ['clusters.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['profile_id'], ['profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('cluster_id', 'profile_id', name='in_a_cluster_once'),
    )
    op.create_index('ix_cluster_members_profile_id', 'cluster_members', ['profile_id'])

    op.create_table(
        'facilities',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('profile_id', sa.Integer(), nullable=False),
        sa.Column('kind', sa.String(length=20), nullable=False),
        sa.Column('name', sa.String(length=160), nullable=False),
        sa.Column('capacity', sa.Float(), nullable=True),
        sa.Column('used', sa.Float(), nullable=True),
        sa.Column('used_on', sa.Date(), nullable=True),
        sa.Column('shared', sa.Boolean(), nullable=False),
        sa.Column('handles', sa.String(length=200), nullable=True),
        sa.ForeignKeyConstraint(['profile_id'], ['profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_facilities_kind', 'facilities', ['kind'])
    op.create_index('ix_facilities_profile_id', 'facilities', ['profile_id'])

    op.create_table(
        'hauls',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('profile_id', sa.Integer(), nullable=True),
        sa.Column('driver_id', sa.Integer(), nullable=True),
        sa.Column('kind', sa.String(length=10), nullable=False),
        sa.Column('status', sa.String(length=10), nullable=False),
        sa.Column('from_name', sa.String(length=160), nullable=False),
        sa.Column('from_lat', sa.Float(), nullable=False),
        sa.Column('from_lng', sa.Float(), nullable=False),
        sa.Column('to_name', sa.String(length=160), nullable=False),
        sa.Column('to_lat', sa.Float(), nullable=False),
        sa.Column('to_lng', sa.Float(), nullable=False),
        sa.Column('leave_on', sa.Date(), nullable=False),
        sa.Column('flexible_days', sa.Integer(), nullable=False),
        sa.Column('kg', sa.Float(), nullable=False),
        sa.Column('refrigerated', sa.Boolean(), nullable=False),
        sa.Column('vehicle', sa.String(length=60), nullable=True),
        sa.Column('goods', sa.String(length=100), nullable=True),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['driver_id'], ['drivers.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['profile_id'], ['profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_hauls_leave_on', 'hauls', ['leave_on'])
    op.create_index('ix_hauls_profile_id', 'hauls', ['profile_id'])
    op.create_index('ix_hauls_status', 'hauls', ['status'])

    op.create_table(
        'herds',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('profile_id', sa.Integer(), nullable=False),
        sa.Column('animal', sa.String(length=20), nullable=False),
        sa.Column('breed', sa.String(length=100), nullable=True),
        sa.Column('count', sa.Integer(), nullable=False),
        sa.Column('in_milk', sa.Integer(), nullable=True),
        sa.Column('litres_a_day', sa.Float(), nullable=True),
        sa.Column('vaccinated_on', sa.Date(), nullable=True),
        sa.ForeignKeyConstraint(['profile_id'], ['profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_herds_profile_id', 'herds', ['profile_id'])

    op.create_table(
        'tree_stands',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('profile_id', sa.Integer(), nullable=False),
        sa.Column('species', sa.String(length=100), nullable=False),
        sa.Column('count', sa.Integer(), nullable=True),
        sa.Column('acres', sa.Float(), nullable=True),
        sa.Column('planted_year', sa.Integer(), nullable=True),
        sa.Column('harvest_from_year', sa.Integer(), nullable=True),
        sa.Column('crop_below', sa.String(length=100), nullable=True),
        sa.ForeignKeyConstraint(['profile_id'], ['profiles.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_tree_stands_profile_id', 'tree_stands', ['profile_id'])

    op.create_table(
        'facility_use',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('facility_id', sa.Integer(), nullable=False),
        sa.Column('on_date', sa.Date(), nullable=False),
        sa.Column('used', sa.Float(), nullable=False),
        sa.ForeignKeyConstraint(['facility_id'], ['facilities.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('facility_id', 'on_date', name='one_reading_a_day'),
    )
    op.create_table(
        'haul_matches',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('space_id', sa.Integer(), nullable=False),
        sa.Column('load_id', sa.Integer(), nullable=False),
        sa.Column('detour_km', sa.Float(), nullable=False),
        sa.Column('space_yes', sa.Boolean(), nullable=True),
        sa.Column('load_yes', sa.Boolean(), nullable=True),
        sa.Column('status', sa.String(length=10), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['load_id'], ['hauls.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['space_id'], ['hauls.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('space_id', 'load_id', name='matched_once'),
    )
    op.create_index('ix_haul_matches_load_id', 'haul_matches', ['load_id'])
    op.create_index('ix_haul_matches_status', 'haul_matches', ['status'])

    if op.get_context().dialect.name == 'postgresql':
        for table in TABLES:
            op.execute(f'ALTER TABLE {table} ENABLE ROW LEVEL SECURITY')
        op.execute(f"""DO $$ BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE {', '.join(TABLES)} FROM anon, authenticated;
    END IF;
END $$""")


def downgrade() -> None:
    for table in TABLES:
        op.drop_table(table)
