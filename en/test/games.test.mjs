// 三款新遊戲的規則測試：不開網頁，直接模擬很多場
import assert from 'assert';
import { makeHost } from '../games/kit/host.js';
import { G as F, W, H, slot, won, think } from '../games/four/rules.js';
import { G as S, same, near, mask, norm } from '../games/sketch/rules.js';
import { G as M, badSignal, split } from '../games/smugglers/rules.js';
import { DRAW, NOUN } from '../games/words.js';
import { isRude } from '../src/guest.js';
const R = n => Math.floor(Math.random() * n), ppl = (n, z = () => '') => Array.from({ length: n }, (_, i) => ({ uid: 'u' + i, name: 'P' + i, z: z(i) }));
// 可以自己撥時間的主持人
function rig(G, cfg, seats, off = new Set()) { const c = { t: Date.now(), views: {} }, real = Date.now; Date.now = () => c.t; const Host = makeHost(G); c.h = new Host({ send: (s, v) => { c.views = JSON.parse(JSON.stringify(v)); JSON.stringify(s); }, isOn: u => !off.has(u), now: () => c.t }); c.h.start(cfg, seats); clearInterval(c.h.iv); c.go = ms => { for (let e = c.t + ms; c.t < e;) { c.t += 200; c.h.tick(); } }; c.end = () => { c.h.stop(); Date.now = real; }; c.off = off; return c; }
for (const w of [...DRAW.easy, ...DRAW.mid, ...DRAW.hard, ...NOUN]) assert(!isRude(w), w); assert(NOUN.every(w => /^[a-z]+$/.test(w))); assert.equal(new Set(NOUN).size, NOUN.length);

