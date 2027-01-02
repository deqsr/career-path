# Native closed-pilot profile (owner-only rehearsal)

This is a **local, loopback-only, no-key/no-code-grading rehearsal**, not a
public deployment or evidence that the participant pilot is ready. Use the
[pilot runbook](retention-pilot.md) for the actual learning and consent gates.
The ordinary development Compose preview starts a runner and inherits rollout
flags from `.env`; the production preflight requires HTTPS and an isolated
runner. Neither is this restricted native profile. Docker is not required.

## 1. Prepare only an approved, isolated host

- Use the named approved Git commit in a **fresh, clean worktree** with
  preinstalled trusted Python/Node dependencies. Do not copy another `.env`,
  an old SQLite database, account histories, browser session or model keys.
- The operator provisions a **fresh dedicated PostgreSQL + pgvector** database
  (prefer a private Unix socket with TCP listening disabled), NOT the existing
  development/application database. Use a name starting `career_pilot_` or
  `career_dot_pilot_` and a distinct nondefault port. The socket directory must
  be owned by the operator, mode 0700, inside the new private pilot state
  directory. No other process should use this database. If using local TCP,
  require loopback-only Postgres, dedicated `career_pilot_…` role, nondefault
  port and a strong password. Actual server listening and database emptiness
  require confirmation by the operator; name/URL alone cannot prove them.
- Keep the state directory **outside the repository**, private to the operator,
  and retain it according to the agreed pilot retention/deletion procedure.
  Do not connect or read old SQLite history for this rehearsal.

The following is a Bash setup recipe for the operator **after choosing the
host, commit and dedicated database**. Run in a clean shell with no provider
keys, not a shell with tracing (`set -x`). Do not paste or print the database
URL or secrets. The fresh state directory must be the parent of your dedicated
Postgres socket directory if using Unix transport; create it before provisioning
that database. Do not provision if host/data ownership has not been approved.

```sh
# Start a clean shell before entering the commands below.
env -i HOME="$HOME" PATH="$PATH" /bin/bash --noprofile --norc
# In that shell, cd to the fresh, approved worktree.
set +x
umask 077
export PILOT_BUILD_SHA='<approved 40-character Git SHA>' # replace explicitly
export PILOT_STATE_DIR="$(mktemp -d /tmp/cp-pilot.XXXXXXXX)"
# For Unix Postgres, provision its dedicated cluster/socket under PILOT_STATE_DIR.
# Example socket directory: $PILOT_STATE_DIR/socket (mode 0700).
# Do not launch any Postgres service before selecting and approving this target.
export PILOT_DATABASE_INTENT=fresh-dedicated
IFS= read -rs -p 'Dedicated PostgreSQL URL (hidden): ' DATABASE_URL
printf '\n'
export DATABASE_URL
export PILOT_API_HOST=127.0.0.1 PILOT_WEB_HOST=127.0.0.1
export PILOT_API_PORT=8110 PILOT_WEB_PORT=3110
export NEXT_PUBLIC_API_URL="http://127.0.0.1:$PILOT_API_PORT"
export CORS_ORIGINS="http://127.0.0.1:$PILOT_WEB_PORT"
export ENVIRONMENT=production ALLOW_DEMO_USER=false AI_ALLOW_PRIVATE_ENDPOINTS=false
export JWT_SECRET="$(openssl rand -hex 32)"
export SANDBOX_SHARED_TOKEN="$(openssl rand -hex 32)"
export RETENTION_ENABLED=true RETENTION_AI_GRADING_ENABLED=false RETENTION_CODE_ENABLED=false
export SANDBOX_UDS_PATH="$PILOT_STATE_DIR/disabled-runner.sock"
export SANDBOX_URL=http://127.0.0.1:1
export HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1 NEXT_TELEMETRY_DISABLED=1
python3 scripts/check_closed_pilot_config.py
```

Use an async PostgreSQL URL (percent-encode reserved characters in credentials
and the socket directory). For example, this is a **synthetic** URL shape with
no actual account or secret:

```text
postgresql+asyncpg://local_operator@/career_dot_pilot_rehearsal?host=%2Ftmp%2Fcp-pilot.example%2Fsocket&port=55689
```

