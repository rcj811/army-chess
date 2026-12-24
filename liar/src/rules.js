// 吹牛骰子：每人五顆骰子蓋在盅裡，輪流往上喊，不信就開。喊錯或抓錯的人少一個籌碼，籌碼沒了出局
import { fillSeats, reseat, takeSeat, carry, limit } from '../../shared/parlor/seats.js';
export const N = 5, RANK = [0, 6, 1, 2, 3, 4, 5];   // 同樣數量時點數大小：2 < 3 < 4 < 5 < 6 < 1
export const higher = (n, f, b) => !b || n > b.n || (n === b.n && RANK[f] > RANK[b.f]);
export const hits = (d, f, wild) => d.filter(x => x === f || (wild && x === 1)).length;
const roll = () => Array.from({ length: N }, () => 1 + Math.floor(Math.random() * 6)).sort((a, b) => a - b);
const alive = st => st.seats.map((_, i) => i).filter(i => st.hp[i] > 0), next = (st, i) => { do i = (i + 1) % st.seats.length; while (st.hp[i] <= 0); return i; };
/** m 顆不知道的骰子裡，至少有 k 顆中的機率 */
export function atLeast(m, k, p) { if (k <= 0) return 1; if (k > m) return 0; let c = (1 - p) ** m, s = 0; for (let i = 0; i <= m; i++) { if (i >= k) s += c; c *= (m - i) / (i + 1) * p / (1 - p); } return Math.min(1, s); }
export function think({ dice, bid, total, wild, level, hist, me }) {
  const m = total - N, P = (n, f) => atLeast(m, n - hits(dice, f, wild && f !== 1), wild && f !== 1 ? 1 / 3 : 1 / 6), nz = { easy: 0.3, normal: 0.12, hard: 0.05 }[level] || 0.12, jit = () => (Math.random() - 0.5) * 2 * nz;
  if (!bid) { const f = [2, 3, 4, 5, 6].map(x => [hits(dice, x, wild) + Math.random() * (Math.random() < 0.2 ? 3 : 0.5), x]).sort((a, b) => b[0] - a[0])[0][1]; return { n: Math.max(1, Math.min(total, Math.round(hits(dice, f, wild) + m * (wild ? 0.2 : 0.09)))), f }; }
  // 喊的人手上通常真的有：依他喊的內容調高一點可信度；自己喊過同點數的人更可信
  const told = hist.filter(h => h.s === bid.s && h.s !== me && h.f === bid.f).length, trust = level === 'easy' ? 0 : 0.6 + 0.35 * Math.min(2, told), pr = wild && bid.f !== 1 ? 1 / 3 : 1 / 6, need = bid.n - hits(dice, bid.f, wild && bid.f !== 1);
  const lo = Math.floor(trust), t = trust - lo, pb = atLeast(m, need - lo, pr) * (1 - t) + atLeast(m, need - lo - 1, pr) * t, S = [];
  for (let f = 1; f <= 6; f++) { const n = higher(bid.n, f, bid) ? bid.n : bid.n + 1; if (n > total) continue; const w = wild && f !== 1; S.push([P(n, f) + (hits(dice, f, w) ? 0.03 * hits(dice, f, w) : 0) + jit(), n, f]); if (P(n + 1, f) > 0.62 && n + 1 <= total && Math.random() < 0.35) S.push([P(n + 1, f) - 0.02, n + 1, f]); }
  if (!S.length) return { open: 1 }; S.sort((a, b) => b[0] - a[0]); const best = S[0], op = 1 - pb + jit(); if (op > best[0] + (Math.random() < 0.12 ? 0.25 : 0.02)) return { open: 1 }; return { n: best[1], f: best[2] };
}
function deal(st, now) { st.round++; st.dice = st.seats.map((_, i) => (st.hp[i] > 0 ? roll() : [])); st.bid = null; st.hist = []; st.wild = !st.cfg.pure; st.show = null; st.stage = 'shake'; st.at = now; st.due = null; st.step++; }
const T = (st, now) => { st.at = now; st.due = limit(st.cfg) ? now + limit(st.cfg) : null; st.step++; };
export const G = {
  id: 'liar', min: 1, max: 6, reseat, join: takeSeat,
  newMatch(cfg, seats, prev) {
    seats = fillSeats(cfg, seats, 6); const st = { cfg, seats, hp: seats.map(() => cfg.hp || 3), wins: carry(prev, seats, 'wins'), out: [], round: 0, phase: 'play', win: null, step: prev ? prev.step + 1 : 0 }; st.turn = Math.floor(Math.random() * seats.length); deal(st, Date.now()); return st;
  },
  bid(st, n, f, now) { const total = alive(st).length * N; if (!Number.isInteger(n) || n < 1 || n > total || !(f >= 1 && f <= 6) || !Number.isInteger(f) || !higher(n, f, st.bid)) return false; st.bid = { s: st.turn, n, f }; st.hist.push(st.bid); if (f === 1) st.wild = false; st.turn = next(st, st.turn); T(st, now); return true; },
  open(st, now) {
    if (!st.bid) return false; const { s, n, f } = st.bid, w = st.wild && f !== 1, count = st.dice.reduce((a, d) => a + hits(d, f, w), 0), by = st.turn, loser = count >= n ? by : s; st.hp[loser]--; if (!st.hp[loser]) st.out.push(loser);
    st.show = { by, s, n, f, count, loser, w, dead: !st.hp[loser] }; st.stage = 'show'; st.at = now; st.due = null; st.step++; return true;
  },
  act(st, i, a, now) { if (st.stage !== 'bid' || a.step !== st.step || i !== st.turn) return false; return a.a === 'bid' ? G.bid(st, a.n, a.f, now) : a.a === 'open' ? G.open(st, now) : false; },
  tick(st, now, h) {
    if (st.stage === 'shake') { if (now - st.at < 2300 * h.speed) return false; st.stage = 'bid'; T(st, now); return true; }
    if (st.stage === 'show') {
      if (now - st.at < (4200 + st.show.count * 230) * h.speed) return false; const L = alive(st);
      if (L.length < 2) { st.phase = 'over'; st.win = { s: L[0], rank: [L[0], ...[...st.out].reverse()] }; st.wins[L[0]]++; st.step++; return true; }
      st.turn = st.hp[st.show.loser] > 0 ? st.show.loser : next(st, st.show.loser); deal(st, now); return true;
    }
    const s = st.seats[st.turn], late = st.due && now >= st.due; if (!(s.ai || s.gone || late)) return false; if (st.wait == null || st.waitStep !== st.step) { st.wait = 1500 + Math.random() * 1500; st.waitStep = st.step; } if (!late && now - st.at < st.wait * h.speed) return false;
    const m = think({ dice: st.dice[st.turn], bid: st.bid, total: alive(st).length * N, wild: st.wild, level: s.level || 'normal', hist: st.hist, me: st.turn }); return m.open ? G.open(st, now) : G.bid(st, m.n, m.f, now) || G.open(st, now);
  },
  viewFor: (st, i) => ({ dice: st.dice.map((d, k) => (k === i || st.stage === 'show' ? d : d.map(() => 0))), hp: st.hp, bid: st.bid, hist: st.hist, wild: st.wild, stage: st.stage, turn: st.turn, round: st.round, show: st.show, total: st.dice.reduce((a, d) => a + d.length, 0), win: st.win, wins: st.wins }),
};
