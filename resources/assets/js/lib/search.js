/**
 * 检索逻辑。纯函数，不依赖 DOM。
 * 中文按子串匹配即可，不需要分词；英文不区分大小写。
 */

/** NFKC 规范化（统一全角/半角）+ 小写 + 合并空白 */
export function normalize(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u3000]+/g, ' ')
    .trim();
}

/** 把查询拆成词元：按空白切分 */
export function tokenize(query) {
  return normalize(query).split(' ').filter(Boolean);
}

/** 所有词元都出现在待检索文本中才算命中；空查询恒命中 */
export function matches(haystack, query) {
  const terms = tokenize(query);
  if (terms.length === 0) return true;
  const text = normalize(haystack);
  return terms.every((term) => text.includes(term));
}
