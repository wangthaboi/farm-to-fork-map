"""assistant usage tracking and users.location

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-28
"""

from alembic import op
import sqlalchemy as sa

revision = '0008'
down_revision = '0007'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'assistant_usage',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('visitor_key', sa.String(length=64), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=True),
        sa.Column('user_role', sa.String(length=20), nullable=False),
        sa.Column('session_id', sa.String(length=128), nullable=True),
        sa.Column('location', sa.String(length=120), nullable=True),
        sa.Column('location_declined', sa.Boolean(), nullable=False),
        sa.Column('language', sa.String(length=16), nullable=False),
        sa.Column('mode', sa.String(length=20), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_assistant_usage_visitor_key', 'assistant_usage', ['visitor_key'], unique=False)
    op.create_index('ix_assistant_usage_user_id', 'assistant_usage', ['user_id'], unique=False)
    op.create_index('ix_assistant_usage_session_id', 'assistant_usage', ['session_id'], unique=False)
    op.create_index('ix_assistant_usage_created_at', 'assistant_usage', ['created_at'], unique=False)

    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('location', sa.String(length=120), nullable=True))

    if op.get_context().dialect.name == 'postgresql':
        op.execute('ALTER TABLE assistant_usage ENABLE ROW LEVEL SECURITY')
        op.execute("""DO $$ BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE assistant_usage FROM anon, authenticated;
    END IF;
END $$""")


def downgrade() -> None:
    if op.get_context().dialect.name == 'postgresql':
        op.execute('ALTER TABLE assistant_usage DISABLE ROW LEVEL SECURITY')

    with op.batch_alter_table('users') as batch_op:
        batch_op.drop_column('location')

    op.drop_index('ix_assistant_usage_created_at', table_name='assistant_usage')
    op.drop_index('ix_assistant_usage_session_id', table_name='assistant_usage')
    op.drop_index('ix_assistant_usage_user_id', table_name='assistant_usage')
    op.drop_index('ix_assistant_usage_visitor_key', table_name='assistant_usage')
    op.drop_table('assistant_usage')
