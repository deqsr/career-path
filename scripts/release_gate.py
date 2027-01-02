"""Read-only release plan, or explicit offline QA of an exact committed snapshot.

Usage:
  python scripts/release_gate.py --python /path/to/venv/bin/python --node-modules /path/to/node_modules
  python scripts/release_gate.py --run --python /path/to/venv/bin/python --node-modules /path/to/node_modules --workspace-parent /path/to/scratch

Run requires Linux user/network namespaces and trusted, preinstalled dependencies.
The frontend uses explicit bundled Webpack under strict offline isolation;
the default Turbopack build is not tested.
No service, real configuration, install, browser, deployment or CI is performed.
This is a local test receipt, not a production or browser-isolation certification.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import unicodedata
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
# Add only after reviewing that a spec has no browser, service or provider fixture.
PURE_WEB_SPECS = frozenset({
    "agent-plan.spec.ts", "ai-verification-path-access.spec.ts", "api-auth-transport.spec.ts",
    "benchmark-receipts.spec.ts",
    "change-impact.spec.ts", "current-reviewed-module.spec.ts", "dashboard-practice-receipt.spec.ts",
    "debugging-attempt-comparison.spec.ts",
    "ephemeral-handoff-guard.spec.ts", "lesson-progression-guards.spec.ts",
    "navigation-discovery.spec.ts", "note-recall-source-transport.spec.ts",
    "note-source-search.spec.ts",
    "notes-markdown-parser.spec.ts", "notes-navigation-guard.spec.ts",
    "notes-save-receipt.spec.ts", "profile-coaching-preview-receipt.spec.ts",
    "recall-receipts.spec.ts", "review-ai-consent.spec.ts", "review-challenge.spec.ts",
    "review-departure-guard.spec.ts", "runner-input-receipt.spec.ts", "task-ai-brief.spec.ts",
    "task-candidate-review.spec.ts", "task-draft-resolution.spec.ts",
    "workbench-review-discard.spec.ts",
})
BROWSER_WEB_SPECS = frozenset({"auth-hydration.spec.ts", "retention.spec.ts"})
PYTEST_OFFLINE = """
import ipaddress
import socket
import sys
import pytest

original_dns = socket.getaddrinfo
def offline_dns(host, *args, **kwargs):
    if host is not None and host != "localhost":
        try:
            ipaddress.ip_address(host.decode() if isinstance(host, bytes) else host)
        except (ValueError, TypeError):
            raise socket.gaierror("network disabled in release QA") from None
    return original_dns(host, *args, **kwargs)
def blocked_connect(self, *args, **kwargs):
    raise OSError("network disabled in release QA")
