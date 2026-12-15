// 暗棋電腦：只看得到「翻開的棋子」和「還沒翻開的有哪幾種、各幾顆」（不偷看蓋著的棋）
// 走子：alpha-beta 搜尋（吃子優先排序、吃子延伸搜尋），任何一層都可以選擇「去翻棋」當作退路
// 翻棋：把每一種可能翻出來的棋子都算一遍，依機率加權平均（期望值）
import { SQ, NEIGHBORS, DIAGS, RAYS, K, R, H, C, P, COUNT, canEat } from './rules.js';

export const LEVELS = {
  easy: { name: '入門', depth: 1, flipD: 0, noise: 140, time: 300 },
  normal: { name: '業餘', depth: 2, flipD: 1, noise: 35, time: 500 },
  hard: { name: '高手', depth: 6, flipD: 1, noise: 0, time: 1400 },
  master: { name: '國手', depth: 12, flipD: 2, noise: 0, time: 2600 },
};
export const HID = 8;   // 電腦看到的盤面：8 代表蓋著的棋子
const BASE = [0, 520, 260, 120, 230, 160, 270, 24];   // 車隔空能飛吃任何子、馬斜吃任何子，價值比傳統玩法高
const INF = 1e6, WIN = 100000;
const MOB = [];
const sgn = p => (p > 0 ? 1 : -1);

// pool：還沒翻開的棋子數量，pool[piece + 7]
function val(t, oppKingAlive) { return t === P ? BASE[P] + (oppKingAlive ? 22 : 0) : BASE[t]; }

function evaluate(b, col, pool) {
  let s = 0;
  const kAlive = { 1: pool[K + 7] > 0, [-1]: pool[-K + 7] > 0 };
  const mine = [], theirs = [];
  for (let i = 0; i < SQ; i++) { const p = b[i]; if (p && p !== HID) { if (p === K) kAlive[1] = true; if (p === -K) kAlive[-1] = true; (sgn(p) === col ? mine : theirs).push(i); } }
  for (const i of mine) s += val(Math.abs(b[i]), kAlive[-col]);
  for (const i of theirs) s -= val(Math.abs(b[i]), kAlive[col]);
  // 還沒翻開的也還是自己的棋子
  for (let t = 1; t <= 7; t++) { s += pool[col * t + 7] * val(t, kAlive[-col]); s -= pool[-col * t + 7] * val(t, kAlive[col]); }
  // 追逐：能吃對方又不怕被它吃，就靠過去；反之要遠離
  for (const i of mine) for (const j of theirs) {
    const d = Math.abs((i >> 2) - (j >> 2)) + Math.abs((i & 3) - (j & 3));
    if (d > 4) continue;
    const a = b[i], q = b[j], ta = Math.abs(a), tq = Math.abs(q);
    const iEat = ta !== C && ta !== 4 && canEat(a, q), uEat = tq !== C && tq !== 4 && canEat(q, a);
    if (iEat && !uEat) s += val(tq, true) * 0.06 / d;
    else if (uEat && !iEat) s -= val(ta, true) * 0.08 / d;
  }
  // 活動力：把對方逼到沒地方逃（殘局才抓得到）
  s += (gen(b, col, MOB).length - gen(b, -col, MOB).length) * 1.5;
  return s;
}

// 不含翻棋的走法（from, to 一對一對放）
function gen(b, col, out) {
  out.length = 0;
  for (let s = 0; s < SQ; s++) {
    const p = b[s];
    if (!p || p === HID || sgn(p) !== col) continue;
    const t = Math.abs(p);
    if (t === R) {
      for (const ray of RAYS[s]) for (let i = 0; i < ray.length; i++) {
        const n = ray[i], q = b[n];
        if (!q) { if (i === 0) out.push(s, n); continue; }
        if (q !== HID && sgn(q) !== col && (i > 0 || canEat(p, q))) out.push(s, n);
        break;
      }
      continue;
    }
    for (const n of NEIGHBORS[s]) {
      const q = b[n];
      if (!q) out.push(s, n);
      else if (t !== C && q !== HID && sgn(q) !== col && canEat(p, q)) out.push(s, n);
    }
    if (t === H) for (const n of DIAGS[s]) { const q = b[n]; if (!q || (q !== HID && sgn(q) !== col)) out.push(s, n); }
    if (t === C) for (const ray of RAYS[s]) {
      let screen = false;
      for (const n of ray) {
        if (!b[n]) continue;
        if (!screen) { screen = true; continue; }
        if (b[n] !== HID && sgn(b[n]) !== col) out.push(s, n);
        break;
      }
    }
  }
  return out;
}

