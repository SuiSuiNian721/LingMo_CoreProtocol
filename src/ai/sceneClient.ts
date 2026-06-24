import { parseSceneSpec, type SceneSpec } from '../domain/scene';
import { ChatClientError, requestChatContent, type ChatClientErrorCode } from './chatClient';

export const SCENE_SYSTEM_PROMPT = `你是算法动画布局器。执行事实只能来自输入 Trace，你只能选择视觉表达。只返回一个 JSON 对象，不要 Markdown、解释、HTML、CSS、JavaScript 或 URL。Schema: {"version":1,"accent":"#RRGGBB","views":[{"id":"1-40字符","type":"array-bars|array-cells|variables|call-stack","source":"变量路径","title":"不超过60字符"}]}。views 数量必须为 1 到 4，不得虚构 Trace 中不存在的变量。`;

export type SceneRequest = {
  endpoint: string;
  model: string;
  apiKey: string;
  source: string;
  traceSummary: unknown;
  signal: AbortSignal;
};

export class SceneClientError extends Error {
  constructor(public readonly code: ChatClientErrorCode | 'schema', message: string) {
    super(message);
    this.name = 'SceneClientError';
  }
}

export async function requestScene(input: SceneRequest): Promise<SceneSpec> {
  let content: string;
  try {
    content = await requestChatContent({
      ...input,
      messages: [
        { role: 'system', content: SCENE_SYSTEM_PROMPT },
        { role: 'user', content: JSON.stringify({ source: input.source, trace: input.traceSummary }) }
      ]
    });
  } catch (error) {
    if (error instanceof ChatClientError) throw new SceneClientError(error.code, error.message);
    throw error;
  }
  try {
    return parseSceneSpec(JSON.parse(content));
  } catch {
    throw new SceneClientError('schema', 'AI 返回的布局不符合安全 SceneSpec');
  }
}
