import asyncio
from app.database import async_session_factory
from app.models.job import BackgroundJob
from sqlalchemy import select

async def main():
    async with async_session_factory() as session:
        result = await session.execute(
            select(BackgroundJob)
            .where(BackgroundJob.job_type == "sync_obsidian_vault")
            .order_by(BackgroundJob.created_at.desc())
            .limit(5)
        )
        jobs = result.scalars().all()
        for j in jobs:
            print(f"Job {j.id} - Status: {j.status} - Error: {j.error}")

if __name__ == "__main__":
    asyncio.run(main())
