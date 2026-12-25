// 產生社群分享縮圖（1200×630）：首頁一張、每個軟體一張、知識專區一張，存到 assets/og/。
// 由 scripts/prerender.mjs 呼叫，不用單獨執行。
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function page({ base, kicker, title, sub, icon, shot, chips }) {
  return `<!doctype html><html><head><meta charset="utf-8"><base href="${base}/">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Unbounded:wght@700;800&display=block">
<style>
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#f3f1ed;color:#17130f;font-family:'Microsoft JhengHei','PingFang TC','Noto Sans TC','Noto Sans CJK TC',sans-serif}
body:before{content:"";position:absolute;right:-180px;top:-220px;width:760px;height:760px;border-radius:50%;background:radial-gradient(circle,#ff8a3d55,#ff3d6e22 45%,transparent 70%)}
.l{position:absolute;left:70px;top:64px;width:${shot ? 600 : 1000}px}
.k{display:flex;align-items:center;gap:12px;font-family:Unbounded;font-weight:700;font-size:18px;letter-spacing:.22em;color:#ff5b1f}
.k i{width:40px;height:40px;border-radius:12px;background:linear-gradient(120deg,#ff8a3d,#ff5b1f 45%,#ff3d6e);display:grid;place-items:center}
.k svg{width:22px;height:22px;color:#fff}
.ic{width:96px;height:96px;border-radius:24px;margin-top:46px;box-shadow:0 10px 26px #0002;background:#fff;object-fit:contain}
h1{margin-top:${icon ? 26 : 70}px;font-size:${title.length > 16 ? 50 : 62}px;font-weight:900;line-height:1.2;letter-spacing:-.01em}
p{margin-top:20px;font-size:25px;line-height:1.55;color:#5a524a;font-weight:500;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.c{position:absolute;left:70px;bottom:52px;display:flex;gap:10px}
.c span{padding:8px 18px;border-radius:99px;background:#17130f;color:#fff;font-size:19px;font-weight:700}
.c span:first-child{background:linear-gradient(120deg,#ff8a3d,#ff5b1f 45%,#ff3d6e)}
.s{position:absolute;right:-40px;top:96px;width:520px;height:440px;border-radius:22px;background:#15110e;box-shadow:0 30px 60px #0003;transform:rotate(-3deg);display:grid;place-items:center;overflow:hidden}
.s img{max-width:94%;max-height:94%;border-radius:10px}
.by{position:absolute;right:56px;bottom:40px;font-size:18px;color:#7a726a;font-weight:700}
</style></head><body>
<div class="l"><div class="k"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.5 3.5 7v10l8.5 4.5 8.5-4.5V7z"/><path d="m3.5 7 8.5 4.5L20.5 7M12 11.5v10"/></svg></i>${esc(kicker)}</div>
${icon ? `<img class="ic" src="${esc(icon)}">` : ''}<h1>${title}</h1><p>${esc(sub)}</p></div>
${shot ? `<div class="s"><img src="${esc(shot)}"></div>` : ''}
<div class="c">${chips.map((c) => `<span>${esc(c)}</span>`).join('')}</div>
${shot ? '' : '<div class="by">貓大的零件開發鋪・catboss-parts.pages.dev</div>'}
</body></html>`;
}

export async function makeOg(browser, base, root, data, kb, firstShot) {
  const out = join(root, 'assets/og');
  mkdirSync(out, { recursive: true });
  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  const jobs = [
    ['home', { kicker: 'CATBOSS PARTS', title: '親手打造的<br><span style="background:linear-gradient(120deg,#ff8a3d,#ff5b1f 45%,#ff3d6e);-webkit-background-clip:text;color:transparent">軟體小零件</span>', sub: data.site.tagline, chips: ['全部免費', `${data.software.length} 個作品`, '獨立開發'] }],
    ['knowledge', { kicker: 'KNOWLEDGE', title: '知識專區', sub: kb.articles.slice(0, 3).map((a) => a.title).join('・'), chips: ['免費教學', `${kb.articles.length} 篇文章`] }],
    ...data.software.map((sw) => [`software-${sw.id}`, {
      kicker: data.site.name, title: esc(sw.name), sub: sw.summary, icon: sw.icon, shot: firstShot(sw),
      chips: ['免費', `v${sw.version}`, ...(sw.platforms || []).slice(0, 2)],
    }]),
  ];
  const only = (process.env.OG_ONLY || '').split(',').filter(Boolean); // 自動同步時只重畫有更新的軟體
  for (const [name, opts] of jobs) {
    if (only.length && !only.some((id) => name === `software-${id}`)) continue;
    await p.setContent(page({ base, ...opts }), { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 84 });
  }
  await p.close();
  return jobs.length;
}
