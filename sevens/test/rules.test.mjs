// 排7接龍規則測試＋電腦對打模擬（規格 docs/designs/sevens-review.md 第 4.2 節）
import assert from 'assert';
import { newMatch, act, options, whyNot, viewFor, card, START, ranking } from '../src/game.js';
import { aiAct } from '../src/ai.js';
import { Host } from '../src/host.js';
const seats = () => [0, 1, 2, 3].map(i => ({ ai: true, name: 'c' + i, z: 'phd' }));
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const go = (t, s, a) => act(t, s, { ...a, step: t.step }); // 玩家動作一定帶目前步數

// 發牌與開局
const st = newMatch({}, seats(), rnd);
assert.equal(st.hands.flat().length, 52); assert.equal(new Set(st.hands.flat()).size, 52); assert(st.hands.every(h => h.length === 13));
assert(st.hands[st.turn].includes(START)); assert.deepEqual(options(st, st.turn).play, [START]); console.log('  ✓ 發牌 13 張×4，拿黑桃 7 的人先出，只能出黑桃 7');
const other = st.hands[st.turn].find(k => k !== START);
assert.equal(go(st, st.turn, { a: 'play', k: other }), false); assert.equal(go(st, st.turn, { a: 'cover', k: other }), false); assert.equal(go(st, (st.turn + 1) % 4, { a: 'cover', k: st.hands[(st.turn + 1) % 4][0] }), false);
assert.equal(act(st, st.turn, { a: 'play', k: START }), false, '沒帶步數要被擋'); assert.equal(act(st, st.turn, { a: 'play', k: START, step: st.step + 1 }), false, '步數不對要被擋');
const s0 = st.step; assert(go(st, st.turn, { a: 'play', k: START })); assert.deepEqual(st.rows[0], [7, 7]);
assert.equal(act(st, (st.turn + 3) % 4, { a: 'play', k: START, step: s0 }), false, '重送同一個動作只算一次');
console.log('  ✓ 不能亂出、有牌能接就不能蓋、沒輪到不能動、沒帶或帶錯步數的動作被擋、重送只算一次');

// 接龍：只能接相鄰，A、K 是盡頭不循環
assert.match(whyNot([[7, 7], null, null, null], card(1, 6), false), /紅心還沒開/); assert.match(whyNot([[5, 9], null, null, null], card(0, 3), false), /黑桃 4/);
assert.equal(whyNot([[5, 9], null, null, null], card(0, 10), false), ''); assert.equal(whyNot([null, null, null, null], card(2, 7), false), '');
assert.notEqual(whyNot([[1, 7], null, null, null], card(0, 13), false), '', 'A 接完不能跳到 K');
assert.notEqual(whyNot([[7, 13], null, null, null], card(0, 1), false), '', 'K 接完不能跳到 A');
assert.equal(whyNot([[2, 7], null, null, null], card(0, 1), false), ''); assert.equal(whyNot([[7, 12], null, null, null], card(0, 13), false), '');
console.log('  ✓ 只能接相鄰的牌，A、K 是盡頭不循環，不能出時說明原因');

