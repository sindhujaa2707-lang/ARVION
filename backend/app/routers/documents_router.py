"""Document upload and AI extraction API."""
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File, Form
from sqlalchemy.orm import Session

from app.database import get_db
from app.auth import get_current_user_authority, get_user_for_document_download
from app.models import Project, Document
from app.models.authority import AuthorityUser
from app.schemas.document import DocumentCreate, DocumentResponse
from app.services.document_intelligence import extract_and_store
from app.services.document_storage import save_upload, serve_document_download
from app.models import LandAllocation

router = APIRouter(prefix="/documents", tags=["documents"])


def _ensure_scope(db: Session, user: AuthorityUser, project_id: UUID):
    p = db.query(Project).filter(Project.id == project_id).first()
    if not p or str(p.authority_id) != str(user.authority_id):
        raise HTTPException(status_code=403, detail="Not allowed")


@router.post("", response_model=DocumentResponse)
def create_document(
    body: DocumentCreate,
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(db, user, body.project_id)
    doc = Document(
        project_id=body.project_id,
        document_type=body.document_type,
        file_url=body.file_url,
        file_name=body.file_name,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    extract_and_store(db, doc.id, body.project_id, body.file_url)
    db.refresh(doc)
    return doc


@router.get("", response_model=list[DocumentResponse])
def list_documents(
    project_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(db, user, project_id)
    return db.query(Document).filter(Document.project_id == project_id).all()


@router.get("/by-authority", response_model=list[DocumentResponse])
def list_documents_by_authority(
    authority_id: UUID = Query(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    if str(user.authority_id) != str(authority_id):
        raise HTTPException(status_code=403, detail="Not allowed")
    return (
        db.query(Document)
        .join(Project)
        .filter(Project.authority_id == authority_id)
        .order_by(Document.upload_date.desc())
        .limit(200)
        .all()
    )


@router.post("/upload", response_model=DocumentResponse)
def upload_document(
    project_id: UUID = Form(...),
    document_type: str = Form("report"),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: AuthorityUser = Depends(get_current_user_authority),
):
    _ensure_scope(db, user, project_id)
    disk_path, original_name = save_upload(file)

    doc = Document(
        project_id=project_id,
        document_type=document_type,
        file_url=disk_path,
        file_name=original_name,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    extract_and_store(db, doc.id, project_id, disk_path)
    db.refresh(doc)
    return doc


@router.get("/{document_id}/download")
def download_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    auth=Depends(get_user_for_document_download),
):
    doc = db.query(Document).filter(Document.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    user_type, user = auth
    if user_type == "authority":
        _ensure_scope(db, user, doc.project_id)
    else:
        proj = db.query(Project).filter(Project.id == doc.project_id).first()
        if not proj:
            raise HTTPException(status_code=404, detail="Project not found")
        alloc = db.query(LandAllocation).filter(LandAllocation.id == proj.allocation_id).first()
        if not alloc or str(alloc.company_id) != str(user.company_id):
            raise HTTPException(status_code=403, detail="Not allowed")
    return serve_document_download(doc.file_url, doc.file_name or "document")