The check prints only pass/fail labels, runs local Git status/revision, and
inspects the **current explicit environment plus directory/filename metadata**.
It does not load dotenv values, connect to any service, migrate, read records,
start a process or prove the database is empty. A fail means stop and correct the
configuration. The socket named `disabled-runner.sock` must not exist: there is
no sandbox process or remote runner for this rehearsal. The existing sandbox
transport uses that explicit Unix socket rather than its HTTP fallback. Do not
create a socket, start a host runner or use the legacy start scripts.

## 2. Operator launch sequence only after static preflight and target approval

1. Confirm the dedicated database is fresh; initialize the exact shipped
   Alembic revision and pgvector with the cookbook in [self-hosting](SELF_HOSTING.md).
   Run `alembic upgrade head` and `alembic check` using the **same checked**
   `DATABASE_URL` and the already-installed API interpreter in `apps/api`.
   Never use a legacy SQLite migration command. Do not import any historic data.
   Before starting the candidate, seed the curriculum and separately install the
   already-published Python Core lessons 1–3 review bank using the
   [Day 0 runbook](retention-pilot.md#day-0-prepare-a-private-pilot-candidate-no-participants-needed-yet),
   with its approved target, credential-safe installation and repeat-install
   checks. Curriculum seeding alone does not make reviews eligible.
2. In that same checked API shell, run the trusted preinstalled interpreter
   with `-m uvicorn app.main:app --host 127.0.0.1 --port 8110` from `apps/api`.
   No `--reload`. This starts the API on loopback; the application seeds the
   curriculum only after confirming the shipped migration revision. Keep
   the pilot JWT secret private and stable during the approved session; replacing
   it invalidates prior tokens. Do not send the API environment to the web process.
3. In another clean shell, from the same exact worktree's `apps/web`, use the
   already-installed Next binary, not a package install or a bare `npm run dev`:

   ```sh
   env -i HOME="$HOME" PATH="$PATH" NEXT_TELEMETRY_DISABLED=1 \
     NEXT_PUBLIC_API_URL=http://127.0.0.1:8110 \
     ./node_modules/.bin/next dev --webpack --hostname 127.0.0.1 --port 3110
   ```

   This is an owner-only local preview, not a production build. For different
   ports, change the environment preflight and both launch commands together.
   Verify actual listeners are restricted to loopback, database socket/port is
   private, no runner or other public services were started, API `/health` and web
   `/register` respond, and the named published course slice is seeded. An HTTP
   health response alone proves neither login nor reviews. Use a fresh local
   browser profile, not a profile containing another account or provider key.
4. **STOP for fresh learner Day 0:** this profile deliberately has no lesson
   runner. Python Core lesson 1 requires verified microtasks, even with
   retention code grading disabled. Test signup and the prerequisite boundary;
   rehearse deterministic review, saved feedback, finish, reload/sign-in and
   evidence projection only for already-eligible material. Wherever synthetic
   prerequisite fixtures are used, restrict them to disposable accounts and
   exclude their results from owner and cohort evidence. Before real fresh
   learner Day 0, verify an approved isolated lesson sandbox on the intended
   host (or a separately reviewed authored runner-free prerequisite path).
   A successful review rehearsal cannot satisfy the Day 0 or cohort GO gate.
   Follow the [pilot runbook](retention-pilot.md) for actual owner sessions,
   backup restoration, consent and withdrawal. Don't publish draft items,
   bypass learner prerequisites or treat self-checks as independent evidence.

The profile disables **demo login, private AI endpoints, retention AI grading
and retention code grading**, and intentionally leaves the local runner absent.
The app still contains explicit BYOK mentor and other optional model interfaces;
these flags are **not** a universal prohibition on outbound model requests. Do
not configure/enter model keys or use provider features during this rehearsal.
`HF_HUB_OFFLINE` and `TRANSFORMERS_OFFLINE` are library flags, not a firewall.
A strict external-access or no-provider guarantee requires separately verified
network controls on the actual chosen host. Never tunnel/forward these ports or
expose the development server; a separate private access and deployment decision
is required before consenting real participants can use it remotely. The static
check also cannot confirm actual Uvicorn/Next invocation or browser state, so
verify the live environment before the Day 0 gate.

Stop only the approved pilot processes after the rehearsal. Keep the isolated
state according to the agreed retention plan; do not remove another database or
any unrelated filesystem. A configuration pass is not Day 0 or launch approval.

### Synthetic static checks

```sh
python3 scripts/test_check_closed_pilot_config.py
```

No Docker, database, provider calls or real accounts are used by those tests.
