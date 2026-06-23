export type PlaybackSpeed = 0.5 | 1 | 1.5 | 2;

export type PlaybackState = {
  index: number;
  playing: boolean;
  speed: PlaybackSpeed;
  length: number;
};

export type PlaybackAction =
  | { type: 'load'; length: number }
  | { type: 'seek'; index: number }
  | { type: 'next' }
  | { type: 'previous' }
  | { type: 'toggle' }
  | { type: 'speed'; speed: PlaybackSpeed };

export const initialPlayback: PlaybackState = {
  index: 0,
  playing: false,
  speed: 1,
  length: 0
};

function clamp(index: number, length: number): number {
  return Math.max(0, Math.min(index, Math.max(0, length - 1)));
}

export function playbackReducer(state: PlaybackState, action: PlaybackAction): PlaybackState {
  if (action.type === 'load') {
    return { ...state, index: 0, playing: false, length: action.length };
  }
  if (action.type === 'seek') {
    const index = clamp(action.index, state.length);
    return { ...state, index, playing: state.playing && index < state.length - 1 };
  }
  if (action.type === 'next') {
    const index = clamp(state.index + 1, state.length);
    return { ...state, index, playing: state.playing && index < state.length - 1 };
  }
  if (action.type === 'previous') {
    return { ...state, index: clamp(state.index - 1, state.length) };
  }
  if (action.type === 'toggle') {
    return { ...state, playing: state.length > 0 && !state.playing };
  }
  return { ...state, speed: action.speed };
}
