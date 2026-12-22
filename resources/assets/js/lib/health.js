/**
 * 健康检查探测。纯逻辑，通过参数注入 fetch，可在 Node 中用假实现测试。
 */

/**
 * 探测一个健康检查地址。
 * @returns {{ ok: boolean, status: number, latencyMs: number, error?: string }}
 */
export async function probe(url, { fetchImpl = globalThis.fetch, timeoutMs = 8000, signal, cacheBust = Date.now() } = {}) {
  const started = performance.now();
  const separator = url.includes('?') ? '&' : '?';
  const timeout = AbortSignal.timeout(timeoutMs);
  try {
    const response = await fetchImpl(`${url}${separator}t=${cacheBust}`, {
      cache: 'no-store',
      credentials: 'same-origin',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    return { ok: response.ok, status: response.status, latencyMs: performance.now() - started };
  } catch (error) {
    return { ok: false, status: 0, latencyMs: performance.now() - started, error: error?.name ?? 'Error' };
  }
}
