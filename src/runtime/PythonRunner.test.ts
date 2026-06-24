import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TraceEvent } from '../domain/trace';
import { PythonRunner } from './PythonRunner';

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();

  constructor() {
    FakeWorker.instances.push(this);
  }

  emit(data: unknown) {
    this.onmessage?.({ data } as MessageEvent);
  }
}

const event: TraceEvent = {
  version: 1,
  step: 1,
  kind: 'line',
  line: 1,
  frameId: '<module>',
  snapshot: { items: [2, 1] },
  payload: {}
};

afterEach(() => {
  FakeWorker.instances = [];
  vi.useRealTimers();
});

describe('PythonRunner', () => {
  it('waits for Worker readiness before posting the first run', async () => {
    const runner = new PythonRunner(() => new FakeWorker() as unknown as Worker, 1500);
    const worker = FakeWorker.instances[0];

    const pending = runner.run('items = [2, 1]');
    expect(worker.postMessage).not.toHaveBeenCalled();
    worker.emit({ type: 'ready' });
    const request = worker.postMessage.mock.calls[0][0];
    worker.emit({ type: 'complete', runId: request.runId });

    await expect(pending).resolves.toEqual([]);
  });

  it('collects events until the run completes', async () => {
    const runner = new PythonRunner(() => new FakeWorker() as unknown as Worker, 1500);
    const worker = FakeWorker.instances[0];
    worker.emit({ type: 'ready' });

    const pending = runner.run('items = [2, 1]');
    const request = worker.postMessage.mock.calls[0][0];
    worker.emit({ type: 'events', runId: request.runId, events: [event] });
    worker.emit({ type: 'complete', runId: request.runId });

    await expect(pending).resolves.toEqual([event]);
  });

  it('terminates and replaces a timed-out worker', async () => {
    vi.useFakeTimers();
    const runner = new PythonRunner(() => new FakeWorker() as unknown as Worker, 1500);
    const worker = FakeWorker.instances[0];
    worker.emit({ type: 'ready' });

    const pending = runner.run('while True: pass');
    const request = worker.postMessage.mock.calls[0][0];
    worker.emit({ type: 'phase', runId: request.runId, phase: 'executing' });
    const rejection = expect(pending).rejects.toMatchObject({ code: 'timeout' });
    await vi.advanceTimersByTimeAsync(1501);

    await rejection;
    expect(worker.terminate).toHaveBeenCalledOnce();
    expect(FakeWorker.instances).toHaveLength(2);
  });

  it('does not count package loading time against execution timeout', async () => {
    vi.useFakeTimers();
    const phases = vi.fn();
    const runner = new PythonRunner(() => new FakeWorker() as unknown as Worker, 1500);
    const worker = FakeWorker.instances[0];
    worker.emit({ type: 'ready' });

    const pending = runner.run('import numpy as np', phases);
    const request = worker.postMessage.mock.calls[0][0];
    worker.emit({ type: 'phase', runId: request.runId, phase: 'loading-packages' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(worker.terminate).not.toHaveBeenCalled();

    worker.emit({ type: 'phase', runId: request.runId, phase: 'executing' });
    await vi.advanceTimersByTimeAsync(1000);
    worker.emit({ type: 'complete', runId: request.runId });

    await expect(pending).resolves.toEqual([]);
    expect(phases.mock.calls.map(([phase]) => phase)).toEqual(['loading-packages', 'executing']);
  });

  it('allows approved math imports up to five seconds of execution', async () => {
    vi.useFakeTimers();
    const runner = new PythonRunner(() => new FakeWorker() as unknown as Worker, 1500);
    const worker = FakeWorker.instances[0];
    worker.emit({ type: 'ready' });

    const pending = runner.run('import numpy as np\nitems = np.arange(3)');
    const request = worker.postMessage.mock.calls[0][0];
    worker.emit({ type: 'phase', runId: request.runId, phase: 'executing' });
    await vi.advanceTimersByTimeAsync(1501);
    expect(worker.terminate).not.toHaveBeenCalled();

    const rejection = expect(pending).rejects.toMatchObject({ code: 'timeout' });
    await vi.advanceTimersByTimeAsync(3500);
    await rejection;
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('preserves the browser Worker error detail', async () => {
    const runner = new PythonRunner(() => new FakeWorker() as unknown as Worker, 1500);
    const worker = FakeWorker.instances[0];
    const pending = runner.run('items = [1]');

    worker.onerror?.({ message: 'Failed to fetch dynamically imported module' } as ErrorEvent);

    await expect(pending).rejects.toMatchObject({
      code: 'worker',
      message: 'Python Worker 发生错误：Failed to fetch dynamically imported module'
    });
  });
});
