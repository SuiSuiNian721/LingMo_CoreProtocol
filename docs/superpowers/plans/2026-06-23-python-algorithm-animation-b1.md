# Python Algorithm Animation B1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a public, browser-only React prototype that validates and executes a safe teaching subset of Python in a disposable Pyodide Worker, records deterministic trace steps, and synchronizes code, variables, and algorithm animation.

**Architecture:** The React main thread owns editing, playback, rendering, and the optional BYOK AI request. A disposable Worker loads pinned Pyodide, runs a Python AST validator/instrumenter, and streams versioned `TraceEvent` objects. AI may return a validated `SceneSpec`, but execution facts always come from the trace and the app always has a deterministic fallback renderer.

**Tech Stack:** React, TypeScript, Vite, Vitest, Testing Library, Zod, Web Workers, Pyodide 0.27.7, SVG/CSS animations.

---

## File map

- `package.json` — scripts and pinned frontend dependencies.
- `vite.config.ts` — Vite and Vitest configuration.
- `src/domain/trace.ts` — trace types, parsing, snapshot diffing.
- `src/domain/scene.ts` — SceneSpec schema and fallback scene selection.
- `src/domain/examples.ts` — built-in teaching examples.
- `src/runtime/protocol.ts` — Worker request/response types.
- `src/runtime/python.worker.ts` — Pyodide lifecycle and Python bridge.
- `src/runtime/runner.py` — AST validation, instrumentation, tracing, quotas.
- `src/runtime/PythonRunner.ts` — Worker timeout, termination, restart.
- `src/playback/playback.ts` — deterministic timeline reducer.
- `src/ai/sceneClient.ts` — in-memory BYOK request and response validation.
- `src/components/CodePanel.tsx` — code input and current-line display.
- `src/components/AnimationStage.tsx` — SVG/DOM trace visualization.
- `src/components/Inspector.tsx` — variables, stack, stdout, errors.
- `src/components/Timeline.tsx` — playback controls.
- `src/components/ApiSettings.tsx` — endpoint/model/key and send confirmation.
- `src/App.tsx` — feature composition and orchestration.
- `src/styles.css` — responsive visual system and transitions.
- `src/**/*.test.ts(x)` — focused unit and integration tests.
- `README.md` — run instructions, security model, and limitations.

### Task 1: Scaffold the testable frontend shell

**Files:**
- Create: `package.json`
- Create: `index.html`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/styles.css`
- Create: `src/App.test.tsx`

- [ ] **Step 1: Write the failing shell test**

```tsx
// src/App.test.tsx
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App';

