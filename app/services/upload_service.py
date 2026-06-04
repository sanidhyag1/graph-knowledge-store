import uuid
from pathlib import Path

from fastapi import UploadFile

from app.config import settings


def _upload_dir() -> Path:
    p = Path(settings.upload_dir)
    p.mkdir(parents=True, exist_ok=True)
    return p


async def save_upload(file: UploadFile) -> str:
    """Save uploaded file and return the URL path."""
    ext = Path(file.filename or "image.png").suffix.lower()
    allowed = {".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp", ".ico"}
    if ext not in allowed:
        raise ValueError(f"File type {ext} not allowed")

    max_size = settings.max_upload_size_mb * 1024 * 1024
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = _upload_dir() / filename

    # Read with size limit to prevent memory exhaustion
    chunks = []
    total = 0
    while True:
        chunk = await file.read(8192)
        if not chunk:
            break
        total += len(chunk)
        if total > max_size:
            raise ValueError(f"File exceeds maximum size of {settings.max_upload_size_mb}MB")
        chunks.append(chunk)

    dest.write_bytes(b"".join(chunks))

    return f"/api/uploads/{filename}"


def get_upload_path(filename: str) -> Path:
    """Get absolute path for an uploaded file."""
    path = _upload_dir() / filename
    # Path traversal prevention
    try:
        path.resolve().relative_to(_upload_dir().resolve())
    except ValueError:
        raise ValueError("Invalid filename")
    if not path.exists():
        raise FileNotFoundError(f"File not found: {filename}")
    return path
