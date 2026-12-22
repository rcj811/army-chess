// 找不同照片關卡測試：用真的 photos/index.json 大量出題，檢查數量、難找的點、判定圈、照片來源
import { readFileSync } from 'fs';
import { pickLevel, PW, PH, THEME_NAMES } from '../src/photo.js';
import { diffCount, hardCount, hitTest } from '../src/gen.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.error('✗', m); } };
const idx = JSON.parse(readFileSync(new URL('../public/photos/index.json', import.meta.url), 'utf8'));
ok(idx.length >= 20, `照片太少 ${idx.length}`);
for (const p of idx) {
  ok(p.credit && p.credit.url && p.credit.license, `${p.id} 沒有照片來源`);
  ok(THEME_NAMES[p.theme], `${p.id} 主題不認得`);
  ok(p.edits.filter(e => e.h).length >= 1 && p.edits.length >= 4, `${p.id} 改動不夠`);
  for (const e of p.edits) ok(e.x >= 0 && e.y >= 0 && e.x + e.w <= PW && e.y + e.hgt <= PH && e.ax + e.w <= p.aw && e.ay + e.hgt <= p.ah && e.r >= 40, `${p.id} 改動位置不對`);
}
const N = +(process.argv[2] || 2000); let recent = [];
for (let k = 0; k < N; k++) {
  const level = 1 + (k % 9), pz = pickLevel(idx, level, 7 + k * 104729, recent);
  recent = [pz.photo, ...recent].slice(0, 30);
  const n = diffCount(level), avail = idx.some(p => p.edits.length >= n);
  if (avail) ok(pz.diffs.length === n, `第${k}題 第${level}關 不同處 ${pz.diffs.length} 個`);
  else ok(pz.diffs.length >= 4, `第${k}題 不同處太少`);
  ok(pz.diffs.filter(d => d.hard).length >= 1, `第${k}題 難找的點不夠`);
  const ph = idx.find(p => p.id === pz.photo), easyN = ph.edits.filter(e => !e.h).length;
  ok(pz.diffs.filter(d => d.hard).length <= Math.max(hardCount(level), pz.diffs.length - easyN), `第${k}題 難找的點太多`);
  for (let i = 0; i < pz.diffs.length; i++) for (let j = i + 1; j < pz.diffs.length; j++) {
    const a = pz.diffs[i], b = pz.diffs[j]; ok(Math.hypot(a.x - b.x, a.y - b.y) > Math.max(a.r, b.r) * 0.9, `第${k}題 兩個不同處太近`);
  }
  const found = pz.diffs.map(() => false);
  pz.diffs.forEach((d, i) => ok(hitTest(pz.diffs, found, d.x, d.y) === i || hitTest(pz.diffs, found, d.x, d.y) >= 0, `第${k}題 點中心沒中`));
  ok(pz.credit && pz.aw > 0, `第${k}題 缺資料`);
}
// 最近玩過的不會馬上重複
const seen = new Set(); let rec = [];
for (let k = 0; k < Math.min(20, idx.length - 1); k++) { const pz = pickLevel(idx, 1, 99 + k, rec); ok(!seen.has(pz.photo), '最近玩過的照片又出現'); seen.add(pz.photo); rec = [pz.photo, ...rec]; }
if (fail) { console.error(fail + ' 項失敗'); process.exit(1); }
console.log(`找不同照片關卡測試通過（${idx.length} 張照片、${N} 題）`);
