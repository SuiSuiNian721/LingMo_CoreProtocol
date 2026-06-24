"""Restricted teaching-Python runner used inside the disposable Pyodide Worker."""

from __future__ import annotations

import ast
import sys
from typing import Any, Callable

MAX_SOURCE = 12_000
MAX_AST_NODES = 2_000
MAX_EVENTS = 5_000
MAX_OUTPUT = 4_000
MAX_DEPTH = 40
MAX_CONTAINER = 200

SAFE_BUILTINS = {
    "range": range,
    "len": len,
    "enumerate": enumerate,
    "min": min,
    "max": max,
    "sum": sum,
    "abs": abs,
    "bool": bool,
    "int": int,
    "float": float,
    "str": str,
    "list": list,
    "tuple": tuple,
    "dict": dict,
}

IMPORT_PACKAGES = {
    "math": None,
    "numpy": "numpy",
    "scipy": "scipy",
    "cvxpy": "cvxpy-base",
}

DENIED_ATTRIBUTES = {
    "ctypeslib",
    "f2py",
    "load",
    "save",
    "memmap",
    "fromfile",
    "tofile",
}

SAFE_METHODS = {
    "append",
    "pop",
    "insert",
    "remove",
    "reverse",
    "sort",
    "tolist",
    "reshape",
    "flatten",
    "astype",
    "item",
    "solve",
    "value",
}

ALLOWED_NODES = (
    ast.Module,
    ast.Expr,
    ast.Assign,
    ast.AugAssign,
    ast.FunctionDef,
    ast.arguments,
    ast.arg,
    ast.Return,
    ast.If,
    ast.For,
    ast.While,
    ast.Break,
    ast.Continue,
    ast.Pass,
    ast.Call,
    ast.keyword,
    ast.Name,
    ast.Load,
    ast.Store,
    ast.Constant,
    ast.List,
    ast.Tuple,
    ast.Dict,
    ast.Subscript,
    ast.Slice,
    ast.BinOp,
    ast.BoolOp,
    ast.UnaryOp,
    ast.Compare,
    ast.IfExp,
    ast.Attribute,
    ast.Import,
    ast.ImportFrom,
    ast.alias,
    ast.Add,
    ast.Sub,
    ast.Mult,
    ast.Div,
    ast.FloorDiv,
    ast.Mod,
    ast.Pow,
    ast.And,
    ast.Or,
    ast.Not,
    ast.USub,
    ast.UAdd,
    ast.Eq,
    ast.NotEq,
    ast.Lt,
    ast.LtE,
    ast.Gt,
    ast.GtE,
)

OPS = {
    ast.Gt: ">",
    ast.GtE: ">=",
    ast.Lt: "<",
    ast.LtE: "<=",
    ast.Eq: "==",
    ast.NotEq: "!=",
}


class PolicyError(Exception):
    """Source is unsafe or outside the documented teaching subset."""


class QuotaError(Exception):
    """Execution exceeded a deterministic resource quota."""


