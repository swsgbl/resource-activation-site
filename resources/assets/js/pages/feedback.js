/**
 * 问题反馈页。无 JS 时表单以原生 mailto 方式提交；有 JS 时先校验，再拼好主题与正文。
 * 站点不需要任何后端。
 */
import { LIMITS, buildMailto, composeFeedback, validateFeedback } from '../lib/feedback.js';
import { t } from '../i18n.js';

export function init() {
  const form = document.querySelector('#feedback-form');
  if (!form) return;

  const to = form.dataset.email;
  const fields = { name: form.elements.name, contact: form.elements.contact, question: form.elements.question };
  const notice = document.querySelector('[data-notice]');
  const read = () => ({ name: fields.name.value, contact: fields.contact.value, question: fields.question.value });
  const payload = () => composeFeedback(read(), { page: location.href, time: new Date().toLocaleString('zh-CN') });

  function showNotice(message, isError = false) {
    if (!notice) return;
    notice.textContent = message;
    notice.classList.toggle('notice--error', isError);
    notice.hidden = false;
  }

  function clearErrors() {
    for (const el of form.querySelectorAll('[data-error-for]')) el.hidden = true;
    for (const input of Object.values(fields)) input.removeAttribute('aria-invalid');
  }

  function showErrors(errors) {
    const names = Object.keys(errors);
    for (const name of names) {
      const el = form.querySelector(`[data-error-for="${name}"]`);
      const code = errors[name];
      if (el) {
        el.textContent = code === 'tooLong' ? t('feedback.error.tooLong', { max: LIMITS[name] }) : t('feedback.error.required');
        el.hidden = false;
      }
      fields[name].setAttribute('aria-invalid', 'true');
    }
    fields[names[0]].focus();
  }

  form.addEventListener('submit', (event) => {
    clearErrors();
    const errors = validateFeedback(read());
    if (Object.keys(errors).length > 0) {
      event.preventDefault();
      showErrors(errors);
      return;
    }
    // 拦截原生提交，改用拼好的邮件
    event.preventDefault();
    location.href = buildMailto(to, payload());
    showNotice(t('feedback.sent'));
  });

  form.querySelector('[data-copy]')?.addEventListener('click', async () => {
    const { subject, body } = payload();
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body}`);
      showNotice(t('feedback.copied'));
    } catch {
      showNotice(t('feedback.copyFail'), true);
    }
  });
}
