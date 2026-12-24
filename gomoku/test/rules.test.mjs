// 五子棋規則、禁手、電腦棋力的基本檢查
import assert from 'assert';
import { newGame, play, replay, forbidden, coord, BLACK, WHITE, N } from '../src/rules.js';
import { think } from '../src/ai.js';
const S = t => (N - +t.slice(1)) * N + t.charCodeAt(0) - 65;
const B = (bl, wh = '') => { const b = new Int8Array(N * N); bl.split(' ').filter(Boolean).forEach(t => { b[S(t)] = BLACK; }); wh.split(' ').filter(Boolean).forEach(t => { b[S(t)] = WHITE; }); return b; };
assert.equal(coord(S('H8')), 'H8'); assert.equal(S('H8'), 112);
// 五連
const g = replay('free', 'H8 H9 I8 I9 J8 J9 K8 K9 L8'.split(' ').map(S));
assert(g.over && g.winner === BLACK && g.line.length === 5);
assert.throws(() => play(g, 0)); assert.throws(() => play(replay('free', [112]), 112));
// 長連：自由規則算贏，禁手規則黑不能下、白可以
const six = B('A1 B1 C1 E1 F1');
assert.equal(forbidden(six, S('D1')), 'overline');
const f6 = newGame('free'); f6.board.set(six); play(f6, S('D1')); assert(f6.over);
const w6 = newGame('renju'); w6.board.set(B('', 'A1 B1 C1 E1 F1')); w6.turn = WHITE; play(w6, S('D1')); assert.equal(w6.winner, WHITE);
// 三三、四四、四三
assert.equal(forbidden(B('G8 I8 H7 H9'), S('H8')), 'three');
assert.equal(forbidden(B('G8 I8 H7 H9', 'F8'), S('H8')), null, '一邊被擋就不是活三');
assert.equal(forbidden(B('E8 F8 G8 H5 H6 H7'), S('H8')), 'four');
assert.equal(forbidden(B('E8 F8 G8 H7 H9', 'D8'), S('H8')), null, '四三可以下');
assert.equal(forbidden(B('E8 F8 G8 I8 H7 H9 H6'), S('H8')), null, '成五優先於禁手');
assert.equal(forbidden(B('E8 F8 G8'), S('H8')), null, '單純一個活四');
assert.equal(forbidden(B('D8 F8 G8 J8'), S('H8')), 'four', '同一線上的雙四');
assert.equal(forbidden(B('E8 G8 H8 K8'), S('I8')), 'four', '同一線上的雙四');
assert.throws(() => { const r = newGame('renju'); r.board.set(B('G8 I8 H7 H9')); play(r, S('H8')); }, /三三禁手/);
// 電腦：會收五、會擋四、會擋活三、會抓連續衝四
for (const lv of ['easy', 'normal', 'hard', 'master']) {
  assert(['D8', 'I8'].includes(coord(think(B('E8 F8 G8 H8', 'E9 F9 G9 H9'), BLACK, 'free', lv))), lv + ' 收五');
  assert.equal(coord(think(B('E8 F8 G8 H8', 'D8 F9 G9'), WHITE, 'free', lv)), 'I8', lv + ' 擋四');
}
for (const lv of ['normal', 'hard']) assert(['E8', 'I8', 'D8', 'J8'].includes(coord(think(B('F8 G8 H8', 'A1 O15'), WHITE, 'free', lv))), lv + ' 擋活三');
// 整局電腦對打：每一步都合法、會結束，禁手規則黑棋不會下禁手
for (const rule of ['free', 'renju']) for (const [a, b] of [['normal', 'easy'], ['easy', 'normal']]) {
  const m = newGame(rule);
  while (!m.over) { const s = think(m.board, m.turn, rule, m.turn === BLACK ? a : b, 60); if (s < 0) break; play(m, s); }
  assert(m.over || m.history.length > 100);
}
console.log('五子棋測試通過');
