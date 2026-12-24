// 撿紅點：湊 10 或同牌（10、J、Q、K）就撿走。計分照台灣常見算法：兩人只算紅牌、三人加黑桃 A 30、四人再加梅花 A 40
import { fillSeats, reseat, takeSeat, carry, limit, shuffle } from '../../shared/parlor/seats.js';
export const RK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SN = ['梅花', '方塊', '紅心', '黑桃'];
export const rank = k => k % 13 + 1, suit = k => k / 13 | 0, red = k => suit(k) === 1 || suit(k) === 2, name = k => SN[suit(k)] + RK[rank(k)];
export const fits = (a, b) => (rank(a) < 10 && rank(b) < 10 ? rank(a) + rank(b) === 10 : rank(a) === rank(b));
export const pts = (k, n) => { const r = rank(k); return red(k) ? (r === 1 ? 20 : r > 8 ? 10 : r) : k === 39 && n > 2 ? 30 : k === 0 && n > 3 ? 40 : 0; };
export const BASE = { 2: 105, 3: 80, 4: 70 }, sum = (L, n) => L.reduce((a, k) => a + pts(k, n), 0);
/** 這張牌會撿走桌上哪幾張：平常一張（挑分數最高的）；桌上剛好有三張同點數的 5、10、J、Q、K 就整組帶走 */
export function takes(k, table, n) { const m = table.filter(x => fits(k, x)); if (!m.length) return []; const r = rank(k); if (m.length === 3 && (r === 5 || r > 9)) return m; return [m.sort((a, b) => pts(b, n) - pts(a, n))[0]]; }
const put = (st, k) => { let s = 0; const used = new Set(st.table.map(t => t.s)); while (used.has(s)) s++; st.table.push({ k, s }); }, cards = st => st.table.map(t => t.k);
function lay(st, i, k) { const t = takes(k, cards(st), st.seats.length); if (t.length) { st.table = st.table.filter(x => !t.includes(x.k)); st.won[i].push(k, ...t); } else put(st, k); return t; }
export const G = {
  id: 'redten', min: 1, max: 4, reseat, join: takeSeat,
  newMatch(cfg, seats, prev) {
    seats = fillSeats(cfg, seats, 4); const n = seats.length; let d, open; do { d = shuffle([...Array(52).keys()]); open = d.slice(0, 4); } while (new Set(open.map(rank)).size === 1);
    const h = 24 / n, first = prev ? (prev.first + 1) % n : cfg.solo ? 0 : Math.floor(Math.random() * n);
    return { seats, first, turn: first, table: open.map((k, s) => ({ k, s })), hands: seats.map((_, i) => d.slice(4 + i * h, 4 + (i + 1) * h).sort((a, b) => rank(a) - rank(b) || a - b)), deck: d.slice(28), won: seats.map(() => []), ev: null, n: 0, phase: 'play', win: null, score: carry(prev, seats, 'score'), wins: carry(prev, seats, 'wins'), at: Date.now() + 1200, due: cfg.timer ? Date.now() + limit(cfg) : null };
  },
  play(st, k, now) {
    const i = st.turn, h = st.hands[i], j = h.indexOf(k); if (j < 0) return false; h.splice(j, 1); const took = lay(st, i, k), slot = took.length ? -1 : st.table.at(-1).s, f = st.deck.pop(), ftook = lay(st, i, f); st.n++; st.step++; st.at = now;
    st.ev = { i, k, took, slot, f, ftook, fslot: ftook.length ? -1 : st.table.at(-1).s }; st.turn = (i + 1) % st.seats.length;
    if (st.hands.every(x => !x.length)) { const n = st.seats.length, p = st.won.map(w => sum(w, n)), d = p.map(x => x - BASE[n]), top = Math.max(...p); d.forEach((x, q) => { st.score[q] += x; if (p[q] === top) st.wins[q]++; }); st.phase = 'over'; st.due = null; st.win = { p, d, s: p.map((x, q) => q).filter(q => p[q] === top) }; } else st.due = limit(st.cfg) ? now + limit(st.cfg) + 1800 : null; return true;
  },
  act: (st, i, a, now) => (a.a === 'play' && a.step === st.step && i === st.turn ? G.play(st, a.k, now) : false),
  /** 能撿就撿最值錢的；不能撿就丟最不會被別人撿走高分的 */
  think(st, i, level) {
    const n = st.seats.length, T = cards(st), H = st.hands[i], seen = new Set([...T, ...H, ...st.won.flat()]); if (level === 'easy' && Math.random() < 0.4) { const m = H.filter(k => takes(k, T, n).length); return (m.length ? m : H)[Math.floor(Math.random() * (m.length || H.length))]; }
    return H.map(k => { const t = takes(k, T, n); if (t.length) { const g = pts(k, n) + sum(t, n), rivals = t.reduce((a, x) => a + pts(x, n), 0); return [g * 2 + rivals + 1 + Math.random(), k]; } const left = [...Array(52).keys()].filter(x => !seen.has(x) && fits(x, k)).length, mine = H.some(x => x !== k && fits(x, k)); return [-(pts(k, n) + 2) * (level === 'hard' ? 0.35 + left : 1) + (mine ? pts(k, n) * 0.5 : 0) - 1 + Math.random(), k]; }).sort((a, b) => b[0] - a[0])[0][1];
  },
  tick(st, now, h) { const s = st.seats[st.turn], late = st.due && now >= st.due; if (!(s.ai || s.gone || late) || (!late && now - st.at < 3300 * h.speed)) return false; return G.play(st, G.think(st, st.turn, s.level || 'normal'), now); },
  viewFor: (st, i) => ({ turn: st.turn, first: st.first, table: st.table, hand: st.hands[i], left: st.hands.map(h => h.length), deck: st.deck.length, won: st.won, ev: st.ev, n: st.n, win: st.win, score: st.score, wins: st.wins }),
};
