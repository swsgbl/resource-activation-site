/**
 * 界面语言。
 * HTML 里的中文是中文文案的唯一来源；英文文案在 i18n/en.js；JS 动态生成的字符串两种语言都在 i18n/ 目录。
 * 无需任何后端或构建步骤。
 */
import { detectLanguage, lookup, format } from './lib/i18n-core.js';
import { createStorage } from './lib/storage.js';
import { zh } from './i18n/zh.js';
import { en } from './i18n/en.js';

const CATALOGS = { zh, en };
const STORAGE_KEY = 'ndtool.lang';
/** 需要翻译的属性：[属性名, 选择器] */
const ATTRIBUTES = [
  ['aria-label', '[data-i18n-aria-label]'],
  ['placeholder', '[data-i18n-placeholder]'],
  ['title', '[data-i18n-title]'],
  ['content', '[data-i18n-content]'],
];

const storage = createStorage(globalThis.localStorage);
/** 首次加载时记下每个可翻译节点的中文原文，切回中文时直接还原 */
const originals = new Map();
const listeners = new Set();
const pluralRules = new Map();

function readLanguage() {
  return detectLanguage({
    stored: storage.get(STORAGE_KEY),
    browserLanguages: navigator.languages ?? [navigator.language],
  });
}

let lang = readLanguage();

export const getLanguage = () => lang;

/** 取文案并插值。缺少文案时回退到中文，并在控制台提示 */
export function t(key, params = {}) {
  const message = lookup(CATALOGS[lang], key) ?? lookup(zh, key);
  if (message === undefined) {
    console.warn(`[i18n] 缺少文案: ${key}`);
    return key;
  }
  if (!pluralRules.has(lang)) pluralRules.set(lang, new Intl.PluralRules(lang));
  return format(message, params, (count) => pluralRules.get(lang).select(count));
}

function remember(el) {
  if (!originals.has(el)) {
    const attrs = {};
    for (const [attr] of ATTRIBUTES) {
      if (el.hasAttribute(`data-i18n-${attr}`)) attrs[attr] = el.getAttribute(attr);
    }
    originals.set(el, { text: el.textContent, attrs });
  }
}

/** 把当前语言应用到整个文档 */
function apply() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';

  for (const el of document.querySelectorAll('[data-i18n]')) {
    remember(el);
    const text = lang === 'zh' ? originals.get(el).text : lookup(en, el.dataset.i18n);
    if (typeof text === 'string') el.textContent = text;
    else console.warn(`[i18n] 缺少英文文案: ${el.dataset.i18n}`);
  }

  for (const [attr, selector] of ATTRIBUTES) {
    for (const el of document.querySelectorAll(selector)) {
      remember(el);
      const saved = originals.get(el).attrs[attr];
      const text = lang === 'zh' ? saved : lookup(en, el.getAttribute(`data-i18n-${attr}`));
      if (typeof text === 'string') el.setAttribute(attr, text);
      else console.warn(`[i18n] 缺少英文文案: ${el.getAttribute(`data-i18n-${attr}`)}`);
    }
  }

  for (const button of document.querySelectorAll('.lang-switch [data-lang]')) {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  }
}

/** 切换语言并记住选择。支持时用视图过渡做淡入淡出 */
export function setLanguage(next) {
  if (next === lang || !(next in CATALOGS)) return;
  storage.set(STORAGE_KEY, next);

  const commit = () => {
    lang = next;
    apply();
    listeners.forEach((listener) => listener(lang));
  };

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || typeof document.startViewTransition !== 'function') {
    commit();
    return;
  }
  document.startViewTransition(commit);
}

/** 页面模块注册语言变化回调，用于重新渲染动态文本 */
export function onLanguageChange(listener) {
  listeners.add(listener);
}

export function initI18n() {
  for (const button of document.querySelectorAll('.lang-switch [data-lang]')) {
    button.addEventListener('click', () => setLanguage(button.dataset.lang));
  }
  apply();
  // 解除首屏防闪状态（由 <head> 内联脚本设置）
  delete document.documentElement.dataset.i18nPending;
}
