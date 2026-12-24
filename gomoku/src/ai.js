// 五子棋電腦：棋型查表＋迭代加深 alpha-beta 搜尋＋連續衝四算殺（VCF）
// 做法參考公開的五子棋 AI 教學（lihongxun945/gobang 的部落格系列）的原理，程式自行撰寫
import { N, BLACK, forbidden, fiveAt } from './rules.js';
export const LEVELS = {
  easy: { name: '簡單', time: 200, depth: 1, width: 8, vcf: 0 },
  normal: { name: '普通', time: 500, depth: 3, width: 10, vcf: 3 },
  hard: { name: '困難', time: 1300, depth: 7, width: 12, vcf: 9 },
  master: { name: '大師', time: 3200, depth: 14, width: 15, vcf: 16 },
};
const W = N + 8, SZ = W * W, D = [1, W, W + 1, W - 1], OFF = [-4, -3, -2, -1, 1, 2, 3, 4];
const P3 = [1, 3, 9, 27, 81, 243, 729, 2187], WIN = 1e6;
const idx = s => (Math.floor(s / N) + 4) * W + (s % N) + 4, sqOf = i => (Math.floor(i / W) - 4) * N + (i % W) - 4;
const CELLS = Array.from({ length: N * N }, (_, s) => idx(s));

// 棋型：自己下在中間、左右各看 4 格（0 空、1 自己、2 對手或牆）
// 7 五連　6 活四　5 衝四　4 活三　3 眠三　2 活二　1 眠二　8 長連（只在黑棋禁手規則）
function makeTable(exact) {
  const T = new Int8Array(6561).fill(-1);
  const calc = key => {
    if (T[key] >= 0) return T[key];
    const d = P3.map(p => Math.floor(key / p) % 3);
    let n = 1; for (let i = 3; i >= 0 && d[i] === 1; i--) n++; for (let i = 4; i < 8 && d[i] === 1; i++) n++;
    let v = 0;
    if (n >= 5) v = exact && n > 5 ? 8 : 7;
    else {
      let fives = 0, best = 0;
      for (let i = 0; i < 8; i++) if (!d[i]) { const c = calc(key + P3[i]); if (c === 7) fives++; else if (c < 7 && c > best) best = c; }
      v = fives >= 2 ? 6 : fives ? 5 : best === 6 ? 4 : best === 5 ? 3 : best === 4 ? 2 : best === 3 ? 1 : 0;
    }
    return (T[key] = v);
  };
  for (let k = 0; k < 6561; k++) calc(k);
  return T;
}
const FREE = makeTable(false), EXACT = makeTable(true);
const SCORE = [0, 3, 14, 16, 70, 80, 500, 9000, 0];

const rnd32 = () => (Math.random() * 4294967296) | 0;
const Z1 = Int32Array.from({ length: SZ * 2 }, rnd32), Z2 = Int32Array.from({ length: SZ * 2 }, rnd32);
const TT = 1 << 18, ttKey = new Int32Array(TT), ttVal = new Int32Array(TT), ttDep = new Int8Array(TT), ttFlag = new Int8Array(TT), ttMove = new Int16Array(TT);
class Timeout extends Error {}

class Engine {
  constructor(board, rule) {
    this.renju = rule === 'renju';
    this.b = new Int8Array(SZ).fill(9); this.raw = Int8Array.from({ length: N * N }, () => 0);
    this.key = new Int32Array(SZ * 8);
    this.lv = [new Int8Array(SZ), new Int8Array(SZ)];     // 0 黑、1 白；9 五連 8 必勝四 7 四三 6 雙活三 5 衝四 4 活三 -1 禁手
    this.val = [new Int32Array(SZ), new Int32Array(SZ)];
    this.h1 = 0; this.h2 = 0; this.count = 0; this.nodes = 0; this.end = Infinity;
    for (const i of CELLS) this.b[i] = 0;
    for (const i of CELLS) for (let d = 0; d < 4; d++) {
      let k = 0; for (let o = 0; o < 8; o++) if (this.b[i + D[d] * OFF[o]] === 9) k += 2 * P3[o];
      this.key[i * 8 + d] = k; this.key[i * 8 + 4 + d] = k;
    }
    for (const i of CELLS) this.rate(i);
    board.forEach((v, s) => { if (v) this.put(idx(s), v === BLACK ? 0 : 1); });
  }
  rate(i) {
    for (let c = 0; c < 2; c++) {
      const T = this.renju && c === 0 ? EXACT : FREE;
      let v = 0, five = 0, four = 0, open4 = 0, three = 0, over = 0;
      for (let d = 0; d < 4; d++) {
        const t = T[this.key[i * 8 + c * 4 + d]]; v += SCORE[t];
        if (t === 7) five++; else if (t === 6) { open4++; four++; } else if (t === 5) four++; else if (t === 4) three++; else if (t === 8) over++;
      }
      let l = five ? 9 : open4 || four >= 2 ? 8 : four && three ? 7 : three >= 2 ? 6 : four ? 5 : three ? 4 : 0;
      if (this.renju && c === 0 && !five && (over || four >= 2 || three >= 2)) { l = -1; v = 0; }
      this.lv[c][i] = l; this.val[c][i] = v + (l === 8 ? 900 : l === 7 ? 700 : l === 6 ? 260 : 0);
    }
  }
  shift(i, c, sign) {
    for (let d = 0; d < 4; d++) for (let o = 0; o < 8; o++) {
      const n = i - D[d] * OFF[o]; if (this.b[n] === 9) continue;
      this.key[n * 8 + c * 4 + d] += sign * P3[o]; this.key[n * 8 + (1 - c) * 4 + d] += sign * 2 * P3[o];
      this.rate(n);
    }
    this.h1 ^= Z1[i * 2 + c]; this.h2 ^= Z2[i * 2 + c];
  }
  put(i, c) { this.b[i] = c ? -1 : 1; this.raw[sqOf(i)] = c ? -1 : 1; this.count++; this.shift(i, c, 1); }
  del(i, c) { this.b[i] = 0; this.raw[sqOf(i)] = 0; this.count--; this.shift(i, c, -1); }
  banned(i, c) { return this.renju && c === 0 && !!forbidden(this.raw, sqOf(i)); }
  // 某一方現在能一步成五的點（最多找兩個）
  fives(c) { const L = this.lv[c], out = []; for (const i of CELLS) if (!this.b[i] && L[i] === 9) { out.push(i); if (out.length > 1) break; } return out; }
  tick() { if ((++this.nodes & 127) === 0 && performance.now() > this.end) throw new Timeout(); }

