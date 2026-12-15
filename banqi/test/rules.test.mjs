// 暗棋規則與電腦測試：node banqi/test/rules.test.mjs
import * as R from '../src/rules.js';
import { search, viewOf, LEVELS } from '../src/ai.js';
let fail = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fail++; console.error('✗', msg); } };
const sq = R.sqOf;
// 自訂盤面：全部翻開、指定顏色
function setup(pcs, hidden = []) {
  const g = R.newGame(1); g.board.fill(0); g.up.fill(0);
  for (const [s, p] of pcs) { g.board[s] = p; g.up[s] = 1; }
  for (const [s, p] of hidden) { g.board[s] = p; g.up[s] = 0; }
  g.color = { [R.A]: R.RED, [R.B]: R.BLACK }; g.turn = R.A; return g;
}
const tos = (g, from) => R.legalMoves(g).filter(m => m.from === from && m.to !== from).map(m => m.to).sort((a, b) => a - b);

// 1. 發牌：32 顆、每種數量正確、同種子同結果
{
  const d = R.deal(42), d2 = R.deal(42), d3 = R.deal(43);
  ok(d.length === 32 && d.join() === d2.join() && d.join() !== d3.join(), '同種子發出一樣的牌');
  ok(d.filter(p => p === 7).length === 5 && d.filter(p => p === -1).length === 1 && d.filter(p => p === -6).length === 2, '每種棋子數量正確');
}
// 2. 第一手只能翻棋，翻到什麼顏色就執什麼
{
  const g = R.newGame(5);
  ok(R.legalMoves(g).every(m => m.from === m.to) && R.legalMoves(g).length === 32, '開局只能翻棋');
  const p = g.board[10]; R.play(g, 10, 10);
  ok(g.color[R.A] === R.colorOf(p) && g.color[R.B] === -R.colorOf(p) && g.turn === R.B, '先翻的人決定顏色');
  let threw = false; try { R.play(g, 10, 10); } catch { threw = true; }
  ok(threw, '翻開的不能再翻');
}
// 3. 大吃小、同級互吃、兵吃帥、帥不吃兵
{
  ok(R.canEat(1, -2) && R.canEat(4, -4) && !R.canEat(4, -3) && R.canEat(7, -1) && !R.canEat(1, -7) && R.canEat(7, -7) && !R.canEat(7, -6), '吃子大小');
  const g = setup([[sq(3, 1), 1], [sq(3, 2), -7], [sq(2, 1), -2], [sq(4, 1), -1]]);
  const t = tos(g, sq(3, 1));
  ok(t.includes(sq(2, 1)) && t.includes(sq(4, 1)) && !t.includes(sq(3, 2)) && t.includes(sq(3, 0)), '帥可吃仕、將，不能吃卒');
  ok(R.whyNot(g, sq(3, 1), sq(3, 2)).includes('不能吃'), '說明帥為什麼不能吃卒');
}
// 4. 只能走一格、不能吃蓋著的棋
{
  const g = setup([[sq(3, 1), 3]], [[sq(3, 2), -7]]);
  const t = tos(g, sq(3, 1));
  ok(!t.includes(sq(3, 2)) && !t.includes(sq(5, 1)) && t.includes(sq(2, 1)), '一次一格、蓋著的不能吃');
}
// 4b. 車：走一格；隔空格飛吃任何子；緊貼照大小；被擋不能飛
{
  const g = setup([[sq(0, 0), 4], [sq(5, 0), -1], [sq(0, 1), -2], [sq(1, 3), 4], [sq(1, 1), -7]], [[sq(7, 0), -7]]);
  const t = tos(g, sq(0, 0));
  ok(t.includes(sq(1, 0)) && !t.includes(sq(2, 0)) && t.includes(sq(5, 0)) && !t.includes(sq(7, 0)), '車只走一格、隔空飛吃將');
  ok(!t.includes(sq(0, 1)), '緊貼的仕吃不下');
  const t2 = tos(g, sq(1, 3));
  ok(t2.includes(sq(1, 1)) && !t2.includes(sq(1, 0)), '車隔空吃卒、不能越過');
  ok(R.whyNot(g, sq(0, 0), sq(3, 0)).includes('一格'), '說明車走路只能一格');
}
// 4c. 馬斜走、斜吃
{
  const g = setup([[sq(3, 1), 5], [sq(4, 2), -7], [sq(2, 0), -2]]);
  const t = tos(g, sq(3, 1));
  ok(!t.includes(sq(2, 2)) && !t.includes(sq(4, 0)) && t.includes(sq(4, 2)) && t.includes(sq(2, 0)) && t.includes(sq(3, 0)) && !t.includes(sq(5, 1)), '馬不吃子不能斜走；斜吃小子也斜吃大子（仕）');
  ok(R.whyNot(g, sq(3, 1), sq(2, 2)).includes('吃子'), '說明馬只有吃子才能斜走');
  const g2 = setup([[sq(3, 1), 5], [sq(3, 2), -2]]);
  ok(!tos(g2, sq(3, 1)).includes(sq(3, 2)), '馬橫著吃不了比牠大的仕');
}
// 5. 炮：隔一顆打，任何大小都能打；不吃子走一格；不能打蓋著的
{
  const g = setup([[sq(0, 0), 6], [sq(5, 0), -1], [sq(0, 3), -4]], [[sq(2, 0), 7], [sq(0, 2), -2]]);
  const t = tos(g, sq(0, 0));
  ok(t.includes(sq(5, 0)) && t.includes(sq(1, 0)) && t.includes(sq(0, 1)) && !t.includes(sq(0, 3)) === false, '炮翻山打將、走一格');
  ok(t.includes(sq(0, 3)), '炮隔蓋著的棋也能打');
  const g2 = setup([[sq(0, 0), 6], [sq(0, 1), -5]]);
  ok(!tos(g2, sq(0, 0)).includes(sq(0, 1)), '炮不能直接吃相鄰的');
  const g3 = setup([[sq(0, 0), 6], [sq(0, 1), 7]], [[sq(0, 2), -2]]);
  ok(!tos(g3, sq(0, 0)).includes(sq(0, 2)), '炮不能打蓋著的');
}
// 6. 勝負：吃光、無棋可走
{
  const g = setup([[sq(0, 0), 4], [sq(0, 1), -5]]);
  R.play(g, sq(0, 0), sq(0, 1));
  ok(g.over && g.winner === R.A && g.reason === 'wipe', '吃光對方就贏');
  const g2 = setup([[sq(0, 0), -7], [sq(0, 1), 2], [sq(1, 0), 2], [sq(7, 3), 4]]);
  R.play(g2, sq(7, 3), sq(6, 3));
  ok(g2.over && g2.winner === R.A && g2.reason === 'stuck', '對方無棋可走就贏');
}
// 7. 重播一致
{
  const g = R.newGame(99); const mv = [];
  for (let i = 0; i < 60 && !g.over; i++) { const L = R.legalMoves(g); const m = L[(i * 7919) % L.length]; R.play(g, m.from, m.to); mv.push(m); }
  const h = R.replay(99, mv);
  ok(h.board.join() === g.board.join() && h.up.join() === g.up.join() && h.turn === g.turn, '用種子和棋步重播結果一樣');
}
// 8. 電腦不會偷看：蓋著的棋在電腦眼裡都一樣
{
  const g = R.newGame(7); R.play(g, 0, 0);
  const v = viewOf(g);
  ok(v.board.filter(x => x === 8).length === 31 && v.pool.reduce((a, b) => a + b, 0) === 31, '電腦只看到 31 顆蓋著的棋');
}
// 9. 電腦會吃送上門的大子、會逃
{
  const g = setup([[sq(3, 1), 4], [sq(3, 2), -2], [sq(5, 1), -5]], [[sq(7, 3), 3]]);
  // 黑仕在旁邊（仕比俥大）：紅俥要逃；黑馬可吃 → 換成紅方能吃的情況
  const g2 = setup([[sq(3, 1), 2], [sq(3, 2), -4]], [[sq(7, 3), 3], [sq(7, 0), -3]]);
  const v2 = viewOf(g2); const m2 = search(v2.board, v2.pool, R.RED, 'normal');
  ok(m2.from === sq(3, 1) && m2.to === sq(3, 2), '仕吃送上門的車');
  const v = viewOf(g); const m = search(v.board, v.pool, R.RED, 'hard');
  ok(m.from === sq(3, 1) && m.to !== sq(3, 2), '俥被仕盯上會逃走');
}
// 10. 電腦對打：每局都能正常結束、不會走不合法的棋
for (const [a, b] of [['easy', 'easy'], ['normal', 'easy'], ['hard', 'normal']]) {
  let wins = { [a]: 0, [b]: 0, draw: 0 };
  const games = a === 'hard' ? 2 : 4;
  for (let k = 0; k < games; k++) {
    const g = R.newGame(1000 + k); const last = {};
    let guard = 0;
    while (!g.over && guard++ < 600) {
      const lv = g.turn === R.A ? (k % 2 ? b : a) : (k % 2 ? a : b);
      const v = viewOf(g);
      const m = search(v.board, v.pool, g.color[g.turn], lv, { time: 150, last: last[g.turn], quiet: g.quiet });
      R.play(g, m.from, m.to); last[g.turn * -1] = [m.from, m.to];
    }
    ok(g.over, `電腦對打要能結束（${a} vs ${b}）`);
    const wl = !g.winner ? 'draw' : ((g.winner === R.A) === (k % 2 === 0) ? a : b);
    wins[wl === a && a === b ? a : wl]++;
  }
  console.log(`  ${a} vs ${b}：`, JSON.stringify(wins));
}
console.log(fail ? `暗棋：${fail}/${n} 項失敗` : `暗棋：${n} 項全部通過`);
if (fail) process.exit(1);
