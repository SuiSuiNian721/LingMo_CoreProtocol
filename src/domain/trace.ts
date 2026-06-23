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
