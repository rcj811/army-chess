// 大老二規則測試：牌型、大小、第一手梅花 3、過牌清桌、計分
import assert from 'assert';
import { combo, beats, moves, newMatch, act, whyNot, penalty, viewFor } from '../src/game.js';
const K = (r, s) => ' 3 4 5 6 7 8 9 10 J Q K A 2'.trim().split(' ').indexOf(r) * 4 + '♣♦♥♠'.indexOf(s);
const H = str => str.split(' ').map(t => K(t.slice(0, -1), t.slice(-1)));
const C = (str, f) => combo(H(str), f);
let ok = 0; const t = (name, f) => { f(); ok++; console.log('  ✓ ' + name); };
t('單張：2 最大、同點數比花色 ♠ > ♥ > ♦ > ♣', () => { assert(beats(C('2♣'), C('A♠'))); assert(beats(C('3♠'), C('3♥'))); assert(!beats(C('3♦'), C('3♥'))); });
t('對子：要同點數，比最大那張', () => { assert(C('5♣ 5♠').t === 'pair'); assert(!C('5♣ 6♠')); assert(beats(C('5♦ 5♠'), C('5♣ 5♥'))); });
t('三張、四張不能單獨出（台灣玩法）', () => { assert(!C('7♣ 7♦ 7♥')); assert(!C('7♣ 7♦ 7♥ 7♠')); });
t('順子大小：34567 最小、10JQKA、A2345、23456 最大', () => {
  const a = C('3♣ 4♦ 5♥ 6♠ 7♣'), b = C('10♣ J♦ Q♥ K♠ A♣'), c = C('A♣ 2♦ 3♥ 4♠ 5♣'), d = C('2♣ 3♦ 4♥ 5♠ 6♣');
  assert([a, b, c, d].every(x => x.t === 'straight')); assert(beats(b, a) && beats(c, b) && beats(d, c)); assert(!C('J♣ Q♦ K♥ A♠ 2♣'), 'JQKA2 不算順子'); });
t('同花預設不算；打開「同花算牌型」才算，而且只能壓同花', () => { assert(!C('3♥ 6♥ 9♥ J♥ K♥')); const f = C('3♥ 6♥ 9♥ J♥ K♥', true); assert(f.t === 'flush'); assert(!beats(f, C('10♣ J♦ Q♥ K♠ A♣'))); assert(beats(C('3♠ 6♠ 9♠ J♠ K♠', true), f)); assert(!beats(C('4♣ 4♦ 4♥ 9♠ 9♣', true), f)); });
t('葫蘆比三張、鐵支比四張', () => { assert(beats(C('9♣ 9♦ 9♥ 3♠ 3♣'), C('8♣ 8♦ 8♥ A♠ A♣'))); assert(beats(C('5♣ 5♦ 5♥ 5♠ 3♣'), C('4♣ 4♦ 4♥ 4♠ 2♣'))); });
t('葫蘆不能壓順子、順子不能壓葫蘆；鐵支、同花順可以壓任何五張，同花順 > 鐵支', () => { const s = C('9♣ 10♦ J♥ Q♠ K♣'), f = C('3♣ 3♦ 3♥ 4♠ 4♣'), q = C('3♣ 3♦ 3♥ 3♠ 4♣'), sf = C('3♦ 4♦ 5♦ 6♦ 7♦'); assert(sf.t === 'sf'); assert(!beats(f, s) && !beats(s, f)); assert([s, f].every(x => beats(q, x) && beats(sf, x))); assert(beats(sf, q) && !beats(q, sf) && !beats(f, q) && !beats(s, sf));
  const st = newMatch({}, [0, 1, 2, 3].map(i => ({ name: 'P' + i })), () => 0.3); st.opening = false; st.turn = 1; st.last = { s: 0, ks: [], c: s }; const ks = H('3♣ 3♦ 3♥ 4♠ 4♣'); st.hands[1] = [...ks, 50]; assert.match(whyNot(st, 1, ks), /葫蘆不能壓順子/); assert(!act(st, 1, { a: 'play', ks, step: st.step })); assert(!moves(st.hands[1], s).length); });
