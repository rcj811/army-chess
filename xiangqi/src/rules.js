// 象棋規則引擎（純邏輯，畫面和電腦共用）
// 棋盤 9 路 × 10 列：格子編號 sq = r * 9 + c，r = 0 在上方（黑方底線）、r = 9 在下方（紅方底線）
// 棋子：正數紅方、負數黑方；1 帥將 2 仕士 3 相象 4 傌馬 5 俥車 6 炮砲 7 兵卒
export const RED = 1, BLACK = -1;
export const K = 1, A = 2, B = 3, N = 4, R = 5, C = 6, P = 7;
export const W = 9, H = 10, SQ = 90;
export const rowOf = s => (s / 9) | 0, colOf = s => s % 9;
export const sqOf = (r, c) => r * 9 + c;
export const side = p => (p > 0 ? RED : BLACK);

export const NAME = {
  [RED]: ['', '帥', '仕', '相', '傌', '俥', '炮', '兵'],
  [BLACK]: ['', '將', '士', '象', '馬', '車', '砲', '卒'],
};
export const SIDE_NAME = { [RED]: '紅方', [BLACK]: '黑方' };
export const pieceName = p => NAME[side(p)][Math.abs(p)];

export const START = [
  -5, -4, -3, -2, -1, -2, -3, -4, -5,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, -6, 0, 0, 0, 0, 0, -6, 0,
  -7, 0, -7, 0, -7, 0, -7, 0, -7,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  7, 0, 7, 0, 7, 0, 7, 0, 7,
  0, 6, 0, 0, 0, 0, 0, 6, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0,
  5, 4, 3, 2, 1, 2, 3, 4, 5,
];

const inBoard = (r, c) => r >= 0 && r < 10 && c >= 0 && c < 9;
const inPalace = (r, c, s) => c >= 3 && c <= 5 && (s === RED ? r >= 7 && r <= 9 : r >= 0 && r <= 2);
const ownHalf = (r, s) => (s === RED ? r >= 5 : r <= 4);
const fwd = s => (s === RED ? -1 : 1);

// ===== 預先算好每一格的走法表（加快電腦搜尋） =====
const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const KNIGHT = [[-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0], [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1]]; // 目標 dr,dc + 蹩馬腿 dr,dc
export const RAYS = [];   // RAYS[s][d] = 由近到遠的格子
for (let s = 0; s < SQ; s++) {
  const r = rowOf(s), c = colOf(s);
  RAYS[s] = ORTH.map(([dr, dc]) => { const out = []; for (let rr = r + dr, cc = c + dc; inBoard(rr, cc); rr += dr, cc += dc) out.push(sqOf(rr, cc)); return out; });
}
const KN_MOVES = [];      // [to, leg]
const KN_ATTACKERS = [];  // 會踩到這一格的馬：[馬的位置, 馬腿]
for (let s = 0; s < SQ; s++) { KN_MOVES[s] = []; KN_ATTACKERS[s] = []; }
for (let s = 0; s < SQ; s++) {
  const r = rowOf(s), c = colOf(s);
  for (const [dr, dc, lr, lc] of KNIGHT) {
    if (!inBoard(r + dr, c + dc)) continue;
    const to = sqOf(r + dr, c + dc), leg = sqOf(r + lr, c + lc);
    KN_MOVES[s].push([to, leg]);
    KN_ATTACKERS[to].push([s, leg]);
  }
}

// ===== 雜湊（Zobrist，兩組 32 位元） =====
let seed = 0x2f6b1d3;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
export const Z1 = [], Z2 = [];
for (let p = 0; p < 15; p++) { Z1[p] = new Int32Array(SQ); Z2[p] = new Int32Array(SQ); for (let s = 0; s < SQ; s++) { Z1[p][s] = rnd(); Z2[p][s] = rnd(); } }
export const ZS1 = rnd(), ZS2 = rnd();
const zi = p => p + 7;

// ===== 局面 =====
export function makePos(board = START, turn = RED) {
  const b = Int8Array.from(board);
  const pos = { b, turn, k: [-1, -1], h1: 0, h2: 0 };
  for (let s = 0; s < SQ; s++) {
    const p = b[s]; if (!p) continue;
    if (p === K) pos.k[0] = s; else if (p === -K) pos.k[1] = s;
    pos.h1 ^= Z1[zi(p)][s]; pos.h2 ^= Z2[zi(p)][s];
  }
  if (turn === BLACK) { pos.h1 ^= ZS1; pos.h2 ^= ZS2; }
  return pos;
}
export const kingOf = (pos, s) => pos.k[s === RED ? 0 : 1];

