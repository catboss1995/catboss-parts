// 產生手機用的小張截圖：assets/screenshots/sm/<檔名>（寬 640px）。
// 網頁在手機上會自動改用小張的，大螢幕和全螢幕燈箱仍用原圖。
// 新增截圖後執行：node scripts/thumbs.mjs（scripts/prerender.mjs 也會自動執行）
// 需要 sharp：沒有全域安裝的話，用 SHARP_FROM 指向任一個裝了 sharp 的專案的 package.json。
import { createRequire } from 'node:module';
import { readdirSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'assets/screenshots');
const OUT = join(SRC, 'sm');

export async function makeThumbs() {
  let sharp;
  try { sharp = (await import('sharp')).default; } catch {
    const from = process.env.SHARP_FROM;
    if (!from) throw new Error('找不到 sharp：請 npm i -g sharp，或設定 SHARP_FROM');
    sharp = createRequire(from)('sharp');
  }
  mkdirSync(OUT, { recursive: true });
  let made = 0;
  for (const f of readdirSync(SRC).filter((f) => /\.(webp|png|jpe?g)$/i.test(f))) {
    const out = join(OUT, f.replace(/\.(png|jpe?g)$/i, '.webp'));
    if (existsSync(out) && statSync(out).mtimeMs >= statSync(join(SRC, f)).mtimeMs) continue;
    await sharp(join(SRC, f)).resize({ width: 640, withoutEnlargement: true }).webp({ quality: 74 }).toFile(out);
    made++;
  }
  return made;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(`產生了 ${await makeThumbs()} 張小圖`);
}
