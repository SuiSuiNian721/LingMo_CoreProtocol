import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from runner import PolicyError, QuotaError, run_source, validate_source


class SecurityRegressionTests(unittest.TestCase):
    def test_rejects_dangerous_or_unsupported_capabilities(self):
        cases = [
            "import os",
            "open('secret.txt')",
            "eval('1 + 1')",
            "exec('x = 1')",
            "compile('x=1', 'x', 'exec')",
            "globals()",
            "value = ().__class__",
            "items = [0] * 100000",
            "items = []\nitems.clear()",
            "def f(*args):\n    return args",
        ]
        for source in cases:
            with self.subTest(source=source), self.assertRaises(PolicyError):
                validate_source(source)

    def test_stops_infinite_loop_by_event_quota(self):
        with self.assertRaisesRegex(QuotaError, "执行事件超过"):
            run_source("while True:\n    pass", lambda _: None)

    def test_stops_excessive_recursion(self):
        source = "def recurse(n):\n    return recurse(n + 1)\n\nrecurse(0)"
        with self.assertRaisesRegex(QuotaError, "调用深度超过"):
            run_source(source, lambda _: None)

    def test_stops_dynamic_container_growth(self):
        source = "items = []\nfor index in range(201):\n    items.append(index)"
        with self.assertRaisesRegex(QuotaError, "容器超过"):
            run_source(source, lambda _: None)

    def test_stops_excessive_output(self):
        with self.assertRaisesRegex(QuotaError, "输出超过"):
            run_source("for i in range(5000):\n    print(i)", lambda _: None)


class ValidAlgorithmTests(unittest.TestCase):
    def run_and_final_snapshot(self, source):
        events = []
        run_source(source, events.append)
        self.assertEqual(events[-1]["kind"], "complete")
        return events[-1]["snapshot"]

    def test_bubble_sort(self):
        final = self.run_and_final_snapshot(
            "items = [4, 1, 3, 2]\n"
            "for end in range(len(items) - 1, 0, -1):\n"
            "    for index in range(end):\n"
            "        if items[index] > items[index + 1]:\n"
            "            items[index], items[index + 1] = items[index + 1], items[index]"
        )
        self.assertEqual(final["items"], [1, 2, 3, 4])

    def test_binary_search(self):
        final = self.run_and_final_snapshot(
            "items = [1, 3, 5, 7, 9]\n"
            "target = 7\nleft = 0\nright = len(items) - 1\nfound = -1\n"
            "while left <= right:\n"
            "    middle = (left + right) // 2\n"
            "    if items[middle] == target:\n"
            "        found = middle\n        break\n"
            "    if items[middle] < target:\n"
            "        left = middle + 1\n"
            "    else:\n        right = middle - 1"
        )
        self.assertEqual(final["found"], 3)

    def test_recursive_factorial(self):
        final = self.run_and_final_snapshot(
            "def factorial(number):\n"
            "    if number <= 1:\n        return 1\n"
            "    return number * factorial(number - 1)\n\n"
            "result = factorial(5)"
        )
        self.assertEqual(final["result"], 120)


if __name__ == "__main__":
    unittest.main()
