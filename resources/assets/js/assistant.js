/**
 * AI 助手（渐进增强，在浏览器空闲时才加载）。
 *
 * 安全设计：站点代码里不包含任何 API 密钥。访客使用自己的 DeepSeek Key，
 * 默认只在内存中有效，勾选“记住”后才写入其浏览器的 localStorage；请求由浏览器直连 DeepSeek。
 * 面板使用 Popover API 显示在顶层；不支持时回退为普通切换显示。
 */
import { escapeHtml, renderReply } from './lib/markdown.js';
import { ApiError, DEFAULT_MODEL, streamChat } from './lib/deepseek.js';
import { createStorage } from './lib/storage.js';
import { icon } from './icons.js';
import { getLanguage, onLanguageChange, t } from './i18n.js';

const KEY_URL = 'https://platform.deepseek.com/api_keys';
const STORAGE = { key: 'ndtool.assistant.key', model: 'ndtool.assistant.model' };
/** 发送给模型的历史条数上限（不含系统提示） */
const HISTORY_LIMIT = 12;
const MAX_INPUT = 4000;

const SYSTEM_PROMPTS = {
  zh: '你是 ndtool 资源站的助手。用用户的语言简洁、准确地回答关于 Windows 工具、系统镜像和开发资源的问题。不确定时如实说明，不要编造。',
  en: 'You are the assistant of ndtool Resources. Answer questions about Windows tools, system images and developer resources concisely and accurately, in the user’s language. Say so when unsure; never invent facts.',
};

/** HTTP 状态码 -> 文案键 */
const ERROR_KEYS = { 401: 'key', 403: 'key', 402: 'balance', 429: 'rate' };

const TEMPLATE = `
<button class="assistant-fab" type="button" popovertarget="assistant" aria-label="" aria-expanded="false">${icon('sparkles')}</button>
<aside id="assistant" class="assistant" popover="manual" closedby="any" role="dialog" aria-label="">
  <header class="assistant__head">
    <span class="assistant__title"></span>
    <div class="assistant__tools">
      <button type="button" class="icon-btn" data-action="settings" title="">${icon('settings-2')}</button>
      <button type="button" class="icon-btn" data-action="clear" title="">${icon('trash')}</button>
      <button type="button" class="icon-btn" data-action="close" title="" popovertarget="assistant" popovertargetaction="hide">${icon('x')}</button>
    </div>
  </header>
  <div class="assistant__body" role="log"></div>
  <form class="assistant__composer">
    <textarea class="assistant__input" rows="1" maxlength="${MAX_INPUT}"></textarea>
    <button type="submit" class="assistant__send" aria-label=""></button>
  </form>
  <p class="assistant__foot"></p>
</aside>
`;

const storage = createStorage(globalThis.localStorage);

