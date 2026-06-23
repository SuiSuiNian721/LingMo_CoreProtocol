import { describe, expect, it } from 'vitest';
import { initialPlayback, playbackReducer } from './playback';

describe('playbackReducer', () => {
  it('clamps navigation to available trace steps', () => {
    let state = playbackReducer(initialPlayback, { type: 'load', length: 2 });
    state = playbackReducer(state, { type: 'previous' });
    expect(state.index).toBe(0);
    state = playbackReducer(state, { type: 'next' });
    state = playbackReducer(state, { type: 'next' });
    expect(state.index).toBe(1);
  });

  it('stops playback when it reaches the last step', () => {
    let state = playbackReducer(initialPlayback, { type: 'load', length: 1 });
    state = playbackReducer(state, { type: 'toggle' });
    state = playbackReducer(state, { type: 'next' });
    expect(state.playing).toBe(false);
  });
});
