// 西瓜棋規則引擎（純邏輯，不碰畫面）
// 棋盤：大圓 + 上下左右四個小圓弧 + 中央小圓，共 21 個點、36 條線
// 規則：輪流沿線走一步到相鄰空點；走完後，對方任何一群（相連的同色棋子）沒有空的相鄰點就被吃掉，可一次吃多群
//       自己走進「沒有氣」的位置又沒吃到子 → 不能走（自殺禁手）
//       對方剩 2 子（含）以下就贏；輪到的人無路可走就輸
//       連續 MAX_QUIET 手沒吃子、或同一局面出現第 3 次 → 和局

export const BLACK = 1, WHITE = 2;
export const other = p => 3 - p;
export const MAX_QUIET = 80; // 雙方合計 80 手沒吃子就和局
export const LOSE_AT = 2;    // 剩這麼多顆（或更少）就輸

// ---- 幾何 ----
// 方向：0 南（靠近黑方／畫面下方）、1 東、2 北、3 西；大圓半徑 1
export const R_SMALL = 0.38;   // 四個小圓半徑
export const R_CENTER = 0.31;  // 中央小圓半徑
const DIRS = ['S', 'E', 'N', 'W'];
const DIR_ANG = [-Math.PI / 2, 0, Math.PI / 2, Math.PI]; // 數學座標（x 右、y 上）
const HALF = 2 * Math.asin(R_SMALL / 2); // 小圓與大圓交點相對於中心方向的角度

export const POINTS = []; // {id, name, x, y}
const idx = {};
function addPoint(name, x, y) { idx[name] = POINTS.length; POINTS.push({ id: POINTS.length, name, x, y }); }
addPoint('C', 0, 0);
DIRS.forEach((d, i) => {
  const a = DIR_ANG[i], c = Math.cos(a), s = Math.sin(a);
  addPoint('O' + d, c, s);                                            // 大圓上的外點
  addPoint('A' + d, Math.cos(a - HALF), Math.sin(a - HALF));          // 小圓與大圓交點（逆時針前一側）
  addPoint('B' + d, Math.cos(a + HALF), Math.sin(a + HALF));          // 小圓與大圓交點（逆時針後一側）
  addPoint('I' + d, c * (1 - R_SMALL), s * (1 - R_SMALL));            // 小圓最內側（在十字線上）
  addPoint('K' + d, c * R_CENTER, s * R_CENTER);                      // 中央小圓上的點
});
export const N = POINTS.length; // 21

// 線段：kind = 'big' 大圓弧、'small' 小圓弧、'axis' 直線、'ring' 中央小圓弧
export const EDGES = [];
function edge(a, b, kind) { EDGES.push({ a: idx[a], b: idx[b], kind }); }
DIRS.forEach((d, i) => {
  const nd = DIRS[(i + 1) % 4];
  // 大圓（逆時針）：A d → O d → B d → A 下一方向
  edge('A' + d, 'O' + d, 'big'); edge('O' + d, 'B' + d, 'big'); edge('B' + d, 'A' + nd, 'big');
  // 小圓弧（大圓內那段）：A → I → B
  edge('A' + d, 'I' + d, 'small'); edge('I' + d, 'B' + d, 'small');
  // 十字直線：O → I → K → C
  edge('O' + d, 'I' + d, 'axis'); edge('I' + d, 'K' + d, 'axis'); edge('K' + d, 'C', 'axis');
  // 中央小圓
  edge('K' + d, 'K' + nd, 'ring');
});
export const ADJ = POINTS.map(() => []);
EDGES.forEach(e => { ADJ[e.a].push(e.b); ADJ[e.b].push(e.a); });
export const pointId = name => idx[name];

// 起始：黑在南（下方），白在北（上方）
// 南邊大圓上 5 點（西小圓的下交點、南小圓兩交點、南外點、東小圓的下交點）+ 南小圓內點
const START = {
  [BLACK]: ['OS', 'AS', 'BS', 'IS', 'BW', 'AE'],
  [WHITE]: ['ON', 'AN', 'BN', 'IN', 'BE', 'AW'],
};

