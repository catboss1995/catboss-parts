// 從 GitHub Releases 同步每個軟體的最新版本：版本號、日期、下載連結、檔案大小、SHA-256、更新紀錄。
// 用法：node scripts/sync-releases.mjs（之後要跑 scripts/prerender.mjs；GitHub Actions 會自動做這兩步）
//
// 預設到 site.downloadRepo 找標籤是「<軟體 id>-v版本號」的發行版。
// 放在別的倉庫時，在 data/software.json 的軟體加上：
//   "release": { "repo": "擁有者/倉庫", "tagPrefix": "v", "changelogUrl": "有版本紀錄的網頁（選填）" }
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = (p) => join(ROOT, p);
const load = (p) => { const raw = readFileSync(file(p), 'utf8'); return { raw, crlf: raw.includes('\r\n') }; };
const save = (p, text, crlf) => writeFileSync(file(p), crlf ? text.replace(/\r?\n/g, '\r\n') : text);

const src = load('data/software.json');
const data = JSON.parse(src.raw);
const VER = /^\d+(\.\d+){1,3}$/;
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
const day = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
const size = (n) => { const mb = n / 1048576; return mb >= 10 ? Math.round(mb) + ' MB' : mb >= 1 ? mb.toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB'; };
const shape = (name) => name.replace(/\d+(\.\d+)+/g, '#'); // 檔名去掉版本號，用來對應新舊檔案
const verIn = (name) => (name.match(/\d+(\.\d+)+/) || [''])[0];

const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'release-sync' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
const cache = {};
async function releases(repo) {
  if (!cache[repo]) {
    const r = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=100`, { headers, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`讀不到 ${repo} 的發行版（HTTP ${r.status}）`);
    cache[repo] = await r.json();
  }
  return cache[repo];
}

const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/** 官網更新紀錄頁：<li><time datetime>…<h2>v1.2.3</h2><p>說明</p></li> */
async function webNotes(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'release-sync' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const out = {};
  for (const [, li] of (await r.text()).matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)) {
    const v = li.match(/<h[2-4]\b[^>]*>\s*v?(\d+(?:\.\d+)+)/), notes = [...li.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/g)].map((m) => text(m[1])).filter(Boolean);
    if (v && notes.length) out[v[1]] = notes;
  }
  return out;
}
/** 發行說明裡的條列項目 */
const bodyNotes = (body) => (body || '').split(/\r?\n/).filter((l) => /^\s*[-*]\s+/.test(l)).map((l) => l.replace(/^\s*[-*]\s+/, '').replace(/[*`]/g, '').trim()).filter(Boolean).slice(0, 8);

const changed = [], problems = [];
for (const sw of data.software) {
  try {
    const { repo = data.site.downloadRepo, tagPrefix = `${sw.id}-v`, changelogUrl } = sw.release || {};
    const list = (await releases(repo))
      .filter((r) => !r.draft && !r.prerelease && r.tag_name.startsWith(tagPrefix))
      .map((r) => ({ ...r, version: r.tag_name.slice(tagPrefix.length) }))
      .filter((r) => VER.test(r.version)).sort((a, b) => cmp(b.version, a.version));
    const top = list[0];
    if (!top || cmp(top.version, sw.version) <= 0) { console.log(`= ${sw.name} v${sw.version} 已是最新`); continue; }

    // 每個下載檔都要在新版找得到、而且上傳完成，才整筆更新
    const downloads = sw.downloads.map((d) => {
      if (!d.file) return d;
      const a = top.assets.find((x) => x.state === 'uploaded' && shape(x.name) === shape(d.file));
      const sha = a && /^sha256:([0-9a-f]{64})$/.exec(a.digest || '');
      if (!sha) throw new Error(`v${top.version} 還沒有對應 ${d.file} 的檔案，先保留舊版`);
      const n = { ...d, label: d.label.replace(verIn(d.file), verIn(a.name)), file: a.name, size: size(a.size), sha256: sha[1] };
      if (d.url) n.url = a.browser_download_url;
      if (d.tag) n.tag = top.tag_name;
      return n;
    });

    let web = {};
    if (changelogUrl) try { web = await webNotes(changelogUrl); } catch (e) { console.warn(`⚠ ${sw.name} 的更新紀錄頁讀不到（${e.message}）`); }
    const added = list.filter((r) => cmp(r.version, sw.version) > 0).map((r) => {
      const notes = web[r.version] || bodyNotes(r.body);
      return { version: r.version, date: day(r.published_at), notes: notes.length ? notes : ['功能更新與修正'] };
    });
    const old = sw.version;
    sw.version = top.version; sw.updated = day(top.published_at); sw.downloads = downloads;
    sw.changelog = [...added, ...(sw.changelog || [])];
    changed.push({ id: sw.id, name: sw.name, old, now: sw.version });
    console.log(`↑ ${sw.name} v${old} → v${sw.version}`);
  } catch (e) { problems.push(`${sw.name}：${e.message}`); }
}

if (changed.length) {
  save('data/software.json', JSON.stringify(data, null, 2) + (src.raw.endsWith('\n') ? '\n' : ''), src.crlf);
  // 知識專區範例指令裡的檔名
  const kb = load('data/knowledge.json'); let k = kb.raw;
  for (const c of changed) for (const d of data.software.find((s) => s.id === c.id).downloads) if (d.file) k = k.replaceAll(d.file.replace(c.now, c.old), d.file);
  if (k !== kb.raw) save('data/knowledge.json', k, kb.crlf);
}
problems.forEach((p) => console.warn('⚠ ' + p));
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `ids=${changed.map((c) => c.id).join(',')}\nsummary=${changed.map((c) => `${c.name} v${c.now}`).join('、')}\n`);
