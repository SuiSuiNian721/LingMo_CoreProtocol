export type JsonPrimitive = string | number | boolean | null;
export type SnapshotValue = JsonPrimitive | SnapshotValue[] | { [key: string]: SnapshotValue };
export type Snapshot = Record<string, SnapshotValue>;

export type TraceKind =
  | 'line'
  | 'compare'
  | 'call'
  | 'return'
  | 'stdout'
  | 'exception'
  | 'complete';

export type TraceEvent = {
  version: 1;
  step: number;
  kind: TraceKind;
  line: number | null;
  frameId: string;
  snapshot: Snapshot;
  payload: Record<string, SnapshotValue>;
};

export type VisualEvent =
  | { kind: 'swap'; path: string; indices: [number, number] }
  | { kind: 'assign'; path: string }
  | { kind: 'none' };

export type OperandRef = { path: string; index: number };
export type VisualFrame =
  | { kind: 'compare'; path: string; indices: [number, number] }
  | { kind: 'swap'; path: string; indices: [number, number] }
  | { kind: 'none' };

function sameValue(left: SnapshotValue | undefined, right: SnapshotValue | undefined): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function inferVisualEvent(before: Snapshot, after: Snapshot): VisualEvent {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);

  for (const key of keys) {
    const previous = before[key];
    const current = after[key];

    if (Array.isArray(previous) && Array.isArray(current) && previous.length === current.length) {
      const changed = previous.flatMap((value, index) =>
        sameValue(value, current[index]) ? [] : [index]
      );

      if (
        changed.length === 2 &&
        sameValue(previous[changed[0]], current[changed[1]]) &&
        sameValue(previous[changed[1]], current[changed[0]])
      ) {
        return { kind: 'swap', path: key, indices: [changed[0], changed[1]] };
      }
    }

    if (!sameValue(previous, current)) {
      return { kind: 'assign', path: key };
    }
  }

  return { kind: 'none' };
}

function operandPair(event: TraceEvent, source: string): [number, number] | null {
  const operands = event.payload.operands;
  if (!Array.isArray(operands) || operands.length !== 2) return null;
  const indices = operands.map((operand) => {
    if (!operand || typeof operand !== 'object' || Array.isArray(operand)) return null;
    const path = operand.path;
    const index = operand.index;
    return path === source && typeof index === 'number' && Number.isInteger(index) && index >= 0
      ? index
      : null;
  });
  return indices[0] !== null && indices[1] !== null
    ? [indices[0], indices[1]]
    : null;
}

export function deriveVisualFrame(events: TraceEvent[], index: number, source: string): VisualFrame {
  const current = events[index];
  if (!current) return { kind: 'none' };

  const previous = index > 0 ? events[index - 1] : null;
  if (previous) {
    const visual = inferVisualEvent(previous.snapshot, current.snapshot);
    if (visual.kind === 'swap' && visual.path === source) return visual;
  }

  for (let cursor = index; cursor >= Math.max(0, index - 8); cursor -= 1) {
    const candidate = events[cursor];
    if (cursor < index) {
      const beforeCandidate = events[cursor - 1];
      if (beforeCandidate && inferVisualEvent(beforeCandidate.snapshot, candidate.snapshot).kind !== 'none') {
        break;
      }
    }
    if (candidate.kind === 'compare') {
      const indices = operandPair(candidate, source);
      return indices ? { kind: 'compare', path: source, indices } : { kind: 'none' };
    }
  }

  return { kind: 'none' };
}
