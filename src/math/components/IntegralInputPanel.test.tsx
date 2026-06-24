import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { IntegralInput } from '../domain/integral';
import { IntegralInputPanel } from './IntegralInputPanel';

const value: IntegralInput = { expression: 'x + y', xMin: 0, xMax: 1, yMin: 0, yMax: 1, intent: '' };

describe('IntegralInputPanel', () => {
  it('reports structured edits and preserves optional intent', () => {
    const onChange = vi.fn();
    render(<IntegralInputPanel value={value} onChange={onChange} onGenerate={vi.fn()} disabled={false} aiConfigured />);
    fireEvent.change(screen.getByLabelText('函数 f(x, y)'), { target: { value: 'sin(x) + y' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...value, expression: 'sin(x) + y' });
    fireEvent.change(screen.getByLabelText('动画要求'), { target: { value: '重点解释切片' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...value, intent: '重点解释切片' });
  });

  it('offers immutable examples and disables generation without AI', () => {
    render(<IntegralInputPanel value={value} onChange={vi.fn()} onGenerate={vi.fn()} disabled={false} aiConfigured={false} />);
    expect(screen.getByRole('button', { name: '配置 AI 后生成' })).toBeDisabled();
    expect(screen.getByRole('option', { name: '正负抵消' })).toBeInTheDocument();
  });

  it('submits the current structured input', () => {
    const onGenerate = vi.fn();
    render(<IntegralInputPanel value={value} onChange={vi.fn()} onGenerate={onGenerate} disabled={false} aiConfigured />);
    fireEvent.click(screen.getByRole('button', { name: '生成积分动画' }));
    expect(onGenerate).toHaveBeenCalledWith(value);
  });
});
