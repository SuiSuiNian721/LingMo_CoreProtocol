import { afterEach, describe, expect, it, vi } from 'vitest';
import type { IntegralInput, IntegralTrace } from '../domain/integral';
import type { IntegralToolPlan } from '../domain/toolPlan';
import { IntegralRunner } from './IntegralRunner';

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  constructor() { FakeWorker.instances.push(this); }
  emit(data: unknown) { this.onmessage?.({ data } as MessageEvent); }
}

const input: IntegralInput = { expression: 'x+y', xMin: 0, xMax: 1, yMin: 0, yMax: 1, intent: '' };
const plan: IntegralToolPlan = { version: 1, steps: [
  { tool: 'validate_integral' },
  { tool: 'adaptive_integral', tolerance: 1e-6 },
  { tool: 'riemann_animation', grids: [4], sample: 'midpoint' },
  { tool: 'iterated_slices', outerAxis: 'y', sliceCount: 4 },
  { tool: 'compose_scene', primary: 'riemann', secondary: 'slices' }
] };
const trace: IntegralTrace = { version: 1, input, referenceValue: 1, estimatedError: 1e-9, frames: [] };

afterEach(() => { FakeWorker.instances = []; vi.useRealTimers(); });

describe('IntegralRunner', () => {
  it('waits for ready, reports phases, and resolves one trace', async () => {
    const phases = vi.fn();
    const runner = new IntegralRunner(() => new FakeWorker() as unknown as Worker, 5000);
    const pending = runner.run(input, plan, phases);
    const worker = FakeWorker.instances[0];
    expect(worker.postMessage).not.toHaveBeenCalled();
    worker.emit({ type: 'ready' });
    const request = worker.postMessage.mock.calls[0][0];
    expect(request).toMatchObject({ type: 'run', input, plan });
    worker.emit({ type: 'phase', runId: request.runId, phase: 'loading-packages' });
    worker.emit({ type: 'phase', runId: request.runId, phase: 'executing-tools' });
    worker.emit({ type: 'result', runId: request.runId, trace });
    await expect(pending).resolves.toEqual(trace);
    expect(phases.mock.calls.map(([phase]) => phase)).toEqual(['loading-packages', 'executing-tools']);
  });

  it('terminates and recreates the Worker after execution timeout', async () => {
    vi.useFakeTimers();
    const runner = new IntegralRunner(() => new FakeWorker() as unknown as Worker, 5000);
    const pending = runner.run(input, plan);
    const worker = FakeWorker.instances[0];
    worker.emit({ type: 'ready' });
    const request = worker.postMessage.mock.calls[0][0];
    worker.emit({ type: 'phase', runId: request.runId, phase: 'executing-tools' });
    const rejection = expect(pending).rejects.toMatchObject({ code: 'timeout' });
    await vi.advanceTimersByTimeAsync(5001);
    await rejection;
    expect(worker.terminate).toHaveBeenCalledOnce();
    expect(FakeWorker.instances).toHaveLength(2);
  });

  it('does not count package loading against the timeout', async () => {
    vi.useFakeTimers();
    const runner = new IntegralRunner(() => new FakeWorker() as unknown as Worker, 5000);
    const pending = runner.run(input, plan);
    const worker = FakeWorker.instances[0];
    worker.emit({ type: 'ready' });
    const request = worker.postMessage.mock.calls[0][0];
    worker.emit({ type: 'phase', runId: request.runId, phase: 'loading-packages' });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(worker.terminate).not.toHaveBeenCalled();
    worker.emit({ type: 'result', runId: request.runId, trace });
    await expect(pending).resolves.toEqual(trace);
  });

  it('rejects concurrent runs', async () => {
    const runner = new IntegralRunner(() => new FakeWorker() as unknown as Worker, 5000);
    void runner.run(input, plan);
    await expect(runner.run(input, plan)).rejects.toMatchObject({ code: 'busy' });
  });
});
