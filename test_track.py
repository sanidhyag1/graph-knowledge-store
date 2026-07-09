import asyncio
from app.database import async_session_factory
from app.models.obsidian_tracked_file import ObsidianTrackedFile
from app.models.article import Article
from sqlalchemy import select

async def main():
    async with async_session_factory() as session:
        result = await session.execute(select(ObsidianTrackedFile).where(ObsidianTrackedFile.relative_path.like("%Test%")))
        files = result.scalars().all()
        print(f"Test files tracked: {len(files)}")
        for f in files:
            print(f"- {f.relative_path}")

        result2 = await session.execute(select(Article).where(Article.source == "obsidian"))
        articles = result2.scalars().all()
        print(f"Total obsidian articles: {len(articles)}")

if __name__ == "__main__":
    asyncio.run(main())
