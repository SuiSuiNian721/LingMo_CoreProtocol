import type { AlgorithmExample } from '../domain/examples';

type Props = {
  source: string;
  activeLine: number | null;
  examples: AlgorithmExample[];
  selectedId: AlgorithmExample['id'];
  running: boolean;
  onSourceChange: (source: string) => void;
  onExampleChange: (id: AlgorithmExample['id']) => void;
  onRun: () => void;
};

export function CodePanel({ source, activeLine, examples, selectedId, running, onSourceChange, onExampleChange, onRun }: Props) {
  const lines = source.split('\n');
  return (
    <section className="panel code-panel" aria-labelledby="editor-title">
      <div className="panel-heading code-heading">
        <div><span className="panel-kicker">PYTHON / B1</span><h2 id="editor-title">代码编辑器</h2></div>
        <select aria-label="选择示例" value={selectedId} onChange={(event) => onExampleChange(event.target.value as AlgorithmExample['id'])}>
          {examples.map((example) => <option key={example.id} value={example.id}>{example.title}</option>)}
        </select>
      </div>
      <div className="code-editor-wrap">
        <div className="line-rail" aria-hidden="true">
          {lines.map((_, index) => <span className={activeLine === index + 1 ? 'active' : ''} key={index}>{index + 1}</span>)}
        </div>
        <textarea
          aria-label="Python 代码"
          spellCheck={false}
          value={source}
          onChange={(event) => onSourceChange(event.target.value)}
        />
        {activeLine !== null && activeLine > 0
          ? <div className="active-line-badge">正在执行第 {activeLine} 行</div>
          : null}
      </div>
      <div className="code-footer">
        <span>受限 Python · 无文件 / 网络 / 导入</span>
        <button className="run-button" type="button" onClick={onRun} disabled={running}>
          {running ? '正在运行…' : '运行代码'}
        </button>
      </div>
    </section>
  );
}
