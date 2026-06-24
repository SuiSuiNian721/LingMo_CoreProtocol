import { useEffect, useReducer, useRef, useState } from 'react';
import { requestCodeReview, type CodeReviewRequest } from './ai/reviewClient';
import { requestScene } from './ai/sceneClient';
import { AnimationStage } from './components/AnimationStage';
import { ApiSettings, type ApiConfiguration } from './components/ApiSettings';
import { CodePanel } from './components/CodePanel';
import { Inspector } from './components/Inspector';
import { Timeline } from './components/Timeline';
import { examples, type EditorSelectionId } from './domain/examples';
import { fallbackScene, type SceneSpec } from './domain/scene';
import { deriveVisualFrame, type TraceEvent } from './domain/trace';
import { initialPlayback, playbackReducer } from './playback/playback';
import { PythonRunner, RunnerError } from './runtime/PythonRunner';
import type { RunPhase } from './runtime/protocol';

type RunnerLike = Pick<PythonRunner, 'run' | 'dispose'>;
type Props = { runner?: RunnerLike; reviewCode?: (input: CodeReviewRequest) => ReturnType<typeof requestCodeReview> };
type RunStatus = 'idle' | 'reviewing' | 'loading-packages' | 'running' | 'complete' | 'error';

const statusText: Record<RunStatus, string> = {
  idle: '等待运行', reviewing: 'AI 预审中', 'loading-packages': '加载数学包',
  running: '正在追踪', complete: '运行完成', error: '已停止'
};

export default function App({ runner: suppliedRunner, reviewCode = requestCodeReview }: Props) {
  const [selectedId, setSelectedId] = useState<EditorSelectionId>('bubble');
  const [source, setSource] = useState(examples[0].source);
  const [customDraft, setCustomDraft] = useState(examples[0].source);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [status, setStatus] = useState<RunStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [apiConfiguration, setApiConfiguration] = useState<ApiConfiguration | null>(null);
  const [playback, dispatch] = useReducer(playbackReducer, initialPlayback);
  const ownedRunner = useRef<PythonRunner | null>(null);
  const [scene, setScene] = useState<SceneSpec>(() => fallbackScene('items'));
  const [sceneNotice, setSceneNotice] = useState<string | null>(null);

  const current = events[playback.index] ?? null;
  const previous = playback.index > 0 ? events[playback.index - 1] : null;
  const output = events.slice(0, playback.index + 1)
    .filter((event) => event.kind === 'stdout')
    .map((event) => String(event.payload.text ?? '')).join('');
  const busy = status === 'reviewing' || status === 'loading-packages' || status === 'running';
  const visual = deriveVisualFrame(events, playback.index, scene.views[0].source);

  useEffect(() => () => ownedRunner.current?.dispose(), []);
  useEffect(() => {
    if (!playback.playing) return;
    const timer = window.setTimeout(() => dispatch({ type: 'next' }), 650 / playback.speed);
    return () => window.clearTimeout(timer);
  }, [playback.index, playback.playing, playback.speed]);

  function resetResult() {
    setEvents([]); setError(null); setReviewNotice(null); setStatus('idle');
    dispatch({ type: 'load', length: 0 });
  }

  function chooseExample(id: EditorSelectionId) {
    setSelectedId(id);
    setSource(id === 'custom' ? customDraft : examples.find((item) => item.id === id)!.source);
    resetResult();
  }

  function editSource(next: string) {
    setSource(next); setCustomDraft(next); setSelectedId('custom');
  }

  function onRunnerPhase(phase: RunPhase) {
    setStatus(phase === 'loading-packages' ? 'loading-packages' : 'running');
  }

  async function runCode() {
    setError(null); setReviewNotice(null); setEvents([]); dispatch({ type: 'load', length: 0 });
    if (apiConfiguration) {
      setStatus('reviewing');
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 20_000);
      try {
        const review = await reviewCode({ ...apiConfiguration, source, signal: controller.signal });
        if (review.decision === 'reject') {
          setError(review.summary); setStatus('error'); return;
        }
        if (review.decision === 'warn') setReviewNotice(review.summary);
      } catch (caught) {
        setReviewNotice(caught instanceof Error ? `AI 预审不可用：${caught.message}；已回退本地安全检查` : 'AI 预审不可用；已回退本地安全检查');
      } finally {
        window.clearTimeout(timer);
      }
    }

    setStatus('running');
    try {
      const activeRunner = suppliedRunner ?? (ownedRunner.current ??= new PythonRunner());
      const trace = await activeRunner.run(source, onRunnerPhase);
      setEvents(trace); dispatch({ type: 'load', length: trace.length }); setStatus('complete');
    } catch (caught) {
      setError(caught instanceof RunnerError || caught instanceof Error ? caught.message : '运行失败，请检查代码后重试');
      setStatus('error');
    }
  }

  async function generateScene() {
    if (!apiConfiguration) return;
    setSceneNotice('正在请求 AI 布局…');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20_000);
    try {
      setScene(await requestScene({
        ...apiConfiguration, source,
        traceSummary: events.slice(0, 200).map(({ kind, line, frameId, snapshot, payload }) => ({ kind, line, frameId, snapshot, payload })),
        signal: controller.signal
      }));
      setSceneNotice('AI 布局已安全应用');
    } catch (caught) {
      setScene(fallbackScene('items'));
      setSceneNotice(caught instanceof Error ? `${caught.message}；已使用默认布局` : 'AI 布局失败；已使用默认布局');
    } finally { window.clearTimeout(timer); }
  }

  const selected = selectedId === 'custom' ? null : examples.find((item) => item.id === selectedId)!;
  const runLabel = status === 'reviewing' ? 'AI 预审中…' : status === 'loading-packages' ? '加载数学包…' : status === 'running' ? '正在运行…' : '运行代码';

  return <main className="app-shell">
    <header className="topbar">
      <div className="brand-mark">Py<span>→</span>Motion</div>
      <div className="topbar-actions">
        <ApiSettings configured={apiConfiguration !== null} disabled={busy} onSave={setApiConfiguration} />
        <button className="ghost-button" type="button" disabled={!apiConfiguration || events.length === 0 || busy} onClick={generateScene}>AI 生成布局</button>
        <div className={`status-pill ${status}`}><i />{statusText[status]}</div>
      </div>
    </header>
    <section className="hero">
      <p className="eyebrow">TRACE → EXPLAIN → ANIMATE</p><h1>Python 动画实验室</h1>
      <p>{selected?.subtitle ?? '编写受控 Python，让真实执行轨迹变成动画。'}</p>
    </section>
    <section className="workspace">
      <CodePanel source={source} activeLine={current?.line ?? null} examples={examples} selectedId={selectedId}
        running={busy} runLabel={runLabel} onSourceChange={editSource} onExampleChange={chooseExample} onRun={runCode} />
      <div className="visual-column"><AnimationStage scene={scene} previous={previous} current={current} visual={visual} /><Timeline state={playback} onAction={dispatch} /></div>
      <Inspector current={current} output={output} error={error} />
    </section>
    <footer className="safety-note"><span>◈</span><p><strong>事实来自执行器。</strong> 动画只解释真实 Trace，不让 AI 改写运行结果。</p>
      {reviewNotice && <p className="scene-notice" role="status">{reviewNotice}</p>}
      {sceneNotice && <p className="scene-notice" role="status">{sceneNotice}</p>}
    </footer>
  </main>;
}
