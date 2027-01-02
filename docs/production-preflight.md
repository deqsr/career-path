# Read-only production configuration preflight

The repository's standard Compose file is for local development, **not a public deployment**.
Before planning an internet-facing deployment, prepare the intended production configuration
separately. From an authorized operator's terminal, inspect the exact effective Compose
configuration without displaying it:

```bash
set -o pipefail
docker compose config --format json 2>/dev/null | python3 scripts/check_production_config.py
```

Use the same intended Compose files/environment arguments for the left-hand, read-only
`config` command. Do not run `up`, build, or print the resolved JSON; it can contain secrets.
The checklist itself only reads stdin, never invokes Docker, connects to anything, opens
an env file, starts services or prints configuration values. A missing/malformed manifest
or failed necessary check returns nonzero.

This is intentionally specific to the existing four-service Compose contract and fails closed
on unsupported or missing declarations. It checks the production environment, explicit demo
and private-AI endpoint disablement, known defaults/placeholder and minimum-length checks for
JWT and sandbox secrets, matching sandbox token/socket configuration, explicit HTTPS origins
and API URL, recognized start commands (not the development commands), nondefault matching
Postgres credentials, no published DB/runner ports, and the existing network-disabled,
read-only, capability-dropped, resource-limited runner configuration with protected tmpfs.

A pass is **not deployment approval**. Static checks cannot establish secret randomness,
actual image contents/build arguments, running isolation, DNS/TLS, reverse-proxy rate limits,
database backup/restore or migrations, real retention behavior, or public readiness.
Separately review those deployment prerequisites and get release approval before exposing
anything. A fail is a reason to stop and fix the intended configuration, not to bypass a guard.

Synthetic tests (no Docker or credentials):

```bash
python3 scripts/test_check_production_config.py
```
