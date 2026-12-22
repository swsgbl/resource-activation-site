/**
 * 站点完整性检查：引用可解析、文案键对齐、图标存在、没有密钥、零依赖、没有死文件。
 * 这些检查替代了原来由 ESLint / tsc / Vite 构建承担的“能不能跑”的验证，而且不需要安装任何东西。
 * 运行：node --test test/site.test.js
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICONS } from '../resources/assets/js/icons.js';
import { zh } from '../resources/assets/js/i18n/zh.js';
import { en } from '../resources/assets/js/i18n/en.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = join(ROOT, 'resources');
const PAGES = ['index.html', 'toolbox.html', 'resources.html', 'security.html', 'status.html', 'feedback.html'];
/** 不被任何页面引用、但必须存在的文件 */
const STATIC_FILES = new Set([...PAGES, 'favicon.svg', 'robots.txt', 'sitemap.xml']);

const posix = (p) => p.split(sep).join('/');
const read = (file) => readFileSync(join(SITE, file), 'utf8');

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}
const ALL_FILES = walk(SITE).map((file) => posix(relative(SITE, file)));
const TEXT_FILES = ALL_FILES.filter((f) => /\.(html|css|js|json|xml|txt|svg)$/.test(f));

/** 把目录树压成叶子键；复数对象（含 other）视为一个叶子 */
function leaves(catalog, prefix = '') {
  return Object.entries(catalog).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value != null && typeof value === 'object' && !('other' in value)) return leaves(value, path);
    return [path];
  });
}
const ZH = new Set(leaves(zh));
const EN = new Set(leaves(en));

