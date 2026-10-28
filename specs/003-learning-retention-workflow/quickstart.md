# Validation Guide — реализация и проверки

Реализация продолжается. Фактически выполненные проверки и оставшиеся ограничения зафиксированы в `docs/retention-validation.md`. Pytest использует отдельную временную базу; рабочую `apps/api/career.db` нельзя подставлять в тестовый запуск.

## Preconditions

- Выполнены T001–T019: изолированные fixtures, исправленный migration baseline, схемы/контракты, pilot content.
- Есть disposable SQLite, отдельная PostgreSQL test database и контейнер sandbox; никакой reset рабочей БД.
- Gateway/checker в automated tests — stubs; отдельная live AI calibration запускается без логирования секретов.
- Реализация соблюдает apps/web/AGENTS.md; читаются локальные Next.js docs. UI язык украинский.

## Targeted checks

Из `apps/api`, з ізольованою тестовою базою:

```powershell
uv run pytest tests/test_retention_catalog.py tests/test_retention_session.py tests/test_retention_evaluation.py tests/test_retention_api.py tests/test_retention_rewards.py tests/test_retention_notes.py tests/test_note_topic_quiz.py tests/test_retention_quiz.py tests/test_retention_migration.py tests/test_retention_metrics.py tests/test_retention_checker.py tests/test_retention_gateway.py tests/test_retention_performance.py
uv run ruff check app tests
```

Fixture MUST fail early, если URL совпадает с реальной career.db или production DB; overrides устанавливаются до engine import. PostgreSQL migration checks идут в собственной transient database; проверяется чистый upgrade и повтор, а не shared Docker volume.

Из корня validator:

```powershell
uv run --project apps/api python scripts/validate_review_content.py --module python-core --lessons 1,2,3
```

Он не seed-ит DB, проверяет IDs, coverage, prerequisites, rubrics и authored expected outputs. Перевірка в sandbox залежить від доступного runner; після інших content tasks validator повторюється для кожного модуля і всього банку.

Из `apps/web`:

```powershell
npm run typecheck
npm run lint
npm run build
npx playwright test tests/retention.spec.ts
```

Playwright harness уже працює з одноразовою базою, а не default career.db. Нові сценарії додаються протягом реалізації.

## End-to-end scenarios

| Сценарий | Ожидаемый результат |
| --- | --- |
| Ученик с нулём lessons | Empty state с первым уроком, без fake cards |
| Только lesson1 completed | Только prerequisites lesson1; ни list/OOP/interview |
| 600 sec daily | Forecast+120≤600, ≤12 unique, ≥0 items по наличию; нет большой обязательной задачи |
| Blank/skip/reveal | Blank rejected, skip no success/reward/schedule; don't_remember logs failure |
| Wrong choice + Easy | Wrong remains wrong, Again; confidence не меняет correctness |
| Correct alternative code | Passed по behavior; stdout success без проверок недостаточно |
| AI timeout/invalid JSON | Answer saved, unavailable label, self-check explicit; verified/XP0 |
| Runner unavailable | No host execution, no lapse/XP; same attempt retry |
| Last item failure | Deferred tomorrow, либо legal retry gap; не потерянный appended card |
| Reload/pause/two tabs | Same route/answer; 409 conflict handled; no duplicate XP |
| Duplicate key/question | Idempotent same body; changed body409; quiz duplicate422 |
| 1 answer out of5 | Assigned denominator5; максимум20%, остальные incorrect |
| Note drafts/unreviewed | Не попадают в daily; publish только owner confirmation |
| Note edit/delete | Suspended/redacted text; numeric history preserved |
| Legacy import twice | Same counts/balances/history; no manufactured verified answers |
| No valid attempts | Stats null + sample_size0, не100% retention |

## Migration rehearsal

На копии исходной DB T012 скрипт поддерживает `--database <COPY> --dry-run`, затем `--apply`, затем повтор `--apply`. Compare snapshots: lesson/task completion IDs, notes contents (до отдельного delete-сценария), XP balances/transactions и legacy logs не потеряны; import maps deterministic, unknown links quarantined. Потренировать restore копии. Live запуск требует отдельного разрешения на этапе реализации; текущие документы его не дают.

## Pilot and release gates

Для всех pilot items владелец начинает работу без устного объяснения. Пять daily sessions: ≥4 в выбранном бюджете, причины прерываний записаны, ошибки оценивания/неясные условия отправлены в редактуру. AI calibration≥30 labelled answers, threshold90% required-criterion match, при провале short_answer остаётся self-check mode. Публикуемый lesson имеет все3–5 goals/2 items и validation/editorial signoff; остальные темы показывают coverage limitation.

Отложенные attempts через7/21 день записывают фактическую задержку и unseen variant; не засчитывают immediate retry как retained. Это протокол наблюдения после запуска, не выполненный сейчас эксперимент.
