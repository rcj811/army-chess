// 彈珠跳棋：121 孔六角星、2～6 人。座標用六角格 (q, r)，z = r、x = q、y = -q-r
import { fillSeats, reseat, takeSeat, carry, limit } from '../../shared/parlor/seats.js';
export const CELLS = []; const ID = new Map(), key = (q, r) => (q + 9) * 32 + r + 9;
for (let r = -8; r <= 8; r++) for (let q = -8; q <= 8; q++) { const y = -q - r; if ((q >= -4 && r >= -4 && y >= -4) || (q <= 4 && r <= 4 && y <= 4)) { ID.set(key(q, r), CELLS.length); CELLS.push([q, r]); } }
const D = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
/** 每個孔往六個方向一路看過去的孔 */
export const LINES = CELLS.map(([q, r]) => D.map(([a, b]) => { const l = []; for (let k = 1; ; k++) { const i = ID.get(key(q + a * k, r + b * k)); if (i == null) return l; l.push(i); } }));
/** 六個尖角，順時針：下、左下、左上、上、右上、右下；對面 = +3 */
export const tipOf = ([q, r]) => { const y = -q - r; return r > 4 ? 0 : q < -4 ? 1 : y > 4 ? 2 : r < -4 ? 3 : q > 4 ? 4 : y < -4 ? 5 : -1; };
export const TIP = CELLS.map(tipOf), HOME = [0, 1, 2, 3, 4, 5].map(t => CELLS.map((_, i) => i).filter(i => TIP[i] === t));
const APEX = HOME.map(h => h.reduce((a, b) => { const m = i => { const [q, r] = CELLS[i]; return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)); }; return m(b) > m(a) ? b : a; }));
export const dist = (a, b) => { const [q, r] = CELLS[a], [s, t] = CELLS[b]; return (Math.abs(q - s) + Math.abs(r - t) + Math.abs(q + r - s - t)) / 2; };
export const SEATS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
/** 從 a 出發能到的孔：Map(孔 → 走過的路線)。b[i] = 0 空、否則座位 + 1 */
export function reach(b, a, far = false) {
  const out = new Map(), me = b[a]; b[a] = 0; for (const l of LINES[a]) if (l.length && !b[l[0]]) out.set(l[0], [a, l[0]]);
  const seen = new Map([[a, [a]]]), Q = [a];
  while (Q.length) { const x = Q.shift(), path = seen.get(x); for (const l of LINES[x]) { let k = 0; while (k < l.length && !b[l[k]]) k++; if (k >= l.length || (!far && k)) continue; const to = 2 * k + 1; if (to >= l.length) continue; let ok = true; for (let j = k + 1; j <= to; j++) if (b[l[j]]) { ok = false; break; } if (ok && !seen.has(l[to])) { seen.set(l[to], [...path, l[to]]); Q.push(l[to]); } } }
  b[a] = me; seen.delete(a); for (const [k, v] of seen) out.set(k, v); return out;
}
const goal = t => (t + 3) % 6;
/** 不能停在別人的三角：只能停在中間、自己的家、對面的目標 */
export const canRest = (i, tip) => TIP[i] < 0 || TIP[i] === tip || TIP[i] === goal(tip);
export function legal(b, a, tip, far) { const m = reach(b, a, far); for (const k of [...m.keys()]) if (!canRest(k, tip)) m.delete(k); return m; }
export const homeCount = (b, s, tip) => HOME[goal(tip)].filter(i => b[i] === s + 1).length;
const done = (b, s, tip) => { const n = homeCount(b, s, tip); return n === 10 || (n >= 6 && HOME[goal(tip)].every(i => b[i])); };
const mine = (b, s) => { const l = []; for (let i = 0; i < b.length; i++) if (b[i] === s + 1) l.push(i); return l; };
export function value(b, s, tip) { const g = goal(tip), ap = APEX[g], base = APEX[tip]; let v = 0; for (const i of mine(b, s)) { const d = dist(i, ap), side = Math.abs(dist(i, ap) + dist(i, base) - 16); v -= d ** 1.45 + side * 0.35; if (TIP[i] === g) v += 3; if (TIP[i] === tip) v -= 1.5; } return v; }
export function think(b, s, tip, far, level, prev) {
  b = b.slice(); const all = []; for (const a of mine(b, s)) for (const [to] of legal(b, a, tip, far)) { b[a] = 0; b[to] = s + 1; const v = done(b, s, tip) ? 1e6 : value(b, s, tip) + Math.random() * (level === 'easy' ? 9 : 0.4) - (prev && prev[0] === to && prev[1] === a ? 6 : 0); b[to] = 0; b[a] = s + 1; all.push([v, a, to]); }
  if (!all.length) return null; all.sort((x, y) => y[0] - x[0]); if (all[0][0] >= 1e6 || (level !== 'hard' && homeCount(b, s, tip) < 6)) return all[0];
  // 多看自己的下一步：困難級全程看，其他級快到家時才看，才不會在門口打轉
  let best = null; for (const m of all.slice(0, 22)) { b[m[1]] = 0; b[m[2]] = s + 1; let w = -1e9; for (const a of mine(b, s)) for (const [to] of legal(b, a, tip, far)) { b[a] = 0; b[to] = s + 1; const v = done(b, s, tip) ? 1e5 : value(b, s, tip); if (v > w) w = v; b[to] = 0; b[a] = s + 1; } b[m[2]] = 0; b[m[1]] = s + 1; const v = w + m[0] * 0.45; if (!best || v > best[0]) best = [v, m[1], m[2]]; } return best;
}
const CAP = 220;
export const G = {
  id: 'marbles', min: 1, max: 6, reseat, join: takeSeat,
  newMatch(cfg, seats, prev) {
    seats = fillSeats(cfg, seats, 6); const n = seats.length, tips = SEATS[n], b = Array(121).fill(0); tips.forEach((t, s) => HOME[t].forEach(i => { b[i] = s + 1; })); const first = prev ? (prev.first + 1) % n : cfg.solo ? 0 : Math.floor(Math.random() * n);
    return { seats, tips, first, turn: first, b, n: 0, last: null, lasts: {}, phase: 'play', win: null, wins: carry(prev, seats, 'wins'), due: cfg.timer ? Date.now() + limit(cfg) : null };
  },
  go(st, a, to, now) {
    const s = st.turn, tip = st.tips[s]; if (st.b[a] !== s + 1) return false; const p = legal(st.b, a, tip, st.cfg.far).get(to); if (!p) return false;
    st.b[a] = 0; st.b[to] = s + 1; st.last = { s, path: p }; st.lasts[s] = [a, to]; st.n++; st.step++; st.at = now;
    if (done(st.b, s, tip) || st.n >= CAP * st.seats.length) { const rank = st.seats.map((_, i) => ({ i, h: homeCount(st.b, i, st.tips[i]), v: value(st.b, i, st.tips[i]) })).sort((x, y) => (y.i === s && done(st.b, s, tip)) - (x.i === s && done(st.b, s, tip)) || y.h - x.h || y.v - x.v); st.phase = 'over'; st.due = null; st.win = { s: rank[0].i, rank: rank.map(({ i, h }) => ({ i, h })) }; st.wins[rank[0].i]++; return true; }
    G.pass(st, now); return true;
  },
  pass(st, now) { for (let k = 0; k < st.seats.length; k++) { st.turn = (st.turn + 1) % st.seats.length; if (mine(st.b, st.turn).some(a => legal(st.b, a, st.tips[st.turn], st.cfg.far).size)) break; } st.due = limit(st.cfg) ? now + limit(st.cfg) : null; },
  act: (st, i, a, now) => (a.a === 'go' && a.step === st.step && i === st.turn && a.from >= 0 && a.from < 121 && a.to >= 0 && a.to < 121 ? G.go(st, a.from, a.to, now) : false),
  tick(st, now, h) {
    const s = st.seats[st.turn], late = st.due && now >= st.due; st.at = st.at || now; const wait = 900 + (st.last ? Math.min(6, st.last.path.length - 1) * 260 : 0); if (!(s.ai || s.gone || late) || (!late && now - st.at < wait * h.speed)) return false;
    const m = think(st.b, st.turn, st.tips[st.turn], st.cfg.far, s.level || 'normal', st.lasts[st.turn]); if (!m) { st.step++; G.pass(st, now); return true; } return G.go(st, m[1], m[2], now);
  },
  viewFor: st => ({ b: st.b, tips: st.tips, turn: st.turn, first: st.first, n: st.n, last: st.last, win: st.win, wins: st.wins, homes: st.tips.map((t, i) => homeCount(st.b, i, t)) }),
};
