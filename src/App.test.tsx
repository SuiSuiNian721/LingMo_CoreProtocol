import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import type { TraceEvent } from './domain/trace';
import { RunnerError } from './runtime/PythonRunner';

describe('App', () => {
  it('renders the B1 workspace', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Python 动画实验室' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '运行代码' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'AI 布局设置' })).toBeInTheDocument();
  });

  it('runs source and displays the synchronized final state', async () => {
    const events: TraceEvent[] = [{
      version: 1, step: 1, kind: 'complete', line: null, frameId: '<module>',
      snapshot: { items: [1, 2, 3] }, payload: {}
    }];
    const runner = { run: vi.fn().mockResolvedValue(events), dispose: vi.fn() };
    render(<App runner={runner} />);

    fireEvent.click(screen.getByRole('button', { name: '运行代码' }));

    await waitFor(() => expect(runner.run).toHaveBeenCalledOnce());
    expect(await screen.findByLabelText('数组值 1，索引 0')).toBeInTheDocument();
    expect(screen.getByText('运行完成')).toBeInTheDocument();
  });

  it('shows a safe timeout message and remains interactive', async () => {
    const runner = {
      run: vi.fn().mockRejectedValue(new RunnerError('timeout', '运行超过 1500ms，已终止')),
      dispose: vi.fn()
    };
    render(<App runner={runner} />);
    fireEvent.click(screen.getByRole('button', { name: '运行代码' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('运行超过 1500ms，已终止');
    expect(screen.getByRole('button', { name: '运行代码' })).toBeEnabled();
  });
});
