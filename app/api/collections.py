import uuid
import logging

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_session
from app.models.collection import Collection, ArticleCollection
from app.models.article import Article

router = APIRouter(prefix="/api/collections", tags=["collections"])
logger = logging.getLogger(__name__)

MAX_NESTING_DEPTH = 3


# --- Schemas ---

class CollectionCreate(BaseModel):
    name: str
    description: str | None = None
    icon: str | None = None
    color: str | None = None
    parent_id: str | None = None


class CollectionUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    icon: str | None = None
    color: str | None = None
    parent_id: str | None = None
    position: int | None = None


class ArticlesAdd(BaseModel):
    article_ids: list[str]


class CollectionResponse(BaseModel):
    id: str
    name: str
    description: str | None
    icon: str | None
    color: str | None
    parent_id: str | None
    position: int
    article_count: int
    created_at: str
    updated_at: str


class CollectionArticleItem(BaseModel):
    id: str
    title: str
    summary: str | None
    topics: list[str]
    source: str
    added_at: str


# --- Helpers ---

async def _get_depth(session: AsyncSession, parent_id: uuid.UUID | None) -> int:
    depth = 0
    current = parent_id
    while current:
        result = await session.execute(select(Collection.parent_id).where(Collection.id == current))
        row = result.one_or_none()
        if not row:
            break
        current = row[0]
        depth += 1
        if depth > MAX_NESTING_DEPTH:
            break
    return depth


def _to_response(c: Collection, article_count: int = 0) -> CollectionResponse:
    return CollectionResponse(
        id=str(c.id),
        name=c.name,
        description=c.description,
        icon=c.icon,
        color=c.color,
        parent_id=str(c.parent_id) if c.parent_id else None,
        position=c.position,
        article_count=article_count,
        created_at=c.created_at.isoformat() if c.created_at else "",
        updated_at=c.updated_at.isoformat() if c.updated_at else "",
    )


# --- Endpoints ---

@router.post("", response_model=CollectionResponse, status_code=201)
async def create_collection(data: CollectionCreate, session: AsyncSession = Depends(get_session)):
    parent_uuid = None
    if data.parent_id:
        try:
            parent_uuid = uuid.UUID(data.parent_id)
        except ValueError:
            raise HTTPException(400, "Invalid parent_id")
        parent = await session.get(Collection, parent_uuid)
        if not parent:
            raise HTTPException(404, "Parent collection not found")
        depth = await _get_depth(session, parent_uuid)
        if depth >= MAX_NESTING_DEPTH - 1:
            raise HTTPException(400, f"Maximum nesting depth of {MAX_NESTING_DEPTH} exceeded")

    c = Collection(
        name=data.name,
        description=data.description,
        icon=data.icon,
        color=data.color,
        parent_id=parent_uuid,
    )
    session.add(c)
    await session.commit()
    await session.refresh(c)
    return _to_response(c)


@router.get("", response_model=list[CollectionResponse])
async def list_collections(
    parent_id: str | None = Query(None),
    session: AsyncSession = Depends(get_session),
):
    stmt = select(Collection)
    if parent_id:
        try:
            pid = uuid.UUID(parent_id)
        except ValueError:
            raise HTTPException(400, "Invalid parent_id")
        stmt = stmt.where(Collection.parent_id == pid)
    else:
        stmt = stmt.where(Collection.parent_id.is_(None))
    stmt = stmt.order_by(Collection.position, Collection.name)
    result = await session.execute(stmt)
    collections = result.scalars().all()

    # Get article counts
    responses = []
    for c in collections:
        count_stmt = select(func.count()).select_from(ArticleCollection).where(ArticleCollection.collection_id == c.id)
        count = (await session.execute(count_stmt)).scalar() or 0
        responses.append(_to_response(c, count))
    return responses


@router.get("/tree")
async def get_collection_tree(session: AsyncSession = Depends(get_session)):
    """Get all collections as a flat list (frontend builds tree from parent_id)."""
    stmt = select(Collection).order_by(Collection.position, Collection.name)
    result = await session.execute(stmt)
    collections = result.scalars().all()

    responses = []
    for c in collections:
        count_stmt = select(func.count()).select_from(ArticleCollection).where(ArticleCollection.collection_id == c.id)
        count = (await session.execute(count_stmt)).scalar() or 0
        responses.append(_to_response(c, count))
    return responses


@router.get("/{collection_id}", response_model=CollectionResponse)
async def get_collection(collection_id: str, session: AsyncSession = Depends(get_session)):
    try:
        uid = uuid.UUID(collection_id)
    except ValueError:
        raise HTTPException(400, "Invalid collection ID")
    c = await session.get(Collection, uid)
    if not c:
        raise HTTPException(404, "Collection not found")
    count_stmt = select(func.count()).select_from(ArticleCollection).where(ArticleCollection.collection_id == uid)
    count = (await session.execute(count_stmt)).scalar() or 0
    return _to_response(c, count)


