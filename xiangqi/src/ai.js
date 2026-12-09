// 象棋電腦：alpha-beta 搜尋（迭代加深、置換表、空著裁剪、殺手走法、歷史表、靜態搜尋）
// 架構參考 xqbase/xqwlight（象棋小巫師）的做法，程式與估值表為本專案自行撰寫
import { RED, BLACK, K, A, B, N, R, C, P, SQ, rowOf, colOf, makePos, genMoves, makeMove, unmakeMove, inCheck, ZS1, ZS2 } from './rules.js';

export const LEVELS = {
  easy: { name: '入門', depth: 2, time: 350, noise: 90 },
  normal: { name: '業餘', depth: 4, time: 700, noise: 25 },
  hard: { name: '高手', depth: 64, time: 1600, noise: 0 },
  master: { name: '國手', depth: 64, time: 3500, noise: 0 },
};

// ===== 估值（紅方視角）：子力 + 位置 =====
const BASE = [0, 0, 120, 120, 270, 600, 285, 60];
const PST = [];   // PST[type][sq]，以紅方視角（r 越小越靠近敵陣）
for (let t = 0; t <= 7; t++) PST[t] = new Int16Array(SQ);
const PAWN = [
  [9, 9, 9, 11, 13, 11, 9, 9, 9],
  [39, 49, 69, 84, 89, 84, 69, 49, 39],
  [39, 49, 64, 74, 74, 74, 64, 49, 39],
  [39, 46, 54, 59, 61, 59, 54, 46, 39],
  [29, 37, 41, 54, 59, 54, 41, 37, 29],
  [7, 0, 13, 0, 16, 0, 13, 0, 7],
  [7, 0, 7, 0, 15, 0, 7, 0, 7],
  [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0],
];
for (let s = 0; s < SQ; s++) {
  const r = rowOf(s), c = colOf(s), dc = Math.abs(c - 4);
  PST[P][s] = PAWN[r][c];
  PST[R][s] = (r === 1 ? 14 : 0) + Math.max(0, 6 - r) * 2 + (dc === 1 ? 6 : dc === 0 ? 4 : dc === 4 ? -4 : 0) + (r === 9 && dc === 4 ? -6 : 0);
  PST[N][s] = Math.max(-10, 32 - dc * 5 - Math.abs(r - 3) * 5) + (c === 0 || c === 8 ? -12 : 0) + (r === 9 && (c === 1 || c === 7) ? 6 : 0);
  PST[C][s] = (dc === 0 ? 10 : dc === 4 ? -6 : 0) + (r === 7 ? 6 : r === 2 ? 6 : r === 0 ? 4 : 0) + (r <= 4 && r >= 3 ? -4 : 0);
  PST[A][s] = r === 8 && c === 4 ? 6 : 0;
  PST[B][s] = r === 7 && c === 4 ? 6 : r === 9 && c === 4 ? 2 : 0;
  PST[K][s] = (r === 9 ? 0 : r === 8 ? -10 : -22) + (dc ? -6 : 0);
}
const pv = (p, s) => { const t = Math.abs(p); return p > 0 ? BASE[t] + PST[t][s] : -(BASE[t] + PST[t][(9 - rowOf(s)) * 9 + colOf(s)]); };
export function evaluate(pos) {
  let v = 0, rA = 0, bA = 0, rD = 0, bD = 0;
  const b = pos.b;
  for (let s = 0; s < SQ; s++) {
    const p = b[s]; if (!p) continue;
    v += pv(p, s);
    const t = Math.abs(p);
    if (t === R || t === N || t === C) { if (p > 0) rA += t === R ? 2 : 1; else bA += t === R ? 2 : 1; }
    if (t === A || t === B) { if (p > 0) rD++; else bD++; }
  }
  // 對方進攻子多、己方仕相少 → 帥將比較危險
  v -= Math.max(0, bA - 1) * (4 - rD) * 12;
  v += Math.max(0, rA - 1) * (4 - bD) * 12;
  return pos.turn === RED ? v : -v;
}

