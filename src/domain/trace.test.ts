import { describe, expect, it } from 'vitest';
import { deriveVisualFrame, inferVisualEvent, type TraceEvent } from './trace';

const event = (
  step: number,
  kind: TraceEvent['kind'],
  snapshot: TraceEvent['snapshot'],
  payload: TraceEvent['payload'] = {}
): TraceEvent => ({ version: 1, step, kind, line: 5, frameId: '<module>', snapshot, payload });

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

describe('deriveVisualFrame', () => {
  it('highlights exact duplicate-value operands from compare payload', () => {
    const events = [event(1, 'compare', { items: [3, 3, 1] }, {
      operands: [{ path: 'items', index: 1 }, { path: 'items', index: 2 }]
    })];

    expect(deriveVisualFrame(events, 0, 'items')).toEqual({
      kind: 'compare', path: 'items', indices: [1, 2]
    });
  });

  it('keeps compare highlight through the matching swap and clears afterward', () => {
    const events = [
      event(1, 'compare', { items: [7, 3] }, { operands: [{ path: 'items', index: 0 }, { path: 'items', index: 1 }] }),
      event(2, 'line', { items: [7, 3] }),
      event(3, 'line', { items: [3, 7] }),
      event(4, 'line', { items: [3, 7] })
    ];

    expect(deriveVisualFrame(events, 1, 'items')).toEqual({ kind: 'compare', path: 'items', indices: [0, 1] });
    expect(deriveVisualFrame(events, 2, 'items')).toEqual({ kind: 'swap', path: 'items', indices: [0, 1] });
    expect(deriveVisualFrame(events, 3, 'items')).toEqual({ kind: 'none' });
  });
});
