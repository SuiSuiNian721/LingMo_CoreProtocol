import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { TraceEvent } from '../domain/trace';
import { Inspector } from './Inspector';
import { Timeline } from './Timeline';

const current: TraceEvent = {
  version: 1,
  step: 4,
  kind: 'stdout',
  line: 3,
  frameId: 'sort',
  snapshot: { items: [1, 3], index: 1 },
  payload: { text: 'done\n' }
};

describe('Inspector and Timeline', () => {
  it('shows current variables and output', () => {
    render(<Inspector current={current} output={'done\n'} error={null} />);
    expect(screen.getByText('items')).toBeInTheDocument();
    expect(screen.getByText('[1,3]')).toBeInTheDocument();
    expect(screen.getByText('done')).toBeInTheDocument();
  });

  it('dispatches the next-step action', () => {
    const onAction = vi.fn();
    render(<Timeline state={{ index: 0, playing: false, speed: 1, length: 2 }} onAction={onAction} />);
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(onAction).toHaveBeenCalledWith({ type: 'next' });
  });
});