class Policy(ast.NodeVisitor):
    def __init__(self, user_functions: set[str], imported_names: set[str]):
        self.user_functions = user_functions
        self.imported_names = imported_names

    def visit(self, node: ast.AST) -> Any:
        if not isinstance(node, ALLOWED_NODES):
            raise PolicyError(f"B2 暂不支持 {type(node).__name__}")
        return super().visit(node)

    def visit_FunctionDef(self, node: ast.FunctionDef) -> None:
        if node.decorator_list:
            raise PolicyError("B2 暂不支持装饰器")
        if node.args.vararg or node.args.kwarg or node.args.kwonlyargs:
            raise PolicyError("B2 暂不支持可变参数或仅关键字参数")
        self.generic_visit(node)

    def visit_Name(self, node: ast.Name) -> None:
        if node.id.startswith("__"):
            raise PolicyError("禁止访问双下划线名称")

    def visit_Import(self, node: ast.Import) -> None:
        for alias in node.names:
            root = alias.name.split(".", 1)[0]
            if root not in IMPORT_PACKAGES:
                raise PolicyError(f"禁止导入 {alias.name}")

    def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
        if node.level or not node.module:
            raise PolicyError("禁止相对导入")
        root = node.module.split(".", 1)[0]
        if root not in IMPORT_PACKAGES:
            raise PolicyError(f"禁止导入 {node.module}")
        for alias in node.names:
            if alias.name == "*":
                raise PolicyError("禁止星号导入")
            if alias.name.startswith("__") or alias.name in DENIED_ATTRIBUTES:
                raise PolicyError(f"禁止导入 {alias.name}")

    def visit_Attribute(self, node: ast.Attribute) -> None:
        if node.attr.startswith("__"):
            raise PolicyError("禁止访问双下划线属性")
        if node.attr in DENIED_ATTRIBUTES:
            raise PolicyError(f"禁止访问属性 {node.attr}")
        root: ast.AST = node
        while isinstance(root, ast.Attribute):
            root = root.value
        imported_root = isinstance(root, ast.Name) and root.id in self.imported_names
        if not imported_root and node.attr not in SAFE_METHODS:
            raise PolicyError(f"B2 暂不支持属性 {node.attr}")
        self.visit(node.value)

    def visit_Constant(self, node: ast.Constant) -> None:
        if isinstance(node.value, int) and abs(node.value) > 1_000_000:
            raise PolicyError("整数字面量过大")
        if isinstance(node.value, str) and len(node.value) > 1_000:
            raise PolicyError("字符串字面量过长")

    def visit_List(self, node: ast.List) -> None:
        if len(node.elts) > MAX_CONTAINER:
            raise PolicyError("列表字面量过大")
        self.generic_visit(node)

    def visit_Tuple(self, node: ast.Tuple) -> None:
        if len(node.elts) > MAX_CONTAINER:
            raise PolicyError("元组字面量过大")
        self.generic_visit(node)

    def visit_Dict(self, node: ast.Dict) -> None:
        if len(node.keys) > MAX_CONTAINER:
            raise PolicyError("字典字面量过大")
        self.generic_visit(node)

    def visit_BinOp(self, node: ast.BinOp) -> None:
        if isinstance(node.op, ast.Mult):
            integers = [
                child.value
                for child in (node.left, node.right)
                if isinstance(child, ast.Constant)
                and isinstance(child.value, int)
                and not isinstance(child.value, bool)
            ]
            if integers and max(map(abs, integers)) > 10_000:
                raise PolicyError("重复或乘法规模过大")
        if isinstance(node.op, ast.Pow) and isinstance(node.right, ast.Constant):
            if isinstance(node.right.value, int) and node.right.value > 12:
                raise PolicyError("幂运算规模过大")
        self.generic_visit(node)

    def visit_Call(self, node: ast.Call) -> None:
        if isinstance(node.func, ast.Name):
            allowed = (
                node.func.id in SAFE_BUILTINS
                or node.func.id in self.user_functions
                or node.func.id in self.imported_names
                or node.func.id == "print"
            )
            if not allowed:
                raise PolicyError(f"禁止调用 {node.func.id}")
        elif isinstance(node.func, ast.Attribute):
            self.visit(node.func)
        else:
            raise PolicyError("仅支持白名单函数调用")
        for argument in node.args:
            self.visit(argument)
        for keyword in node.keywords:
            self.visit(keyword)


