"""
Synthetic data generator for Arvion.
Populates the database with realistic industrial development data for intelligence analytics.

Run from backend directory: python scripts/generate_demo_data.py
"""
import random
import sys
from pathlib import Path
from datetime import date, datetime, timedelta
from decimal import Decimal

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import insert
from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import (
    Authority,
    IndustrialPark,
    Company,
    LandAllocation,
    Project,
    ProjectCommitment,
    Milestone,
    ProjectUpdate,
    Inspection,
    Alert,
    ProjectRiskHistory,
)
from app.models.authority import AuthorityUserRole, SubscriptionPlan
from app.models.contractor import Contractor, project_contractors

# Constants
NUM_PARKS = 10
NUM_COMPANIES = 50
NUM_PROJECTS = 200
NUM_CONTRACTORS = 100
SECTORS = ["electronics", "pharma", "textiles", "food processing", "EV manufacturing"]
MILESTONE_NAMES = [
    "Land possession",
    "Construction start",
    "Foundation complete",
    "Structure complete",
    "Machinery installation",
    "Trial production",
    "Commercial production",
]
INSPECTION_STATUSES = ["scheduled", "completed", "completed", "completed", "cancelled"]
INSPECTION_FINDINGS = [None, None, "Minor observations", "Compliant", "Non-compliant - follow up required"]
ALERT_TYPES = ["milestone_delayed", "investment_low", "hiring_gap"]
RISK_LEVELS = ["low", "medium", "high"]
CONTRACTOR_ROLES = ["construction", "machinery", "electrical", "civil", "MEP"]

STATES = ["Maharashtra", "Gujarat", "Tamil Nadu", "Karnataka", "Telangana"]

# Real-world inspired (but safe-to-use) naming pools for demo UI (display only).
PARK_NAME_POOL = {
    "Maharashtra": [
        "MIDC Pune Industrial Estate",
        "MIDC Chakan Industrial Area",
        "MIDC Aurangabad Industrial Zone",
        "MIDC Nashik Industrial Estate",
    ],
    "Gujarat": [
        "GIDC Sanand Industrial Estate",
        "GIDC Vapi Industrial Estate",
        "GIDC Dahej PCPIR",
        "GIDC Ankleshwar Industrial Estate",
    ],
    "Tamil Nadu": [
        "SIPCOT Sriperumbudur Industrial Park",
        "SIPCOT Hosur Industrial Complex",
        "SIPCOT Oragadam Industrial Corridor",
        "SIPCOT Ranipet Industrial Estate",
    ],
    "Karnataka": [
        "KIADB Aerospace Park (Devanahalli)",
        "KIADB Vasantha Narasapura Industrial Area",
        "KIADB Narsapura Industrial Area",
        "KIADB Tumakuru Industrial Node",
    ],
    "Telangana": [
        "Genome Valley (Hyderabad)",
        "Hyderabad Pharma City",
        "Fab City (Hyderabad)",
        "Warangal Industrial Park",
    ],
}

SECTOR_COMPANY_NAME_POOL = {
    "electronics": [
        "Aster Semicon Pvt Ltd",
        "Prism Electronics India Ltd",
        "Orion Circuits & Devices",
        "Nova Embedded Systems",
        "Vertex Components India",
        "Saffron Opto-Electronics",
        "BlueRiver Electronics",
        "Krypton Displays & Modules",
        "Zenith IoT Solutions",
        "Indus Microelectronics",
    ],
    "pharma": [
        "Suryam Pharma Ltd",
        "Trident Biologics",
        "Aegis Lifesciences",
        "Crescent Therapeutics",
        "Meridian Formulations",
        "Veda BioLabs",
        "Nila Remedies",
        "Helix API & Intermediates",
        "Aurora Healthcare",
        "Sapphire Generics",
    ],
    "textiles": [
        "Shree Looms & Textiles",
        "Kaveri Fabrics Ltd",
        "Lotus Spinning Mills",
        "Sundaram Weaves",
        "Narmada Textiles",
        "Indigo Apparel Manufacturing",
        "Pravah Technical Textiles",
        "Ganga Knitwear",
        "Saffron Garments Export",
        "Vardhan Fibers",
    ],
    "food processing": [
        "Harvest Valley Foods",
        "Sunrise Agro Processing",
        "GreenField Foods India",
        "Coastal Seafoods & Cold Chain",
        "PureGrain Milling Co",
        "SpiceRoute Foods",
        "CitrusFresh Beverages",
        "Himalayan Dairy Products",
        "Riverine Packaged Foods",
        "GoldenCrust Bakery & Snacks",
    ],
    "EV manufacturing": [
        "IonDrive Mobility",
        "VoltEdge EV Systems",
        "Eon Motors India",
        "GreenTorque Mobility",
        "ArcBattery Technologies",
        "NeoCharge Powertrains",
        "UrbanE-Ride Vehicles",
        "Prana Electric Mobility",
        "BluePeak Energy Storage",
        "TorqueWorks EV Components",
    ],
}

