/**
 * 把大模型的文本回复渲染成安全的 HTML。
 *
 * 安全模型：先对整段文本做 HTML 转义，再在“已转义”的文本上识别少量 Markdown 语法。
 * 因此任何标签、事件属性、javascript: 链接都不可能生效；链接只允许 http(s)。
 */

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

const INLINE = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

/** 行内格式。输入必须是已转义的文本 */
function inline(text) {
  return text.replace(INLINE, (raw, code, bold, label, url) => {
    if (code != null) return `<code>${code}</code>`;
    if (bold != null) return `<strong>${bold}</strong>`;
    if (url) return `<a href="${url}" target="_blank" rel="noopener noreferrer nofollow">${label}</a>`;
    return raw;
  });
}

const FENCE = /^\s*(`{3,}|~{3,})/;
const LIST_ITEM = /^\s*(?:[-*+]|\d+[.)])\s+/;
const HEADING = /^\s{0,3}#{1,6}\s+/;
const RULE = /^\s*(?:-{3,}|\*{3,})\s*$/;
const BLANK = /^\s*$/;

/** 支持的块级语法：围栏代码、列表、标题、分隔线、段落（单换行转 <br>） */
export function renderReply(text) {
  const lines = escapeHtml(text).replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const fence = FENCE.exec(line);

    if (fence) {
      const body = [];
      i += 1;
      while (i < lines.length && !lines[i].includes(fence[1])) body.push(lines[i++]);
      i += 1; // 结束围栏
      html.push(`<pre><code>${body.join('\n')}</code></pre>`);
    } else if (BLANK.test(line) || RULE.test(line)) {
      i += 1;
    } else if (HEADING.test(line)) {
      html.push(`<p><strong>${inline(line.replace(HEADING, ''))}</strong></p>`);
      i += 1;
    } else if (LIST_ITEM.test(line)) {
      const items = [];
      while (i < lines.length && LIST_ITEM.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(LIST_ITEM, ''))}</li>`);
        i += 1;
      }
      html.push(`<ul>${items.join('')}</ul>`);
    } else {
      const paragraph = [line];
      i += 1;
      while (
        i < lines.length &&
        !BLANK.test(lines[i]) &&
        !FENCE.test(lines[i]) &&
        !HEADING.test(lines[i]) &&
        !LIST_ITEM.test(lines[i])
      ) {
        paragraph.push(lines[i++]);
      }
      html.push(`<p>${inline(paragraph.join('\n')).replace(/\n/g, '<br>')}</p>`);
    }
  }

  return html.join('');
}
