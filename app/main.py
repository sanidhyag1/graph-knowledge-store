from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import router
from app.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):

    # Create uploads directory
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)

    # Start Obsidian sync scheduler
    from app.services.obsidian_sync import start_scheduler, stop_scheduler
    start_scheduler()

    # Start background job worker queue
    from app.services.job_worker import start_worker, stop_worker
    start_worker()

    yield

    stop_worker()
    stop_scheduler()



app = FastAPI(title="Graph Knowledge Store", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)


@app.get("/api/health")
async def health():
    from sqlalchemy import text
    from app.database import async_session_factory
    db_ok = False
    try:
        async with async_session_factory() as session:
            await session.execute(text("SELECT 1"))
            db_ok = True
    except Exception:
        pass
    return {"status": "ok" if db_ok else "degraded", "database": "connected" if db_ok else "unreachable"}
