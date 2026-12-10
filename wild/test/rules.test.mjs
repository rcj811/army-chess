import assert from 'assert';
import { act, newMatch, options, viewFor, whyNot, DEFAULT_CFG, PRESETS, waiting } from '../src/game.js';
import { deck, WILD, W4 } from '../src/cards.js';
import { aiAct } from '../src/ai.js';
import { think } from '../src/think.js';
think.ms = 4; // 測試時少想一點，跑快些
const R = k => k, Y = k => 13 + k, G = k => 26 + k, B = k => 39 + k, off = { stack: false, jump: false, seven: false, until: false, chal: false };
let cnt = 0; const T = (n, f) => { f(); cnt++; console.log('  ✓', n); };
const mk = (hands, pile, cfg = {}, o = {}) => { const n = hands.length, st = newMatch({ ...DEFAULT_CFG, ...off, goal: 0, n, ...cfg }, hands.map((_, i) => ({ ai: true, name: 'p' + i }))); st.first = 0; Object.assign(st, { hands: hands.map(h => h.slice()), pile: [pile], color: Math.floor(pile / 13), turn: 0, dir: 1, ...o }); return st; };
const go = (st, s, a) => act(st, s, { step: st.step, ...a });
const X = [R(1), R(2), R(3)];
T('一副 108 張', () => { const d = deck(); assert.equal(d.length, 108); assert.equal(d.filter(k => k === WILD).length, 4); assert.equal(d.filter(k => k === R(0)).length, 1); assert.equal(d.filter(k => k === B(12)).length, 2); });
T('同色、同號、變色能出，其他不行且有原因', () => { const c = { top: R(5), color: 0 }; assert.equal(whyNot(c, R(9)), ''); assert.equal(whyNot(c, B(5)), ''); assert.equal(whyNot(c, WILD), ''); assert.match(whyNot(c, B(6)), /要出紅色/); assert.match(whyNot({ top: WILD, color: 3 }, R(1)), /指定藍色/); });
T('跳過、迴轉、兩人迴轉等於再出一次', () => {
  let s = mk([[R(10), ...X], X, X], R(5)); go(s, 0, { a: 'play', k: R(10) }); assert.equal(s.turn, 2);
  s = mk([[R(11), ...X], X, X], R(5)); go(s, 0, { a: 'play', k: R(11) }); assert.equal(s.turn, 2); assert.equal(s.dir, -1);
  s = mk([[R(11), ...X], X], R(5)); go(s, 0, { a: 'play', k: R(11) }); assert.equal(s.turn, 0);
});
T('加二：下一家直接摸 2 並跳過', () => { const s = mk([[R(12), ...X], X, X], R(5)); go(s, 0, { a: 'play', k: R(12) }); assert.equal(s.hands[1].length, 5); assert.equal(s.turn, 2); assert.equal(s.pend, 0); });
T('疊加：加二→加二→加四，最後一家全摸；加二不能疊加四', () => {
  const s = mk([[R(12), ...X], [B(12), ...X], [W4, ...X], [G(12), ...X]], R(5), { stack: true });
  go(s, 0, { a: 'play', k: R(12) }); assert(!go(s, 1, { a: 'play', k: R(1) })); go(s, 1, { a: 'play', k: B(12) }); go(s, 2, { a: 'play', k: W4, c: 2 }); assert.equal(s.pend, 8); assert.deepEqual(options(s, 3).play, []); go(s, 3, { a: 'take' }); assert.equal(s.hands[3].length, 12); assert.equal(s.turn, 0); assert.equal(s.color, 2);
});
T('質疑成功：出牌的人摸 4，質疑的人照常出牌', () => { const s = mk([[W4, R(1), B(2)], X, X], R(5), { chal: true }); go(s, 0, { a: 'play', k: W4, c: 3 }); assert.equal(s.turn, 1); assert(options(s, 1).chal); go(s, 1, { a: 'chal' }); assert.equal(s.hands[0].length, 6); assert.equal(s.turn, 1); assert.equal(s.hands[1].length, 3); assert(options(s, 1).draw); });
T('質疑失敗：自己摸 6 並跳過', () => { const s = mk([[W4, G(1), B(2)], X, X], R(5), { chal: true }); go(s, 0, { a: 'play', k: W4, c: 3 }); go(s, 1, { a: 'chal' }); assert.equal(s.hands[1].length, 9); assert.equal(s.turn, 2); });
T('摸牌：能出就可選擇出或不出，不能出自動換人', () => {
  let s = mk([[B(1), B(2)], X], R(5)); s.deck.push(R(9)); go(s, 0, { a: 'draw' }); assert.equal(s.drawn, R(9)); assert.deepEqual(options(s, 0).play, [R(9)]); assert(go(s, 0, { a: 'pass' })); assert.equal(s.turn, 1);
  s = mk([[B(1), B(2)], X], R(5)); s.deck.push(G(9)); go(s, 0, { a: 'draw' }); assert.equal(s.turn, 1); assert.equal(s.hands[0].length, 3);
  s = mk([[B(1), B(2)], X], R(5), { until: true }); s.deck.push(R(9), G(9), G(8)); go(s, 0, { a: 'draw' }); assert.equal(s.drawn, R(9)); assert.equal(s.hands[0].length, 5);
});
T('沒喊最後一張會被抓，喊了就安全，下一家行動後不能再抓', () => {
  let s = mk([[R(1), B(2)], X, X], R(5)); go(s, 0, { a: 'play', k: R(1) }); assert.equal(s.risk, 0); assert(options(s, 0).call); assert(act(s, 2, { a: 'catch', s: 0 })); assert.equal(s.hands[0].length, 3); assert(!act(s, 1, { a: 'catch', s: 0 }));
  s = mk([[R(1), B(2)], X, X], R(5)); assert(act(s, 0, { a: 'call' })); go(s, 0, { a: 'play', k: R(1) }); assert.equal(s.risk, null); assert(s.called[0]);
  s = mk([[R(1), B(2)], X, X], R(5)); go(s, 0, { a: 'play', k: R(1) }); assert(act(s, 0, { a: 'call' })); assert(!act(s, 1, { a: 'catch', s: 0 }));
  s = mk([[R(1), B(2)], X, X], R(5)); go(s, 0, { a: 'play', k: R(1) }); go(s, 1, { a: 'play', k: R(2) }); assert(!act(s, 2, { a: 'catch', s: 0 }));
});
T('搶出：同色同號沒輪到也能出，從他繼續', () => { const s = mk([X, [G(1), G(2)], [R(5), B(1), B(2)]], R(5), { jump: true }); assert.deepEqual(options(s, 2).jump, [R(5)]); assert(go(s, 2, { a: 'play', k: R(5) })); assert.equal(s.turn, 0); const t = mk([X, X, [R(5), B(1)]], R(5)); assert(!go(t, 2, { a: 'play', k: R(5) })); });
T('7 換手牌、0 全部傳牌', () => {
  let s = mk([[R(7), B(1), B(2)], [G(1)], [Y(1), Y(2)]], R(5), { seven: true }); assert(!go(s, 0, { a: 'play', k: R(7) })); go(s, 0, { a: 'play', k: R(7), to: 1 }); assert.deepEqual(s.hands[0], [G(1)]); assert.equal(s.risk, null); assert(s.called[0]);
  s = mk([[R(0), B(1)], [G(1), G(2)], [Y(1), Y(2), Y(3)]], R(5), { seven: true }); go(s, 0, { a: 'play', k: R(0) }); assert.deepEqual(s.hands[1], [B(1)]); assert.equal(s.hands[0].length, 3);
});
T('最後一張是加二：下一家先摸再算分', () => { const s = mk([[R(12)], [WILD, B(5)], [B(12)]], R(5), {}, {}); s.deck.push(R(1), R(2)); go(s, 0, { a: 'play', k: R(12) }); assert.equal(s.phase, 'over'); assert.equal(s.result.gain, 50 + 5 + 3 + 20); });
T('重送、過期、亂來的動作都不影響牌局', () => { const s = mk([[R(1), R(2), B(3)], X], R(5)); const st = s.step; act(s, 0, { a: 'play', k: R(1), step: st }); const j = JSON.stringify(s); for (const a of [{ a: 'play', k: R(2), step: st }, { a: 'play', k: 99, step: s.step }, { a: 'draw', step: s.step }, { a: 'x' }, null, { a: 'catch', s: 0 }]) assert(!act(s, 0, a)); assert.equal(JSON.stringify(s), j); });
T('看不到別人的手牌', () => { const s = mk([[R(1), R(2)], [B(7), B(8)], X], R(5)); s.deck.push(Y(9)); go(s, 0, { a: 'draw' }); const v = viewFor(s, 1); assert.equal(v.hands, null); assert.equal(v.deck, undefined); assert(!v.ev.some(e => e.ks)); assert(viewFor(s, 0).ev.some(e => e.ks)); });