export function initAssistant() {
  if (document.getElementById('assistant')) return;

  // 模板是本文件内的静态字符串，不含任何用户数据
  const host = document.createElement('div');
  host.innerHTML = TEMPLATE.trim();
  const fab = host.querySelector('.assistant-fab');
  const panel = host.querySelector('.assistant');
  const body = panel.querySelector('.assistant__body');
  const composer = panel.querySelector('.assistant__composer');
  const input = panel.querySelector('.assistant__input');
  const sendButton = panel.querySelector('.assistant__send');
  const foot = panel.querySelector('.assistant__foot');
  host.remove();

  const state = {
    apiKey: storage.get(STORAGE.key) ?? '',
    model: storage.get(STORAGE.model) || DEFAULT_MODEL,
    history: [],
    controller: null,
    streaming: false,
  };

  const supportsPopover = 'popover' in HTMLElement.prototype;
  const isOpen = () => (supportsPopover ? panel.matches(':popover-open') : panel.classList.contains('is-open'));

  function open() {
    if (supportsPopover) panel.showPopover();
    else panel.classList.add('is-open');
    fab.setAttribute('aria-expanded', 'true');
    render();
  }

  function close() {
    if (supportsPopover) panel.hidePopover();
    else panel.classList.remove('is-open');
    fab.setAttribute('aria-expanded', 'false');
  }

  // ---- 消息 ----
  function scrollToEnd(force = false) {
    const nearEnd = body.scrollHeight - body.scrollTop - body.clientHeight < 80;
    if (force || nearEnd) body.scrollTop = body.scrollHeight;
  }

  function addMessage(role, content) {
    const el = document.createElement('div');
    el.className = `msg msg--${role}`;
    // 用户消息只用 textContent；助手消息先转义再做有限的 Markdown 渲染
    if (role === 'assistant') el.innerHTML = renderReply(content);
    else el.textContent = content;
    body.appendChild(el);
    scrollToEnd();
    return el;
  }

  function notice(text) {
    const el = document.createElement('div');
    el.className = 'msg msg--assistant msg--error';
    el.textContent = text;
    body.appendChild(el);
    scrollToEnd(true);
  }

  const addError = (code, params) => notice(t(`assistant.error.${code}`, params));

  // ---- 视图 ----
  function renderSetup() {
    composer.hidden = true;
    body.innerHTML = `
      <div class="assistant__setup">
        <p class="assistant__title">${escapeHtml(t('assistant.setupTitle'))}</p>
        <p>${escapeHtml(t('assistant.setupHint'))}</p>
        <div class="field">
          <label for="assistant-key">${escapeHtml(t('assistant.keyLabel'))}</label>
          <input id="assistant-key" type="password" autocomplete="off" spellcheck="false" placeholder="${escapeHtml(t('assistant.keyPlaceholder'))}">
          <a href="${KEY_URL}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('assistant.getKey'))}</a>
        </div>
        <div class="field">
          <label for="assistant-model">${escapeHtml(t('assistant.model'))}</label>
          <input id="assistant-model" type="text" spellcheck="false" value="${escapeHtml(state.model)}">
        </div>
        <label class="check"><input type="checkbox" data-remember>${escapeHtml(t('assistant.remember'))}</label>
        <button type="button" class="btn btn--primary" data-action="start">${escapeHtml(t('assistant.start'))}</button>
      </div>
    `;
    const keyInput = body.querySelector('#assistant-key');
    keyInput.value = state.apiKey;
    body.querySelector('[data-remember]').checked = Boolean(storage.get(STORAGE.key));

    body.querySelector('[data-action="start"]').addEventListener('click', () => {
      const key = keyInput.value.trim();
      if (!key) {
        keyInput.focus();
        notice(t('assistant.keyRequired'));
        return;
      }
      state.apiKey = key;
      state.model = body.querySelector('#assistant-model').value.trim() || DEFAULT_MODEL;
      storage.set(STORAGE.model, state.model);
      if (body.querySelector('[data-remember]').checked) storage.set(STORAGE.key, key);
      else storage.remove(STORAGE.key);
      startChat();
    });
    requestAnimationFrame(() => keyInput.focus());
  }

  function startChat() {
    body.replaceChildren();
    state.history = [];
    composer.hidden = false;
    addMessage('assistant', t('assistant.welcome'));
    input.focus();
  }

  function render() {
    if (!state.apiKey) renderSetup();
    else if (body.querySelector('.assistant__setup') || !body.querySelector('.msg')) startChat();
    else input.focus();
  }

  function syncControls() {
    sendButton.innerHTML = icon(state.streaming ? 'circle-x' : 'send');
    sendButton.setAttribute('aria-label', t(state.streaming ? 'assistant.stop' : 'assistant.send'));
    sendButton.type = state.streaming ? 'button' : 'submit';
  }

  function trimHistory() {
    const messages = state.history;
    while (messages.length > HISTORY_LIMIT || (messages.length > 0 && messages[0].role !== 'user')) {
      messages.shift();
    }
  }

  async function submit(text) {
    if (state.streaming) return;
    const content = text.trim();
    if (!content) {
      notice(t('assistant.empty'));
      return;
    }

    input.value = '';
    addMessage('user', content);
    state.history.push({ role: 'user', content });
    trimHistory();

    const bubble = addMessage('assistant', '');
    bubble.classList.add('streaming');
    state.streaming = true;
    state.controller = new AbortController();
    syncControls();

    let latest = '';
    const onDelta = (_, full) => {
      latest = full;
      bubble.innerHTML = renderReply(full);
      scrollToEnd();
    };

    try {
      const full = await streamChat({
        apiKey: state.apiKey,
        model: state.model,
        signal: state.controller.signal,
        messages: [{ role: 'system', content: SYSTEM_PROMPTS[getLanguage()] ?? SYSTEM_PROMPTS.zh }, ...state.history],
        onDelta,
      });
      if (full) state.history.push({ role: 'assistant', content: full });
    } catch (error) {
      if (error.name === 'AbortError') {
        if (latest) state.history.push({ role: 'assistant', content: latest });
        else bubble.remove();
        addError('aborted');
      } else {
        bubble.remove();
        if (error instanceof ApiError) addError(ERROR_KEYS[error.status] ?? 'server', { status: error.status });
        else addError('network');
      }
      console.error('[assistant]', error);
    } finally {
      bubble.classList.remove('streaming');
      state.streaming = false;
      state.controller = null;
      syncControls();
      input.focus();
    }
  }

  // ---- 事件 ----
  composer.addEventListener('submit', (event) => {
    event.preventDefault();
    submit(input.value);
  });

  sendButton.addEventListener('click', () => {
    if (state.streaming) state.controller?.abort();
  });

  input.addEventListener('keydown', (event) => {
    // 中文输入法选词时的回车不应发送
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      composer.requestSubmit();
    }
  });

  panel.querySelector('[data-action="settings"]').addEventListener('click', renderSetup);
  panel.querySelector('[data-action="clear"]').addEventListener('click', startChat);
  panel.querySelector('[data-action="close"]').addEventListener('click', close);
  panel.addEventListener('toggle', () => {
    const openNow = isOpen();
    fab.setAttribute('aria-expanded', String(openNow));
    if (openNow) render();
  });
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close();
  });

  if (!supportsPopover) {
    fab.removeAttribute('popovertarget');
    panel.removeAttribute('popover');
    fab.addEventListener('click', () => (isOpen() ? close() : open()));
  }

  function applyLabels() {
    fab.setAttribute('aria-label', t('assistant.open'));
    panel.setAttribute('aria-label', t('assistant.title'));
    panel.querySelector('.assistant__title').textContent = t('assistant.title');
    panel.querySelector('[data-action="settings"]').title = t('assistant.settings');
    panel.querySelector('[data-action="clear"]').title = t('assistant.clear');
    panel.querySelector('[data-action="close"]').title = t('assistant.close');
    input.placeholder = t('assistant.inputPlaceholder');
    foot.textContent = `${t('assistant.privacy')} ${t('assistant.disclaimer')}`;
    syncControls();
  }

  onLanguageChange(applyLabels);
  applyLabels();
  document.body.append(fab, panel);
}
