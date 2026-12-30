"""supabase auth and fgac roles/permissions

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-27
"""

from alembic import op
import sqlalchemy as sa

from app.permissions import DEFAULT_PERMISSIONS, SYSTEM_ROLES

revision = '0007'
down_revision = '0006'
branch_labels = None
depends_on = None

NEW_TABLES = ('roles', 'role_permissions')


def upgrade() -> None:
    roles_table = op.create_table(
        'roles',
        sa.Column('slug', sa.String(length=20), nullable=False),
        sa.Column('label', sa.String(length=60), nullable=False),
        sa.Column('allow_self_register', sa.Boolean(), nullable=False),
        sa.Column('is_system', sa.Boolean(), nullable=False),
        sa.PrimaryKeyConstraint('slug'),
    )
    perms_table = op.create_table(
        'role_permissions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('role_slug', sa.String(length=20), nullable=False),
        sa.Column('resource', sa.String(length=40), nullable=False),
        sa.Column('can_view', sa.Boolean(), nullable=False),
        sa.Column('can_create', sa.Boolean(), nullable=False),
        sa.Column('can_edit', sa.Boolean(), nullable=False),
        sa.Column('can_delete', sa.Boolean(), nullable=False),
        sa.Column('scope', sa.String(length=10), nullable=False),
        sa.ForeignKeyConstraint(['role_slug'], ['roles.slug'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('role_slug', 'resource'),
    )
    op.create_index('ix_role_permissions_role_slug', 'role_permissions', ['role_slug'], unique=False)

    op.bulk_insert(
        roles_table,
        [
            {'slug': slug, 'label': label, 'allow_self_register': allow_self_register, 'is_system': is_system}
            for slug, label, allow_self_register, is_system in SYSTEM_ROLES
        ],
    )
    perm_rows = []
    next_id = 1
    for role_slug, matrix in DEFAULT_PERMISSIONS.items():
        for resource, (cv, cc, ce, cd, scope) in matrix.items():
            perm_rows.append({
                'id': next_id,
                'role_slug': role_slug,
                'resource': resource,
                'can_view': cv,
                'can_create': cc,
                'can_edit': ce,
                'can_delete': cd,
                'scope': scope,
            })
            next_id += 1
    op.bulk_insert(perms_table, perm_rows)
    if op.get_context().dialect.name == 'postgresql':
        op.execute("SELECT setval(pg_get_serial_sequence('role_permissions', 'id'), (SELECT max(id) FROM role_permissions))")

    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('auth_user_id', sa.String(length=64), nullable=True))
        batch_op.create_index('ix_users_auth_user_id', ['auth_user_id'], unique=True)
        batch_op.create_foreign_key('fk_users_role', 'roles', ['role'], ['slug'])
        batch_op.drop_column('password_hash')

    op.drop_table('login_sessions')

    if op.get_context().dialect.name == 'postgresql':
        for table in NEW_TABLES:
            op.execute(f'ALTER TABLE {table} ENABLE ROW LEVEL SECURITY')
        op.execute(f"""DO $$ BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE {', '.join(NEW_TABLES)} FROM anon, authenticated;
    END IF;
END $$""")


def downgrade() -> None:
    if op.get_context().dialect.name == 'postgresql':
        for table in NEW_TABLES:
            op.execute(f'ALTER TABLE {table} DISABLE ROW LEVEL SECURITY')

    op.create_table(
        'login_sessions',
        sa.Column('token_hash', sa.String(length=64), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('token_hash'),
    )
    with op.batch_alter_table('users') as batch_op:
        batch_op.add_column(sa.Column('password_hash', sa.String(length=255), nullable=False, server_default=''))
        batch_op.drop_constraint('fk_users_role', type_='foreignkey')
        batch_op.drop_index('ix_users_auth_user_id')
        batch_op.drop_column('auth_user_id')

    op.drop_index('ix_role_permissions_role_slug', table_name='role_permissions')
    op.drop_table('role_permissions')
    op.drop_table('roles')
