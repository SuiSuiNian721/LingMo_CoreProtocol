import type { PlaybackAction, PlaybackState, PlaybackSpeed } from '../playback/playback';

type Props = { state: PlaybackState; onAction: (action: PlaybackAction) => void };

export function Timeline({ state, onAction }: Props) {
  return (
    <section className="timeline" aria-label="动画时间轴">
      <button type="button" aria-label="上一步" onClick={() => onAction({ type: 'previous' })}>←</button>
      <button className="play-button" type="button" aria-label={state.playing ? '暂停' : '播放'} onClick={() => onAction({ type: 'toggle' })}>
        {state.playing ? 'Ⅱ' : '▶'}
      </button>
      <button type="button" aria-label="下一步" onClick={() => onAction({ type: 'next' })}>→</button>
      <input
        aria-label="动画进度"
        type="range"
        min={0}
        max={Math.max(0, state.length - 1)}
        value={state.index}
        onChange={(event) => onAction({ type: 'seek', index: Number(event.target.value) })}
      />
      <span className="timeline-count">{state.length ? state.index + 1 : 0} / {state.length}</span>
      <select aria-label="播放速度" value={state.speed} onChange={(event) => onAction({ type: 'speed', speed: Number(event.target.value) as PlaybackSpeed })}>
        {[0.5, 1, 1.5, 2].map((speed) => <option value={speed} key={speed}>{speed}×</option>)}
      </select>
    </section>
  );
}
