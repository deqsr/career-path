from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import NoteInput, NoteUpdateInput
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


@router.put("/notes/{note_id}")
async def update_note(
    note_id: str,
    payload: NoteUpdateInput,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    note = await session.get(Note, note_id)
    if not note or note.user_id != user_id:
        raise HTTPException(status_code=404, detail="Нотатку не знайдено")
    if payload.title is not None:
        note.title = payload.title
    if payload.content_markdown is not None:
        note.content_markdown = payload.content_markdown
    if payload.node_id is not None:
        note.node_id = payload.node_id
    await session.commit()
    return {
        "id": note.id,
        "title": note.title,
        "content_markdown": note.content_markdown,
        "node_id": note.node_id,
        "updated_at": note.updated_at,
    }


@router.delete("/notes/{note_id}")
async def delete_note(
    note_id: str,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    note = await session.get(Note, note_id)
    if not note or note.user_id != user_id:
        raise HTTPException(status_code=404, detail="Нотатку не знайдено")
    await session.delete(note)
    await session.commit()
    return {"status": "ok"}


@router.get("/notes/{note_id}")
async def get_note(
    note_id: str,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    note = await session.get(Note, note_id)
    if not note or note.user_id != user_id:
        raise HTTPException(status_code=404, detail="Нотатку не знайдено")
    return {
        "id": note.id,
        "title": note.title,
        "content_markdown": note.content_markdown,
        "node_id": note.node_id,
        "updated_at": note.updated_at,
    }
