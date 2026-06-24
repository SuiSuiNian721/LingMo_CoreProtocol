import json
import unittest

from src.math.runtime.integral_runner import IntegralPolicyError, execute_integral


VALID_PLAN = {
    "version": 1,
    "steps": [
        {"tool": "validate_integral"},
        {"tool": "adaptive_integral", "tolerance": 1e-6},
        {"tool": "riemann_animation", "grids": [4, 8], "sample": "midpoint"},
        {"tool": "iterated_slices", "outerAxis": "y", "sliceCount": 4},
        {"tool": "compose_scene", "primary": "riemann", "secondary": "slices"},
    ],
}


class IntegralRunnerTests(unittest.TestCase):
    def run_case(self, expression, bounds=(-1, 1, 0, 1), plan=VALID_PLAN):
        emitted = []
        payload = {
            "expression": expression,
            "xMin": bounds[0],
            "xMax": bounds[1],
            "yMin": bounds[2],
            "yMax": bounds[3],
            "intent": "",
        }
        execute_integral(json.dumps(payload), json.dumps(plan), emitted.append)
        return emitted

    def test_constant_matches_rectangle_area(self):
        reference = self.run_case("1", (0, 2, 0, 3))[0]
        self.assertAlmostEqual(reference["referenceValue"], 6.0, places=6)

    def test_rejects_attributes_imports_unknown_names_and_extreme_power(self):
        for expression in (
            "x.__class__",
            "__import__('os')",
            "open('x')",
            "z + 1",
            "10 ** 1000000",
        ):
            with self.subTest(expression=expression), self.assertRaises(IntegralPolicyError):
                self.run_case(expression)

    def test_rejects_non_finite_or_undefined_samples(self):
        with self.assertRaises(IntegralPolicyError):
            self.run_case("1 / x", (-1, 1, 0, 1))

    def test_rejects_invalid_plan_even_inside_worker(self):
        invalid = {**VALID_PLAN, "steps": list(reversed(VALID_PLAN["steps"]))}
        with self.assertRaises(IntegralPolicyError):
            self.run_case("x", plan=invalid)


if __name__ == "__main__":
    unittest.main()