CONTACT_FIRST_NAMES = [
    "Aarav",
    "Vivaan",
    "Aditya",
    "Arjun",
    "Vihaan",
    "Sai",
    "Reyansh",
    "Ishaan",
    "Kabir",
    "Krishna",
    "Aanya",
    "Diya",
    "Isha",
    "Ananya",
    "Kavya",
    "Meera",
    "Riya",
    "Sara",
    "Nisha",
    "Priya",
]
CONTACT_LAST_NAMES = [
    "Sharma",
    "Patel",
    "Iyer",
    "Reddy",
    "Nair",
    "Gupta",
    "Mehta",
    "Khan",
    "Das",
    "Joshi",
    "Verma",
    "Singh",
    "Kulkarni",
    "Chopra",
    "Bose",
    "Jain",
    "Shetty",
    "Gowda",
    "Rao",
    "Chatterjee",
]

PROJECT_UNIT_SUFFIX = {
    "electronics": [
        "PCB Assembly Plant",
        "Semiconductor Packaging Unit",
        "Electronics Manufacturing Facility",
        "Display Module Plant",
    ],
    "pharma": [
        "API Manufacturing Block",
        "Formulation Plant",
        "Biologics Facility",
        "Sterile Injectables Unit",
    ],
    "textiles": [
        "Spinning & Weaving Unit",
        "Garment Manufacturing Facility",
        "Technical Textiles Plant",
        "Dyeing & Finishing Unit",
    ],
    "food processing": [
        "Cold Storage & Processing Plant",
        "Agro Processing Unit",
        "Beverage Bottling Plant",
        "Packaged Foods Facility",
    ],
    "EV manufacturing": [
        "Battery Pack Assembly Plant",
        "EV Powertrain Unit",
        "Charging Infrastructure Hub",
        "Electric Vehicle Assembly Line",
    ],
}

CONTRACTOR_NAME_POOL = [
    "Larsen & Toubro Construction",
    "Shapoorji Pallonji Engineering",
    "Tata Projects",
    "Kalpataru Projects",
    "KEC International",
    "NCC Limited",
    "Afcons Infrastructure",
    "JMC Projects",
    "HCC (Hindustan Construction Co.)",
    "Punj Lloyd",
    "Simplex Infrastructures",
    "IRB Infrastructure",
]


def _cycle_pick(pool: list[str], idx: int) -> str:
    return pool[idx % len(pool)]


def _pick_contact(i: int) -> tuple[str, str]:
    first = _cycle_pick(CONTACT_FIRST_NAMES, i)
    last = _cycle_pick(CONTACT_LAST_NAMES, i * 7 + 3)
    return f"{first} {last}", f"{first.lower()}.{last.lower()}"


def realistic_project_name(company_name: str, sector: str, idx: int, park_location: str | None = None) -> str:
    """Human-readable project title for UI lists (company + facility type + optional location)."""
    suffix = _cycle_pick(PROJECT_UNIT_SUFFIX.get(sector, ["Manufacturing Unit"]), idx)
    if park_location:
        loc = park_location.split(",")[0].strip()
        return f"{company_name} — {suffix} ({loc})"
    return f"{company_name} — {suffix}"


def get_or_create_authority(db: Session) -> Authority:
    auth = db.query(Authority).first()
    if not auth:
        auth = Authority(
            name="State Industrial Development Authority",
            state="Maharashtra",
            country="India",
            subscription_plan=SubscriptionPlan.ENTERPRISE,
        )
        db.add(auth)
        db.commit()
        db.refresh(auth)
        print("Created authority: State Industrial Development Authority")
    else:
        print(f"Using existing authority: {auth.name} ({auth.id})")
    return auth


