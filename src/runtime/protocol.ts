import type { TraceEvent } from '../domain/trace';

export type RunRequest = { type: 'run'; runId: string; source: string };
export type WorkerReady = { type: 'ready' };
export type WorkerEvents = { type: 'events'; runId: string; events: TraceEvent[] };
export type WorkerComplete = { type: 'complete'; runId: string };
export type WorkerFailure = {
  type: 'failure';
  runId: string;
  code: 'syntax' | 'policy' | 'quota' | 'runtime' | 'worker';
  message: string;
  line: number | null;
};

export type WorkerRequest = RunRequest;
export type WorkerResponse = WorkerReady | WorkerEvents | WorkerComplete | WorkerFailure;

export function isWorkerResponse(value: unknown): value is WorkerResponse {
  if (!value || typeof value !== 'object' || !('type' in value)) return false;
  const type = (value as { type?: unknown }).type;
  return type === 'ready' || type === 'events' || type === 'complete' || type === 'failure';
}
