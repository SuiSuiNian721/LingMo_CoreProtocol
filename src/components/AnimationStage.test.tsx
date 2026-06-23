import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fallbackScene } from '../domain/scene';
import type { TraceEvent } from '../domain/trace';
import { AnimationStage } from './AnimationStage';

const trace = (step: number, items: number[]): TraceEvent => ({
  version: 1,
  step,
  kind: 'line',
  line: step,
  frameId: '<module>',
  snapshot: { items },
  payload: {}
});

describe('AnimationStage', () => {
  it('renders array values and highlights swapped indices', () => {
    render(
      <AnimationStage
        scene={fallbackScene()}
        previous={trace(1, [5, 2, 9])}
        current={trace(2, [2, 5, 9])}
      />
    );

    expect(screen.getByLabelText('数组值 2，索引 0')).toHaveAttribute('data-active', 'true');
    expect(screen.getByLabelText('数组值 5，索引 1')).toHaveAttribute('data-active', 'true');
    expect(screen.getByLabelText('数组值 9，索引 2')).toHaveAttribute('data-active', 'false');
  });
});