@router.patch("/{collection_id}", response_model=CollectionResponse)
async def update_collection(collection_id: str, data: CollectionUpdate, session: AsyncSession = Depends(get_session)):
    try:
        uid = uuid.UUID(collection_id)
    except ValueError:
        raise HTTPException(400, "Invalid collection ID")
    c = await session.get(Collection, uid)
    if not c:
        raise HTTPException(404, "Collection not found")

    if data.name is not None:
        c.name = data.name
    if data.description is not None:
        c.description = data.description
    if data.icon is not None:
        c.icon = data.icon
    if data.color is not None:
        c.color = data.color
    if data.position is not None:
        c.position = data.position
    if data.parent_id is not None:
        if data.parent_id == "":
            c.parent_id = None
        else:
            try:
                pid = uuid.UUID(data.parent_id)
            except ValueError:
                raise HTTPException(400, "Invalid parent_id")
            if pid == uid:
                raise HTTPException(400, "Collection cannot be its own parent")
            depth = await _get_depth(session, pid)
            if depth >= MAX_NESTING_DEPTH - 1:
                raise HTTPException(400, f"Maximum nesting depth of {MAX_NESTING_DEPTH} exceeded")
            c.parent_id = pid

    session.add(c)
    await session.commit()
    await session.refresh(c)
    count_stmt = select(func.count()).select_from(ArticleCollection).where(ArticleCollection.collection_id == uid)
    count = (await session.execute(count_stmt)).scalar() or 0
    return _to_response(c, count)


@router.delete("/{collection_id}", status_code=204)
async def delete_collection(collection_id: str, session: AsyncSession = Depends(get_session)):
    try:
        uid = uuid.UUID(collection_id)
    except ValueError:
        raise HTTPException(400, "Invalid collection ID")
    c = await session.get(Collection, uid)
    if not c:
        raise HTTPException(404, "Collection not found")
    await session.delete(c)
    await session.commit()


@router.get("/{collection_id}/articles", response_model=list[CollectionArticleItem])
async def get_collection_articles(collection_id: str, session: AsyncSession = Depends(get_session)):
    try:
        uid = uuid.UUID(collection_id)
    except ValueError:
        raise HTTPException(400, "Invalid collection ID")
    stmt = (
        select(Article, ArticleCollection.added_at)
        .join(ArticleCollection, Article.id == ArticleCollection.article_id)
        .where(ArticleCollection.collection_id == uid)
        .order_by(ArticleCollection.position, ArticleCollection.added_at.desc())
    )
    rows = (await session.execute(stmt)).all()
    return [
        CollectionArticleItem(
            id=str(a.id), title=a.title, summary=a.summary,
            topics=a.topics or [], source=a.source,
            added_at=added_at.isoformat() if added_at else "",
        )
        for a, added_at in rows
    ]


@router.post("/{collection_id}/articles", status_code=201)
async def add_articles_to_collection(
    collection_id: str, data: ArticlesAdd, session: AsyncSession = Depends(get_session)
):
    try:
        cid = uuid.UUID(collection_id)
    except ValueError:
        raise HTTPException(400, "Invalid collection ID")
    c = await session.get(Collection, cid)
    if not c:
        raise HTTPException(404, "Collection not found")

    added = 0
    for aid_str in data.article_ids:
        try:
            aid = uuid.UUID(aid_str)
        except ValueError:
            continue
        # Check if already exists
        existing = await session.execute(
            select(ArticleCollection).where(
                ArticleCollection.article_id == aid,
                ArticleCollection.collection_id == cid,
            )
        )
        if existing.scalar_one_or_none():
            continue
        session.add(ArticleCollection(article_id=aid, collection_id=cid))
        added += 1
    await session.commit()
    return {"added": added}


@router.delete("/{collection_id}/articles/{article_id}", status_code=204)
async def remove_article_from_collection(
    collection_id: str, article_id: str, session: AsyncSession = Depends(get_session)
):
    try:
        cid = uuid.UUID(collection_id)
        aid = uuid.UUID(article_id)
    except ValueError:
        raise HTTPException(400, "Invalid ID")
    result = await session.execute(
        delete(ArticleCollection).where(
            ArticleCollection.article_id == aid,
            ArticleCollection.collection_id == cid,
        )
    )
    if result.rowcount == 0:
        raise HTTPException(404, "Article not in collection")
    await session.commit()


@router.get("/for-article/{article_id}")
async def get_collections_for_article(article_id: str, session: AsyncSession = Depends(get_session)):
    try:
        aid = uuid.UUID(article_id)
    except ValueError:
        raise HTTPException(400, "Invalid article ID")
    stmt = (
        select(Collection)
        .join(ArticleCollection, Collection.id == ArticleCollection.collection_id)
        .where(ArticleCollection.article_id == aid)
        .order_by(Collection.name)
    )
    result = await session.execute(stmt)
    collections = result.scalars().all()
    return [_to_response(c) for c in collections]
