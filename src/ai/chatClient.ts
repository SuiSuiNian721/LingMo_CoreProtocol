export type ChatMessage = { role: 'system' | 'user'; content: string };
export type ChatRequest = {
  endpoint: string;
  model: string;
  apiKey: string;
  messages: ChatMessage[];
  signal: AbortSignal;
};

export type ChatClientErrorCode = 'endpoint' | 'http' | 'network' | 'response';

export class ChatClientError extends Error {
  constructor(public readonly code: ChatClientErrorCode, message: string) {
    super(message);
    this.name = 'ChatClientError';
  }
}

function validateEndpoint(endpoint: string): URL {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new ChatClientError('endpoint', '接口地址不是有效 URL');
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new ChatClientError('endpoint', '接口地址必须是无内嵌凭据的 HTTP(S) URL');
  }
  return url;
}

export async function requestChatContent(input: ChatRequest): Promise<string> {
  const endpoint = validateEndpoint(input.endpoint);
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      signal: input.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.apiKey}`
      },
      body: JSON.stringify({ model: input.model, temperature: 0, messages: input.messages })
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ChatClientError('network', 'AI 请求已取消或超时');
    }
    throw new ChatClientError('network', '无法连接接口；请检查地址、网络和 CORS 设置');
  }
  if (!response.ok) throw new ChatClientError('http', `接口返回 HTTP ${response.status}`);

  let content: unknown;
  try {
    const body = await response.json();
    content = body?.choices?.[0]?.message?.content;
  } catch {
    throw new ChatClientError('response', '接口未返回有效 JSON');
  }
  if (typeof content !== 'string') {
    throw new ChatClientError('response', '响应中缺少 choices[0].message.content');
  }
  return content;
}
