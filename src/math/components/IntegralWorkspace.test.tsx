import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ApiConfiguration } from '../../components/ApiSettings';
import type { IntegralInput, IntegralTrace } from '../domain/integral';
import type { IntegralToolPlan } from '../domain/toolPlan';
import { IntegralWorkspace } from './IntegralWorkspace';

const api: ApiConfiguration = { endpoint: 'https://api.example.com/chat', model: 'demo', apiKey: 'key' };
const input: IntegralInput = { expression: 'x + y', xMin: 0, xMax: 1, yMin: 0, yMax: 1, intent: '' };
const plan: IntegralToolPlan = { version: 1, steps: [
  { tool: 'validate_integral' }, { tool: 'adaptive_integral', tolerance: 1e-6 },
  { tool: 'riemann_animation', grids: [4], sample: 'midpoint' },
  { tool: 'iterated_slices', outerAxis: 'y', sliceCount: 4 },
  { tool: 'compose_scene', primary: 'riemann', secondary: 'slices' }
] };
const trace: IntegralTrace = {
  version: 1, input, referenceValue: 1, estimatedError: 1e-9,
  frames: [{ step: 1, kind: 'summary', label: '积分结果', approximation: 1, positive: 1, negative: 0, error: 0 }]
};

describe('IntegralWorkspace', () => {
  it('requires AI before generating', () => {
    const runner = { run: vi.fn(), dispose: vi.fn() };
    render(<IntegralWorkspace apiConfiguration={null} planIntegral={vi.fn()} runner={runner} />);
    expect(screen.getByRole('button', { name: '配置 AI 后生成' })).toBeDisabled();
    expect(runner.run).not.toHaveBeenCalled();
  });

  it('executes tools only after AI returns a valid plan', async () => {
    const planIntegral = vi.fn().mockResolvedValue(plan);
    const runner = { run: vi.fn().mockResolvedValue(trace), dispose: vi.fn() };
    render(<IntegralWorkspace apiConfiguration={api} planIntegral={planIntegral} runner={runner} />);
    fireEvent.click(screen.getByRole('button', { name: '生成积分动画' }));
    await waitFor(() => expect(planIntegral).toHaveBeenCalledWith(expect.objectContaining({ input })));
    await waitFor(() => expect(runner.run).toHaveBeenCalledWith(input, plan, expect.any(Function)));
    expect(await screen.findByText('动画已生成')).toBeInTheDocument();
    expect(screen.getByText('参考积分')).toBeInTheDocument();
  });

  it('does not call tools when AI plan validation fails', async () => {
    const planIntegral = vi.fn().mockRejectedValue(new Error('工具计划无效'));
    const runner = { run: vi.fn(), dispose: vi.fn() };
    render(<IntegralWorkspace apiConfiguration={api} planIntegral={planIntegral} runner={runner} />);
    fireEvent.click(screen.getByRole('button', { name: '生成积分动画' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('工具计划无效');
    expect(runner.run).not.toHaveBeenCalled();
  });

  it('does not abort a slower reasoning model after only twenty seconds', () => {
    vi.useFakeTimers();
    try {
      let request: Parameters<NonNullable<React.ComponentProps<typeof IntegralWorkspace>['planIntegral']>>[0] | undefined;
      const planIntegral = vi.fn((nextRequest) => {
        request = nextRequest;
        return new Promise<IntegralToolPlan>(() => undefined);
      });
      const runner = { run: vi.fn(), dispose: vi.fn() };
      render(<IntegralWorkspace apiConfiguration={api} planIntegral={planIntegral} runner={runner} />);

      fireEvent.click(screen.getByRole('button', { name: '生成积分动画' }));
      expect(request).toBeDefined();
      vi.advanceTimersByTime(20_001);

      expect(request?.signal.aborted).toBe(false);
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });
});
