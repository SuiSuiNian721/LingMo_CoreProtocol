import type { TraceEvent } from '../domain/trace';
import { isWorkerResponse, type RunPhase, type WorkerFailure } from './protocol';

export type RunnerErrorCode = WorkerFailure['code'] | 'timeout' | 'busy';

export class RunnerError extends Error {
  constructor(
    public readonly code: RunnerErrorCode,
    message: string,
    public readonly line: number | null = null
  ) {
    super(message);
    this.name = 'RunnerError';
  }
}

type PendingRun = {
  runId: string;
  source: string;
  events: TraceEvent[];
  resolve: (events: TraceEvent[]) => void;
  reject: (error: RunnerError) => void;
  timer: ReturnType<typeof setTimeout> | null;
  posted: boolean;
  onPhase?: (phase: RunPhase) => void;
};

export class PythonRunner {
  private worker!: Worker;
  private ready = false;
  private pending: PendingRun | null = null;
  private runSequence = 0;

  constructor(
    private readonly workerFactory: () => Worker = () =>
      new Worker(new URL('./python.worker.ts', import.meta.url), { type: 'module' }),
    private readonly timeoutMs = 1500
  ) {
    this.createWorker();
  }

  run(source: string, onPhase?: (phase: RunPhase) => void): Promise<TraceEvent[]> {
    if (this.pending) {
      return Promise.reject(new RunnerError('busy', '已有代码正在运行'));
    }
    const runId = `run-${++this.runSequence}`;
    return new Promise<TraceEvent[]>((resolve, reject) => {
      this.pending = { runId, source, events: [], resolve, reject, timer: null, posted: false, onPhase };
      if (this.ready) this.startPending();
    });
  }

  restart(): void {
    this.worker.terminate();
    this.ready = false;
    this.createWorker();
  }

  dispose(): void {
    if (this.pending) {
      if (this.pending.timer) clearTimeout(this.pending.timer);
      this.pending.reject(new RunnerError('worker', '运行器已关闭'));
      this.pending = null;
    }
    this.worker.terminate();
  }

  private createWorker(): void {
    this.worker = this.workerFactory();
    this.worker.onmessage = (message: MessageEvent<unknown>) => this.handleMessage(message.data);
    this.worker.onerror = (event) => {
      const detail = event.message ? `：${event.message.slice(0, 240)}` : '';
      this.finishWithError(new RunnerError('worker', `Python Worker 发生错误${detail}`));
      this.restart();
    };
  }

  private handleMessage(value: unknown): void {
    if (!isWorkerResponse(value)) return;
    if (value.type === 'ready') {
      this.ready = true;
      this.startPending();
      return;
    }
    if (!this.pending || !('runId' in value) || value.runId !== this.pending.runId) return;
    if (value.type === 'phase') {
      this.pending.onPhase?.(value.phase);
      if (value.phase === 'executing') this.startExecutionTimer();
      return;
    }
    if (value.type === 'events') {
      this.pending.events.push(...value.events);
      return;
    }
    if (value.type === 'failure') {
      this.finishWithError(new RunnerError(value.code, value.message, value.line));
      return;
    }
    const completed = this.pending;
    this.pending = null;
    if (completed.timer) clearTimeout(completed.timer);
    completed.resolve(completed.events);
  }

  private finishWithError(error: RunnerError): void {
    if (!this.pending) return;
    const failed = this.pending;
    this.pending = null;
    if (failed.timer) clearTimeout(failed.timer);
    failed.reject(error);
  }

  private startPending(): void {
    if (!this.ready || !this.pending || this.pending.posted) return;
    const { runId, source } = this.pending;
    this.pending.posted = true;
    this.worker.postMessage({ type: 'run', runId, source });
  }

  private startExecutionTimer(): void {
    if (!this.pending || this.pending.timer) return;
    const { runId, source } = this.pending;
    const importsMath = /(?:^|\n)\s*(?:import|from)\s+(?:math|numpy|scipy|cvxpy)\b/.test(source);
    const executionTimeoutMs = importsMath ? Math.max(this.timeoutMs, 5000) : this.timeoutMs;
    this.pending.timer = setTimeout(() => {
      if (!this.pending || this.pending.runId !== runId) return;
      const timedOut = this.pending;
      this.pending = null;
      timedOut.reject(new RunnerError('timeout', `运行超过 ${executionTimeoutMs}ms，已终止`));
      this.restart();
    }, executionTimeoutMs);
  }
}
