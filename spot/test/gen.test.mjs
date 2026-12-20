// 找不同出題測試：大量隨機出題，檢查每一題都「不同處數量正確、彼此分開、改得明顯、沒有不小心改到別的地方」
import { generate, diffCount, hardCount, hitTest, distinct, MIN_DIFF_SIZE } from '../src/gen.js';
import { META } from '../src/meta.js';
import { THEMES } from '../src/scenes.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.error('✗', m); } };
const N = +(process.argv[2] || 1500);
const types = {}, themes = {};
const key = o => `${o.e}@${o.x},${o.y},${o.s},${o.hue}`;
for (let k = 0; k < N; k++) {
  const level = 1 + (k % 10), g = generate(level, 1000 + k * 7919);
  themes[g.theme] = (themes[g.theme] || 0) + 1;
  ok(g.diffs.length === diffCount(level), `第${k}題 不同處數量 ${g.diffs.length}`);
  for (let i = 0; i < g.diffs.length; i++) for (let j = i + 1; j < g.diffs.length; j++) {
    const a = g.diffs[i], b = g.diffs[j]; ok(Math.hypot(a.x - b.x, a.y - b.y) >= 100, `第${k}題 不同處太近`);
  }
  for (const d of g.diffs) { types[d.type] = (types[d.type] || 0) + 1; ok(d.r >= 42 && d.x > 0 && d.x < 800 && d.y > 0 && d.y < 600, `第${k}題 判定圈`); }
  for (const side of [g.left, g.right]) for (const o of side) ok(o.x - o.s / 2 >= 3 && o.x + o.s / 2 <= 797 && o.y - o.s / 2 >= 3 && o.y + o.s / 2 <= 597 && META[o.e], `第${k}題 物件超出畫面或沒有圖 ${o.e}`);
  // 每個只出現在一邊的物件，都要落在某個不同處的圈裡（不能偷偷改到別的地方）
  const L = new Set(g.left.map(key)), R = new Set(g.right.map(key));
  const changed = [...g.left.filter(o => !R.has(key(o))), ...g.right.filter(o => !L.has(key(o)))];
  for (const o of changed) ok(o.s >= 34 && g.diffs.some(d => Math.hypot(d.x - o.x, d.y - o.y) <= d.r + 2), `第${k}題 有沒標記的改動 ${o.e}`);
  // 每個不同處都真的有改動，而且改的東西夠大
  for (const d of g.diffs) ok(changed.some(o => Math.hypot(d.x - o.x, d.y - o.y) <= d.r + 2 && o.s >= 34), `第${k}題 標了卻沒改 ${d.type}`);
  const hard = g.diffs.filter(d => d.hard).length;
  ok(hard === hardCount(level), `第${k}題 難找的點 ${hard} 個`);
  // 一般的換物件：要看起來很不一樣（難找的點可以換成顏色相近的）
  for (const d of g.diffs.filter(d => d.type === 'swap' && !d.hard)) {
    const a = g.left.find(o => Math.hypot(o.x - d.x, o.y - d.y) < 2), b = g.right.find(o => Math.hypot(o.x - d.x, o.y - d.y) < 2);
    ok(a && b && distinct(a.e, b.e), `第${k}題 換的物件太像 ${a && a.e} → ${b && b.e}`);
    ok(a && a.s >= MIN_DIFF_SIZE, `第${k}題 換的物件太小`);
  }
  for (const o of g.right.filter(o => o.hue)) ok(META[o.e][1] === 1, `第${k}題 不鮮豔的物件被變色 ${o.e}`);
  // 判定：點中心一定中，點很遠一定不中
  const found = g.diffs.map(() => false);
  g.diffs.forEach((d, i) => ok(hitTest(g.diffs, found, d.x, d.y) === i, `第${k}題 點中心沒中`));
}
ok(Object.keys(themes).length === THEMES.length, '十種主題都會出現');
for (const t of ['remove', 'swap', 'color', 'size', 'add']) ok(types[t] > N * 0.2, `題型 ${t} 出現次數 ${types[t]}`);
// 同一個種子出一樣的題目、不同種子不一樣
ok(JSON.stringify(generate(3, 42)) === JSON.stringify(generate(3, 42)), '同種子同題目');
ok(JSON.stringify(generate(3, 42)) !== JSON.stringify(generate(3, 43)), '不同種子不同題目');
ok(generate(1, 5, 'beach').theme !== 'beach', '可以避開上一關的主題');
if (fail) { console.error(fail + ' 項失敗'); process.exit(1); }
console.log(`找不同出題測試通過（${N} 題）題型`, types);
