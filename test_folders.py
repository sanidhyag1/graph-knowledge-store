import asyncio
from app.database import async_session_factory
from app.models.obsidian_tracked_folder import ObsidianTrackedFolder
from app.services import obsidian_service
from sqlalchemy import select

async def main():
    async with async_session_factory() as session:
        result = await session.execute(select(ObsidianTrackedFolder))
        folders = result.scalars().all()
        print("Tracked folders:")
        for f in folders:
            print(f"- {f.path}")
            
        vault = obsidian_service._vault_path()
        print(f"Vault path: {vault}")
        
        for f in folders:
            folder_path = vault / f.path
            print(f"Checking {folder_path} - exists: {folder_path.exists()}, is_dir: {folder_path.is_dir()}")
            if folder_path.exists() and folder_path.is_dir():
                md_files = list(folder_path.rglob("*.md"))
                print(f"Found {len(md_files)} .md files")
                for md in md_files:
                    rel_path = str(md.relative_to(vault))
                    print(f"  {rel_path}")

if __name__ == "__main__":
    asyncio.run(main())
