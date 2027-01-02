"""Synthetic checks: no Docker, database connection, provider, or account."""
import tempfile
import unittest
from pathlib import Path
from urllib.parse import quote

from check_closed_pilot_config import checks

SHA = "1" * 40


class ClosedPilotChecks(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(prefix="cp-pilot-check-")
        root = Path(self.tmp.name)
        self.checkout = root / "repo"
        (self.checkout / "apps" / "api").mkdir(parents=True)
        (self.checkout / "apps" / "web").mkdir()
        self.state = root / "private"
        self.state.mkdir(mode=0o700)
        self.socket = self.state / "socket"
        self.socket.mkdir(mode=0o700)
        self.env = {
            "PILOT_BUILD_SHA": SHA, "PILOT_STATE_DIR": str(self.state),
            "PILOT_DATABASE_INTENT": "fresh-dedicated", "PILOT_WEB_HOST": "127.0.0.1",
            "PILOT_API_HOST": "127.0.0.1", "PILOT_WEB_PORT": "3110", "PILOT_API_PORT": "8110",
            "NEXT_PUBLIC_API_URL": "http://127.0.0.1:8110", "CORS_ORIGINS": "http://127.0.0.1:3110",
            "ENVIRONMENT": "production", "ALLOW_DEMO_USER": "false", "AI_ALLOW_PRIVATE_ENDPOINTS": "false",
            "RETENTION_ENABLED": "true", "RETENTION_AI_GRADING_ENABLED": "false", "RETENTION_CODE_ENABLED": "false",
            "JWT_SECRET": "synthetic-JWT-only-" + "J" * 32, "SANDBOX_SHARED_TOKEN": "synthetic-runner-only-" + "S" * 32,
            "SANDBOX_UDS_PATH": str(self.state / "disabled-runner.sock"), "SANDBOX_URL": "http://127.0.0.1:1",
            "HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "NEXT_TELEMETRY_DISABLED": "1",
            "DATABASE_URL": f"postgresql+asyncpg://synthetic@/career_dot_pilot_rehearsal?host={quote(str(self.socket), safe='')}&port=55689",
        }

    def tearDown(self):
        self.tmp.cleanup()

    def passed(self, **changes):
        return all(passed for _, passed in checks({**self.env, **changes}, self.checkout, SHA, True))

    def test_only_explicit_isolated_profiles(self):
        self.assertTrue(self.passed())
        self.assertTrue(self.passed(DATABASE_URL="postgresql+asyncpg://career_pilot_user:synthetic-password-not-real@127.0.0.1:55511/career_pilot_rehearsal"))

    def test_reject_unsafe_paths_and_flags(self):
        for key, value in {
            "PILOT_API_HOST": "0.0.0.0", "PILOT_WEB_PORT": "8110", "NEXT_PUBLIC_API_URL": "https://example.invalid",
            "CORS_ORIGINS": "*", "ALLOW_DEMO_USER": "true", "DEV_SESSION_EMAIL": "synthetic@example.invalid",
            "AI_ALLOW_PRIVATE_ENDPOINTS": "true", "RETENTION_ENABLED": "false", "RETENTION_AI_GRADING_ENABLED": "true",
            "RETENTION_CODE_ENABLED": "true", "JWT_SECRET": "change-me-before-production", "OPENAI_API_KEY": "synthetic-only",
            "SANDBOX_URL": "http://sandbox:8001", "SANDBOX_UDS_PATH": str(self.socket / "actual.sock"),
            "PILOT_DATABASE_INTENT": "reuse", "PILOT_BUILD_SHA": "0" * 40, "PILOT_STATE_DIR": str(self.checkout),
            "HF_HUB_OFFLINE": "0", "NEXT_TELEMETRY_DISABLED": "0",
            "PGHOSTADDR": "127.0.0.2", "PGSERVICE": "synthetic-other-database",
        }.items():
            with self.subTest(key=key):
                self.assertFalse(self.passed(**{key: value}))
        for value in (
            "sqlite+aiosqlite:///career.db", "postgresql+asyncpg://career:career@127.0.0.1:5432/career",
            "postgresql+asyncpg://career_pilot_user:synthetic-password-not-real@example.invalid:55511/career_pilot_rehearsal",
            self.env["DATABASE_URL"] + "&host=%2Ftmp", self.env["DATABASE_URL"].replace("55689", "8110"),
            self.env["DATABASE_URL"].replace("career_dot_pilot_rehearsal", "career"),
        ):
            with self.subTest(url=value.split(":", 1)[0]):
                self.assertFalse(self.passed(DATABASE_URL=value))

    def test_dotenv_and_existing_socket_or_nonprivate_directory_fail(self):
        (self.checkout / "apps" / "web" / ".env.local").touch()
        self.assertFalse(self.passed())
        (self.checkout / "apps" / "web" / ".env.local").unlink()
        (self.state / "disabled-runner.sock").touch()
        self.assertFalse(self.passed())
        (self.state / "disabled-runner.sock").unlink()
        self.socket.chmod(0o755)
        self.assertFalse(self.passed())
        self.socket.chmod(0o700)
        self.assertTrue(self.passed())

    def test_dirty_revision_and_missing_secrets_fail(self):
        self.assertFalse(all(passed for _, passed in checks(self.env, self.checkout, SHA, False)))
        self.assertFalse(self.passed(JWT_SECRET=""))
        self.assertFalse(self.passed(SANDBOX_SHARED_TOKEN=self.env["JWT_SECRET"]))


if __name__ == "__main__":
    unittest.main()