// 大量模擬：任何時候總牌數都是 108 且沒有多出來的牌，每一場都會結束
const full = deck().sort((a, b) => a - b).join(); let games = 0, steps = 0;
for (const [, [, p]] of Object.entries(PRESETS)) for (const n of [2, 3, 4, 6, 8]) for (let g = 0; g < 40; g++) {
  const st = newMatch({ ...DEFAULT_CFG, ...p, goal: 200, n }, Array.from({ length: n }, (_, i) => ({ ai: true, name: 'p' + i }))), lv = ['easy', 'normal', g % 20 ? 'normal' : 'hard'];
  let c = 0; while (st.phase !== 'over') {
    if (++c > 20000) throw new Error('沒有結束'); steps++;
    if (st.phase === 'play' && Math.random() < 0.3) for (let i = 0; i < n; i++) { const o = options(st, i); if (o && o.catch != null && Math.random() < 0.5) { act(st, i, { a: 'catch', s: o.catch }); break; } if (o && o.jump) { assert(act(st, i, { a: 'play', k: o.jump[0], to: (i + 1) % n, step: st.step })); break; } }
    if (st.phase === 'over') break; const i = waiting(st)[0]; assert(act(st, i, st.phase === 'end' ? { a: 'ready', step: st.step } : aiAct(viewFor(st, i), lv[i % 3])), '電腦出了不合法的牌');
    if (c % 7 === 0) assert.equal([...st.deck, ...st.pile, ...st.hands.flat()].sort((a, b) => a - b).join(), full);
  } games++;
}
console.log(`  ✓ 模擬 ${games} 場（${steps} 步），牌數守恆、每場都結束`);
// 強度：高手要明顯贏過輕鬆
const duel = (a, b, N, n = 4) => { let w = 0; for (let g = 0; g < N; g++) { const st = newMatch({ ...DEFAULT_CFG, goal: 0, n }, Array.from({ length: n }, () => ({ ai: true }))); const me = g % n; while (st.phase !== 'over') { const i = st.turn; act(st, i, aiAct(viewFor(st, i), i === me ? a : b)); if (st.risk != null && Math.random() < 0.6) act(st, (st.risk + 1) % n, { a: 'catch', s: st.risk }); } if (st.result.w === me) w++; } return w / N; };
const N = +process.argv[2] || 600, r = [['hard', 'easy', 2], ['hard', 'normal', 2], ['hard', 'easy', 4], ['normal', 'easy', 4], ['hard', 'normal', 4]].map(([a, b, n]) => [a, b, n, duel(a, b, a === 'hard' ? Math.ceil(N / 4) : N, n)]);
for (const x of r) console.log(`    ${x[2]} 人桌，1 位 ${x[0]} 對 ${x[1]}：勝率 ${(x[3] * 100).toFixed(1)}%（平均 ${100 / x[2]}%）`);
assert(r[0][3] > 0.5 && r[2][3] > 0.2); console.log(`變色大戰規則測試通過（${cnt} 項）`);
