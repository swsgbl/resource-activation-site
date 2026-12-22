/**
 * 服务端推送事件（SSE）解析。纯函数，用于解析 OpenAI 兼容接口的流式响应。
 */

/**
 * 解析一行 SSE 文本，返回其中的增量文本。
 * 非数据行、结束标记或无法解析的行返回 null（调用方忽略即可）。
 */
export function parseSseLine(line) {
  if (!line.startsWith('data:')) return null;
  const data = line.slice(5).trim();
  if (!data || data === '[DONE]') return null;
  try {
    const delta = JSON.parse(data)?.choices?.[0]?.delta?.content;
    return typeof delta === 'string' ? delta : '';
  } catch {
    return null;
  }
}

/**
 * 按换行符切分文本流，保留尚未结束的末行等待下一个分片。
 * flush 为 true 时把剩余内容作为最后一行返回。
 */
export function createLineSplitter() {
  let buffer = '';
  return (chunk, flush = false) => {
    buffer += chunk;
    if (flush) {
      const rest = buffer;
      buffer = '';
      return rest ? [rest] : [];
    }
    const parts = buffer.split('\n');
    buffer = parts.pop();
    return parts;
  };
}
