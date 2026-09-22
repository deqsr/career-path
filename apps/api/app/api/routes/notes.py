from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import NoteInput
from app.core.security import current_user_id
from app.db.models import Note
from app.db.session import get_session

router = APIRouter(prefix="/notes", tags=["notes"])


@router.get("")
async def list_notes(
    user_id: str = Depends(current_user_id), session: AsyncSession = Depends(get_session)
) -> dict:
    notes = list(
        (
            await session.scalars(
                select(Note).where(Note.user_id == user_id).order_by(Note.updated_at.desc())
            )
        ).all()
    )
    return {
        "notes": [
            {
                "id": note.id,
                "title": note.title,
                "content_markdown": note.content_markdown,
                "node_id": note.node_id,
                "updated_at": note.updated_at,
            }
            for note in notes
        ]
    }


@router.post("")
async def create_note(
    payload: NoteInput,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    note = Note(user_id=user_id, **payload.model_dump())
    session.add(note)
    await session.commit()
    await session.refresh(note)
    return {"id": note.id, "title": note.title, "updated_at": note.updated_at}
