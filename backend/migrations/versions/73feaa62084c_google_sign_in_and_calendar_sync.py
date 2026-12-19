"""google sign-in and calendar sync

Sign-in moves to Google: password_hash goes, users get their Google account id and (counselors) an
encrypted refresh token for Calendar sync; appointments remember their Google Calendar event.

Revision ID: 73feaa62084c
Revises: 446e2cd2f484
Create Date: 2026-12-20 00:56:33.865567

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '73feaa62084c'
down_revision = '446e2cd2f484'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('appointments', schema=None) as batch_op:
        batch_op.add_column(sa.Column('google_event_id', sa.String(length=1024), nullable=True))

    with op.batch_alter_table('users', schema=None) as batch_op:
        batch_op.add_column(sa.Column('google_sub', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('google_refresh_token', sa.Text(), nullable=True))
        batch_op.create_unique_constraint(batch_op.f('uq_users_google_sub'), ['google_sub'])
        batch_op.drop_column('password_hash')


def downgrade():
    with op.batch_alter_table('users', schema=None) as batch_op:
        # Nullable: the passwords are gone and existing users have none.
        batch_op.add_column(sa.Column('password_hash', sa.String(length=255), nullable=True))
        batch_op.drop_constraint(batch_op.f('uq_users_google_sub'), type_='unique')
        batch_op.drop_column('google_refresh_token')
        batch_op.drop_column('google_sub')

    with op.batch_alter_table('appointments', schema=None) as batch_op:
        batch_op.drop_column('google_event_id')