class Searcher {
  constructor(pool, deadline) { this.pool = pool; this.deadline = deadline; this.nodes = 0; this.stop = false; this.hidden = 0; this.bufs = []; }
  hidMine(col) { let n = 0; for (let t = 1; t <= 7; t++) n += this.pool[col * t + 7]; return n; }
  buf(ply) { return this.bufs[ply] || (this.bufs[ply] = []); }
  order(b, mv) {
    const idx = []; for (let i = 0; i < mv.length; i += 2) { const q = b[mv[i + 1]]; idx.push([q ? BASE[Math.abs(q)] * 10 - BASE[Math.abs(b[mv[i]])] : 0, mv[i], mv[i + 1]]); }
    idx.sort((x, y) => y[0] - x[0]); return idx;
  }
  // 吃子延伸：只看吃子，避免看到一半就停（例如吃了一顆馬上被吃回來）
  quiesce(b, col, alpha, beta, ply) {
    const stand = evaluate(b, col, this.pool);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (ply > 12) return stand;
    const mv = gen(b, col, this.buf(ply));
    for (const [, f, t] of this.order(b, mv)) {
      const q = b[t]; if (!q) continue;
      b[t] = b[f]; b[f] = 0;
      const v = -this.quiesce(b, -col, -beta, -alpha, ply + 1);
      b[f] = b[t]; b[t] = q;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  negamax(b, col, depth, alpha, beta, ply) {
    if ((++this.nodes & 2047) === 0 && Date.now() > this.deadline) this.stop = true;
    if (this.stop) return 0;
    if (depth <= 0) return this.quiesce(b, col, alpha, beta, ply);
    const mv = gen(b, col, this.buf(ply)).slice();
    let mineLeft = this.hidMine(col) > 0;
    if (!mineLeft) for (let s = 0; s < SQ; s++) if (b[s] && b[s] !== HID && sgn(b[s]) === col) { mineLeft = true; break; }
    if (!mineLeft) return -WIN + ply;               // 棋子被吃光
    if (!mv.length && !this.hidden) return -WIN + ply; // 無棋可走
    let best = -INF;
    // 退路：去翻一顆棋（用目前局面的估值近似）
    if (this.hidden) { best = evaluate(b, col, this.pool) - 6; if (best >= beta) return best; if (best > alpha) alpha = best; }
    for (const [, f, t] of this.order(b, mv)) {
      const q = b[t];
      b[t] = b[f]; b[f] = 0;
      const v = -this.negamax(b, -col, depth - 1, -beta, -alpha, ply + 1);
      b[f] = b[t]; b[t] = q;
      if (this.stop) return best;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }
}

/**
 * board：32 格，翻開的是棋子數值，蓋著的是 HID，空格 0
 * pool：還沒翻開的棋子數量（陣列，索引 piece+7）
 * col：電腦的顏色（還沒決定時是 0）
 * last：電腦自己上一步 [from, to]（避免來回走）
 */
export function search(board, pool, col, level = 'normal', { time, last, quiet = 0 } = {}) {
  const L = LEVELS[level] || LEVELS.normal;
  const b = Int8Array.from(board);
  const hiddenSq = []; for (let s = 0; s < SQ; s++) if (b[s] === HID) hiddenSq.push(s);
  const rnd = () => (L.noise ? (Math.random() - 0.5) * L.noise : Math.random() * 0.5);
  // 第一手：顏色還沒決定，隨便翻一顆（偏好邊角，比較不會一翻就被吃）
  if (!col) {
    if (!hiddenSq.length) return null;
    const pick = hiddenSq.map(s => [((s >> 2) === 0 || (s >> 2) === 7 ? 2 : 0) + ((s & 3) === 0 || (s & 3) === 3 ? 1 : 0) + Math.random() * 3, s]).sort((x, y) => y[0] - x[0])[0][1];
    return { from: pick, to: pick, score: 0 };
  }
  const t0 = Date.now(), deadline = t0 + (time || L.time);
  const S = new Searcher(pool, deadline + 400); S.hidden = hiddenSq.length;
  const cands = [];
  // ===== 走子：迭代加深 =====
  const mv = gen(b, col, []).slice();
  const moveScore = new Map();
  for (let d = 1; d <= L.depth; d++) {
    const res = new Map(); let complete = true;
    for (let i = 0; i < mv.length; i += 2) {
      const f = mv[i], t = mv[i + 1], q = b[t];
      b[t] = b[f]; b[f] = 0;
      const v = -S.negamax(b, -col, d - 1, -INF, INF, 1);
      b[f] = b[t]; b[t] = q;
      if (S.stop) { complete = false; break; }
      res.set(f * 32 + t, v);
    }
    if (complete || !moveScore.size) for (const [k, v] of res) moveScore.set(k, v);
    if (!complete || Date.now() > deadline - (time || L.time) * 0.45) break;
  }
  for (const [k, v] of moveScore) {
    const f = k >> 5, t = k & 31;
    let sc = v;
    if (last && last[0] === t && last[1] === f && !b[t]) sc -= 18 + quiet;   // 不要一直來回走
    cands.push({ from: f, to: t, score: sc });
  }
  // ===== 翻棋：期望值 =====
  if (hiddenSq.length) {
    let total = 0; for (let i = 0; i < 15; i++) total += pool[i] || 0;
    const kinds = []; for (let p = -7; p <= 7; p++) if (p && pool[p + 7] > 0) kinds.push(p);
    const S2 = new Searcher(pool, deadline + 1500);
    const flips = [];
    for (const s of hiddenSq) {
      let ev = 0;
      for (const p of kinds) {
        const w = pool[p + 7] / total;
        pool[p + 7]--; b[s] = p; S2.hidden = hiddenSq.length - 1;
        const v = -S2.negamax(b, -col, L.flipD, -INF, INF, 1);
        b[s] = HID; pool[p + 7]++;
        ev += w * v;
      }
      flips.push({ from: s, to: s, score: ev + (quiet > 30 ? quiet * 0.6 : 0) });
      if (S2.stop) break;
    }
    cands.push(...flips);
  }
  if (!cands.length) return null;
  for (const c of cands) c.score += rnd();
  cands.sort((x, y) => y.score - x.score);
  return { ...cands[0], nodes: S.nodes, ms: Date.now() - t0 };
}

// 從遊戲狀態做出電腦看得到的盤面
export function viewOf(g) {
  const board = Array.from(g.board, (p, i) => (p && !g.up[i] ? HID : p));
  const pool = new Array(15).fill(0);
  for (let t = 1; t <= 7; t++) { pool[t + 7] = COUNT[t]; pool[-t + 7] = COUNT[t]; }
  for (let s = 0; s < SQ; s++) if (g.board[s] && g.up[s]) pool[g.board[s] + 7]--;
  for (const h of g.history) if (h.captured) pool[h.captured + 7]--;
  return { board, pool };
}