  // 連續衝四算殺：回傳第一步，沒有就是 -1
  vcf(c, depth) {
    this.tick();
    const mine = this.fives(c); if (mine.length) return mine[0];
    if (depth <= 0) return -1;
    const must = this.fives(1 - c); if (must.length > 1) return -1;
    const L = this.lv[c];
    const cand = must.length ? must.filter(i => L[i] >= 5) : CELLS.filter(i => !this.b[i] && L[i] >= 5).sort((a, b) => L[b] - L[a] || this.val[c][b] - this.val[c][a]);
    for (const i of cand) {
      if (this.banned(i, c)) continue;
      this.put(i, c); let ok = false;
      try {
        if (!this.fives(1 - c).length) {
          const f = this.fives(c);
          if (f.length > 1) ok = true;
          else if (f.length === 1) {
            if (this.banned(f[0], 1 - c)) ok = true;
            else { this.put(f[0], 1 - c); try { ok = this.vcf(c, depth - 1) >= 0; } finally { this.del(f[0], 1 - c); } }
          }
        }
      } finally { this.del(i, c); }
      if (ok) return i;
    }
    return -1;
  }
  moves(c, width, first) {
    const Lm = this.lv[c], Lo = this.lv[1 - c], Vm = this.val[c], Vo = this.val[1 - c];
    let danger = false; for (const i of CELLS) if (!this.b[i] && Lo[i] >= 8) { danger = true; break; }   // 對方有活三：只能擋或衝四
    const out = [];
    for (const i of CELLS) {
      if (this.b[i] || Lm[i] === -1) continue;
      if (danger && Lm[i] < 5 && Lo[i] < 5) continue;
      const v = Vm[i] * 1.1 + Vo[i]; if (v > 0) out.push([i, i === first ? 1e9 : v]);
    }
    out.sort((a, b) => b[1] - a[1]);
    return out.slice(0, danger ? width + 6 : width).map(m => m[0]);
  }
  evaluate(c) { let s = 0; const A = this.val[c], B = this.val[1 - c]; for (const i of CELLS) if (!this.b[i]) s += Math.min(A[i], 400) * 1.15 - Math.min(B[i], 400); return Math.round(s); }