describe('App', () => {
  it('renders the B1 workspace', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Python 动画实验室' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '运行代码' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Install dependencies and verify the test fails**

Run:

```powershell
npm install react react-dom zod
npm install -D typescript vite @vitejs/plugin-react vitest jsdom @testing-library/react @testing-library/jest-dom @types/react @types/react-dom
npm test -- --run src/App.test.tsx
```

Expected: FAIL because `src/App.tsx` and configuration do not exist.

- [ ] **Step 3: Add the minimal shell**

```json
// package.json
{
  "name": "python-animation-lab-b1",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "test": "vitest",
    "test:run": "vitest run"
  },
  "dependencies": {
    "react": "^19.1.0",
    "react-dom": "^19.1.0",
    "zod": "^3.25.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.6.0",
    "@testing-library/react": "^16.3.0",
    "@types/react": "^19.1.0",
    "@types/react-dom": "^19.1.0",
    "@vitejs/plugin-react": "^4.5.0",
    "jsdom": "^26.1.0",
    "typescript": "^5.8.0",
    "vite": "^6.3.0",
    "vitest": "^3.2.0"
  }
}
```

```tsx
// src/App.tsx
export default function App() {
  return (
    <main className="app-shell">
      <header><p className="eyebrow">TRACE → EXPLAIN → ANIMATE</p><h1>Python 动画实验室</h1></header>
      <button type="button">运行代码</button>
    </main>
  );
}
```

Configure `vite.config.ts` with React, `environment: 'jsdom'`, and a setup file importing `@testing-library/jest-dom/vitest`. Add standard Vite `index.html`, strict TypeScript configuration, `src/main.tsx`, and the initial dark visual tokens in `src/styles.css`.

- [ ] **Step 4: Run tests and build**

Run: `npm test -- --run src/App.test.tsx; npm run build`

Expected: one passing test and a successful Vite production build.

- [ ] **Step 5: Commit**

```powershell
git add package.json package-lock.json index.html tsconfig.json vite.config.ts src
git commit -m "chore: scaffold Python animation lab"
```

If the workspace still has no Git repository, record “commit skipped: no repository” and continue without initializing one.

### Task 2: Define trace and scene contracts

**Files:**
- Create: `src/domain/trace.ts`
- Create: `src/domain/trace.test.ts`
- Create: `src/domain/scene.ts`
- Create: `src/domain/scene.test.ts`

- [ ] **Step 1: Write contract tests**

```ts
// src/domain/trace.test.ts
import { describe, expect, it } from 'vitest';
import { inferVisualEvent } from './trace';

describe('inferVisualEvent', () => {
  it('recognizes a two-index list swap', () => {
    const before = { items: [5, 2, 9] };
    const after = { items: [2, 5, 9] };
    expect(inferVisualEvent(before, after)).toEqual({
      kind: 'swap', path: 'items', indices: [0, 1]
    });
  });
});
```

```ts
// src/domain/scene.test.ts
import { describe, expect, it } from 'vitest';
import { parseSceneSpec } from './scene';

describe('parseSceneSpec', () => {
  it('rejects executable or remote content', () => {
    expect(() => parseSceneSpec({ version: 1, views: [{ type: 'html', source: '<script />' }] })).toThrow();
  });
});
```

- [ ] **Step 2: Run tests to verify failure**

Run: `npm test -- --run src/domain`

Expected: FAIL because the domain modules do not exist.

- [ ] **Step 3: Implement versioned contracts**

```ts
// src/domain/trace.ts
export type JsonPrimitive = string | number | boolean | null;
export type SnapshotValue = JsonPrimitive | SnapshotValue[] | { [key: string]: SnapshotValue };
export type Snapshot = Record<string, SnapshotValue>;

export type TraceEvent = {
  version: 1;
  step: number;
  kind: 'line' | 'compare' | 'call' | 'return' | 'stdout' | 'exception' | 'complete';
  line: number | null;
  frameId: string;
  snapshot: Snapshot;
  payload: Record<string, SnapshotValue>;
};

export type VisualEvent =
  | { kind: 'swap'; path: string; indices: [number, number] }
  | { kind: 'assign'; path: string }
  | { kind: 'none' };

export function inferVisualEvent(before: Snapshot, after: Snapshot): VisualEvent {
  for (const key of Object.keys(after)) {
    const a = before[key];
    const b = after[key];
    if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
      const changed = a.flatMap((value, index) => Object.is(value, b[index]) ? [] : [index]);
      if (changed.length === 2 && Object.is(a[changed[0]], b[changed[1]]) && Object.is(a[changed[1]], b[changed[0]])) {
        return { kind: 'swap', path: key, indices: [changed[0], changed[1]] };
      }
    }
    if (JSON.stringify(a) !== JSON.stringify(b)) return { kind: 'assign', path: key };
  }
  return { kind: 'none' };
}
```

```ts
// src/domain/scene.ts
import { z } from 'zod';

const viewSchema = z.object({
  id: z.string().min(1).max(40),
  type: z.enum(['array-bars', 'array-cells', 'variables', 'call-stack']),
  source: z.string().min(1).max(80),
  title: z.string().max(60)
}).strict();

export const sceneSpecSchema = z.object({
  version: z.literal(1),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  views: z.array(viewSchema).min(1).max(4)
}).strict();

export type SceneSpec = z.infer<typeof sceneSpecSchema>;
export const parseSceneSpec = (value: unknown): SceneSpec => sceneSpecSchema.parse(value);
export const fallbackScene = (source = 'items'): SceneSpec => ({
  version: 1, accent: '#8b5cf6', views: [{ id: 'primary', type: 'array-bars', source, title: '算法状态' }]
});
```

- [ ] **Step 4: Run contract tests**

Run: `npm test -- --run src/domain`

Expected: all domain tests pass.

- [ ] **Step 5: Commit**

```powershell
git add src/domain
git commit -m "feat: define trace and scene contracts"
```

### Task 3: Build the restricted Python runner

**Files:**
- Create: `src/runtime/runner.py`
- Create: `src/runtime/test_runner.py`
- Create: `src/runtime/protocol.ts`

- [ ] **Step 1: Write Python policy and trace tests**

```python
# src/runtime/test_runner.py
import unittest
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from runner import PolicyError, validate_source, run_source

class RunnerTests(unittest.TestCase):
    def test_rejects_import_and_dunder(self):
        for source in ("import os", "x.__class__"):
            with self.assertRaises(PolicyError):
                validate_source(source)

    def test_traces_bubble_sort(self):
        events = []
        run_source("items=[3,1]\nitems[0],items[1]=items[1],items[0]", events.append)
        self.assertEqual(events[-1]["kind"], "complete")
        self.assertEqual(events[-1]["snapshot"]["items"], [1,3])

if __name__ == "__main__": unittest.main()
```

- [ ] **Step 2: Run tests to verify failure**

Run: `python -m unittest src/runtime/test_runner.py` using the bundled workspace Python when `python` is unavailable.

Expected: FAIL because `runner` does not exist.

- [ ] **Step 3: Implement validation, instrumentation, and tracing**

`src/runtime/runner.py` must contain:

```python
import ast, sys

MAX_SOURCE = 12_000
MAX_AST_NODES = 2_000
MAX_EVENTS = 5_000
MAX_OUTPUT = 4_000
MAX_DEPTH = 40
FORBIDDEN_NODES = (ast.Import, ast.ImportFrom, ast.With, ast.AsyncWith, ast.AsyncFunctionDef,
                   ast.Await, ast.Yield, ast.YieldFrom, ast.Lambda, ast.ClassDef, ast.Global,
                   ast.Nonlocal, ast.Try, ast.Raise, ast.Delete)
SAFE_BUILTINS = {"range": range, "len": len, "enumerate": enumerate, "min": min,
                 "max": max, "sum": sum, "abs": abs, "bool": bool, "int": int,
                 "float": float, "str": str, "list": list, "tuple": tuple, "dict": dict}

class PolicyError(Exception): pass
class QuotaError(Exception): pass

class Policy(ast.NodeVisitor):
    def __init__(self, user_functions): self.user_functions = user_functions
    def visit(self, node):
        if isinstance(node, FORBIDDEN_NODES):
            raise PolicyError(f"B1 暂不支持 {type(node).__name__}")
        return super().visit(node)
    def visit_Name(self, node):
        if node.id.startswith("__"):
            raise PolicyError("禁止访问双下划线名称")
    def visit_Attribute(self, node):
        if node.attr.startswith("__") or node.attr not in {"append", "pop"}:
            raise PolicyError(f"禁止访问属性 {node.attr}")
        self.visit(node.value)
    def visit_Constant(self, node):
        if isinstance(node.value, int) and abs(node.value) > 1_000_000:
            raise PolicyError("整数字面量过大")
        if isinstance(node.value, str) and len(node.value) > 1_000:
            raise PolicyError("字符串字面量过长")
    def visit_List(self, node):
        if len(node.elts) > 200: raise PolicyError("列表字面量过大")
        self.generic_visit(node)
    visit_Tuple = visit_List
    def visit_Dict(self, node):
        if len(node.keys) > 200: raise PolicyError("字典字面量过大")
        self.generic_visit(node)
    def visit_BinOp(self, node):
        if isinstance(node.op, ast.Mult):
            constants = [x.value for x in (node.left, node.right)
                         if isinstance(x, ast.Constant) and isinstance(x.value, int)]
            if constants and max(map(abs, constants)) > 10_000:
                raise PolicyError("重复或乘法规模过大")
        self.generic_visit(node)
    def visit_Call(self, node):
        if isinstance(node.func, ast.Name):
            if node.func.id not in SAFE_BUILTINS and node.func.id not in self.user_functions:
                raise PolicyError(f"禁止调用 {node.func.id}")
        elif not (isinstance(node.func, ast.Attribute) and node.func.attr in {"append", "pop"}):
            raise PolicyError("仅支持白名单函数调用")
        self.generic_visit(node)

def validate_source(source):
    if len(source) > MAX_SOURCE: raise PolicyError("源码超过 12000 字符")
    tree = ast.parse(source, filename="<user>", mode="exec")
    if sum(1 for _ in ast.walk(tree)) > MAX_AST_NODES: raise PolicyError("代码结构过大")
    user_functions = {n.name for n in tree.body if isinstance(n, ast.FunctionDef)}
    Policy(user_functions).visit(tree)
    return tree

OPS = {ast.Gt: ">", ast.GtE: ">=", ast.Lt: "<", ast.LtE: "<=", ast.Eq: "==", ast.NotEq: "!="}
class Instrument(ast.NodeTransformer):
    def visit_Compare(self, node):
        self.generic_visit(node)
        if len(node.ops) != 1 or type(node.ops[0]) not in OPS:
            raise PolicyError("B1 暂不支持链式或成员比较")
        call = ast.Call(ast.Name("__trace_compare", ast.Load()),
                        [node.left, node.comparators[0], ast.Constant(OPS[type(node.ops[0])]),
                         ast.Constant(node.lineno)], [])
        return ast.copy_location(call, node)

def _safe(value, depth=0):
    if depth > 4: return "<depth-limit>"
    if value is None or isinstance(value, (bool, int, float, str)): return value
    if isinstance(value, (list, tuple)): return [_safe(x, depth+1) for x in value[:100]]
    if isinstance(value, dict): return {str(k)[:80]: _safe(v, depth+1) for k,v in list(value.items())[:100]}
    return f"<{type(value).__name__}>"

def run_source(source, emit):
    tree = Instrument().visit(validate_source(source)); ast.fix_missing_locations(tree)
    state = {"step": 0, "output": 0}
    latest = {}
    def send(kind, frame, payload=None):
        state["step"] += 1
        if state["step"] > MAX_EVENTS: raise QuotaError("执行事件超过 5000")
        snapshot = {k: _safe(v) for k,v in frame.f_locals.items() if not k.startswith("__")}
        latest.clear(); latest.update(snapshot)
        emit({"version":1,"step":state["step"],"kind":kind,"line":frame.f_lineno,
              "frameId":frame.f_code.co_name,"snapshot":snapshot,"payload":payload or {}})
    def trace(frame, event, arg):
        if frame.f_code.co_filename != "<user>": return trace
        if event in ("line", "call", "return"):
            send(event, frame, {"value": _safe(arg)} if event == "return" else {})
        return trace
    def safe_print(*args, **_):
        text = " ".join(map(str,args)) + "\n"; state["output"] += len(text)
        if state["output"] > MAX_OUTPUT: raise QuotaError("输出超过 4000 字符")
        emit({"version":1,"step":state["step"],"kind":"stdout","line":None,
              "frameId":"<module>","snapshot":dict(latest),"payload":{"text":text}})
    def trace_compare(left, right, operator, line):
        if operator == ">": result = left > right
        elif operator == ">=": result = left >= right
        elif operator == "<": result = left < right
        elif operator == "<=": result = left <= right
        elif operator == "==": result = left == right
        else: result = left != right
        frame = sys._getframe(1)
        send("compare", frame, {"left":_safe(left),"right":_safe(right),
                                "operator":operator,"result":result,"sourceLine":line})
        return result
    env = {"__builtins__": dict(SAFE_BUILTINS, print=safe_print), "__trace_compare": trace_compare}
    try:
        sys.settrace(trace); exec(compile(tree, "<user>", "exec"), env, env)
        emit({"version":1,"step":state["step"]+1,"kind":"complete","line":None,
              "frameId":"<module>","snapshot":dict(latest),"payload":{}})
    finally:
        sys.settrace(None)
```

Track active user frames inside `trace`; raise `QuotaError("调用深度超过 40")` when `call` depth exceeds `MAX_DEPTH`, decrement on `return`, and reject snapshots containing a list, tuple, or dictionary with more than 200 entries before emitting them.

`src/runtime/protocol.ts` defines `RunRequest`, `WorkerReady`, `WorkerEvent`, `WorkerFailure`, and guards every incoming message before it reaches application state.

- [ ] **Step 4: Run runner tests**

Run: `python -m unittest src/runtime/test_runner.py -v`

Expected: policy and trace tests pass, including import, dunder, infinite-event, oversized-output, compare, recursion-depth, and successful-sort cases.

- [ ] **Step 5: Commit**

```powershell
git add src/runtime
git commit -m "feat: add restricted Python trace runner"
```

### Task 4: Integrate Pyodide Worker with hard timeout recovery

**Files:**
- Create: `src/runtime/python.worker.ts`
- Create: `src/runtime/PythonRunner.ts`
- Create: `src/runtime/PythonRunner.test.ts`

- [ ] **Step 1: Write Worker client tests with a fake Worker**

Test that `run(source)` resolves trace events on `complete`, rejects structured policy errors, terminates after 1500 ms, and constructs a new Worker for the next run.

```ts
it('terminates and replaces a timed-out worker', async () => {
  vi.useFakeTimers();
  const runner = new PythonRunner(() => new FakeWorker() as unknown as Worker, 1500);
  const pending = runner.run('while True: pass');
  await vi.advanceTimersByTimeAsync(1501);
  await expect(pending).rejects.toMatchObject({ code: 'timeout' });
  expect(FakeWorker.instances[0].terminate).toHaveBeenCalled();
});
```

- [ ] **Step 2: Verify failure**

Run: `npm test -- --run src/runtime/PythonRunner.test.ts`

Expected: FAIL because `PythonRunner` does not exist.

- [ ] **Step 3: Implement Worker and client**

The Worker imports `https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js`, calls `loadPyodide`, fetches `runner.py` through Vite’s `?raw` import, installs it into the Python globals, and converts emitted Python proxies to plain JSON before `postMessage`. It emits `ready`, batched `events`, `failure`, and `complete` messages.

`PythonRunner` owns exactly one Worker, waits for readiness, creates one run id, buffers events, starts the main-thread timeout, and always clears timers and Python proxies. `restart()` terminates the old Worker and constructs a clean one. It never logs source or credentials.

- [ ] **Step 4: Run runtime tests and build**

Run: `npm test -- --run src/runtime; npm run build`

Expected: timeout/restart tests pass and Vite emits a separate Worker chunk.

- [ ] **Step 5: Commit**

```powershell
git add src/runtime
git commit -m "feat: run Python in disposable Pyodide worker"
```

### Task 5: Add deterministic playback and visual components

**Files:**
- Create: `src/playback/playback.ts`
- Create: `src/playback/playback.test.ts`
- Create: `src/components/AnimationStage.tsx`
- Create: `src/components/Inspector.tsx`
- Create: `src/components/Timeline.tsx`
- Create: `src/components/AnimationStage.test.tsx`

- [ ] **Step 1: Write reducer and rendering tests**

Test clamping at the first/last step, play/pause, speed options, seeking, array-bar rendering, swap highlighting, variable snapshots, call-stack frames, stdout, and exception display.

- [ ] **Step 2: Verify failure**

Run: `npm test -- --run src/playback src/components/AnimationStage.test.tsx`

Expected: FAIL because playback and components do not exist.

- [ ] **Step 3: Implement playback state**

```ts
export type PlaybackState = { index: number; playing: boolean; speed: 0.5 | 1 | 1.5 | 2; length: number };
export type PlaybackAction =
  | { type: 'load'; length: number }
  | { type: 'seek'; index: number }
  | { type: 'next' } | { type: 'previous' }
  | { type: 'toggle' }
  | { type: 'speed'; speed: PlaybackState['speed'] };

export function playbackReducer(state: PlaybackState, action: PlaybackAction): PlaybackState {
  if (action.type === 'load') return { ...state, index: 0, playing: false, length: action.length };
  if (action.type === 'seek') return { ...state, index: Math.max(0, Math.min(action.index, state.length - 1)) };
  if (action.type === 'next') return playbackReducer(state, { type:'seek', index: state.index + 1 });
  if (action.type === 'previous') return playbackReducer(state, { type:'seek', index: state.index - 1 });
  if (action.type === 'toggle') return { ...state, playing: !state.playing };
  return { ...state, speed: action.speed };
}
```

`AnimationStage` renders semantic SVG bars/cells from the active SceneSpec and current snapshot. It uses transform/opacity transitions only, supplies text labels for values, and disables transitions under `prefers-reduced-motion`. `Inspector` and `Timeline` are pure components receiving typed props.

- [ ] **Step 4: Run visual unit tests**

Run: `npm test -- --run src/playback src/components`

Expected: all tests pass without timers leaking.

- [ ] **Step 5: Commit**

```powershell
git add src/playback src/components
git commit -m "feat: add synchronized trace playback"
```

### Task 6: Add editor, examples, and end-to-end workspace state

**Files:**
- Create: `src/domain/examples.ts`
- Create: `src/components/CodePanel.tsx`
- Modify: `src/App.tsx`
- Modify: `src/styles.css`
- Modify: `src/App.test.tsx`

- [ ] **Step 1: Expand integration tests**

Test selecting bubble sort, binary search, and recursive factorial; editing code; running; seeing loading/ready/running/complete states; code-line highlighting; policy, syntax, runtime, quota, and timeout messages; and rerunning after termination.

- [ ] **Step 2: Verify failure**

Run: `npm test -- --run src/App.test.tsx`

Expected: FAIL because workspace composition is incomplete.

- [ ] **Step 3: Implement the workspace**

`examples.ts` exports exact B1-compatible source strings and metadata. `CodePanel` uses a controlled monospace textarea with numbered-line overlay and `aria-current="step"` for the active line. `App` owns source, runner state, events, playback reducer, fallback scene, stdout, and structured error state. Running always pauses playback, clears the previous trace, and calls `PythonRunner.restart()` after a timeout or Worker failure.

Create a responsive three-column desktop layout that collapses to one column below 900 px. Use a restrained charcoal/cobalt/lilac palette, clear focus rings, minimum 44 px controls, tabular numbers, and no decorative motion unrelated to trace state.

- [ ] **Step 4: Run integration tests and build**

Run: `npm test -- --run; npm run build`

Expected: all tests pass and production build succeeds.

- [ ] **Step 5: Commit**

```powershell
git add src
git commit -m "feat: compose algorithm animation workspace"
```

### Task 7: Add optional BYOK scene generation

**Files:**
- Create: `src/ai/sceneClient.ts`
- Create: `src/ai/sceneClient.test.ts`
- Create: `src/components/ApiSettings.tsx`
- Create: `src/components/ApiSettings.test.tsx`
- Modify: `src/App.tsx`

- [ ] **Step 1: Write privacy and validation tests**

Test that the key is kept only in component state, never calls LocalStorage/SessionStorage, shows exact destination and data categories before the first request to a new endpoint, sends an OpenAI-compatible JSON request, validates SceneSpec, and returns fallback on HTTP/CORS/timeout/invalid JSON/schema errors.

- [ ] **Step 2: Verify failure**

Run: `npm test -- --run src/ai src/components/ApiSettings.test.tsx`

Expected: FAIL because the AI client and settings panel do not exist.

- [ ] **Step 3: Implement the client and consent gate**

```ts
export async function requestScene(input: {
  endpoint: string; model: string; apiKey: string; source: string; traceSummary: unknown; signal: AbortSignal;
}): Promise<SceneSpec> {
  const response = await fetch(input.endpoint, {
    method: 'POST', signal: input.signal,
    headers: { 'Content-Type':'application/json', Authorization:`Bearer ${input.apiKey}` },
    body: JSON.stringify({ model: input.model, temperature: 0,
      messages: [{ role:'system', content: SCENE_SYSTEM_PROMPT },
                 { role:'user', content: JSON.stringify({ source: input.source, trace: input.traceSummary }) }] })
  });
  if (!response.ok) throw new SceneClientError('http', `接口返回 ${response.status}`);
  const body = await response.json();
  return parseSceneSpec(JSON.parse(body.choices?.[0]?.message?.content ?? ''));
}
```

The system prompt includes the exact SceneSpec JSON Schema, forbids code/HTML/URLs, and states that the model may only choose presentation. `ApiSettings` stores endpoint, model, and key in local React state. Before transmission, a modal states: “将把 Python 源码与压缩 Trace 发送到 `<origin>`，用于生成视觉布局”，and requires explicit confirmation. Changing the endpoint invalidates prior confirmation. Never place the key in context providers, persisted stores, URLs, analytics, or error messages.

- [ ] **Step 4: Run privacy tests and build**

Run: `npm test -- --run src/ai src/components/ApiSettings.test.tsx; npm run build`

Expected: all tests pass; invalid AI output visibly falls back to deterministic rendering.

- [ ] **Step 5: Commit**

```powershell
git add src/ai src/components src/App.tsx
git commit -m "feat: add optional in-memory BYOK scene generation"
```

### Task 8: Security regression, visual QA, and documentation

**Files:**
- Create: `src/runtime/test_security.py`
- Create: `README.md`
- Modify: `src/styles.css`

- [ ] **Step 1: Add the security regression suite**

Include exact cases for `import os`, `open`, `eval`, `exec`, `compile`, `globals`, `().__class__`, oversized literals, list multiplication bombs, excessive recursion, `while True`, more than 5000 events, more than 4000 output characters, forbidden attributes, and valid bubble sort/binary search/factorial programs.

- [ ] **Step 2: Run the suite and fix only demonstrated failures**

Run: `& 'C:\Users\33409\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' -m unittest src/runtime/test_security.py -v`

Expected: all malicious/unsupported cases are rejected or terminated, all three valid examples complete.

- [ ] **Step 3: Write operational documentation**

`README.md` must contain exact commands (`npm install`, `npm run dev`, `npm test -- --run`, `npm run build`), the supported Python subset, all quotas, the Pyodide CDN dependency, BYOK/CORS behavior, data sent to AI, key lifetime, threat model, and the explicit statement that B1 is not a secure arbitrary-Python sandbox.

- [ ] **Step 4: Perform browser visual QA**

Start `npm run dev -- --host 127.0.0.1`. Verify in the in-app browser at desktop and narrow widths:

- all three examples run;
- current line, variables, and animation share the same step;
- playback controls and reduced motion work;
- timeout does not freeze the page;
- focus, contrast, empty states, long values, and error states remain readable;
- no API Key appears in console, storage, URL, DOM snapshot after closing settings, or request errors.

Capture one desktop and one narrow screenshot as QA evidence, but do not add screenshots to the production bundle.

- [ ] **Step 5: Run final verification**

Run: `npm test -- --run; & 'C:\Users\33409\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe' -m unittest src/runtime/test_runner.py src/runtime/test_security.py -v; npm run build`

Expected: zero failing tests, zero unhandled rejections, and a successful production build.

- [ ] **Step 6: Commit**

```powershell
git add README.md src
git commit -m "test: harden and document B1 prototype"
```

If Git is unavailable because the workspace is not a repository, list every skipped commit in the completion report.
