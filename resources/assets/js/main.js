/**
 * 站点入口：先完成与页面无关的初始化，再加载当前页面的模块。
 * 任何一步失败都只记录错误，不影响其余功能。
 */
import { hydrateIcons } from './icons.js';
import { initI18n } from './i18n.js';
import { initTheme } from './theme.js';
import { initAds } from './ads.js';

/** 页面模块按 <body data-page> 惰性加载；每个模块导出 init() */
const PAGES = {
  home: () => import('./pages/home.js'),
  catalog: () => import('./pages/catalog.js'),
  status: () => import('./pages/status.js'),
  feedback: () => import('./pages/feedback.js'),
};

function safely(name, task) {
  try {
    return task();
  } catch (error) {
    console.error(`[boot] ${name}初始化失败`, error);
    return undefined;
  }
}

safely('图标', () => hydrateIcons(document));
safely('语言', () => initI18n());
safely('主题', () => initTheme());
safely('页脚年份', () => {
  const year = String(new Date().getFullYear());
  for (const el of document.querySelectorAll('[data-year]')) el.textContent = year;
});
safely('广告位', initAds);

const page = document.body.dataset.page;
if (PAGES[page]) {
  PAGES[page]()
    .then((module) => safely(`页面 ${page}`, module.init))
    .catch((error) => console.error(`[boot] 页面模块加载失败: ${page}`, error));
}

// AI 助手不参与首屏，等浏览器空闲时再加载
const whenIdle = globalThis.requestIdleCallback ?? ((fn) => setTimeout(() => fn(), 1200));
whenIdle(
  () =>
    import('./assistant.js')
      .then((module) => safely('AI 助手', module.initAssistant))
      .catch((error) => console.error('[boot] AI 助手加载失败', error)),
  { timeout: 4000 },
);
