import { useEffect, useReducer, useRef, useState } from 'react';
import type { ApiConfiguration } from '../../components/ApiSettings';
import { Timeline } from '../../components/Timeline';
import { initialPlayback, playbackReducer } from '../../playback/playback';
import { requestIntegralPlan, type IntegralPlanRequest } from '../ai/integralPlanClient';
import type { IntegralInput, IntegralTrace } from '../domain/integral';
import { parseIntegralToolPlan, type IntegralToolPlan } from '../domain/toolPlan';
import { IntegralRunner } from '../runtime/IntegralRunner';
import type { IntegralPhase } from '../runtime/protocol';
import { IntegralAnimationStage } from './IntegralAnimationStage';
import { IntegralInputPanel } from './IntegralInputPanel';
import { IntegralInspector } from './IntegralInspector';

type RunnerLike = Pick<IntegralRunner, 'run' | 'dispose'>;
type Props = {
  apiConfiguration: ApiConfiguration | null;
  planIntegral?: (request: IntegralPlanRequest) => Promise<IntegralToolPlan>;
  runner?: RunnerLike;
};
type IntegralStatus = 'idle' | 'planning' | 'validating-plan' | IntegralPhase | 'complete' | 'error';

const statusText: Record<IntegralStatus, string> = {
  idle: '等待输入', planning: 'AI 分析中', 'validating-plan': '校验计划',
  'loading-packages': '加载数学工具', 'executing-tools': '执行积分工具', complete: '动画已生成', error: '已停止'
};

export const defaultIntegralInput: IntegralInput = {
  expression: 'x + y', xMin: 0, xMax: 1, yMin: 0, yMax: 1, intent: ''
};

export function IntegralWorkspace({ apiConfiguration, planIntegral = requestIntegralPlan, runner: suppliedRunner }: Props) {
  const [input, setInput] = useState(defaultIntegralInput);
  const [plan, setPlan] = useState<IntegralToolPlan | null>(null);
  const [trace, setTrace] = useState<IntegralTrace | null>(null);
  const [status, setStatus] = useState<IntegralStatus>('idle');
  const [phase, setPhase] = useState<IntegralPhase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playback, dispatch] = useReducer(playbackReducer, initialPlayback);
  const ownedRunner = useRef<IntegralRunner | null>(null);
  const current = trace?.frames[playback.index] ?? null;
  const busy = ['planning', 'validating-plan', 'loading-packages', 'executing-tools'].includes(status);

  useEffect(() => () => ownedRunner.current?.dispose(), []);
  useEffect(() => {
    if (!playback.playing) return;
    const timer = window.setTimeout(() => dispatch({ type: 'next' }), 700 / playback.speed);
    return () => window.clearTimeout(timer);
  }, [playback.index, playback.playing, playback.speed]);

  async function generate(nextInput: IntegralInput) {
    if (!apiConfiguration) return;
    setError(null); setTrace(null); setPlan(null); setPhase(null); setStatus('planning');
    dispatch({ type: 'load', length: 0 });
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const candidate = await planIntegral({ ...apiConfiguration, input: nextInput, signal: controller.signal });
      setStatus('validating-plan');
      const safePlan = parseIntegralToolPlan(candidate);
      setPlan(safePlan);
      const activeRunner = suppliedRunner ?? (ownedRunner.current ??= new IntegralRunner());
      const result = await activeRunner.run(nextInput, safePlan, (nextPhase) => {
        setPhase(nextPhase); setStatus(nextPhase);
      });
      setTrace(result);
      dispatch({ type: 'load', length: result.frames.length });
      setStatus('complete');
    } catch (caught) {
      setPlan(null); setTrace(null); setPhase(null);
      dispatch({ type: 'load', length: 0 });
      setError(caught instanceof Error ? caught.message : '积分动画生成失败');
      setStatus('error');
    } finally {
      window.clearTimeout(timer);
    }
  }

  return <>
    <section className="hero integral-hero">
      <div><p className="eyebrow">PLAN → TOOLS → INTEGRAL TRACE</p><h1>二重积分动画实验室</h1>
        <p>AI 编排工具，确定性引擎计算事实；用柱体与切片看见有符号体积。</p></div>
      <div className={`status-pill ${status}`}><i />{statusText[status]}</div>
    </section>
    <section className="workspace integral-workspace">
      <IntegralInputPanel value={input} onChange={setInput} onGenerate={generate} disabled={busy} aiConfigured={apiConfiguration !== null} />
      <div className="visual-column">
        <IntegralAnimationStage frame={current} domain={input} />
        <Timeline state={playback} onAction={dispatch} />
      </div>
      <IntegralInspector plan={plan} phase={phase} frame={current}
        referenceValue={trace?.referenceValue ?? null} estimatedError={trace?.estimatedError ?? null} error={error} />
    </section>
  </>;
}
