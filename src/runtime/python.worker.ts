/// <reference lib="webworker" />

import runnerSource from './runner.py?raw';
import type { RunRequest, WorkerFailure, WorkerResponse } from './protocol';

type PythonProxy = {
  toJs(options?: { dict_converter?: (entries: [unknown, unknown][]) => unknown }): unknown;
  destroy(): void;
};

type PythonCallable = PythonProxy & ((...args: unknown[]) => unknown);
type Pyodide = {
  runPython(source: string): unknown;
  loadPackage(packages: string[]): Promise<void>;
  globals: { get(name: string): PythonCallable };
};
type PyodideModule = { loadPyodide(options: { indexURL: string }): Promise<Pyodide> };

const indexURL = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
const PACKAGE_BY_IMPORT = {
  numpy: 'numpy',
  scipy: 'scipy',
  cvxpy: 'cvxpy-base'
} as const;

let pyodide: Pyodide;

function send(message: WorkerResponse): void {
  self.postMessage(message);
}

function classify(error: unknown, runId: string, packageLoad = false): WorkerFailure {
  const name = error instanceof Error ? error.name : 'Error';
  const message = error instanceof Error ? error.message : String(error);
  const code = packageLoad
    ? 'package-load'
    : name.includes('Syntax')
      ? 'syntax'
      : name.includes('Policy')
        ? 'policy'
        : name.includes('Quota')
          ? 'quota'
          : 'runtime';
  return { type: 'failure', runId, code, message: message.slice(0, 300), line: null };
}

async function initialize(): Promise<void> {
  const moduleUrl = `${indexURL}pyodide.mjs`;
  const { loadPyodide } = await import(/* @vite-ignore */ moduleUrl) as PyodideModule;
  pyodide = await loadPyodide({ indexURL });
  pyodide.runPython(runnerSource);
  send({ type: 'ready' });
}

self.onmessage = async (message: MessageEvent<RunRequest>) => {
  if (message.data?.type !== 'run') return;
  const { runId, source } = message.data;
  const events: unknown[] = [];
  const callback = (proxy: PythonProxy) => {
    events.push(proxy.toJs({ dict_converter: Object.fromEntries }) as unknown);
    proxy.destroy();
    if (events.length >= 50) {
      send({ type: 'events', runId, events: events.splice(0) as never[] });
    }
  };

  const requiredImports = pyodide.globals.get('required_imports');
  const runSource = pyodide.globals.get('run_source');
  try {
    const importsProxy = requiredImports(source) as PythonProxy;
    const requested = importsProxy.toJs() as string[];
    importsProxy.destroy();
    const packages = requested
      .filter((name): name is keyof typeof PACKAGE_BY_IMPORT => name in PACKAGE_BY_IMPORT)
      .map((name) => PACKAGE_BY_IMPORT[name]);

    if (packages.length) {
      send({ type: 'phase', runId, phase: 'loading-packages' });
      try {
        await pyodide.loadPackage([...new Set(packages)]);
      } catch (error) {
        send(classify(error, runId, true));
        return;
      }
    }

    send({ type: 'phase', runId, phase: 'executing' });
    runSource(source, callback);
    if (events.length) send({ type: 'events', runId, events: events.splice(0) as never[] });
    send({ type: 'complete', runId });
  } catch (error) {
    send(classify(error, runId));
  } finally {
    requiredImports.destroy();
    runSource.destroy();
  }
};

void initialize().catch((error) => {
  send({
    type: 'failure',
    runId: 'initialize',
    code: 'worker',
    message: error instanceof Error ? error.message.slice(0, 300) : 'Pyodide 加载失败',
    line: null
  });
});

export {};
