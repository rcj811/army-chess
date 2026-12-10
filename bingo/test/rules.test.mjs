import assert from 'assert';
import * as G from '../src/game.js';
const keys = new Set();
for (let no = 0; no < 20000; no++) { const c = G.card(12345, no); for (let i = 0; i < 25; i++) if (i !== 12) assert(c[i] > (i % 5) * 15 && c[i] <= (i % 5) * 15 + 15); assert.equal(new Set(c).size, 25); keys.add(c.join()); }
assert.equal(keys.size, 20000); assert.equal(G.LINES.length, 12); console.log('  ✓ 兩萬張卡片格式正確、沒有重複');
const c = G.card(1, 1); for (const l of G.LINES) { const hit = new Set(l.map(i => c[i]).filter(Boolean)); assert.equal(G.fullLines(c, hit).length, 1); const one = [...hit][0]; hit.delete(one); assert.equal(G.fullLines(c, hit).length, 0); const n = G.near(c, hit); assert.equal(n.best, 1); assert(n.want.has(one)); }
console.log('  ✓ 12 條線（橫、直、斜、中間免費格）判定正確');
const st = G.newGame({ n: 4 }); st.fill = true; G.newRound(st); assert.equal(st.seats.length, 4); G.addHuman(st, 'a', 'A'); assert.equal(st.seats.length, 4); const a = st.seats.find(s => s.uid === 'a'), id = a.id * 1000;
assert(!G.buy(st, a, [id, id])); assert(!G.buy(st, a, [0, 1, 2, 3, 4].map(i => id + i))); assert(!G.buy(st, a, [id + 1000])); assert(!G.buy(st, a, [])); assert(!G.canStart(st));
assert(G.buy(st, a, [id, id + 1, id + 2, id + 3])); assert.equal(a.coins, 800); assert(!G.buy(st, a, [id + 5])); assert(G.unbuy(st, a)); assert.equal(a.coins, 1000); console.log('  ✓ 買卡：最多 4 張、不能重複、不能買別人的、可退卡');
assert(!G.ready(st, a)); G.buy(st, a, [id]); for (const s of st.seats) if (s.ai) G.aiBuy(st, s); assert(!G.canStart(st)); assert(G.ready(st, a)); assert(G.canStart(st)); console.log('  ✓ 買了卡還要按準備好了，全部按好才能開始'); let balls = 0, ties = 0; const N = 2000;
for (let g = 0; g < N; g++) {
  for (const s of st.seats) if (!s.cards.length) assert(G.aiBuy(st, s)); assert(st.seats.every(s => s.cards.length >= 1 && s.cards.length <= 4)); assert(G.canStart(st)); st.phase = 'play'; const sum = st.seats.reduce((t, s) => t + s.coins, 0) + G.pot(st);
  while (st.phase === 'play') { const p = JSON.stringify(G.pub(st)); assert(!p.includes('deck')); assert.equal(st.win.length, 0); G.draw(st); assert(st.k <= 75); }
  assert.equal(st.seats.reduce((t, s) => t + s.coins, 0), sum); balls += st.k; if (new Set(st.win.map(w => w.s)).size > 1) ties++;
  const hit = new Set(st.deck.slice(0, st.k - 1)); for (const s of st.seats) for (const n of s.cards) assert.equal(G.fullLines(G.card(st.seed, n), hit).length, 0); G.newRound(st); assert(st.seats.every(s => !s.cards.length));
}
console.log(`  ✓ 模擬 ${N} 場：最先連線就結束、獎池分完不多不少；平均 ${(balls / N).toFixed(1)} 球、平手 ${(ties / N * 100).toFixed(1)}%`);
console.log('賓果規則測試通過');
