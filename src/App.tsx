import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { AnimationStage } from './components/AnimationStage';
import { ApiSettings, type ApiConfiguration } from './components/ApiSettings';
import { CodePanel } from './components/CodePanel';
import { Inspector } from './components/Inspector';
import { Timeline } from './components/Timeline';
import { examples, type AlgorithmExample } from './domain/examples';
import { fallbackScene, type SceneSpec } from './domain/scene';
import type { TraceEvent } from './domain/trace';
import { initialPlayback, playbackReducer } from './playback/playback';
import { PythonRunner, RunnerError } from './runtime/PythonRunner';
import { requestScene } from './ai/sceneClient';

type RunnerLike = Pick<PythonRunner, 'run' | 'dispose'>;
type Props = { runner?: RunnerLike };
type RunStatus = 'idle' | 'running' | 'complete' | 'error';

export default function App({ runner: suppliedRunner }: Props) {
  const [selectedId, setSelectedId] = useState<AlgorithmExample['id']>('bubble');
  const [source, setSource] = useState(examples[0].source);
  const [events, setEvents] = useState<TraceEvent[]>([]);
  const [status, setStatus] = useState<RunStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [playback, dispatch] = useReducer(playbackReducer, initialPlayback);
  const ownedRunner = useRef<PythonRunner | null>(null);
  const [scene, setScene] = useState<SceneSpec>(() => fallbackScene('items'));
  const [sceneNotice, setSceneNotice] = useState<string | null>(null);

  const current = events[playback.index] ?? null;
  const previous = playback.index > 0 ? events[playback.index - 1] : null;
  const output = events
    .slice(0, playback.index + 1)
    .filter((event) => event.kind === 'stdout')
    .map((event) => String(event.payload.text ?? ''))
    .join('');

  useEffect(() => () => ownedRunner.current?.dispose(), []);

  useEffect(() => {
    if (!playback.playing) return;
    const timer = window.setTimeout(
      () => dispatch({ type: 'next' }),
      650 / playback.speed
    );
    return () => window.clearTimeout(timer);
  }, [playback.index, playback.playing, playback.speed]);

  function chooseExample(id: AlgorithmExample['id']) {
    const example = examples.find((item) => item.id === id)!;
    setSelectedId(id);
    setSource(example.source);
    setEvents([]);
    setStatus('idle');
    setError(null);
    dispatch({ type: 'load', length: 0 });
  }

  async function runCode() {
    setStatus('running');
    setError(null);
    setEvents([]);
    dispatch({ type: 'load', length: 0 });
    try {
      const activeRunner = suppliedRunner ?? (ownedRunner.current ??= new PythonRunner());
      const trace = await activeRunner.run(source);
      setEvents(trace);
      dispatch({ type: 'load', length: trace.length });
      setStatus('complete');
    } catch (caught) {
      const message = caught instanceof RunnerError || caught instanceof Error
        ? caught.message
        : '运行失败，请检查代码后重试';
      setError(message);
      setStatus('error');
    }
  }

  async function generateScene(configuration: ApiConfiguration) {
    setSceneNotice('正在请求 AI 布局…');
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20_000);
    try {
      const generated = await requestScene({
        ...configuration,
        source,
        traceSummary: events.slice(0, 200).map(({ kind, line, frameId, snapshot, payload }) => ({ kind, line, frameId, snapshot, payload })),
        signal: controller.signal
      });
      setScene(generated);
      setSceneNotice('AI 布局已安全应用');
    } catch (caught) {
      setScene(fallbackScene('items'));
      setSceneNotice(caught instanceof Error ? `${caught.message}；已使用默认布局` : 'AI 布局失败；已使用默认布局');
    } finally {
      window.clearTimeout(timer);
    }
  }

  const selected = examples.find((item) => item.id === selectedId)!;

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-mark">Py<span>→</span>Motion</div>
        <div className="topbar-actions">
          <ApiSettings disabled={status === 'running' || events.length === 0} onGenerate={generateScene} />
          <div className={`status-pill ${status}`}><i />{
            status === 'running' ? '正在追踪' : status === 'complete' ? '运行完成' : status === 'error' ? '已停止' : '等待运行'
          }</div>
        </div>
      </header>

      <section className="hero">
        <p className="eyebrow">TRACE → EXPLAIN → ANIMATE</p>
        <h1>Python 动画实验室</h1>
        <p>{selected.subtitle}</p>
      </section>

      <section className="workspace">
        <CodePanel
          source={source}
          activeLine={current?.line ?? null}
          examples={examples}
          selectedId={selectedId}
          running={status === 'running'}
          onSourceChange={setSource}
          onExampleChange={chooseExample}
          onRun={runCode}
        />
        <div className="visual-column">
          <AnimationStage scene={scene} previous={previous} current={current} />
          <Timeline state={playback} onAction={dispatch} />
        </div>
        <Inspector current={current} output={output} error={error} />
      </section>

      <footer className="safety-note">
        <span>◈</span><p><strong>事实来自执行器。</strong> 动画只解释真实 Trace，不让 AI 改写运行结果。</p>
        {sceneNotice && <p className="scene-notice" role="status">{sceneNotice}</p>}
      </footer>
    </main>
  );
}
