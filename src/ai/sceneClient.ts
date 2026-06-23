import { parseSceneSpec, type SceneSpec } from '../domain/scene';

export const SCENE_SYSTEM_PROMPT = `你是算法动画布局器。执行事实只能来自输入 Trace，你只能选择视觉表达。
只返回一个 JSON 对象，不要 Markdown、解释、HTML、CSS、JavaScript 或 URL。
Schema: {"version":1,"accent":"#RRGGBB","views":[{"id":"1-40字符","type":"array-bars|array-cells|variables|call-stack","source":"变量路径","title":"不超过60字符"}]}
views 数量必须为 1 到 4。不得虚构 Trace 中不存在的变量。`;

export type SceneRequest = {
  endpoint: string;
  model: string;
  apiKey: string;
  source: string;
  traceSummary: unknown;
  signal: AbortSignal;
};

export class SceneClientError extends Error {
  constructor(public readonly code: 'endpoint' | 'http' | 'network' | 'response' | 'schema', message: string) {
    super(message);
    this.name = 'SceneClientError';
  }
}

function validateEndpoint(endpoint: string): URL {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new SceneClientError('endpoint', '接口地址不是有效 URL');
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new SceneClientError('endpoint', '接口地址必须是无内嵌凭据的 HTTP(S) URL');
  }
  return url;
}

export async function requestScene(input: SceneRequest): Promise<SceneSpec> {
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
      body: JSON.stringify({
        model: input.model,
        temperature: 0,
        messages: [
          { role: 'system', content: SCENE_SYSTEM_PROMPT },
          { role: 'user', content: JSON.stringify({ source: input.source, trace: input.traceSummary }) }
        ]
      })
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new SceneClientError('network', 'AI 请求已取消或超时');
    }
    throw new SceneClientError('network', '无法连接接口；请检查地址、网络和 CORS 设置');
  }
  if (!response.ok) {
    throw new SceneClientError('http', `接口返回 HTTP ${response.status}`);
  }

  let content: unknown;
  try {
    const body = await response.json();
    content = body?.choices?.[0]?.message?.content;
  } catch {
    throw new SceneClientError('response', '接口未返回有效 JSON');
  }
  if (typeof content !== 'string') {
    throw new SceneClientError('response', '响应中缺少 choices[0].message.content');
  }
  try {
    return parseSceneSpec(JSON.parse(content));
  } catch {
    throw new SceneClientError('schema', 'AI 返回的布局不符合安全 SceneSpec');
  }
}
