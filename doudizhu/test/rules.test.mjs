// 鬥地主規則測試：所有牌型、大小、炸彈王炸、叫分、地主拿底牌、春天、計分
import assert from 'assert';
import { combo, beats, moves, newMatch, act, viewFor, whyNot } from '../src/game.js';
const RK = '3 4 5 6 7 8 9 10 J Q K A 2'.split(' ');
// 'J' → 那個點數下一張沒用過的花色；'小王' 52、'大王' 53
function H(str) { const used = {}; return str.split(' ').map(t => { if (t === '小王') return 52; if (t === '大王') return 53; const r = RK.indexOf(t); used[r] = (used[r] || 0); return r * 4 + used[r]++; }); }
const C = s => combo(H(s));
let ok = 0; const t = (name, f) => { f(); ok++; console.log('  ✓ ' + name); };
t('單張：2 比 A 大，小王、大王更大', () => { assert(beats(C('2'), C('A'))); assert(beats(C('小王'), C('2'))); assert(beats(C('大王'), C('小王'))); });
t('對子、三張、三帶一、三帶一對', () => { assert.equal(C('5 5').t, 'pair'); assert.equal(C('9 9 9').t, 'triple'); assert.equal(C('9 9 9 3').t, 't1'); assert.equal(C('9 9 9 3 3').t, 't2'); assert(!C('9 9 9 3 4')); assert(beats(C('10 10 10 3'), C('9 9 9 A'))); });
t('順子：5 張以上、連續、最多到 A（2 和王不能連）', () => { assert.equal(C('3 4 5 6 7').t, 'straight'); assert.equal(C('8 9 10 J Q K A').t, 'straight'); assert(!C('J Q K A 2')); assert(!C('3 4 5 6')); assert(beats(C('4 5 6 7 8'), C('3 4 5 6 7'))); assert(!beats(C('4 5 6 7 8 9'), C('3 4 5 6 7')), '張數要一樣'); });
t('連對：3 對以上、連續', () => { assert.equal(C('3 3 4 4 5 5').t, 'pairs'); assert(!C('3 3 4 4')); assert(!C('Q Q K K A A 2 2')); assert(beats(C('4 4 5 5 6 6'), C('3 3 4 4 5 5'))); });
t('飛機：不帶、帶單、帶對', () => { assert.equal(C('3 3 3 4 4 4').t, 'plane'); assert.equal(C('3 3 3 4 4 4 7 9').t, 'p1'); assert.equal(C('3 3 3 4 4 4 7 7 9 9').t, 'p2'); assert(!C('3 3 3 5 5 5'), '三張要連續');
  assert(beats(C('5 5 5 6 6 6 3 4'), C('3 3 3 4 4 4 9 10'))); assert(!C('3 3 3 4 4 4 小王 大王'), '翅膀不能是王炸'); assert.equal(C('3 3 3 4 4 4 5 5 5 6 6 6').t, 'plane'); });
t('四帶二、四帶兩對', () => { assert.equal(C('8 8 8 8 3 5').t, 'f1'); assert.equal(C('8 8 8 8 3 3 5 5').t, 'f2'); assert(beats(C('9 9 9 9 3 4'), C('8 8 8 8 A 2'))); });
t('炸彈壓所有非炸彈；大炸彈壓小炸彈；王炸最大', () => { const b = C('3 3 3 3'), b2 = C('4 4 4 4'), r = C('小王 大王');
  assert.equal(b.t, 'bomb'); assert.equal(r.t, 'rocket'); assert(beats(b, C('2'))); assert(beats(b, C('3 4 5 6 7 8 9 10 J Q K A'))); assert(beats(b2, b) && !beats(b, b2)); assert(beats(r, b2) && !beats(b2, r)); assert(!beats(C('2 2'), b)); });
t('不同牌型不能互壓', () => { assert(!beats(C('2 2'), C('3'))); assert(!beats(C('A A A 3'), C('3 3 3 4 4'))); });
t('提示：找到的牌全都壓得過；自由出時包含各種牌型', () => { const h = H('3 3 3 4 4 4 5 6 7 8 9 9 9 9 2 小王 大王');
  const free = moves(h, null), ts = new Set(free.map(m => m.c.t)); for (const x of ['single', 'pair', 'triple', 't1', 'straight', 'plane', 'p1', 'bomb', 'rocket', 'f1']) assert(ts.has(x), '少了 ' + x);
  const last = C('10 J Q K A'); const ms = moves(h, last); assert(ms.every(m => beats(m.c, last))); assert(ms.some(m => m.c.t === 'bomb') && ms.some(m => m.c.t === 'rocket')); });
