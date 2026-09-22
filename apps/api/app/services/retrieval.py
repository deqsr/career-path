import asyncio
import re
from functools import lru_cache

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import KnowledgeChunk


def tokenize(value: str) -> set[str]:
    return set(re.findall(r"[\w'’-]{3,}", value.lower()))


@lru_cache
def _embedding_model(model_name: str):
    try:
        from fastembed import TextEmbedding

        return TextEmbedding(model_name=model_name)
    # The first model download can also fail on an offline local installation.
    # Retrieval must remain useful in that case through the lexical fallback.
    except Exception:  # noqa: BLE001 - embedding is optional, lexical retrieval is safe fallback
        return None


async def embed_text(model_name: str, value: str) -> list[float] | None:
    model = _embedding_model(model_name)
    if model is None:
        return None

    def _embed() -> list[float]:
        return list(next(model.embed([value])))

    try:
        return await asyncio.to_thread(_embed)
    except Exception:  # noqa: BLE001 - a failed optional embedding must not break learning
        return None


async def retrieve_context(
    session: AsyncSession, query: str, model_name: str, limit: int = 4
) -> list[str]:
    """Use pgvector cosine distance when indexed, otherwise a transparent lexical fallback."""
    query_embedding = await embed_text(model_name, query)
    if query_embedding is not None:
        vector_matches = list(
            (
                await session.scalars(
                    select(KnowledgeChunk)
                    .where(KnowledgeChunk.embedding.is_not(None))
                    .order_by(KnowledgeChunk.embedding.cosine_distance(query_embedding))
                    .limit(limit)
                )
            ).all()
        )
        if vector_matches:
            return [chunk.content[:1600] for chunk in vector_matches]
    chunks = list((await session.scalars(select(KnowledgeChunk))).all())
    if not chunks:
        return []
    query_terms = tokenize(query)

    def score(chunk: KnowledgeChunk) -> tuple[int, int]:
        overlap = len(query_terms & tokenize(chunk.content))
        return overlap, -len(chunk.content)

    ranked = sorted(chunks, key=score, reverse=True)
    return [chunk.content[:1600] for chunk in ranked[:limit] if score(chunk)[0] > 0]


async def index_chunks(session: AsyncSession, model_name: str) -> int:
    chunks = list(
        (
            await session.scalars(select(KnowledgeChunk).where(KnowledgeChunk.embedding.is_(None)))
        ).all()
    )
    indexed = 0
    for chunk in chunks:
        embedding = await embed_text(model_name, chunk.content)
        if embedding is None:
            break
        chunk.embedding = embedding
        indexed += 1
    if indexed:
        await session.commit()
    return indexed
