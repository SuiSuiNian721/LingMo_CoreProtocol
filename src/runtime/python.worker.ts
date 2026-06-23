/// <reference lib="webworker" />

import runnerSource from './runner.py?raw';
import type { RunRequest, WorkerFailure, WorkerResponse } from './protocol';

type PythonProxy = {
  toJs(options?: { dict_converter?: (entries: [unknown, unknown][]) => unknown }): unknown;
  destroy(): void;
};

type Pyodide = {
  runPython(source: string): unknown;
  globals: { get(name: string): PythonProxy & ((...args: unknown[]) => unknown) };
  ffi: { create_proxy(callback: (value: PythonProxy) => void): PythonProxy };
};

declare global {
  interface WorkerGlobalScope {
    loadPyodide(options: { indexURL: string }): Promise<Pyodide>;
  }
}

const scope = self as unknown as WorkerGlobalScope;
const indexURL = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/';
let pyodide: Pyodide;

function send(message: WorkerResponse): void {
  self.postMessage(message);
}

function classify(error: unknown, runId: string): WorkerFailure {
  const name = error instanceof Error ? error.name : 'Error';
  const message = error instanceof Error ? error.message : String(error);
  const code = name.includes('Syntax')
    ? 'syntax'
    : name.includes('Policy')
      ? 'policy'
      : name.includes('Quota')
        ? 'quota'
        : 'runtime';
  return { type: 'failure', runId, code, message: message.slice(0, 300), line: null };
}

async function initialize(): Promise<void> {
  importScripts(`${indexURL}pyodide.js`);
  pyodide = await scope.loadPyodide({ indexURL });
  pyodide.runPython(runnerSource);
  send({ type: 'ready' });
}

self.onmessage = (message: MessageEvent<RunRequest>) => {
  if (message.data?.type !== 'run') return;
  const { runId, source } = message.data;
  const events: unknown[] = [];
  const callback = pyodide.ffi.create_proxy((proxy) => {
    events.push(proxy.toJs({ dict_converter: Object.fromEntries }) as unknown);
    proxy.destroy();
    if (events.length >= 50) {
      send({ type: 'events', runId, events: events.splice(0) as never[] });
    }
  });
  const runSource = pyodide.globals.get('run_source');

  try {
    runSource(source, callback);
    if (events.length) send({ type: 'events', runId, events: events.splice(0) as never[] });
    send({ type: 'complete', runId });
  } catch (error) {
    send(classify(error, runId));
  } finally {
    callback.destroy();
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
