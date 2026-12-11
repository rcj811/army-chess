// 怪獸拆樓：電腦怪獸自己玩，確認會一天天拆下去、不會卡住、資料不會壞掉
import { newGame, step, TYPES, ACTIVE } from '../src/logic.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('  ✗', m); } else console.log('  ✓', m); };
for (const n of [1, 2, 4]) {
  const S = newGame({ np: 1, ai: n - 1, diff: 1, picks: [Math.floor(Math.random() * TYPES.length)] });
  S.mons.forEach(m => m.ctrl = 'ai');
  let eats = 0, holes = 0, maxDay = 1;
  for (let i = 0; i < 60 * 300; i++) {
    step(S, 1 / 60, () => ({}));
    for (const e of S.ev) { if (e.k === 'chomp') eats++; if (e.k === 'hole') holes++; }
    S.ev.length = 0; maxDay = Math.max(maxDay, S.day);
    for (const m of S.mons) if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) { ok(false, '座標壞掉'); i = 1e9; }
    if (S.over) break;
  }
  console.log(`${n} 隻怪獸：撐到第 ${maxDay} 天，打穿 ${holes} 個窗、吃掉 ${eats} 個，分數 ${S.mons.map(m => m.score).join('/')}`);
  ok(maxDay >= 2, `${n} 隻怪獸 5 分鐘內至少拆完一座城`);
  ok(eats > 0, `${n} 隻怪獸會抓東西吃`);
}
if (fail) { console.log(`怪獸拆樓測試失敗 ${fail} 項`); process.exit(1); }
console.log('怪獸拆樓測試通過');
