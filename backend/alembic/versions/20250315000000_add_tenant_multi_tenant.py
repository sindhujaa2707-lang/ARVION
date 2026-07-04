"""Add tenants table and tenant_id columns for multi-tenant architecture.

Revision ID: 20250315000000
Revises:
Create Date: 2025-03-15

Adds tenants table and nullable tenant_id to:
authority_users, authorities, projects, industrial_parks,
contractors, investigations, early_warning_alerts.
Existing rows remain valid with tenant_id = NULL.
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20250315000000"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Create tenants table first (tenant_id FKs will reference it)
    op.create_table(
        "tenants",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("region", sa.String(100), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )

    # 2. Add tenant_id to each table (nullable; no existing data modified)
    op.add_column(
        "authority_users",
        sa.Column("tenant_id", sa.UUID(), nullable=True),
    )
    op.create_foreign_key(
        "fk_authority_users_tenant_id",
        "authority_users",
        "tenants",
        ["tenant_id"],
        ["id"],
    )
    op.create_index(op.f("ix_authority_users_tenant_id"), "authority_users", ["tenant_id"], unique=False)

    op.add_column(
        "authorities",
        sa.Column("tenant_id", sa.UUID(), nullable=True),
    )
    op.create_foreign_key(
        "fk_authorities_tenant_id",
        "authorities",
        "tenants",
        ["tenant_id"],
        ["id"],
    )
    op.create_index(op.f("ix_authorities_tenant_id"), "authorities", ["tenant_id"], unique=False)

    op.add_column(
        "projects",
        sa.Column("tenant_id", sa.UUID(), nullable=True),
    )
    op.create_foreign_key(
        "fk_projects_tenant_id",
        "projects",
        "tenants",
        ["tenant_id"],
        ["id"],
    )
    op.create_index(op.f("ix_projects_tenant_id"), "projects", ["tenant_id"], unique=False)

    op.add_column(
        "industrial_parks",
        sa.Column("tenant_id", sa.UUID(), nullable=True),
    )
    op.create_foreign_key(
        "fk_industrial_parks_tenant_id",
        "industrial_parks",
        "tenants",
        ["tenant_id"],
        ["id"],
    )
    op.create_index(op.f("ix_industrial_parks_tenant_id"), "industrial_parks", ["tenant_id"], unique=False)

    op.add_column(
        "contractors",
        sa.Column("tenant_id", sa.UUID(), nullable=True),
    )
    op.create_foreign_key(
        "fk_contractors_tenant_id",
        "contractors",
        "tenants",
        ["tenant_id"],
        ["id"],
    )
    op.create_index(op.f("ix_contractors_tenant_id"), "contractors", ["tenant_id"], unique=False)

    op.add_column(
        "investigations",
        sa.Column("tenant_id", sa.UUID(), nullable=True),
    )
    op.create_foreign_key(
        "fk_investigations_tenant_id",
        "investigations",
        "tenants",
        ["tenant_id"],
        ["id"],
    )
    op.create_index(op.f("ix_investigations_tenant_id"), "investigations", ["tenant_id"], unique=False)

    op.add_column(
        "early_warning_alerts",
        sa.Column("tenant_id", sa.UUID(), nullable=True),
    )
    op.create_foreign_key(
        "fk_early_warning_alerts_tenant_id",
        "early_warning_alerts",
        "tenants",
        ["tenant_id"],
        ["id"],
    )
    op.create_index(op.f("ix_early_warning_alerts_tenant_id"), "early_warning_alerts", ["tenant_id"], unique=False)


def downgrade() -> None:
    # Remove indexes, FKs, columns (reverse order)
    op.drop_index(op.f("ix_early_warning_alerts_tenant_id"), table_name="early_warning_alerts")
    op.drop_constraint("fk_early_warning_alerts_tenant_id", "early_warning_alerts", type_="foreignkey")
    op.drop_column("early_warning_alerts", "tenant_id")

    op.drop_index(op.f("ix_investigations_tenant_id"), table_name="investigations")
    op.drop_constraint("fk_investigations_tenant_id", "investigations", type_="foreignkey")
    op.drop_column("investigations", "tenant_id")

    op.drop_index(op.f("ix_contractors_tenant_id"), table_name="contractors")
    op.drop_constraint("fk_contractors_tenant_id", "contractors", type_="foreignkey")
    op.drop_column("contractors", "tenant_id")

    op.drop_index(op.f("ix_industrial_parks_tenant_id"), table_name="industrial_parks")
    op.drop_constraint("fk_industrial_parks_tenant_id", "industrial_parks", type_="foreignkey")
    op.drop_column("industrial_parks", "tenant_id")

    op.drop_index(op.f("ix_projects_tenant_id"), table_name="projects")
    op.drop_constraint("fk_projects_tenant_id", "projects", type_="foreignkey")
    op.drop_column("projects", "tenant_id")

    op.drop_index(op.f("ix_authorities_tenant_id"), table_name="authorities")
    op.drop_constraint("fk_authorities_tenant_id", "authorities", type_="foreignkey")
    op.drop_column("authorities", "tenant_id")

    op.drop_index(op.f("ix_authority_users_tenant_id"), table_name="authority_users")
    op.drop_constraint("fk_authority_users_tenant_id", "authority_users", type_="foreignkey")
    op.drop_column("authority_users", "tenant_id")

    op.drop_table("tenants")
