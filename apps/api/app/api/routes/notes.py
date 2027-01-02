import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas.notes import (
    NoteInput,
    NoteQuizQuestion,
    NoteQuizResponse,
    NoteRecallGenerateInput,
    NoteRecallManualInput,
    NoteRecallPublishInput,
    NoteRecallReconcileInput,
    NoteTopicQuizInput,
    NoteUpdateInput,
)
from app.core.config import get_settings
from app.core.security import current_user_id
from app.db.models import Note, NoteRecallDraft
from app.db.session import get_session
from app.services.note_recall import (
    create_manual_draft,
    edit_draft,
    generate_drafts,
    lock_owned_note,
    note_revision,
    preview_recall_source,
    publish_draft,
    reconcile_item,
    retention_schema_available,
    serialize_draft,
    suspend_note_questions,
)
from app.services.note_topic_quiz import generate_topic_quiz, preview_topic_sources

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
    note = await lock_owned_note(session, user_id, note_id)
    if not note or note.user_id != user_id:
        raise HTTPException(status_code=404, detail="Нотатку не знайдено")
    previous_revision = note_revision(note)
    if payload.title is not None:
        note.title = payload.title
    if payload.content_markdown is not None:
        note.content_markdown = payload.content_markdown
    if "node_id" in payload.model_fields_set:
        note.node_id = payload.node_id
    if "lesson_id" in payload.model_fields_set:
        note.lesson_id = payload.lesson_id
    if "task_id" in payload.model_fields_set:
        note.task_id = payload.task_id
    if payload.tags is not None:
        note.tags = payload.tags
    if payload.is_pinned is not None:
        note.is_pinned = payload.is_pinned
    if note_revision(note) != previous_revision and await retention_schema_available(session):
        await suspend_note_questions(session, user_id, note_id, deleted=False)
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
    note = await lock_owned_note(session, user_id, note_id)
    if not note or note.user_id != user_id:
        raise HTTPException(status_code=404, detail="Нотатку не знайдено")
    if await retention_schema_available(session):
        await suspend_note_questions(session, user_id, note_id, deleted=True)
    await session.delete(note)
    await session.commit()
    return {"status": "ok"}


def _require_retention() -> None:
    if not get_settings().retention_enabled:
        raise HTTPException(status_code=503, detail={"code": "retention_not_enabled"})


@router.get("/{note_id}/recall-drafts")
async def list_recall_drafts(note_id: str, user_id: str = Depends(current_user_id),
                             session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    from app.services.note_recall import owned_note
    note = await owned_note(session, user_id, note_id)
    drafts = list((await session.scalars(select(NoteRecallDraft).where(
        NoteRecallDraft.owner_user_id == user_id, NoteRecallDraft.note_id == note_id
    ).order_by(NoteRecallDraft.created_at.desc()))).all())
    return {"source_revision": note_revision(note),
            "drafts": [serialize_draft(draft) for draft in drafts]}


@router.post("/{note_id}/recall-drafts/manual")
async def post_manual_recall_draft(note_id: str, payload: NoteRecallManualInput,
                                    user_id: str = Depends(current_user_id),
                                    session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    return await create_manual_draft(session, user_id, note_id, payload)


@router.get("/{note_id}/recall-drafts/preview")
async def get_recall_source_preview(note_id: str, count: int = Query(default=3, ge=1, le=5),
                                    user_id: str = Depends(current_user_id),
                                    session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    return await preview_recall_source(session, user_id, note_id, count)


@router.post("/{note_id}/recall-drafts/generate")
async def post_generate_recall_drafts(note_id: str, payload: NoteRecallGenerateInput,
                                      user_id: str = Depends(current_user_id),
                                      session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    return {"drafts": await generate_drafts(session, user_id, note_id, payload.count, payload.ai_connection,
                                            preview_digest=payload.preview_digest)}


@router.put("/recall-drafts/{draft_id}")
async def put_recall_draft(draft_id: str, payload: NoteRecallManualInput,
                           user_id: str = Depends(current_user_id),
                           session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    return await edit_draft(session, user_id, draft_id, payload)


@router.post("/recall-drafts/{draft_id}/publish")
async def post_publish_recall_draft(draft_id: str, payload: NoteRecallPublishInput | None = None,
                                     user_id: str = Depends(current_user_id),
                                     session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    return await publish_draft(session, user_id, draft_id,
                               expected_revision=payload.source_revision if payload else None)


@router.post("/{note_id}/recall-items/{item_id}/reconcile")
async def post_reconcile_recall_item(note_id: str, item_id: str,
                                     payload: NoteRecallReconcileInput,
                                     user_id: str = Depends(current_user_id),
                                     session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    return await reconcile_item(session, user_id, note_id, item_id, payload)


@router.get("/topic-quiz/preview")
async def get_topic_source_preview(node_id: str | None = Query(default=None, max_length=64),
                                   lesson_id: str | None = Query(default=None, max_length=64),
                                   user_id: str = Depends(current_user_id),
                                   session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    return await preview_topic_sources(session, user_id, node_id=node_id, lesson_id=lesson_id)


@router.post("/topic-quiz")
async def post_topic_quiz(payload: NoteTopicQuizInput,
                          user_id: str = Depends(current_user_id),
                          session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    return await generate_topic_quiz(session, user_id, node_id=payload.node_id,
                                     lesson_id=payload.lesson_id,
                                     connection=payload.ai_connection, preview_digest=payload.preview_digest)


@router.post("/quiz", response_model=NoteQuizResponse)
async def generate_notes_quiz(
    note_id: str | None = None,
    node_id: str | None = None,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> NoteQuizResponse:
    """Generates an Active Recall quiz directly from the user's notes."""
    if get_settings().retention_enabled:
        raise HTTPException(status_code=410, detail={"code": "use_recall_drafts"})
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
