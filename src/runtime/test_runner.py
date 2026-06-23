import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from runner import PolicyError, QuotaError, run_source, validate_source


class PolicyTests(unittest.TestCase):
    def test_rejects_import_and_dunder_access(self):
        for source in ("import os", "value.__class__"):
            with self.subTest(source=source), self.assertRaises(PolicyError):
                validate_source(source)

    def test_distinguishes_unsupported_attribute(self):
        with self.assertRaisesRegex(PolicyError, "B1 暂不支持属性"):
            validate_source("items = []\nitems.sort()")

    def test_rejects_large_repetition(self):
        with self.assertRaisesRegex(PolicyError, "规模过大"):
            validate_source("items = [0] * 100000")


class TraceTests(unittest.TestCase):
    def test_traces_final_list_state(self):
        events = []
        run_source("items = [3, 1]\nitems[0], items[1] = items[1], items[0]", events.append)

        self.assertEqual(events[-1]["kind"], "complete")
        self.assertEqual(events[-1]["snapshot"]["items"], [1, 3])

    def test_emits_comparison_fact(self):
        events = []
        run_source("items = [3, 1]\nresult = items[0] > items[1]", events.append)

        comparison = next(event for event in events if event["kind"] == "compare")
        self.assertEqual(comparison["payload"], {
            "left": 3,
            "right": 1,
            "operator": ">",
            "result": True,
            "sourceLine": 2,
        })

    def test_caps_print_output(self):
        with self.assertRaises(QuotaError):
            run_source("print('x' * 5000)", lambda _: None)


if __name__ == "__main__":
    unittest.main()
