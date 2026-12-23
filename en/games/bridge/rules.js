// Lantern Bridge：合約橋牌（芝加哥式計分）。座位 0、2 一組，1、3 一組
import { status, legal, declarer, read, choose, lv, st as strain, suitOf } from './bid.js';
import { decide, follow, winner } from './play.js';
import { ask } from '../kit/brain.js';
export const NAMES = ['Bot Ollie', 'Bot Marge', 'Bot Finn', 'Bot Pearl'];
export function score(c, made) { // c {lv,st,dbl,vul}，made＝實際拿到的墩；回傳莊家方得分
  const need = c.lv + 6, o = made - need, V = c.vul; if (o < 0) { const d = -o; if (c.dbl === 1) return -d * (V ? 100 : 50); let p = 0; for (let k = 1; k <= d; k++) p += V ? (k === 1 ? 200 : 300) : k === 1 ? 100 : k < 4 ? 200 : 300; return -p * c.dbl / 2; }
  const per = c.st < 2 ? 20 : 30, base = (c.lv * per + (c.st === 4 ? 10 : 0)) * c.dbl; let s = base + (base >= 100 ? (V ? 500 : 300) : 50); if (c.lv === 6) s += V ? 750 : 500; if (c.lv === 7) s += V ? 1500 : 1000; if (c.dbl > 1) s += 25 * c.dbl; return s + o * (c.dbl === 1 ? per : c.dbl * (V ? 100 : 50));
}
const T = c => (c.timer ? c.timer * 1000 : 0), bot = s => s.ai || s.off || s.kicked;
export const pilot = (S, d) => (!bot(S[d]) ? d : !bot(S[(d + 2) % 4]) ? (d + 2) % 4 : d); // 莊家是電腦、夢家是真人時，讓真人打
const who = (st, s) => (st.c && !((s - st.c.by) & 1) ? pilot(st.seats, st.c.by) : s);
function wake(st, now) { st.at = now; st.due = T(st.cfg) ? now + T(st.cfg) : null; }
function deal(st, now) { const D = [...Array(52).keys()]; for (let i = 51; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [D[i], D[j]] = [D[j], D[i]]; } const n = st.n % 4, d = (st.d0 + st.n) % 4; Object.assign(st, { hands: [0, 1, 2, 3].map(i => D.slice(i * 13, i * 13 + 13).sort((a, b) => a - b)), full: null, dealer: d, vul: [0, 1].map(k => n === 3 || ((n === 1 || n === 2) && (d & 1) === k)), A: [], c: null, trick: [], tricks: [0, 0], hist: [], done: 0, turn: d, phase: 'bid', nx: {}, res: null }); st.full = st.hands.map(h => [...h]); st.step++; wake(st, now); }
function finish(st, now) { let p = 0; if (st.c) { const k = st.c.by & 1, v = score({ ...st.c, vul: st.vul[k] }, st.tricks[k]); p = k ? -v : v; } st.res = { p, c: st.c, made: st.c ? st.tricks[st.c.by & 1] : 0, n: st.n + 1 }; st.sheet.push({ p, c: st.c, made: st.res.made, vul: st.c ? st.vul[st.c.by & 1] : false }); st.tot[p > 0 ? 0 : 1] += Math.abs(p); st.phase = 'show'; st.step++; st.at = now; st.due = now + 25000; }
export const G = {
  id: 'bridge', min: 1, max: 4,
  newMatch(cfg, seats, prev) {
    const B = k => ({ ai: true, name: NAMES[k], level: cfg.level || 'normal' }); let S = seats; if (!(seats.length === 4 && (prev || cfg.solo))) { S = [null, null, null, null]; const H = seats.filter(s => !s.ai).slice(0, 4), put = (m, o) => { const k = o.find(x => !S[x]); S[k] = m; }; H.filter(m => m.z === 'A').forEach(m => put(m, [0, 2, 1, 3])); H.filter(m => m.z === 'B').forEach(m => put(m, [1, 3, 0, 2])); H.filter(m => m.z !== 'A' && m.z !== 'B').forEach(m => put(m, S.filter(Boolean).length < 2 && S[1] ? [3, 0, 2, 1] : [0, 2, 1, 3])); S = S.map((s, k) => s || B(k)); }
    const now = Date.now(), st = { cfg, seats: S, step: prev ? prev.step + 1 : 0, n: 0, d0: prev ? (prev.d0 + 1) % 4 : Math.floor(Math.random() * 4), sheet: [], tot: [0, 0], win: null }; deal(st, now); return st;
  },
  reseat: st => st.seats.map((s, k) => (s.off && !s.ai ? { ai: true, name: NAMES[k], level: st.cfg.level } : s)),
  call(st, b, now) { st.A.push(b); st.step++; const s = status(st.A, st.dealer); st.turn = s.turn; wake(st, now); if (!s.end) return true; if (s.hi == null) { finish(st, now); return true; } const by = declarer(st.A, st.dealer); st.c = { lv: lv(s.hi), st: strain(s.hi), dbl: s.dbl, by }; st.phase = 'play'; st.turn = (by + 1) % 4; st.voids = [0, 1, 2, 3].map(() => [0, 0, 0, 0]); return true; },
  put(st, c, now) { const s = st.turn; if (!follow(st.hands[s], st.trick).includes(c)) return false; if (st.trick.length && suitOf(c) !== suitOf(st.trick[0].c)) st.voids[s][suitOf(st.trick[0].c)] = 1; st.hands[s] = st.hands[s].filter(x => x !== c); st.trick.push({ s, c }); st.step++; wake(st, now); if (st.trick.length === 4) { st.done = now; st.w = winner(st.trick, st.c.st); st.due = null; } else st.turn = (s + 1) % 4; return true; },
  sweep(st, now) { st.tricks[st.w & 1]++; st.hist.push({ w: st.w, t: st.trick }); st.turn = st.w; st.trick = []; st.done = 0; st.step++; wake(st, now); if (st.hist.length === 13) finish(st, now); },
  act(st, i, a, now) {
    if (st.phase === 'show') { if (a.a !== 'next' || st.nx[i]) return false; st.nx[i] = 1; G.maybe(st, now); return true; } if (a.step !== st.step) return false;
    if (st.phase === 'bid') return a.a === 'bid' && i === st.turn && legal(st.A, st.dealer, a.b) ? G.call(st, a.b, now) : false;
    return a.a === 'card' && !st.done && who(st, st.turn) === i && G.put(st, a.c, now);
  },
  maybe(st, now) { if (!st.seats.every((s, i) => bot(s) || st.nx[i])) return false; if (st.n + 1 >= st.cfg.deals) { st.phase = 'over'; st.due = null; st.win = { s: st.tot[0] === st.tot[1] ? -1 : st.tot[0] > st.tot[1] ? 0 : 1 }; st.step++; } else { st.n++; deal(st, now); } return true; },
  // 電腦只拿得到那個位子看得到的資訊
  know(st, s) { const dm = (st.c.by + 2) % 4, open = st.hist.length || st.trick.length, I = read(st.A, st.dealer).I, own = !((s - st.c.by) & 1); return { seat: s, hands: [0, 1, 2, 3].map(k => (k === s || (open && k === dm) || (own && (k === dm || k === st.c.by)) ? st.hands[k] : null)), cnt: st.hands.map(h => h.length), trick: st.trick, trump: st.c.st, voids: st.voids, min: I.map(x => x.min), max: I.map(x => x.max), len: I.map(x => x.len), gone: st.hist.flatMap(h => h.t.map(t => t.c)) }; },
  tick(st, now, h) {
    if (st.phase === 'show') { if (now >= st.due) st.seats.forEach((s, i) => { st.nx[i] = 1; }); return G.maybe(st, now); }
    if (st.done) { if (now - st.done < 1500 * h.speed) return false; G.sweep(st, now); return true; }
    const p = st.phase === 'bid' ? st.turn : who(st, st.turn), late = st.due && now >= st.due, s = st.seats[p]; if (!bot(s) && !late) { // 只剩一張：自動出
      if (st.phase === 'play' && st.hands[st.turn].length === 1 && now - st.at > 700 * h.speed) return G.put(st, st.hands[st.turn][0], now); return false; }
    if (!late && now - st.at < (s.ai ? (st.phase === 'bid' ? 900 : 700) : 4000) * h.speed) return false; if (st.phase === 'bid') { const b = choose(st.hands[st.turn], st.A, st.dealer); return G.call(st, legal(st.A, st.dealer, b) ? b : 'P', now); }
    const c = ask(`b${st.gid}_${st.step}`, { ...G.know(st, st.turn), level: s.level || 'normal' }, decide); return c == null ? false : G.put(st, c, now);
  },
  viewFor(st, i) {
    const c = st.c, dm = c ? (c.by + 2) % 4 : -1, open = c && (st.hist.length || st.trick.length), fly = c && pilot(st.seats, c.by) === i && i === dm, see = k => k === i || st.phase === 'show' || st.phase === 'over' || (open && k === dm) || (fly && k === c.by && open);
    return { hands: st.hands.map((h, k) => (see(k) ? (st.phase === 'show' || st.phase === 'over' ? st.full[k] : h) : null)), cnt: st.hands.map(h => h.length), dealer: st.dealer, vul: st.vul, A: st.A, c, dm, turn: st.turn, act: st.phase === 'bid' ? st.turn : st.phase === 'play' && !st.done ? who(st, st.turn) : -1, trick: st.trick, w: st.done ? st.w : -1, tricks: st.tricks, last: st.hist.length ? st.hist.at(-1) : null, n: st.n, res: st.res, sheet: st.sheet, tot: st.tot, nx: st.nx, win: st.win };
  },
  join(st, m) { const k = st.seats.findIndex(x => x.ai); if (k < 0) return false; st.seats[k] = { uid: m.uid, name: m.name, z: m.z }; return true; },
};