socket.getaddrinfo = offline_dns
socket.socket.connect = blocked_connect
socket.socket.connect_ex = blocked_connect
raise SystemExit(pytest.main(sys.argv[1:]))
"""
CONTRIBUTOR_TEST_MODULES = (
    "test_translation_review_preview", "test_task_supplement_preview",
    "test_quiz_supplement_preview", "test_interview_supplement_preview",
    "test_course_author_preview", "test_prepare_assessment_locale",
    "test_inspect_review_drafts", "test_plan_pr_waves", "test_validate_translations",
    "test_pilot_checkpoint_receipt", "test_check_closed_pilot_config",
)
OFFLINE_BUILD = "frontend offline Webpack build"
OFFLINE_BUILD_ARGS = ("run", "build", "--", "--webpack")
STEPS = ("backend Ruff", "backend pytest", OFFLINE_BUILD, "frontend lint",
         "frontend typecheck", "frontend pure specs", "sandbox checker",
         "local preview static", "production config static",
         "contributor/editorial static", "release gate static")
SECRET_SUFFIXES = {".db", ".sqlite", ".sqlite3", ".pem", ".key", ".p12", ".pfx"}
EXAMPLE_ENV_FILES = {".env.example", "apps/api/.env.example"}


def unsafe_tracked_path(path: str, mode: str) -> bool:
    item = PurePosixPath(path)
    if item.is_absolute() or ".." in item.parts or mode not in {"100644", "100755"}:
        return True
    for part in item.parts:
        name = part.lower()
        if (name.startswith(".env") and name != ".env.example"
                or name in {".git", ".npmrc", ".pypirc", ".netrc", ".ssh", "credentials",
                            "secrets", "id_rsa", "id_ed25519", "node_modules", ".venv"}
                or name.startswith(("credentials.", "secrets."))
                or PurePosixPath(name).suffix in SECRET_SUFFIXES):
            return True
    return item.name.lower() == ".env.example" and path not in EXAMPLE_ENV_FILES


def typescript_case_collisions(paths: set[str]) -> list[tuple[str, ...]]:
    """Find case-only module-stem differences that Linux may accept but macOS rejects."""
    def folded(value: str) -> str:
        return unicodedata.normalize("NFC", value.casefold())

    groups: dict[tuple[str, str], list[PurePosixPath]] = {}
    for name in paths:
        path = PurePosixPath(name)
        if (not name.startswith("apps/web/")
                or path.suffix not in {".ts", ".tsx"}
                or path.name.casefold().endswith(".d.ts")):
            continue
        key = folded(path.parent.as_posix()), folded(path.stem)
        groups.setdefault(key, []).append(path)
    return sorted(tuple(sorted(p.as_posix() for p in group))
                  for group in groups.values() if len({p.stem for p in group}) > 1)


def classify_specs(paths: set[str]) -> tuple[list[str], list[str]]:
    actual = {p.removeprefix("apps/web/tests/") for p in paths
              if p.startswith("apps/web/tests/")
              and re.search(r"\.(spec|test)\.[cm]?[jt]sx?$", p)}
    return sorted(actual & PURE_WEB_SPECS), sorted(actual - PURE_WEB_SPECS - BROWSER_WEB_SPECS)


def git_env() -> dict[str, str]:
    return {"PATH": os.defpath, "GIT_OPTIONAL_LOCKS": "0", "GIT_CONFIG_NOSYSTEM": "1",
            "GIT_CONFIG_GLOBAL": os.devnull, "LC_ALL": "C"}


def git(*args: str, **kwargs):
    return subprocess.run(["git", "-c", "core.fsmonitor=false", "-C", str(ROOT), *args],
                          env=git_env(), check=True, **kwargs)


def read_tree(sha: str) -> dict[str, str]:
    raw = git("ls-tree", "-r", "-z", "--full-tree", sha, stdout=subprocess.PIPE).stdout
    entries = {}
    for row in raw.split(b"\0"):
        if row:
            descriptor, name = row.split(b"\t", 1)
            entries[os.fsdecode(name)] = descriptor.split()[0].decode("ascii")
    return entries


def offline_environment(work: Path, python: Path, node: Path, npm: Path) -> dict[str, str]:
    home = work / "home"
    tmp = work / "tmp"
    home.mkdir()
    tmp.mkdir()
    user_npm = home / "npm-user.conf"
    global_npm = home / "npm-global.conf"
    user_npm.touch()
    global_npm.touch()
    return {
        "PATH": os.pathsep.join(dict.fromkeys([str(python.parent), str(node.parent),
                                                str(npm.parent), os.defpath])),
        "HOME": str(home), "TMPDIR": str(tmp), "XDG_CACHE_HOME": str(home / "cache"),
        "XDG_CONFIG_HOME": str(home / "config"), "XDG_DATA_HOME": str(home / "data"),
        "PYTHONDONTWRITEBYTECODE": "1", "PYTHONNOUSERSITE": "1", "LC_ALL": "C.UTF-8",
        "ENVIRONMENT": "test", "DATABASE_URL": "sqlite+aiosqlite:///:memory:",
        "ALLOW_DEMO_USER": "false", "RETENTION_ENABLED": "false",
        "RETENTION_AI_GRADING_ENABLED": "false", "NEXT_TELEMETRY_DISABLED": "1",
        "NEXT_PUBLIC_API_URL": "http://127.0.0.1:8000",
        "npm_config_offline": "true", "npm_config_ignore_scripts": "true",
        "npm_config_userconfig": str(user_npm), "npm_config_globalconfig": str(global_npm),
    }


def report(state: str, name: str, detail: str = "") -> None:
    print(f"{state:4} {name}" + (f": {detail}" if detail else ""), flush=True)


def offline_namespace() -> list[str]:
    if sys.platform != "linux" or not shutil.which("unshare"):
        raise RuntimeError("Linux user/network namespace unavailable")
    prefix = [shutil.which("unshare"), "--user", "--map-root-user", "--net",
              "--pid", "--fork", "--kill-child", "--"]
    probe = subprocess.run(prefix + ["readlink", "/proc/self/ns/net"], env=git_env(),
                           stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=10, check=False)
    if probe.returncode or probe.stdout.decode().strip() == os.readlink("/proc/self/ns/net"):
        raise RuntimeError("separate network namespace unavailable")
    return prefix


def exact_snapshot(sha: str, target: Path, expected: set[str]) -> None:
    archive = target.parent / "source.tar"
    with archive.open("wb") as output:
        git("archive", "--format=tar", sha, stdout=output)
    target.mkdir()
    with tarfile.open(archive, "r:") as source:
        members = source.getmembers()
        files = {m.name for m in members if m.isfile()}
        if files != expected or any(not (m.isdir() or m.isfile()) for m in members):
            raise RuntimeError("archive does not match the regular tracked source tree")
        source.extractall(target, filter="data")


def run_steps(source: Path, work: Path, args, prefix: list[str], specs: list[str],
              node: Path, npm: Path) -> bool:
    python = args.python.absolute()
    env = offline_environment(work, python, node, npm)
    web = source / "apps/web"
    shutil.copytree(args.node_modules, web / "node_modules", symlinks=True)
    # Local dependency trees are trusted prerequisites, but do not allow writes
    # through dependency symlinks pointing outside the disposable snapshot.
    for path in (web / "node_modules").rglob("*"):
        if path.is_symlink() and not path.resolve().is_relative_to(web / "node_modules"):
            raise RuntimeError("node_modules contains an external symlink")
    config = {
        "testDir": "./tests", "testMatch": specs, "workers": 1, "retries": 0,
        "timeout": 15000, "reporter": "list", "outputDir": "./pure-qa-results",
    }
    (web / "playwright.release-gate.config.cjs").write_text(
        "module.exports = " + json.dumps(config) + ";\n", encoding="utf-8",
    )
    commands = {
        "backend Ruff": (source / "apps/api", [str(python), "-B", "-m", "ruff", "check", "--no-cache", "."]),
        "backend pytest": (source / "apps/api", [str(python), "-B", "-c", PYTEST_OFFLINE, "-q", "-p", "no:cacheprovider"]),
        OFFLINE_BUILD: (web, [str(npm), *OFFLINE_BUILD_ARGS]),
        "frontend lint": (web, [str(npm), "run", "lint"]),
        "frontend typecheck": (web, [str(npm), "run", "typecheck"]),
        "frontend pure specs": (web, [str(node), "node_modules/@playwright/test/cli.js", "test",
                                     "--config", "playwright.release-gate.config.cjs"]),
        "sandbox checker": (source / "apps/sandbox", [str(python), "-B", "-c", PYTEST_OFFLINE, "-q",
                                                    "-p", "no:cacheprovider", "tests/test_checker.py"]),
        "local preview static": (source, [str(python), "-B", "scripts/test_local_preview_config.py"]),
        "production config static": (source, [str(python), "-B", "scripts/test_check_production_config.py"]),
        # Use unittest module loading: prepare_assessment_locale has no script entry point.
        "contributor/editorial static": (source / "scripts", [str(python), "-B", "-m", "unittest",
                                                            *CONTRIBUTOR_TEST_MODULES]),
        "release gate static": (source, [str(python), "-B", "scripts/test_release_gate.py"]),
    }
    all_passed = True
    for name in STEPS:
        cwd, cmd = commands[name]
        try:
            result = subprocess.run(prefix + cmd, cwd=cwd, env=env, timeout=args.timeout, check=False)
            report("PASS" if result.returncode == 0 else "FAIL", name, f"exit {result.returncode}")
            all_passed &= result.returncode == 0
        except subprocess.TimeoutExpired:
            report("FAIL", name, "deadline exceeded")
            all_passed = False
        except OSError:
            report("FAIL", name, "command unavailable")
            all_passed = False
    return all_passed


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--run", action="store_true", help="execute explicit offline test gate")
    parser.add_argument("--python", type=Path, help="trusted preinstalled API Python interpreter")
    parser.add_argument("--node-modules", type=Path, help="trusted preinstalled frontend dependencies")
    parser.add_argument("--workspace-parent", type=Path, help="scratch parent for owned temporary QA files")
    parser.add_argument("--timeout", type=int, default=300, help="per-command timeout in seconds")
    args = parser.parse_args(argv)
    blockers = []
    try:
        sha = git("rev-parse", "HEAD", stdout=subprocess.PIPE).stdout.decode().strip()
        print(f"Exact commit: {sha}", flush=True)
        entries = read_tree(sha)
        if any(unsafe_tracked_path(path, mode) for path, mode in entries.items()):
            blockers.append("unexpected tracked secret-like path or nonregular file (not read)")
        else:
            try:
                git("diff", "--quiet", "--no-ext-diff", "HEAD", "--")
            except subprocess.CalledProcessError:
                blockers.append("tracked checkout differs from HEAD; untracked data is never copied")
    except (OSError, subprocess.CalledProcessError):
        report("FAIL", "source", "cannot read exact Git revision")
        return 2
    for collision in typescript_case_collisions(set(entries)):
        blockers.append("TypeScript module stem case collision: " + " / ".join(collision))
    specs, unknown = classify_specs(set(entries))
    if unknown:
        blockers.append("unclassified frontend specs: " + ", ".join(unknown))
    if not specs:
        blockers.append("no reviewed pure frontend specs")
    node, npm = shutil.which("node"), shutil.which("npm")
    if not args.python or not args.python.is_file() or not os.access(args.python, os.X_OK):
        blockers.append("supply an existing executable --python")
    if not args.node_modules or not (args.node_modules / "@playwright/test/cli.js").is_file():
        blockers.append("supply an existing --node-modules tree")
    if not node or not npm:
        blockers.append("existing Node and npm required")
    if args.timeout <= 0:
        blockers.append("timeout must be positive")
    if args.run and (not args.workspace_parent or not args.workspace_parent.is_dir()):
        blockers.append("supply an existing --workspace-parent scratch directory")
    for issue in blockers:
        report("FAIL", "preflight", issue)
    report("SKIP", "browser E2E", "out of scope; no browser result claimed")
    if not args.run or blockers:
        for name in STEPS:
            report("SKIP", name, "plan only" if not args.run else "preflight blocked")
        return 2 if blockers else 0
    try:
        prefix = offline_namespace()
        with tempfile.TemporaryDirectory(prefix="career-release-gate-", dir=args.workspace_parent) as folder:
            work = Path(folder).resolve()
            source = work / "source"
            exact_snapshot(sha, source, set(entries))
            passed = run_steps(source, work, args, prefix, specs, Path(node), Path(npm))
    except (OSError, RuntimeError, subprocess.SubprocessError, tarfile.TarError) as exc:
        report("FAIL", "isolated setup", str(exc) if isinstance(exc, RuntimeError) else "setup unsuccessful")
        for name in STEPS:
            report("SKIP", name, "isolated setup failed")
        return 2
    try:
        end_sha = git("rev-parse", "HEAD", stdout=subprocess.PIPE).stdout.decode().strip()
    except (OSError, subprocess.CalledProcessError):
        report("FAIL", "source", "cannot verify ending revision")
        return 2
    if end_sha != sha:
        report("FAIL", "source", "HEAD changed during gate; receipt is for original commit only")
        return 2
    report("PASS" if passed else "FAIL", "local release gate", sha)
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
