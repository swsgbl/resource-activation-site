/**
 * 目录检索（工具箱）。内容全部在静态 HTML 里，利于 SEO 与无 JS 场景；
 * 这里只做渐进增强：即时搜索、分类筛选、结果计数，并把状态同步到地址栏。
 */
import { matches } from '../lib/search.js';
import { getLanguage, onLanguageChange, t } from '../i18n.js';

const DEBOUNCE_MS = 120;

export function init() {
  const cards = [...document.querySelectorAll('.catalog .tool')];
  const input = document.querySelector('[data-catalog-search]');
  const chips = [...document.querySelectorAll('[data-filter]')];
  const count = document.querySelector('[data-result-count]');
  const reset = document.querySelector('[data-catalog-reset]');
  if (cards.length === 0) return;

  const params = new URLSearchParams(location.search);
  const state = {
    q: params.get('q') ?? '',
    cat: params.get('cat') ?? 'all',
  };
  let timer = null;

  function render() {
    let visible = 0;
    for (const card of cards) {
      const inCategory = state.cat === 'all' || card.dataset.cat === state.cat;
      const hit = inCategory && matches(card.dataset.search, state.q);
      card.hidden = !hit;
      if (hit) visible += 1;
    }
    for (const chip of chips) chip.setAttribute('aria-pressed', String(chip.dataset.filter === state.cat));
    if (input && input.value !== state.q) input.value = state.q;

    count.textContent = t('catalog.count', { count: visible });

    const next = new URLSearchParams();
    if (state.q) next.set('q', state.q);
    if (state.cat !== 'all') next.set('cat', state.cat);
    const query = next.size ? `?${next}` : '';
    history.replaceState(state, '', `${location.pathname}${query}${location.hash}`);
  }

  if (input) {
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        state.q = input.value;
        render();
      }, DEBOUNCE_MS);
    });
  }

  for (const chip of chips) {
    chip.addEventListener('click', () => {
      state.cat = chip.dataset.filter;
      render();
    });
  }

  reset?.addEventListener('click', () => {
    state.q = '';
    state.cat = 'all';
    render();
    input?.focus();
  });

  onLanguageChange(render);
  render();
}
