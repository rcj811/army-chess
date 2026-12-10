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
assert.equal(act(st, st.turn, { a: 'play', k: other }), false); assert.equal(act(st, st.turn, { a: 'cover', k: other }), false); assert.equal(act(st, (st.turn + 1) % 4, { a: 'pass' }), false);
assert(act(st, st.turn, { a: 'play', k: START })); assert.deepEqual(st.rows[0], [7, 7]); console.log('  ✓ 不能亂出、有牌能接就不能蓋、沒輪到不能動');
assert.match(whyNot([[7, 7], null, null, null], card(1, 6), false), /紅心還沒開/); assert.match(whyNot([[5, 9], null, null, null], card(0, 3), false), /黑桃 4/);
assert.equal(whyNot([[5, 9], null, null, null], card(0, 10), false), ''); assert.equal(whyNot([null, null, null, null], card(2, 7), false), ''); console.log('  ✓ 不能出的原因說得清楚');
// 沒牌可接：只能蓋，別人的畫面看不到蓋了哪張
{
  const t = newMatch({}, seats, rnd); t.hands = [[card(0, 7), card(1, 1)], [card(2, 13), card(3, 2)], [card(1, 7), card(1, 6)], [card(0, 8), card(0, 13)]]; t.turn = 0; t.covers = t.covers.map(() => []);
  assert(act(t, 0, { a: 'play', k: card(0, 7) })); assert.deepEqual(options(t, 1), { cover: [card(2, 13), card(3, 2)] });
  assert.equal(act(t, 1, { a: 'play', k: card(2, 13) }), false); assert(act(t, 1, { a: 'cover', k: card(3, 2) }));
  const v2 = viewFor(t, 2); assert.equal(v2.covers, null); assert.equal(v2.ev.at(-1).k, undefined); assert.deepEqual(v2.cov, [0, 1, 0, 0]); assert.deepEqual(viewFor(t, 1).mycov, [card(3, 2)]);
  assert(act(t, 2, { a: 'play', k: card(1, 7) })); assert(act(t, 3, { a: 'play', k: card(0, 8) })); assert(act(t, 0, { a: 'cover', k: card(1, 1) })); assert(act(t, 1, { a: 'cover', k: card(2, 13) }));
  assert(act(t, 2, { a: 'play', k: card(1, 6) })); assert.equal(t.phase, 'play'); assert(act(t, 3, { a: 'cover', k: card(0, 13) }));
  assert.equal(t.phase, 'over'); assert.deepEqual(t.pts, [1, 15, 0, 13]); assert.deepEqual(t.order, [2, 0, 3, 1]); assert.equal(t.winner, 2); assert.deepEqual(viewFor(t, 0).covers[1], [card(3, 2), card(2, 13)]);
  console.log('  ✓ 沒牌可接只能蓋、別人看不到蓋哪張、最後蓋牌點數最少的是大 7 王');
}
// 電腦對打很多場：每場都打完、牌數守恆、蓋牌點數算對
const lv = ['easy', 'normal', 'hard'], pts = { easy: 0, normal: 0, hard: 0 }, wins = { easy: 0, normal: 0, hard: 0 };
for (let g = 0; g < 600; g++) {
  const L = [lv[g % 3], lv[(g + 1) % 3], lv[(g + 2) % 3], 'normal'];
  const s = newMatch({}, L.map((l, i) => ({ ai: true, name: l, z: 'phd', level: l })), rnd); let guard = 0;
  while (s.phase === 'play') { const i = s.turn; assert(act(s, i, aiAct(viewFor(s, i), L[i])), '電腦的動作要合法'); assert(++guard < 60, '卡死'); }
  assert(s.hands.every(h => !h.length)); assert.equal(s.covers.flat().length + s.rows.reduce((a, r) => a + (r ? r[1] - r[0] + 1 : 0), 0), 52);
  assert.equal(guard, 52); assert.equal(s.order[0], s.winner); assert(s.pts[s.winner] === Math.min(...s.pts));
  for (let i = 0; i < 3; i++) pts[L[i]] += s.pts[i]; if (s.winner < 3) wins[L[s.winner]]++;
}
console.log('  ✓ 600 場電腦對打都打完、牌數守恆。大7王次數', JSON.stringify(wins), '平均蓋牌點數', JSON.stringify(Object.fromEntries(lv.map(l => [l, (pts[l] / 600).toFixed(1)]))));
assert(wins.hard > wins.easy, '困難要比簡單強');
console.log('排7接龍規則測試通過');
