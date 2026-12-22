/**
 * 主题：自动（跟随系统）/ 浅色 / 深色。
 * 颜色全部由 tokens.css 中的 light-dark() 提供，这里只需要切换 <html> 上的 color-scheme。
 */
import { createStorage } from './lib/storage.js';
import { icon } from './icons.js';
import { onLanguageChange, t } from './i18n.js';

const MODES = ['auto', 'light', 'dark'];
const ICONS = { auto: 'device-desktop', light: 'sun', dark: 'moon' };
const STORAGE_KEY = 'ndtool.theme';

const storage = createStorage(globalThis.localStorage);

export const currentTheme = () => document.documentElement.dataset.theme || 'auto';

function apply(mode) {
  if (mode === 'auto') {
    delete document.documentElement.dataset.theme;
    storage.remove(STORAGE_KEY);
  } else {
    document.documentElement.dataset.theme = mode;
    storage.set(STORAGE_KEY, mode);
  }
}

function render(button) {
  const mode = currentTheme();
  button.innerHTML = icon(ICONS[mode]);
  const label = t('theme.label', { mode: t(`theme.${mode}`) });
  button.setAttribute('aria-label', label);
  button.title = label;
}

export function initTheme(button = document.querySelector('.theme-btn')) {
  if (!button) return;

  // <head> 内联脚本正常情况下已经应用了保存的主题；这里兜底
  const saved = storage.get(STORAGE_KEY);
  if (saved && saved !== currentTheme()) apply(saved);

  button.addEventListener('click', () => {
    const next = MODES[(MODES.indexOf(currentTheme()) + 1) % MODES.length];
    apply(next);
    render(button);
  });

  onLanguageChange(() => render(button));
  render(button);
}
