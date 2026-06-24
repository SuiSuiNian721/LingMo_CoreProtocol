/// <reference lib="webworker" />

import runnerSource from './integral_runner.py?raw';
import type { IntegralFrame, IntegralTrace } from '../domain/integral';
import type { IntegralWorkerRequest, IntegralWorkerResponse } from './protocol';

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
let pyodide: Pyodide;

function send(message: IntegralWorkerResponse): void {
  self.postMessage(message);
}

function failure(error: unknown, runId: string, packageLoad = false): IntegralWorkerResponse {
  const name = error instanceof Error ? error.name : 'Error';
  const message = error instanceof Error ? error.message : String(error);
  const code = packageLoad ? 'package-load'
    : name.includes('Policy') ? 'policy'
      : name.includes('Quota') ? 'quota' : 'runtime';
  return { type: 'failure', runId, code, message: message.slice(0, 300) };
}

function finite(value: unknown): boolean {
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(finite);
  if (value && typeof value === 'object') return Object.values(value).every(finite);
  return true;
}

function assembleTrace(input: IntegralWorkerRequest['input'], events: unknown[]): IntegralTrace {
  const reference = events.find((event): event is { type: 'reference'; referenceValue: number; estimatedError: number } =>
    Boolean(event && typeof event === 'object' && (event as { type?: unknown }).type === 'reference'));
  const frames = events.filter((event): event is IntegralFrame =>
    Boolean(event && typeof event === 'object' && ['riemann', 'slice', 'summary'].includes(String((event as { kind?: unknown }).kind))));
  if (!reference || !frames.length || !finite(reference) || !finite(frames)) {
    throw new Error('积分工具返回了无效或非有限 Trace');
  }
  return { version: 1, input, referenceValue: reference.referenceValue, estimatedError: reference.estimatedError, frames };
}

async function initialize(): Promise<void> {
  const { loadPyodide } = await import(/* @vite-ignore */ `${indexURL}pyodide.mjs`) as PyodideModule;
  pyodide = await loadPyodide({ indexURL });
  pyodide.runPython(runnerSource);
  send({ type: 'ready' });
}

self.onmessage = async ({ data }: MessageEvent<IntegralWorkerRequest>) => {
  if (data?.type !== 'run') return;
  const { runId, input, plan } = data;
  send({ type: 'phase', runId, phase: 'loading-packages' });
  try {
    await pyodide.loadPackage(['numpy', 'scipy']);
  } catch (error) {
    send(failure(error, runId, true));
    return;
  }

  const executeIntegral = pyodide.globals.get('execute_integral');
  const events: unknown[] = [];
  const callback = (proxy: PythonProxy) => {
    events.push(proxy.toJs({ dict_converter: Object.fromEntries }));
    proxy.destroy();
  };
  try {
    send({ type: 'phase', runId, phase: 'executing-tools' });
    executeIntegral(JSON.stringify(input), JSON.stringify(plan), callback);
    send({ type: 'result', runId, trace: assembleTrace(input, events) });
  } catch (error) {
    send(failure(error, runId));
  } finally {
    executeIntegral.destroy();
  }
};

void initialize().catch((error) => {
  send({ type: 'failure', runId: 'initialize', code: 'worker', message: error instanceof Error ? error.message.slice(0, 300) : '数学环境加载失败' });
});

export {};
