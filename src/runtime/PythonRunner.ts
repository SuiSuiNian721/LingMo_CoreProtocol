import type { TraceEvent } from '../domain/trace';
import { isWorkerResponse, type WorkerFailure } from './protocol';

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
  events: TraceEvent[];
  resolve: (events: TraceEvent[]) => void;
  reject: (error: RunnerError) => void;
  timer: ReturnType<typeof setTimeout>;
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

  run(source: string): Promise<TraceEvent[]> {
    if (this.pending) {
      return Promise.reject(new RunnerError('busy', '已有代码正在运行'));
    }
    if (!this.ready) {
      return Promise.reject(new RunnerError('worker', 'Python 环境仍在加载，请稍后重试'));
    }

    const runId = `run-${++this.runSequence}`;
    return new Promise<TraceEvent[]>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.pending || this.pending.runId !== runId) return;
        this.pending = null;
        reject(new RunnerError('timeout', `运行超过 ${this.timeoutMs}ms，已终止`));
        this.restart();
      }, this.timeoutMs);

      this.pending = { runId, events: [], resolve, reject, timer };
      this.worker.postMessage({ type: 'run', runId, source });
    });
  }

  restart(): void {
    this.worker.terminate();
    this.ready = false;
    this.createWorker();
  }

  dispose(): void {
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(new RunnerError('worker', '运行器已关闭'));
      this.pending = null;
    }
    this.worker.terminate();
  }

  private createWorker(): void {
    this.worker = this.workerFactory();
    this.worker.onmessage = (message: MessageEvent<unknown>) => this.handleMessage(message.data);
    this.worker.onerror = () => {
      this.finishWithError(new RunnerError('worker', 'Python Worker 发生错误'));
      this.restart();
    };
  }

  private handleMessage(value: unknown): void {
    if (!isWorkerResponse(value)) return;
    if (value.type === 'ready') {
      this.ready = true;
      return;
    }
    if (!this.pending || !('runId' in value) || value.runId !== this.pending.runId) return;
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
    clearTimeout(completed.timer);
    completed.resolve(completed.events);
  }

  private finishWithError(error: RunnerError): void {
    if (!this.pending) return;
    const failed = this.pending;
    this.pending = null;
    clearTimeout(failed.timer);
    failed.reject(error);
  }
}
