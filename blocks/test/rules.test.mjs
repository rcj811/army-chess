// 方塊領地規則測試：node blocks/test/rules.test.mjs
import { SIZES, explain, PIECES, ORIENTS, TOTAL, newGame, play, genMoves, isLegal, replay, score, ranking, enc, SETUPS } from '../src/rules.js';
import { chooseMove } from '../src/ai.js';
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.error('✗', m); } else console.log('✓', m); };
ok(PIECES.length === 21 && TOTAL === 89, '21 種方塊共 89 格');
ok(ORIENTS.reduce((s, o) => s + o.length, 0) === 91, '不重複擺法共 91 種（標準值）');
// 每種方塊都是 1～5 格、互不相同
const keys = new Set(PIECES.map(p => ORIENTS[p.id].map(o => o.key).sort()[0])); ok(keys.size === 21, '21 種方塊形狀都不同');
let g = newGame(2);
let m = genMoves(g); ok(m.length > 0 && m.every(([f, t]) => isLegal(g, 1, f, t)), `兩人開局有 ${m.length} 種合法第一步`);
ok(!isLegal(g, 1, enc(0, 0), 0), '第一步沒蓋住起點不行');
play(g, enc(0, 0), 4 * 14 + 4); ok(g.turn === 2, '換橘方');
ok(!isLegal(g, 2, enc(0, 0), 0), '橘方第一步也要蓋起點');
play(g, enc(0, 0), 9 * 14 + 9);
ok(!isLegal(g, 1, enc(0, 0), 4 * 14 + 5), '同色邊碰邊不行');
ok(isLegal(g, 1, enc(1, 0), 5 * 14 + 5), '同色角碰角可以');
 ok(!isLegal(g, 1, enc(0, 0), 5 * 14 + 5), '用過的方塊不能再用');
ok(!isLegal(g, 1, enc(0, 0), 7 * 14 + 7), '沒碰到自己的角不行');
ok(!isLegal(g, 1, enc(0, 0), 4 * 14 + 4), '不能疊在已放的格子上');
let threw = false; try { play(g, enc(0, 0), 0); } catch { threw = true; } ok(threw, '不合法的步會丟錯誤');
{ // 放不下的原因
  const h = newGame(2), n = 14; h.placed[1] = h.placed[2] = 5;
  for (const [x, y] of [[6, 11], [6, 12], [6, 13], [4, 10], [5, 10]]) h.board[y * n + x] = 1;
  const k = ORIENTS[19].findIndex(o => JSON.stringify(o.cells) === '[[0,0],[0,1],[1,1],[2,1],[1,2]]');
  const w = explain(h, 1, enc(19, k), 11 * n + 3);
  ok(!w.ok && w.reason === 'edge' && w.bad[0] === 12 * n + 6, '原因：邊碰邊，指出卡住的那格');
  ok(explain(newGame(2), 1, enc(0, 0), 0).reason === 'start', '原因：第一塊沒蓋起點');
  const e = explain(h, 1, enc(0, 0), 2 * n + 2); ok(e.reason === 'corner', '原因：沒有角碰角');
  ok(explain(h, 1, enc(0, 0), 12 * n + 6).reason === 'occupied', '原因：格子已經有方塊');
}
// 電腦對打把整局下完，檢查每一步都合法、計分合理、可以重播
for (const np of [2, 4]) {
  for (const lv of ['easy', 'normal', 'hard']) {
    const h = newGame(np); let steps = 0;
    while (!h.over && steps < 200) { const mv = chooseMove(h, lv); if (!mv) break; play(h, mv[0], mv[1]); steps++; }
    const r = ranking(h);
    ok(h.over && r.every(x => x.score + x.left === TOTAL || x.score >= TOTAL), `${np} 人・${lv}：${steps} 步下完，分數 ${r.map(x => SETUPS[np].names[x.c - 1] + x.score).join(' ')}`);
    const again = replay(np, h.history);
    ok(again.over && again.board.every((v, i) => v === h.board[i]) && again.winner === h.winner, `${np} 人・${lv}：重播結果一樣`);
  }
}
// 大／超大棋盤：起點、整局下完、重播
for (const np of [2, 4]) for (const n of SIZES[np]) {
  const h = newGame(np, n); let steps = 0;
  ok(h.n === n && h.board.length === n * n, `${np} 人 ${n}×${n} 棋盤建立`);
  while (!h.over && steps < 300) { const mv = chooseMove(h, 'normal'); if (!mv) break; play(h, mv[0], mv[1]); steps++; }
  const again = replay(np, h.history, n);
  ok(h.over && again.board.every((v, i) => v === h.board[i]), `${np} 人 ${n}×${n}：${steps} 步下完，起點 ${JSON.stringify(h.starts[0])}，重播一致`);
}
if (fail) { console.error(fail + ' 項失敗'); process.exit(1); }
console.log('全部通過');
