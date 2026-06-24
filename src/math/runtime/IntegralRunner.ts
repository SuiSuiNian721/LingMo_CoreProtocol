import type { IntegralInput, IntegralTrace } from '../domain/integral';
import type { IntegralToolPlan } from '../domain/toolPlan';
import { isIntegralWorkerResponse, type IntegralPhase } from './protocol';

export type IntegralRunnerErrorCode = 'policy' | 'quota' | 'runtime' | 'package-load' | 'worker' | 'timeout' | 'busy';

export class IntegralRunnerError extends Error {
  constructor(public readonly code: IntegralRunnerErrorCode, message: string) {
    super(message);
    this.name = 'IntegralRunnerError';
  }
}

type PendingRun = {
  runId: string;
  input: IntegralInput;
  plan: IntegralToolPlan;
  resolve: (trace: IntegralTrace) => void;
  reject: (error: IntegralRunnerError) => void;
  timer: ReturnType<typeof setTimeout> | null;
  posted: boolean;
  onPhase?: (phase: IntegralPhase) => void;
};

export class IntegralRunner {
  private worker!: Worker;
  private ready = false;
  private pending: PendingRun | null = null;
  private sequence = 0;

  constructor(
    private readonly workerFactory: () => Worker = () => new Worker(new URL('./integral.worker.ts', import.meta.url), { type: 'module' }),
    private readonly timeoutMs = 5000
  ) {
    this.createWorker();
  }

  run(input: IntegralInput, plan: IntegralToolPlan, onPhase?: (phase: IntegralPhase) => void): Promise<IntegralTrace> {
    if (this.pending) return Promise.reject(new IntegralRunnerError('busy', '已有积分工具正在运行'));
    const runId = `integral-${++this.sequence}`;
    return new Promise((resolve, reject) => {
      this.pending = { runId, input, plan, resolve, reject, timer: null, posted: false, onPhase };
      this.startPending();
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
      this.pending.reject(new IntegralRunnerError('worker', '积分运行器已关闭'));
      this.pending = null;
    }
    this.worker.terminate();
  }

  private createWorker(): void {
    this.worker = this.workerFactory();
    this.worker.onmessage = (message: MessageEvent<unknown>) => this.handleMessage(message.data);
    this.worker.onerror = (event) => {
      const detail = event.message ? `：${event.message.slice(0, 240)}` : '';
      this.fail(new IntegralRunnerError('worker', `数学 Worker 发生错误${detail}`));
      this.restart();
    };
  }

  private startPending(): void {
    if (!this.ready || !this.pending || this.pending.posted) return;
    this.pending.posted = true;
    const { runId, input, plan } = this.pending;
    this.worker.postMessage({ type: 'run', runId, input, plan });
  }

  private handleMessage(value: unknown): void {
    if (!isIntegralWorkerResponse(value)) return;
    if (value.type === 'ready') {
      this.ready = true;
      this.startPending();
      return;
    }
    if (!this.pending || !('runId' in value) || value.runId !== this.pending.runId) return;
    if (value.type === 'phase') {
      this.pending.onPhase?.(value.phase);
      if (value.phase === 'executing-tools') this.startTimer();
      return;
    }
    if (value.type === 'failure') {
      this.fail(new IntegralRunnerError(value.code, value.message));
      return;
    }
    const completed = this.pending;
    this.pending = null;
    if (completed.timer) clearTimeout(completed.timer);
    completed.resolve(value.trace);
  }

  private startTimer(): void {
    if (!this.pending || this.pending.timer) return;
    const runId = this.pending.runId;
    this.pending.timer = setTimeout(() => {
      if (!this.pending || this.pending.runId !== runId) return;
      const timedOut = this.pending;
      this.pending = null;
      timedOut.reject(new IntegralRunnerError('timeout', `积分工具运行超过 ${this.timeoutMs}ms，已终止`));
      this.restart();
    }, this.timeoutMs);
  }

  private fail(error: IntegralRunnerError): void {
    if (!this.pending) return;
    const failed = this.pending;
    this.pending = null;
    if (failed.timer) clearTimeout(failed.timer);
    failed.reject(error);
  }
}
