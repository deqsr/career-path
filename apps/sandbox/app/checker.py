"""Trusted parent compares function outputs with hidden cases.

Student stdout is captured separately and never interpreted as a verdict.
The sandbox container is the execution boundary; this module does not make
untrusted Python safe to run on an API host.
"""

import json
import os
import platform
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HARNESS = """import json, runpy, sys
student_path, case_path, result_path, function_name = sys.argv[1:]
scope = runpy.run_path(student_path)
args = json.loads(open(case_path, encoding='utf-8').read())['args']
actual = scope[function_name](*args)
with open(result_path, 'w', encoding='utf-8') as output:
    json.dump({'actual': actual}, output, ensure_ascii=False)
"""


def _limit_resources() -> None:
    if os.name == "nt":
        return
    import resource

    resource.setrlimit(resource.RLIMIT_CPU, (3, 4))
    resource.setrlimit(resource.RLIMIT_AS, (128 * 1024 * 1024, 128 * 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_FSIZE, (1024 * 1024, 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_NPROC, (16, 16))


def check_code(code: str, function_name: str, cases: list[dict], request_id: str,
               runtime_version: str = "3.12") -> dict:
    if not 1 <= len(code.encode("utf-8")) <= 12000 or not code.strip():
        raise ValueError("code must contain 1..12000 UTF-8 bytes")
    if not function_name.isidentifier() or not 1 <= len(cases) <= 20:
        raise ValueError("invalid function or case count")
    installed = f"{sys.version_info.major}.{sys.version_info.minor}"
    if installed != runtime_version:
        return {"request_id": request_id, "status": "unavailable", "passed_count": 0,
                "total_count": len(cases), "cases": [], "runtime_version": platform.python_version()}
    start = time.monotonic()
    results = []
    with tempfile.TemporaryDirectory(prefix="review-check-") as directory:
        root = Path(directory)
        student = root / "student.py"
        harness = root / "harness.py"
        student.write_text(code, encoding="utf-8")
        harness.write_text(HARNESS, encoding="utf-8")
        for index, case in enumerate(cases):
            remaining = 3 - (time.monotonic() - start)
            if remaining <= 0:
                return {"request_id": request_id, "status": "code_timeout", "passed_count": sum(r["passed"] for r in results),
                        "total_count": len(cases), "cases": results, "runtime_version": platform.python_version()}
            case_file = root / f"case-{index}.json"
            result_file = root / f"result-{index}.json"
            stdout_file = root / f"stdout-{index}.txt"
            stderr_file = root / f"stderr-{index}.txt"
            case_file.write_text(json.dumps({"args": case["args"]}, ensure_ascii=False), encoding="utf-8")
            try:
                with stdout_file.open("wb") as stdout, stderr_file.open("wb") as stderr:
                    completed = subprocess.run(
                        [sys.executable, "-I", "-B", str(harness), str(student),
                         str(case_file), str(result_file), function_name],
                        cwd=root, stdin=subprocess.DEVNULL, stdout=stdout, stderr=stderr,
                        timeout=remaining,
                        env={"PYTHONIOENCODING": "utf-8", "PATH": os.environ.get("PATH", "")},
                        preexec_fn=_limit_resources if os.name != "nt" else None,
                        check=False,
                    )
            except subprocess.TimeoutExpired:
                return {"request_id": request_id, "status": "code_timeout", "passed_count": sum(r["passed"] for r in results),
                        "total_count": len(cases), "cases": results, "runtime_version": platform.python_version()}
            try:
                actual = json.loads(result_file.read_text(encoding="utf-8"))["actual"] if completed.returncode == 0 else None
            except (OSError, ValueError, KeyError):
                actual = None
            passed = completed.returncode == 0 and result_file.exists() and actual == case["expected"]
            results.append({"label": case["label"], "passed": passed,
                            "expected": case["expected"], "actual": actual,
                            "explanation": None if passed else "Результат не відповідає заданому випадку або код завершився помилкою."})
    passed_count = sum(result["passed"] for result in results)
    return {"request_id": request_id,
            "status": "passed" if passed_count == len(cases) else "failed",
            "passed_count": passed_count, "total_count": len(cases),
            "cases": results, "runtime_version": platform.python_version()}