// 帥將所在的格子是否被 by 方攻擊（含「帥將照面」）
export function attacked(pos, sq, by) {
  const b = pos.b;
  // 直線：俥、炮、對面的帥將
  for (let d = 0; d < 4; d++) {
    const ray = RAYS[sq][d]; let i = 0;
    for (; i < ray.length; i++) {
      const p = b[ray[i]]; if (!p) continue;
      if (p === R * by) return true;
      if (p === K * by && d < 2) return true; // 帥將同一直行中間沒子 = 照面
      break;
    }
    for (i++; i < ray.length; i++) { const p = b[ray[i]]; if (!p) continue; if (p === C * by) return true; break; }
  }
  // 傌
  for (const [ns, leg] of KN_ATTACKERS[sq]) if (b[ns] === N * by && !b[leg]) return true;
  // 兵：從 by 方往前一步、過河後左右
  const r = rowOf(sq), c = colOf(sq);
  const pr = r - fwd(by);
  if (inBoard(pr, c) && b[sqOf(pr, c)] === P * by) return true;
  if (!ownHalf(r, by)) {
    if (c > 0 && b[sq - 1] === P * by) return true;
    if (c < 8 && b[sq + 1] === P * by) return true;
  }
  // 仕、相不會將軍（仕在九宮裡碰不到對方的帥，相過不了河）
  return false;
}
export const inCheck = (pos, s) => attacked(pos, kingOf(pos, s), -s);

// 產生偽合法走法（還沒檢查走完會不會被將）；capOnly 只要吃子
export function genMoves(pos, out = [], capOnly = false) {
  const b = pos.b, s = pos.turn;
  const add = (from, to) => { const t = b[to]; if (t && side(t) === s) return; if (capOnly && !t) return; out.push(from | (to << 7)); };
  for (let from = 0; from < SQ; from++) {
    const p = b[from]; if (!p || side(p) !== s) continue;
    const t = Math.abs(p), r = rowOf(from), c = colOf(from);
    switch (t) {
      case K: for (const [dr, dc] of ORTH) { const rr = r + dr, cc = c + dc; if (inPalace(rr, cc, s)) add(from, sqOf(rr, cc)); } break;
      case A: for (const [dr, dc] of DIAG) { const rr = r + dr, cc = c + dc; if (inPalace(rr, cc, s)) add(from, sqOf(rr, cc)); } break;
      case B: for (const [dr, dc] of DIAG) { const rr = r + 2 * dr, cc = c + 2 * dc; if (inBoard(rr, cc) && ownHalf(rr, s) && !b[sqOf(r + dr, c + dc)]) add(from, sqOf(rr, cc)); } break;
      case N: for (const [to, leg] of KN_MOVES[from]) if (!b[leg]) add(from, to); break;
      case R: for (const ray of RAYS[from]) for (const to of ray) { if (!b[to]) { if (!capOnly) out.push(from | (to << 7)); continue; } add(from, to); break; } break;
      case C: for (const ray of RAYS[from]) {
        let i = 0;
        for (; i < ray.length; i++) { if (b[ray[i]]) break; if (!capOnly) out.push(from | (ray[i] << 7)); }
        for (i++; i < ray.length; i++) { const q = b[ray[i]]; if (!q) continue; if (side(q) !== s) out.push(from | (ray[i] << 7)); break; }
      } break;
      case P: {
        const rr = r + fwd(s); if (inBoard(rr, c)) add(from, sqOf(rr, c));
        if (!ownHalf(r, s)) { if (c > 0) add(from, from - 1); if (c < 8) add(from, from + 1); }
      } break;
    }
  }
  return out;
}

// 走一步（回傳被吃的子，給 unmake 用）
export function makeMove(pos, m) {
  const from = m & 127, to = m >> 7, b = pos.b;
  const p = b[from], cap = b[to];
  if (cap) { pos.h1 ^= Z1[zi(cap)][to]; pos.h2 ^= Z2[zi(cap)][to]; }
  pos.h1 ^= Z1[zi(p)][from] ^ Z1[zi(p)][to] ^ ZS1; pos.h2 ^= Z2[zi(p)][from] ^ Z2[zi(p)][to] ^ ZS2;
  b[to] = p; b[from] = 0;
  if (p === K) pos.k[0] = to; else if (p === -K) pos.k[1] = to;
  pos.turn = -pos.turn;
  return cap;
}
export function unmakeMove(pos, m, cap) {
  const from = m & 127, to = m >> 7, b = pos.b;
  const p = b[to];
  b[from] = p; b[to] = cap;
  if (p === K) pos.k[0] = from; else if (p === -K) pos.k[1] = from;
  pos.turn = -pos.turn;
  pos.h1 ^= Z1[zi(p)][from] ^ Z1[zi(p)][to] ^ ZS1; pos.h2 ^= Z2[zi(p)][from] ^ Z2[zi(p)][to] ^ ZS2;
  if (cap) { pos.h1 ^= Z1[zi(cap)][to]; pos.h2 ^= Z2[zi(cap)][to]; }
}
// 走完自己的帥（將）會不會被吃
export function legalAfter(pos, m) {
  const s = pos.turn; const cap = makeMove(pos, m);
  const ok = !inCheck(pos, s);
  unmakeMove(pos, m, cap);
  return ok;
}
export function legalMoves(pos) { return genMoves(pos).filter(m => legalAfter(pos, m)); }

export function perft(pos, d) {
  if (d === 0) return 1;
  let n = 0;
  for (const m of genMoves(pos)) {
    const s = pos.turn, cap = makeMove(pos, m);
    if (!inCheck(pos, s)) n += perft(pos, d - 1);
    unmakeMove(pos, m, cap);
  }
  return n;
}

