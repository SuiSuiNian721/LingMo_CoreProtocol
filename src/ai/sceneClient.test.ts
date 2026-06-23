import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestScene, SceneClientError } from './sceneClient';

afterEach(() => vi.unstubAllGlobals());

describe('requestScene', () => {
  it('sends an OpenAI-compatible request and validates the scene', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        version: 1,
        accent: '#5065ff',
        views: [{ id: 'main', type: 'array-bars', source: 'items', title: '排序过程' }]
      }) } }]
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);

    const scene = await requestScene({
      endpoint: 'https://api.example.com/v1/chat/completions',
      model: 'demo-model',
      apiKey: 'secret-key',
      source: 'items = [2, 1]',
      traceSummary: [{ kind: 'line', line: 1 }],
      signal: new AbortController().signal
    });

    expect(scene.views[0].source).toBe('items');
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer secret-key');
    expect(init.body).toContain('items = [2, 1]');
  });

  it('rejects executable scene content', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: '{"version":1,"accent":"#5065ff","views":[{"id":"x","type":"html","source":"<script>","title":"x"}]}' } }]
    }), { status: 200 })));

    await expect(requestScene({
      endpoint: 'https://api.example.com/v1/chat/completions',
      model: 'demo', apiKey: 'key', source: 'x=1', traceSummary: [],
      signal: new AbortController().signal
    })).rejects.toBeInstanceOf(SceneClientError);
  });
});
