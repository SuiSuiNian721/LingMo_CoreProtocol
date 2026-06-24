import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { IntegralFrame, IntegralInput } from '../domain/integral';
import { IntegralAnimationStage } from './IntegralAnimationStage';

const domain: IntegralInput = { expression: 'x', xMin: -1, xMax: 1, yMin: 0, yMax: 1, intent: '' };
const frame: IntegralFrame = {
  step: 1,
  kind: 'riemann',
  label: '2×2 中点黎曼和',
  approximation: 0.5,
  positive: 0.75,
  negative: -0.25,
  error: 0.01,
  gridSize: 2,
  cells: [
    { x: -0.5, y: 0.25, width: 1, depth: 0.5, height: -0.5, contribution: -0.25 },
    { x: 0.5, y: 0.25, width: 1, depth: 0.5, height: 1.5, contribution: 0.75 }
  ]
};

describe('IntegralAnimationStage', () => {
  it('renders one column per trace cell and displays the trace approximation', () => {
    render(<IntegralAnimationStage frame={frame} domain={domain} />);
    expect(screen.getByRole('img', { name: '二重积分黎曼和动画' })).toBeInTheDocument();
    expect(screen.getAllByTestId('integral-column')).toHaveLength(2);
    expect(screen.getByText('近似值 0.5000')).toBeInTheDocument();
  });

  it('distinguishes signed cells without evaluating the expression', () => {
    render(<IntegralAnimationStage frame={frame} domain={domain} />);
    expect(screen.getByTestId('negative-column')).toHaveAttribute('data-sign', 'negative');
    expect(screen.getByTestId('positive-column')).toHaveAttribute('data-sign', 'positive');
  });

  it('renders a slice polyline from trace points', () => {
    const slice: IntegralFrame = {
      step: 2, kind: 'slice', label: '切片', approximation: 0.4,
      positive: 0.4, negative: 0, error: 0.1,
      slice: { axis: 'y', position: 0.5, area: 1, points: [{ u: -1, value: -1 }, { u: 0, value: 0 }, { u: 1, value: 1 }] }
    };
    render(<IntegralAnimationStage frame={slice} domain={domain} />);
    expect(screen.getByTestId('integral-slice')).toHaveAttribute('data-axis', 'y');
  });
});
