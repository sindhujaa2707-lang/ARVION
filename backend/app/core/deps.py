"""Shared dependencies: pagination, etc."""
from typing import Optional
from fastapi import Query


def pagination_params(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
) -> tuple[int, int]:
    """Return (skip, limit) for DB query."""
    return (page - 1) * page_size, page_size


def optional_pagination(
    page: Optional[int] = Query(None, ge=1),
    page_size: Optional[int] = Query(None, ge=1, le=100),
) -> Optional[tuple[int, int]]:
    """Return (skip, limit) or None if pagination not requested."""
    if page is not None and page_size is not None:
        return (page - 1) * page_size, page_size
    return None
