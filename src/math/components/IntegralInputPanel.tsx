import { useState } from 'react';
import { parseIntegralInput, type IntegralInput } from '../domain/integral';

type Props = {
  value: IntegralInput;
  onChange: (value: IntegralInput) => void;
  onGenerate: (value: IntegralInput) => void;
  disabled: boolean;
  aiConfigured: boolean;
};

const examples: Array<{ id: string; title: string; value: IntegralInput }> = [
  { id: 'area', title: '矩形面积', value: { expression: '1', xMin: 0, xMax: 2, yMin: 0, yMax: 3, intent: '' } },
  { id: 'plane', title: '倾斜平面', value: { expression: 'x + y', xMin: 0, xMax: 1, yMin: 0, yMax: 1, intent: '' } },
  { id: 'signed', title: '正负抵消', value: { expression: 'x', xMin: -1, xMax: 1, yMin: 0, yMax: 1, intent: '强调正负贡献抵消' } }
];

export function IntegralInputPanel({ value, onChange, onGenerate, disabled, aiConfigured }: Props) {
  const [error, setError] = useState<string | null>(null);
  const update = (key: 'expression' | 'intent', next: string) => onChange({ ...value, [key]: next });
  const updateNumber = (key: 'xMin' | 'xMax' | 'yMin' | 'yMax', next: string) => {
    const parsed = Number(next);
    if (Number.isFinite(parsed)) onChange({ ...value, [key]: parsed });
  };

  function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      const parsed = parseIntegralInput(value);
      setError(null);
      onGenerate(parsed);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : '积分输入无效');
    }
  }

  return <section className="panel integral-input-panel">
    <div className="panel-heading"><div><span className="panel-kicker">DOUBLE INTEGRAL</span><h2>积分输入</h2></div>
      <select aria-label="选择积分示例" defaultValue="" onChange={(event) => {
        const example = examples.find((item) => item.id === event.target.value);
        if (example) onChange(example.value);
      }}>
        <option value="" disabled>选择示例</option>
        {examples.map((example) => <option key={example.id} value={example.id}>{example.title}</option>)}
      </select>
    </div>
    <form className="integral-form" onSubmit={submit}>
      <label>函数 f(x, y)<input value={value.expression} onChange={(event) => update('expression', event.target.value)} placeholder="例如 x ** 2 + y ** 2" /></label>
      <div className="bounds-grid">
        <label>x 下界<input type="number" value={value.xMin} onChange={(event) => updateNumber('xMin', event.target.value)} /></label>
        <label>x 上界<input type="number" value={value.xMax} onChange={(event) => updateNumber('xMax', event.target.value)} /></label>
        <label>y 下界<input type="number" value={value.yMin} onChange={(event) => updateNumber('yMin', event.target.value)} /></label>
        <label>y 上界<input type="number" value={value.yMax} onChange={(event) => updateNumber('yMax', event.target.value)} /></label>
      </div>
      <label>动画要求<textarea value={value.intent} onChange={(event) => update('intent', event.target.value)} placeholder="可选：重点解释切片、放慢网格加密…" /></label>
      {error && <div role="alert" className="error-box">{error}</div>}
      <button className="run-button" disabled={disabled || !aiConfigured}>{aiConfigured ? '生成积分动画' : '配置 AI 后生成'}</button>
    </form>
  </section>;
}
