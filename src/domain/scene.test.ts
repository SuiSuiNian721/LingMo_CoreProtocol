import { describe, expect, it } from 'vitest';
import { fallbackScene, parseSceneSpec } from './scene';

describe('parseSceneSpec', () => {
  it('rejects executable or remote content', () => {
    expect(() => parseSceneSpec({
      version: 1,
      accent: '#8b5cf6',
      views: [{ id: 'bad', type: 'html', source: '<script />', title: 'bad' }]
    })).toThrow();
  });

  it('creates a deterministic fallback scene', () => {
    expect(fallbackScene('items')).toEqual({
      version: 1,
      accent: '#8b5cf6',
      views: [{ id: 'primary', type: 'array-bars', source: 'items', title: '算法状态' }]
    });
  });
});