class Instrument(ast.NodeTransformer):
    def visit_Compare(self, node: ast.Compare) -> ast.AST:
        self.generic_visit(node)
        if len(node.ops) != 1 or type(node.ops[0]) not in OPS:
            raise PolicyError("B2 暂不支持链式或成员比较")
        left = node.left
        right = node.comparators[0]
        operator = OPS[type(node.ops[0])]
        if (
            isinstance(left, ast.Subscript)
            and isinstance(right, ast.Subscript)
            and isinstance(left.value, ast.Name)
            and isinstance(right.value, ast.Name)
            and not isinstance(left.slice, ast.Slice)
            and not isinstance(right.slice, ast.Slice)
        ):
            call = ast.Call(
                func=ast.Name(id="__trace_index_compare", ctx=ast.Load()),
                args=[
                    left.value,
                    left.slice,
                    right.value,
                    right.slice,
                    ast.Constant(operator),
                    ast.Constant(node.lineno),
                    ast.Constant(left.value.id),
                    ast.Constant(right.value.id),
                ],
                keywords=[],
            )
        else:
            call = ast.Call(
                func=ast.Name(id="__trace_compare", ctx=ast.Load()),
                args=[left, right, ast.Constant(operator), ast.Constant(node.lineno)],
                keywords=[],
            )
        return ast.copy_location(call, node)


def _imported_names(tree: ast.Module) -> set[str]:
    names: set[str] = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                names.add(alias.asname or alias.name.split(".", 1)[0])
        elif isinstance(node, ast.ImportFrom):
            for alias in node.names:
                names.add(alias.asname or alias.name)
    return names


def validate_source(source: str) -> ast.Module:
    if len(source) > MAX_SOURCE:
        raise PolicyError("源码超过 12000 字符")
    tree = ast.parse(source, filename="<user>", mode="exec")
    if sum(1 for _ in ast.walk(tree)) > MAX_AST_NODES:
        raise PolicyError("代码结构过大")
    user_functions = {node.name for node in ast.walk(tree) if isinstance(node, ast.FunctionDef)}
    Policy(user_functions, _imported_names(tree)).visit(tree)
    return tree


def required_imports(source: str) -> list[str]:
    tree = validate_source(source)
    roots: list[str] = []
    for node in ast.walk(tree):
        names: list[str] = []
        if isinstance(node, ast.Import):
            names = [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom) and node.module:
            names = [node.module]
        for name in names:
            root = name.split(".", 1)[0]
            if IMPORT_PACKAGES[root] and root not in roots:
                roots.append(root)
    return roots


def _safe(value: Any, depth: int = 0) -> Any:
    if depth > 4:
        return "<depth-limit>"
    if value is None or isinstance(value, (bool, int, float)):
        return value
    if isinstance(value, str):
        return value[:1_000]
    module = type(value).__module__.split(".", 1)[0]
    if module == "numpy" and hasattr(value, "item") and not hasattr(value, "shape"):
        return _safe(value.item(), depth + 1)
    if module == "numpy" and hasattr(value, "size") and hasattr(value, "tolist"):
        if int(value.size) > MAX_CONTAINER:
            raise QuotaError("NumPy 数组超过 200 项")
        return _safe(value.tolist(), depth + 1)
    if isinstance(value, (list, tuple)):
        if len(value) > MAX_CONTAINER:
            raise QuotaError("容器超过 200 项")
        return [_safe(item, depth + 1) for item in value]
    if isinstance(value, dict):
        if len(value) > MAX_CONTAINER:
            raise QuotaError("容器超过 200 项")
        return {str(key)[:80]: _safe(item, depth + 1) for key, item in value.items()}
    if callable(value):
        return "<function>"
    return f"<{type(value).__name__}>"


