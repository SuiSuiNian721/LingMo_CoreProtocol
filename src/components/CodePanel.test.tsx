import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { examples } from '../domain/examples';
import { CodePanel } from './CodePanel';

describe('CodePanel', () => {
  it('offers a custom-code selection and reports edits', () => {
    const onSourceChange = vi.fn();
    render(<CodePanel
      source="items = [1]" activeLine={0} examples={examples} selectedId="custom"
      running={false} runLabel="运行代码" onSourceChange={onSourceChange}
      onExampleChange={vi.fn()} onRun={vi.fn()}
    />);

    expect(screen.getByRole('option', { name: '自定义代码' })).toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Python 代码'), { target: { value: 'items = [2]' } });
    expect(onSourceChange).toHaveBeenCalledWith('items = [2]');
  });
});
