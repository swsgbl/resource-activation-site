/**
 * 问题反馈：校验与邮件拼装。纯函数，不依赖 DOM。
 * 反馈通过访客自己的邮件客户端发送，站点不需要任何后端。
 */

export const LIMITS = Object.freeze({ name: 40, contact: 60, question: 2000 });

/** 按码点统计长度（ emoji 等不会被拆成两半） */
function length(text) {
  return Array.from(String(text ?? '').trim()).length;
}

/** 返回错误码映射；空对象表示校验通过 */
export function validateFeedback({ name, contact, question }) {
  const errors = {};
  if (!name?.trim()) errors.name = 'required';
  else if (length(name) > LIMITS.name) errors.name = 'tooLong';
  if (length(contact) > LIMITS.contact) errors.contact = 'tooLong';
  if (!question?.trim()) errors.question = 'required';
  else if (length(question) > LIMITS.question) errors.question = 'tooLong';
  return errors;
}

/** 拼装邮件主题与正文。收件人是站长，正文固定使用中文 */
export function composeFeedback({ name, contact, question }, { page, time }) {
  const who = name.trim();
  const subject = `[ndtool 反馈] ${who}`;
  const body = [
    `称呼：${who}`,
    `联系方式：${contact.trim() || '（未填写）'}`,
    '',
    '问题描述：',
    question.trim(),
    '',
    '---',
    `页面：${page}`,
    `时间：${time}`,
  ].join('\n');
  return { subject, body };
}

export function buildMailto(to, { subject, body }) {
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
