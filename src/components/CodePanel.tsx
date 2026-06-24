import type { AlgorithmExample, EditorSelectionId } from '../domain/examples';

type Props = {
  source: string;
  activeLine: number | null;
  examples: AlgorithmExample[];
  selectedId: EditorSelectionId;
  running: boolean;
  runLabel: string;
  onSourceChange: (source: string) => void;
  onExampleChange: (id: EditorSelectionId) => void;
  onRun: () => void;
};

export function CodePanel({ source, activeLine, examples, selectedId, running, runLabel, onSourceChange, onExampleChange, onRun }: Props) {
  const lines = source.split('\n');
  return (
    <section className="panel code-panel" aria-labelledby="editor-title">
      <div className="panel-heading code-heading">
        <div><span className="panel-kicker">PYTHON / B2</span><h2 id="editor-title">代码编辑器</h2></div>
        <select aria-label="选择示例" value={selectedId} onChange={(event) => onExampleChange(event.target.value as EditorSelectionId)}>
          {examples.map((example) => <option key={example.id} value={example.id}>{example.title}</option>)}
          <option value="custom">自定义代码</option>
        </select>
      </div>
      <div className="code-editor-wrap">
        <div className="line-rail" aria-hidden="true">
          {lines.map((_, index) => <span className={activeLine === index + 1 ? 'active' : ''} key={index}>{index + 1}</span>)}
        </div>
        <textarea aria-label="Python 代码" spellCheck={false} value={source} onChange={(event) => onSourceChange(event.target.value)} />
        {activeLine !== null && activeLine > 0 ? <div className="active-line-badge">正在执行第 {activeLine} 行</div> : null}
      </div>
      <div className="code-footer">
        <span>受控 Python · 支持 math / NumPy / SciPy / CVXPY</span>
        <button className="run-button" type="button" onClick={onRun} disabled={running}>{runLabel}</button>
      </div>
    </section>
  );
}
