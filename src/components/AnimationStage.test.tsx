import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fallbackScene } from '../domain/scene';
import type { TraceEvent, VisualFrame } from '../domain/trace';
import { AnimationStage } from './AnimationStage';

const trace = (step: number, items: number[]): TraceEvent => ({
  version: 1, step, kind: 'line', line: step, frameId: '<module>', snapshot: { items }, payload: {}
});

function renderStage(visual: VisualFrame) {
  return render(<AnimationStage
    scene={fallbackScene()} previous={trace(1, [7, 3, 5])}
    current={trace(2, [3, 7, 5])} visual={visual}
  />);
}

describe('AnimationStage', () => {
  it('highlights the exact compared indices', () => {
    renderStage({ kind: 'compare', path: 'items', indices: [0, 1] });
    expect(screen.getByRole('listitem', { name: /索引 0/ })).toHaveAttribute('data-highlighted', 'true');
    expect(screen.getByRole('listitem', { name: /索引 1/ })).toHaveAttribute('data-highlighted', 'true');
    expect(screen.getByRole('listitem', { name: /索引 2/ })).toHaveAttribute('data-highlighted', 'false');
  });

  it('marks an upright two-way rail swap with origin metadata', () => {
    const { container } = renderStage({ kind: 'swap', path: 'items', indices: [0, 1] });
    const first = screen.getByRole('listitem', { name: /索引 0/ });
    expect(first).toHaveAttribute('data-highlighted', 'true');
    expect(first).toHaveAttribute('data-swapping', 'true');
    expect(first.getAttribute('style')).toContain('--swap-from: 1');
    expect(first.getAttribute('style')).not.toMatch(/rotate|skew/i);
    expect(container.querySelector('.array-stage')).toHaveAttribute('data-swap-active', 'true');
  });

  it('renders no highlights for an idle frame', () => {
    renderStage({ kind: 'none' });
    expect(screen.getByRole('listitem', { name: /索引 0/ })).toHaveAttribute('data-highlighted', 'false');
  });
});
