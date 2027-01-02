"""Synthetic only: no Docker, env file, keys, or real deployment access."""

import copy
import io
import json
import unittest
from contextlib import redirect_stdout
from unittest.mock import patch

from check_production_config import check_config, main


def example_config():
    return {"services": {
        "web": {
            "command": ["npm", "run", "start"],
            "environment": {"NEXT_PUBLIC_API_URL": "https://api.example.invalid"},
        },
        "api": {
            "command": ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"],
            "environment": {
                "ENVIRONMENT": "production", "ALLOW_DEMO_USER": "false", "AI_ALLOW_PRIVATE_ENDPOINTS": "false",
                "JWT_SECRET": "synthetic-not-secret-" * 3,
                "SANDBOX_SHARED_TOKEN": "synthetic-runner-not-secret-" * 2,
                "SANDBOX_UDS_PATH": "/run/sandbox/sandbox.sock",
                "CORS_ORIGINS": "https://app.example.invalid",
                "DATABASE_URL": "postgresql+asyncpg://demo:synthetic-database-not-secret@postgres:5432/demo",
            },
            "volumes": [{"type": "volume", "source": "sandbox-socket", "target": "/run/sandbox"}],
        },
        "postgres": {"environment": {"POSTGRES_PASSWORD": "synthetic-database-not-secret", "POSTGRES_USER": "demo"}},
        "sandbox": {
            "network_mode": "none", "read_only": True, "cap_drop": ["ALL"],
            "security_opt": ["no-new-privileges:true"], "pids_limit": 64, "mem_limit": 256 * 1024**2, "cpus": 0.5,
            "tmpfs": ["/tmp:rw,noexec,nosuid,size=32m"],
            "volumes": [{"type": "volume", "source": "sandbox-socket", "target": "/run/sandbox"}],
            "environment": {"SANDBOX_SHARED_TOKEN": "synthetic-runner-not-secret-" * 2},
        },
    }}


class ProductionChecklistTests(unittest.TestCase):
    def test_fixture_passes_without_values_or_mutation(self):
        config = example_config()
        before = copy.deepcopy(config)
        results = check_config(config)
        self.assertTrue(all(passed for _, passed in results), results)
        self.assertEqual(config, before)
        output = io.StringIO()
        with patch("sys.stdin", io.StringIO(json.dumps(config))), redirect_stdout(output):
            self.assertEqual(main(), 0)
        report = output.getvalue()
        self.assertIn("PASS:", report)
        self.assertIn("unverified", report)
        self.assertNotIn("synthetic", report)
        self.assertNotIn("example.invalid", report)

    def test_known_development_values_fail(self):
        config = example_config()
        services = config["services"]
        services["api"]["environment"].update({
            "ENVIRONMENT": "development", "ALLOW_DEMO_USER": "true", "AI_ALLOW_PRIVATE_ENDPOINTS": "true",
            "JWT_SECRET": "replace-with-a-long-random-secret-before-production",
            "SANDBOX_SHARED_TOKEN": "local-development-sandbox-token",
            "CORS_ORIGINS": "http://localhost:3000",
        })
        services["web"]["command"] = ["npm", "run", "dev"]
        services["web"]["environment"]["NEXT_PUBLIC_API_URL"] = "http://localhost:8000"
        services["api"]["command"] = ["uvicorn", "app.main:app", "--reload"]
        services["postgres"]["ports"] = [{"target": 5432, "published": "5432"}]
        results = dict(check_config(config))
        self.assertFalse(results["API production environment"])
        self.assertFalse(results["Demo login explicitly disabled"])
        self.assertFalse(results["Private AI endpoints explicitly disabled"])
        self.assertFalse(results["JWT secret present, length and known-default check"])
        self.assertFalse(results["Shared sandbox token present, nondefault and matching"])
        self.assertFalse(results["HTTPS-only explicit CORS origins"])
        self.assertFalse(results["HTTPS public API URL configured"])
        self.assertFalse(results["Explicit web production start command"])
        self.assertFalse(results["Explicit API start without known reload option"])
        self.assertFalse(results["No published Postgres or runner ports"])

    def test_runner_drift_and_token_mismatch_fail(self):
        config = example_config()
        runner = config["services"]["sandbox"]
        runner.update({"network_mode": "bridge", "read_only": False, "privileged": True,
                       "tmpfs": ["/tmp:rw,size=32m"], "pids_limit": 1000, "mem_limit": "1g"})
        runner["environment"]["SANDBOX_SHARED_TOKEN"] = "different"
        runner["volumes"].append({"type": "bind", "source": "/host", "target": "/host"})
        results = dict(check_config(config))
        for check in ("Runner network disabled", "Runner read-only filesystem", "Runner no privilege escalation or devices",
                      "Runner dedicated Unix socket volume only", "Runner restricted /tmp", "Runner PID/memory/CPU constraints retained",
                      "Shared sandbox token present, nondefault and matching"):
            self.assertFalse(results[check])

    def test_malformed_input_does_not_echo(self):
        output = io.StringIO()
        with patch("sys.stdin", io.StringIO("{invalid-secret-string")), redirect_stdout(output):
            self.assertEqual(main(), 1)
        self.assertIn("FAIL", output.getvalue())
        self.assertNotIn("invalid-secret-string", output.getvalue())
        self.assertFalse(all(passed for _, passed in check_config({})))


if __name__ == "__main__":
    unittest.main()
