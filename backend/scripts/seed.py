"""Seed database with a demo authority and user for testing."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import SessionLocal
from app.models import Authority, AuthorityUser, IndustrialPark, Company, CompanyUser, LandAllocation, Project, ProjectCommitment, Milestone, Alert
from app.models.authority import AuthorityUserRole
from app.auth import get_password_hash
from uuid import uuid4
from datetime import date, datetime

def seed():
    db = SessionLocal()
    try:
        # Authority
        auth = db.query(Authority).first()
        if not auth:
            auth = Authority(
                name="State Industrial Development Authority",
                state="Maharashtra",
                country="India",
                subscription_plan="pro",
            )
            db.add(auth)
            db.commit()
            db.refresh(auth)
            print(f"Created authority: {auth.name} ({auth.id})")
        else:
            print(f"Using existing authority: {auth.name} ({auth.id})")

        # Authority user
        user = db.query(AuthorityUser).filter(AuthorityUser.email == "admin@arvion.demo").first()
        if not user:
            user = AuthorityUser(
                authority_id=auth.id,
                email="admin@arvion.demo",
                hashed_password=get_password_hash("demo123"),
                full_name="Demo Admin",
                role=AuthorityUserRole.ADMIN,
            )
            db.add(user)
            db.commit()
            db.refresh(user)
            print("Created user: admin@arvion.demo / demo123")
        else:
            print("User admin@arvion.demo already exists")

        # Park
        park = db.query(IndustrialPark).filter(IndustrialPark.authority_id == auth.id).first()
        if not park:
            park = IndustrialPark(
                authority_id=auth.id,
                name="MIDC Industrial Park Phase 1",
                location="Pune",
                state="Maharashtra",
                total_area=500000,
                number_of_projects=0,
            )
            db.add(park)
            db.commit()
            db.refresh(park)
            print(f"Created park: {park.name}")

        # Company
        company = db.query(Company).filter(Company.name == "Demo Industries Ltd").first()
        if not company:
            company = Company(
                name="Demo Industries Ltd",
                industry_type="Manufacturing",
                contact_person="John Doe",
                contact_email="contact@demoindustries.com",
                phone="+91 9876543210",
                headquarters_location="Mumbai",
            )
            db.add(company)
            db.commit()
            db.refresh(company)
            print(f"Created company: {company.name}")
        else:
            print(f"Using existing company: {company.name} ({company.id})")

        # Company user (for Company Portal demo)
        company_user = (
            db.query(CompanyUser).filter(CompanyUser.email == "company@arvion.demo").first()
        )
        if not company_user:
            company_user = CompanyUser(
                company_id=company.id,
                email="company@arvion.demo",
                hashed_password=get_password_hash("demo123"),
                full_name="Demo Company Admin",
                role="company_admin",
            )
            db.add(company_user)
            db.commit()
            db.refresh(company_user)
            print("Created company user: company@arvion.demo / demo123")
        else:
            print("Company user company@arvion.demo already exists")

        # Allocation + Project + Commitment + Milestones
        alloc = db.query(LandAllocation).filter(LandAllocation.park_id == park.id).first()
        if not alloc:
            alloc = LandAllocation(
                park_id=park.id,
                company_id=company.id,
                plot_number="A-101",
                land_area=10000,
                allocation_date=datetime(2024, 6, 1),
                project_name="Demo Manufacturing Unit",
            )
            db.add(alloc)
            db.commit()
            db.refresh(alloc)
            proj = Project(
                allocation_id=alloc.id,
                authority_id=auth.id,
                status="active",
                latitude=18.5204,
                longitude=73.8567,
            )
            db.add(proj)
            db.commit()
            db.refresh(proj)
            comm = ProjectCommitment(
                project_id=proj.id,
                investment_committed=500_00_00_000,  # 500 Cr
                jobs_committed=1000,
                construction_start_date=date(2025, 1, 1),
                production_start_date=date(2026, 12, 1),
            )
            db.add(comm)
            for name, planned in [
                ("Land possession", date(2024, 7, 1)),
                ("Construction start", date(2025, 1, 1)),
                ("Construction completion", date(2026, 6, 1)),
                ("Commercial production", date(2026, 12, 1)),
            ]:
                m = Milestone(project_id=proj.id, milestone_name=name, planned_date=planned, status="pending")
                db.add(m)
            # One sample alert
            alert = Alert(
                project_id=proj.id,
                alert_type="milestone_delayed",
                risk_level="medium",
                reason="Construction start milestone approaching deadline",
            )
            db.add(alert)
            db.commit()
            print("Created allocation, project, commitment, milestones, and sample alert")

        from app.services.demo_company_portal import ensure_company_portal_user_linked

        link_msg = ensure_company_portal_user_linked(db)
        if link_msg:
            print(link_msg)

        print("\nDone.")
        print("Authority login: admin@arvion.demo / demo123")
        print("Company login: company@arvion.demo / demo123")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