def create_parks(db: Session, authority_id) -> list:
    """
    Create or update parks using realistic names.
    Keeps the same amount of data; if parks already exist, they are renamed in-place.
    """
    parks = (
        db.query(IndustrialPark)
        .filter(IndustrialPark.authority_id == authority_id)
        .order_by(IndustrialPark.id)
        .all()
    )

    target = max(NUM_PARKS, len(parks))
    while len(parks) < target:
        state = _cycle_pick(STATES, len(parks))
        park = IndustrialPark(
            authority_id=authority_id,
            name="(pending name)",
            location="(pending location)",
            state=state,
            total_area=Decimal(str(round(random.uniform(100000, 800000), 2))),
            number_of_projects=0,
        )
        db.add(park)
        db.flush()
        parks.append(park)

    for i, park in enumerate(parks[:target]):
        state = park.state or _cycle_pick(STATES, i)
        pool = PARK_NAME_POOL.get(state) or sum(PARK_NAME_POOL.values(), [])
        park.name = _cycle_pick(pool, i)
        park.location = f"{random.choice(['Phase I', 'Phase II', 'Sector A', 'Sector B', 'Node 1', 'Node 2'])}, {state}"
        park.state = state

    db.commit()
    for p in parks[:target]:
        db.refresh(p)
    print(f"Created/updated {target} parks")
    return parks[:target]


def create_companies(db: Session) -> list:
    """
    Create or update companies using realistic names.
    Keeps the same amount of data; if companies already exist, they are renamed in-place.
    """
    companies = db.query(Company).order_by(Company.id).all()

    target = max(NUM_COMPANIES, len(companies))
    while len(companies) < target:
        c = Company(
            name="(pending name)",
            industry_type=random.choice(SECTORS),
            contact_person="(pending contact)",
            contact_email="pending@example.com",
            phone=f"+91 {random.randint(7000000000, 9999999999)}",
            headquarters_location=random.choice(
                ["Mumbai", "Pune", "Chennai", "Bengaluru", "Hyderabad", "Ahmedabad"]
            ),
        )
        db.add(c)
        db.flush()
        companies.append(c)

    for i, c in enumerate(companies[:target]):
        sector = random.choice(SECTORS)
        c.industry_type = sector
        pool = SECTOR_COMPANY_NAME_POOL.get(sector, [])
        base = _cycle_pick(pool or [f"{sector.title()} Industries"], i)
        c.name = f"{base} {i+1}" if pool and i >= len(pool) else base
        contact_name, local_part = _pick_contact(i)
        c.contact_person = contact_name
        domain = (
            c.name.lower()
            .replace("&", "and")
            .replace("(", "")
            .replace(")", "")
            .replace(" ", "")
            .replace(".", "")
        )
        c.contact_email = f"{local_part}@{domain[:40]}.com"
        c.phone = f"+91 {random.randint(7000000000, 9999999999)}"
        c.headquarters_location = random.choice(
            ["Mumbai", "Pune", "Chennai", "Bengaluru", "Hyderabad", "Ahmedabad", "Surat", "Coimbatore"]
        )

    db.commit()
    for c in companies[:target]:
        db.refresh(c)
    print(f"Created/updated {target} companies")
    return companies[:target]


def create_contractors(db: Session) -> list:
    """Create or update contractors using realistic names (update in-place if they exist)."""
    contractors = db.query(Contractor).order_by(Contractor.id).all()

    target = max(NUM_CONTRACTORS, len(contractors))
    while len(contractors) < target:
        c = Contractor(name="(pending name)", registration_id=None)
        db.add(c)
        db.flush()
        contractors.append(c)

    for i, c in enumerate(contractors[:target]):
        base = _cycle_pick(CONTRACTOR_NAME_POOL, i)
        c.name = f"{base} - Industrial Projects {i+1}" if i >= len(CONTRACTOR_NAME_POOL) else base
        c.registration_id = f"REG-{1000 + i}" if random.random() > 0.15 else None

    db.commit()
    for c in contractors[:target]:
        db.refresh(c)
    print(f"Created/updated {target} contractors")
    return contractors[:target]


