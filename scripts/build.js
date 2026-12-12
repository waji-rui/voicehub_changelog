#!/usr/bin/env node
/**
 * 构建脚本：扫描 changelog/ 下的 .md 文件，生成完整的静态站点到 dist/
 * - 首页 index.html（版本号+标题列表、搜索、分页、统计）
 * - 详情页 {version}.html
 * - 数据接口 index.json
 * - RSS 订阅 feed.xml
 * 用法：node scripts/build.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CHANGELOG_DIR = path.join(ROOT, 'changelog');
const ASSETS_DIR = path.join(ROOT, 'assets');
const TEMPLATES_DIR = path.join(ROOT, 'templates');
const OUT_DIR = path.join(ROOT, 'dist');

// ---- 站点配置（占位符，可按需修改）----
const CONFIG = {
  siteTitle: 'Changelog', // TODO: 站点标题占位符
  description: '项目更新日志',
  baseUrl: 'https://changelog.music.634.creaconception.moe',
  rssTitle: '更新日志',
  pageSize: 20,
};

// ---- 工具函数 ----
const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

// 解析版本号 v261206a -> { version, date, seq, sortKey, sortable }
function parseVersion(filename) {
  const name = path.basename(filename, '.md');
  const m = /^v(\d{2})(\d{2})(\d{2})([a-z]+)?$/i.exec(name);
  if (!m) return null;
  const [, yy, mm, dd, seqRaw = ''] = m;
  const month = Number(mm), day = Number(dd);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = `20${yy}-${mm}-${dd}`;
  const seq = seqRaw.toLowerCase();
  // 年-月-日相同则按字母后缀倒序（c > b > a）
  const sortKey = `${date}${seq ? '-' + seq : ''}`;
  return { version: name, date, seq, sortKey };
}

// 提取正文第一个 Markdown 标题作为文章标题
function extractTitle(md) {
  const m = /(?:^|\n)#{1,6}\s+(.+?)\s*(?:\n|$)/.exec(md);
  if (m) return m[1].trim();
  const firstLine = md.split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#') && !l.startsWith('```'));
  return firstLine ? firstLine.slice(0, 60) : '未命名更新';
}

// 去掉 md 里的第一个标题，避免详情页正文和页头标题重复
function stripFirstHeading(md) {
  return md.replace(/(?:^|\n)#{1,6}\s+.+?(?:\n|$)/, '\n').replace(/^\n+/, '');
}

// ---- 收集日志 ----
function collectPosts() {
  if (!fs.existsSync(CHANGELOG_DIR)) {
    console.warn(`[警告] changelog/ 目录不存在：${CHANGELOG_DIR}`);
    return [];
  }
  const files = fs.readdirSync(CHANGELOG_DIR).filter((f) => /\.md$/i.test(f));
  const posts = [];
  for (const file of files) {
    const meta = parseVersion(file);
    if (!meta) {
      console.warn(`[跳过] 文件名不符合 vYYMMDD[a-z] 规范：${file}`);
      continue;
    }
    const md = fs.readFileSync(path.join(CHANGELOG_DIR, file), 'utf8');
    const title = extractTitle(md);
    const body = stripFirstHeading(md);
    const html = marked.parse(body, { gfm: true, breaks: false });
    posts.push({ ...meta, title, html });
  }
  // 按日期倒序，同一天按后缀倒序（c > b > a）
  posts.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  return posts;
}

// ---- 模板渲染 ----
function loadTemplate(name) {
  return fs.readFileSync(path.join(TEMPLATES_DIR, name), 'utf8');
}
function render(tpl, vars) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => (k in vars ? vars[k] : `{{${k}}}`));
}

// ---- 生成站点 ----
function build() {
  const posts = collectPosts();
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const baseTpl = loadTemplate('base.html');
  const indexTpl = loadTemplate('index.html');
  const postTpl = loadTemplate('post.html');

  const styles = fs.readFileSync(path.join(ASSETS_DIR, 'style.css'), 'utf8');
  const appJs = fs.readFileSync(path.join(ASSETS_DIR, 'app.js'), 'utf8');
  const favicon = fs.existsSync(path.join(ASSETS_DIR, 'favicon.svg'))
    ? fs.readFileSync(path.join(ASSETS_DIR, 'favicon.svg'), 'utf8')
    : '';

  function shell(title, bodyContent, extraHead = '') {
    return render(baseTpl, {
      SITE_TITLE: CONFIG.siteTitle,
      TITLE: escapeHtml(title),
      DESCRIPTION: escapeHtml(CONFIG.description),
      STYLES: styles,
      FAVICON: favicon,
      BODY: bodyContent,
      EXTRA_HEAD: extraHead,
      APP_JS: appJs,
    });
  }

  // 首页：内嵌文章数据供搜索/分页用
  const postsData = posts.map((p) => ({
    version: p.version,
    date: p.date,
    seq: p.seq,
    title: p.title,
    url: `${p.version}.html`,
  }));
  const dataJson = JSON.stringify(postsData).replace(/</g, '\\u003c');
  const totalStr = String(posts.length);
  const latestStr = posts.length ? posts[0].date : '—';
  const indexBody = render(indexTpl, {
    SITE_TITLE: CONFIG.siteTitle,
    TOTAL: totalStr,
    LATEST: latestStr,
    DATA_JSON: dataJson,
  });
  fs.writeFileSync(path.join(OUT_DIR, 'index.html'), shell('首页', indexBody));

  // 详情页
  posts.forEach((p, i) => {
    const newer = posts[i - 1]; // 更新的（列表里更靠前）
    const older = posts[i + 1]; // 更旧的
    const nav = `
      <nav class="post-nav" aria-label="文章导航">
        ${older ? `<a class="nav-card" href="${older.version}.html"><span class="nav-label">← 更早</span><span class="nav-title">${escapeHtml(older.title)}</span></a>` : '<span class="nav-card nav-empty"></span>'}
        ${newer ? `<a class="nav-card nav-right" href="${newer.version}.html"><span class="nav-label">更新 →</span><span class="nav-title">${escapeHtml(newer.title)}</span></a>` : '<span class="nav-card nav-empty"></span>'}
      </nav>`;
    const body = render(postTpl, {
      VERSION: escapeHtml(p.version),
      DATE: escapeHtml(p.date),
      TITLE: escapeHtml(p.title),
      CONTENT: p.html,
      NAV: nav,
    });
    fs.writeFileSync(path.join(OUT_DIR, `${p.version}.html`), shell(p.title, body));
  });

  // JSON 数据接口
  const apiData = {
    site: { title: CONFIG.siteTitle, url: CONFIG.baseUrl, total: posts.length, latest: latestStr },
    posts: posts.map((p) => ({ version: p.version, date: p.date, seq: p.seq, title: p.title, url: `${CONFIG.baseUrl}/${p.version}.html` })),
  };
  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(apiData, null, 2));

  // RSS 订阅
  const rssItems = posts.map((p) => `    <item>
      <title>${escapeHtml(p.version)} · ${escapeHtml(p.title)}</title>
      <link>${CONFIG.baseUrl}/${p.version}.html</link>
      <guid isPermaLink="true">${CONFIG.baseUrl}/${p.version}.html</guid>
      <pubDate>${new Date(p.date + 'T00:00:00Z').toUTCString()}</pubDate>
      <description><![CDATA[<h2>${escapeHtml(p.title)}</h2>${p.html}]]></description>
    </item>`).join('\n');
  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${escapeHtml(CONFIG.rssTitle)}</title>
    <link>${CONFIG.baseUrl}/</link>
    <description>${escapeHtml(CONFIG.description)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${rssItems}
  </channel>
</rss>
`;
  fs.writeFileSync(path.join(OUT_DIR, 'feed.xml'), rss);

  // favicon 独立文件
  fs.writeFileSync(path.join(OUT_DIR, 'favicon.svg'), favicon);

  // 自定义域名 CNAME
  fs.writeFileSync(path.join(OUT_DIR, 'CNAME'), 'changelog.music.634.creaconception.moe\n');

  // .nojekyll 避免 Jekyll 处理
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '');

  // 复制 assets 里的图片等静态资源到 dist/assets（保持引用路径 /assets/xxx）
  const outAssets = path.join(OUT_DIR, 'assets');
  fs.mkdirSync(outAssets, { recursive: true });
  if (fs.existsSync(ASSETS_DIR)) {
    for (const entry of fs.readdirSync(ASSETS_DIR)) {
      if (['style.css', 'app.js', 'favicon.svg'].includes(entry)) continue;
      const src = path.join(ASSETS_DIR, entry);
      const dst = path.join(outAssets, entry);
      if (fs.statSync(src).isDirectory()) fs.cpSync(src, dst, { recursive: true });
      else fs.copyFileSync(src, dst);
    }
  }

  console.log(`\n构建完成：共 ${posts.length} 条日志`);
  if (posts.length) console.log(`  最新：${posts[0].version} (${posts[0].date})`);
  console.log(`  输出目录：${OUT_DIR}\n`);
}

build();
