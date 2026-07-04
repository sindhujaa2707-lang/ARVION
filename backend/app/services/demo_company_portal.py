"""Keep demo company portal login aligned with seeded/generated project data."""
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models import LandAllocation, Project
from app.models.company import CompanyUser
from app.auth import get_password_hash


def ensure_company_portal_user_linked(db: Session | None = None) -> str | None:
    """
    Point company@arvion.demo at the company_id that has the most projects.

    generate_demo_data creates projects for random companies; the seed user may
    still reference Demo Industries with no overlapping allocations. This
    realigns the portal user so /api/company/projects matches admin-side data
    for that company.
    """
    own_session = db is None
    if own_session:
        db = SessionLocal()
    try:
        row = (
            db.query(LandAllocation.company_id, func.count(Project.id).label("n"))
            .join(Project, Project.allocation_id == LandAllocation.id)
            .group_by(LandAllocation.company_id)
            .order_by(func.count(Project.id).desc())
            .first()
        )
        if not row:
            return "No projects in database; company portal user unchanged."

        best_company_id, count = row[0], row[1]
        user = db.query(CompanyUser).filter(CompanyUser.email == "company@arvion.demo").first()
        if user:
            if str(user.company_id) != str(best_company_id):
                user.company_id = best_company_id
            db.commit()
            return (
                f"company@arvion.demo → company with {count} project(s). "
                "Re-login if the portal still looks empty."
            )
        user = CompanyUser(
            company_id=best_company_id,
            email="company@arvion.demo",
            hashed_password=get_password_hash("demo123"),
            full_name="Demo Company Admin",
            role="company_admin",
        )
        db.add(user)
        db.commit()
        return f"Created company@arvion.demo (demo123) for company with {count} project(s)."
    finally:
        if own_session and db:
            db.close()
