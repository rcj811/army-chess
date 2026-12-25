// 三款新遊戲的規則測試：不開網頁，直接模擬很多場
import assert from 'assert';
import { makeHost } from '../games/kit/host.js';
import { G as F, W, H, slot, won, think } from '../games/four/rules.js';
import { G as S, same, near, mask, norm } from '../games/sketch/rules.js';
import { G as M, badSignal, split } from '../games/smugglers/rules.js';
import { G as C } from '../games/chess/rules.js';
import { parse, perft, moves, F as CF, T as CT, P as CP, START, san, think as chessThink, dead, bare } from '../games/chess/engine.js';
import { G as B, SHIPS, cells, valid, shuffle as ships, quota } from '../games/fleet/rules.js';
import { G as D, options, totals, value } from '../games/dice/rules.js';
import { G as BR, score as brScore } from '../games/bridge/rules.js';
import { choose, legal, status } from '../games/bridge/bid.js';
import { follow } from '../games/bridge/play.js';
import * as oldBid from '../games/bridge/old.js';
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
    while (st().phase !== 'over' && guard++ < 6000) {
      const s = st(), w = s.who; if (s.phase === 'pick') { for (const [u, v] of Object.entries(c.views)) if (u !== s.seats[w].uid) assert.equal(v.pick, null, '別人看不到選字'); if (R(3)) c.h.action(w, { a: 'pick', w: R(3) }); else c.go(15200); turns++; assert.equal(st().phase, 'draw'); }
      else if (s.phase === 'draw') {
        for (const [u, v] of Object.entries(c.views)) { const i = +u.slice(1); if (i !== w && !s.got.some(x => x.i === i)) { assert.notEqual(norm(v.word), norm(s.word), '答案外洩'); assert(!JSON.stringify(v).includes(`"${s.word}"`)); } }
        c.h.action(w, { a: 'guess', t: s.word }); assert(!s.got.some(x => x.i === w), '畫的人不能猜'); const i = R(n); if (i !== w && R(2)) { c.h.action(i, { a: 'guess', t: s.word.toUpperCase() }); } else c.h.action(i, { a: 'guess', t: 'zzz' }); c.go(1000 + R(9000));
      } else c.go(1000);
    }
    assert.equal(st().phase, 'over'); assert.equal(turns, n * st().cfg.rounds, '每人畫一樣多次'); assert(st().score.every(x => x >= 0)); c.end();
  }
  { const c = rig(S, { rounds: 1, secs: 60, words: 'easy', hints: false }, ppl(4)), st = () => c.h.st, w = st().who; c.h.action(w, { a: 'pick', w: 0 }); const o = [0, 1, 2, 3].filter(i => i !== w); c.h.action(o[0], { a: 'guess', t: 'fuck' }); assert.equal(st().feed.at(-1).t, '***'); c.go(600); c.h.action(o[0], { a: 'guess', t: 'a big ' + st().word }); assert.equal(c.views['u' + o[1]].feed.some(m => String(m.t).includes(st().word)), false, '含答案的句子只給自己看'); c.h.action(o[0], { a: 'flag' }); assert.equal(st().phase, 'draw'); c.h.action(o[1], { a: 'flag' }); assert.equal(st().phase, 'reveal'); assert(st().score.every(x => !x), '跳過不給分');
    c.go(7200); const w2 = st().who; c.h.action(w2, { a: 'pick', w: 0 }); c.off.add('u' + w2); c.go(12000); assert.equal(st().phase, 'draw', '短暫斷線要等他'); c.go(4000); assert.equal(st().phase, 'reveal', '畫的人斷線就換人'); assert(G_join(c)); c.h.kick('u' + w); assert.equal(c.views['u' + w], undefined, '被請出去就收不到畫面'); c.end(); }
}
function G_join(c) { const ok = S.join(c.h.st, { uid: 'new', name: 'New', z: '' }); c.h.flush(); return ok && c.views.new && c.h.st.score.length === c.h.st.seats.length && c.h.st.drawn.length === c.h.st.seats.length; }
{ // 猜詞間諜
  const W5 = ['ocean', 'cat', 'arm']; assert(badSignal('oceans', W5)); assert(badSignal('two words', W5)); assert(badSignal('', W5)); assert(badSignal('fuck', W5)); assert(badSignal('ocean-side', W5)); assert(!badSignal('kitten', W5)); assert(!badSignal('alarm', W5)); assert(!badSignal('water', W5));
  for (let k = 0; k < 300; k++) { const n = 4 + R(7), s = split(ppl(n, () => ['', 'A', 'B', 'A!', 'B!'][R(5)])); for (const t of [0, 1]) { const m = s.filter(x => x.t === t); assert(m.length >= 2); assert.equal(m.filter(x => x.cap).length, 1); } }
  const why = {}; for (let g = 0; g < 60; g++) {
    const n = 4 + R(7), c = rig(M, { timer: 60 }, split(ppl(n))), st = () => c.h.st; for (const t of [0, 1]) assert.equal(st().key.filter(k => k === t).length, t === st().first ? 9 : 8); assert.equal(st().key.filter(k => k === 3).length, 1); let guard = 0;
    for (let round = 0; round < 2; round++) {
      while (st().phase !== 'over' && guard++ < 6000) {
        const s = st(), step = s.step; for (const [u, v] of Object.entries(c.views)) { const me = s.seats[+u.slice(1)]; if (!me.cap) v.key.forEach((k, i) => assert(s.open[i] || k === -1, '船員看得到貨單')); }
        const cap = s.seats.findIndex(x => x.cap && x.t === s.team), op = s.seats.findIndex(x => !x.cap && x.t === s.team), foe = s.seats.findIndex(x => !x.cap && x.t !== s.team);
        if (s.phase === 'signal') { c.h.action(op, { a: 'signal', w: 'zebraish', n: 2, step }); assert.equal(st().phase, 'signal'); if (R(8)) c.h.action(cap, { a: 'signal', w: 'zebraish', n: 1 + R(3), step }); else c.go(70000); }
        else { const i = s.open.map((o, j) => (o ? -1 : j)).filter(j => j >= 0), j = i[R(i.length)]; c.h.action(foe, { a: 'open', i: j, step }); c.h.action(cap, { a: 'open', i: j, step }); assert(!st().open[j]); c.h.action(op, { a: 'pass', step }); if (st().step === step) { c.h.action(op, { a: 'mark', i: j }); assert.equal(st().marks[s.seats[op].uid], j); c.h.action(op, { a: 'open', i: j, step }); assert(st().open[j]); } }
      }
      assert.equal(st().phase, 'over'); why[st().win.why] = (why[st().win.why] || 0) + 1; const caps = st().seats.filter(x => x.cap).map(x => x.uid); st().seats.forEach((_, i) => c.h.action(i, { a: 'again' })); assert.equal(st().phase, 'signal'); assert(st().seats.filter(x => x.cap).every(x => !caps.includes(x.uid)), '船長要換人');
    } c.end();
  } assert(why.kraken && why.all, JSON.stringify(why));
  { const c = rig(M, { timer: 0 }, split(ppl(6))), st = () => c.h.st, cap = st().seats.find(s => s.cap && s.t === st().team); c.off.add(cap.uid); c.go(25000); assert(st().seats.find(s => s.uid === cap.uid).cap, '短暫斷線船長還是他'); c.go(6000); const now = st().seats.find(s => s.cap && s.t === st().team); assert.notEqual(now.uid, cap.uid, '船長斷線換人'); assert.equal(st().phase, 'signal'); st().seats.filter(s => s.t === now.t).forEach(s => c.off.add(s.uid)); c.go(121000); assert.equal(st().win.why, 'left'); c.end(); }
}
const bots = (n, level = 'normal') => Array.from({ length: n }, (_, i) => ({ ai: true, name: 'Bot' + i, level }));
{ // 西洋棋：走法總數對標準答案
  for (const [f, d, n] of [[START, 3, 8902], ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862], ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238], ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467], ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379]]) assert.equal(perft(parse(f), d), n, f);
  assert(dead(parse('8/8/4k3/8/8/3NK3/8/8 w - - 0 1'))); assert(!dead(parse('8/8/4k3/8/8/3PK3/8/8 w - - 0 1'))); assert(bare(parse('8/8/4k3/8/8/3NK3/8/8 w - - 0 1'), 1));
  const m1 = '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1'; for (const level of ['normal', 'hard']) assert.equal(san(parse(m1), chessThink({ fen: m1, level, ms: 300 })), 'Rd8#');
  const seq = (c, L) => { for (const s of L) { const st = c.h.st, p = parse(st.fen), m = moves(p).find(x => san(p, x) === s); assert(m != null, s); const i = st.turn; c.h.action(1 - i, { a: 'move', f: CF(m), t: CT(m), step: st.step }); assert.equal(c.h.st.turn, i, '沒輪到不能走'); c.h.action(i, { a: 'move', f: CF(m), t: CT(m), p: CP(m), step: st.step }); } };
  { const c = rig(C, { clock: 'off', color: 'w' }, ppl(2)); seq(c, ['f3', 'e5', 'g4', 'Qh4#']); assert.deepEqual([c.h.st.phase, c.h.st.win.s, c.h.st.win.why], ['over', 1, 'mate']); c.end(); }
  { const c = rig(C, { clock: 'off', color: 'w' }, ppl(2)); seq(c, ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1', 'Ng8']); assert.equal(c.h.st.win.why, 'three'); assert.equal(c.h.st.win.s, -1); c.end(); }
  { const c = rig(C, { clock: '5+0', color: 'w' }, ppl(2)); seq(c, ['e4']); c.go(60000); seq(c, ['e5']); assert(Math.abs(c.h.st.clock[1] - 240000) < 500); assert(Math.abs(c.h.st.clock[0] - 300000) < 500); c.go(301000); assert.deepEqual([c.h.st.win.s, c.h.st.win.why], [1, 'time']); c.end(); }
  { const c = rig(C, { clock: 'off', color: 'w' }, ppl(2)); seq(c, ['e4', 'e5']); c.h.action(0, { a: 'draw' }); assert.equal(c.h.st.phase, 'play'); c.h.action(1, { a: 'nodraw' }); c.h.action(1, { a: 'draw' }); c.h.action(0, { a: 'draw' }); assert.equal(c.h.st.win.why, 'agree'); c.h.action(0, { a: 'again' }); c.h.action(1, { a: 'again' }); assert.equal(c.h.st.phase, 'play'); c.off.add('u1'); c.go(50000); c.h.action(0, { a: 'claim' }); assert.equal(c.h.st.phase, 'play', '不到一分鐘不能算贏'); c.go(12000); assert.equal(c.h.st.phase, 'play', '不會自動判輸'); c.off.delete('u1'); c.go(400); c.h.action(0, { a: 'claim' }); assert.equal(c.h.st.phase, 'play', '人回來了就不能算贏'); c.off.add('u1'); c.go(61000); c.h.action(0, { a: 'claim' }); assert.deepEqual([c.h.st.win.s, c.h.st.win.why], [0, 'left']); c.end(); }
  { const c = rig(C, { solo: true, color: 'w', level: 'easy', clock: 'off' }, [ppl(1)[0], ...bots(1, 'easy')]); let n = 0; while (c.h.st.phase === 'play' && n++ < 400) { const st = c.h.st; if (st.turn === 0) { const L = moves(parse(st.fen)), m = L[R(L.length)]; c.h.action(0, { a: 'move', f: CF(m), t: CT(m), p: CP(m), step: st.step }); if (n === 3) { c.go(1000); const f = c.h.st.hist.at(-2).f; c.h.action(0, { a: 'undo' }); assert.equal(c.h.st.fen, f, '悔棋'); } } else c.go(800); } assert(n > 5); c.end(); }
}
{ // 海戰棋
  for (let i = 0; i < 300; i++) assert(valid(ships())); assert(!valid([[0, 0], [0, 1], [20, 0], [30, 0], [40, 0]])); assert(!valid([[6, 0], [20, 0], [30, 0], [40, 0], [50, 0]])); assert(!valid([['x', 0]]));
  for (let g = 0; g < 60; g++) {
    const mode = ['one', 'again', 'salvo'][g % 3], c = rig(B, { mode, timer: 30, level: 'normal' }, ppl(2)), st = () => c.h.st; const L = ships(); c.h.action(0, { a: 'ready', L: [[0, 0]] }); assert(!st().ready[0]); c.h.action(0, { a: 'ready', L }); assert.deepEqual(st().ships[0].map(x => x[0]), L.map(x => x[0])); assert.equal(c.views.u1.theirs.length, 0); c.h.action(1, { a: 'ready', L: ships() }); assert.equal(st().phase, 'fire'); let n = 0;
    while (st().phase === 'fire' && n++ < 400) { const s = st(), i = s.turn, o = 1 - i, before = i; c.views['u' + i].theirs.forEach((x, k) => assert(x === null || cells(k, ...s.ships[o][k]).every(y => s.shots[o][y]), '還沒沉的船位外洩')); assert(!JSON.stringify(c.views['u' + i]).includes('"ships"')); const q = quota(s, i), free = s.shots[o].map((x, j) => (x ? -1 : j)).filter(x => x >= 0), C2 = []; while (C2.length < q) { const x = free.splice(R(free.length), 1)[0]; C2.push(x); } if (n === 5) { c.go(31000); assert(st().step > 0); continue; } c.h.action(o, { a: 'fire', c: C2, step: s.step }); assert.equal(st().turn, before); c.h.action(i, { a: 'fire', c: C2, step: s.step }); C2.forEach(x => assert(st().shots[o][x])); if (st().phase === 'fire') assert.equal(st().turn, mode === 'again' && s.last.h[0] ? i : o); }
    assert.equal(st().phase, 'over'); assert(SHIPS.every((_, k) => cells(k, ...st().ships[1 - st().win.s][k]).every(x => st().shots[1 - st().win.s][x]))); c.end();
  }
}
{ // 骰子
  assert.equal(value(8, [2, 2, 3, 3, 3]), 25); assert.equal(value(8, [3, 3, 3, 3, 3]), 0); assert.equal(value(9, [1, 2, 3, 4, 4]), 30); assert.equal(value(9, [1, 3, 4, 5, 6]), 30); assert.equal(value(10, [1, 2, 3, 4, 6]), 0); assert.equal(value(10, [2, 3, 4, 5, 6]), 40); assert.equal(value(7, [4, 4, 4, 4, 1]), 17);
  { const e = Array(13).fill(null); e[11] = 50; let o = options(e, [4, 4, 4, 4, 4]); assert.equal(o.bonus, 100); assert.deepEqual(o.O.map((x, i) => (x == null ? -1 : i)).filter(x => x >= 0), [3]); e[3] = 12; o = options(e, [4, 4, 4, 4, 4]); assert.equal(o.O[8], 25); assert.equal(o.O[10], 40); assert.equal(o.O[0], null); e[11] = 0; assert.equal(options(e, [4, 4, 4, 4, 4]).bonus, 0); }
  assert.equal(totals({ card: [3, 6, 9, 12, 15, 18, ...Array(7).fill(null)], extra: 100 }).all, 63 + 35 + 100);
  for (let g = 0; g < 12; g++) { const n = 1 + R(4), c = rig(D, { bots: n < 2 ? 1 : R(2), level: 'normal', timer: 30 }, ppl(n)), st = () => c.h.st; let k = 0; while (st().phase === 'roll' && k++ < 6000) { const s = st(), i = s.turn, step = s.step; if (s.seats[i].ai) { c.go(1800); continue; } c.h.action((i + 1) % s.seats.length, { a: 'roll', step }); assert.equal(st().step, step, '別人不能擲'); if (s.rolls === 3) { c.h.action(i, { a: 'score', k: 12, step }); assert.equal(st().step, step, '沒擲不能計分'); if (g === 1 && k < 9) c.go(31000); else c.h.action(i, { a: 'roll', step }); } else if (s.rolls && R(2)) { const h = s.dice.map(() => R(2) > 0), d = [...s.dice]; if (h.every(Boolean)) continue; c.h.action(i, { a: 'roll', h, step }); h.forEach((x, j) => { if (x) assert.equal(st().dice[j], d[j], '留的骰子不能變'); }); } else { const O = options(s.p[i].card, s.dice).O.map((x, j) => (x == null ? -1 : j)).filter(x => x >= 0); c.h.action(i, { a: 'score', k: O[R(O.length)], step }); assert(st().step > step); } } assert.equal(st().phase, 'over'); assert(st().p.every(p => p.card.every(x => x != null))); assert(st().win.length); c.end(); }
}
{ // 橋牌
  const S = (lv, st, dbl, vul, made) => brScore({ lv, st, dbl, vul }, made); assert.deepEqual([S(4, 3, 1, false, 10), S(3, 4, 1, true, 9), S(2, 2, 1, false, 9), S(6, 4, 1, false, 12), S(7, 3, 1, true, 13), S(4, 3, 2, false, 8), S(4, 3, 2, true, 7), S(2, 3, 2, false, 8), S(1, 4, 4, false, 7), S(1, 4, 2, false, 8)], [420, 600, 140, 990, 2210, -300, -800, 470, 560, 280]);
  assert(legal([], 0, 0)); assert(!legal([], 0, 'X')); assert(legal([3], 0, 'X')); assert(!legal([3, 'P'], 0, 'X')); assert(legal([3, 'X'], 0, 'XX')); assert(!legal([10], 0, 9)); assert(status(['P', 'P', 'P', 'P'], 0).end); assert(!status(['P', 'P', 'P'], 0).end); assert(status([4, 'P', 'P', 'P'], 0).end);
  for (let g = 0; g < 14; g++) { const n = 1 + g % 4, c = rig(BR, { deals: 4, level: 'easy', timer: 0 }, ppl(n, i => (g % 3 === 1 ? (i % 2 ? 'B' : 'A') : ''))), st = () => c.h.st; assert.equal(st().seats.length, 4); if (n === 2) assert.equal((st().seats.findIndex(s => s.uid === 'u0') - st().seats.findIndex(s => s.uid === 'u1')) & 1, g % 3 === 1 ? 1 : 0, '夥伴座位'); let k = 0;
    while (st().phase !== 'over' && k++ < 9000) { const s = st(), step = s.step; for (const [u, v] of Object.entries(c.views)) { const i = s.seats.findIndex(x => x.uid === u); if (s.phase === 'bid') v.hands.forEach((h, j) => assert(j === i || h === null, '叫牌時看到別人的牌')); if (s.phase === 'play') v.hands.forEach((h, j) => { if (h && j !== i && j !== v.dm) assert(v.dm === i && v.c.by === j && s.seats[j].ai, '看到不該看的牌'); }); }
      if (s.phase === 'show') { assert.equal(s.hist.length, s.c ? 13 : 0); assert.equal(s.tricks[0] + s.tricks[1], s.c ? 13 : 0); s.seats.forEach((x, i) => { if (!x.ai) c.h.action(i, { a: 'next' }); }); continue; } const me = Object.values(c.views)[0].act; if (me < 0 || s.seats[me].ai) { c.go(1000); continue; }
      if (s.phase === 'bid') { const b = choose(s.hands[s.turn], s.A, s.dealer); c.h.action((s.turn + 1) % 4, { a: 'bid', b: 'P', step }); assert.equal(st().step, step); c.h.action(me, { a: 'bid', b, step }); assert(st().step > step); } else { const h = s.hands[s.turn], F2 = follow(h, s.trick), bad = h.find(x => !F2.includes(x)); if (bad != null) { c.h.action(me, { a: 'card', c: bad, step }); assert.equal(st().step, step, '一定要跟花色'); } c.h.action(me, { a: 'card', c: F2[R(F2.length)], step }); assert(st().step > step); } }
    assert.equal(st().phase, 'over'); assert.equal(st().sheet.length, 4); c.end(); }
}
{ // 橋牌更新當下的舊牌局：叫牌中、出牌中、兩副之間各 20 個，都能打完；那一副沿用舊叫牌，下一副換新版
  for (let g = 0; g < 60; g++) { const kind = g % 3, c = rig(BR, { deals: 2, level: 'easy', timer: 0, solo: true }, [ppl(1)[0], ...bots(3, 'easy')]), old = s => { delete s.sys; }; old(c.h.st); const st = () => c.h.st, want = 1 + R(kind ? 6 : 4); let k = 0, loaded = false, sys = null;
    while (st().phase !== 'over' && k++ < 4000) { const s = st(); if (!loaded && ((kind === 0 && s.phase === 'bid' && s.A.length >= want) || (kind === 1 && s.phase === 'play' && s.hist.length >= want) || (kind === 2 && s.phase === 'show') || s.n > 0)) { const js = JSON.parse(JSON.stringify(s)); c.h.stop(); c.h.load(js); clearInterval(c.h.iv); loaded = true; continue; } if (s.n > 0) sys = s.sys;
      if (s.phase === 'show') { c.h.action(0, { a: 'next' }); continue; } const v = c.views.u0; if (!v || v.act !== v.you || v.step !== s.step) { c.go(1000); continue; } if (s.phase === 'bid') { const m = s.sys >= 2 ? { choose } : oldBid; c.h.action(0, { a: 'bid', b: m.choose(s.hands[0], s.A, s.dealer), step: s.step }); } else if (s.phase === 'play') c.h.action(0, { a: 'card', c: follow(s.hands[s.turn], s.trick)[0], step: s.step }); if (st().step === s.step) c.go(1000); }
    assert.equal(st().phase, 'over', '舊牌局要能打完'); assert.equal(sys, 2, '下一副換新版'); assert.equal(st().sheet.length, 2); c.end(); }
}
{ // 橋牌：真人當莊家、明手、防守方，夥伴真人或電腦；逾時由電腦代打，同一手不會做兩次
  const seen = {}; for (let g = 0; g < 88; g++) { const n = 1 + g % 4, c = rig(BR, { deals: 1, level: 'easy', timer: 30 }, ppl(n)), st = () => c.h.st; let k = 0, last = st().step; while (st().phase !== 'over' && k++ < 3000) { const s = st(), step = s.step; if (s.phase === 'show') { if (s.c) s.seats.forEach((x, i) => { if (!x.ai) { const mate = s.seats[(i + 2) % 4].ai ? '電腦' : '真人', role = i === s.c.by ? '莊家' : i === (s.c.by + 2) % 4 ? '明手' : '防守'; seen[role + mate] = (seen[role + mate] || 0) + 1; } }); s.seats.forEach((x, i) => { if (!x.ai) c.h.action(i, { a: 'next' }); }); continue; }
      const act = Object.values(c.views)[0].act; if (act < 0 || s.seats[act].ai) { c.go(1000); continue; } if (R(12) === 0) { const A = s.A.length, H = s.hands.flat().length; c.go(30400); assert(st().step > step, '逾時要代打'); assert(st().A.length + (52 - st().hands.flat().length) >= A + 52 - H + 1); c.h.action(act, s.phase === 'bid' ? { a: 'bid', b: 'P', step } : { a: 'card', c: s.hands[s.turn][0], step }); continue; }
      const a = s.phase === 'bid' ? { a: 'bid', b: choose(s.hands[s.turn], s.A, s.dealer), step } : { a: 'card', c: follow(s.hands[s.turn], s.trick)[0], step }; c.h.action(act, a); const now = st().step; assert(now > step); c.h.action(act, a); assert.equal(st().step, now, '同一手只算一次'); assert(st().step >= last); last = st().step; }
    assert.equal(st().phase, 'over'); c.end(); } for (const r of ['莊家', '明手', '防守']) for (const m of ['電腦', '真人']) assert((seen[r + m] || 0) >= 2, `${r}${m} 太少 ${seen[r + m]}`); console.log('  橋牌身分', JSON.stringify(seen));
}
{ // 換主持人：兩台裝置時鐘差 9 分鐘、中斷 3 分鐘，剩餘時間不變，電腦照常出手
  const c = rig(C, { clock: '5+0', color: 'w' }, [ppl(1)[0], ...bots(1, 'easy')]); const m = moves(parse(START))[0]; c.go(60000); const left = c.h.st.due - c.t, js = JSON.stringify(c.h.st); c.h.stop(); c.t += 180000 - 540000; c.h.load(JSON.parse(js)); clearInterval(c.h.iv); assert(Math.abs(c.h.st.due - c.t - left) < 5500, '接手後時鐘要接續'); c.h.action(0, { a: 'move', f: CF(m), t: CT(m), step: c.h.st.step }); c.go(3000); assert.equal(c.h.st.hist.length, 2, '接手後電腦要會動'); c.end();
}
{ // 斷線 20 秒內不代打，超過才代打，回來立刻交還
  const c = rig(F, { level: 'easy', timer: 0 }, ppl(2)), st = () => c.h.st; if (st().turn === 0) c.h.action(0, { a: 'drop', c: 3, step: st().step }); const n = st().moves.length; c.off.add('u1'); c.go(19000); assert.equal(st().moves.length, n, '20 秒內要等他'); c.go(4000); assert.equal(st().moves.length, n + 1, '太久才由電腦代打'); c.off.delete('u1'); c.go(400); c.h.action(0, { a: 'drop', c: 2, step: st().step }); const k = st().moves.length; if (st().phase === 'play') { c.go(5000); assert.equal(st().moves.length, k, '回來後要把位子還給他'); } c.end();
}
{ // 橋牌：開打後才進來的朋友，沒選邊就當落單那個人的搭檔；選了邊就坐那一邊
  const bot = { ai: true, name: 'x' }, me = z => ({ uid: 'u9', name: 'Benny', z }), at = (seats, z) => { const st = { seats: seats.map(x => (x ? { uid: 'u' + x, name: 'P' + x } : { ...bot })) }; return BR.join(st, me(z)) ? st.seats.findIndex(s => s.uid === 'u9') : -1; };
  assert.equal(at([1, 0, 0, 0], ''), 2); assert.equal(at([0, 1, 0, 0], ''), 3); assert.equal(at([1, 0, 2, 0], ''), 1); assert.equal(at([1, 2, 0, 3], ''), 2); assert.equal(at([1, 0, 0, 0], 'B'), 1); assert.equal(at([1, 0, 0, 0], 'A'), 2); assert.equal(at([1, 0, 2, 0], 'A'), 1); assert.equal(at([1, 2, 3, 4], ''), -1);
}
console.log('七款新遊戲規則測試通過'); process.exit(0);
