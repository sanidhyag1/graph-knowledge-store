"""Add performance indexes

Revision ID: a1b2c3d4e5f6
Revises: 061f5c882d2b
Create Date: 2026-06-04 14:00:00.000000+05:30

"""
from typing import Sequence, Union

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, None] = "7f6830cf4a29"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # flashcards — hot queries: by article_id, state, due, last_review
    op.create_index("ix_flashcards_article_id", "flashcards", ["article_id"], if_not_exists=True)
    op.create_index("ix_flashcards_state", "flashcards", ["state"], if_not_exists=True)
    op.create_index("ix_flashcards_due", "flashcards", ["due"], if_not_exists=True)
    op.create_index("ix_flashcards_last_review", "flashcards", ["last_review"], if_not_exists=True)

    # article_embeddings — join key
    op.create_index("ix_article_embeddings_article_id", "article_embeddings", ["article_id"], if_not_exists=True)

    # llm_call_logs — dashboard queries
    op.create_index("ix_llm_call_logs_operation", "llm_call_logs", ["operation"], if_not_exists=True)
    op.create_index("ix_llm_call_logs_created_at", "llm_call_logs", ["created_at"], if_not_exists=True)
    op.create_index("ix_llm_call_logs_success", "llm_call_logs", ["success"], if_not_exists=True)

    # background_jobs — worker polling
    op.create_index("ix_background_jobs_status", "background_jobs", ["status"], if_not_exists=True)
    op.create_index("ix_background_jobs_created_at", "background_jobs", ["created_at"], if_not_exists=True)
    op.create_index(
        "ix_background_jobs_type_target_status",
        "background_jobs",
        ["job_type", "target_id", "status"],
        if_not_exists=True,
    )

    # chat_messages — session lookup
    op.create_index("ix_chat_messages_session_id", "chat_messages", ["session_id"], if_not_exists=True)

    # articles — GIN indexes for JSONB array containment queries
    op.execute("CREATE INDEX IF NOT EXISTS ix_articles_topics_gin ON articles USING GIN (topics)")
    op.execute("CREATE INDEX IF NOT EXISTS ix_articles_keywords_gin ON articles USING GIN (keywords)")


def downgrade() -> None:
    op.drop_index("ix_flashcards_article_id", table_name="flashcards", if_exists=True)
    op.drop_index("ix_flashcards_state", table_name="flashcards", if_exists=True)
    op.drop_index("ix_flashcards_due", table_name="flashcards", if_exists=True)
    op.drop_index("ix_flashcards_last_review", table_name="flashcards", if_exists=True)
    op.drop_index("ix_article_embeddings_article_id", table_name="article_embeddings", if_exists=True)
    op.drop_index("ix_llm_call_logs_operation", table_name="llm_call_logs", if_exists=True)
    op.drop_index("ix_llm_call_logs_created_at", table_name="llm_call_logs", if_exists=True)
    op.drop_index("ix_llm_call_logs_success", table_name="llm_call_logs", if_exists=True)
    op.drop_index("ix_background_jobs_status", table_name="background_jobs", if_exists=True)
    op.drop_index("ix_background_jobs_created_at", table_name="background_jobs", if_exists=True)
    op.drop_index("ix_background_jobs_type_target_status", table_name="background_jobs", if_exists=True)
    op.drop_index("ix_chat_messages_session_id", table_name="chat_messages", if_exists=True)
    op.execute("DROP INDEX IF EXISTS ix_articles_topics_gin")
    op.execute("DROP INDEX IF EXISTS ix_articles_keywords_gin")
