// 西瓜棋電腦玩家：alpha-beta 搜尋 + 置換表 + 逐層加深
import { N, ADJ, BLACK, WHITE, other, legalMoves, groupOf, count, LOSE_AT } from './rules.js';

export const LEVELS = {
  easy:   { name: '簡單', depth: 1, time: 150, noise: 90 },
  normal: { name: '普通', depth: 3, time: 400, noise: 25 },
  hard:   { name: '困難', depth: 6, time: 900, noise: 4 },
  master: { name: '大師', depth: 14, time: 1600, noise: 0 },
};
const WIN = 100000;

// 局面評分（從 p 的角度）
export function evaluate(board, p) {
  const o = other(p);
  const mine = count(board, p), theirs = count(board, o);
  if (theirs <= LOSE_AT) return WIN;
  if (mine <= LOSE_AT) return -WIN;
  let s = (mine - theirs) * 1000;
  // 氣少的群很危險：只剩一口氣的群扣分，對方的則加分
  const seen = new Set();
  for (let i = 0; i < N; i++) {
    const c = board[i];
    if (!c || seen.has(i)) continue;
    const { group, libs } = groupOf(board, i);
    group.forEach(x => seen.add(x));
    const sign = c === p ? 1 : -1;
    if (libs === 1) s -= sign * 160 * group.length;
    else if (libs === 2) s -= sign * 30 * group.length;
    s += sign * libs * 6;
  }
  // 機動性與中央控制
  for (let i = 0; i < N; i++) {
    if (!board[i]) continue;
    const sign = board[i] === p ? 1 : -1;
    s += sign * ADJ[i].length * 3;
    for (const nb of ADJ[i]) if (!board[nb]) s += sign * 4;
  }
  return s;
}

function orderMoves(moves) {
  return moves.sort((a, b) => b.captured.length - a.captured.length);
}

export function search(board, p, level = 'normal', opts = {}) {
  const L = typeof level === 'string' ? LEVELS[level] : level;
  const t0 = Date.now(), deadline = t0 + (opts.time ?? L.time);
  const rand = opts.random || Math.random;
  const tt = new Map();
  const avoid = opts.avoid || (() => false); // 回傳 true 表示這個結果局面要避開（重複局面）
  let nodes = 0, timeUp = false;

  function nega(b, side, depth, alpha, beta, ply) {
    if ((++nodes & 1023) === 0 && Date.now() > deadline) timeUp = true;
    if (timeUp) return 0;
    const ev = evaluate(b, side);
    if (Math.abs(ev) >= WIN) return ev > 0 ? WIN - ply : -WIN + ply;
    if (depth <= 0) return ev;
    const key = b.join('') + side;
    const hit = tt.get(key);
    const a0 = alpha;
    if (hit && hit.depth >= depth) {
      if (hit.flag === 0) return hit.v;
      if (hit.flag === 1 && hit.v >= beta) return hit.v;  // 下界
      if (hit.flag === -1 && hit.v <= alpha) return hit.v; // 上界
    }
    const moves = orderMoves(legalMoves(b, side));
    if (!moves.length) return -WIN + ply; // 無路可走就輸
    let best = -Infinity;
    for (const m of moves) {
      const v = -nega(m.board, other(side), depth - 1, -beta, -alpha, ply + 1);
      if (timeUp) return 0;
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    tt.set(key, { depth, v: best, flag: best <= a0 ? -1 : best >= beta ? 1 : 0 });
    return best;
  }

  const root = orderMoves(legalMoves(board, p));
  if (!root.length) return null;
  if (root.length === 1) return { ...root[0], score: 0, depth: 0 };
  let scored = root.map(m => ({ m, v: 0 }));
  let doneDepth = 0;
  for (let d = 1; d <= L.depth; d++) {
    const cur = [];
    let alpha = -Infinity;
    for (const { m } of scored) {
      // 有隨機性的難度要每一步都算準分數；大師只要找最好的那步
      const exact = L.noise > 0;
      let v = -nega(m.board, other(p), d - 1, -Infinity, exact ? Infinity : -alpha + 1, 1);
      if (timeUp) break;
      if (avoid(m.board) && v < WIN / 2) v -= 300; // 別一直重複同樣的局面
      cur.push({ m, v });
      if (v > alpha) alpha = v;
    }
    if (timeUp && cur.length < scored.length) break;
    scored = cur.sort((a, b) => b.v - a.v);
    doneDepth = d;
    if (Math.abs(scored[0].v) >= WIN / 2) break; // 已經找到必勝／必敗
    if (Date.now() > deadline) break;
  }
  // 依難度加一點隨機
  const top = scored[0].v;
  const pool = scored.filter(x => x.v >= top - L.noise * 10 && (x.v > -WIN / 2 || top <= -WIN / 2));
  const pick = L.noise ? pool[Math.floor(rand() * pool.length)] : scored[0];
  return { ...pick.m, score: pick.v, depth: doneDepth, nodes };
}

export function bestMoveForGame(g, level) {
  return search(g.board, g.turn, level, {
    avoid: b => (g.seen[b.join('') + other(g.turn)] || 0) >= 1,
  });
}

export { BLACK, WHITE };
