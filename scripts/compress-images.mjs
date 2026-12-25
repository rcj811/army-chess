// 建置後把網站裡的 .webp 圖片重新壓縮（品質 75，畫面比對過看不出差別）；原始檔不動，只改建置結果。
// 3D 模型的貼圖、App 圖示、分享縮圖不動。壓了沒有省到 10% 以上就保留原圖。
import sharp from 'sharp';
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? (/[\\/]models$/.test(p) ? [] : walk(p)) : p.endsWith('.webp') ? [p] : []; });
let a = 0, b = 0;
for (const dir of process.argv.slice(2)) for (const f of walk(dir)) {
  const buf = readFileSync(f); a += buf.length;
  const out = await sharp(buf, { animated: true }).webp({ quality: 75, effort: 6, alphaQuality: 90, smartSubsample: true }).toBuffer();
  if (out.length < buf.length * 0.9) { writeFileSync(f, out); b += out.length; } else b += buf.length;
}
console.log(`圖片壓縮：${(a / 1024).toFixed(0)}KB → ${(b / 1024).toFixed(0)}KB`);
