/**
 * i18n 核心逻辑。纯函数，不依赖 DOM，可在 Node 中直接测试。
 */

export const SUPPORTED_LANGUAGES = ['zh', 'en'];

/**
 * 解析消息文本。
 * - 字符串：支持 {name} 插值
 * - 复数对象：{ one: '...', other: '...' }，按 params.count 选择形式
 */
export function format(message, params = {}, selectPlural) {
  if (message != null && typeof message === 'object') {
    if (typeof selectPlural === 'function' && 'count' in params) {
      message = message[selectPlural(params.count)] ?? message.other;
    } else {
      message = message.other;
    }
  }
  if (typeof message !== 'string') return '';
  return message.replace(/\{(\w+)\}/g, (raw, name) => (name in params ? String(params[name]) : raw));
}

/** 按点分路径在目录树中取值，找不到返回 undefined */
export function lookup(catalog, key) {
  return String(key)
    .split('.')
    .reduce((node, part) => (node != null && typeof node === 'object' ? node[part] : undefined), catalog);
}

/** 把浏览器语言标签归一为基础语言：'zh-Hant-TW' -> 'zh'，'en-US' -> 'en' */
export function baseLanguage(tag) {
  return String(tag).toLowerCase().split('-')[0];
}

/**
 * 决定界面语言。
 * 优先级：已保存的偏好 > 浏览器语言列表（按用户偏好顺序取第一个受支持的语言）> 回退语言。
 * 浏览器语言列表为空时使用 defaultLanguage。
 */
export function detectLanguage({
  stored,
  browserLanguages = [],
  supported = SUPPORTED_LANGUAGES,
  fallback = 'en',
  defaultLanguage = 'zh',
} = {}) {
  if (stored && supported.includes(stored)) return stored;
  if (browserLanguages.length === 0) return defaultLanguage;
  for (const tag of browserLanguages) {
    const base = baseLanguage(tag);
    if (supported.includes(base)) return base;
  }
  return fallback;
}

/** 扁平化嵌套目录，返回 'a.b.c' -> 文本 的映射，用于比较两种语言的键是否对齐 */
export function flatten(catalog, prefix = '') {
  return Object.entries(catalog).reduce((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value != null && typeof value === 'object') Object.assign(acc, flatten(value, path));
    else acc[path] = value;
    return acc;
  }, {});
}
