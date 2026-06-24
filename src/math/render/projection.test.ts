import { describe, expect, it } from 'vitest';
import { projectPoint, pointsAttribute } from './projection';

const viewport = { originX: 360, originY: 150, scaleX: 220, scaleY: 90, scaleZ: 70 };

describe('fixed isometric projection', () => {
  it('projects positive height upward and negative height downward', () => {
    const base = projectPoint(0.5, 0.5, 0, viewport);
    expect(projectPoint(0.5, 0.5, 2, viewport).y).toBeLessThan(base.y);
    expect(projectPoint(0.5, 0.5, -2, viewport).y).toBeGreaterThan(base.y);
  });

  it('creates stable SVG point attributes', () => {
    expect(pointsAttribute([{ x: 1.234, y: 5.678 }, { x: 9, y: 10 }]))
      .toBe('1.23,5.68 9.00,10.00');
  });
});
