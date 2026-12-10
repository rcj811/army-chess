// 牌型判斷：胡牌、聽牌、向聽數（還差幾張聽牌）、拆牌
// 作法參考 GitHub yuanfengyun/q_algorithm、esrrhs/mahjong_ai 的「分花色查表」概念：
// 每個花色獨立算一次就記起來，之後同樣的牌直接查，程式自行撰寫。
import { counts } from './tiles.js';

// ---------- 向聽數 ----------
// 每個花色的結果 r[p*6+m] = 已有 m 組面子、p 個將時，最多還有幾個搭子（-1 = 做不到）
const memo = [new Map(), new Map()];
function suit(c, o, n) {
  const hon = n === 7 ? 1 : 0; let key = 0;
  for (let i = 0; i < n; i++) key = key * 5 + c[o + i];
  return rec(key, c.slice(o, o + n), hon);
}
function rec(key, a, hon) {
  const hit = memo[hon].get(key); if (hit) return hit;
  const r = new Int8Array(12).fill(-1);
  let i = 0; while (i < a.length && !a[i]) i++;
  if (i === a.length) { r[0] = 0; memo[hon].set(key, r); return r; }
  const sub = (use, dp, dm, dt) => {
    for (const j of use) a[j]--;
    let k = 0; for (const v of a) k = k * 5 + v;
    const s = rec(k, a, hon);
    for (const j of use) a[j]++;
    for (let p = 0; p + dp < 2; p++) for (let m = 0; m + dm < 6; m++) {
      const v = s[p * 6 + m]; if (v < 0) continue;
      const q = (p + dp) * 6 + m + dm; if (v + dt > r[q]) r[q] = v + dt;
    }
  };
  sub([i], 0, 0, 0);
  if (a[i] >= 3) sub([i, i, i], 0, 1, 0);
  if (a[i] >= 2) { sub([i, i], 1, 0, 0); sub([i, i], 0, 0, 1); }
  if (!hon) {
    if (a[i + 1] && a[i + 2]) sub([i, i + 1, i + 2], 0, 1, 0);
    if (a[i + 1]) sub([i, i + 1], 0, 0, 1);
    if (a[i + 2]) sub([i, i + 2], 0, 0, 1);
  }
  memo[hon].set(key, r); return r;
}
function join(a, b) {
  const r = new Int8Array(12).fill(-1);
  for (let x = 0; x < 12; x++) if (a[x] >= 0) for (let y = 0; y < 12; y++) if (b[y] >= 0) {
    const p = (x > 5) + (y > 5), m = x % 6 + y % 6; if (p > 1 || m > 5) continue;
    const v = a[x] + b[y], q = p * 6 + m; if (v > r[q]) r[q] = v;
  }
  return r;
}
// c：34 種牌的張數（手牌，不含已經吃碰的）；open：已經吃碰槓幾組。-1 = 胡牌、0 = 聽牌
export function shanten(c, open = 0) {
  const r = join(join(suit(c, 0, 9), suit(c, 9, 9)), join(suit(c, 18, 9), suit(c, 27, 7)));
  const N = 5 - open; let best = 99;
  for (let p = 0; p < 2; p++) for (let m = 0; m <= N; m++) {
    const t = r[p * 6 + m]; if (t < 0) continue;
    const s = 2 * (N - m) - Math.min(t, N - m) - p; if (s < best) best = s;
  }
  return best;
}
// 嚦咕嚦咕：門清，七對加一組刻子
export function isLigu(c) {
  let tri = 0, pair = 0;
  for (const v of c) { if (v === 3) tri++; else if (v === 2) pair++; else if (v === 4) pair += 2; else if (v) return false; }
  return tri === 1 && pair === 7;
}
export const isWin = (c, open = 0) => shanten(c, open) === -1 || (open === 0 && isLigu(c));
// 聽哪些牌（c 是差一張的手牌）
export function waits(c, open = 0) {
  const out = [];
  if (shanten(c, open) > 0 && open > 0) return out;
  for (let k = 0; k < 34; k++) { if (c[k] >= 4) continue; c[k]++; if (isWin(c, open)) out.push(k); c[k]--; }
  return out;
}
export const waitsOf = (hand, open) => waits(counts(hand), open);

// 列出所有拆法：[{pair, sets:[{t:'seq'|'tri', k}]}]
export function decompose(c, open = 0) {
  const out = [], need = 5 - open, a = c.slice();
  const go = (i, sets) => {
    while (i < 34 && !a[i]) i++;
    if (i === 34) { if (sets.length === need) out.push(sets.slice()); return; }
    if (sets.length === need) return;
    if (a[i] >= 3) { a[i] -= 3; sets.push({ t: 'tri', k: i }); go(i, sets); sets.pop(); a[i] += 3; }
    if (i < 27 && i % 9 < 7 && a[i + 1] && a[i + 2]) {
      a[i]--; a[i + 1]--; a[i + 2]--; sets.push({ t: 'seq', k: i }); go(i, sets); sets.pop(); a[i]++; a[i + 1]++; a[i + 2]++;
    }
  };
  const res = [];
  for (let p = 0; p < 34; p++) if (a[p] >= 2) {
    a[p] -= 2; out.length = 0; go(0, []); a[p] += 2;
    for (const s of out) res.push({ pair: p, sets: s });
  }
  return res;
}