// ===== 中文記譜（例：炮二平五、馬８進７） =====
const CN = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const FW = ['', '１', '２', '３', '４', '５', '６', '７', '８', '９'];
const fileNo = (c, s) => (s === RED ? 9 - c : c + 1);
const num = (n, s) => (s === RED ? CN[n] : FW[n]);
export function notation(board, m) {
  const from = m & 127, to = m >> 7, p = board[from], s = side(p), t = Math.abs(p);
  const r0 = rowOf(from), c0 = colOf(from), r1 = rowOf(to), c1 = colOf(to);
  // 同一直行有同種棋子 → 用前、中、後
  const same = []; for (let r = 0; r < 10; r++) if (board[sqOf(r, c0)] === p) same.push(r);
  let head;
  if (same.length > 1 && t !== A && t !== B) {
    const order = s === RED ? same : same.slice().reverse(); // 由前到後
    const idx = order.indexOf(r0);
    const tag = order.length === 2 ? ['前', '後'][idx] : order.length === 3 ? ['前', '中', '後'][idx] : num(idx + 1, s);
    head = tag + NAME[s][t];
  } else head = NAME[s][t] + num(fileNo(c0, s), s);
  let act, n;
  if (r0 === r1) { act = '平'; n = fileNo(c1, s); }
  else {
    act = (r1 - r0) * fwd(s) > 0 ? '進' : '退';
    n = (t === N || t === B || t === A) ? fileNo(c1, s) : Math.abs(r1 - r0);
  }
  return head + act + num(n, s);
}

// ===== 對局 =====
export const MAX_QUIET = 120;   // 連續 120 手（60 回合）沒吃子 → 和局
export const REASONS = {
  mate: '將死', stalemate: '困斃（無棋可走）', perpetual: '長將違規判負', repeat: '同一局面重複三次', quiet: '60 回合沒有吃子', material: '雙方都沒有進攻棋子', resign: '認輸',
};
const keyOf = pos => pos.h1 + ':' + pos.h2;

export function newGame(turn = RED, board = START) {
  const pos = makePos(board, turn);
  return { pos, board: pos.b, turn, first: turn, history: [], over: false, winner: 0, reason: '', quiet: 0, ply: 0, keys: [keyOf(pos)], check: inCheck(pos, turn) };
}
export function play(g, from, to) {
  if (g.over) throw new Error('這局已經結束了');
  const m = from | (to << 7);
  const p = g.board[from];
  if (!p || side(p) !== g.turn) throw new Error('請選自己的棋子');
  const list = legalMoves(g.pos);
  if (!list.includes(m)) {
    if (genMoves(g.pos).includes(m)) throw new Error(inCheck(g.pos, g.turn) ? '被將軍了！要先解將' : '這樣走會被將軍（或帥將照面）');
    throw new Error('這一步不符合' + pieceName(p) + '的走法');
  }
  const text = notation(g.board, m);
  const cap = makeMove(g.pos, m);
  g.turn = g.pos.turn; g.ply++;
  g.quiet = cap ? 0 : g.quiet + 1;
  const check = inCheck(g.pos, g.turn);
  g.check = check;
  const rec = { from, to, piece: p, captured: cap, check, text, by: -g.turn };
  g.history.push(rec);
  g.keys.push(keyOf(g.pos));
  judge(g);
  return rec;
}
export function judge(g) {
  const pos = g.pos;
  if (!legalMoves(pos).length) { g.over = true; g.winner = -g.turn; g.reason = g.check ? 'mate' : 'stalemate'; return; }
  // 三次重複：如果某一方在這段循環裡每一步都在將軍（長將），他判負；否則和局
  const k = g.keys[g.keys.length - 1];
  const idx = []; g.keys.forEach((x, i) => { if (x === k) idx.push(i); });
  if (idx.length >= 3) {
    const start = idx[idx.length - 3];
    const cyc = g.history.slice(start);                      // 循環裡的每一步
    const chk = s => { const mv = cyc.filter(h => h.by === s); return mv.length > 0 && mv.every(h => h.check); };
    const r = chk(RED), b = chk(BLACK);
    g.over = true;
    if (r && !b) { g.winner = BLACK; g.reason = 'perpetual'; }
    else if (b && !r) { g.winner = RED; g.reason = 'perpetual'; }
    else { g.winner = 0; g.reason = 'repeat'; }
    return;
  }
  if (g.quiet >= MAX_QUIET) { g.over = true; g.winner = 0; g.reason = 'quiet'; return; }
  const attackers = Array.from(g.board).some(p => { const t = Math.abs(p); return t === R || t === N || t === C || t === P; });
  if (!attackers) { g.over = true; g.winner = 0; g.reason = 'material'; }
}
export function replay(first, moves, board = START) {
  const g = newGame(first, board);
  for (const m of moves) play(g, m.from, m.to);
  return g;
}
// 目前這個局面在對局裡出現過幾次（電腦用來避免重複）
export function seenKeys(g) { const c = {}; for (const k of g.keys) c[k] = (c[k] || 0) + 1; return c; }
export { keyOf };
