// 檢查 data/software.json 是否填寫正確：node scripts/validate.mjs
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const warns = [];
let data;
try {
  data = JSON.parse(readFileSync(join(root, 'data/software.json'), 'utf8'));
} catch (e) {
  console.error('✗ data/software.json 不是合法的 JSON：' + e.message);
  process.exit(1);
}

const date = /^\d{4}-\d{2}-\d{2}$/;
const cats = new Set((data.categories || []).map(c => c.id));
const ids = new Set();
if (!data.site?.name) errors.push('site.name 未填');

for (const [i, sw] of (data.software || []).entries()) {
  const where = `software[${i}]${sw.id ? ` (${sw.id})` : ''}`;
  for (const k of ['id', 'name', 'category', 'summary', 'version', 'updated']) if (!sw[k]) errors.push(`${where}: 缺少 ${k}`);
  if (sw.id && !/^[a-z0-9-]+$/.test(sw.id)) errors.push(`${where}: id 只能用小寫英數與 -`);
  if (ids.has(sw.id)) errors.push(`${where}: id 重複`);
  ids.add(sw.id);
  if (sw.category && !cats.has(sw.category)) errors.push(`${where}: 分類 "${sw.category}" 不在 categories 裡`);
  if (sw.updated && !date.test(sw.updated)) errors.push(`${where}: updated 要寫成 YYYY-MM-DD`);
  if (sw.icon && !existsSync(join(root, sw.icon))) errors.push(`${where}: 找不到圖示 ${sw.icon}`);
  for (const s of sw.screenshots || []) if (s.src && !/^https?:/.test(s.src) && !existsSync(join(root, s.src))) errors.push(`${where}: 找不到截圖 ${s.src}`);
  const latest = sw.changelog?.[0];
  if (latest && latest.version !== sw.version) warns.push(`${where}: 最新更新紀錄是 v${latest.version}，但 version 是 ${sw.version}`);
  if (!(sw.downloads || []).length) warns.push(`${where}: 沒有下載檔`);
  for (const d of sw.downloads || []) {
    if (!d.url && !(d.tag && d.file)) errors.push(`${where}: 下載項目要有 url，或同時有 tag 與 file`);
    const local = d.file && join(root, 'release-assets', d.file);
    if (local && existsSync(local) && d.sha256) {
      const h = createHash('sha256').update(readFileSync(local)).digest('hex');
      if (h !== d.sha256) errors.push(`${where}: ${d.file} 的 sha256 與 release-assets 裡的檔案不符（實際 ${h}）`);
      const kb = Math.round(statSync(local).size / 1024);
      if (d.size && !d.size.includes(String(kb)) && kb < 1024) warns.push(`${where}: ${d.file} 實際約 ${kb} KB，size 寫的是 ${d.size}`);
    }
  }
}

const kb = JSON.parse(readFileSync(join(root, 'data/knowledge.json'), 'utf8'));
const kbCats = new Set((kb.categories || []).map(c => c.id)), kbIds = new Set();
for (const a of kb.articles || []) {
  const where = `文章 ${a.id || a.title}`, bl = a.blocks || [];
  for (const k of ['id', 'title', 'category', 'summary', 'updated']) if (!a[k]) errors.push(`${where}: 缺少 ${k}`);
  if (!/^[a-z0-9-]+$/.test(a.id || '')) errors.push(`${where}: id 只能用小寫英數與 -`);
  if (kbIds.has(a.id)) errors.push(`${where}: id 重複`);
  kbIds.add(a.id);
  if (!kbCats.has(a.category)) errors.push(`${where}: 分類 ${a.category} 不存在`);
  if (!date.test(a.updated || '')) errors.push(`${where}: updated 要寫成 YYYY-MM-DD`);
  for (const r of a.related || []) if (!ids.has(r)) errors.push(`${where}: related 的 ${r} 不是現有軟體`);
  const known = ['h', 'p', 'ol', 'ul', 'code', 'tip', 'warn', 'links', 'img', 'imgs', 'table', 'sources'];
  for (const b of bl) if (!known.some(k => b[k])) errors.push(`${where}: 有不認得的區塊 ${JSON.stringify(b).slice(0, 60)}`);
  const src = bl.flatMap(b => b.sources || []);
  for (const l of src) if (!l.label || !/^https:\/\//.test(l.url || '')) errors.push(`${where}: 資料來源要有 label 和 https 網址`);
  if (['news', 'history'].includes(a.category) && src.length < 2) errors.push(`${where}: 時事與歷史文章至少要有 2 個資料來源`);
  if (['news', 'history'].includes(a.category) && !bl.some(b => b.img || b.imgs)) errors.push(`${where}: 至少要有 1 張配圖`);
}
for (const a of kb.articles || [])
  for (const f of (a.blocks || []).flatMap(b => b.imgs || (b.img ? [b] : [])))
    for (const src of [f.img, f.dark].filter(Boolean)) if (!existsSync(join(root, src))) errors.push(`文章 ${a.id}: 找不到圖片 ${src}`);

warns.forEach(w => console.warn('⚠ ' + w));
errors.forEach(e => console.error('✗ ' + e));
if (errors.length) process.exit(1);
console.log(`✓ 資料檔正確：${data.software.length} 個軟體、${cats.size} 個分類、${kbIds.size} 篇文章`);
