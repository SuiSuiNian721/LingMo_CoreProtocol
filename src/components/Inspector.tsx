import type { TraceEvent } from '../domain/trace';

type Props = {
  current: TraceEvent | null;
  output: string;
  error: string | null;
};

export function Inspector({ current, output, error }: Props) {
  return (
    <aside className="panel inspector" aria-labelledby="inspector-title">
      <div className="panel-heading">
        <div><span className="panel-kicker">RUNTIME</span><h2 id="inspector-title">状态检查器</h2></div>
        <span className="frame-chip">{current?.frameId ?? 'idle'}</span>
      </div>
      <dl className="variables">
        {Object.entries(current?.snapshot ?? {}).map(([name, value]) => (
          <div className="variable-row" key={name}>
            <dt>{name}</dt><dd>{JSON.stringify(value)}</dd>
          </div>
        ))}
      </dl>
      {error && <div className="error-box" role="alert">{error}</div>}
      <div className="console-box" aria-label="标准输出">
        <span>OUTPUT</span><pre>{output || '尚无输出'}</pre>
      </div>
    </aside>
  );
}
