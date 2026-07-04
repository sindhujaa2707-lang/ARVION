"""Save and resolve document files on disk or via remote URL."""
import os
import uuid as uuid_lib
from typing import Tuple

import httpx
from fastapi import UploadFile

UPLOADS_DIR = os.environ.get("ARVION_UPLOADS_DIR", "/app/uploads")


def save_upload(file: UploadFile) -> Tuple[str, str]:
    """Write upload to disk; returns (disk_path, original_filename)."""
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "")[1]
    stored_name = f"{uuid_lib.uuid4().hex}{ext}"
    disk_path = os.path.join(UPLOADS_DIR, stored_name)
    with open(disk_path, "wb") as out:
        out.write(file.file.read())
    return disk_path, file.filename or stored_name


def local_file_exists(path: str | None) -> bool:
    return bool(path) and os.path.isfile(path)


def is_remote_url(path: str | None) -> bool:
    if not path:
        return False
    lower = path.lower()
    return lower.startswith("http://") or lower.startswith("https://")


def fetch_remote_bytes(url: str) -> Tuple[bytes, str]:
    """Download remote document bytes; returns (content, content_type)."""
    with httpx.Client(follow_redirects=True, timeout=30.0) as client:
        response = client.get(url)
        response.raise_for_status()
        content_type = response.headers.get("content-type", "application/octet-stream")
        return response.content, content_type


def serve_document_download(file_url: str | None, filename: str):
    """Return a FileResponse or streaming Response for a stored document."""
    from fastapi import HTTPException
    from fastapi.responses import FileResponse, Response

    safe_name = filename or "document"
    if local_file_exists(file_url):
        return FileResponse(file_url, filename=safe_name)
    if is_remote_url(file_url):
        try:
            content, media_type = fetch_remote_bytes(file_url)
            return Response(
                content=content,
                media_type=media_type,
                headers={"Content-Disposition": f'attachment; filename="{safe_name}"'},
            )
        except Exception:
            raise HTTPException(status_code=404, detail="Could not fetch remote document")
    raise HTTPException(status_code=404, detail="File not found on server")
