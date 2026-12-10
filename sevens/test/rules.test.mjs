// 排7接龍規則測試＋電腦對打模擬
import assert from 'assert';
import { newMatch, act, options, whyNot, viewFor, card, START, rank, suit } from '../src/game.js';
import { aiAct } from '../src/ai.js';
const seats = [0, 1, 2, 3].map(i => ({ ai: true, name: 'c' + i, z: 'phd' }));
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const st = newMatch({}, seats, rnd);
assert.equal(st.hands.flat().length, 52); assert.equal(new Set(st.hands.flat()).size, 52); assert(st.hands.every(h => h.length === 13));
assert(st.hands[st.turn].includes(START)); assert.deepEqual(options(st, st.turn).play, [START]); console.log('  ✓ 發牌 13 張×4，拿黑桃 7 的人先出，只能出黑桃 7');
const other = st.hands[st.turn].find(k => k !== START);
assert.equal(act(st, st.turn, { a: 'play', k: other }), false); assert.equal(act(st, st.turn, { a: 'pass' }), false); assert.equal(act(st, (st.turn + 1) % 4, { a: 'pass' }), false);
assert(act(st, st.turn, { a: 'play', k: START })); assert.deepEqual(st.rows[0], [7, 7]); console.log('  ✓ 不能亂出、有牌不能過、沒輪到不能動');
assert.match(whyNot([[7, 7], null, null, null], card(1, 6), false), /紅心還沒開/); assert.match(whyNot([[5, 9], null, null, null], card(0, 3), false), /黑桃 4/);
assert.equal(whyNot([[5, 9], null, null, null], card(0, 10), false), ''); assert.equal(whyNot([null, null, null, null], card(2, 7), false), ''); console.log('  ✓ 不能出的原因說得清楚');
// 電腦對打很多場：每場一定有人出完，牌一定守恆，不會卡死
const lv = ['easy', 'normal', 'hard'], wins = { easy: 0, normal: 0, hard: 0 };
for (let g = 0; g < 600; g++) {
  const L = [lv[g % 3], lv[(g + 1) % 3], lv[(g + 2) % 3], 'normal'];
  const s = newMatch({}, L.map((l, i) => ({ ai: true, name: l, z: 'phd', level: l })), rnd); let guard = 0;
  while (s.phase === 'play') { const i = s.turn; assert(act(s, i, aiAct(viewFor(s, i), L[i])), '電腦的動作要合法'); assert(++guard < 400, '卡死'); }
  assert.equal(s.hands[s.winner].length, 0); assert.equal(s.hands.flat().length + s.rows.reduce((a, r) => a + (r ? r[1] - r[0] + 1 : 0), 0), 52);
  assert.equal(s.order[0], s.winner); if (s.winner < 3) wins[L[s.winner]]++;
}
console.log('  ✓ 600 場電腦對打都正常結束、牌數守恆。勝場（前三家）', JSON.stringify(wins));
assert(wins.hard > wins.easy, '困難要比簡單強');
console.log('排7接龍規則測試通過');
