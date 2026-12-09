// 方塊領地規則測試：node blocks/test/rules.test.mjs
import { PIECES, ORIENTS, TOTAL, newGame, play, genMoves, isLegal, replay, score, ranking, enc, SETUPS } from '../src/rules.js';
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
if (fail) { console.error(fail + ' 項失敗'); process.exit(1); }
console.log('全部通過');