t('鐵支、同花順可以壓單張和對子；葫蘆不行', () => { assert(beats(C('3♣ 3♦ 3♥ 3♠ 4♣'), C('2♠'))); assert(beats(C('3♦ 4♦ 5♦ 6♦ 7♦'), C('2♥ 2♠'))); assert(!beats(C('9♣ 9♦ 9♥ 3♠ 3♣'), C('4♠'))); assert(!beats(C('2♠'), C('3♣ 3♦ 3♥ 3♠ 4♣'))); });
t('張數不同不能壓（單張不能壓對子）', () => { assert(!beats(C('2♠'), C('3♣ 3♦'))); assert(!beats(C('2♥ 2♠'), C('3♣ 4♦ 5♥ 6♠ 7♣'))); });
// 牌局流程（固定手牌）
const seats = [0, 1, 2, 3].map(i => ({ uid: 'u' + i, name: 'P' + i }));
function game() { const st = newMatch({}, seats, () => 0.3); return st; }
t('拿梅花 3 的人先出，第一手一定要含梅花 3', () => { const st = game(), f = st.first; assert(st.hands[f].includes(0)); const no = st.hands[f].find(k => k !== 0);
  assert(whyNot(st, f, [no]).includes('梅花 3')); assert(!act(st, f, { a: 'play', ks: [no], step: st.step })); assert(act(st, f, { a: 'play', ks: [0], step: st.step })); assert(!act(st, f, { a: 'play', ks: [0], step: st.step }), '重送無效'); });
t('自由出時不能不要；其他 3 家都不要就清桌，最後出牌的人重新自由出', () => { const st = game(), f = st.first; assert(!act(st, f, { a: 'pass', step: st.step })); act(st, f, { a: 'play', ks: [0], step: st.step });
  for (let i = 1; i <= 3; i++) assert(act(st, (f + i) % 4, { a: 'pass', step: st.step })); assert(st.last === null && st.turn === f); assert(viewFor(st, f).opt.lead); });
t('壓不過、張數不對會說原因', () => { const st = game(), f = st.first; act(st, f, { a: 'play', ks: [0], step: st.step }); const n = (f + 1) % 4; const two = st.hands[n].slice(0, 2); assert(whyNot(st, n, two) !== ''); });
t('計分：剩幾張扣幾分，10 張以上 ×2、13 張 ×3，贏家拿全部', () => { assert.equal(penalty(3), 3); assert.equal(penalty(10), 20); assert.equal(penalty(13), 39);
  const st = game(); st.hands = [[0], H('5♣ 6♣'), H('7♣ 7♦ 8♣ 8♦ 9♣ 9♦ 10♣ 10♦ J♣ J♦'), H('3♦ 3♥ 3♠ 4♣ 4♦ 4♥ 4♠ 5♦ 5♥ 5♠ 6♦ 6♥ 6♠')]; st.turn = 0; st.first = 0; st.opening = true;
  assert(act(st, 0, { a: 'play', ks: [0], step: st.step })); assert.equal(st.phase, 'over'); assert.deepEqual(st.pts, [2 + 20 + 39, -2, -20, -39]); assert.deepEqual(st.order, [0, 1, 2, 3]); });
t('提示找得到所有能壓的牌，而且全都真的壓得過', () => { const h = H('3♣ 3♦ 4♥ 5♠ 6♣ 7♦ 7♥ 7♠ 8♣ 9♦ 10♥ 2♠ 2♥'), last = C('6♠');
  const ms = moves(h, last); assert(ms.length > 0 && ms.every(m => beats(m.c, last))); assert(ms.some(m => m.ks.length === 1 && m.ks[0] === K('2', '♠')));
  const first = moves(h, null, true); assert(first.every(m => m.ks.includes(0))); assert(first.some(m => m.c.t === 'straight')); });
t('剩最後一手要拉：一張、對子、五張牌都算；兩張不成對不算；拆牌後會重新判斷', () => {
  const st = game(); st.opening = false; st.turn = 0; st.hands[0] = H('4♣ 9♣ 9♦'); st.hands[1] = H('5♣ 6♦ 8♥ 10♣'); st.hands[2] = H('6♣ J♦ Q♦ K♦ A♦ 2♦'); st.hands[3] = H('7♣ 8♣');
  const go = (s, str) => { assert(act(st, s, { a: 'play', ks: H(str), step: st.step })); return st.ev[st.ev.length - 1]; };
  assert.equal(go(0, '4♣').la, 1); assert.deepEqual(st.la, [true, false, false, false]); assert.equal(go(1, '5♣').la, undefined); assert.equal(go(2, '6♣').la, undefined, 'JQKA2 不是一手'); assert.equal(go(3, '7♣').la, 1);
  assert.equal(go(0, '9♣').la, 1, '拆對子出一張，剩一張再拉一次'); assert.equal(viewFor(st, 1).la[0], true); });
t('出過的牌整局留在桌上，清桌後也不收', () => { const st = game(), f = st.first; act(st, f, { a: 'play', ks: [0], step: st.step }); for (let i = 1; i <= 3; i++) act(st, (f + i) % 4, { a: 'pass', step: st.step });
  const v = viewFor(st, f); assert.equal(v.last, null); assert.equal(v.pile.length, 1); assert.equal(v.from, 1); });
console.log(`大老二規則測試通過（${ok} 項）`);
