import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatClientError, requestChatContent } from './chatClient';

afterEach(() => vi.unstubAllGlobals());

describe('requestChatContent', () => {
  it('returns OpenAI-compatible message content', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ message: { content: '{"ok":true}' } }]
    }), { status: 200 })));

    await expect(requestChatContent({
      endpoint: 'https://api.example.com/v1/chat/completions',
      model: 'demo', apiKey: 'secret', messages: [{ role: 'user', content: 'hello' }],
      signal: new AbortController().signal
    })).resolves.toBe('{"ok":true}');
  });

  it('rejects endpoints with embedded credentials before fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(requestChatContent({
      endpoint: 'https://user:pass@example.com/v1/chat/completions',
      model: 'demo', apiKey: 'secret', messages: [], signal: new AbortController().signal
    })).rejects.toBeInstanceOf(ChatClientError);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
