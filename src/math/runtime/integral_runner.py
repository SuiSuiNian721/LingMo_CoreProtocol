"""Deterministic, restricted tools for rectangular double integrals."""

from __future__ import annotations

import ast
import json
import math
from typing import Any, Callable

MAX_EVALUATIONS = 50_000
EXPECTED_TOOLS = [
    "validate_integral",
    "adaptive_integral",
    "riemann_animation",
    "iterated_slices",
    "compose_scene",
]
ALLOWED_NAMES = {"x", "y", "pi", "e"}
ALLOWED_FUNCTIONS = {
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "exp": math.exp,
    "log": math.log,
    "sqrt": math.sqrt,
    "abs": abs,
}
ALLOWED_NODES = (
    ast.Expression,
    ast.Constant,
    ast.Name,
    ast.BinOp,
    ast.UnaryOp,
    ast.Call,
    ast.Add,
    ast.Sub,
    ast.Mult,
    ast.Div,
    ast.Pow,
    ast.USub,
    ast.UAdd,
    ast.Load,
)


class IntegralPolicyError(Exception):
    """Input or plan is outside the integral tool policy."""


class IntegralQuotaError(Exception):
    """A deterministic resource quota was exceeded."""


def validate_plan(plan: dict[str, Any]) -> None:
    steps = plan.get("steps", [])
    if plan.get("version") != 1 or [step.get("tool") for step in steps] != EXPECTED_TOOLS:
        raise IntegralPolicyError("工具计划结构或顺序无效")
    tolerance = steps[1].get("tolerance")
    grids = steps[2].get("grids")
    slices = steps[3].get("sliceCount")
    if isinstance(tolerance, bool) or not isinstance(tolerance, (int, float)) or not 1e-8 <= tolerance <= 1e-3:
        raise IntegralPolicyError("积分容差超限")
    if (
        not isinstance(grids, list)
        or not 1 <= len(grids) <= 4
        or any(isinstance(grid, bool) or not isinstance(grid, int) or not 2 <= grid <= 32 for grid in grids)
        or any(left >= right for left, right in zip(grids, grids[1:]))
        or steps[2].get("sample") != "midpoint"
    ):
        raise IntegralPolicyError("网格计划超限")
    if isinstance(slices, bool) or not isinstance(slices, int) or not 4 <= slices <= 24:
        raise IntegralPolicyError("切片数量超限")
    if steps[3].get("outerAxis") not in ("x", "y"):
        raise IntegralPolicyError("切片方向无效")
    if steps[4].get("primary") != "riemann" or steps[4].get("secondary") != "slices":
        raise IntegralPolicyError("动画组合无效")


def validate_input(data: dict[str, Any]) -> None:
    expression = data.get("expression")
    if not isinstance(expression, str) or not expression.strip() or len(expression) > 500:
        raise IntegralPolicyError("函数表达式无效")
    bounds = [data.get(name) for name in ("xMin", "xMax", "yMin", "yMax")]
    if any(
        isinstance(value, bool)
        or not isinstance(value, (int, float))
        or not math.isfinite(value)
        or abs(value) > 1_000_000
        for value in bounds
    ):
        raise IntegralPolicyError("定义域必须是范围内的有限数值")
    if data["xMin"] >= data["xMax"] or data["yMin"] >= data["yMax"]:
        raise IntegralPolicyError("积分上界必须大于下界")


def compile_expression(source: str) -> Callable[[float, float], float]:
    try:
        tree = ast.parse(source, filename="<integral>", mode="eval")
    except SyntaxError as error:
        raise IntegralPolicyError("函数表达式语法无效") from error
    for node in ast.walk(tree):
        if not isinstance(node, ALLOWED_NODES):
            raise IntegralPolicyError(f"不支持 {type(node).__name__}")
        if isinstance(node, ast.Name) and node.id not in ALLOWED_NAMES | set(ALLOWED_FUNCTIONS):
            raise IntegralPolicyError(f"未知名称 {node.id}")
        if isinstance(node, ast.Call):
            if not isinstance(node.func, ast.Name) or node.func.id not in ALLOWED_FUNCTIONS:
                raise IntegralPolicyError("仅支持白名单数学函数")
        if isinstance(node, ast.Constant):
            if (
                isinstance(node.value, bool)
                or not isinstance(node.value, (int, float))
                or abs(node.value) > 1_000_000
            ):
                raise IntegralPolicyError("数字常量超出允许范围")
        if (
            isinstance(node, ast.BinOp)
            and isinstance(node.op, ast.Pow)
            and isinstance(node.right, ast.Constant)
            and abs(node.right.value) > 12
        ):
            raise IntegralPolicyError("幂指数超出允许范围")
    code = compile(tree, "<integral>", "eval")

    def evaluate(x: float, y: float) -> float:
        return eval(
            code,
            {"__builtins__": {}},
            {**ALLOWED_FUNCTIONS, "pi": math.pi, "e": math.e, "x": x, "y": y},
        )

    return evaluate


