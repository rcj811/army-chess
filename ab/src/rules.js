// 1A2B 猜數字：規則與電腦推理。三種玩法：self 自己猜、duel 兩人互猜、race 大家輪流猜同一組密碼
import { fillSeats, reseat, takeSeat, carry, limit, shuffle } from '../../shared/parlor/seats.js';
/** 位置對的 A、數字對但位置不對的 B */
export function judge(ans, g) { let a = 0, b = 0; for (let i = 0; i < g.length; i++) { if (g[i] === ans[i]) a++; else if (ans.includes(g[i])) b++; } return [a, b]; }
export const valid = (d, n) => typeof d === 'string' && d.length === n && /^\d+$/.test(d) && new Set(d).size === n;
export const random = n => shuffle([...'0123456789']).slice(0, n).join('');
/** 每日挑戰：同一天全站同一組密碼；3、4、5 位數各一題，彼此無關（不能從 3 位推出 4 位） */
export const today = () => { const d = new Date(Date.now() + 8 * 36e5); return d.toISOString().slice(0, 10); };
export function daily(day, n = 4) { let s = 2166136261; for (const c of 'club1a2b' + day + (n === 4 ? '' : '#' + n)) s = Math.imul(s ^ c.charCodeAt(0), 16777619) >>> 0; const L = [...'0123456789']; for (let i = 9; i > 0; i--) { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; const j = s % (i + 1); [L[i], L[j]] = [L[j], L[i]]; } return L.slice(0, n).join(''); }
const ALL = {}; export function all(n) { if (ALL[n]) return ALL[n]; const out = [], go = s => { if (s.length === n) { out.push(s); return; } for (const c of '0123456789') if (!s.includes(c)) go(s + c); }; go(''); return (ALL[n] = out); }
export const fits = (c, log) => log.every(l => { const [a, b] = judge(c, l.d); return a === l.a && b === l.b; });
/** 電腦：簡單常亂猜；普通挑一個說得通的；困難挑「不管答案是什麼，剩下可能最少」的 */
export function think(n, log, level) {
  const done = new Set(log.map(l => l.d)); if (level === 'easy' && Math.random() < 0.5) { let d; do d = random(n); while (done.has(d)); return d; } if (!log.length) return random(n);
  const C = all(n).filter(c => fits(c, log)); if (!C.length) return random(n); const any = () => C[Math.floor(Math.random() * C.length)]; if (level !== 'hard' || C.length < 3) return any();
  const pick = L => (L.length > 260 ? shuffle(L.slice()).slice(0, 260) : L), S = pick(C); let best = null; for (const g of S.slice(0, 70)) { const m = {}; for (const c of S) { const k = judge(c, g).join(); m[k] = (m[k] || 0) + 1; } const v = Object.values(m).reduce((x, y) => x + y * y, 0); if (!best || v < best[0]) best = [v, g]; } return best[1];
}
/** 座位 i 現在猜的是誰的密碼 */
const target = (st, i) => (st.mode === 'duel' ? 1 - i : 0), logOf = (st, i) => (st.mode === 'duel' ? st.log.filter(l => l.s === i) : st.log), due = (st, now) => { st.at = now; st.due = limit(st.cfg) ? now + limit(st.cfg) : null; };
const begin = (st, now) => { st.stage = 'guess'; st.turn = st.first; due(st, now); st.step++; };
export const G = {
  id: 'ab', min: 1, max: 6, reseat, join: takeSeat,
  newMatch(cfg, seats, prev) {
    const day = cfg.mode === 'daily' ? today() : null, mode = day ? 'self' : cfg.mode, n = cfg.n4 || 4, now = Date.now(); seats = mode === 'self' ? seats.slice(0, 1) : fillSeats(mode === 'duel' ? { ...cfg, size: 2 } : cfg, seats, mode === 'duel' ? 2 : 6);
    const st = { cfg, seats, mode, n, day, first: prev && prev.seats.length === seats.length ? (prev.first + 1) % seats.length : cfg.solo ? 0 : Math.floor(Math.random() * seats.length), turn: 0, sec: mode === 'duel' ? seats.map(s => (s.ai ? random(n) : null)) : [day ? daily(day, n) : random(n)], log: [], hit: [], phase: 'play', stage: 'set', win: null, wins: carry(prev, seats, 'wins'), step: 0 };
    if (mode === 'duel') due(st, now); else begin(st, now); return st;
  },
  set(st, i, d, now) { st.sec[i] = d; st.step++; if (st.sec.every(Boolean)) begin(st, now); return true; },
  guess(st, d, now) {
    const i = st.turn, [a, b] = judge(st.sec[target(st, i)], d); st.log.push({ s: i, d, a, b }); st.step++; const N = st.seats.length, hit = a === st.n; if (hit) st.hit.push(i);
    // 互猜時先猜的人猜中了，後猜的人還有最後一次機會，兩邊次數才公平
    if (st.hit.length && !(st.mode === 'duel' && hit && i === st.first)) { st.phase = 'over'; st.at = now; st.due = null; st.win = { s: st.hit, tries: st.seats.map((_, k) => st.log.filter(l => l.s === k).length) }; for (const k of st.hit) st.wins[k]++; return true; }
    st.turn = (i + 1) % N; due(st, now); return true;
  },
  act(st, i, a, now) { if (st.phase !== 'play' || !valid(a.d, st.n)) return false; if (a.a === 'set') return st.stage === 'set' && !st.sec[i] ? G.set(st, i, a.d, now) : false; if (a.a === 'guess') return st.stage === 'guess' && i === st.turn && a.step === st.step ? G.guess(st, a.d, now) : false; return false; },
  tick(st, now, h) {
    const late = st.due && now >= st.due + 600; if (st.stage === 'set') { let ch = false; st.seats.forEach((s, i) => { if (!st.sec[i] && (s.ai || s.gone || late)) { G.set(st, i, random(st.n), now); ch = true; } }); return ch; }
    const s = st.seats[st.turn]; if (!(s.ai || s.gone || late)) return false; if (st.waitStep !== st.step) { st.waitStep = st.step; st.wait = 2300 + Math.random() * 1400; } if (!late && now - st.at < st.wait * h.speed) return false; return G.guess(st, think(st.n, logOf(st, st.turn), s.level || 'normal'), now);
  },
  viewFor: (st, i) => ({ mode: st.mode, day: st.day, n: st.n, stage: st.stage, turn: st.turn, first: st.first, log: st.log, last: st.hit.length > 0 && st.phase === 'play', ready: st.sec.map(Boolean), mine: st.mode === 'duel' ? st.sec[i] : null, sec: st.phase === 'over' ? st.sec : null, win: st.win, wins: st.wins }),
};
