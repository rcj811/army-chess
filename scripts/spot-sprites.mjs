// 找不同：把用到的 Twemoji（CC-BY 4.0，GitHub jdecked/twemoji、npm @twemoji/svg）合成一個 sprites.svg，
// 並算出每個物件「顏色鮮不鮮豔、主要色相」，給出題程式判斷變色、換物件夠不夠明顯。
// 用法：node scripts/spot-sprites.mjs <解開的 @twemoji/svg 資料夾>
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { ALL_EMOJI } from '../spot/src/scenes.js';
const dir = process.argv[2];
if (!dir) { console.error('要給 twemoji svg 資料夾'); process.exit(1); }
const cps = e => [...e].map(c => c.codePointAt(0).toString(16));
function file(e) {
  const a = cps(e), tries = [a.join('-'), a.filter(c => c !== 'fe0f').join('-')];
  for (const t of tries) if (existsSync(join(dir, t + '.svg'))) return t;
  return null;
}
function hsl(hex) {
  let h = hex.replace('#', ''); if (h.length === 3) h = [...h].map(c => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let H = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; H *= 60; if (H < 0) H += 360;
  return [H, s, l];
}
let syms = '', meta = {}, miss = [];
for (const e of ALL_EMOJI) {
  const f = file(e); if (!f) { miss.push(e); continue; }
  let s = readFileSync(join(dir, f + '.svg'), 'utf8');
  const inner = s.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  // 檔案裡若有 id，加上前綴避免互撞
  const fixed = inner.replace(/id="([^"]+)"/g, `id="t${f}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#t${f}-$1)`).replace(/href="#([^"]+)"/g, `href="#t${f}-$1"`);
  syms += `<symbol id="t${f}" viewBox="0 0 36 36">${fixed}</symbol>\n`;
  // 顏色：每個 fill 依路徑長度加權
  const fills = [...inner.matchAll(/<(path|circle|ellipse|rect|polygon)[^>]*?fill="(#[0-9a-fA-F]{3,6})"[^>]*?(?:d="([^"]*)")?/g)];
  let sat = 0, tot = 0, sx = 0, sy = 0;
  for (const m of fills) {
    const w = m[3] ? Math.max(20, m[3].length) : 60; const [H, S, L] = hsl(m[2]);
    tot += w; if (S > 0.35 && L > 0.18 && L < 0.86) { sat += w; sx += Math.cos(H * Math.PI / 180) * w; sy += Math.sin(H * Math.PI / 180) * w; }
  }
  const c = tot ? sat / tot : 0, hue = Math.round(((Math.atan2(sy, sx) * 180 / Math.PI) + 360) % 360);
  meta[e] = [f, c >= 0.55 ? 1 : 0, hue];
}
if (miss.length) { console.error('找不到：', miss.join(' ')); process.exit(1); }
writeFileSync('spot/public/sprites.svg', `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${syms}</svg>\n`);
writeFileSync('spot/src/meta.js', '// 由 scripts/spot-sprites.mjs 產生：emoji → [Twemoji 檔名, 鮮豔(1/0), 主要色相]\nexport const META = ' + JSON.stringify(meta) + ';\n');
console.log('物件', Object.keys(meta).length, '個，sprites.svg', (syms.length / 1024).toFixed(0), 'KB');
