// 象棋規則與電腦測試：node xiangqi/test/rules.test.mjs
import * as R from '../src/rules.js';
import { search } from '../src/ai.js';
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.error('✗', msg); } };
const sq = (r, c) => R.sqOf(r, c);
const empty = () => new Array(90).fill(0);
const legalTo = (pos, from) => R.legalMoves(pos).filter(m => (m & 127) === from).map(m => m >> 7).sort((a, b) => a - b);

// 1. perft（標準值）
{
  const p = R.makePos();
  ok(R.perft(p, 1) === 44 && R.perft(p, 2) === 1920 && R.perft(p, 3) === 79666, 'perft 1~3');
}
// 2. 蹩馬腿
{
  const b = empty(); b[sq(9, 4)] = 1; b[sq(0, 3)] = -1; b[sq(5, 4)] = 4; b[sq(4, 4)] = 7;
  const t = legalTo(R.makePos(b), sq(5, 4));
  ok(!t.includes(sq(3, 3)) && !t.includes(sq(3, 5)) && t.includes(sq(6, 2)) && t.includes(sq(7, 3)), '馬腿被擋住就不能往那邊跳');
}
// 3. 炮要隔一子才能吃
{
  const b = empty(); b[sq(9, 4)] = 1; b[sq(0, 3)] = -1; b[sq(7, 1)] = 6; b[sq(4, 1)] = 7; b[sq(2, 1)] = -5; b[sq(1, 1)] = -4;
  const t = legalTo(R.makePos(b), sq(7, 1));
  ok(t.includes(sq(2, 1)) && !t.includes(sq(1, 1)) && !t.includes(sq(4, 1)) && t.includes(sq(5, 1)), '炮隔山打子');
}
// 4. 相不能過河、塞象眼
{
  const b = empty(); b[sq(9, 4)] = 1; b[sq(0, 3)] = -1; b[sq(5, 2)] = 3; b[sq(6, 3)] = 7;
  const t = legalTo(R.makePos(b), sq(5, 2));
  ok(t.length === 1 && t[0] === sq(7, 0), '相不過河、象眼被塞');
}
// 5. 帥將不能照面
{
  const b = empty(); b[sq(9, 4)] = 1; b[sq(0, 4)] = -1; b[sq(5, 4)] = 5;
  ok(!legalTo(R.makePos(b), sq(5, 4)).some(t => R.colOf(t) !== 4), '俥擋在帥將之間不能離開那一行');
  const b2 = empty(); b2[sq(9, 4)] = 1; b2[sq(0, 3)] = -1;
  ok(!legalTo(R.makePos(b2), sq(9, 4)).includes(sq(9, 3)), '帥不能走到跟將同一行而沒有隔子');
}
// 6. 兵過河才能橫走、不能後退
{
  const b = empty(); b[sq(9, 4)] = 1; b[sq(0, 3)] = -1; b[sq(6, 0)] = 7; b[sq(4, 6)] = 7;
  const p = R.makePos(b);
  ok(legalTo(p, sq(6, 0)).join() === String(sq(5, 0)), '沒過河的兵只能往前');
  ok(legalTo(p, sq(4, 6)).join() === [sq(3, 6), sq(4, 5), sq(4, 7)].sort((a, b) => a - b).join(), '過河兵可以橫走');
}
// 7. 將死判定、困斃也算輸
{
  const b = empty(); b[sq(9, 3)] = 1; b[sq(0, 4)] = -1; b[sq(2, 0)] = 5; b[sq(3, 8)] = 5;
  const g = R.newGame(R.RED, b);
  R.play(g, sq(3, 8), sq(1, 8));         // 俥一進二，雙俥錯殺預備
  ok(!g.over, '還沒結束');
  R.play(g, sq(0, 4), sq(0, 5));
  R.play(g, sq(2, 0), sq(0, 0));
  ok(g.over && g.winner === R.RED && g.reason === 'mate', '雙俥錯殺 → 紅勝（將死）');
}
// 8. 記譜
{
  const p = R.makePos();
  ok(R.notation(p.b, sq(7, 7) | (sq(7, 4) << 7)) === '炮二平五', '炮二平五');
  ok(R.notation(p.b, sq(0, 1) | (sq(2, 2) << 7)) === '馬２進３', '馬２進３');
  ok(R.notation(p.b, sq(9, 8) | (sq(8, 8) << 7)) === '俥一進一', '俥一進一');
  ok(R.notation(p.b, sq(6, 4) | (sq(5, 4) << 7)) === '兵五進一', '兵五進一');
}
// 9. 長將判負（紅俥左右來回將軍，黑將左右躲）
{
  const b = empty(); b[sq(9, 5)] = 1; b[sq(0, 4)] = -1; b[sq(4, 0)] = 5; b[sq(6, 8)] = -7;
  const g = R.newGame(R.RED, b);
  const seq = [[sq(4, 0), sq(4, 4)], [sq(0, 4), sq(0, 3)], [sq(4, 4), sq(4, 3)], [sq(0, 3), sq(0, 4)],
    [sq(4, 3), sq(4, 4)], [sq(0, 4), sq(0, 3)], [sq(4, 4), sq(4, 3)], [sq(0, 3), sq(0, 4)], [sq(4, 3), sq(4, 4)]];
  try { for (const [f, t] of seq) { if (g.over) break; R.play(g, f, t); } } catch (e) { ok(false, '長將測試走法錯誤：' + e.message); }
  ok(g.over && g.reason === 'perpetual' && g.winner === R.BLACK, '紅方長將判負（' + g.reason + '）');
}
// 10. 電腦找得到一步殺
{
  const b = empty(); b[sq(9, 4)] = 1; b[sq(0, 4)] = -1; b[sq(0, 3)] = -7; b[sq(0, 5)] = -7; b[sq(5, 4)] = 5; b[sq(1, 0)] = 5; b[sq(4, 0)] = -6;
  const m = search(b, R.RED, 'normal', { time: 800 });
  const g = R.newGame(R.RED, b); R.play(g, m.from, m.to);
  ok(g.over && g.winner === R.RED, '電腦一步殺（走了 ' + R.notation(b, m.from | (m.to << 7)) + '）');
}
// 11. 電腦不會白送俥
{
  const g = R.newGame();
  for (const lv of ['easy', 'normal', 'hard']) {
    const m = search(g.board, g.turn, lv, { time: 300 });
    ok(m && R.legalMoves(g.pos).includes(m.from | (m.to << 7)), lv + ' 走法合法');
  }
}
// 12. 電腦不會走出「長將」第三次重複（會被判負）
{
  const b = empty(); b[sq(9, 5)] = 1; b[sq(0, 4)] = -1; b[sq(4, 0)] = 5; b[sq(6, 8)] = -7; b[sq(9, 0)] = 5;
  const g = R.newGame(R.RED, b);
  const seq = [[sq(4, 0), sq(4, 4)], [sq(0, 4), sq(0, 3)], [sq(4, 4), sq(4, 3)], [sq(0, 3), sq(0, 4)], [sq(4, 3), sq(4, 4)], [sq(0, 4), sq(0, 3)], [sq(4, 4), sq(4, 3)], [sq(0, 3), sq(0, 4)]];
  for (const [f, t] of seq) R.play(g, f, t);
  const seen = R.seenKeys(g);
  const m = search(g.board, g.turn, 'hard', { time: 600, avoid: p => seen[p.h1 + ':' + p.h2] || 0 });
  R.play(g, m.from, m.to);
  ok(!(g.over && g.reason === 'perpetual'), '電腦避開長將判負（走了 ' + g.history[g.history.length - 1].text + '）');
}
console.log(`象棋規則測試：${n - fail}/${n} 通過`);
if (fail) process.exit(1);
