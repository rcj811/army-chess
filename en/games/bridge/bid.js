// 叫牌：先依制度表提一個「標準叫法」，後面幾輪則模擬夥伴可能的牌，估每個合理叫品值幾分，挑最好的。
// 三種難度的叫品意思完全相同；困難只是多模擬、也會重新檢查標準叫法
import { SUIT, N, lv, st, B, isB, suitOf, rank, hcp, lens, support, balanced, status, legal, declarer, game, read, gap, explain } from './read.js';
import { mask, cnt, pts, suitTricks, ntTricks } from './est.js';
import { score } from './score.js';
export { SUIT, N, lv, st, B, isB, suitOf, rank, hcp, lens, status, legal, declarer, read, explain, gap };
const rng = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // 同樣的牌永遠同樣的答案
const LF = [0]; for (let i = 1; i < 53; i++) LF[i] = LF[i - 1] + Math.log(i);
const lc = (n, k) => (k < 0 || k > n ? -1e9 : LF[n] - LF[k] - LF[n - k]);
/** 已知某花色至少 min 張（還剩 av 張可分、共 tot 張、這家還缺 room 張），照真實機率抽出有幾張 */
function draw(min, av, tot, room, rnd) { const W = [], hi = Math.min(av, room); if (hi <= min) return hi; let z = 0; for (let n = min; n <= hi; n++) { const w = Math.exp(lc(av, n) + lc(tot - av, room - n) - lc(tot, room)); W.push(w); z += w; } let r = rnd() * z; for (let i = 0; i < W.length; i++) { r -= W[i]; if (r <= 0) return min + i; } return min; }
/** 依叫牌推論，補出其他三家可能的牌。回傳 [{p:夥伴, a, b:對手（花色位元）, h:夥伴點數, L, ac}] */
function deals(hand, me, I, want, tries, rnd, big) {
  const inH = new Set(hand), rest = []; for (let c = 0; c < 52; c++) if (!inH.has(c)) rest.push(c); const who = [(me + 2) % 4, (me + 1) % 4, (me + 3) % 4], R = [], C = who.map(s => I[s].cons.filter(m => !m.no || m.ac || m.l.length || m.mx)), need = who.map(s => I[s].len);
  for (let k = 0; k < want; k++) { let bestE = 1e9, best = null; for (let q = 0; q < tries && bestE > 0; q++) {
    const D = rest.slice(), S = [[], [], []], shut = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; for (let i = 38; i > 0; i--) { const j = rnd() * (i + 1) | 0, t = D[i]; D[i] = D[j]; D[j] = t; }
    for (let w = 0; w < 3; w++) for (let u = 0; u < 4; u++) if (need[w][u]) { let av = 0; for (const c of D) if ((c / 13 | 0) === u) av++; let n = draw(need[w][u], av, D.length, 13 - S[w].length, rnd); shut[w][u] = 1; for (let i = D.length - 1; n > 0 && i >= 0; i--) if ((D[i] / 13 | 0) === u) { S[w].push(D[i]); D[i] = D[D.length - 1]; D.pop(); n--; } }
    for (let w = 0; w < 3; w++) { for (let i = D.length - 1; i >= 0 && S[w].length < 13; i--) if (!shut[w][D[i] / 13 | 0]) { S[w].push(D[i]); D[i] = D[D.length - 1]; D.pop(); if (i > D.length) i = D.length; } while (S[w].length < 13) S[w].push(D.pop()); } let e = 0; const X = S.map(h => { const m = mask(h), L = m.map(cnt); return { m, L, h: m.reduce((a, x) => a + pts(x), 0), ac: m.reduce((a, x) => a + (x >> 12 & 1), 0) }; });
    for (let w = 0; w < 3 && e < bestE; w++) for (const m of C[w]) e += gap(m, X[w].h, X[w].L, X[w].ac) * (w ? 0.6 : 1.5); if (big) e += 0.4 * Math.max(0, 22 - X[1].h - X[2].h); if (e < bestE) { bestE = e; best = X; } }
    R.push({ p: best[0], a: best[1], b: best[2] }); }
  return R;
}
export const TUNE = { s: 0.9, q: 0.3, n: 0, m: 0.3, o: 0.8, x: 600, t: 110, f: 120, g: 60, z: 90, y: 5.1 }; // 挑「估起來最好」的合約時，估計值會偏樂觀，先扣回來（用 800 副實測校正）
const SPR = [[-2, 0.06], [-1, 0.24], [0, 0.4], [1, 0.24], [2, 0.06]];
/** 估拿 t 墩時，這個合約平均得幾分（莊家方） */
function worth(l, s, dbl, vul, t, aces, danger) { let v = 0; for (const [d, w] of SPR) { const x = t + d * (s === N ? 1.1 : 0.95); let k = Math.max(0, Math.min(13, Math.floor(x + 0.5))); if (aces < 4) k = Math.min(k, aces < 3 ? 11 : 12); const down = l + 6 - k, db = dbl === 1 && danger && (danger === 1 ? down > 0 : down > 1) ? danger : 0; v += w * ((1 - db) * score({ lv: l, st: s, dbl, vul }, k) + (db ? db * score({ lv: l, st: s, dbl: 2, vul }, k) : 0)); } return v; }
const stopIn = (hand, u) => { const r = hand.filter(c => suitOf(c) === u).map(rank); return r.includes(12) || (r.includes(11) && r.length > 1) || (r.includes(10) && r.length > 2) || (r.includes(9) && r.length > 3); };

