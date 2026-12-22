/**
 * 服务健康视图：首页 Bento 与状态页共用。
 * 只展示真实探测结果；标签页不可见时暂停轮询。
 */
import { probe } from '../lib/health.js';
import { formatDateTime, formatDuration } from '../lib/format.js';
import { getLanguage, onLanguageChange, t } from '../i18n.js';

const DEFAULTS = { url: '/health', intervalMs: 60_000, timeoutMs: 8000 };

/**
 * @param {HTMLElement} container 内部需包含 [data-health-dot]、[data-health-text]，可选 [data-health-latency]
 * @returns {{ stop(): void, refresh(): Promise<void> }}
 */
export function mountHealth(container, options = {}) {
  const { url, intervalMs, timeoutMs, onResult } = { ...DEFAULTS, ...options };
  const dot = container.querySelector('[data-health-dot]');
  const text = container.querySelector('[data-health-text]');
  const latency = container.querySelector('[data-health-latency]');
  const controller = new AbortController();
  let timer = null;
  let lastResult = null;

  function paint() {
    if (!dot || !text) return;
    const state = lastResult == null ? 'checking' : lastResult.ok ? 'online' : 'offline';
    dot.className = `dot dot--${state === 'online' ? 'ok' : state === 'offline' ? 'down' : 'checking'}`;
    text.textContent = t(`status.${state}`);
    if (latency) {
      const ms = lastResult?.latencyMs;
      latency.textContent = state === 'online' && ms != null ? t('status.latency', { ms: formatDuration(ms, getLanguage()) }) : '';
    }
  }

  async function refresh() {
    paint();
    lastResult = await probe(url, { timeoutMs, signal: controller.signal });
    paint();
    onResult?.(lastResult);
  }

  function start() {
    if (timer != null) return;
    refresh();
    timer = setInterval(refresh, intervalMs);
  }

  function stop() {
    clearInterval(timer);
    timer = null;
  }

  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()), { signal: controller.signal });
  window.addEventListener('pagehide', stop, { signal: controller.signal });
  window.addEventListener('pageshow', (event) => event.persisted && start(), { signal: controller.signal });
  onLanguageChange(paint);

  start();
  return { stop, refresh };
}
