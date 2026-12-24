"""baseline existing database

Revision ID: ff87030ba8e4
Revises:
"""

from typing import Sequence, Union

from alembic import op

from app.models import Base


revision: str = "ff87030ba8e4"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    Base.metadata.create_all(
        bind=op.get_bind(),
        tables=[
            Base.metadata.tables["users"],
            Base.metadata.tables["datasets"],
            Base.metadata.tables["pending_email_verifications"],
        ],
        checkfirst=True,
    )


def downgrade() -> None:
    # Do not drop existing user or dataset tables.
    pass