export function newGame(first = BLACK) {
  const board = new Array(N).fill(0);
  for (const p of [BLACK, WHITE]) for (const n of START[p]) board[idx[n]] = p;
  const g = { board, turn: first, ply: 0, quiet: 0, history: [], seen: {}, winner: 0, over: false, reason: '' };
  g.seen[posKey(g)] = 1;
  return g;
}

export const posKey = g => g.board.join('') + g.turn;
export const count = (board, p) => { let n = 0; for (const v of board) if (v === p) n++; return n; };

// 找出某點所在的群與它的氣數
export function groupOf(board, at) {
  const color = board[at]; const group = [at]; const seen = new Set([at]); let libs = 0; const libSeen = new Set();
  for (let i = 0; i < group.length; i++) {
    for (const nb of ADJ[group[i]]) {
      if (board[nb] === color && !seen.has(nb)) { seen.add(nb); group.push(nb); }
      else if (board[nb] === 0 && !libSeen.has(nb)) { libSeen.add(nb); libs++; }
    }
  }
  return { group, libs };
}

// 試走：回傳 {board, captured:[點], legal}
export function tryMove(board, from, to) {
  const p = board[from];
  if (!p || board[to] !== 0 || !ADJ[from].includes(to)) return { legal: false };
  const b = board.slice(); b[from] = 0; b[to] = p;
  const opp = other(p); const captured = []; const checked = new Set();
  for (let i = 0; i < N; i++) {
    if (b[i] !== opp || checked.has(i)) continue;
    const { group, libs } = groupOf(b, i);
    group.forEach(x => checked.add(x));
    if (libs === 0) captured.push(...group);
  }
  captured.forEach(x => { b[x] = 0; });
  if (!captured.length && groupOf(b, to).libs === 0) return { legal: false, suicide: true };
  return { legal: true, board: b, captured };
}

export function legalMoves(board, p) {
  const out = [];
  for (let i = 0; i < N; i++) {
    if (board[i] !== p) continue;
    for (const to of ADJ[i]) {
      if (board[to] !== 0) continue;
      const r = tryMove(board, i, to);
      if (r.legal) out.push({ from: i, to, captured: r.captured, board: r.board });
    }
  }
  return out;
}

// 正式下一步（會改動 g），回傳這手的紀錄
export function play(g, from, to) {
  if (g.over) throw new Error('遊戲已結束');
  if (g.board[from] !== g.turn) throw new Error('不是你的棋子');
  const r = tryMove(g.board, from, to);
  if (!r.legal) throw new Error(r.suicide ? '這裡走進去會被自己困死（禁手）' : '不能這樣走');
  const rec = { from, to, by: g.turn, captured: r.captured, prevQuiet: g.quiet };
  g.history.push(rec);
  g.board = r.board; g.ply++;
  g.quiet = r.captured.length ? 0 : g.quiet + 1;
  g.turn = other(g.turn);
  const k = posKey(g); g.seen[k] = (g.seen[k] || 0) + 1;
  checkEnd(g);
  return rec;
}

export function checkEnd(g) {
  for (const p of [BLACK, WHITE]) {
    if (count(g.board, p) <= LOSE_AT) { g.over = true; g.winner = other(p); g.reason = 'few'; return g; }
  }
  if (!legalMoves(g.board, g.turn).length) { g.over = true; g.winner = other(g.turn); g.reason = 'stuck'; return g; }
  if (g.quiet >= MAX_QUIET) { g.over = true; g.winner = 0; g.reason = 'quiet'; return g; }
  if (g.seen[posKey(g)] >= 3) { g.over = true; g.winner = 0; g.reason = 'repeat'; return g; }
  return g;
}

// 悔棋：從頭重下到第 n 手之前
export function replay(first, moves) {
  const g = newGame(first);
  for (const m of moves) play(g, m.from, m.to);
  return g;
}

export const NAMES = { [BLACK]: '黑籽', [WHITE]: '白籽' };
export const REASONS = {
  few: '對方只剩兩顆子',
  stuck: '對方被困住、無路可走',
  quiet: `連續 ${MAX_QUIET} 手都沒吃子，和局`,
  repeat: '同一個局面出現第三次，和局',
  resign: '對方認輸',
};
