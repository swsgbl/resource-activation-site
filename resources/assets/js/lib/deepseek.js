/**
 * DeepSeek 流式对话（OpenAI 兼容接口）。纯逻辑：注入 fetchImpl 后可在 Node 中用假流测试。
 */
import { createLineSplitter, parseSseLine } from './sse.js';

export const ENDPOINT = 'https://api.deepseek.com/chat/completions';
export const DEFAULT_MODEL = 'deepseek-chat';

/** 接口返回非 2xx 时抛出，status 供界面映射为可读的提示 */
export class ApiError extends Error {
  constructor(status) {
    super(`DeepSeek API ${status}`);
    this.name = 'ApiError';
    this.status = status;
  }
}

/**
 * 发送一轮对话并以流式方式返回。
 * @param {object} options
 * @param {string} options.apiKey
 * @param {string} options.model
 * @param {Array<{role: string, content: string}>} options.messages
 * @param {AbortSignal} [options.signal]
 * @param {(delta: string, full: string) => void} [options.onDelta] 每收到一段文本回调一次
 * @returns {Promise<string>} 完整回复
 */
export async function streamChat({
  apiKey,
  model = DEFAULT_MODEL,
  messages,
  signal,
  onDelta,
  fetchImpl = globalThis.fetch,
  endpoint = ENDPOINT,
  maxTokens = 1024,
}) {
  if (!apiKey) throw new ApiError(401);
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model, messages, stream: true, max_tokens: maxTokens, temperature: 0.5 }),
  });
  if (!response.ok) throw new ApiError(response.status);
  if (!response.body) throw new ApiError(204);

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const nextLine = createLineSplitter();
  let full = '';
  const consume = (line) => {
    const delta = parseSseLine(line);
    if (delta) {
      full += delta;
      onDelta?.(delta, full);
    }
  };

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    for (const line of nextLine(value)) consume(line);
  }
  for (const line of nextLine('', true)) consume(line);
  return full;
}