{ // 四子連線
  const b = Array(W * H).fill(0); for (let k = 0; k < H; k++) { const i = slot(b, 3); assert.equal(i, k * W + 3); b[i] = 1 + k % 2; } assert.equal(slot(b, 3), -1);
  const at = L => { const x = Array(42).fill(0); L.forEach(([r, c]) => { x[r * W + c] = 1; }); return won(x, L[0][0] * W + L[0][1]); }; assert(at([[0, 0], [0, 1], [0, 2], [0, 3]])); assert(at([[0, 6], [1, 6], [2, 6], [3, 6]])); assert(at([[0, 0], [1, 1], [2, 2], [3, 3]])); assert(at([[5, 0], [4, 1], [3, 2], [2, 3]])); assert(!at([[0, 5], [0, 6], [1, 0], [1, 1]]), '不能跨邊');
  for (const lv of ['normal', 'hard']) { const x = Array(42).fill(0); [0, 1, 2].forEach(c => { x[c] = 1; }); assert.equal(think(x, 2, lv), 3, '要擋'); assert.equal(think(x, 1, lv), 3, '要贏'); }
  const c = rig(F, { level: 'easy', timer: 15 }, ppl(2)), st = () => c.h.st; assert.equal(st().seats.length, 2); const o = 1 - st().turn; c.h.action(o, { a: 'drop', c: 0, step: st().step }); assert.equal(st().moves.length, 0, '沒輪到不能下'); c.h.action(st().turn, { a: 'drop', c: 2, step: st().step }); assert.equal(st().moves.length, 1); c.h.action(st().turn, { a: 'drop', c: 2, step: 0 }); assert.equal(st().moves.length, 1, '舊的動作不算');
  c.go(16000); assert.equal(st().moves.length, 2, '逾時自動下'); while (st().phase !== 'over') c.go(16000); c.h.action(0, { a: 'again' }); assert.equal(st().phase, 'over'); c.h.action(1, { a: 'again' }); assert.equal(st().phase, 'play'); assert.equal(st().wins[0] + st().wins[1] <= 1, true); c.off.add('u1'); while (st().phase !== 'over') { if (st().turn === 0) c.h.action(0, { a: 'drop', c: R(7), step: st().step }); c.go(400); } c.end();
}
{ // 你畫我猜
  assert(same('The Cat', 'cat')); assert(same('cats', 'cat')); assert(same('icecream', 'ice cream')); assert(!same('car', 'cat')); assert(near('elephnt', 'elephant')); assert(!near('cat', 'car')); assert.equal(mask('ice cream', [0]), 'i__ _____');
  for (let g = 0; g < 40; g++) {
    const n = 2 + R(7), c = rig(S, { rounds: 1 + R(3), secs: 80, words: ['easy', 'mid', 'hard'][R(3)], hints: true }, ppl(n)), st = () => c.h.st; let turns = 0, guard = 0;
    while (st().phase !== 'over' && guard++ < 500) {
      const s = st(), w = s.who; if (s.phase === 'pick') { for (const [u, v] of Object.entries(c.views)) if (u !== s.seats[w].uid) assert.equal(v.pick, null, '別人看不到選字'); if (R(3)) c.h.action(w, { a: 'pick', w: R(3) }); else c.go(15200); turns++; assert.equal(st().phase, 'draw'); }
      else if (s.phase === 'draw') {
        for (const [u, v] of Object.entries(c.views)) { const i = +u.slice(1); if (i !== w && !s.got.some(x => x.i === i)) { assert.notEqual(norm(v.word), norm(s.word), '答案外洩'); assert(!JSON.stringify(v).includes(`"${s.word}"`)); } }
        c.h.action(w, { a: 'guess', t: s.word }); assert(!s.got.some(x => x.i === w), '畫的人不能猜'); const i = R(n); if (i !== w && R(2)) { c.h.action(i, { a: 'guess', t: s.word.toUpperCase() }); } else c.h.action(i, { a: 'guess', t: 'zzz' }); c.go(1000 + R(9000));
      } else c.go(1000);
    }
    assert.equal(st().phase, 'over'); assert.equal(turns, n * st().cfg.rounds, '每人畫一樣多次'); assert(st().score.every(x => x >= 0)); c.end();
  }
  { const c = rig(S, { rounds: 1, secs: 60, words: 'easy', hints: false }, ppl(4)), st = () => c.h.st, w = st().who; c.h.action(w, { a: 'pick', w: 0 }); const o = [0, 1, 2, 3].filter(i => i !== w); c.h.action(o[0], { a: 'guess', t: 'fuck' }); assert.equal(st().feed.at(-1).t, '***'); c.go(600); c.h.action(o[0], { a: 'guess', t: 'a big ' + st().word }); assert.equal(c.views['u' + o[1]].feed.some(m => String(m.t).includes(st().word)), false, '含答案的句子只給自己看'); c.h.action(o[0], { a: 'flag' }); assert.equal(st().phase, 'draw'); c.h.action(o[1], { a: 'flag' }); assert.equal(st().phase, 'reveal'); assert(st().score.every(x => !x), '跳過不給分');
    c.go(7200); const w2 = st().who; c.h.action(w2, { a: 'pick', w: 0 }); c.off.add('u' + w2); c.go(7000); assert.equal(st().phase, 'reveal', '畫的人斷線就換人'); assert(G_join(c)); c.h.kick('u' + w); assert.equal(c.views['u' + w], undefined, '被請出去就收不到畫面'); c.end(); }
}
function G_join(c) { const ok = S.join(c.h.st, { uid: 'new', name: 'New', z: '' }); c.h.flush(); return ok && c.views.new && c.h.st.score.length === c.h.st.seats.length && c.h.st.drawn.length === c.h.st.seats.length; }
{ // 猜詞間諜
  const W5 = ['ocean', 'cat', 'arm']; assert(badSignal('oceans', W5)); assert(badSignal('two words', W5)); assert(badSignal('', W5)); assert(badSignal('fuck', W5)); assert(badSignal('ocean-side', W5)); assert(!badSignal('kitten', W5)); assert(!badSignal('alarm', W5)); assert(!badSignal('water', W5));
  for (let k = 0; k < 300; k++) { const n = 4 + R(7), s = split(ppl(n, () => ['', 'A', 'B', 'A!', 'B!'][R(5)])); for (const t of [0, 1]) { const m = s.filter(x => x.t === t); assert(m.length >= 2); assert.equal(m.filter(x => x.cap).length, 1); } }
  const why = {}; for (let g = 0; g < 60; g++) {
    const n = 4 + R(7), c = rig(M, { timer: 60 }, split(ppl(n))), st = () => c.h.st; for (const t of [0, 1]) assert.equal(st().key.filter(k => k === t).length, t === st().first ? 9 : 8); assert.equal(st().key.filter(k => k === 3).length, 1); let guard = 0;
    for (let round = 0; round < 2; round++) {
      while (st().phase !== 'over' && guard++ < 900) {
        const s = st(), step = s.step; for (const [u, v] of Object.entries(c.views)) { const me = s.seats[+u.slice(1)]; if (!me.cap) v.key.forEach((k, i) => assert(s.open[i] || k === -1, '船員看得到貨單')); }
        const cap = s.seats.findIndex(x => x.cap && x.t === s.team), op = s.seats.findIndex(x => !x.cap && x.t === s.team), foe = s.seats.findIndex(x => !x.cap && x.t !== s.team);
        if (s.phase === 'signal') { c.h.action(op, { a: 'signal', w: 'zebraish', n: 2, step }); assert.equal(st().phase, 'signal'); if (R(8)) c.h.action(cap, { a: 'signal', w: 'zebraish', n: 1 + R(3), step }); else c.go(70000); }
        else { const i = s.open.map((o, j) => (o ? -1 : j)).filter(j => j >= 0), j = i[R(i.length)]; c.h.action(foe, { a: 'open', i: j, step }); c.h.action(cap, { a: 'open', i: j, step }); assert(!st().open[j]); c.h.action(op, { a: 'pass', step }); if (st().step === step) { c.h.action(op, { a: 'mark', i: j }); assert.equal(st().marks[s.seats[op].uid], j); c.h.action(op, { a: 'open', i: j, step }); assert(st().open[j]); } }
      }
      assert.equal(st().phase, 'over'); why[st().win.why] = (why[st().win.why] || 0) + 1; const caps = st().seats.filter(x => x.cap).map(x => x.uid); st().seats.forEach((_, i) => c.h.action(i, { a: 'again' })); assert.equal(st().phase, 'signal'); assert(st().seats.filter(x => x.cap).every(x => !caps.includes(x.uid)), '船長要換人');
    } c.end();
  } assert(why.kraken && why.all, JSON.stringify(why));
  { const c = rig(M, { timer: 0 }, split(ppl(6))), st = () => c.h.st, cap = st().seats.find(s => s.cap && s.t === st().team); c.off.add(cap.uid); c.go(16000); const now = st().seats.find(s => s.cap && s.t === st().team); assert.notEqual(now.uid, cap.uid, '船長斷線換人'); assert.equal(st().phase, 'signal'); st().seats.filter(s => s.t === now.t).forEach(s => c.off.add(s.uid)); c.go(46000); assert.equal(st().win.why, 'left'); c.end(); }
}
console.log('三款新遊戲規則測試通過'); process.exit(0);
