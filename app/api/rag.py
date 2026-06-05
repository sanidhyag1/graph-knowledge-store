import json

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.responses import StreamingResponse

from app.database import get_session
from app.services import rag_service

router = APIRouter(prefix="/api/rag", tags=["rag"])


class AskRequest(BaseModel):
    query: str
    session_id: str | None = None


class AskResponse(BaseModel):
    answer: str
    sources: list[dict]


class SessionRenameRequest(BaseModel):
    title: str


class SessionFolderRequest(BaseModel):
    folder_id: str | None = None


class FolderCreate(BaseModel):
    name: str


class FolderResponse(BaseModel):
    id: str
    name: str
    position: int
    created_at: str


class SessionResponse(BaseModel):
    id: str
    title: str
    is_starred: bool
    folder_id: str | None
    created_at: str
    updated_at: str


class MessageResponse(BaseModel):
    id: str
    role: str
    content: str
    sources: list[dict] | None = None
    created_at: str


@router.post("/ask", response_model=AskResponse)
async def ask(req: AskRequest, session: AsyncSession = Depends(get_session)):
    if not req.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty")
    return await rag_service.ask(session, req.query, req.session_id)


@router.post("/ask/stream")
async def ask_stream(req: AskRequest, session: AsyncSession = Depends(get_session)):
    if not req.query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty")

    articles, history = await rag_service.prepare_ask(session, req.query, req.session_id)

    if not articles:
        no_results_msg = "I couldn't find any relevant articles in your knowledge base to answer this question. Try adding more articles on this topic."
        sources = []

        async def _no_results():
            yield f"data: {json.dumps({'type': 'chunk', 'content': no_results_msg})}\n\n"
            yield f"data: {json.dumps({'type': 'sources', 'sources': sources})}\n\n"
            yield "data: [DONE]\n\n"

        return StreamingResponse(_no_results(), media_type="text/event-stream")

    from app.database import async_session_factory
    saved_session_id = req.session_id
    saved_query = req.query
    saved_sources = [{"id": a["id"], "title": a["title"], "score": round(a["score"], 3)} for a in articles]

    async def _stream():
        import asyncio
        import queue
        import threading

        q: queue.Queue = queue.Queue()

        def _producer():
            try:
                for chunk in rag_service.generate_answer_stream(saved_query, articles, history):
                    q.put(chunk)
            except Exception as e:
                q.put(e)
            finally:
                q.put(None)

        thread = threading.Thread(target=_producer)
        thread.start()

        full_answer = ""
        loop = asyncio.get_event_loop()
        while True:
            chunk = await loop.run_in_executor(None, q.get)
            if chunk is None:
                break
            if isinstance(chunk, Exception):
                yield f"data: {json.dumps({'type': 'error', 'content': str(chunk)})}\n\n"
                yield "data: [DONE]\n\n"
                return
            full_answer += chunk
            yield f"data: {json.dumps({'type': 'chunk', 'content': chunk})}\n\n"

        yield f"data: {json.dumps({'type': 'sources', 'sources': saved_sources})}\n\n"
        yield "data: [DONE]\n\n"

        if saved_session_id:
            async with async_session_factory() as db:
                await rag_service.save_messages(db, saved_session_id, saved_query, full_answer, saved_sources)

    return StreamingResponse(_stream(), media_type="text/event-stream")


@router.post("/sessions", response_model=SessionResponse)
async def create_session(session: AsyncSession = Depends(get_session)):
    cs = await rag_service.create_session(session)
    return _session_to_response(cs)


@router.get("/sessions", response_model=list[SessionResponse])
async def list_sessions(
    limit: int = Query(50, ge=1, le=100),
    search: str | None = Query(None),
    session: AsyncSession = Depends(get_session),
):
    sessions = await rag_service.list_sessions(session, limit, search=search)
    return [_session_to_response(s) for s in sessions]


@router.get("/sessions/{session_id}/messages", response_model=list[MessageResponse])
async def get_messages(session_id: str, session: AsyncSession = Depends(get_session)):
    messages = await rag_service.get_messages(session, session_id)
    return [
        MessageResponse(
            id=str(m.id),
            role=m.role,
            content=m.content,
            sources=m.sources,
            created_at=m.created_at.isoformat() if m.created_at else "",
        )
        for m in messages
    ]


@router.delete("/sessions/{session_id}", status_code=204)
async def delete_session(session_id: str, session: AsyncSession = Depends(get_session)):
    deleted = await rag_service.delete_session(session, session_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Session not found")


@router.patch("/sessions/{session_id}", response_model=SessionResponse)
async def rename_session(
    session_id: str, data: SessionRenameRequest, session: AsyncSession = Depends(get_session)
):
    cs = await rag_service.rename_session(session, session_id, data.title)
    if not cs:
        raise HTTPException(status_code=404, detail="Session not found")
    return _session_to_response(cs)


@router.post("/sessions/{session_id}/star", response_model=SessionResponse)
async def toggle_star(
    session_id: str, session: AsyncSession = Depends(get_session)
):
    cs = await rag_service.toggle_star(session, session_id)
    if not cs:
        raise HTTPException(status_code=404, detail="Session not found")
    return _session_to_response(cs)


@router.patch("/sessions/{session_id}/folder", response_model=SessionResponse)
async def set_session_folder(
    session_id: str, data: SessionFolderRequest, session: AsyncSession = Depends(get_session)
):
    cs = await rag_service.set_folder(session, session_id, data.folder_id)
    if not cs:
        raise HTTPException(status_code=404, detail="Session not found")
    return _session_to_response(cs)


# --- Chat Folders ---

@router.post("/folders", response_model=FolderResponse, status_code=201)
async def create_folder(data: FolderCreate, session: AsyncSession = Depends(get_session)):
    folder = await rag_service.create_folder(session, data.name)
    return FolderResponse(
        id=str(folder.id), name=folder.name,
        position=folder.position,
        created_at=folder.created_at.isoformat() if folder.created_at else "",
    )


@router.get("/folders", response_model=list[FolderResponse])
async def list_folders(session: AsyncSession = Depends(get_session)):
    folders = await rag_service.list_folders(session)
    return [
        FolderResponse(
            id=str(f.id), name=f.name, position=f.position,
            created_at=f.created_at.isoformat() if f.created_at else "",
        )
        for f in folders
    ]


@router.patch("/folders/{folder_id}", response_model=FolderResponse)
async def rename_folder(
    folder_id: str, data: FolderCreate, session: AsyncSession = Depends(get_session)
):
    folder = await rag_service.rename_folder(session, folder_id, data.name)
    if not folder:
        raise HTTPException(status_code=404, detail="Folder not found")
    return FolderResponse(
        id=str(folder.id), name=folder.name, position=folder.position,
        created_at=folder.created_at.isoformat() if folder.created_at else "",
    )


@router.delete("/folders/{folder_id}", status_code=204)
async def delete_folder(folder_id: str, session: AsyncSession = Depends(get_session)):
    deleted = await rag_service.delete_folder(session, folder_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Folder not found")


def _session_to_response(cs) -> SessionResponse:
    return SessionResponse(
        id=str(cs.id),
        title=cs.title,
        is_starred=cs.is_starred,
        folder_id=str(cs.folder_id) if cs.folder_id else None,
        created_at=cs.created_at.isoformat() if cs.created_at else "",
        updated_at=cs.updated_at.isoformat() if cs.updated_at else "",
    )
