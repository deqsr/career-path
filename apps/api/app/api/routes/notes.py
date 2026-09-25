import re
import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas.notes import (
    NoteInput,
    NoteQuizQuestion,
    NoteQuizResponse,
    NoteUpdateInput,
)
from app.core.security import current_user_id
from app.db.models import Note
from app.db.session import get_session

router = APIRouter(prefix="/notes", tags=["notes"])


@router.get("")
async def list_notes(
    node_id: str | None = None,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    query = select(Note).where(Note.user_id == user_id)
    if node_id:
        query = query.where(Note.node_id == node_id)
    query = query.order_by(Note.is_pinned.desc(), Note.updated_at.desc())
    notes = list((await session.scalars(query)).all())
    return {
        "notes": [
            {
                "id": note.id,
                "title": note.title,
                "content_markdown": note.content_markdown,
                "node_id": note.node_id,
                "lesson_id": note.lesson_id,
                "task_id": note.task_id,
                "tags": note.tags or [],
                "is_pinned": bool(note.is_pinned),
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
    note = Note(
        user_id=user_id,
        title=payload.title,
        content_markdown=payload.content_markdown,
        node_id=payload.node_id,
        lesson_id=payload.lesson_id,
        task_id=payload.task_id,
        tags=payload.tags,
        is_pinned=payload.is_pinned,
    )
    session.add(note)
    await session.commit()
    await session.refresh(note)
    return {
        "id": note.id,
        "title": note.title,
        "content_markdown": note.content_markdown,
        "node_id": note.node_id,
        "lesson_id": note.lesson_id,
        "task_id": note.task_id,
        "tags": note.tags or [],
        "is_pinned": bool(note.is_pinned),
        "updated_at": note.updated_at,
    }


@router.get("/{note_id}")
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
        "lesson_id": note.lesson_id,
        "task_id": note.task_id,
        "tags": note.tags or [],
        "is_pinned": bool(note.is_pinned),
        "updated_at": note.updated_at,
    }


@router.patch("/{note_id}")
@router.put("/{note_id}")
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
    if payload.lesson_id is not None:
        note.lesson_id = payload.lesson_id
    if payload.task_id is not None:
        note.task_id = payload.task_id
    if payload.tags is not None:
        note.tags = payload.tags
    if payload.is_pinned is not None:
        note.is_pinned = payload.is_pinned
    await session.commit()
    await session.refresh(note)
    return {
        "id": note.id,
        "title": note.title,
        "content_markdown": note.content_markdown,
        "node_id": note.node_id,
        "lesson_id": note.lesson_id,
        "task_id": note.task_id,
        "tags": note.tags or [],
        "is_pinned": bool(note.is_pinned),
        "updated_at": note.updated_at,
    }


@router.delete("/{note_id}")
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


@router.post("/quiz", response_model=NoteQuizResponse)
async def generate_notes_quiz(
    note_id: str | None = None,
    node_id: str | None = None,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> NoteQuizResponse:
    """Generates an Active Recall quiz directly from the user's notes."""
    query = select(Note).where(Note.user_id == user_id)
    if note_id:
        query = query.where(Note.id == note_id)
    elif node_id:
        query = query.where(Note.node_id == node_id)
    query = query.order_by(Note.updated_at.desc()).limit(10)
    notes = list((await session.scalars(query)).all())

    if not notes:
        raise HTTPException(
            status_code=404,
            detail="Немає нотаток для формування квізу. Створіть спочатку хоча б одну нотатку!",
        )

    questions: list[NoteQuizQuestion] = []
    
    # Extract concepts, headings, and bullet points from markdown notes
    for note in notes:
        content = note.content_markdown
        lines = content.splitlines()
        
        # 1. Look for definition patterns like 'X — це Y' or 'X - це Y' or 'X: Y'
        for line in lines:
            line_clean = line.strip()
            def_match = re.match(r"^[-*]?\s*([A-Za-zА-Яа-я0-9_`\s]+?)\s*(?:—|-|–)\s*це\s*(.+)$", line_clean, re.IGNORECASE)
            if def_match:
                term = def_match.group(1).strip().replace("`", "")
                definition = def_match.group(2).strip()
                if len(term) >= 2 and len(definition) >= 8:
                    q_id = str(uuid.uuid4())[:8]
                    questions.append(
                        NoteQuizQuestion(
                            id=f"nq-{q_id}",
                            prompt=f"Згідно з вашим конспектом до теми «{note.title}»: що таке {term}?",
                            options=[
                                definition,
                                f"Інструмент, протилежний до {term}, що не застосовується у бекенді",
                                f"Стандартний синтаксичний цукор, не пов'язаний із {term}",
                                f"Помилкове твердження: насправді {term} використовується лише у фронтенді",
                            ],
                            correct_index=0,
                            explanation=f"У ваших нотатках зазначено: «{term} — це {definition}».",
                        )
                    )

        # 2. Look for bullet lists
        bullets = [line.strip().lstrip("-*• ") for line in lines if line.strip().startswith(("-", "*", "•")) and len(line.strip()) > 10]
        if bullets and len(questions) < 5:
            key_point = bullets[0]
            q_id = str(uuid.uuid4())[:8]
            questions.append(
                NoteQuizQuestion(
                    id=f"nq-{q_id}",
                    prompt=f"Яка з наведених тез зафіксована у вашій нотатці «{note.title}»?",
                    options=[
                        key_point,
                        f"Пряма протилежність: «Не використовувати {note.title}»",
                        "Ця теза відсутня у вашому конспекті та суперечить Python 3.14",
                        "Застаріла практика, яка більше не актуальна",
                    ],
                    correct_index=0,
                    explanation=f"Ви занотували: «{key_point}».",
                )
            )

    # If simple regex didn't extract enough, build smart conceptual recall questions
    if not questions:
        for note in notes[:3]:
            q_id = str(uuid.uuid4())[:8]
            questions.append(
                NoteQuizQuestion(
                    id=f"nq-{q_id}",
                    prompt=f"Про що саме йдеться у вашій нотатці «{note.title}»?",
                    options=[
                        f"Про концепції, інсайти та інженерні рішення теми «{note.title}»",
                        "Це випадковий неструктурований текст без зв'язку з бекендом",
                        "Опис помилки компілятора C++, не пов'язаний з Python",
                        "Код зовнішньої сторонньої бібліотеки для веб-дизайну",
                    ],
                    correct_index=0,
                    explanation=f"Нотатка «{note.title}» містить {len(note.content_markdown)} символів важливих інсайтів до курсу.",
                )
            )

    rationale = (
        "💡 Чому квіз за нотатками настільки важливий?\n"
        "Наукові дослідження когнітивної психології (Roediger & Karpicke, 2006) довели: "
        "пасивне перечитування конспектів створює 'ілюзію знання' — вам здається, що ви все пам'ятаєте, "
        "але на співбесіді виникає ступор. Метод Active Recall (активне пригадування через запитання) "
        "змушує мозок фізично відновлювати нейронні ланцюги, що підвищує довготривале збереження знань у 3-4 рази!"
    )

    return NoteQuizResponse(
        questions=questions[:6],
        active_recall_rationale=rationale,
        note_id=note_id,
    )
