import type { IntegralFrame } from '../domain/integral';
import type { IntegralToolPlan } from '../domain/toolPlan';
import type { IntegralPhase } from '../runtime/protocol';

type Props = {
  plan: IntegralToolPlan | null;
  phase: IntegralPhase | null;
  frame: IntegralFrame | null;
  referenceValue: number | null;
  estimatedError: number | null;
  error: string | null;
};

function number(value: number | null | undefined): string {
  return value === null || value === undefined ? '—' : value.toFixed(6);
}

export function IntegralInspector({ plan, phase, frame, referenceValue, estimatedError, error }: Props) {
  return <aside className="panel integral-inspector">
    <div className="panel-heading"><div><span className="panel-kicker">TOOL PLAN</span><h2>数学检查器</h2></div><span className="frame-chip">{phase ?? 'idle'}</span></div>
    <ol className="tool-plan-list">
      {plan?.steps.map((step) => <li key={step.tool}><code>{step.tool}</code></li>) ?? <li>等待 AI 计划</li>}
    </ol>
    <dl className="integral-values">
      <div><dt>参考积分</dt><dd>{number(referenceValue)}</dd></div>
      <div><dt>当前近似</dt><dd>{number(frame?.approximation)}</dd></div>
      <div><dt>正贡献</dt><dd>{number(frame?.positive)}</dd></div>
      <div><dt>负贡献</dt><dd>{number(frame?.negative)}</dd></div>
      <div><dt>当前误差</dt><dd>{number(frame?.error)}</dd></div>
      <div><dt>估计误差</dt><dd>{number(estimatedError)}</dd></div>
    </dl>
    {error && <div className="error-box" role="alert">{error}</div>}
  </aside>;
}
