import { describe, expect, it } from 'vitest';
import { parseIntegralToolPlan } from './toolPlan';

const valid = {
  version: 1,
  steps: [
    { tool: 'validate_integral' },
    { tool: 'adaptive_integral', tolerance: 1e-6 },
    { tool: 'riemann_animation', grids: [4, 8, 16], sample: 'midpoint' },
    { tool: 'iterated_slices', outerAxis: 'y', sliceCount: 12 },
    { tool: 'compose_scene', primary: 'riemann', secondary: 'slices' }
  ]
};

describe('parseIntegralToolPlan', () => {
  it('accepts the required ordered tool sequence', () => {
    expect(parseIntegralToolPlan(valid)).toEqual(valid);
  });

  it('rejects unknown tools', () => {
    expect(() => parseIntegralToolPlan({ ...valid, steps: [{ tool: 'exec_python' }] })).toThrow();
  });

  it('rejects reordered tools', () => {
    expect(() => parseIntegralToolPlan({ ...valid, steps: [...valid.steps].reverse() })).toThrow();
  });

  it('rejects excessive grids', () => {
    expect(() => parseIntegralToolPlan({
      ...valid,
      steps: valid.steps.map((step) => step.tool === 'riemann_animation' ? { ...step, grids: [4, 64] } : step)
    })).toThrow();
  });

  it('rejects grids that do not progressively refine', () => {
    expect(() => parseIntegralToolPlan({
      ...valid,
      steps: valid.steps.map((step) => step.tool === 'riemann_animation' ? { ...step, grids: [8, 4] } : step)
    })).toThrow();
  });

  it('rejects unknown fields', () => {
    expect(() => parseIntegralToolPlan({ ...valid, html: '<script />' })).toThrow();
  });
});
