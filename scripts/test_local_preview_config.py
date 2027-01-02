"""Synthetic local-preview predicate checks: no Docker, .env, secrets or services."""

import copy
import json
import subprocess
import sys
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("local_preview.sh")


def load_predicate():
    # Test the exact first embedded configuration predicate, not a duplicate.
    source = SCRIPT.read_text(encoding="utf-8")
    return source.split("python3 -I -c '", 1)[1].split("\n'; then", 1)[0]


def synthetic_config():
    def port(number):
        return [{"host_ip": "127.0.0.1", "published": str(number), "target": number, "protocol": "tcp"}]

    return {"services": {
        "web": {"ports": port(3000), "environment": {"NEXT_PUBLIC_API_URL": "http://localhost:8000"}},
        "api": {"ports": port(8000), "environment": {"ENVIRONMENT": "development", "ALLOW_DEMO_USER": "false"}},
        "postgres": {"ports": []},
        "sandbox": {
            "ports": [], "network_mode": "none", "read_only": True, "cap_drop": ["ALL"],
            "security_opt": ["no-new-privileges:true"],
            "volumes": [{"type": "volume", "target": "/run/sandbox"}],
        },
    }}


class LocalPreviewPredicateTests(unittest.TestCase):
    def check(self, config):
        receipt = subprocess.run(
            [sys.executable, "-I", "-c", load_predicate()],
            input=json.dumps(config), text=True, capture_output=True, check=False,
        )
        return receipt.returncode == 0

    def test_enabled_serializations(self):
        for value in ("no-new-privileges:true", "no-new-privileges=true"):
            config = synthetic_config()
            config["services"]["sandbox"]["security_opt"] = [value]
            with self.subTest(value=value):
                self.assertTrue(self.check(config))

    def test_disabled_absent_and_ambiguous_options_fail(self):
        for options in (
            [], ["no-new-privileges:false"], ["no-new-privileges=false"],
            ["no-new-privileges"], ["no-new-privileges:unknown"],
            ["no-new-privileges:true", "no-new-privileges:false"],
            ["no-new-privileges:true", "no-new-privileges=true"],
            "no-new-privileges:true", [True],
        ):
            with self.subTest(options=options):
                config = synthetic_config()
                config["services"]["sandbox"]["security_opt"] = options
                self.assertFalse(self.check(config))

    def test_existing_boundaries_still_reject(self):
        baseline = synthetic_config()
        for service, patch in (
            ("web", {"ports": [{"host_ip": "0.0.0.0", "published": "3000", "target": 3000}]}),
            ("api", {"environment": {"ENVIRONMENT": "production", "ALLOW_DEMO_USER": "false"}}),
            ("postgres", {"ports": [{"published": "5432"}]}),
            ("sandbox", {"network_mode": "bridge"}),
            ("sandbox", {"read_only": False}),
        ):
            config = copy.deepcopy(baseline)
            config["services"][service].update(patch)
            with self.subTest(service=service, patch=patch):
                self.assertFalse(self.check(config))


if __name__ == "__main__":
    unittest.main()