  search(depth, a, b, c, ply) {
    this.tick();
    const o = 1 - c;
    if (this.fives(c).length) return WIN - ply;
    const must = this.fives(o);
    if (must.length > 1) return ply + 2 - WIN;
    if (must.length) {
      const m = must[0]; if (this.banned(m, c)) return ply + 2 - WIN;
      this.put(m, c); try { return -this.search(ply < 28 ? depth : depth - 1, -b, -a, o, ply + 1); } finally { this.del(m, c); }
    }
    const L = this.lv[c]; for (const i of CELLS) if (!this.b[i] && L[i] === 8) return WIN - ply - 2;
    if (depth <= 0) return this.evaluate(c);
    if (this.count >= N * N) return 0;
    const h = (this.h1 >>> 0) % TT, hit = ttKey[h] === this.h2 && ttFlag[h];
    if (hit && ttDep[h] >= depth) {
      let v = ttVal[h]; if (v > WIN - 500) v -= ply; else if (v < 500 - WIN) v += ply;
      if (hit === 1 || (hit === 2 && v >= b) || (hit === 3 && v <= a)) return v;
    }
    const list = this.moves(c, this.width, hit ? ttMove[h] : -1); if (!list.length) return this.evaluate(c);
    let best = -Infinity, bm = list[0]; const a0 = a;
    for (let k = 0; k < list.length; k++) {
      const m = list[k]; this.put(m, c); let v;
      try {
        if (!k) v = -this.search(depth - 1, -b, -a, o, ply + 1);
        else { v = -this.search(depth - 1, -a - 1, -a, o, ply + 1); if (v > a && v < b) v = -this.search(depth - 1, -b, -a, o, ply + 1); }
      } finally { this.del(m, c); }
      if (v > best) { best = v; bm = m; }
      if (v > a) a = v;
      if (a >= b) break;
    }
    ttKey[h] = this.h2; ttDep[h] = depth; ttMove[h] = bm; ttFlag[h] = best >= b ? 2 : best <= a0 ? 3 : 1;
    ttVal[h] = best > WIN - 500 ? best + ply : best < 500 - WIN ? best - ply : best;
    return best;
  }
}

// 替 turn 這方想一步，回傳格子編號（沒有合法點回傳 -1）
export function think(board, turn, rule, level = 'normal', time) {
  const L = LEVELS[level] || LEVELS.normal, c = turn === BLACK ? 0 : 1, total = time || L.time, t0 = performance.now();
  const e = new Engine(board, rule); e.width = L.width; ttFlag.fill(0);
  const legal = s => !board[s] && !(rule === 'renju' && turn === BLACK && forbidden(e.raw, s));
  if (!e.count) return N * 7 + 7;
  if (e.count === 1) {   // 第二手：貼著第一顆，往棋盤中間靠
    const s = board.findIndex(v => v), r = Math.floor(s / N), q = s % N, dr = r > 7 ? -1 : r < 7 ? 1 : Math.random() < 0.5 ? 1 : -1, dc = q > 7 ? -1 : q < 7 ? 1 : Math.random() < 0.5 ? 1 : -1;
    return Math.random() < 0.6 ? (r + dr) * N + q + dc : r * N + q + dc;
  }
  for (const i of e.fives(c)) { const s = sqOf(i); e.raw[s] = turn; const ok = fiveAt(e.raw, s, rule); e.raw[s] = 0; if (ok) return s; }
  for (const i of e.fives(1 - c)) if (legal(sqOf(i))) return sqOf(i);
  // 根節點候選點（濾掉真正的禁手）
  let list = e.moves(c, L.width + 6, -1).filter(i => legal(sqOf(i)));
  if (!list.length) { const s = Array.from(board.keys()).filter(legal); return s.length ? s[Math.floor(s.length / 2)] : -1; }
  if (level === 'easy') {   // 簡單：只看眼前，偶爾漏看對方的活三
    const miss = Math.random() < 0.3 ? 0.08 : 0.8;
    const pick = CELLS.filter(i => !e.b[i] && legal(sqOf(i))).map(i => [i, (e.val[c][i] + e.val[1 - c][i] * miss) * (0.45 + Math.random() * 0.75)]);
    return sqOf(pick.sort((a, b) => b[1] - a[1])[0][0]);
  }
  const guard = fn => { try { return fn(); } catch (x) { if (x instanceof Timeout) return null; throw x; } };
  e.end = t0 + total * 0.25;
  const kill = guard(() => e.vcf(c, L.vcf)); if (kill != null && kill >= 0) return sqOf(kill);
  if (L.vcf > 3) {   // 走完之後對方能連續衝四殺掉我的點，先剔除
    e.end = t0 + total * 0.5; const safe = [];
    for (const i of list) { let bad = null; e.put(i, c); try { bad = guard(() => e.vcf(1 - c, L.vcf - 2)); } finally { e.del(i, c); } if (bad == null || bad < 0) safe.push(i); }
    if (safe.length) list = safe;
  }
  let best = list[0]; e.end = t0 + total;
  for (let d = 1; d <= L.depth && list.length > 1; d++) {
    let a = -Infinity, bm = -1; const sc = new Map();
    const done = guard(() => {
      for (const m of list) {
        e.put(m, c); let v; try { v = -e.search(d - 1, -WIN * 2, a === -Infinity ? WIN * 2 : -a, 1 - c, 1); } finally { e.del(m, c); }
        sc.set(m, v); if (v > a) { a = v; bm = m; }
      }
      return true;
    });
    if (bm >= 0 && (done || sc.size > 1)) best = bm;   // 時間到：這一層已經看完的部分仍然可用（上一層最好的排在最前面）
    if (!done) break;
    list = [best, ...list.filter(m => m !== best).sort((x, y) => sc.get(y) - sc.get(x))];
    if (Math.abs(a) > WIN - 500) break;
  }
  return sqOf(best);
}
