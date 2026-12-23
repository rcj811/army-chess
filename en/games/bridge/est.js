// 兩手牌合起來，用某花色當王牌（或無王）大約拿幾墩。係數由 3,584 副「四家牌全攤開的正解」迴歸算出，誤差約 1 墩
// 手牌格式：每門花色一個 13 位元的數字
const cnt = m => { m -= m >> 1 & 0x5555; m = (m & 0x3333) + (m >> 2 & 0x3333); m = m + (m >> 4) & 0x0f0f; return m + (m >> 8) & 31; }, pts = m => (m >> 12 & 1) * 4 + (m >> 11 & 1) * 3 + (m >> 10 & 1) * 2 + (m >> 9 & 1);
export { cnt, pts };
export const mask = h => { const m = [0, 0, 0, 0]; for (const c of h) m[c / 13 | 0] |= 1 << c % 13; return m; };
const W = [-9.228, 0.96, -0.577, -0.291, 1.634, 1.042, 0.535, 0.249, 0.243, 0.388, 0.408, 0.309, 0.262, 0.334, 0.263, 0.062, 1.063, 0.495, -0.09, -0.098, 0.322, 0.317], Z = [-2.619, 1.997, 1.267, 0.772, 0.4, 0.148, 0.005, 0.011, -0.158, -0.185, -0.205, -0.016, 0.034];
export function suitTricks(a, b, t) {
  const la = cnt(a[t]), lb = cnt(b[t]), L = la + lb, tr = a[t] | b[t], hi = la >= lb ? a : b, lo = la >= lb ? b : a, lt = Math.min(la, lb); let r = W[0] + W[1] * L + W[2] * Math.max(0, L - 8) + W[3] * Math.max(0, L - 9);
  for (let u = 0; u < 4; u++) { const m = a[u] | b[u]; r += W[4] * (m >> 12 & 1) + W[5] * (m >> 11 & 1) + W[6] * (m >> 10 & 1) + W[7] * (m >> 9 & 1); }
  r += W[8] * (tr >> 12 & 1) + W[9] * (tr >> 11 & 1) + W[10] * (tr >> 10 & 1) + W[11] * (tr >> 9 & 1) + W[12] * (tr >> 8 & 1);
  for (let u = 0; u < 4; u++) { if (u === t) continue; const x = cnt(lo[u]), y = cnt(hi[u]); if (lt > 1 && y > x) { const k = Math.min(lt, y - x); if (!x) r += W[13] * Math.min(k, 3); else if (x === 1) r += W[14] * Math.min(k, 2); else if (x === 2) r += W[15]; } if (!y) r += W[16]; if (y === 1) r += W[17]; const waste = m => pts(m) - 4 * (m >> 12 & 1); if (x < 2) r += W[18] * waste(hi[u]); if (y < 2) r += W[18] * waste(lo[u]); r += W[19] * Math.max(0, x + y - 8); }
  return r + W[20] * lt + W[21] * Math.abs(la - lb);
}
export function ntTricks(a, b) {
  let r = Z[0], h24 = 0, one = 0; for (let u = 0; u < 4; u++) { const m = a[u] | b[u], x = cnt(a[u]), y = cnt(b[u]), M = Math.max(x, y), n = x + y, h = pts(m); h24 += h; for (let k = 0; k < 5; k++) r += Z[1 + k] * (m >> 12 - k & 1); if (h > 5) r += Z[6] * Math.max(0, M - 3); r += Z[7] * Math.max(0, M - 4); if (h > 4) r += Z[8] * Math.max(0, n - 7); if (!(m >> 12 & 1) && h < 4) r += Z[9]; if (h <= 2) r += Z[10]; one += (x < 2) + (y < 2); }
  return r + Z[11] * one + Z[12] * Math.max(0, h24 - 24);
}