def create_projects_with_allocations(
    db: Session,
    authority_id,
    parks: list,
    companies: list,
    contractors: list,
) -> list:
    projects = []
    base_date = date.today() - timedelta(days=730)
    project_count = 0
    # ~30% of projects will have delays (overdue milestones)
    delay_project_ids = set(random.sample(range(NUM_PROJECTS), k=int(NUM_PROJECTS * 0.3)))

    for i in range(NUM_PROJECTS):
        park = random.choice(parks)
        company = random.choice(companies)
        project_count += 1
        alloc = LandAllocation(
            park_id=park.id,
            company_id=company.id,
            plot_number=f"P-{park.id.hex[:6].upper()}-{project_count}",
            land_area=Decimal(str(round(random.uniform(5000, 50000), 2))),
            allocation_date=datetime(base_date.year, base_date.month, 1) + timedelta(days=random.randint(0, 400)),
            project_name=realistic_project_name(
                company.name, company.industry_type or random.choice(SECTORS), project_count, park.location
            ),
        )
        db.add(alloc)
        db.flush()
        proj = Project(
            allocation_id=alloc.id,
            authority_id=authority_id,
            status="active",
            latitude=Decimal(str(round(random.uniform(8.0, 23.0), 5))) if random.random() > 0.5 else None,
            longitude=Decimal(str(round(random.uniform(72.0, 88.0), 5))) if random.random() > 0.5 else None,
        )
        db.add(proj)
        db.flush()
        projects.append((proj, company, park, i in delay_project_ids))
    db.commit()
    for p, _, _, _ in projects:
        db.refresh(p)
    print(f"Created {NUM_PROJECTS} projects (allocations + projects)")

    # Commitments, milestones, updates, inspections, contractors, risk/alerts
    for proj, company, park, is_delayed in projects:
        inv_committed = Decimal(str(round(random.uniform(10, 500) * 1e7, 2)))
        jobs_committed = random.randint(50, 2000)
        construction_start = base_date + timedelta(days=random.randint(0, 200))
        construction_end = construction_start + timedelta(days=random.randint(365, 730))
        production_start = construction_end + timedelta(days=random.randint(60, 180))

        comm = ProjectCommitment(
            project_id=proj.id,
            investment_committed=inv_committed,
            jobs_committed=jobs_committed,
            construction_start_date=construction_start,
            construction_completion_date=construction_end,
            production_start_date=production_start,
        )
        db.add(comm)

        # Milestones: 4-8 per project, some delayed for ~30% of projects
        num_milestones = random.randint(4, 8)
        chosen = random.sample(MILESTONE_NAMES, min(num_milestones, len(MILESTONE_NAMES)))
        if len(chosen) < num_milestones:
            chosen += random.choices(MILESTONE_NAMES, k=num_milestones - len(chosen))
        for j, name in enumerate(chosen[:num_milestones]):
            planned = construction_start + timedelta(days=random.randint(30 + j * 90, 120 + j * 90))
            if is_delayed and random.random() > 0.5:
                actual_date = None
                status = "overdue" if date.today() > planned else "delayed"
            else:
                actual_date = planned + timedelta(days=random.randint(-14, 30))
                status = "completed"
            db.add(Milestone(
                project_id=proj.id,
                milestone_name=name,
                planned_date=planned,
                actual_date=actual_date,
                status=status,
            ))

        # Investment 40-100%, employment 30-100%
        inv_realization = random.uniform(0.4, 1.0)
        job_realization = random.uniform(0.3, 1.0)
        inv_spent = round(float(inv_committed) * inv_realization, 2)
        employees_hired = int(jobs_committed * job_realization)
        num_updates = random.randint(2, 8)
        for k in range(num_updates):
            upd_date = construction_start + timedelta(days=random.randint(60, min(600, (date.today() - construction_start).days or 365)))
            if upd_date > date.today():
                upd_date = datetime.combine(date.today(), datetime.min.time()) - timedelta(days=random.randint(1, 90))
            db.add(ProjectUpdate(
                project_id=proj.id,
                update_date=upd_date,
                construction_progress_percent=Decimal(str(round(random.uniform(10, 95), 2))),
                investment_spent=Decimal(str(max(0, round(inv_spent * (k + 1) / num_updates + random.uniform(-5, 5), 2)))),
                employees_hired=max(0, min(employees_hired, int(employees_hired * (k + 1) / num_updates) + random.randint(-10, 10))),
                comments=f"Progress update {k+1}",
                submitted_by=company.contact_person,
            ))

        # Inspections: 0-3 per project, random compliance
        for _ in range(random.randint(0, 3)):
            insp_status = random.choice(INSPECTION_STATUSES)
            db.add(Inspection(
                project_id=proj.id,
                inspector_id=None,
                inspection_date=construction_start + timedelta(days=random.randint(100, 500)),
                inspection_status=insp_status,
                findings=random.choice(INSPECTION_FINDINGS) if insp_status == "completed" else None,
                report_document_url=f"https://reports.example.com/insp-{proj.id.hex[:8]}" if insp_status == "completed" else None,
            ))

        # Assign 1-4 contractors per project
        for c in random.sample(contractors, k=random.randint(1, min(4, len(contractors)))):
            db.execute(
                insert(project_contractors).values(
                    project_id=proj.id,
                    contractor_id=c.id,
                    role=random.choice(CONTRACTOR_ROLES),
                )
            )

        # Risk history and alerts for delayed / low realization
        if is_delayed or inv_realization < 0.5 or job_realization < 0.5:
            risk_score = round(random.uniform(55, 95), 2)
            risk_level = "high" if risk_score >= 70 else "medium"
        else:
            risk_score = round(random.uniform(15, 55), 2)
            risk_level = "low" if risk_score < 40 else "medium"
        db.add(ProjectRiskHistory(
            project_id=proj.id,
            risk_score=Decimal(str(risk_score)),
            risk_level=risk_level,
            calculated_at=datetime.utcnow() - timedelta(days=random.randint(0, 30)),
        ))
        if risk_score >= 70 or is_delayed:
            db.add(Alert(
                project_id=proj.id,
                alert_type=random.choice(ALERT_TYPES),
                risk_level=risk_level,
                reason="Generated for demo: delay or risk threshold",
                is_acknowledged="false",
            ))

    db.commit()
    print("Attached commitments, milestones, updates, inspections, contractors, risk history, and alerts")
    return projects


