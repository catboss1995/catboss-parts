// 產生知識專區文章的配圖（亮色、深色各一張 webp，寬 1280）：
//   node scripts/kb-figs.mjs scripts/figs/<文章 id>.json
// JSON 格式：{ "圖名": "<h1>標題</h1>…HTML…" }，{{icon:名稱}} 會換成圖示，可用的 class 看 kb-figs.css。
// 會存到 assets/kb/<圖名>.webp 與 <圖名>-dark.webp，並印出可以直接貼進 blocks 的內容。
// 需要 playwright（沒有全域安裝時用 PLAYWRIGHT_FROM 指定，做法同 prerender.mjs）。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, '../assets/kb');
const ICONS = {
  "zip": "<svg viewBox=\"0 0 24 24\"><path d=\"M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z\"/><path d=\"M9 3v2m2 0v2M9 7v2m2 0v2\"/><rect x=\"8.5\" y=\"13\" width=\"3.5\" height=\"4\" rx=\"1\"/></svg>",
  "dir": "<svg viewBox=\"0 0 24 24\"><path d=\"M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z\"/></svg>",
  "file": "<svg viewBox=\"0 0 24 24\"><path d=\"M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z\"/><path d=\"M14 2v5h5\"/></svg>",
  "key": "<svg viewBox=\"0 0 24 24\"><circle cx=\"8\" cy=\"15\" r=\"4.5\"/><path d=\"m11.5 11.5 8-8M16 7l3 3M13.5 9.500l2 2\"/></svg>",
  "user": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21c1-5 4-7 8-7s7 2 8 7\"/></svg>",
  "copy": "<svg viewBox=\"0 0 24 24\"><rect x=\"8\" y=\"8\" width=\"13\" height=\"13\" rx=\"2.500\"/><path d=\"M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3\"/></svg>",
  "ok": "<svg viewBox=\"0 0 24 24\"><path d=\"m4 12.500 5.500 5.500L20 6.500\"/></svg>",
  "no": "<svg viewBox=\"0 0 24 24\"><path d=\"M5 5l14 14M19 5 5 19\"/></svg>",
  "term": "<svg viewBox=\"0 0 24 24\"><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"3\"/><path d=\"m6 9 3.500 3L6 15M12 15.500h5\"/></svg>",
  "code": "<svg viewBox=\"0 0 24 24\"><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"3\"/><path d=\"M8 4v16M12 9h6M12 13h4\"/></svg>",
  "grid": "<svg viewBox=\"0 0 24 24\"><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"3\"/><path d=\"M12 4v16M2 12h20\"/></svg>",
  "shield": "<svg viewBox=\"0 0 24 24\"><path d=\"M12 2 4 5v6c0 5.500 3.500 9 8 11 4.500-2 8-5.500 8-11V5Z\"/></svg>",
  "clock": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 7v5l3.5 2\"/></svg>",
  "globe": "<svg viewBox=\"0 0 24 24\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18\"/></svg>",
  "chart": "<svg viewBox=\"0 0 24 24\"><path d=\"M4 20V10M10 20V4M16 20v-8M21 20H2\"/></svg>",
  "bolt": "<svg viewBox=\"0 0 24 24\"><path d=\"M13 2 5 13h6l-1 9 8-12h-6Z\"/></svg>"
};
const file = process.argv[2];
if (!file) { console.error('用法：node scripts/kb-figs.mjs scripts/figs/<文章 id>.json'); process.exit(1); }
const figs = JSON.parse(readFileSync(file, 'utf8')), css = readFileSync(join(HERE, 'kb-figs.css'), 'utf8');
let pw;
try { pw = await import('playwright'); } catch { pw = createRequire(process.env.PLAYWRIGHT_FROM)('playwright'); }
mkdirSync(OUT, { recursive: true });
const browser = await pw.chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 300 }, deviceScaleFactor: 1.6 });
let bad = 0;
for (const [name, body] of Object.entries(figs)) {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error('圖名只能用小寫英數與 -：' + name);
  const html = body.replace(/\{\{icon:(\w+)\}\}/g, (_, k) => { if (!ICONS[k]) throw new Error('沒有這個圖示：' + k); return ICONS[k]; });
  const block = { img: `assets/kb/${name}.webp`, dark: `assets/kb/${name}-dark.webp` };
  for (const dark of [false, true]) {
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${css}</style><body class="${dark ? 'dark' : ''}">${html}`);
    const over = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => !e.closest('svg') &&
      (e.getBoundingClientRect().right > 800.5 || (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'))).map((e) => (e.textContent || '').trim().slice(0, 24)));
    if (over.length && !dark) { bad++; console.error(`✗ ${name}：文字超出版面 → ${[...new Set(over)].slice(0, 4).join('／')}`); }
    const png = (await page.locator('body').screenshot()).toString('base64');
    const r = await page.evaluate(async (b64) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0);
      return { w: im.width, h: im.height, d: c.toDataURL('image/webp', 0.86).split(',')[1] };
    }, png);
    writeFileSync(join(OUT, `${name}${dark ? '-dark' : ''}.webp`), Buffer.from(r.d, 'base64'));
    if (!dark) Object.assign(block, { w: r.w, h: r.h });
  }
  console.log(JSON.stringify({ ...block, caption: '' }));
}
await browser.close();
if (bad) process.exit(1);
