// 雙明手解牌：四家牌都知道時，雙方都打最好，南北（座位 0、2）還能拿幾墩。全部用位元運算，存過的局面不重算
const H = new Int32Array(16), AL = new Int32Array(4), BITS = 18, SZ = 1 << BITS, KEY = new Int32Array(SZ * 5), VAL = new Uint8Array(SZ), BEST = new Uint8Array(SZ);
let TR = 4, nodes = 0, stamp = 0, STOP = 1 / 0, CAP = 1 / 0, late = false; // late＝超過時間，這次的答案作廢
const hib = m => 31 - Math.clz32(m), pop = m => { m -= m >> 1 & 0x5555; m = (m & 0x3333) + (m >> 2 & 0x3333); m = m + (m >> 4) & 0x0f0f; return m + (m >> 8) & 31; };
/** 不用再試就知道拿得到的墩：領牌的人從手上直接兌現 */
function quick(s, left) {
  const p = s * 4, a = (s + 1 & 3) * 4, b = (s + 3 & 3) * 4, P = (s + 2 & 3) * 4; let q = 0; const ta = TR < 4 ? H[a + TR] : 0, tb = TR < 4 ? H[b + TR] : 0;
  for (let u = 0; u < 4; u++) { const m = H[p + u]; if (!m) continue; let rest = AL[u], n = 0; while (rest) { const t = hib(rest); if (!(m >> t & 1)) break; rest &= ~(1 << t); n++; } if (!n) continue; const la = pop(H[a + u]), lb = pop(H[b + u]);
    if (n >= la && n >= lb && n >= pop(H[P + u])) n = pop(m); if (u !== TR) { if (ta && la < n) n = la; if (tb && lb < n) n = lb; } q += n; }
  return q < left ? q : left;
}
function suitKey(u) { let k = 1; for (let m = AL[u]; m;) { const t = hib(m), b = 1 << t; m &= ~b; k = k << 2 | (H[u] & b ? 0 : H[4 + u] & b ? 1 : H[8 + u] & b ? 2 : 3); } return k; }
/** 輪到 s 領牌、還有 left 墩，南北能不能至少再拿 need 墩 */
function top(s, left, need) {
  if (need <= 0) return true; if (need > left || late) return false; if (!(++nodes & 2047) && (nodes > CAP || Date.now() > STOP)) { late = true; return false; }
  const q = quick(s, left); if (s & 1) { if (left - q < need) return false; } else if (q >= need) return true;
  if (TR < 4 && AL[TR]) { const t = 1 << hib(AL[TR]), ns = (H[TR] | H[8 + TR]) & t; if (ns ? need <= 1 : left - 1 < need) return !!ns; }
  if (left === 1) { let w = s, ws = -1, wr = -1; for (let i = 0; i < 4; i++) { const x = s + i & 3; for (let u = 0; u < 4; u++) if (H[x * 4 + u]) { const r = hib(H[x * 4 + u]); if (ws < 0 || (u === ws ? r > wr : u === TR)) { w = x; ws = u; wr = r; } } } return !(w & 1); }
  let ix = -1, k0, k1, k2, k3, k4, mv = 0; if (left > 1) { k0 = suitKey(0); k1 = suitKey(1); k2 = suitKey(2); k3 = suitKey(3); k4 = stamp << 2 | s; let h = Math.imul(k0, 0x9E3779B1) ^ Math.imul(k1, 0x85EBCA6B) ^ Math.imul(k2, 0xC2B2AE35) ^ Math.imul(k3, 0x27D4EB2F) ^ Math.imul(s + 1, 0x165667B1); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); ix = (h ^ h >>> 13) & SZ - 1; const o = ix * 5;
    if (KEY[o] === k0 && KEY[o + 1] === k1 && KEY[o + 2] === k2 && KEY[o + 3] === k3 && KEY[o + 4] === k4) { const v = VAL[ix], lo = v & 15, hi = v >> 4; if (lo >= need) return true; if (hi < need) return false; mv = BEST[ix]; } else { mv = 0; } }
  let bm = 0; const r = lead(s, left, need, mv, x => { bm = x; });
  if (late) return false; const o = ix * 5; if (KEY[o] === k0 && KEY[o + 1] === k1 && KEY[o + 2] === k2 && KEY[o + 3] === k3 && KEY[o + 4] === k4) { const v = VAL[ix]; let lo = v & 15, hi = v >> 4; if (r) { if (need > lo) lo = need; } else if (need - 1 < hi) hi = need - 1; VAL[ix] = hi << 4 | lo; } else { KEY[o] = k0; KEY[o + 1] = k1; KEY[o + 2] = k2; KEY[o + 3] = k3; KEY[o + 4] = k4; VAL[ix] = r ? left << 4 | need : need - 1 << 4; } if (bm) BEST[ix] = bm; return r;
}
const LM = [...Array(14)].map(() => new Int32Array(28)); // 領牌候選
function lead(s, left, need, mv, keep) {
  const o = s * 4, ns = !(s & 1), L = LM[left]; let n = 0;
  for (let u = 0; u < 4; u++) { const own = H[o + u]; if (!own) continue; const pm = H[(s + 2 & 3) * 4 + u], a = H[(s + 1 & 3) * 4 + u], b = H[(s + 3 & 3) * 4 + u], hi = hib(AL[u]); for (let m = own; m;) { const r = hib(m), bit = 1 << r; m &= ~bit; const ab = AL[u] >> r + 1; if (ab && own >> r + 1 & (ab & -ab)) continue; let v = 0; const c = u * 13 + r; if (c + 1 === mv) v = 99; else if (u === TR) v = r === hi ? 6 : pm >> hi & 1 ? 5 : 1; else { if (r === hi) v = 8; else if (pm >> hi & 1) v = own & bit && r === hib(own) ? 5 : 7; else if (TR < 4 && !pm && H[(s + 2 & 3) * 4 + TR]) v = 7; else v = 3 + pop(own | 0) * 0.2; if (TR < 4 && ((!a && H[(s + 1 & 3) * 4 + TR]) || (!b && H[(s + 3 & 3) * 4 + TR]))) v -= 4; if (r > 8 && r !== hi && !(pm >> hi & 1)) v -= 0.5; } L[n++] = (v * 10 + 50 | 0) << 6 | c; } }
  for (let i = 1; i < n; i++) { const x = L[i]; let j = i - 1; while (j >= 0 && L[j] < x) { L[j + 1] = L[j]; j--; } L[j + 1] = x; }
  for (let i = 0; i < n; i++) { const c = L[i] & 63, u = c / 13 | 0, r = c % 13; H[o + u] ^= 1 << r; const v = foll(s + 1 & 3, 1, u, s, u, r, left, need, c, 0, 0); H[o + u] ^= 1 << r; if (v === ns) { keep(c + 1); return v; } } return !ns;
}
function foll(s, k, u, w, wu, wr, left, need, c0, c1, c2) { // 第 k+1 個人跟牌
  const o = s * 4, ns = !(s & 1), f = H[o + u], mate = (w - s & 1) === 0;
  if (f) { // 跟同花色
    const own = f; let beat = wu === u ? f >> wr + 1 << wr + 1 : 0; const lows = f & ~beat;
    if (k === 3) { // 最後一家：最小的贏張，或丟最小的
      if (beat && (!mate || !lows)) { const r = hib(beat & -beat), x = end(s, u, r, s, u, r, left, need, c0, c1, c2); if (x === ns || !lows) return x; return end(s, u, hib(lows & -lows), w, wu, wr, left, need, c0, c1, c2); }
      const x = end(s, u, hib(lows & -lows), w, wu, wr, left, need, c0, c1, c2); if (x === ns || !beat) return x; const r = hib(beat & -beat); return end(s, u, r, s, u, r, left, need, c0, c1, c2); }
    const tryLow = !beat || mate || k === 1; if (tryLow && lows) { const r = hib(lows & -lows); const x = go(s, k, u, u, r, w, wu, wr, left, need, c0, c1, c2); if (x === ns) return x; }
    for (let m = beat; m;) { const bit = m & -m, r = hib(bit); m &= ~bit; const be = AL[u] & bit - 1, hb = be ? 1 << hib(be) : 0; if (hb && own & hb && hb & beat) continue; const x = go(s, k, u, u, r, s, u, r, left, need, c0, c1, c2); if (x === ns) return x; }
    if (!tryLow && lows) { const r = hib(lows & -lows); const x = go(s, k, u, u, r, w, wu, wr, left, need, c0, c1, c2); if (x === ns) return x; }
    if (lows & lows - 1) { let first = 1; for (let m = lows; m;) { const bit = m & -m, r = hib(bit); m &= ~bit; if (first) { first = 0; continue; } const be = AL[u] & bit - 1, hb = be ? 1 << hib(be) : 0; if (hb && own & hb && hb & lows) continue; const x = go(s, k, u, u, r, w, wu, wr, left, need, c0, c1, c2); if (x === ns) return x; } }
    return !ns;
  }
  const t = TR < 4 ? H[o + TR] : 0; let ov = t ? (wu === TR ? t >> wr + 1 << wr + 1 : t) : 0; const ruffFirst = ov && !mate;
  if (ruffFirst) { const r = hib(ov & -ov), x = go(s, k, u, TR, r, s, TR, r, left, need, c0, c1, c2); if (x === ns) return x; }
  for (let z = 0; z < 4; z++) { if (z === TR) continue; const m0 = H[o + z]; if (!m0) continue; const r = hib(m0 & -m0), x = go(s, k, u, z, r, w, wu, wr, left, need, c0, c1, c2); if (x === ns) return x; }
  for (let m = ov, i = 0; m; i++) { const bit = m & -m, r = hib(bit); m &= ~bit; if (!i && ruffFirst) continue; const be = AL[TR] & bit - 1, hb = be ? 1 << hib(be) : 0; if (hb && ov & hb) continue; const x = go(s, k, u, TR, r, s, TR, r, left, need, c0, c1, c2); if (x === ns) return x; }
  for (let z = 0; z < 4; z++) { const m0 = z === TR ? t & ~ov : H[o + z]; if (!m0) continue; for (let m = z === TR ? m0 : m0 & m0 - 1; m;) { const bit = m & -m, r = hib(bit); m &= ~bit; const be = AL[z] & bit - 1, hb = be ? 1 << hib(be) : 0; if (hb && m0 & hb) continue; const x = go(s, k, u, z, r, w, wu, wr, left, need, c0, c1, c2); if (x === ns) return x; } }
  return !ns;
}
function go(s, k, u, cu, r, w, wu, wr, left, need, c0, c1, c2) { if (k === 3) return end(s, cu, r, w, wu, wr, left, need, c0, c1, c2); const o = s * 4 + cu; H[o] ^= 1 << r; const c = cu * 13 + r, x = foll(s + 1 & 3, k + 1, u, w, wu, wr, left, need, c0, k === 1 ? c : c1, k === 2 ? c : c2); H[o] ^= 1 << r; return x; }
function end(s, cu, r, w, wu, wr, left, need, c0, c1, c2) { // 一墩結束
  const o = s * 4 + cu; H[o] ^= 1 << r; const a = AL[0], b = AL[1], c = AL[2], d = AL[3]; AL[cu] &= ~(1 << r); AL[c0 / 13 | 0] &= ~(1 << c0 % 13); if (c1 >= 0) AL[c1 / 13 | 0] &= ~(1 << c1 % 13); if (c2 >= 0) AL[c2 / 13 | 0] &= ~(1 << c2 % 13);
  const x = top(w, left - 1, need - (w & 1 ? 0 : 1)); AL[0] = a; AL[1] = b; AL[2] = c; AL[3] = d; H[o] ^= 1 << r; return x;
}
/** 換手牌但沿用已算過的局面（同王牌） */
export function place(h16) { H.set(h16); }
export function setup(h16, trump, stop = 1 / 0, most = 1 / 0) { STOP = stop; CAP = nodes + most; late = false; H.set(h16); TR = trump; stamp = stamp + 1 & 0xfffffff; }
/** 目前這墩已出 trick（[{s,c}]，已從手牌移除），輪到 s；南北從這墩起（含這墩）能不能拿 need 墩 */
export function atLeast(trick, s, left, need) {
  if (need <= 0) return true; if (need > left) return false; for (let u = 0; u < 4; u++) AL[u] = H[u] | H[4 + u] | H[8 + u] | H[12 + u]; if (!trick.length) return top(s, left, need); for (const t of trick) AL[t.c / 13 | 0] |= 1 << t.c % 13;
  let w = trick[0]; for (const t of trick) { const a = t.c / 13 | 0, b = w.c / 13 | 0; if (a === b ? t.c > w.c : a === TR) w = t; } const c = i => (trick[i] ? trick[i].c : -1);
  if (trick.length === 4) { trick.forEach(t => { AL[t.c / 13 | 0] &= ~(1 << t.c % 13); }); return top(w.s, left - 1, need - (w.s & 1 ? 0 : 1)); }
  return foll(s, trick.length, trick[0].c / 13 | 0, w.s, w.c / 13 | 0, w.c % 13, left, need, c(0), c(1), c(2));
}
/** 南北從這墩起拿幾墩；超過時間回 -1 */
export function tricks(trick, s, left, guess) { let lo = 0, hi = left, g = Math.max(1, Math.min(left, guess)); while (lo < hi) { const y = atLeast(trick, s, left, g); if (late) return -1; if (y) { lo = g; g = lo + 1; } else { hi = g - 1; g = hi; } } return lo; }
export const count = () => nodes;