def run_source(source: str, emit: Callable[[dict[str, Any]], None]) -> None:
    tree = Instrument().visit(validate_source(source))
    ast.fix_missing_locations(tree)
    state = {"step": 0, "output": 0, "depth": 0}
    latest: dict[str, Any] = {}

    def snapshot(frame: Any) -> dict[str, Any]:
        return {key: _safe(value) for key, value in frame.f_locals.items() if not key.startswith("__")}

    def send(kind: str, frame: Any, payload: dict[str, Any] | None = None, line: int | None = None) -> None:
        state["step"] += 1
        if state["step"] > MAX_EVENTS:
            raise QuotaError("执行事件超过 5000")
        current = snapshot(frame)
        latest.clear()
        latest.update(current)
        emit({
            "version": 1,
            "step": state["step"],
            "kind": kind,
            "line": frame.f_lineno if line is None else line,
            "frameId": frame.f_code.co_name,
            "snapshot": current,
            "payload": payload or {},
        })

    def trace(frame: Any, event: str, arg: Any) -> Any:
        if frame.f_code.co_filename != "<user>":
            return trace
        if event == "call":
            state["depth"] += 1
            if state["depth"] > MAX_DEPTH:
                raise QuotaError("调用深度超过 40")
            send("call", frame)
        elif event == "line":
            send("line", frame)
        elif event == "return":
            send("return", frame, {"value": _safe(arg)})
            state["depth"] = max(0, state["depth"] - 1)
        return trace

    def safe_print(*args: Any, **_: Any) -> None:
        text = " ".join(map(str, args)) + "\n"
        state["output"] += len(text)
        if state["output"] > MAX_OUTPUT:
            raise QuotaError("输出超过 4000 字符")
        send("stdout", sys._getframe(1), {"text": text})

    def compare_values(left: Any, right: Any, operator: str) -> bool:
        if operator == ">":
            return left > right
        if operator == ">=":
            return left >= right
        if operator == "<":
            return left < right
        if operator == "<=":
            return left <= right
        if operator == "==":
            return left == right
        return left != right

    def trace_compare(left: Any, right: Any, operator: str, line: int) -> bool:
        result = compare_values(left, right, operator)
        send("compare", sys._getframe(1), {
            "left": _safe(left),
            "right": _safe(right),
            "operator": operator,
            "result": result,
            "sourceLine": line,
        }, line=line)
        return result

    def trace_index_compare(
        left_container: Any,
        left_index: Any,
        right_container: Any,
        right_index: Any,
        operator: str,
        line: int,
        left_path: str,
        right_path: str,
    ) -> bool:
        left = left_container[left_index]
        right = right_container[right_index]
        result = compare_values(left, right, operator)
        send("compare", sys._getframe(1), {
            "left": _safe(left),
            "right": _safe(right),
            "operator": operator,
            "result": result,
            "sourceLine": line,
            "operands": [
                {"path": left_path, "index": _safe(left_index)},
                {"path": right_path, "index": _safe(right_index)},
            ],
        }, line=line)
        return result

    def safe_import(name: str, globals: Any = None, locals: Any = None, fromlist: Any = (), level: int = 0) -> Any:
        root = name.split(".", 1)[0]
        if level or root not in IMPORT_PACKAGES:
            raise PolicyError(f"禁止导入 {name}")
        return __import__(name, globals, locals, fromlist, 0)

    env: dict[str, Any] = {
        "__builtins__": dict(SAFE_BUILTINS, print=safe_print, __import__=safe_import),
        "__trace_compare": trace_compare,
        "__trace_index_compare": trace_index_compare,
    }

    try:
        sys.settrace(trace)
        exec(compile(tree, "<user>", "exec"), env, env)
        final_snapshot = {key: _safe(value) for key, value in env.items() if not key.startswith("__")}
        state["step"] += 1
        emit({
            "version": 1,
            "step": state["step"],
            "kind": "complete",
            "line": None,
            "frameId": "<module>",
            "snapshot": final_snapshot,
            "payload": {},
        })
    except (PolicyError, QuotaError):
        raise
    except Exception as error:
        state["step"] += 1
        emit({
            "version": 1,
            "step": state["step"],
            "kind": "exception",
            "line": getattr(error, "lineno", None),
            "frameId": "<module>",
            "snapshot": dict(latest),
            "payload": {"type": type(error).__name__, "message": str(error)[:300]},
        })
        raise
    finally:
        sys.settrace(None)
