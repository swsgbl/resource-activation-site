/**
 * 系统状态页：只展示真实测量。
 * - 服务健康：对 /health 的实时探测（与首页共用 widgets/health.js）
 * - 页面加载：浏览器 Navigation Timing 的真实数值
 * - 网络：navigator.onLine 与 Network Information API（可用时）
 */
import { mountHealth } from '../widgets/health.js';
import { formatDateTime, formatDuration } from '../lib/format.js';
import { getLanguage, onLanguageChange, t } from '../i18n.js';

/** 站点版本：每次发布时手动更新 */
export const SITE_VERSION = '2026.12.22';

function setText(selector, value) {
  const el = document.querySelector(selector);
  if (el) el.textContent = value;
}

function renderTiming() {
  const entry = performance.getEntriesByType('navigation')[0];
  const format = (ms) => (ms > 0 ? formatDuration(ms, getLanguage()) : t('status.notMeasured'));
  setText('[data-metric="ttfb"]', entry ? format(entry.responseStart) : t('status.notMeasured'));
  setText('[data-metric="dom"]', entry ? format(entry.domContentLoadedEventEnd) : t('status.notMeasured'));
  setText('[data-metric="load"]', entry ? format(entry.loadEventEnd) : t('status.notMeasured'));
}

function renderNetwork() {
  const online = navigator.onLine;
  const type = navigator.connection?.effectiveType;
  setText('[data-network="state"]', online ? t('status.onlineNet') : t('status.offlineNet'));
  document.querySelector('[data-network="dot"]')?.classList.toggle('dot--down', !online);
  setText('[data-network="type"]', type ? t('status.effective', { type: type.toUpperCase() }) : '');
}

function renderSite() {
  setText('[data-site="version"]', SITE_VERSION);
  setText('[data-site="locale"]', getLanguage() === 'zh' ? '中文' : 'English');
  setText('[data-site="theme"]', t('status.themeValue', { mode: t(`theme.${document.documentElement.dataset.theme || 'auto'}`) }));
}

export function init() {
  const panel = document.querySelector('[data-health-panel]');
  if (!panel) return;
  let checkedAt = null;

  const paint = () => {
    renderTiming();
    renderNetwork();
    renderSite();
    setText('[data-health-url]', panel.dataset.url ?? '/health');
    setText(
      '[data-health-last]',
      checkedAt ? t('status.lastCheck', { time: formatDateTime(checkedAt, getLanguage()) }) : t('status.never'),
    );
  };

  const health = mountHealth(panel, {
    onResult: () => {
      checkedAt = new Date();
      paint();
    },
  });

  panel.querySelector('[data-health-refresh]')?.addEventListener('click', () => health.refresh());
  window.addEventListener('load', paint, { once: true });
  window.addEventListener('online', renderNetwork);
  window.addEventListener('offline', renderNetwork);
  onLanguageChange(paint);
  paint();
}
