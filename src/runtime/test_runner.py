import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from runner import PolicyError, QuotaError, required_imports, run_source, validate_source


class PolicyTests(unittest.TestCase):
    def test_rejects_import_and_dunder_access(self):
        for source in ("import os", "value.__class__"):
            with self.subTest(source=source), self.assertRaises(PolicyError):
                validate_source(source)

    def test_discovers_fixed_pyodide_import_roots(self):
        self.assertEqual(
            required_imports("import math\nimport numpy as np\nfrom scipy import optimize"),
            ["numpy", "scipy"],
        )

    def test_accepts_cvxpy_and_rejects_unknown_or_dangerous_imports(self):
        validate_source("import cvxpy as cp")
        for source in (
            "import os",
            "import js",
            "import micropip",
            "from .local import value",
            "from numpy import *",
        ):
            with self.subTest(source=source), self.assertRaises(PolicyError):
                validate_source(source)

    def test_distinguishes_unsupported_attribute(self):
        with self.assertRaises(PolicyError):
            validate_source("items = []\nitems.clear()")

    def test_rejects_large_repetition(self):
        with self.assertRaises(PolicyError):
            validate_source("items = [0] * 100000")


class TraceTests(unittest.TestCase):
    def test_traces_final_list_state(self):
        events = []
        run_source("items = [3, 1]\nitems[0], items[1] = items[1], items[0]", events.append)

        self.assertEqual(events[-1]["kind"], "complete")
        self.assertEqual(events[-1]["snapshot"]["items"], [1, 3])

    def test_emits_comparison_fact_with_exact_operands(self):
        events = []
        run_source("items = [3, 1]\nresult = items[0] > items[1]", events.append)

        comparison = next(event for event in events if event["kind"] == "compare")
        self.assertEqual(comparison["payload"], {
            "left": 3,
            "right": 1,
            "operator": ">",
            "result": True,
            "sourceLine": 2,
            "operands": [
                {"path": "items", "index": 0},
                {"path": "items", "index": 1},
            ],
        })

    def test_subscript_compare_reports_indices_without_double_evaluation(self):
        source = (
            "items = [7, 3]\n"
            "calls = [0]\n"
            "def next_index():\n"
            "    calls[0] += 1\n"
            "    return 0\n"
            "result = items[next_index()] > items[1]"
        )
        events = []
        run_source(source, events.append)

        comparison = next(event for event in events if event["kind"] == "compare")
        self.assertEqual(comparison["payload"]["operands"], [
            {"path": "items", "index": 0},
            {"path": "items", "index": 1},
        ])
        self.assertEqual(events[-1]["snapshot"]["calls"], [1])

    def test_caps_print_output(self):
        with self.assertRaises(QuotaError):
            run_source("print('x' * 5000)", lambda _: None)


if __name__ == "__main__":
    unittest.main()
