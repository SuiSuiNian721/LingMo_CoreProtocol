import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';
import type { CodeReview } from './domain/review';
import type { TraceEvent } from './domain/trace';
import { RunnerError } from './runtime/PythonRunner';

const complete: TraceEvent[] = [{
  version: 1, step: 1, kind: 'complete', line: null, frameId: '<module>',
  snapshot: { items: [1, 2, 3] }, payload: {}
}];

function configureApi() {
  fireEvent.click(screen.getByRole('button', { name: 'AI 设置' }));
  fireEvent.change(screen.getByLabelText('接口地址'), { target: { value: 'https://api.example.com/v1/chat/completions' } });
  fireEvent.change(screen.getByLabelText('模型名称'), { target: { value: 'demo-model' } });
  fireEvent.change(screen.getByLabelText('API Key'), { target: { value: 'secret-key' } });
  fireEvent.click(screen.getByRole('button', { name: '准备保存' }));
  fireEvent.click(screen.getByRole('button', { name: '确认发送并保存' }));
}

describe('App', () => {
  it('switches between algorithm and integral modules without mixing editors', () => {
    render(<App />);
    expect(screen.getByRole('tab', { name: '算法代码' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: '数学积分' }));
    expect(screen.getByLabelText('函数 f(x, y)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Python 代码')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: '算法代码' }));
    expect(screen.getByLabelText('Python 代码')).toBeInTheDocument();
  });

  it('shares the in-memory API configuration with the integral module', () => {
    render(<App />);
    configureApi();
    fireEvent.click(screen.getByRole('tab', { name: '数学积分' }));
    expect(screen.getByRole('button', { name: '生成积分动画' })).toBeEnabled();
  });

  it('runs custom code without an API using deterministic safety', async () => {
    const runner = { run: vi.fn().mockResolvedValue(complete), dispose: vi.fn() };
    render(<App runner={runner} />);
    fireEvent.change(screen.getByLabelText('Python 代码'), { target: { value: 'items = [3, 2, 1]' } });
    expect(screen.getByLabelText('选择示例')).toHaveValue('custom');
    fireEvent.click(screen.getByRole('button', { name: '运行代码' }));
    await waitFor(() => expect(runner.run).toHaveBeenCalledWith('items = [3, 2, 1]', expect.any(Function)));
    expect(await screen.findByText('运行完成')).toBeInTheDocument();
  });

  it('preserves a custom draft while switching immutable examples', () => {
    render(<App />);
    const editor = screen.getByLabelText('Python 代码');
    const selector = screen.getByLabelText('选择示例');
    fireEvent.change(editor, { target: { value: 'items = [42]' } });
    fireEvent.change(selector, { target: { value: 'binary' } });
    expect((editor as HTMLTextAreaElement).value).toContain('target = 9');
    fireEvent.change(selector, { target: { value: 'custom' } });
    expect(editor).toHaveValue('items = [42]');
  });

  it('stops before deterministic execution when AI preflight rejects', async () => {
    const runner = { run: vi.fn().mockResolvedValue(complete), dispose: vi.fn() };
    const rejected: CodeReview = { decision: 'reject', summary: '检测到死循环', issues: [] };
    const reviewCode = vi.fn().mockResolvedValue(rejected);
    render(<App runner={runner} reviewCode={reviewCode} />);
    configureApi();
    fireEvent.click(screen.getByRole('button', { name: '运行代码' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('检测到死循环');
    expect(runner.run).not.toHaveBeenCalled();
  });

  it('shows a safe timeout and remains interactive', async () => {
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
