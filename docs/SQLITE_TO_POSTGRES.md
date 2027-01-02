# Operator runbook: existing SQLite data to PostgreSQL

This is an explicit data transfer, **not** application startup, a schema migration,
or content seeding. The PostgreSQL-first runtime does not automatically copy an
old SQLite database. Do not point the transfer at a live SQLite file, a database
already used by the app, or a shared PostgreSQL schema.

## 1. Prepare the cutover and backup

- Stop application writers and keep them stopped until the transfer and cutover
  are complete. Use SQLite's backup operation to create a standalone copy in a
  private directory. For example, adapt the paths to your deployment:

  ```sh
  sqlite3 -readonly /path/to/old.db ".backup '/private/backup/career-snapshot.sqlite'"
  chmod 600 /private/backup/career-snapshot.sqlite
  ```

  Keep the original SQLite file and the backup unchanged. The transfer opens
  the snapshot read-only/immutable, requires no WAL/SHM/journal sidecars, checks
  SQLite integrity and declared foreign keys, and checks that its file identity
  remains unchanged. A live WAL database must be backed up using SQLite, not
  copied by hand. The operator must ensure the snapshot is not being edited.
- Create a **new, dedicated, empty** PostgreSQL database, with pgvector available.
  Use the usual project Alembic command to upgrade that destination to the current
  checkout's head. PostgreSQL schema setup is separate from data migration. Do not
  start the application or seed curriculum yet: the transfer rejects any existing
  application rows. Never truncate a populated destination to make it pass.
- Supply the destination connection URL in the process environment as
  `CAREER_PATH_MIGRATION_TARGET_URL`. Use your deployment's credential/secret
  mechanism; do not put a real URL/password into shell history, the command line,
  Git, or chat. Specify the target database, user and host explicitly. PostgreSQL
  URLs using `postgresql`, `postgresql+psycopg`, or `postgresql+asyncpg` are accepted;
  the utility uses psycopg synchronously. The utility does not load `.env` or the
  application's default database configuration.

## 2. Preflight, then apply explicitly

Run both commands from `apps/api/` with the project's installed dependencies:

```sh
uv run python -m scripts.migrate_sqlite_to_postgres \
  --snapshot /private/backup/career-snapshot.sqlite
# Only after verifying the preflight and destination:
uv run python -m scripts.migrate_sqlite_to_postgres \
  --snapshot /private/backup/career-snapshot.sqlite --apply
```

Without `--apply` the tool validates source and destination schemas, reads and
validates all source values, and reports per-table counts without copying data.
The source must match every current ORM application table and column. Its optional
Alembic version must be a known revision; the destination must be stamped at the
current head. The source's stamp is **not** copied. Unsupported/unknown tables,
missing columns, unsupported types or invalid values are refused; the utility
never repairs, invents defaults, or drops data silently.

The legacy startup path deliberately created the non-retention tables only. If
an older/unversioned backup has **exactly that full legacy schema**, with **all**
retention tables absent and none partially present, both commands may explicitly
include `--allow-legacy-no-retention`. The preflight and commit receipt list the
omitted tables; those remain empty in PostgreSQL. Only use this after confirming
that the old installation never had retention data. Partial retention schemas,
newer stamps missing retention tables, and missing legacy fields are refused.
For other older shapes, stop and prepare a *separate copy* with the appropriate
supported versioned schema-upgrade procedure, never modify the original. Do not
bypass a schema discrepancy by deleting tables or guessing fields.

## 3. What apply guarantees (and does not)

- The destination must contain the dedicated migrated app schema only. The tool
  checks the table/column sets, primary and foreign keys, compatible PostgreSQL
  types, and current Alembic revision, rejects unexpected user triggers and any
  existing application data, and locks the app tables without waiting for a
  live writer. Keep the target application stopped.
- One PostgreSQL transaction copies data in ORM foreign-key dependency order,
  preserving IDs and account progress. Each bounded insert batch is read back
  and compared in full before commit; final row counts must match every source
  table. Any pre-commit failure rolls back. No `ON CONFLICT`, overwrite, seed,
  deletion, or automatic migration of the source takes place.
- SQLite naive datetimes are interpreted as UTC (the application's timestamp
  convention); aware offsets are normalized to UTC. JSON is copied as raw JSON
  text, preserving precision and SQL NULL versus JSON `null`. Embeddings require
  finite 384-dimensional vectors and are compared using pgvector's float32
  representation. Unsupported SQLite values fail rather than being coerced to a
  substitute.
- The receipt contains counts and any explicit legacy omissions, not row data,
  connection credentials, or parameter values. If commit acknowledgement is
  uncertain, **do not retry**; inspect the destination independently before
  deciding what to do. A subsequent transfer into a nonempty destination is
  refused.

## 4. Verify and switch over

Compare the committed per-table receipt with the preflight. Verify account login,
lesson/task progress, review history, notes and XP using a permitted account on the
new database before opening traffic; the utility confirms data transfer, not
application behavior. Then set the application's PostgreSQL `DATABASE_URL`, start
its normal runtime and check health. Normal curriculum seeding happens at app
startup after this transfer, so distinguish the immediately transferred data
from later content updates.

Retain the original SQLite database and backup securely through acceptance. If a
cutover fails before PostgreSQL receives new writes, stop the new app and use the
approved rollback configuration for the old database. If either database has
received new writes, do not blindly switch or replay: reconcile divergence with
an operator-approved plan first. The utility never changes runtime configuration
or performs the cutover itself.

## Integration rehearsal (synthetic only)

From `apps/api/`, optionally run:

```sh
uv run python -m scripts.verify_sqlite_to_postgres_transfer \
  --postgres-bin /path/to/postgresql/bin
```

This creates a private temporary cluster with a Unix socket and no TCP listener,
uses fresh Alembic schemas and synthetic rows only, verifies the full transfer,
refuses a populated target, tests rollback of a late invalid value and explicit
legacy omission, and cleans up its own test cluster. pgvector must already be
installed for that PostgreSQL version. It never uses the app's database or `.env`.
