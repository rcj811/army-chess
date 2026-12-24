// 黑白棋：規則、電腦思考（alpha-beta，困難級收官會算到底）
import { ask } from '../../en/games/kit/brain.js';
import { fillSeats, reseat, takeSeat, carry, limit } from '../../shared/parlor/seats.js';
const DIR = [-9, -8, -7, -1, 1, 7, 8, 9], STEP = [];
for (let i = 0; i < 64; i++) STEP.push(DIR.map(d => { const l = []; let r = i >> 3, c = i & 7; const dr = Math.round(d / 8), dc = d - dr * 8; for (r += dr, c += dc; r >= 0 && r < 8 && c >= 0 && c < 8; r += dr, c += dc) l.push(r * 8 + c); return l; }).filter(l => l.length > 1));
/** 下在 i 會翻哪些棋子；空陣列＝不能下 */
export function flips(b, i, p) { if (b[i]) return []; const out = [], o = 3 - p; for (const l of STEP[i]) { let n = 0; while (n < l.length && b[l[n]] === o) n++; if (n && n < l.length && b[l[n]] === p) for (let k = 0; k < n; k++) out.push(l[k]); } return out; }
export const moves = (b, p) => { const m = []; for (let i = 0; i < 64; i++) if (!b[i] && flips(b, i, p).length) m.push(i); return m; };
export const count = b => { let a = 0, w = 0; for (const x of b) if (x === 1) a++; else if (x === 2) w++; return [a, w]; };
const Q = [[120, -24, 18, 6], [-24, -46, -5, -4], [18, -5, 8, 2], [6, -4, 2, 1]], W = Array.from({ length: 64 }, (_, i) => { const r = i >> 3, c = i & 7; return Q[Math.min(r, 7 - r)][Math.min(c, 7 - c)]; });
const NEAR = { 0: [1, 8, 9], 7: [6, 14, 15], 56: [48, 49, 57], 63: [54, 55, 62] };
function score(b, p, mine) {
  let s = 0; const o = 3 - p; for (let i = 0; i < 64; i++) if (b[i]) s += b[i] === p ? W[i] : -W[i];
  for (const c in NEAR) if (b[c]) for (const n of NEAR[c]) if (b[n]) s += (b[n] === p ? 1 : -1) * (10 - W[n]);   // 角落被佔了，旁邊就不再危險
  return s + 9 * (mine - moves(b, o).length);
}
let stopAt = 0, nodes = 0;
function search(b, p, d, al, be, passed) {
  if (!(++nodes & 511) && Date.now() > stopAt) throw 0;
  const ms = moves(b, p); if (!ms.length) { if (passed) { const [x, y] = count(b), v = p === 1 ? x - y : y - x; return v * 1000; } return -search(b, 3 - p, d, -be, -al, true); }
  if (d <= 0) return score(b, p, ms.length);
  ms.sort((x, y) => W[y] - W[x]); let best = -1e9;
  for (const i of ms) { const f = flips(b, i, p); b[i] = p; for (const k of f) b[k] = p; let v; try { v = -search(b, 3 - p, d - 1, -be, -al, false); } finally { b[i] = 0; for (const k of f) b[k] = 3 - p; } if (v > best) best = v; if (v > al) al = v; if (al >= be) break; }
  return best;
}
export function think({ board, me, level }) {
  const b = board.slice(), ms = moves(b, me); if (ms.length < 2) return { i: ms[0] };
  if (level === 'easy' && Math.random() < 0.45) return { i: ms[Math.floor(Math.random() * ms.length)] };
  const left = b.filter(x => !x).length, max = level === 'hard' ? 40 : level === 'easy' ? 1 : left <= 7 ? 7 : 3; stopAt = Date.now() + (level === 'hard' ? 900 : 250);
  let order = ms.sort((x, y) => W[y] - W[x]), best = order[0];
  for (let d = 1; d <= Math.min(max, left); d++) {
    try { const S = []; let al = -1e9; for (const i of order) { const f = flips(b, i, me); b[i] = me; for (const k of f) b[k] = me; let v; try { v = -search(b, 3 - me, d - 1, -1e9, level === 'hard' ? -al : 1e9, false); } finally { b[i] = 0; for (const k of f) b[k] = 3 - me; } if (level !== 'hard') v += Math.random() * 6; S.push([v, i]); if (v > al) al = v; } S.sort((x, y) => y[0] - x[0]); order = S.map(x => x[1]); best = order[0]; } catch (e) { if (e !== 0) throw e; break; }
  }
  return { i: best };
}
export const colorOf = (v, s) => (s === v.first ? 1 : 2);
export const G = {
  id: 'reversi', min: 1, max: 2, reseat, join: takeSeat,
  newMatch(cfg, seats, prev) {
    seats = fillSeats({ ...cfg, size: 2 }, seats, 2); const first = prev ? 1 - prev.first : cfg.solo ? (cfg.side === 'white' ? 1 : 0) : Math.floor(Math.random() * 2), board = Array(64).fill(0); board[27] = board[36] = 2; board[28] = board[35] = 1;
    return { seats, first, turn: first, board, n: 0, last: null, pass: -1, phase: 'play', win: null, wins: carry(prev, seats, 'wins'), due: cfg.timer ? Date.now() + limit(cfg) : null };
  },
  put(st, i, now) {
    const p = colorOf(st, st.turn), f = flips(st.board, i, p); if (!f.length) return false; st.board[i] = p; for (const k of f) st.board[k] = p; st.last = { i, by: st.turn, f }; st.n++; st.step++; st.at = now; st.pass = -1;
    if (moves(st.board, 3 - p).length) st.turn = 1 - st.turn; else if (moves(st.board, p).length) st.pass = 1 - st.turn;
    else { const [b, w] = count(st.board), s = b === w ? -1 : b > w ? st.first : 1 - st.first; st.phase = 'over'; st.due = null; st.win = { s, b, w }; if (s >= 0) st.wins[s]++; return true; }
    st.due = limit(st.cfg) ? now + limit(st.cfg) : null; return true;
  },
  act: (st, i, a, now) => (a.a === 'put' && a.step === st.step && i === st.turn && a.i >= 0 && a.i < 64 ? G.put(st, a.i, now) : false),
  tick(st, now, h) {
    const s = st.seats[st.turn], late = st.due && now >= st.due; st.at = st.at || now; if (!(s.ai || s.gone || late) || (!late && now - st.at < 1400 * h.speed)) return false;
    const r = ask(`${st.gid}-${st.step}`, { board: st.board, me: colorOf(st, st.turn), level: s.level || 'normal' }, think); return r ? G.put(st, r.i, now) : false;
  },
  viewFor: st => ({ board: st.board, turn: st.turn, first: st.first, n: st.n, last: st.last, pass: st.pass, win: st.win, wins: st.wins }),
};
