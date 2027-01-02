"""Pure release-gate policy checks; never install or start a service."""
import io
import os
import subprocess
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

import release_gate as gate


class ReleaseGateTests(unittest.TestCase):
    def test_tracked_paths_fail_closed_without_reading_values(self):
        for name in (".env", "apps/api/.env.local", "old.db", "data/sample.sqlite3",
                     "keys/service.pem", "credentials.json", "nested/.npmrc",
                     "nested/.env.example", "sub/../unsafe"):
            with self.subTest(name=name):
                self.assertTrue(gate.unsafe_tracked_path(name, "100644"))
        self.assertTrue(gate.unsafe_tracked_path("link", "120000"))
        self.assertTrue(gate.unsafe_tracked_path("vendor", "160000"))
        for name in (".env.example", "apps/api/.env.example", "apps/api/tests/test_config.py"):
            self.assertFalse(gate.unsafe_tracked_path(name, "100644"))

    def test_case_only_typescript_stems_match_the_mac_regression(self):
        folder = "apps/web/app/(platform)/tasks/[id]/"
        component = folder + "RunnerInputReceipt.tsx"
        original_helper = folder + "runnerInputReceipt.ts"
        renamed_helper = folder + "runnerInputReceiptUtils.ts"
        paths = {component, original_helper}
        self.assertEqual(gate.typescript_case_collisions(paths),
                         [tuple(sorted(paths))])
        self.assertEqual(gate.typescript_case_collisions({component, renamed_helper}), [])
        self.assertEqual(gate.typescript_case_collisions({
            component, folder + "runnerInputReceipt.d.ts",
            folder + "RunnerInputReceipt.ts",  # same-case stem is not this rule
            "apps/web/other/runnerInputReceipt.ts",
            folder + "runnerInputReceipt/index.ts",
            "docs/runnerInputReceipt.ts",
        }), [])
        self.assertEqual(len(gate.typescript_case_collisions({
            "apps/web/lib/Replay.ts", "apps/web/lib/replay.ts",
        })), 1)

    def test_unclassified_specs_never_enter_pure_suite(self):
        pure, unknown = gate.classify_specs({
            "apps/web/tests/api-auth-transport.spec.ts",
            "apps/web/tests/dashboard-practice-receipt.spec.ts",
            "apps/web/tests/note-recall-source-transport.spec.ts",
            "apps/web/tests/auth-hydration.spec.ts", "apps/web/tests/retention.spec.ts",
            "apps/web/tests/new.spec.ts",
            "apps/web/tests/server.test.mjs",
        })
        self.assertEqual(pure, ["api-auth-transport.spec.ts", "dashboard-practice-receipt.spec.ts",
                                "note-recall-source-transport.spec.ts"])
        self.assertEqual(unknown, ["new.spec.ts", "server.test.mjs"])

    def test_environment_is_whitelist_not_parent_environment(self):
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, {
            "DATABASE_URL": "parent-db", "AI_KEY": "parent-secret", "JWT_SECRET": "parent-secret",
            "HTTP_PROXY": "parent-proxy", "NEXT_DIST_DIR": "/parent/out",
        }):
            root = Path(folder)
            env = gate.offline_environment(root, Path("/deps/bin/python"), Path("/node/bin/node"),
                                           Path("/node/bin/npm"))
            self.assertEqual(env["DATABASE_URL"], "sqlite+aiosqlite:///:memory:")
            self.assertEqual(env["HOME"], str(root / "home"))
            self.assertEqual(env["TMPDIR"], str(root / "tmp"))
            self.assertNotEqual(env["npm_config_userconfig"], env["npm_config_globalconfig"])
            for key in ("npm_config_userconfig", "npm_config_globalconfig"):
                self.assertEqual(Path(env[key]).read_text(), "")
            for key in ("AI_KEY", "JWT_SECRET", "HTTP_PROXY", "NEXT_DIST_DIR"):
                self.assertNotIn(key, env)

    def test_plan_and_unclassified_gate_never_execute_or_create_workspace(self):
        entries = {"apps/web/tests/api-auth-transport.spec.ts": "100644"}
        with tempfile.TemporaryDirectory() as folder:
            base = Path(folder)
            python = base / "python"
            python.touch(mode=0o700)
            modules = base / "modules"
            cli = modules / "@playwright/test/cli.js"
            cli.parent.mkdir(parents=True)
            cli.touch()
            args = ["--python", str(python), "--node-modules", str(modules),
                    "--workspace-parent", folder]
            ok = subprocess.CompletedProcess([], 0, stdout=b"abc123\n")
            with patch.object(gate, "git", return_value=ok), patch.object(
                gate, "read_tree", return_value=entries
            ), patch.object(gate.shutil, "which", return_value="/existing/tool"), patch.object(
                gate, "offline_namespace", side_effect=AssertionError("plan cannot start namespace")
            ), patch.object(gate, "exact_snapshot", side_effect=AssertionError("cannot write snapshot")):
                output = io.StringIO()
                with redirect_stdout(output):
                    self.assertEqual(gate.main(args), 0)
                    entries["apps/web/tests/new.spec.ts"] = "100644"
                    self.assertEqual(gate.main(["--run", *args]), 2)
                    del entries["apps/web/tests/new.spec.ts"]
                    entries["apps/web/RunnerInputReceipt.tsx"] = "100644"
                    entries["apps/web/runnerInputReceipt.ts"] = "100644"
                    self.assertEqual(gate.main(["--run", *args]), 2)
                self.assertIn("Exact commit: abc123", output.getvalue())
                self.assertIn("SKIP browser E2E", output.getvalue())
                self.assertIn("SKIP frontend offline Webpack build", output.getvalue())
                self.assertIn("unclassified frontend specs", output.getvalue())
                self.assertIn("TypeScript module stem case collision", output.getvalue())
                self.assertNotIn("PASS", output.getvalue())
                self.assertEqual(sorted(p.name for p in base.iterdir()), ["modules", "python"])

    def test_offline_build_is_explicit_not_default_turbopack(self):
        self.assertEqual(gate.OFFLINE_BUILD_ARGS, ("run", "build", "--", "--webpack"))
        self.assertIn(gate.OFFLINE_BUILD, gate.STEPS)
        self.assertNotIn("frontend build", gate.STEPS)

    def test_contributor_gate_includes_explicit_nonpublishing_modules(self):
        self.assertIn("contributor/editorial static", gate.STEPS)
        self.assertEqual(set(gate.CONTRIBUTOR_TEST_MODULES), {
            "test_translation_review_preview", "test_task_supplement_preview",
            "test_quiz_supplement_preview", "test_interview_supplement_preview",
            "test_course_author_preview", "test_prepare_assessment_locale",
            "test_inspect_review_drafts", "test_plan_pr_waves", "test_validate_translations",
            "test_pilot_checkpoint_receipt", "test_check_closed_pilot_config",
        })

    def test_nonlinux_execution_never_falls_back(self):
        with patch.object(gate.sys, "platform", "darwin"), self.assertRaisesRegex(
            RuntimeError, "namespace unavailable"
        ):
            gate.offline_namespace()

    def test_archive_is_exact_tracked_snapshot_not_worktree(self):
        with tempfile.TemporaryDirectory() as folder:
            repo = Path(folder) / "repo"
            repo.mkdir()
            def git(*args):
                return subprocess.run(["git", "-C", str(repo), *args], check=True,
                                      capture_output=True)
            git("init")
            (repo / "tracked.txt").write_text("committed", encoding="utf-8")
            git("add", "tracked.txt")
            git("-c", "user.email=fixture@example.invalid", "-c", "user.name=Fixture",
                "commit", "-m", "fixture")
            sha = git("rev-parse", "HEAD").stdout.decode().strip()
            (repo / "tracked.txt").write_text("dirty", encoding="utf-8")
            (repo / ".env").write_text("fixture-not-a-real-secret", encoding="utf-8")
            work = Path(folder) / "snapshot"
            work.mkdir()
            with patch.object(gate, "ROOT", repo):
                self.assertEqual(gate.read_tree(sha), {"tracked.txt": "100644"})
                gate.exact_snapshot(sha, work / "source", {"tracked.txt"})
            self.assertEqual((work / "source/tracked.txt").read_text(), "committed")
            self.assertFalse((work / "source/.env").exists())
            self.assertEqual((repo / "tracked.txt").read_text(), "dirty")


if __name__ == "__main__":
    unittest.main()
