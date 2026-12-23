// 橋牌打牌：依「看得到的牌」隨機補出其他人的手牌很多次，模擬打完，挑平均拿最多墩的那張
import { suitOf, rank, lens, hcp } from './bid.js';
import { begin, solve, sims, reseed } from './engine.js';
export const beats = (a, b, t) => (suitOf(a) === suitOf(b) ? rank(a) > rank(b) : suitOf(a) === t); // a 有沒有贏過目前最大的 b
export const winner = (T, t) => { let w = T[0]; for (const x of T) if (beats(x.c, w.c, t)) w = x; return w.s; };
export const follow = (h, T) => { if (!T.length) return h; const s = suitOf(T[0].c), f = h.filter(c => suitOf(c) === s); return f.length ? f : h; };
const lowb = m => 31 - Math.clz32(m & -m), hib = m => 31 - Math.clz32(m);
// 模擬用：手牌存成 H[座位*4+花色] 的位元
function pickQ(H, s, T, tr) {
  const o = s * 4;
  if (!T.length) { let b = -1, B = -1e9; for (let u = 0; u < 4; u++) { const m = H[o + u]; if (!m) continue; const all = H[u] | H[4 + u] | H[8 + u] | H[12 + u], t = hib(m), top = t === hib(all); let n = 0; for (let x = m; x; x &= x - 1) n++; let v = n + Math.random() * 3, c = lowb(m); if (top) { v += 4; c = t; } else if (n > 1 && (m >> t - 1 & 1)) { v += 1.5; c = t; } if (u === tr) v -= 1.5; if (v > B) { B = v; b = u * 13 + c; } } return b; }
  const u = suitOf(T[0].c), m = H[o + u]; let w = T[0]; for (const x of T) if (beats(x.c, w.c, tr)) w = x; const mate = ((w.s - s) & 1) === 0, last = T.length === 3;
  if (m) { if (suitOf(w.c) !== u) return u * 13 + lowb(m); const r = rank(w.c), hi = m >> r + 1 << r + 1; if (!hi || last && mate) return u * 13 + lowb(m); if (last) return u * 13 + lowb(hi); if (T.length === 1) { const all = H[u] | H[4 + u] | H[8 + u] | H[12 + u]; const t = hib(hi); return u * 13 + (t === hib(all) && Math.random() < 0.6 ? t : lowb(m)); } if (mate && r >= hib(hi) - 1) return u * 13 + lowb(m); if (mate && r > 9) return u * 13 + lowb(m); let t = hib(hi); while (t > r + 1 && (m >> t - 1 & 1)) t--; return u * 13 + t; }
  if (tr < 4 && !mate && H[o + tr]) { const q = H[o + tr], hi = suitOf(w.c) === tr ? q >> rank(w.c) + 1 << rank(w.c) + 1 : q; if (hi) return tr * 13 + lowb(hi); }
  let b = -1, B = 1e9; for (let x = 0; x < 4; x++) { const q = H[o + x]; if (!q) continue; let n = 0; for (let y = q; y; y &= y - 1) n++; const v = lowb(q) + (x === tr ? 20 : 0) - n * 0.6 + (n > 1 && hib(q) > 10 ? 2 : 0); if (v < B) { B = v; b = x * 13 + lowb(q); } } return b;
}
/** 各難度：n＝還早時照常理打完幾副來估、exact＝剩幾張以內把每種打法算到底、e＝算到底時抽幾副、q＝每副試抽幾次挑最符合叫牌的 */
const LV = { easy: { n: 3, exact: 0, e: 0, q: 2 }, normal: { n: 100, exact: 6, e: 12, q: 10 }, hard: { n: 200, exact: 10, e: 20, q: 30 } };
/** 照常理打完，回傳座位 0、2 拿幾墩 */
function sim(H, T, tr, turn, left) { let n = 0, s = turn; T = [...T]; for (;;) { while (T.length < 4) { const c = pickQ(H, s, T, tr); H[s * 4 + suitOf(c)] &= ~(1 << rank(c)); T.push({ s, c }); s = (s + 1) & 3; } const w = winner(T, tr); if (!(w & 1)) n++; T = []; s = w; if (--left <= 0) return n; } }
const touch = (sorted, block) => sorted.map(c => { let l = c; while (rank(l) && (sorted.includes(l - 1) || !block(l - 1))) l--; while (!sorted.includes(l)) l++; return l; }); // 相連的牌效果一樣，用最小那張代表
/** 局面（只含這個人該知道的）：seat 出牌的位子、hands 看得到的手牌（看不到＝null）、cnt 每人剩幾張、voids[座位][花色]、min/max 每人點數範圍、len 長度、gone 已出的牌、past 每人已出的牌、by 莊家、need 莊家要幾墩、took 莊家方已拿幾墩 */
export function decide({ seat, hands, cnt, trick, trump, voids, min, max, len, gone, past, by, need, took = 0, level = 'normal', ms = 900 }) {
  const mine = follow(hands[seat], trick); if (mine.length < 2) return mine[0]; const O = LV[level] || LV.normal, dl = by == null ? -1 : by & 1, end = Date.now() + ms, seen = new Set([...gone, ...trick.map(t => t.c), ...hands.flatMap(h => h || [])]), rest = [], sorted = [...mine].sort((a, b) => a - b); for (let c = 0; c < 52; c++) if (!seen.has(c)) rest.push(c);
  const out = new Set([...rest, ...hands.flatMap((h, s) => (h && s !== seat ? h : [])), ...trick.map(t => t.c)]), C = [...new Set(touch(sorted, c => out.has(c)))]; if (C.length < 2) return dress(C[0]);
  const hid = [0, 1, 2, 3].filter(s => !hands[s]), left = hands[seat].length, ns = !(seat & 1), exact = left <= O.exact, goal = by == null ? 0 : need - took, tot = C.map(() => 0); let n = 0, miss = 0;
  const known = [0, 1, 2, 3].map(s => (past ? past[s] : [])), kp = known.map(hcp), kl = known.map(lens), used = [0, 1, 2, 3].map(s => (past ? 0 : (13 - cnt[s])));
  reseed(Math.random() * 4294967296 >>> 0 | 1); const run = (exact, N, stop) => { for (let k = 0; k < N && (Date.now() < stop || (!exact && n < 2)); k++) {
    let D = null, bad = 1e9; for (let q = 0; q < O.q && bad > 0; q++) { const X = deal(rest, hid, cnt, voids); if (!X) continue; let e = 0; hid.forEach((s, i) => { const p = hcp(X[i]) + kp[s], l = lens(X[i]), u0 = used[s]; if (p < min[s] - u0 * 0.9) e += min[s] - u0 * 0.9 - p; if (p > max[s]) e += p - max[s]; for (let u = 0; u < 4; u++) if (l[u] + kl[s][u] < len[s][u] - u0) e += 1.5 * (len[s][u] - u0 - l[u] - kl[s][u]); }); if (e < bad) { bad = e; D = X; } } if (!D) continue;
    const base = new Int32Array(16), row = []; [0, 1, 2, 3].forEach(s => (hands[s] || D[hid.indexOf(s)]).forEach(c => { base[s * 4 + suitOf(c)] |= 1 << rank(c); })); let guess = left >> 1; if (exact) begin(trump); // 同一副牌共用已算過的局面
    for (const c of C) {
      const h = base.slice(); h[seat * 4 + suitOf(c)] &= ~(1 << rank(c)); const T = [...trick, { s: seat, c }], nx = (seat + 1) & 3; let v = 0, m = 0; const add = t => { const d = dl ? left - t : t; v += ns ? t : left - t; if (dl >= 0) m += ((d >= goal) === (dl === (seat & 1)) ? 1 : 0); };
      if (exact) { guess = Date.now() > stop ? -1 : solve(h, T, nx, left, guess, 2e5); if (guess < 0) break; add(guess); row.push(v + 3 * m); } else { const W = T.length < 4 ? sims(h, T, nx, left, trump, 4) : null; if (W) W.forEach(add); else for (let r = 0; r < 4; r++) add(sim(h.slice(), T, trump, nx, left)); row.push((v + 3 * m) / 4); }
    } if (row.length < C.length) { if (++miss > 2 && miss > n) break; continue; } row.forEach((x, i) => { tot[i] += x; }); n++;
  } };
  if (exact) run(true, O.e, end); if (!n) run(false, Math.max(O.n, 40), Math.max(end, Date.now() + 150));
  // 差不多時照常理：回夥伴花色、不丟大牌、首攻照慣例
  const lead = !trick.length, first = lead && !gone.length, def = dl >= 0 && dl !== (seat & 1), pal = (seat + 2) & 3; const w = trick.length ? trick.reduce((a, b) => (beats(b.c, a.c, trump) ? b : a)) : null, H = hands[seat], easy = level === 'easy';
  const pd = by == null ? -1 : (by + 2) & 3, mate = def ? pal : hands[pal] ? pal : -1, team = u => H.concat(mate >= 0 && hands[mate] ? hands[mate] : []).filter(x => suitOf(x) === u), outT = trump < 4 ? rest.filter(x => suitOf(x) === trump).length : 0, opened = gone.length ? suitOf(gone[0]) : -1, palLed = def && gone.length && (((by + 1) & 3) === pal || len[pal][opened] >= 4), last = trick.length === 3, up = w && ((w.s - seat) & 1) === 0, best = w ? Math.min(...sorted.filter(c => beats(c, w.c, trump)).map(c => (suitOf(c) === trump && trump !== suitOf(trick[0].c) ? 100 : 0) + rank(c)), 999) : 0;
  const bonus = c => {
    const u = suitOf(c), r = rank(c), own = H.filter(x => suitOf(x) === u).map(rank), wins = w && beats(c, w.c, trump); let b = -r * 0.008; if (easy) return b;
    if (lead && def) { // 防守領牌
      if (palLed && u === opened) b += trump > 3 ? 0.9 : 0.5; else if (len[pal][u] >= 4) b += first ? 0.6 : 0.25; const seq = r >= 8 && (own.includes(r + 1) || own.includes(r - 1));
      if (!first && trump === 4 && u === opened && !palLed) b += 0.4;
      if (first) { if (seq) b += trump < 4 ? 0.5 : own.length > 3 ? 0.45 : 0.1; if (own.includes(12) && !(own.includes(11) && r > 10) && trump < 4 && u !== trump) b -= own.length > 1 && r < 12 ? 0.8 : 0.4; if (trump === 4) { b += own.length * 0.12; if (len[by][u] >= 4 || len[pd][u] >= 4) b -= 0.5; } else if (own.length === 1 && u !== trump) b += 0.25; if (r > 8 && r < 12 && !seq && own.length > 1) b -= 0.4; if (u === trump && own.length < 2) b -= 0.4; }
      else if (r > 8 && r < 12 && !seq && own.length > 1 && out.has(c + 1) && rest.includes(c + 1)) b -= 0.15;
    } else if (lead) { // 莊家領牌：短門先給夢家王吃，不然就清王；清完別再浪費
      if (trump < 4) { const o = hands[mate] || [], n = (h, z) => h.filter(x => suitOf(x) === z).length, tH = n(H, trump), tO = n(o, trump), few = Math.min(tH, tO), ruff = [0, 1, 2, 3].filter(z => { if (z === trump || !few) return false; const [d, l] = tH <= tO ? [n(H, z), n(o, z)] : [n(o, z), n(H, z)]; return d < 3 && l > d + 1; });
        if (u === trump) { if (!outT) b -= 0.6; else if (tH + tO > outT && (tH + tO > 6 || outT < 2)) b += outT < 2 && Math.max(tH, tO) > 1 ? 1 : ruff.length && outT > 2 ? 0 : 0.5; } else if (ruff.includes(u) && tH > tO && n(o, u) < 2 && outT > 2 && (n(o, u) === 0 || r > 10)) b += 0.45; }
      else { const n = team(u).length; if (n > 7 && n === Math.max(...[0, 1, 2, 3].map(z => team(z).length))) b += 0.25; const o = (hands[mate] || []).filter(x => suitOf(x) === u); if (r > 8 && own.length < o.length && o.some(x => rank(x) > 8)) b += 0.2; } // 短的那手先出大牌，免得卡住
    } else {
      if (last && wins && (u === trump && trump !== suitOf(trick[0].c) ? 100 : 0) + r > best) b -= 0.5 + r * 0.02; if (!wins && u === suitOf(trick[0].c)) b -= r * 0.05; if (up && wins) { const lone = !def && w.s === pal && hands[pal] && !hands[pal].some(x => suitOf(x) === u) && own.length > 4 && r > 9 && (own.includes(r - 1) || own.includes(r + 1)); b -= u === trump && u !== suitOf(trick[0].c) ? 0.45 : lone ? -0.4 : 0.12; } if (u !== suitOf(trick[0].c) && u !== trump) b -= r > 9 ? 0.25 : r * 0.01;
      if (wins && !up && u === suitOf(trick[0].c) && own.includes(12) && own.includes(11) && own.length < 6) b += 0.3;
      if (!def && wins && trick.length < 3 && r > 9 && mate >= 0 && hands[mate].length === H.length && [0, 1, 2, 3].some(z => z !== u && H.filter(x => suitOf(x) === z).length > 3)) { const top = Math.max(...team(u), ...rest.filter(x => suitOf(x) === u)); if (hands[mate].includes(top)) b -= 1.3; } // 另一手贏得了，就把這張留著當進手
      if (!def && !last && wins && r === 12 && trick.length === 2 && u === suitOf(trick[0].c)) { const all = team(u).map(rank), has = x => all.includes(x); if (!has(11) && has(10) && all.length < 11 && own.includes(10)) b -= 0.35; else if (!has(11) && !has(10) && own.includes(9) && own.includes(8)) b -= 0.35; } // 該飛牌就飛，別先出 A
      if (!def && !last && trick.length === 2 && own.includes(12) && own.includes(9) && own.includes(8) && !own.includes(11) && !own.includes(10) && r < 8) b -= 0.55;
      if (def && trump === 4 && wins && r === 12 && hands[pd] && pd !== seat && hands[pd].filter(x => suitOf(x) === u).length > 3 && gone.filter(x => suitOf(x) === u).length < 3 && !own.includes(11)) b -= 0.5; // 夢家長門要靠它：先忍一圈
      if (trick.length === 1 && u === suitOf(trick[0].c) && r < 8 && r > Math.min(...own)) b -= 0.3;
      if (!def && trump === 4 && wins && r === 12 && u === suitOf(trick[0].c) && (trick[0].s - seat) & 1) { const all = team(u).map(rank); const round = Math.floor(gone.filter(x => suitOf(x) === u).length / 3); if (!all.includes(11) && !(all.includes(10) && all.includes(9)) && round < 2 && rest.filter(x => suitOf(x) === u).length > 3) b -= 0.6; } // 只有一個 A 擋：先忍一兩圈
    }
    return b;
  };
  let b = 0, B = -1e9; C.forEach((c, i) => { const v = tot[i] / Math.max(1, n) + bonus(c) + (easy ? Math.random() * 0.8 : 0); if (v > B) { B = v; b = c; } }); decide.n = n; return dress(b);
  /** 相連的大牌該出哪一張：防守領牌出最大（AK 出 A），其他時候出最小；小牌首攻無王出第四張 */
  function dress(c) { if (trick.length || dl < 0 || dl === (seat & 1)) return c; let t = c; while (sorted.includes(t + 1) && suitOf(t + 1) === suitOf(c)) t++; if (t > c && rank(t) >= 8) return t; const o = hands[seat].filter(x => suitOf(x) === suitOf(c)).sort((x, y) => y - x); if (!gone.length && rank(c) < 8) { if (o.length > 3) return rank(o[3]) < 9 ? o[3] : c; if (o.length === 2 && rank(o[0]) < 9) return o[0]; } return c; }
}
function deal(rest, hid, cnt, voids) { const D = hid.map(() => []), need = hid.map(s => cnt[s]), R = [...rest]; for (let i = R.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [R[i], R[j]] = [R[j], R[i]]; } const ok = c => hid.map((s, i) => i).filter(i => !voids[hid[i]][suitOf(c)]); R.sort((a, b) => ok(a).length - ok(b).length); for (const c of R) { const O = ok(c).filter(i => D[i].length < need[i]); if (!O.length) return null; let t = O.reduce((a, i) => a + need[i] - D[i].length, 0) * Math.random(), p = O[0]; for (const i of O) { t -= need[i] - D[i].length; if (t <= 0) { p = i; break; } } D[p].push(c); } return D; }
