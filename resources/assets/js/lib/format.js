/**
 * 数值与时间格式化。纯函数，通过参数注入单位文案，不依赖 DOM。
 */

const cache = new Map();

function unitFormatter(locale, unit, digits) {
  const key = `${locale}|${unit}|${digits}`;
  if (!cache.has(key)) {
    cache.set(
      key,
      new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'short', maximumFractionDigits: digits }),
    );
  }
  return cache.get(key);
}

/** 时长：按量级自动选择毫秒 / 秒 / 分钟。非法输入返回空字符串 */
export function formatDuration(ms, locale = 'zh') {
  if (!Number.isFinite(ms) || ms < 0) return '';
  if (ms < 1000) return unitFormatter(locale, 'millisecond', 0).format(Math.round(ms));
  if (ms < 60_000) return unitFormatter(locale, 'second', 2).format(ms / 1000);
  return unitFormatter(locale, 'minute', 1).format(ms / 60_000);
}

/** 日期时间：2026年12月22日 14:05:09 */
export function formatDateTime(date, locale = 'zh') {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'medium' }).format(d);
}

/** 百分比：保留一位小数 */
export function formatPercent(ratio, locale = 'zh') {
  if (!Number.isFinite(ratio)) return '';
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(ratio);
}