// ===== 置換表 =====
const TT_BITS = 20, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
const ttKey = new Int32Array(TT_SIZE), ttMove = new Int32Array(TT_SIZE), ttScore = new Int16Array(TT_SIZE), ttDepth = new Int8Array(TT_SIZE), ttFlag = new Int8Array(TT_SIZE);
const EXACT = 1, LOWER = 2, UPPER = 3;
const MATE = 30000, WIN = MATE - 200;
const MVV = [0, 50, 10, 10, 30, 40, 30, 5];
const history = new Int32Array(1 << 14);
const killers = [];
for (let i = 0; i < 128; i++) killers.push([0, 0]);

export function search(board, turn, level = 'normal', { time, avoid, depth: maxD } = {}) {
  const L = LEVELS[level] || LEVELS.normal;
  const pos = makePos(board, turn);
  const limit = time || L.time, depthLimit = maxD || L.depth;
  const t0 = Date.now();
  let nodes = 0, stop = false;
  const path = [];   // 搜尋路徑上的雜湊（判斷重複）
  history.fill(0); for (const k of killers) { k[0] = 0; k[1] = 0; }
  const timeUp = () => { if ((++nodes & 2047) === 0 && Date.now() - t0 > limit) stop = true; return stop; };

  const score = m => {
    const cap = pos.b[m >> 7];
    return cap ? 100000 + MVV[Math.abs(cap)] * 10 - MVV[Math.abs(pos.b[m & 127])] : history[m];
  };
  function order(list, best, ply) {
    const k = killers[ply] || [0, 0];
    const sc = list.map(m => m === best ? 1e9 : m === k[0] ? 90000 : m === k[1] ? 80000 : score(m));
    const idx = list.map((_, i) => i).sort((a, b) => sc[b] - sc[a]);
    return idx.map(i => list[i]);
  }

  function quies(alpha, beta, ply) {
    if (timeUp()) return 0;
    const checked = inCheck(pos, pos.turn);
    if (!checked) {
      const stand = evaluate(pos);
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
    }
    if (ply > 40) return evaluate(pos);
    const list = order(genMoves(pos, [], !checked), 0, ply);
    let best = checked ? -MATE + ply : alpha, any = false;
    for (const m of list) {
      const s = pos.turn, cap = makeMove(pos, m);
      if (inCheck(pos, s)) { unmakeMove(pos, m, cap); continue; }
      any = true;
      const v = -quies(-beta, -alpha, ply + 1);
      unmakeMove(pos, m, cap);
      if (stop) return 0;
      if (v > best) best = v;
      if (v > alpha) { alpha = v; if (v >= beta) return v; }
    }
    if (checked && !any) return -MATE + ply;
    return best;
  }

  function ab(depth, alpha, beta, ply, nullOk) {
    if (ply && path.includes(pos.h1)) return 0;            // 搜尋中重複局面當和
    const checked = inCheck(pos, pos.turn);
    if (checked) depth++;                                   // 被將軍多看一層
    if (depth <= 0) return quies(alpha, beta, ply);
    if (timeUp()) return 0;
    const i = pos.h1 & TT_MASK; let ttm = 0;
    if (ttKey[i] === pos.h2) {
      ttm = ttMove[i];
      if (ply && ttDepth[i] >= depth) {
        let v = ttScore[i];
        if (v > WIN) v -= ply; else if (v < -WIN) v += ply;
        const f = ttFlag[i];
        if (f === EXACT || (f === LOWER && v >= beta) || (f === UPPER && v <= alpha)) return v;
      }
    }
    // 空著裁剪：讓對方連走一步還是不怕，就直接剪掉
    if (nullOk && !checked && depth >= 3 && beta < WIN && hasMajor(pos)) {
      pos.turn = -pos.turn; pos.h1 ^= ZS1; pos.h2 ^= ZS2;
      const v = -ab(depth - 3, -beta, -beta + 1, ply + 1, false);
      pos.turn = -pos.turn; pos.h1 ^= ZS1; pos.h2 ^= ZS2;
      if (stop) return 0;
      if (v >= beta) return v;
    }
    const list = order(genMoves(pos), ttm, ply);
    let best = -MATE + ply, bestM = 0, a0 = alpha, legal = 0;
    path.push(pos.h1);
    for (const m of list) {
      const s = pos.turn, cap = makeMove(pos, m);
      if (inCheck(pos, s)) { unmakeMove(pos, m, cap); continue; }
      legal++;
      let v;
      if (legal === 1) v = -ab(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        // 後面的走法先用窄視窗試；晚出現的不吃子走法少看一層
        const red = (!cap && !checked && legal > 4 && depth >= 3) ? 1 : 0;
        v = -ab(depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && !stop) v = -ab(depth - 1, -beta, -alpha, ply + 1, true);
      }
      unmakeMove(pos, m, cap);
      if (stop) { path.pop(); return 0; }
      if (v > best) {
        best = v; bestM = m;
        if (v > alpha) {
          alpha = v;
          if (v >= beta) {
            if (!cap) { history[m] += depth * depth; const k = killers[ply]; if (k && k[0] !== m) { k[1] = k[0]; k[0] = m; } }
            break;
          }
        }
      }
    }
    path.pop();
    if (!legal) return -MATE + ply;                         // 將死或困斃都算輸
    const store = best > WIN ? best + ply : best < -WIN ? best - ply : best;
    ttKey[i] = pos.h2; ttMove[i] = bestM; ttScore[i] = store; ttDepth[i] = depth;
    ttFlag[i] = best >= beta ? LOWER : best > a0 ? EXACT : UPPER;
    return best;
  }

  // ===== 根節點：迭代加深 =====
  let roots = [];
  for (const m of genMoves(pos)) {
    const s = pos.turn, cap = makeMove(pos, m);
    const ok = !inCheck(pos, s);
    const rep = ok && avoid ? +avoid(pos) || 0 : 0;       // 走完的局面在對局裡已經出現過幾次
    const chk = ok && inCheck(pos, pos.turn);              // 這步是不是將軍
    unmakeMove(pos, m, cap);
    if (ok) roots.push({ m, v: 0, rep, chk });
  }
  if (!roots.length) return null;
  if (roots.length === 1) return { from: roots[0].m & 127, to: roots[0].m >> 7, score: 0, depth: 0 };
  let best = roots[0], doneDepth = 0;
  for (let d = 1; d <= depthLimit; d++) {
    let alpha = -MATE - 1;
    const beta = MATE + 1;
    for (const r of roots) {
      const cap = makeMove(pos, r.m);
      let v;
      if (r === roots[0]) v = -ab(d - 1, -beta, -alpha, 1, true);
      else { v = -ab(d - 1, -alpha - 1, -alpha, 1, true); if (v > alpha && !stop) v = -ab(d - 1, -beta, -alpha, 1, true); }
      unmakeMove(pos, r.m, cap);
      if (stop) break;
      // 重複局面：第三次出現時，一直將軍的一方會被判「長將」輸，不將軍就是和棋
      if (r.rep >= 2) v = r.chk ? -WIN + 10 : 0;
      else if (r.rep === 1) v -= r.chk ? 150 : (v > -200 ? 60 : 0);
      r.v = v; r.d = d;
      if (v > alpha) alpha = v;
    }
    if (stop && d > 1) break;
    roots.sort((a, b) => (b.d === d) - (a.d === d) || b.v - a.v);
    best = roots[0]; doneDepth = d;
    if (Math.abs(best.v) > WIN) break;                      // 已經算到殺棋
    if (Date.now() - t0 > limit * 0.55) break;              // 下一層大概算不完
  }
  // 低難度：在差不多好的走法裡隨機挑，比較像人
  if (L.noise && Math.abs(best.v) < WIN) {
    const ok = roots.filter(r => r.d === doneDepth && r.v >= best.v - L.noise && r.v > -WIN);
    if (ok.length) best = ok[Math.floor(Math.random() * ok.length)];
  }
  return { from: best.m & 127, to: best.m >> 7, score: best.v, depth: doneDepth, nodes };
}
function hasMajor(pos) {
  const s = pos.turn; let n = 0;
  for (let i = 0; i < SQ; i++) { const p = pos.b[i] * s; if (p === R || p === N || p === C) n++; }
  return n >= 1;
}
export { RED, BLACK };
