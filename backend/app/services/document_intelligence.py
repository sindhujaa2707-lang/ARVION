"""Document intelligence: extract commitments and store in document_extractions."""
from uuid import UUID
from sqlalchemy.orm import Session
import httpx

from app.models import DocumentExtraction
from app.config import get_settings

settings = get_settings()


def extract_and_store(db: Session, document_id: UUID, project_id: UUID, file_url: str):
    """Call AI extract endpoint and store result in document_extractions; update Document if needed."""
    extracted_commitments = None
    compliance_flags = None
    try:
        with httpx.Client() as client:
            r = client.post(
                f"{settings.AI_SERVICE_URL}/extract",
                json={"document_id": str(document_id), "file_url": file_url},
                timeout=30.0,
            )
            if r.status_code == 200:
                data = r.json()
                extracted_commitments = data.get("extracted_commitments")
                compliance_flags = data.get("compliance_flags")
                if isinstance(compliance_flags, list):
                    compliance_flags = {}
    except Exception:
        pass
    ext = DocumentExtraction(
        document_id=document_id,
        project_id=project_id,
        extracted_commitments=extracted_commitments,
        compliance_flags=compliance_flags,
    )
    db.add(ext)
    db.commit()
    # Optionally update Document model for backward compatibility
    from app.models import Document
    doc = db.query(Document).filter(Document.id == document_id).first()
    if doc:
        doc.extracted_commitments = extracted_commitments
        doc.compliance_flags = compliance_flags
        db.commit()
    return ext