// 牌局流程
const seats = [0, 1, 2].map(i => ({ uid: 'u' + i, name: 'P' + i }));
t('叫分：每人一次、要比前面高；叫 3 分直接當地主並拿走 3 張底牌', () => { const st = newMatch({}, seats, () => 0.1), a = st.turn;
  assert.equal(st.hands.every(h => h.length === 17), true); assert.equal(st.bottom.length, 3); assert.equal(viewFor(st, a).bottom, null, '叫分時看不到底牌');
  assert(act(st, a, { a: 'bid', v: 1, step: st.step })); const b = (a + 1) % 3; assert(!act(st, b, { a: 'bid', v: 1, step: st.step }), '不能叫一樣的分'); assert(act(st, b, { a: 'bid', v: 3, step: st.step }));
  assert.equal(st.phase, 'play'); assert.equal(st.lord, b); assert.equal(st.hands[b].length, 20); assert.equal(st.turn, b); assert.deepEqual(viewFor(st, a).bottom.length, 3); });
t('叫完一輪：分數最高的人當地主', () => { const st = newMatch({}, seats, () => 0.1), a = st.turn; act(st, a, { a: 'bid', v: 2, step: st.step }); act(st, (a + 1) % 3, { a: 'bid', v: 0, step: st.step }); act(st, (a + 2) % 3, { a: 'bid', v: 0, step: st.step }); assert.equal(st.lord, a); assert.equal(st.bid, 2); });
t('三家都不叫就重新發牌', () => { const st = newMatch({}, seats, () => 0.1), a = st.turn, before = JSON.stringify(st.hands); for (let i = 0; i < 3; i++) act(st, (a + i) % 3, { a: 'bid', v: 0, step: st.step });
  assert.equal(st.phase, 'bid'); assert.equal(st.redeals, 1); assert.notEqual(JSON.stringify(st.hands), before); assert.equal(st.turn, (a + 1) % 3); });
function lordGame() { const st = newMatch({}, seats, () => 0.1), a = st.turn; act(st, a, { a: 'bid', v: 3, step: st.step }); return st; }
t('兩家都不要就清桌；壓不過會說原因', () => { const st = lordGame(), L = st.lord; const k = st.hands[L][0]; assert(act(st, L, { a: 'play', ks: [k], step: st.step }));
  const n = (L + 1) % 3, small = st.hands[n].find(x => x < k); if (small != null) assert(whyNot(st, n, [small]) !== '');
  act(st, n, { a: 'pass', step: st.step }); act(st, (L + 2) % 3, { a: 'pass', step: st.step }); assert.equal(st.last, null); assert.equal(st.turn, L); });
t('春天：地主一路出完，農民一張都沒出 → ×2；炸彈再 ×2', () => { const st = lordGame(), L = st.lord; st.hands[L] = H('3 3 3 3 5'); st.bid = 3;
  act(st, L, { a: 'play', ks: st.hands[L].slice(0, 4), step: st.step }); for (const i of [1, 2]) act(st, (L + i) % 3, { a: 'pass', step: st.step });
  act(st, L, { a: 'play', ks: [...st.hands[L]], step: st.step }); assert.equal(st.phase, 'over'); assert.equal(st.spring, 1); assert.equal(st.mult, 3 * 2 * 2);
  const f = [0, 1, 2].filter(i => i !== L); assert.equal(st.pts[L], 24); f.forEach(i => assert.equal(st.pts[i], -12)); assert.equal(st.pts.reduce((a, b) => a + b), 0); });
t('農民贏：地主賠兩份，兩個農民各拿一份', () => { const st = lordGame(), L = st.lord, F = (L + 1) % 3; st.bid = 1; const k = st.hands[L].find(x => x < 52 && x >> 2 < 5); st.hands[F] = [52];
  act(st, L, { a: 'play', ks: [k], step: st.step }); act(st, F, { a: 'play', ks: [52], step: st.step }); assert.equal(st.phase, 'over'); assert.equal(st.spring, 2, '地主只出一手：反春'); assert.equal(st.pts[L], -4); assert.equal(st.pts[F], 2); });
console.log(`鬥地主規則測試通過（${ok} 項）`);
