// 數字拼磚：1～13 四色各兩份＋兩張百搭，共 106 張。同色連號或同號異色三張以上成一組，桌上的組合可以重新拆拼
import { ask } from '../../en/games/kit/brain.js';
import { fillSeats, reseat, takeSeat, carry, limit, shuffle } from '../../shared/parlor/seats.js';
export const joker = t => t >= 104, num = t => (joker(t) ? 0 : t % 13 + 1), col = t => (joker(t) ? -1 : (t % 52) / 13 | 0), FIRST = 30;
/** 成立就回傳 { run, value }，否則 null。連號要照順序排 */
export function check(set) {
  const n = set.length, R = set.map((t, i) => [t, i]).filter(([t]) => !joker(t)); if (n < 3) return null; if (!R.length) return { run: false, value: 0 };
  const [t0, i0] = R[0], x = num(t0);
  if (n <= 4 && R.every(([t]) => num(t) === x) && new Set(R.map(([t]) => col(t))).size === R.length) return { run: false, value: x * n };
  const base = x - i0; if (base < 1 || base + n - 1 > 13 || !R.every(([t, i]) => col(t) === col(t0) && num(t) - i === base)) return null; return { run: true, value: n * base + n * (n - 1) / 2 };
}
export const worth = L => L.reduce((a, t) => a + (joker(t) ? 30 : num(t)), 0);
/** 把一堆磚排成最像樣的順序（百搭自動補空位） */
export function order(L) {
  const J = L.filter(joker), R = L.filter(t => !joker(t)); if (!R.length) return J; if (R.every(t => num(t) === num(R[0]))) return [...R.sort((a, b) => col(a) - col(b)), ...J];
  R.sort((a, b) => num(a) - num(b) || col(a) - col(b)); const out = [R[0]]; for (let i = 1; i < R.length; i++) { for (let g = num(R[i]) - num(R[i - 1]) - 1; g > 0 && J.length && g <= J.length; g--) out.push(J.pop()); out.push(R[i]); } while (J.length) { const last = out.length ? num(R.at(-1)) + (out.length - 1 - out.lastIndexOf(R.at(-1))) : 0; if (last < 13) out.push(J.pop()); else out.unshift(J.pop()); } return out;
}
// ---------- 求解：把桌上全部＋手上盡量多的磚拆成合法組合。由 1 掃到 13，記住每色兩條連號目前多長 ----------
export function solve(table, hand, { value = false, useJ = true } = {}) {
  const T = Array.from({ length: 4 }, () => Array.from({ length: 14 }, () => [])), H = Array.from({ length: 4 }, () => Array.from({ length: 14 }, () => [])), tj = table.filter(joker), hj = useJ ? hand.filter(joker) : []; for (const t of table) if (!joker(t)) T[col(t)][num(t)].push(t); for (const t of hand) if (!joker(t)) H[col(t)][num(t)].push(t); const J = tj.length + hj.length;
  // 狀態碼：四色的連號長度（各 0～15 表示 a*4+b）＋這個數字各色拿去湊同號的張數＋用掉的百搭
  let S = new Map([[0, { s: 0, p: null }]]); const LEN = c => 16 ** c, GB = 65536, JB = GB * 81;
  for (let n = 1; n <= 13; n++) {
    for (let c = 0; c < 4; c++) {
      const N = new Map(), t = T[c][n].length, h = H[c][n].length;
      for (const [k, o] of S) {
        const j = Math.floor(k / JB), lens = k % GB, pr = Math.floor(lens / LEN(c)) % 16, a = pr >> 2, b = pr & 3, ea = a === 0 || a === 3, eb = b === 0 || b === 3;
        for (let r = 0; r < 3; r++) {
          const W = r === 0 ? (ea && eb ? [[0, 0, 0]] : []) : r === 1 ? [...(eb ? [[Math.min(3, a + 1), 0, 1]] : []), ...(ea && a !== b ? [[0, Math.min(3, b + 1), 2]] : [])] : [[Math.min(3, a + 1), Math.min(3, b + 1), 3]]; if (!W.length) continue;
          for (let g = 0; g < 3; g++) { const u = r + g; for (let q = Math.max(0, u - t - h); q <= J - j && u - q >= t; q++) for (const [x, y, w] of W) {
            const hi = Math.max(x, y), lo = Math.min(x, y), nk = lens - pr * LEN(c) + (hi * 4 + lo) * LEN(c) + (Math.floor(k % JB / GB) + g * 3 ** c) * GB + (j + q) * JB, s = o.s + (value ? u * n : (u - q - t) * 1000 + (u - q - t) * n), old = N.get(nk); if (!old || s > old.s) N.set(nk, { s, p: o, r, g, q, w, c, n });
          } }
        }
      } S = N;
    }
    const N = new Map(); for (const [k, o] of S) { const gv = Math.floor(k % JB / GB), G = [gv % 3, Math.floor(gv / 3) % 3, Math.floor(gv / 9) % 3, Math.floor(gv / 27)], m = G[0] + G[1] + G[2] + G[3]; if (m && !(m >= 6 || ((m === 3 || m === 4) && Math.max(...G) === 1))) continue; const nk = k - gv * GB, old = N.get(nk); if (!old || o.s > old.s) N.set(nk, o); } S = N;
  }
  let best = null, top = -1; for (const [k, o] of S) { const j = Math.floor(k / JB), l = k % GB; if (j < tj.length || [0, 1, 2, 3].some(c => { const p = Math.floor(l / LEN(c)) % 16; return (p >> 2 && p >> 2 !== 3) || (p & 3 && (p & 3) !== 3); })) continue; const v = o.s + (value ? 0 : (j - tj.length) * 1000); if (v > top) { top = v; best = o; } } if (!best) return null;
  const path = []; for (let o = best; o.p; o = o.p) path.push(o); path.reverse(); const out = [], run = Array.from({ length: 4 }, () => [[0, []], [0, []]]), JJ = [...tj, ...hj]; let grp = [[], [], [], []]; const close = x => { if (x[1].length) out.push(x[1]); return [0, []]; };
  for (const { r, g, q, w, c, n } of path) {
    const pool = [...T[c][n], ...H[c][n]].slice(0, r + g - q); for (let i = 0; i < q; i++) pool.push(JJ.shift()); let [A, B] = run[c]; const add = x => { x[1].push(pool.shift()); x[0] = Math.min(3, x[0] + 1); return x; }; A = w & 1 ? add(A) : close(A); B = w & 2 ? add(B) : close(B); run[c] = B[0] > A[0] ? [B, A] : [A, B]; grp[c] = pool;
    if (c === 3) { const m = grp.flat().length; if (m) { const G1 = [], G2 = []; if (m <= 4) G1.push(...grp.flat()); else { for (const l of grp) if (l.length === 2) { G1.push(l[0]); G2.push(l[1]); } for (const l of grp) if (l.length === 1) (G1.length <= G2.length ? G1 : G2).push(l[0]); } out.push(G1); if (G2.length) out.push(G2); } grp = [[], [], [], []]; }
  }
  for (const p of run) p.forEach(close); return out.filter(x => x.length);
}
/** 新的桌面盡量照原本的位置排，大家看得出來改了哪裡 */
function settle(old, now) { const at = s => { let b = 1e3; old.forEach((o, i) => { if (b === 1e3 && s.some(t => o.includes(t))) b = i; }); return b; }; return now.map(s => [at(s), s]).sort((a, b) => a[0] - b[0]).map(x => x[1]); }
export function think({ sets, hand, melded, level, pool }) {
  if (!melded) { for (const useJ of [false, true]) { const r = solve([], hand, { value: true, useJ }); if (r && r.reduce((a, s) => a + check(s).value, 0) >= FIRST) return { sets: [...sets, ...r] }; } return {}; }
  const full = level === 'hard' || (level !== 'easy' && Math.random() < 0.75), base = full ? sets.flat() : [], keep = full ? [] : sets, used = r => r.flat().length - base.length; let r = solve(base, hand, { useJ: false });
  const all = solve(base, hand, { useJ: true }); if (all && used(all) === hand.length) r = all; else if ((!r || !used(r)) && !pool && all && used(all)) r = all; if (!r || !used(r)) return {}; return { sets: full ? settle(sets, r) : [...keep, ...r] };
}
const same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join(), next = st => { st.turn = (st.turn + 1) % st.seats.length; };
export const G = {
  id: 'tiles', min: 1, max: 4, reseat, join: takeSeat, grace: 25000,
  newMatch(cfg, seats, prev) { seats = fillSeats(cfg, seats, 4); const n = seats.length, d = shuffle([...Array(106).keys()]), first = prev ? (prev.first + 1) % n : cfg.solo ? 0 : Math.floor(Math.random() * n); return { seats, first, turn: first, sets: [], hands: seats.map((_, i) => d.slice(i * 14, i * 14 + 14)), pool: d.slice(n * 14), melded: seats.map(() => false), fresh: [], ev: null, passes: 0, n: 0, phase: 'play', win: null, score: carry(prev, seats, 'score'), wins: carry(prev, seats, 'wins'), due: cfg.timer ? Date.now() + limit(cfg) : null }; },
  end(st, w) { const left = st.hands.map(worth); if (w < 0) { const m = Math.min(...left); w = left.indexOf(m); } const d = left.map((x, i) => (i === w ? 0 : left[w] - x)); d[w] = -d.reduce((a, x) => a + x, 0); d.forEach((x, i) => { st.score[i] += x; }); st.wins[w]++; st.phase = 'over'; st.due = null; st.win = { s: w, d, left: st.hands.map(h => h.length), out: !st.hands[w].length, hands: st.hands }; },
  after(st, now) { st.n++; st.step++; st.at = now; if (!st.hands[st.turn].length) { G.end(st, st.turn); return; } if (st.passes >= st.seats.length) { G.end(st, -1); return; } next(st); st.due = limit(st.cfg) ? now + limit(st.cfg) : null; },
  /** 出牌為什麼不行；可以就回傳空字串 */
  why(old, sets, hand, melded) {
    const was = old.flat(), now = sets.flat(), add = now.filter(t => !was.includes(t)); if (new Set(now).size !== now.length || !was.every(t => now.includes(t))) return '桌上的磚不能收回手上'; if (!add.length) return '還沒放下任何一張手上的磚'; if (!add.every(t => hand.includes(t))) return '這張磚不在你手上'; if (!sets.every(check)) return '有組合還不成立（紅框的那幾組）';
    if (!melded) { const own = sets.filter(s => !old.some(o => same(o, s))); if (own.some(s => s.some(t => was.includes(t)))) return '第一次出牌只能用自己手上的磚，還不能動桌上的'; const p = own.reduce((a, s) => a + check(s).value, 0); if (p < FIRST) return `第一次出牌要滿 ${FIRST} 分，現在 ${p} 分`; } return '';
  },
  put(st, sets, now) { const i = st.turn, h = st.hands[i]; if (!Array.isArray(sets) || !sets.every(s => Array.isArray(s) && s.every(t => Number.isInteger(t) && t >= 0 && t < 106)) || G.why(st.sets, sets, h, st.melded[i])) return false; const was = st.sets.flat(); st.fresh = sets.flat().filter(t => !was.includes(t)); st.sets = sets; st.hands[i] = h.filter(t => !st.fresh.includes(t)); st.melded[i] = true; st.passes = 0; st.ev = { i, k: 'put', c: st.fresh.length }; G.after(st, now); return true; },
  draw(st, now) { const i = st.turn, t = st.pool.pop(); if (t != null) { st.hands[i].push(t); st.passes = 0; st.got = { i, t }; } else st.passes++; st.fresh = []; st.ev = { i, k: t != null ? 'draw' : 'pass' }; G.after(st, now); return true; },
  act: (st, i, a, now) => (a.step !== st.step || i !== st.turn ? false : a.a === 'put' ? G.put(st, a.sets, now) : a.a === 'draw' ? G.draw(st, now) : false),
  tick(st, now, h) { const i = st.turn, s = st.seats[i], late = st.due && now >= st.due + 1500; st.at = st.at || now; if (late && !s.ai && !s.gone) return G.draw(st, now); if (!(s.ai || s.gone) || now - st.at < 1900 * h.speed) return false; const r = ask(`${st.gid}-${st.step}`, { sets: st.sets, hand: st.hands[i], melded: st.melded[i], level: s.level || 'normal', pool: st.pool.length }, think); if (!r) return false; return r.sets && G.put(st, r.sets, now) ? true : G.draw(st, now); },
  viewFor: (st, i) => ({ sets: st.sets, hand: st.hands[i], left: st.hands.map(h => h.length), pool: st.pool.length, melded: st.melded, fresh: st.fresh, ev: st.ev, got: st.got && st.got.i === i ? st.got.t : -1, turn: st.turn, first: st.first, n: st.n, win: st.win, score: st.score, wins: st.wins }),
};
