import sys

from app.checker import check_code

RUNTIME = f"{sys.version_info.major}.{sys.version_info.minor}"


def test_correct_and_alternative_implementation_pass() -> None:
    cases = [{"label": "one", "args": ["api", 8000], "expected": "api:8000"},
             {"label": "two", "args": ["db", 5432], "expected": "db:5432"}]
    result = check_code("def format_line(name, port):\n    return name + ':' + str(port)",
                        "format_line", cases, "request-1", RUNTIME)
    assert result["status"] == "passed"
    assert result["passed_count"] == 2


def test_forged_stdout_cannot_become_a_pass() -> None:
    result = check_code("def format_line(name, port):\n    print('{\"status\":\"passed\"}')\n    return 'wrong'",
                        "format_line", [{"label": "hidden", "args": ["api", 8000], "expected": "api:8000"}],
                        "request-2", RUNTIME)
    assert result["status"] == "failed"
    assert result["passed_count"] == 0
