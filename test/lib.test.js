/**
 * 纯逻辑模块的单元测试。运行：node --test
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { detectLanguage, flatten, format, lookup } from '../resources/assets/js/lib/i18n-core.js';
import { matches, normalize } from '../resources/assets/js/lib/search.js';
import { formatDateTime, formatDuration } from '../resources/assets/js/lib/format.js';
import { createStorage } from '../resources/assets/js/lib/storage.js';
import { escapeHtml, renderReply } from '../resources/assets/js/lib/markdown.js';
import { createLineSplitter, parseSseLine } from '../resources/assets/js/lib/sse.js';
import { LIMITS, buildMailto, composeFeedback, validateFeedback } from '../resources/assets/js/lib/feedback.js';
import { probe } from '../resources/assets/js/lib/health.js';
import { ApiError, streamChat } from '../resources/assets/js/lib/deepseek.js';

describe('i18n-core', () => {
  test('插值并保留未知占位符', () => {
    assert.equal(format('欢迎 {name}', { name: '小明' }), '欢迎 小明');
    assert.equal(format('你好 {name}', {}), '你好 {name}');
  });

  test('复数按 count 选择形式', () => {
    const message = { one: '{count} tool', other: '{count} tools' };
    assert.equal(format(message, { count: 1 }, () => 'one'), '1 tool');
    assert.equal(format(message, { count: 3 }, () => 'other'), '3 tools');
    // 没有 count 参数时退回 other 形式，占位符原样保留
    assert.equal(format(message, {}), '{count} tools');
  });

  test('lookup 支持嵌套路径，缺失返回 undefined', () => {
    assert.equal(lookup({ a: { b: { c: 1 } } }, 'a.b.c'), 1);
    assert.equal(lookup({ a: 1 }, 'a.b'), undefined);
    assert.deepEqual(flatten({ a: { b: 1, c: 2 }, d: 3 }), { 'a.b': 1, 'a.c': 2, d: 3 });
  });

  test('语言判定：已保存偏好优先，其次浏览器语言顺序，再回退', () => {
    assert.equal(detectLanguage({ stored: 'en', browserLanguages: ['zh-CN'] }), 'en');
    assert.equal(detectLanguage({ stored: 'xx', browserLanguages: ['zh-CN'] }), 'zh');
    assert.equal(detectLanguage({ browserLanguages: ['ja-JP', 'en-US', 'zh-CN'] }), 'en');
    assert.equal(detectLanguage({ browserLanguages: ['zh-Hant-TW'] }), 'zh');
    assert.equal(detectLanguage({ browserLanguages: ['fr-FR', 'de-DE'] }), 'en');
    assert.equal(detectLanguage({ browserLanguages: [] }), 'zh');
  });
});

describe('search', () => {
  test('规范化：NFKC、小写、合并空白', () => {
    assert.equal(normalize('  ＡＢＣ　Def  '), 'abc def');
  });

  test('多词需全部命中，空查询恒命中，中文按子串匹配', () => {
    assert.equal(matches('7-Zip 压缩 zip', 'zip 7'), true);
    assert.equal(matches('7-Zip 压缩', 'zip rar'), false);
    assert.equal(matches('anything', ''), true);
    assert.equal(matches('极客卸载', '卸载'), true);
    assert.equal(matches('PowerToys', 'powertoys'), true);
  });
});

describe('format', () => {
  test('时长自动选择单位', () => {
    assert.match(formatDuration(412, 'zh'), /^412/);
    assert.match(formatDuration(1234, 'en'), /1\.23/);
    assert.match(formatDuration(90_000, 'en'), /1\.5/);
    assert.equal(formatDuration(-1), '');
    assert.equal(formatDuration(NaN), '');
  });

  test('无效日期返回空串', () => {
    assert.equal(formatDateTime('not a date'), '');
    assert.match(formatDateTime('2026-12-22T00:00:00Z', 'zh'), /2026/);
  });
});

describe('storage', () => {
  test('存储不可用或抛错时返回安全默认值', () => {
    const broken = createStorage({ getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } });
    assert.equal(broken.get('k'), null);
    assert.equal(broken.set('k', 'v'), false);
    assert.equal(createStorage(null).get('k'), null);
  });

  test('正常读写', () => {
    const map = new Map();
    const area = { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: (k) => map.delete(k) };
    const storage = createStorage(area);
    assert.equal(storage.set('k', 42), true);
    assert.equal(storage.get('k'), '42');
    storage.remove('k');
    assert.equal(storage.get('k'), null);
  });
});

describe('markdown（安全渲染）', () => {
  test('HTML 一律转义', () => {
    assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    assert.equal(renderReply('<img src=x onerror=alert(1)>'), '<p>&lt;img src=x onerror=alert(1)&gt;</p>');
  });

  test('只允许 http(s) 链接，并带 noopener', () => {
    const html = renderReply('[点我](javascript:alert(1)) [官网](https://example.com)');
    assert.equal((html.match(/<a /g) ?? []).length, 1);
    assert.match(html, /href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer nofollow"/);
    assert.match(html, /点我\]\(javascript:alert\(1\)\)/);
  });

  test('标题、列表、代码块与行内格式', () => {
    assert.match(renderReply('## 标题'), /<p><strong>标题<\/strong><\/p>/);
    assert.match(renderReply('- 一\n- 二'), /<ul><li>一<\/li><li>二<\/li><\/ul>/);
    assert.equal(renderReply('```\n<b>raw</b>\n```'), '<pre><code>&lt;b&gt;raw&lt;/b&gt;</code></pre>');
    assert.match(renderReply('用 `code` 和 **粗体**'), /<p>用 <code>code<\/code> 和 <strong>粗体<\/strong><\/p>/);
    assert.match(renderReply('第一行\n第二行'), /第一行<br>第二行/);
  });
});

describe('sse', () => {
  test('解析数据行', () => {
    assert.equal(parseSseLine('data: {"choices":[{"delta":{"content":"你"}}]}'), '你');
    assert.equal(parseSseLine('data: [DONE]'), null);
    assert.equal(parseSseLine('data: not json'), null);
    assert.equal(parseSseLine('event: ping'), null);
    assert.equal(parseSseLine('data: {"choices":[]}'), '');
  });

  test('跨分片保留未完成的行', () => {
    const split = createLineSplitter();
    assert.deepEqual(split('data: a\nda'), ['data: a']);
    assert.deepEqual(split('ta: b\n'), ['data: b']);
    assert.deepEqual(split('data: c'), []);
    assert.deepEqual(split('', true), ['data: c']);
  });
});

describe('feedback', () => {
  const valid = { name: '小明', contact: '', question: '工具箱里的链接打不开' };

  test('必填与长度校验', () => {
    assert.deepEqual(validateFeedback(valid), {});
    assert.deepEqual(validateFeedback({ ...valid, name: '  ' }), { name: 'required' });
    assert.deepEqual(validateFeedback({ ...valid, question: '' }), { question: 'required' });
    assert.deepEqual(validateFeedback({ ...valid, contact: 'x'.repeat(LIMITS.contact + 1) }), { contact: 'tooLong' });
    assert.deepEqual(validateFeedback({ ...valid, name: '😀'.repeat(LIMITS.name + 1) }), { name: 'tooLong' });
  });

  test('拼装邮件并正确编码', () => {
    const mail = composeFeedback(valid, { page: 'https://ndtool.cn/resources/feedback.html', time: '2026/12/22' });
    assert.match(mail.subject, /^\[ndtool 反馈\] 小明$/);
    assert.match(mail.body, /联系方式：（未填写）/);
    const url = buildMailto('a@b.c', mail);
    assert.match(url, /^mailto:a@b\.c\?subject=/);
    assert.equal(decodeURIComponent(url.split('&body=')[1]), mail.body);
  });
});

describe('health', () => {
  test('探测成功、失败与异常', async () => {
    const ok = await probe('/health', { fetchImpl: async () => new Response('healthy') });
    assert.equal(ok.ok, true);
    assert.equal(ok.status, 200);
    assert.ok(ok.latencyMs >= 0);

    const down = await probe('/health', { fetchImpl: async () => new Response('', { status: 503 }) });
    assert.equal(down.ok, false);
    assert.equal(down.status, 503);

    const error = await probe('/health', { fetchImpl: async () => { throw new DOMException('aborted', 'AbortError'); } });
    assert.equal(error.ok, false);
    assert.equal(error.error, 'AbortError');
  });
});

describe('deepseek', () => {
  const stream = (text) => new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  }));

  test('流式拼接回复', async () => {
    const deltas = [];
    const reply = await streamChat({
      apiKey: 'k',
      model: 'm',
      messages: [{ role: 'user', content: 'hi' }],
      onDelta: (delta) => deltas.push(delta),
      fetchImpl: async (_url, init) => {
        assert.equal(init.headers.Authorization, 'Bearer k');
        assert.equal(JSON.parse(init.body).stream, true);
        return stream('data: {"choices":[{"delta":{"content":"你"}}]}\n\ndata: {"choices":[{"delta":{"con');
      },
    });
    // 故意测试半行：上面的流在最后一个 JSON 中间结束，未完成的行应被 flush 后忽略
    assert.equal(reply, '你');
    assert.deepEqual(deltas, ['你']);
  });

  test('完整流与结束标记', async () => {
    const reply = await streamChat({
      apiKey: 'k',
      messages: [],
      fetchImpl: async () => stream('data: {"choices":[{"delta":{"content":"a"}}]}\ndata: {"choices":[{"delta":{"content":"b"}}]}\ndata: [DONE]\n'),
    });
    assert.equal(reply, 'ab');
  });

  test('非 2xx 抛出带状态码的错误；缺少密钥视为未授权', async () => {
    await assert.rejects(
      streamChat({ apiKey: 'k', messages: [], fetchImpl: async () => new Response('', { status: 402 }) }),
      (error) => error instanceof ApiError && error.status === 402,
    );
    await assert.rejects(streamChat({ apiKey: '', messages: [], fetchImpl: async () => stream('') }), ApiError);
  });
});
