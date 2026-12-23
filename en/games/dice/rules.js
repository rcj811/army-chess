// Dockside Dice：五顆骰子、13 格計分。規則是公有領域的老遊戲，名稱用自己的
export const CATS = [['ones', 'Ones'], ['twos', 'Twos'], ['threes', 'Threes'], ['fours', 'Fours'], ['fives', 'Fives'], ['sixes', 'Sixes'], ['three', '3 alike'], ['four', '4 alike'], ['house', 'Full house'], ['small', 'Short run'], ['large', 'Long run'], ['jack', 'Five alike'], ['any', 'Anything']];
export const HINT = ['Add up the ones', 'Add up the twos', 'Add up the threes', 'Add up the fours', 'Add up the fives', 'Add up the sixes', 'Three the same: total of all dice', 'Four the same: total of all dice', 'Three and two the same: 25', 'Four in a row: 30', 'Five in a row: 40', 'All five the same: 50', 'Total of all dice'];
const cnt = d => { const c = [0, 0, 0, 0, 0, 0, 0]; for (const x of d) c[x]++; return c; }, sum = d => d.reduce((a, b) => a + b, 0), run = (c, n) => { let k = 0; for (let i = 1; i < 7; i++) { k = c[i] ? k + 1 : 0; if (k >= n) return true; } return false; };
export function value(k, d, joker) { const c = cnt(d), m = Math.max(...c); if (k < 6) return c[k + 1] * (k + 1); return [m > 2 ? sum(d) : 0, m > 3 ? sum(d) : 0, joker || (m === 3 && c.includes(2)) ? 25 : 0, joker || run(c, 4) ? 30 : 0, joker || run(c, 5) ? 40 : 0, m > 4 ? 50 : 0, sum(d)][k - 6]; }
/** 這副骰子能填哪些格、各得幾分（第二次以後的五個一樣：先填對應的上半格，填過才能當百搭） */
export function options(card, d) {
  const five = d.every(x => x === d[0]), jk = five && card[11] != null, up = d[0] - 1, O = Array(13).fill(null); for (let k = 0; k < 13; k++) { if (card[k] != null) continue; if (jk) { if (card[up] == null) { if (k !== up) continue; } else if (k < 6 && card.slice(6).some(x => x == null)) continue; } O[k] = value(k, d, jk); } return { O, bonus: five && card[11] === 50 ? 100 : 0 };
}
export const totals = s => { const up = sum(s.card.slice(0, 6).map(x => x || 0)), b = up >= 63 ? 35 : 0; return { up, b, x: s.extra, all: up + b + s.extra + sum(s.card.slice(6).map(x => x || 0)) }; };
const roll = () => 1 + Math.floor(Math.random() * 6);
// ---------- 電腦：把 252 種骰子組合、兩次重骰的期望值全部算出來 ----------
let TB = null;
function tables() {
  if (TB) return TB; const keyOf = d => { const c = cnt(d); return c[1] + 6 * (c[2] + 6 * (c[3] + 6 * (c[4] + 6 * (c[5] + 6 * c[6])))); }, all = [], idx = {}; const rec = (d, m, n, out) => { if (d.length === n) { out.push([...d]); return; } for (let x = m; x < 7; x++) { d.push(x); rec(d, x, n, out); d.pop(); } };
  rec([], 1, 5, all); all.forEach((d, i) => { idx[keyOf(d)] = i; }); const F = [1, 1, 2, 6, 24, 120], keep = [], kid = {}, out = []; for (let n = 0; n < 6; n++) { const K = []; rec([], 1, n, K); const R = []; rec([], 1, 5 - n, R); const pr = R.map(r => F[5 - n] / cnt(r).reduce((a, c) => a * F[c], 1) / 6 ** (5 - n)); for (const k of K) { kid[keyOf(k)] = keep.length; keep.push(k); out.push(R.map((r, j) => [idx[keyOf([...k, ...r])], pr[j]])); } }
  const subs = all.map(d => { const s = new Set(); for (let m = 0; m < 32; m++) s.add(kid[keyOf(d.filter((_, i) => m >> i & 1))]); return [...s]; }); return (TB = { all, idx, keep, out, subs, keyOf });
}
const PAR = [2.1, 5.3, 8.6, 12.2, 15.7, 19.2, 21.7, 13.1, 22.6, 29.5, 32.7, 16.9, 22]; // 每一格平常大約拿得到的分數：分數低於行情就少用它
const worth = (card, k, v) => { let g = v - PAR[k] * (k === 12 ? 1 : k === 11 ? 0.9 : 0.85); if (k < 6) { const have = sum(card.slice(0, 6).map(x => x || 0)), par = [0, 1, 2, 3, 4, 5].reduce((a, j) => a + (card[j] == null ? 0 : 3 * (j + 1)), 0), d = have - par, n = v - 3 * (k + 1); g += Math.max(-14, Math.min(8, n * (d + n > -12 ? 0.9 : 0.3))); } return g; };
export function best(card, d) { const { O, bonus } = options(card, d); let b = -1e9, B = 0; O.forEach((v, k) => { if (v == null) return; const w = worth(card, k, v); if (w > b) { b = w; B = k; } }); return { k: B, w: b + bonus }; }
export function advise(card, d, left, level = 'hard') { // 回傳要留下的骰子；全留＝直接計分
  const T = tables(), lv = T.all.map(x => best(card, x).w); let v = lv; const go = u => T.out.map(o => { let s = 0; for (const [i, p] of o) s += p * u[i]; return s; }); let kv = go(v);
  for (let r = 1; r < left; r++) { v = T.subs.map(s => Math.max(...s.map(k => kv[k]))); kv = go(v); }
  const S = T.subs[T.idx[T.keyOf(d)]].map(k => ({ k, v: kv[k] + (level === 'easy' ? Math.random() * 9 : level === 'normal' ? Math.random() * 2.5 : 0) })).sort((a, b) => b.v - a.v); let K = T.keep[S[0].k]; if (K.length < 5 && kv[S[0].k] <= best(card, d).w) K = d; const need = [...K]; return d.map(x => { const j = need.indexOf(x); if (j < 0) return false; need.splice(j, 1); return true; });
}
const T = c => (c.timer ? c.timer * 1000 : 0), on = s => !s.off && !s.kicked;
function next(st, now) {
  for (let n = 0; n < st.seats.length; n++) { st.turn = (st.turn + 1) % st.seats.length; if (st.p[st.turn].card.some(x => x == null) && !st.seats[st.turn].kicked) { Object.assign(st, { dice: [1, 2, 3, 4, 5].map(() => 0), hold: Array(5).fill(false), rolls: 3, at: now, due: T(st.cfg) ? now + T(st.cfg) : null }); st.step++; return; } }
  st.phase = 'over'; st.due = null; st.step++; const S = st.p.map((p, i) => (st.seats[i].kicked ? -1 : totals(p).all)), m = Math.max(...S); st.win = S.map((x, i) => (x === m ? i : -1)).filter(i => i >= 0); st.win.forEach(i => { st.seats[i].uid && (st.tally[st.seats[i].uid] = (st.tally[st.seats[i].uid] || 0) + 1); });
}
export const G = {
  id: 'dice', min: 1, max: 6,
  newMatch(cfg, seats, prev) {
    seats = seats.slice(0, 6); if (!cfg.solo) { const n = Math.min(6, Math.max(seats.length, seats.filter(s => !s.ai).length + (cfg.bots || 0))); seats = seats.filter(s => !s.ai); while (seats.length < n) seats.push({ ai: true, name: ['Bot Ollie', 'Bot Marge', 'Bot Finn'][seats.filter(s => s.ai).length % 3], level: cfg.level || 'normal' }); }
    const now = Date.now(), first = prev ? (prev.first + 1) % seats.length : 0, st = { cfg, seats, first, turn: first - 1 + seats.length, p: seats.map(() => ({ card: Array(13).fill(null), extra: 0 })), phase: 'roll', step: prev ? prev.step + 1 : 0, tally: prev ? prev.tally : {}, win: null, last: null, wait: [] }; next(st, now); return st;
  },
  reseat: st => [...st.seats.filter(s => s.ai || !s.off), ...st.wait].slice(0, 6),
  score(st, k, now) { const p = st.p[st.turn], { O, bonus } = options(p.card, st.dice); if (O[k] == null) return false; const b0 = totals(p).b; p.card[k] = O[k]; p.extra += bonus; st.last = { i: st.turn, k, v: O[k], b: bonus + totals(p).b - b0, d: st.dice }; next(st, now); return true; },
  act(st, i, a, now) {
    if (i !== st.turn) return false; const can = Array.isArray(a.h) && a.h.length === 5 ? a.h.map(Boolean) : null;
    if (a.a === 'roll') { if (a.step !== st.step || !st.rolls) return false; const h = st.rolls === 3 ? Array(5).fill(false) : can || st.hold; if (h.every(Boolean)) return false; st.hold = h; st.dice = st.dice.map((x, j) => (h[j] ? x : roll())); st.rolls--; st.step++; st.at = now; return true; }
    if (a.a === 'hold') { if (st.rolls === 3 || !can || JSON.stringify(can) === JSON.stringify(st.hold)) return false; st.hold = can; return true; }
    if (a.a === 'score') { if (a.step !== st.step || st.rolls === 3) return false; return G.score(st, a.k, now); }
    return false;
  },
  tick(st, now, h) {
    const s = st.seats[st.turn]; if (s.kicked) { next(st, now); return true; } const late = st.due && now >= st.due; if (!s.ai && !late && on(s)) return false; const p = st.p[st.turn]; if (!late && now - st.at < (!s.ai ? 4000 : st.rolls === 3 ? 900 : 1700) * h.speed) return false;
    if (st.rolls === 3) return G.act(st, st.turn, { a: 'roll', step: st.step }, now); if (late) return G.score(st, best(p.card, st.dice).k, now);
    if (st.rolls && !st.plan) { const k = advise(p.card, st.dice, st.rolls, s.level || 'normal'); if (!k.every(Boolean)) { st.plan = 1; st.hold = k; st.at = now - 700; return true; } } if (st.plan) { st.plan = 0; return G.act(st, st.turn, { a: 'roll', h: st.hold, step: st.step }, now); }
    return G.score(st, best(p.card, st.dice).k, now);
  },
  viewFor: st => ({ turn: st.turn, dice: st.dice, hold: st.hold, rolls: st.rolls, p: st.p, tot: st.p.map(totals), opt: st.phase === 'roll' && st.rolls < 3 ? options(st.p[st.turn].card, st.dice) : null, last: st.last, win: st.win, tally: st.tally, wait: st.wait.map(m => m.name) }),
  // 第一輪還沒打完可以直接加入，之後就等下一局
  join(st, m) { if (st.p.every(p => p.card.filter(x => x != null).length === 0) && st.seats.length < 6) { st.seats.push(m); st.p.push({ card: Array(13).fill(null), extra: 0 }); return true; } if (!st.wait.some(x => x.uid === m.uid)) st.wait.push(m); return false; },
};