def riemann_frame(
    function: Callable[[float, float], float],
    data: dict[str, Any],
    grid: int,
    reference: float,
) -> dict[str, Any]:
    dx = (data["xMax"] - data["xMin"]) / grid
    dy = (data["yMax"] - data["yMin"]) / grid
    cells: list[dict[str, float]] = []
    positive = 0.0
    negative = 0.0
    for x_index in range(grid):
        for y_index in range(grid):
            x = data["xMin"] + (x_index + 0.5) * dx
            y = data["yMin"] + (y_index + 0.5) * dy
            height = function(x, y)
            contribution = height * dx * dy
            positive += max(0.0, contribution)
            negative += min(0.0, contribution)
            cells.append({
                "x": x,
                "y": y,
                "width": dx,
                "depth": dy,
                "height": height,
                "contribution": contribution,
            })
    approximation = positive + negative
    return {
        "kind": "riemann",
        "label": f"{grid}×{grid} 中点黎曼和",
        "gridSize": grid,
        "cells": cells,
        "approximation": approximation,
        "positive": positive,
        "negative": negative,
        "error": abs(approximation - reference),
    }


def slice_frames(
    function: Callable[[float, float], float],
    data: dict[str, Any],
    outer_axis: str,
    count: int,
    reference: float,
) -> list[dict[str, Any]]:
    from scipy import integrate

    inner_axis = "x" if outer_axis == "y" else "y"
    outer_low = data[f"{outer_axis}Min"]
    outer_high = data[f"{outer_axis}Max"]
    inner_low = data[f"{inner_axis}Min"]
    inner_high = data[f"{inner_axis}Max"]
    outer_width = (outer_high - outer_low) / count
    frames: list[dict[str, Any]] = []
    positive = 0.0
    negative = 0.0
    for index in range(count):
        position = outer_low + (index + 0.5) * outer_width
        coordinates = [inner_low + (inner_high - inner_low) * point / 32 for point in range(33)]
        points = []
        for coordinate in coordinates:
            value = function(coordinate, position) if outer_axis == "y" else function(position, coordinate)
            points.append({"u": coordinate, "value": value})
        area = float(integrate.simpson([point["value"] for point in points], x=coordinates))
        contribution = area * outer_width
        positive += max(0.0, contribution)
        negative += min(0.0, contribution)
        approximation = positive + negative
        frames.append({
            "kind": "slice",
            "label": f"第 {index + 1}/{count} 个{outer_axis}方向切片",
            "slice": {"axis": outer_axis, "position": position, "points": points, "area": area},
            "approximation": approximation,
            "positive": positive,
            "negative": negative,
            "error": abs(approximation - reference),
        })
    return frames


def execute_integral(input_json: str, plan_json: str, emit: Callable[[dict[str, Any]], None]) -> None:
    from scipy import integrate

    data = json.loads(input_json)
    plan = json.loads(plan_json)
    if not isinstance(data, dict) or not isinstance(plan, dict):
        raise IntegralPolicyError("积分请求结构无效")
    validate_input(data)
    validate_plan(plan)
    function = compile_expression(data["expression"])
    evaluations = 0

    def checked(x: float, y: float) -> float:
        nonlocal evaluations
        evaluations += 1
        if evaluations > MAX_EVALUATIONS:
            raise IntegralQuotaError("函数求值超过 50000 次")
        try:
            value = float(function(x, y))
        except (ArithmeticError, TypeError, ValueError, OverflowError) as error:
            raise IntegralPolicyError("定义域内函数无法求值") from error
        if not math.isfinite(value):
            raise IntegralPolicyError("定义域内出现非有限值")
        return value

    tolerance = plan["steps"][1]["tolerance"]
    value, error = integrate.dblquad(
        lambda y, x: checked(x, y),
        data["xMin"],
        data["xMax"],
        lambda _: data["yMin"],
        lambda _: data["yMax"],
        epsabs=tolerance,
        epsrel=tolerance,
    )
    emit({"type": "reference", "referenceValue": float(value), "estimatedError": float(error)})
    step = 0
    riemann_frames = []
    for grid in plan["steps"][2]["grids"]:
        step += 1
        frame = riemann_frame(checked, data, grid, float(value))
        frame["step"] = step
        riemann_frames.append(frame)
        emit(frame)
    for frame in slice_frames(
        checked,
        data,
        plan["steps"][3]["outerAxis"],
        plan["steps"][3]["sliceCount"],
        float(value),
    ):
        step += 1
        frame["step"] = step
        emit(frame)
    finest = riemann_frames[-1]
    step += 1
    emit({
        "step": step,
        "kind": "summary",
        "label": "积分结果",
        "approximation": finest["approximation"],
        "positive": finest["positive"],
        "negative": finest["negative"],
        "error": finest["error"],
    })
