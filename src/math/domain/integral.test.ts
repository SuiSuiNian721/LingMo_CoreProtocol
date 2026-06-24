import { describe, expect, it } from 'vitest';
import { parseIntegralInput } from './integral';

describe('parseIntegralInput', () => {
  it('accepts a finite rectangular domain', () => {
    expect(parseIntegralInput({
      expression: 'x ** 2 + y ** 2',
      xMin: -1,
      xMax: 1,
      yMin: 0,
      yMax: 2,
      intent: '重点解释切片'
    })).toMatchObject({ expression: 'x ** 2 + y ** 2', xMin: -1, xMax: 1 });
  });

  it.each([
    { expression: '', xMin: 0, xMax: 1, yMin: 0, yMax: 1 },
    { expression: 'x', xMin: 1, xMax: 1, yMin: 0, yMax: 1 },
    { expression: 'x', xMin: 0, xMax: 1, yMin: 2, yMax: 1 },
    { expression: 'x', xMin: Number.NaN, xMax: 1, yMin: 0, yMax: 1 },
    { expression: 'x', xMin: -1_000_001, xMax: 1, yMin: 0, yMax: 1 }
  ])('rejects invalid input %#', (input) => {
    expect(() => parseIntegralInput({ ...input, intent: '' })).toThrow();
  });
});