def main():
    print("Arvion demo data generator")
    print("-" * 40)
    db = SessionLocal()
    try:
        authority = get_or_create_authority(db)
        parks = create_parks(db, authority.id)
        companies = create_companies(db)
        contractors = create_contractors(db)
        existing_projects = db.query(Project).filter(Project.authority_id == authority.id).count()
        if existing_projects >= NUM_PROJECTS:
            print(
                f"Found {existing_projects} existing projects for this authority; "
                "keeping the same amount of data and only updating names."
            )
        else:
            create_projects_with_allocations(db, authority.id, parks, companies, contractors)
        # Align allocation.project_name with renamed companies (keep counts same, improve readability).
        try:
            allocations = (
                db.query(LandAllocation)
                .join(Project, Project.allocation_id == LandAllocation.id)
                .filter(Project.authority_id == authority.id)
                .order_by(LandAllocation.id)
                .all()
            )
            company_by_id = {str(c.id): c for c in companies}
            park_by_id = {str(p.id): p for p in parks}
            for idx, alloc in enumerate(allocations, start=1):
                company = company_by_id.get(str(alloc.company_id))
                park = park_by_id.get(str(alloc.park_id))
                cname = company.name if company else "Industrial Unit"
                sector = (company.industry_type if company else None) or random.choice(SECTORS)
                loc = park.location if park else None
                alloc.project_name = realistic_project_name(cname, sector, idx, loc)
            db.commit()
            print(f"Updated {len(allocations)} project names")
        except Exception:
            db.rollback()
        from app.services.demo_company_portal import ensure_company_portal_user_linked

        link_msg = ensure_company_portal_user_linked(db)
        if link_msg:
            print(link_msg)
        print("-" * 40)
        print("Done. Intelligence endpoints will now return meaningful analytics.")
    except Exception as e:
        db.rollback()
        print(f"Error: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