/** 从一组入口出发，沿 HTML/JS/CSS 的本地引用计算可达文件 */
function reachableFrom(entries) {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file) || !existsSync(join(SITE, file))) return;
    seen.add(file);
    const text = read(file);
    const refs = [];
    if (file.endsWith('.html')) for (const m of text.matchAll(/\b(?:href|src)="([^"]+)"/g)) refs.push(m[1]);
    if (/\.(js|css)$/.test(file) && !file.endsWith('icons.js')) {
      for (const m of text.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) refs.push(m[1]);
      for (const m of text.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) refs.push(m[1]);
      for (const m of text.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)) refs.push(m[1]);
      for (const m of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) refs.push(m[1]);
    }
    for (const ref of refs) {
      if (/^(https?:)?\/\//.test(ref) || ref.startsWith('data:') || ref.startsWith('mailto:')) continue;
      if (ref.startsWith('/')) continue; // 站点根路径（如 /health）不属于本目录
      const target = posix(normalizeJoin(dirname(file), ref.split(/[?#]/)[0]));
      if (ref.startsWith('.')) visit(target);
    }
  };
  entries.forEach(visit);
  return seen;
}
const normalizeJoin = (...parts) => posix(join(...parts));

describe('引用完整性', () => {
  test('页面里每个本地 href/src 都指向存在的文件', () => {
    const missing = [];
    for (const page of PAGES) {
      for (const m of read(page).matchAll(/\b(?:href|src)="([^"]+)"/g)) {
        const ref = m[1];
        if (/^(https?:|mailto:|#|\/)/.test(ref)) continue;
        if (!existsSync(join(SITE, normalizeJoin(dirname(page), ref.split(/[?#]/)[0])))) missing.push(`${page} -> ${ref}`);
      }
    }
    assert.deepEqual(missing, []);
  });

  test('JS 模块只用相对路径导入，且目标存在', () => {
    const problems = [];
    for (const file of ALL_FILES.filter((f) => f.endsWith('.js'))) {
      const text = read(file);
      for (const m of text.matchAll(/\bfrom\s+['"]([^'"]+)['"]/g)) {
        if (!m[1].startsWith('.')) problems.push(`${file}: 裸模块名 ${m[1]}`);
        else if (!existsSync(join(SITE, normalizeJoin(dirname(file), m[1])))) problems.push(`${file}: 找不到 ${m[1]}`);
      }
      if (/\brequire\(/.test(text)) problems.push(`${file}: 使用了 CommonJS require`);
    }
    assert.deepEqual(problems, []);
  });

  test('data-icon 用到的图标都在 icons.js 里', () => {
    const unknown = new Set();
    for (const page of PAGES) for (const m of read(page).matchAll(/data-icon="([a-z0-9-]+)"/g)) if (!ICONS[m[1]]) unknown.add(m[1]);
    assert.deepEqual([...unknown], []);
  });
});

describe('文案对齐', () => {
  test('页面里的每个 data-i18n 键都有英文文案', () => {
    const missing = new Set();
    for (const page of PAGES) {
      for (const m of read(page).matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g)) if (!EN.has(m[1])) missing.add(m[1]);
    }
    assert.deepEqual([...missing], []);
  });

  test('JS 里 t() 用到的键在中英文目录里都存在', () => {
    const missing = new Set();
    for (const file of ALL_FILES.filter((f) => f.endsWith('.js') && !f.includes('/i18n/'))) {
      for (const m of read(file).matchAll(/\bt\(\s*'([a-z][\w.]*)'/g)) {
        if (!ZH.has(m[1]) || !EN.has(m[1])) missing.add(m[1]);
      }
    }
    assert.deepEqual([...missing], []);
  });

  test('中英文目录对齐，英文里没有孤立的页面文案', () => {
    assert.deepEqual([...ZH].filter((k) => !EN.has(k)), []);
    const used = new Set();
    for (const page of PAGES) for (const m of read(page).matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g)) used.add(m[1]);
    const orphans = [...EN].filter((k) => !ZH.has(k) && !used.has(k));
    assert.deepEqual(orphans, []);
  });
});

describe('内容与安全', () => {
  test('工具卡片字段完整，链接全部是 https 官方地址', () => {
    const html = read('toolbox.html');
    const cards = [...html.matchAll(/<article class="card tool[^"]*" data-cat="([a-z]+)" data-search="([^"]+)">([\s\S]*?)<\/article>/g)];
    assert.equal(cards.length, 12);
    for (const [, cat, search, body] of cards) {
      assert.ok(['optimize', 'clean', 'disk', 'install', 'inspect'].includes(cat), `未知分类 ${cat}`);
      assert.ok(search.trim().length > 5, '缺少检索关键词');
      assert.match(body, /href="https:\/\/[^"]+" target="_blank" rel="noopener noreferrer"/, '外链缺少 noopener');
    }
  });

  test('仓库里没有任何密钥', () => {
    const hits = [];
    for (const file of TEXT_FILES) {
      const text = read(file);
      if (/sk-[a-z0-9]{20,}/i.test(text) || /(api|secret|token|passw(or)?d)\s*[:=]\s*['"][A-Za-z0-9_-]{16,}['"]/i.test(text)) hits.push(file);
    }
    assert.deepEqual(hits, []);
  });

  test('外链一律带 noopener', () => {
    const bad = [];
    for (const page of PAGES) {
      for (const m of read(page).matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) if (!/rel="[^"]*noopener/.test(m[0])) bad.push(`${page}: ${m[0].slice(0, 80)}`);
    }
    assert.deepEqual(bad, []);
  });
});

describe('零依赖与无死文件', () => {
  test('CSS 里没有 &--xxx 嵌套写法（浏览器会静默丢弃这类规则）', () => {
    const bad = [];
    for (const file of ALL_FILES.filter((f) => f.endsWith('.css'))) {
      read(file)
        .split('\n')
        .forEach((line, i) => {
          if (/^\s*&--[\w-]+\s*[,{]/.test(line)) bad.push(`${file}:${i + 1}`);
        });
    }
    assert.deepEqual(bad, []);
  });

  test('package.json 没有任何依赖，也没有 lockfile', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    assert.deepEqual(Object.keys(pkg.dependencies ?? {}), []);
    assert.deepEqual(Object.keys(pkg.devDependencies ?? {}), []);
    assert.deepEqual(Object.keys(pkg.optionalDependencies ?? {}), []);
    assert.ok(!ALL_FILES.some((f) => /package-lock\.json|node_modules/.test(f)));
    assert.ok(!existsSync(join(ROOT, 'package-lock.json')));
  });

  test('resources/ 下的每个文件都能从某个页面到达（没有死文件）', () => {
    const reached = reachableFrom(PAGES);
    const dead = ALL_FILES.filter((file) => !reached.has(file) && !STATIC_FILES.has(file));
    assert.deepEqual(dead, []);
  });

  test('旧的工具链与敏感文件没有回来', () => {
    const forbidden = /api-keys|vite\.config|tsconfig|jest|eslint|\.htaccess|cloud-storage/;
    assert.deepEqual(ALL_FILES.filter((f) => forbidden.test(f)), []);
  });
});
