// 預先產生靜態內容，讓搜尋引擎與 AI 助理不用執行 JavaScript 也讀得到網站內容：
//   - 首頁：把軟體列表、分類、統計、頁尾寫進 index.html（瀏覽器載入後 app.js 仍會用最新資料重畫）
//   - 每個軟體：software-<id>.html（網址 /software-<id>）
//   - 每篇文章：article-<id>.html（網址 /article-<id>）
//   - 知識專區：把文章列表寫進 knowledge.html（它同時是文章頁的範本，套用前會先清空）
//   - 404.html：沒有這個檔案的話，Cloudflare Pages 會把打錯的網址都當成首頁
//   - sitemap.xml、robots.txt、llms.txt
//
// 也會先執行 scripts/thumbs.mjs 產生手機用小張截圖。
//
// 用法（改完 data/*.json 之後跑一次，再一起提交）：
//   node scripts/prerender.mjs
// 需要 Playwright：沒有全域安裝的話，用 PLAYWRIGHT_FROM 指向任一個裝了 playwright 的 package.json，
// 例如 PLAYWRIGHT_FROM=C:/code/project03/package.json node scripts/prerender.mjs
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { dirname, join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE_URL = 'https://parts.ravboss.tw';
const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const data = JSON.parse(read('data/software.json'));
const kb = JSON.parse(read('data/knowledge.json'));
// 文章頁的範本：拿掉上次寫進 knowledge.html 的列表與搜尋資訊
const kbTemplate = read('knowledge.html')
  .replace(/<!--seo-->[\s\S]*?<!--\/seo-->\n?/, '')
  .replace(/(<main class="wrap" id="kb">)[\s\S]*?(<\/main>)/, '$1\n    <p class="muted">載入中…</p>\n  $2')
  .replace(/(<div class="wrap footer-inner" id="footer">)[\s\S]*?(<\/div><\/footer>)/, '$1$2');

// 先補齊手機用小張截圖
try {
  const { makeThumbs } = await import('./thumbs.mjs');
  const n = await makeThumbs();
  if (n) console.log(`產生了 ${n} 張手機用小圖`);
} catch (e) {
  console.warn('⚠ 沒有產生手機用小圖（' + e.message + '）。新截圖在手機上會顯示不出來，請先處理。');
}

let playwright;
try {
  playwright = await import('playwright');
} catch {
  const from = process.env.PLAYWRIGHT_FROM;
  if (!from) throw new Error('找不到 playwright：請 npm i -g playwright，或設定 PLAYWRIGHT_FROM');
  playwright = createRequire(from)('playwright');
}

// ---- 小型靜態伺服器（只服務這個資料夾） ----
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  if (p === '/knowledge.html') { res.writeHead(200, { 'Content-Type': TYPES['.html'] }); return res.end(kbTemplate); }
  const file = normalize(join(ROOT, p));
  if (!file.startsWith(ROOT) || !existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const abs = (p) => new URL(p, SITE_URL + '/').href;

function headTags({ title, description, path, image, type = 'website', schema = [] }) {
  const url = abs(path);
  return [
    `<meta name="description" content="${esc(description)}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:locale" content="zh_TW">`,
    `<meta property="og:site_name" content="${esc(data.site.name)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    `<meta property="og:url" content="${url}">`,
    image ? `<meta property="og:image" content="${abs(image)}">` : '',
    image && image.startsWith('assets/og/') ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : '',
    image ? `<meta name="twitter:image" content="${abs(image)}">` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">`,
    ...schema.map(ld),
  ].filter(Boolean).map((t) => '  ' + t).join('\n');
}

const author = { '@type': 'Person', name: data.site.author || '貓大', alternateName: 'CatBoss', url: data.site.portfolio || data.site.github, sameAs: data.site.portfolio ? [data.site.github] : undefined };
const firstShot = (sw) => (sw.screenshots || []).map((s) => (typeof s === 'string' ? s : s.src)).find(Boolean);

const browser = await playwright.chromium.launch();
const { makeOg } = await import('./og.mjs');
console.log(`產生了 ${await makeOg(browser, BASE, ROOT, data, kb, (sw) => (sw.screenshots || []).map((s) => (typeof s === 'string' ? s : s.src)).find(Boolean))} 張分享縮圖`);
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.emulateMedia({ reducedMotion: 'reduce' });
const grab = async (url, sel) => {
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await page.waitForFunction((s) => document.querySelector(s) && !/載入中/.test(document.querySelector(s).textContent), sel, { timeout: 15000 });
  return page;
};
const clean = (html) => html.replace(/\s+class="(is-in|reveal)"/g, '').replace(/ is-in(?=")/g, '');

// ---- 首頁 ----
{
  await grab('/', '#list');
  const parts = await page.evaluate(() => {
    const h = (s) => document.querySelector(s)?.innerHTML ?? '';
    const latest = document.querySelector('#bento-latest');
    return {
      stats: h('#stats'), 'bento-cats': h('#bento-cats'), 'list-count': h('#list-count'), categories: h('#categories'),
      list: h('#list'), footer: h('#footer'),
      latest: [...latest.querySelectorAll('.latest-shot, .latest-row')].map((n) => n.outerHTML).join(''),
      latestHref: latest.getAttribute('href'),
    };
  });
  let html = read('index.html');
  for (const [k, v] of Object.entries(parts)) {
    if (k === 'latestHref') continue;
    html = html.replace(new RegExp(`<!--pre:${k}-->[\\s\\S]*?<!--/pre:${k}-->`), `<!--pre:${k}-->${clean(v)}<!--/pre:${k}-->`);
  }
  html = html.replace(/(id="bento-latest" href=")[^"]*(")/, `$1${parts.latestHref}$2`);
  html = html.replace(/<!--seo-->[\s\S]*?<!--\/seo-->\n?/, '');
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(data.site.title || data.site.name)}</title>`);
  html = html.replace('</head>', `<!--seo-->\n${headTags({
    title: data.site.title || data.site.name,
    description: data.site.description || data.site.tagline,
    path: '/',
    image: 'assets/og/home.jpg',
    schema: [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: data.site.name, url: abs('/'), inLanguage: 'zh-Hant-TW', description: data.site.description || data.site.tagline, author },
      {
        '@context': 'https://schema.org', '@type': 'ItemList', name: '全部軟體',
        itemListElement: data.software.map((sw, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/software-${sw.id}`), name: sw.name })),
      },
    ],
  })}\n<!--/seo-->\n</head>`);
  writeFileSync(join(ROOT, 'index.html'), html);
}

// ---- 軟體頁 ----
const swTemplate = read('software.html');
for (const f of readdirSync(ROOT)) if (/^(software|article)-.+\.html$/.test(f)) unlinkSync(join(ROOT, f));
for (const sw of data.software) {
  await grab(`/software.html?id=${encodeURIComponent(sw.id)}`, '#detail');
  const { detail, footer } = await page.evaluate(() => ({ detail: document.querySelector('#detail').innerHTML, footer: document.querySelector('#footer').innerHTML }));
  const title = `${sw.name}${sw.headline ? `：${sw.headline}` : ` v${sw.version}`} – ${data.site.name}`;
  const cat = data.categories.find((c) => c.id === sw.category);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: sw.name,
    description: sw.summary,
    softwareVersion: sw.version,
    dateModified: sw.updated,
    applicationCategory: cat?.name || sw.category,
    operatingSystem: (sw.platforms || []).join(', ') || undefined,
    license: sw.license || undefined,
    url: abs(`/software-${sw.id}`),
    image: firstShot(sw) ? abs(firstShot(sw)) : undefined,
    screenshot: (sw.screenshots || []).map((s) => abs(typeof s === 'string' ? s : s.src)),
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'TWD' },
    isAccessibleForFree: true,
    author,
    keywords: (sw.tags || []).join(', ') || undefined,
  };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '首頁', item: abs('/') },
    { '@type': 'ListItem', position: 2, name: sw.name, item: abs(`/software-${sw.id}`) },
  ] };
  let html = swTemplate
    .replace(/\n  <meta name="robots"[^\n]*/, '')
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>\n${headTags({ title, description: sw.summary, path: `/software-${sw.id}`, image: `assets/og/software-${sw.id}.jpg`, schema: [schema, crumbs] })}`)
    .replace('<body data-page="detail">', `<body data-page="detail" data-sw-id="${esc(sw.id)}">`)
    .replace(/(<main class="wrap" id="detail">)[\s\S]*?(<\/main>)/, `$1${clean(detail)}$2`)
    .replace(/(<div class="wrap footer-inner" id="footer">)[\s\S]*?(<\/div><\/footer>)/, `$1${clean(footer)}$2`);
  writeFileSync(join(ROOT, `software-${sw.id}.html`), html);
}

// ---- 文章頁 ----
const blockText = (b) => [b.h, b.p, b.tip, b.warn, ...(b.ol || []), ...(b.ul || []), ...(b.table?.rows || []).flat()].filter((x) => typeof x === 'string').join(' ');
for (const a of kb.articles) {
  await grab(`/knowledge.html?a=${encodeURIComponent(a.id)}`, '#kb');
  const { body, footer } = await page.evaluate(() => ({ body: document.querySelector('#kb').innerHTML, footer: document.querySelector('#footer').innerHTML }));
  const title = `${a.title} – ${data.site.name}`;
  const schema = {
    '@context': 'https://schema.org', '@type': 'TechArticle', headline: a.title, description: a.summary,
    dateModified: a.updated, datePublished: a.updated, inLanguage: 'zh-Hant-TW', author, url: abs(`/article-${a.id}`),
    mainEntityOfPage: abs(`/article-${a.id}`), image: abs('assets/og/knowledge.jpg'), publisher: author,
    keywords: (a.tags || []).join(', ') || undefined,
    articleBody: (a.blocks || []).map(blockText).join('\n').slice(0, 5000) || undefined,
  };
  const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: '首頁', item: abs('/') },
    { '@type': 'ListItem', position: 2, name: '知識專區', item: abs('/knowledge') },
    { '@type': 'ListItem', position: 3, name: a.title, item: abs(`/article-${a.id}`) },
  ] };
  let html = kbTemplate
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>\n${headTags({ title, description: a.summary, path: `/article-${a.id}`, type: 'article', image: 'assets/og/knowledge.jpg', schema: [schema, crumbs] })}`)
    .replace(/<body data-page="knowledge">/, `<body data-page="knowledge" data-article-id="${esc(a.id)}">`)
    .replace(/(<main class="wrap" id="kb">)[\s\S]*?(<\/main>)/, `$1${clean(body)}$2`)
    .replace(/(<div class="wrap footer-inner" id="footer">)[\s\S]*?(<\/div><\/footer>)/, `$1${clean(footer)}$2`);
  writeFileSync(join(ROOT, `article-${a.id}.html`), html);
}

// ---- 知識專區列表 ----
{
  await grab('/knowledge.html', '#kb');
  // 把「看更多文章」全部展開，搜尋引擎才找得到每一篇
  while (await page.evaluate(() => { const b = document.querySelector('#kb-morebar'); if (!b || b.hidden) return false; b.querySelector('button').click(); return true; }));
  const { body, footer } = await page.evaluate(() => ({ body: document.querySelector('#kb').innerHTML, footer: document.querySelector('#footer').innerHTML }));
  const title = `知識專區 – ${data.site.name}`;
  const recent = kb.articles.slice().reverse();
  const seo = headTags({
    title, path: '/knowledge', image: 'assets/og/knowledge.jpg',
    description: '瀏覽器擴充功能安裝教學、下載檔案安全檢查、AI 工具怎麼選，以及程式語言與網路的歷史，用白話整理成一篇一篇的小知識。',
    schema: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: '知識專區', url: abs('/knowledge'), inLanguage: 'zh-Hant-TW', author,
      mainEntity: { '@type': 'ItemList', itemListElement: recent.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/article-${a.id}`), name: a.title })) } }],
  });
  writeFileSync(join(ROOT, 'knowledge.html'), kbTemplate
    .replace('</head>', () => `<!--seo-->\n${seo}\n<!--/seo-->\n</head>`)
    .replace(/(<main class="wrap" id="kb">)[\s\S]*?(<\/main>)/, (m, a, b) => a + clean(body) + b)
    .replace(/(<div class="wrap footer-inner" id="footer">)[\s\S]*?(<\/div><\/footer>)/, (m, a, b) => a + clean(footer) + b));

  // 404：放在任何網址底下都要讀得到樣式，所以用 <base>
  writeFileSync(join(ROOT, '404.html'), kbTemplate
    .replace('<head>', '<head>\n  <base href="/">')
    .replace(/<title>[^<]*<\/title>/, `<title>找不到這一頁 – ${esc(data.site.name)}</title>\n  <meta name="robots" content="noindex">`)
    .replace('<body data-page="knowledge">', '<body data-page="404">')
    .replace(' aria-current="page"', '')
    .replace(/(<main class="wrap" id="kb">)[\s\S]*?(<\/main>)/, '$1\n    <div class="panel" style="margin-top:28px"><h1>找不到這一頁</h1><p>網址可能打錯，或頁面已經搬家。</p><p><a class="btn" href="/">回到首頁</a> <a class="btn btn-ghost" href="/knowledge">看看知識專區</a></p></div>\n  $2')
    .replace(/(<div class="wrap footer-inner" id="footer">)[\s\S]*?(<\/div><\/footer>)/, (m, a, b) => a + clean(footer) + b)
    .replace(/\s*<script src="assets\/(gallery|app)\.js" defer><\/script>/g, ''));
}

await browser.close();
server.close();

// ---- sitemap / robots / llms ----
const urls = [
  ['/', [...data.software, ...kb.articles].map((x) => x.updated).sort().at(-1)],
  ['/knowledge', kb.articles.map((a) => a.updated).sort().at(-1)],
  ...data.software.map((sw) => [`/software-${sw.id}`, sw.updated]),
  ...kb.articles.map((a) => [`/article-${a.id}`, a.updated]),
];
writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(([p, d]) => `  <url><loc>${abs(p)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(ROOT, 'robots.txt'), ['User-agent: *', 'Allow: /', '', 'User-agent: GPTBot', 'User-agent: OAI-SearchBot', 'User-agent: ChatGPT-User', 'User-agent: ClaudeBot', 'User-agent: Claude-SearchBot', 'User-agent: PerplexityBot', 'User-agent: Google-Extended', 'Allow: /', '', `Sitemap: ${abs('/sitemap.xml')}`, ''].join('\n'));
writeFileSync(join(ROOT, 'llms.txt'), `# ${data.site.name}

> ${data.site.tagline}

- 作者：${data.site.author}（CatBoss），台灣的獨立開發者，全部軟體免費下載。
${data.site.portfolio ? `- 作品集與繪圖委託：${data.site.portfolio}\n` : ''}- GitHub：${data.site.github}

## 軟體

${data.software.map((sw) => `- [${sw.name}](${abs(`/software-${sw.id}`)})（v${sw.version}，${sw.updated} 更新）：${sw.summary}${(sw.features || []).length ? '\n' + sw.features.map((f) => `  - ${typeof f === 'string' ? f : f.title || ''}`).join('\n') : ''}`).join('\n')}

## 知識專區

${kb.articles.map((a) => `- [${a.title}](${abs(`/article-${a.id}`)})：${a.summary}`).join('\n')}
`);
console.log(`prerendered: index, ${data.software.length} software, ${kb.articles.length} articles, knowledge, 404, sitemap/robots/llms`);