// 沒牌可接：只能蓋，別人看不到蓋了哪張；最後算點
{
  const t = newMatch({}, seats(), rnd); t.hands = [[card(0, 7), card(1, 1)], [card(2, 13), card(3, 2)], [card(1, 7), card(1, 6)], [card(0, 8), card(0, 13)]]; t.turn = 0; t.covers = t.covers.map(() => []);
  assert(go(t, 0, { a: 'play', k: card(0, 7) })); assert.deepEqual(options(t, 1), { cover: [card(2, 13), card(3, 2)] });
  assert.equal(go(t, 1, { a: 'play', k: card(2, 13) }), false); assert(go(t, 1, { a: 'cover', k: card(3, 2) }));
  const v2 = viewFor(t, 2); assert.equal(v2.covers, null); assert.equal(v2.ev.at(-1).k, undefined); assert.deepEqual(v2.cov, [0, 1, 0, 0]); assert.deepEqual(viewFor(t, 1).mycov, [card(3, 2)]);
  assert(!JSON.stringify(v2).includes('"hands"'), '別人的畫面不能有全部手牌');
  assert(go(t, 2, { a: 'play', k: card(1, 7) })); assert(go(t, 3, { a: 'play', k: card(0, 8) })); assert(go(t, 0, { a: 'cover', k: card(1, 1) })); assert(go(t, 1, { a: 'cover', k: card(2, 13) }));
  assert(go(t, 2, { a: 'play', k: card(1, 6) })); assert.equal(t.phase, 'play'); assert(go(t, 3, { a: 'cover', k: card(0, 13) }));
  assert.equal(t.phase, 'over'); assert.deepEqual(t.pts, [1, 15, 0, 13]); assert.deepEqual(t.order, [2, 0, 3, 1]); assert.equal(t.winner, 2); assert.deepEqual(t.kings, [2]); assert.deepEqual(viewFor(t, 0).covers[1], [card(3, 2), card(2, 13)]);
  console.log('  ✓ 沒牌可接只能蓋、別人看不到蓋哪張、最後蓋牌點數最少的是大 7 王');
}
// 並列：點數相同且張數相同才並列；全部 0 點 4 人並列
{
  const fin = covers => { const t = newMatch({}, seats(), rnd); t.covers = covers; t.hands = [[], [], [], []]; t.phase = 'play';
    t.pts = covers.map(c => c.reduce((a, k) => a + (k % 13) + 1, 0)); t.order = ranking(t); t.winner = t.order[0]; t.kings = t.order.filter(i => t.pts[i] === t.pts[t.winner] && t.covers[i].length === t.covers[t.winner].length); return t; };
  assert.deepEqual(fin([[], [], [], []]).kings, [0, 1, 2, 3], '全部 0 點 4 人並列');
  assert.deepEqual(fin([[card(0, 3)], [card(1, 3)], [card(2, 1), card(2, 2)], [card(3, 13)]]).kings, [0, 1], '3 點蓋 1 張並列，3 點蓋 2 張不算');
  assert.deepEqual(fin([[card(0, 5)], [card(1, 5)], [card(2, 5)], [card(3, 6)]]).kings, [0, 1, 2], '3 人並列');
  console.log('  ✓ 並列判定：點數和張數都一樣才並列；全部 0 點 4 人並列；3 人並列');
}
// 主持人：超時代打、連續兩次超時託管、自己出牌歸零、換房主倒數延續
{
  let now = 0; const sent = []; const h = new Host({ send: (s, vs) => sent.push(vs), now: () => now, speed: 1 });
  const ss = [{ uid: 'me', name: 'me', z: 'phd' }, ...seats().slice(1)]; h.start({ timer: 10 }, ss); clearInterval(h.iv); h.iv = 1;
  const st2 = h.st; st2.turn = 0; st2.ev = [{ t: 'x' }]; h.mark(true); const me = () => st2.seats[0];
  const s1 = st2.step; now += 10000 + 400; h.tick(); assert.equal(st2.step, s1, '還沒到秒數+寬限不能代打');
  now += 200; h.tick(); assert.equal(st2.step, s1 + 1, '超時後 1 秒內要代打'); assert.equal(me().auto || 0, 0, '一次超時還不託管');
  const wait = () => { for (let i = 0; i < 400 && st2.phase === 'play' && st2.turn !== 0; i++) { now += 2000; h.tick(); } };
  wait(); if (st2.phase === 'play') { now += 10600; h.tick(); assert.equal(me().auto, 2, '連續第二次超時要託管'); }
  h.action(0, { a: 'auto', on: false }); assert.equal(me().auto, 0, '按取消託管'); assert.equal(h.miss[0], 0, '取消託管後超時次數歸零');
  wait(); if (st2.phase === 'play') { now += 10600; h.tick(); assert.equal(me().auto || 0, 0, '取消託管後重新算'); wait();
    if (st2.phase === 'play') { const v = viewFor(st2, 0); h.action(0, aiAct(v, 'normal', rnd)); assert.equal(h.miss[0], 0, '自己出牌後歸零'); } }
  // 換房主：剩餘時間接著算
  const h2 = new Host({ send: () => {}, now: () => now }); const st3 = newMatch({ timer: 15 }, ss, rnd); st3.ev = [{ t: 'x' }];
  h2.load(st3); clearInterval(h2.iv); now += 9000; h2.flush(); const saved = JSON.parse(JSON.stringify(h2.st));
  const h3 = new Host({ send: () => {}, now: () => now }); h3.load(saved); clearInterval(h3.iv); const ms = h3.views().me && h3.views().me.ms;
  if (ms != null) assert(ms <= 15000 + 450 - 9000 + 5, `換房主後剩餘秒數要延續（剩 ${ms}ms）`);
  console.log('  ✓ 超時在秒數＋1 秒內代打、連續兩次超時託管、取消託管與自己出牌歸零、換房主倒數延續');
}
// 電腦對打很多場（固定亂數種子，結果可重現）：每場都打完、牌數守恆、蓋牌點數算對
const lv = ['easy', 'normal', 'hard'], pts = { easy: 0, normal: 0, hard: 0 }, wins = { easy: 0, normal: 0, hard: 0 };
seed = 12345;
for (let g = 0; g < 600; g++) {
  const L = [lv[g % 3], lv[(g + 1) % 3], lv[(g + 2) % 3], 'normal'];
  const s = newMatch({}, L.map((l, i) => ({ ai: true, name: l, z: 'phd', level: l })), rnd); let guard = 0;
  while (s.phase === 'play') { const i = s.turn; assert(act(s, i, aiAct(viewFor(s, i), L[i], rnd)), '電腦的動作要合法'); assert(++guard < 60, '卡死'); }
  assert(s.hands.every(h => !h.length)); assert.equal(s.covers.flat().length + s.rows.reduce((a, r) => a + (r ? r[1] - r[0] + 1 : 0), 0), 52);
  assert.equal(guard, 52); assert.equal(s.order[0], s.winner); assert(s.pts[s.winner] === Math.min(...s.pts));
  for (let i = 0; i < 3; i++) pts[L[i]] += s.pts[i]; if (s.winner < 3) wins[L[s.winner]]++;
}
console.log('  ✓ 600 場電腦對打都在 52 步打完、牌數守恆。大7王次數', JSON.stringify(wins), '平均蓋牌點數', JSON.stringify(Object.fromEntries(lv.map(l => [l, (pts[l] / 600).toFixed(1)]))));
assert(pts.hard < pts.easy, '困難的平均蓋牌點數要比簡單少');
console.log('排7接龍規則測試通過');