const big5 = L => (L[3] > 4 && L[3] >= L[2] ? 3 : L[2] > 4 ? 2 : null);
/** 標準叫法（前兩輪）。回傳叫品，或 null＝沒有現成答案 */
function book(hand, A, dealer, S, R) {
  const me = S.turn, { I, open, ob } = R, P = I[(me + 2) % 4], my = I[me], h = hcp(hand), L = lens(hand), ok = b => legal(A, dealer, b), can = (...c) => c.find(b => b != null && ok(b)) ?? null, bal = balanced(L), long = Math.max(...L), pl = P.last, pLast = P.bids.at(-1), rhoPass = A.at(-1) === 'P', oppB = S.hi != null && !!((S.by - me) & 1);
  const pt = h + L.reduce((a, x) => a + Math.max(0, x - 4), 0), up = u => { for (let l = 1; l < 8; l++) if (S.hi == null || B(l, u) > S.hi) return l; return 9; }, bestOf = f => [3, 2, 1, 0].filter(f).sort((a, b) => L[b] - L[a])[0], top = u => hand.filter(c => suitOf(c) === u).reduce((a, c) => a + Math.max(0, rank(c) - 8), 0), stop = u => stopIn(hand, u);
  const oppS = [0, 1, 2, 3].filter(u => [1, 3].some(d => I[(me + d) % 4].bids.some(b => st(b) === u))), nt = oppS.every(stop), passOut = A.length > 1 && rhoPass && A.at(-2) === 'P';
  if (open < 0) { // 開叫
    if (h >= 22) return B(2, 0); if (bal && h >= 20) return B(2, N); if (bal && h >= 15 && h <= 17) return B(1, N);
    if (h >= 12 || (pt >= 13 && h >= 11)) { if (L[3] >= 5 && L[3] >= L[2]) return L[1] > L[3] ? B(1, 1) : L[0] > L[3] ? B(1, 0) : B(1, 3); if (L[2] >= 5) return L[1] > L[2] ? B(1, 1) : L[0] > L[2] ? B(1, 0) : B(1, 2); if (L[3] >= 5) return B(1, 3); return B(1, L[1] > L[0] || (L[1] === L[0] && L[1] > 3) ? 1 : 0); }
    const u = bestOf(x => L[x] >= 6); if (u != null && h >= 5 && h <= 10 && top(u) >= 3) { if (L[u] >= 8 && u > 1) return B(4, u); if (L[u] >= 7) return B(3, u); if (u) return B(2, u); } return 'P';
  }
  const mate = open === (me + 2) % 4, first = !my.bids.length && !my.x;
  if (first && !mate && !P.bids.length && !P.x) { // 敵方開叫，我先表態
    if (!oppB) return null; const os = st(S.hi), hl = lv(S.hi), sh = passOut ? 3 : 0; if (os < N && bal && hl === 1 && stop(os) && (passOut ? h >= 11 && h <= 14 : h >= 15 && h <= 18) && !(passOut && (L[3] > 4 || L[2] > 4))) return B(1, N); if (os < N && hl === 2 && bal && stop(os) && h >= 16 && h <= 19) return can(B(2, N));
    const u = bestOf(x => L[x] >= 5 && !oppS.includes(x)), shape = os < N && L[os] <= 2 && [0, 1, 2, 3].every(x => x === os || L[x] >= 3), m4 = [2, 3].every(x => x === os || L[x] >= (os > 1 ? 4 : 3)); if (os < N && hl < 4 && shape && h >= (passOut ? 9 : hl > 2 ? 14 : 12) && !(u > 1 && L[u] >= 5 && h < 17) && (m4 || h >= 15)) return can('X');
    if (os === N && hl === 1 && h >= 16) return can('X'); if (os < N && hl < 3 && h >= 18) return can('X'); if (os < N && hl === 1 && h >= 15 && L[os] === 3 && Math.min(...L) > 2 && !stop(os)) return can('X'); if (u != null) { const l = up(u); if (l === 1 && h >= 8 && h < 18 && (top(u) >= 2 || h > 10 || L[u] > 5)) return B(1, u); if (l === 2 && h >= 11 - (passOut ? 1 : 0) && (L[u] > 5 || (top(u) >= 4 && h > 11 - (passOut ? 1 : 0)) || h > 13)) return B(2, u); if (l === 3 && h >= 13 && L[u] > 5) return B(3, u); if (L[u] > 5 && h >= 5 && h < 11 && top(u) >= 4 && hl === 1 && os !== N && l + 1 < 4 && !passOut) return can(B(l + 1, u)); } void sh; return 'P';
  }
  if (!my.bids.length && P.x && pl && pl.to) { // 夥伴賭倍要我叫
    const os = st(S.hi); if (!rhoPass && h < 6) return 'P'; if (os < N && rhoPass && L[os] >= 5 && top(os) >= 5) return 'P'; if (!rhoPass && A.at(-1) !== 'XX' && h < 8 && long < 5) return 'P'; const c = [3, 2, 1, 0].filter(x => !oppS.includes(x)).sort((a, b) => L[b] + (b > 1 ? 0.6 : 0) - L[a] - (a > 1 ? 0.6 : 0)), u = c[0], l = up(u), sp = support(h, L, u);
    if (os < N && stop(os) && L[u] < 5 && !(u > 1 && L[u] > 3)) { if (h >= 13) return can(B(3, N)); if (h >= 11) return can(B(2, N)); if (h >= 7 && h <= 10 && up(N) === 1) return B(1, N); } if (h >= 12 || (sp >= 13 && L[u] > 4)) return u > 1 ? can(B(4, u)) : nt ? can(B(3, N)) : can(B(5, u)); if (h >= 9 && L[u] > 3) return l < 4 ? can(B(l + 1, u)) : can(B(l, u)); return l < 5 ? can(B(l, u)) : null;
  }
  if (first && mate) { // 回答夥伴的開叫
    const o = st(ob), l = lv(ob), big = bestOf(x => x > 1 && L[x] >= 5), clear = S.hi === ob; if (ob === B(2, 0)) { if (!clear) return null; if (h < 8) return B(2, 1); const u = bestOf(x => L[x] >= 5); return u != null ? can(B(u < 2 ? 3 : 2, u)) : bal ? B(2, N) : B(2, 1); }
    if (o === N && l === 1) { if (!clear) { if (big != null && L[big] > 5 && h >= 8) return can(B(4, big)); if (big != null && h >= 9) return can(B(3, big)); if (h >= 10 && nt) return can(B(3, N)); const u = bestOf(x => L[x] >= 5 && !oppS.includes(x)); return u != null && up(u) === 2 && h >= 5 ? B(2, u) : null; }
      if (h >= 21) return B(7, N); if (h >= 18 && bal) return B(6, N); if (big != null && L[big] > 5 && h >= 8 && h < 14) return B(4, big); if (big != null && h >= 10) return B(3, big); if (h >= 8 && (L[2] === 4 || L[3] === 4) && !(h > 15 && bal)) return B(2, 0); if ((L[0] > 5 || L[1] > 5) && Math.min(...L) < 2 && h >= 12) return B(3, L[1] > L[0] ? 1 : 0); if (h >= 16 && bal) return h > 17 ? B(6, N) : B(4, N); if (h >= 18) return B(6, N); if (h >= 10 || (h === 9 && long > 5)) return B(3, N); if (h >= 8) return big != null ? (h === 9 ? B(3, N) : B(2, N)) : B(2, N); const u = big ?? (L[1] > 4 ? 1 : null); return u != null ? B(2, u) : 'P'; }
    if (o === N && l === 2) { if (!clear) return null; if (big != null && L[big] > 5 && h >= 3 && h < 12) return can(B(4, big)); if (big != null && h >= 4) return can(B(3, big)); if (h >= 13 || (h === 12 && bal)) return can(B(h > 16 ? 7 : 6, N)); if (h >= 11) return can(B(4, N)); return h >= 4 ? can(B(3, N)) : 'P'; }
    if (l > 1) { const sp = support(h, L, o); if (o > 1 && L[o] >= 2 && sp >= (l > 2 ? 13 : 15)) return can(B(4, o)); if (h >= 16 && nt && l < 4) return can(B(3, N)); if (L[o] >= 3 && l === 2 && !(h > 11 && h < 15)) return can(B(3, o)); if (L[o] >= 4 && l < 4 && o > 1) return can(B(4, o)); return l < 4 ? 'P' : null; }
    const sp = support(h, L, o), sup = L[o] >= (o > 1 ? 3 : 4); if (o > 1 && sup) { if (sp >= 13 && h < 15) return can(B(4, o)); if (sp >= 10 && sp < 13) return can(B(3, o)); if (sp >= 6 && sp < 10) return can(B(2, o)); }
    if (h < 6 && !(h === 5 && long > 5)) return clear ? 'P' : null; const one = [2, 3].filter(x => L[x] >= 4 && x !== o && up(x) === 1 && !oppS.includes(x)); if (one.length) return B(1, one.length > 1 ? (L[3] > 4 && L[3] >= L[2] ? 3 : 2) : one[0]); if (o === 0 && L[1] >= 4 && up(1) === 1 && !(L[0] > 4)) return B(1, 1);
    if (h >= 10 && !my.passed || h >= 10 && long > 4) { const u = [3, 2, 1, 0].filter(x => x !== o && !oppS.includes(x) && L[x] >= (x === 2 || my.passed ? 5 : 4) && up(x) === 2).sort((a, b) => L[b] - L[a] || a - b)[0]; if (u != null && (h >= 11 || L[u] > 4) && !(bal && h > 10 && h < 16 && nt && L[u] < 5)) return B(2, u); }
    if (sup) { if (nt && bal && h >= 13 && h <= 16) return can(B(3, N)); if (nt && bal && h > 10 && h < 13) return can(B(2, N)); if (o < 2 && L[o] > 4 - o + (o ? 1 : 0)) { if (h >= 10 && h < 13) return can(B(3, o)); if (h >= 6 && h < 10) return can(B(2, o)); } } if (nt && h >= 13 && h <= 16) return can(B(3, N)); if (nt && h >= 11 && h < 13) return can(B(2, N)); if (h <= 10 && (!oppB || (nt && h > 7))) return up(N) === 1 ? B(1, N) : null; if (h >= 11 && !my.passed) { const u = bestOf(x => x !== o && !oppS.includes(x) && L[x] >= 5); if (u != null && up(u) < 4) return B(up(u), u); const q = [0, 1, 3].filter(x => x !== o && !oppS.includes(x) && L[x] > 3 && up(x) === 2)[0]; if (q != null) return B(2, q); } return null;
  }
  if (open === me && my.bids.length === 1 && (lv(ob) === 2 && ob !== B(2, 0) && st(ob) < N || (lv(ob) > 2 && st(ob) < N)) && !(pl && pl.f && rhoPass)) return 'P'; // 弱牌開叫後不再自己加叫
  if (open === me && ob === B(2, 0) && my.bids.length === 1 && P.bids.length && !oppB) { if (bal) return h > 24 ? can(B(3, N)) : can(B(2, N)); const u = bestOf(() => true); return can(B(up(u), u)); }
  if (first && !mate && P.bids.length && !P.x && !my.bids.length && open !== me) { // 夥伴蓋叫後
    const o = st(pLast); if (o === N) { if (lv(pLast) !== 1) return null; if (big5(L) != null && h >= 10) return can(L[big5(L)] > 5 ? B(4, big5(L)) : B(3, big5(L))); if (h >= 10) return can(B(3, N)); if (h >= 8) return can(B(2, N)); const u = bestOf(x => L[x] >= 5 && !oppS.includes(x)); return u != null && up(u) === 2 ? B(2, u) : null; }
    const sp = support(h, L, o), l = up(o); if (L[o] >= 3) { if (sp >= 14 && o > 1) return can(B(4, o)); if (sp >= 10 && sp < 14) return l < 3 ? can(B(l + 1, o)) : can(B(l, o)); if (sp >= 6) return l < 4 ? can(B(l, o)) : null; }
    const u = bestOf(x => x !== o && L[x] >= 5 && !oppS.includes(x)); if (u != null && h >= 9 && up(u) < 3) return B(up(u), u); if (u != null && h >= 11 && up(u) === 3) return B(3, u); if (oppS.length && nt && L[o] < 3) { if (h >= 15) return can(B(3, N)); if (h >= 12) return can(B(2, N)); if (h >= 9 && h < 12 && up(N) === 1 && rhoPass) return B(1, N); } return null;
  }
  if (my.stay && my.bids.length === 1 && !oppB && S.hi != null) { const u = st(S.hi); if (u > 1 && L[u] > 3) { const sp = support(h, L, u); return h < 15 ? can(sp > 9 ? B(4, u) : B(3, u)) : null; } if (h < 10) return can(B(2, N)); if (h < 16) return can(B(3, N)); return h < 18 && bal ? can(B(4, N)) : h >= 18 && bal ? can(B(6, N)) : null; }
  if (open !== me && my.bids.length === 1 && P.bids.length === 1 && !oppB && pl.inv != null && st(my.bids[0]) > 1 && st(my.bids[0]) < N && pLast === B(3, st(my.bids[0]))) { const o = st(my.bids[0]), q = support(h, L, o); return q >= 14 ? can(B(4, o)) : q < 13 ? 'P' : null; } // 夥伴邀請我的高花
  if (open === me && my.bids.length === 1 && st(ob) === N && lv(ob) < 3 && P.bids.length === 1 && !oppB && lv(pLast) === 3 && st(pLast) > 1 && st(pLast) < N && !P.stay) return L[st(pLast)] > 2 ? can(B(4, st(pLast))) : can(B(3, N));
  if (my.stay === false && P.stay && !oppB && P.bids.length === 2 && lv(pLast) === 3 && st(pLast) > 1 && pl.inv) return h > 15 ? can(B(4, st(pLast))) : 'P';
  if (open === me && my.bids.length === 1 && lv(ob) === 1 && st(ob) < N && P.bids.length === 1 && !oppB) { // 開叫人第二叫
    const o = st(ob), pu = st(pLast), l = lv(pLast); if (pu === o && l === 3 && o > 1) { const q = support(h, L, o); if (q >= 14 && q < 20) return can(B(4, o)); if (q < 14) return 'P'; return null; }
    if (pu === N && l === 1 && rhoPass) { if (bal) return h > 18 ? can(B(3, N)) : h > 17 ? can(B(2, N)) : 'P'; if (L[o] >= 6) return h >= 19 ? can(o > 1 ? B(4, o) : B(3, N)) : h >= 16 ? can(B(3, o)) : can(B(2, o)); const n = [3, 2, 1, 0].filter(x => x !== o && L[x] >= 4 && (x < o || h >= 17)).sort((a, b) => L[b] - L[a])[0]; if (n != null && Math.min(...L) < 2) return h >= 19 && n < o ? can(B(3, n)) : can(B(2, n)); return h > 17 ? can(B(2, N)) : null; }
    if (pu !== o && pu < N) {
      if (P.passed && pl.max < 13 && l === 1 && L[pu] === 3 && h < 14 && L[o] < 6) return 'P';
      if (L[pu] >= 4 || (l === 2 && L[pu] >= 3 && pu > 1)) { const q = support(h, L, pu); return pl.so ? null : q >= 19 || (l === 2 && q >= 14) ? can(B(pu > 1 ? 4 : 5, pu)) : q >= 16 ? can(B(up(pu) + 1, pu), B(up(pu), pu)) : can(B(up(pu), pu)); }
      const n = [3, 2, 1, 0].filter(x => x !== o && x !== pu && !oppS.includes(x) && L[x] >= 4 && (up(x) === 1 || (up(x) === 2 && (x < o || h >= 17)) || (up(x) === 3 && h >= 16))).sort((a, b) => L[b] - L[a])[0]; if (L[o] >= 6) return h >= 19 ? can(o > 1 ? B(4, o) : nt ? B(3, N) : B(5, o)) : h >= 16 ? can(B(up(o) + 1, o)) : can(B(up(o), o)); if (n != null && up(n) === 1) return B(1, n);
      if (bal && nt) return h >= 18 ? can(l === 1 ? B(2, N) : B(3, N)) : l === 1 ? can(B(1, N), B(2, o)) : can(B(2, N)); if (n != null) return h >= 19 ? can(B(up(n) + 1, n)) : B(up(n), n); if (L[o] >= 5) return can(B(up(o), o)); return null;
    }
  }
  return null;
}
/** 標準叫法以外：每個叫品值幾分 */
export function weigh(hand, A, dealer, S, R, vul, K, tries, hint) {
  const me = S.turn, { I, M, ag, open, ob, gf } = R, P = I[(me + 2) % 4], my = I[me], h = hcp(hand), L = lens(hand), a = hand.filter(c => rank(c) === 12).length, H = mask(hand), V = [vul[me & 1], vul[1 - (me & 1)]], pl = P.last, rhoPass = A.at(-1) === 'P', ours = S.hi != null && !((S.by - me) & 1), theirs = S.hi != null && !ours, comp = [1, 3].some(d => I[(me + d) % 4].bids.length || I[(me + d) % 4].x);
  let q = 7; for (const x of hand) q = Math.imul(q ^ x, 16777619); for (const x of A) q = Math.imul(q ^ (isB(x) ? x + 1 : 99), 16777619); const D = deals(hand, me, I, K, tries, rng(q), theirs && game(S.hi) && lv(S.hi) < 6 && !ours && !my.bids.length && !P.bids.length), T = D.map(d => [0, 1, 2, 3].map(u => suitTricks(H, d.p.m, u) - (comp ? TUNE.s : TUNE.q)).concat(ntTricks(H, d.p.m) + (comp ? TUNE.n : TUNE.m))), ac = D.map(d => a + d.p.ac), avg = f => D.reduce((x, d, i) => x + f(d, i), 0) / D.length;
  const risk = A.some((x, k) => x === 'X' && ((dealer + k - me) & 1) && M[k].pen) ? 1 : comp ? 0.5 : 0.25; const at = (l, s, i, dbl = 1) => worth(l, s, dbl, V[0], T[i][s], ac[i], risk), mustF = pl && pl.f && rhoPass && (P.bids.length || P.x), end = P.cons.at(-1) && P.cons.at(-1).stop, val = new Map(), opps = [1, 3].map(d => I[(me + d) % 4]), mid = (P.min + Math.min(P.max, P.min + 8)) / 2;
  const oppAt = (l, s, dbl) => avg(d => worth(l, s, dbl, V[1], s === N ? ntTricks(d.a.m, d.b.m) + TUNE.n : suitTricks(d.a.m, d.b.m, s) + TUNE.o, 4, 0));
  if (end && rhoPass) return 'P'; const passV = S.hi == null ? 0 : ours ? avg((d, i) => at(lv(S.hi), st(S.hi), i, S.dbl)) : -oppAt(lv(S.hi), st(S.hi), S.dbl);
  if (!mustF || pl.to) val.set('P', passV + (ours && pl && pl.so ? 40 : 0) - (pl && pl.to && rhoPass ? (L[st(S.hi)] > 4 ? 0 : 400) : 0));
  if (theirs && S.dbl === 1 && legal(A, dealer, 'X')) { const m = read([...A, 'X'], dealer).M.at(-1); if (m.pen) { const v = -oppAt(lv(S.hi), st(S.hi), 2); if (v > 60 && v > passV + 60) val.set('X', v - TUNE.x); } else if (gap(m, h, L, a) === 0) val.set('X', avg((d, i) => { let b = -1e9; for (let u = 0; u < 4; u++) if (u !== st(S.hi)) { const l = B(lv(S.hi), u) > S.hi ? lv(S.hi) : lv(S.hi) + 1; b = Math.max(b, at(l, u, i)); } return b; }) - TUNE.t); }
  const done = ours && game(S.hi) && pl && pl.so && !mustF, lo = S.hi == null ? 0 : S.hi + 1; for (let b = lo; b < 35; b++) {
    const l = lv(b), s = st(b); if (done && l < 6 && b !== B(4, N)) continue; if (l > 5 && !(l === 6 || l === 7)) continue; if (S.hi != null && l > lv(S.hi) + 2 && !game(b)) continue; const m = read([...A, b], dealer).M.at(-1); if (gap(m, h, L, a) > 0) continue; if (m.stay || m.to) continue; if (m.t && /^Bidding their suit/.test(m.t)) continue;
    if (s === N && !m.bw && !m.qt && opps.some(o => o.bids.some(x => st(x) < N && !stopIn(hand, st(x)) && !P.nt))) continue; if (theirs && l > 3 && s < N && L[s] + P.len[s] < 9 && support(h, L, s) < 10) continue; if (s < N && L[s] + P.len[s] < 7 && L[s] < 6 && !m.f) continue; let v;
    if (m.bw) { const u = ag[me & 1]; if (u === 0 || (u === 1 && a < 2) || L.some(x => !x) || [0, 1, 2, 3].some(x => x !== u && L[x] > 1 && !(H[x] >> 11 & 3) && P.len[x] < 4) || h + 0 < 14) continue; v = avg((d, i) => (ac[i] > 2 ? Math.max(at(6, u, i), at(5, u, i) * 0.8) : at(5, u, i))) - 10; if (avg((d, i) => T[i][u]) < 11) continue; }
    else if (m.qt) { v = avg((d, i) => (d.p.h >= mid ? at(6, N, i) : at(4, N, i))) - 10; }
    else if (m.inv != null) { const g = m.inv, gl = lv(g), gs = st(g); v = avg((d, i) => (d.p.h >= mid ? Math.max(at(gl, gs, i), gs < 2 || (gs === N && l > 2) ? -1e9 : -1e9) : at(l, s, i))) - 8; }
    else if (m.f && !game(b)) { if (my.bids.length > 3) continue; const G = [B(3, N), B(4, 2), B(4, 3), B(5, 0), B(5, 1)].filter(x => x > b); v = avg((d, i) => Math.max(at(l, s, i), ...G.map(x => at(lv(x), st(x), i) - 60))) - 45; }
    else if (!m.so && !m.no && m.max > 20 && !game(b)) { const G = [B(3, N), B(4, 2), B(4, 3)].filter(x => x > b); v = avg((d, i) => 0.5 * at(l, s, i) + 0.5 * Math.max(at(l, s, i), ...G.map(x => at(lv(x), st(x), i) - 60))) - 10; }
    else v = avg((d, i) => at(l, s, i)) + (s === N && !m.so ? -5 : 0); if (comp && !mustF && my.bids.length && h <= my.min + 1) v -= 60; if (l > 5) { if (avg((d, i) => T[i][s]) < l + TUNE.y) continue; v -= 30 - TUNE.z; } if (S.hi != null && game(S.hi) && ours && !mustF) v -= l > 5 ? 20 : 60; if (comp && l > 4 && l < 6) v -= TUNE.f; if (comp && game(b)) v -= TUNE.g; val.set(b, v);
  }
  if (gf[me & 1] || (open === ((me + 2) & 3) && ob === B(2, 0))) if (S.hi != null && !game(S.hi) && !theirs && pl && !pl.so && (gf[me & 1] || h >= 3)) val.delete('P');
  if (hint != null && val.has(hint)) val.set(hint, val.get(hint) + (hint === 'P' ? 25 : 45)); let best = null, bv = -1e9; for (const [b, v] of val) if (v > bv) { bv = v; best = b; } if (isB(best) && lv(best) === 6 && st(best) === ag[me & 1] && val.has(B(4, N)) && M.length && !M.some(m => m.bw)) best = B(4, N); weigh.val = val; // 要叫滿貫前先問 A
  weigh.info = { best, T: isB(best) ? avg((d, i) => T[i][st(best)]) : null, P: avg(d => d.p.h), O: avg(d => d.a.h) }; return best;
}
export function choose(hand, A, dealer, { level = 'normal', vul = [false, false] } = {}) {
  const S = status(A, dealer), me = S.turn, R = read(A, dealer), { I } = R, P = I[(me + 2) % 4], my = I[me], pl = P.last, h = hcp(hand), L = lens(hand), a = hand.filter(c => rank(c) === 12).length, rhoPass = A.at(-1) === 'P', fits = b => b === 'P' || gap(read([...A, b], dealer).M.at(-1), h, L, a) <= (b === 'X' ? 0 : 0);
  if (S.end) return 'P'; if (pl && pl.bw && rhoPass) return B(5, [0, 1, 2, 3, 0][a]); if (pl && pl.stay && rhoPass) return L[2] > 3 ? B(2, 2) : L[3] > 3 ? B(2, 3) : B(2, 1);
  if (pl && pl.pen && rhoPass && S.dbl === 2) return 'P'; // 夥伴要罰對方：別逃
  if (pl && pl.qt && rhoPass && my.bids.length === 1 && lv(my.bids[0]) < 3) return h >= (lv(my.bids[0]) > 1 ? 21 : 17) || (lv(my.bids[0]) < 2 && h === 16 && Math.max(...L) > 4) ? B(6, N) : 'P';
  if (my.nt && P.stay && rhoPass && P.bids.at(-1) === B(3, N) && my.bids.at(-1) === B(2, 2) && L[3] > 3) return B(4, 3); if (pl && pl.to && rhoPass && !my.bids.length && lv(S.hi) < 4 && L[st(S.hi)] > 4 && hand.filter(c => suitOf(c) === st(S.hi)).reduce((q, c) => q + Math.max(0, rank(c) - 8), 0) > 4) return 'P'; // 對方花色又長又強：放著罰
  if (pl && pl.so && P.bids.length === 1 && lv(P.bids[0]) === 2 && my.nt && rhoPass && my.bids.length === 1) return 'P'; // 1NT–2♥：夥伴要停在這裡
  const hard = level === 'hard', b = book(hand, A, dealer, S, R), good = b != null && legal(A, dealer, b) && fits(b), K = hard ? 240 : 36, tr = hard ? 24 : 14, quiet = R.open < 0;
  if (good && (quiet || b !== 'P' || (my.bids.length === 1 && R.open === me && lv(R.ob) > 1))) return b; const w = weigh(hand, A, dealer, S, R, vul, K, tr, good ? b : null);
  if (w != null && legal(A, dealer, w)) return w; if (good) return b; // 夥伴要我一定要回答，但沒有完全合適的：找意思最接近的
  const must = pl && pl.f && rhoPass; if (!must) return 'P'; let x = 'P', e = 1e9; for (let c = S.hi == null ? 0 : S.hi + 1; c < 20; c++) { const q = gap(read([...A, c], dealer).M.at(-1), h, L, a) + (c - (S.hi ?? 0)) * 0.15 + (st(c) === N && ![0, 1, 2, 3].every(u => ![1, 3].some(d => I[(me + d) % 4].bids.some(z => st(z) === u)) || stopIn(hand, u)) ? 2 : 0); if (q < e) { e = q; x = c; } } return x;
}
