import { describe, expect, it } from 'vitest';
import { inferVisualEvent } from './trace';

describe('inferVisualEvent', () => {
  it('recognizes a two-index list swap', () => {
    const before = { items: [5, 2, 9] };
    const after = { items: [2, 5, 9] };

    expect(inferVisualEvent(before, after)).toEqual({
      kind: 'swap',
      path: 'items',
      indices: [0, 1]
    });
  });

  it('reports an ordinary assignment when values do not swap', () => {
    expect(inferVisualEvent({ target: 3 }, { target: 4 })).toEqual({
      kind: 'assign',
      path: 'target'
    });
  });
});
