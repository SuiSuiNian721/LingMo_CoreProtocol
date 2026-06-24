import type { SceneSpec } from '../domain/scene';
import type { TraceEvent, VisualFrame } from '../domain/trace';

type Props = {
  scene: SceneSpec;
  previous: TraceEvent | null;
  current: TraceEvent | null;
  visual: VisualFrame;
};

export function AnimationStage({ scene, current, visual }: Props) {
  const view = scene.views[0];
  const raw = current?.snapshot[view.source];
  const values = Array.isArray(raw) ? raw : [];
  const relevant = visual.kind !== 'none' && visual.path === view.source;
  const highlighted = relevant ? new Set(visual.indices) : new Set<number>();
  const numeric = values.map((value) => typeof value === 'number' ? value : 0);
  const maximum = Math.max(1, ...numeric.map((value) => Math.abs(value)));
  const swapping = visual.kind === 'swap' && relevant;

  return <section className="panel animation-panel" aria-labelledby="stage-title">
    <div className="panel-heading">
      <div><span className="panel-kicker">VISUAL STATE</span><h2 id="stage-title">{view.title}</h2></div>
      <span className="step-chip">STEP {current?.step ?? '—'}</span>
    </div>
    {values.length ? <div
      className="array-stage" role="list" data-swap-active={swapping}
      style={{ '--scene-accent': scene.accent } as React.CSSProperties}
    >
      {values.map((value, index) => {
        const swapOrigin = swapping
          ? visual.indices[0] === index ? visual.indices[1] : visual.indices[1] === index ? visual.indices[0] : null
          : null;
        const itemStyle = swapOrigin === null ? undefined : {
          '--swap-from': swapOrigin,
          '--swap-to': index,
          '--swap-lane': swapOrigin < index ? '-18px' : '18px'
        } as React.CSSProperties;
        return <div
          className="array-item" data-highlighted={highlighted.has(index)} data-swapping={swapOrigin !== null}
          aria-label={`数组值 ${String(value)}，索引 ${index}`} role="listitem"
          style={itemStyle} key={`${current?.step ?? 0}-${index}`}
        >
          <div className="array-value">{String(value)}</div>
          <div className="array-bar" style={{ height: `${24 + Math.abs(numeric[index]) / maximum * 150}px` }} />
          <div className="array-index">{index}</div>
        </div>;
      })}
    </div> : <div className="empty-stage"><span>⌁</span><p>运行代码后，数据会在这里获得形状。</p></div>}
  </section>;
}
