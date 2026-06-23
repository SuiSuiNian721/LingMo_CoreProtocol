import type { SceneSpec } from '../domain/scene';
import { inferVisualEvent, type TraceEvent } from '../domain/trace';

type Props = {
  scene: SceneSpec;
  previous: TraceEvent | null;
  current: TraceEvent | null;
};

export function AnimationStage({ scene, previous, current }: Props) {
  const view = scene.views[0];
  const raw = current?.snapshot[view.source];
  const values = Array.isArray(raw) ? raw : [];
  const visual = previous && current
    ? inferVisualEvent(previous.snapshot, current.snapshot)
    : { kind: 'none' as const };
  const active = visual.kind === 'swap' && visual.path === view.source
    ? new Set(visual.indices)
    : new Set<number>();
  const numeric = values.map((value) => typeof value === 'number' ? value : 0);
  const maximum = Math.max(1, ...numeric.map((value) => Math.abs(value)));

  return (
    <section className="panel animation-panel" aria-labelledby="stage-title">
      <div className="panel-heading">
        <div>
          <span className="panel-kicker">VISUAL STATE</span>
          <h2 id="stage-title">{view.title}</h2>
        </div>
        <span className="step-chip">STEP {current?.step ?? '—'}</span>
      </div>
      {values.length ? (
        <div className="array-stage" role="list" style={{ '--scene-accent': scene.accent } as React.CSSProperties}>
          {values.map((value, index) => (
            <div
              className="array-item"
              data-active={active.has(index)}
              aria-label={`数组值 ${String(value)}，索引 ${index}`}
              role="listitem"
              key={`${index}`}
            >
              <div className="array-value">{String(value)}</div>
              <div className="array-bar" style={{ height: `${24 + Math.abs(numeric[index]) / maximum * 150}px` }} />
              <div className="array-index">{index}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-stage">
          <span>⌁</span>
          <p>运行代码后，数据会在这里获得形状。</p>
        </div>
      )}
    </section>
  );
}
