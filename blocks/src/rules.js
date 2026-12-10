// 方塊領地：規則引擎（純邏輯，瀏覽器、背景執行緒、Node 測試共用）
// 玩法：21 種 1～5 格方塊，同色只能「角碰角」、不能「邊碰邊」，第一塊要蓋住起點。
// 兩人：14×14（另有 17、20），起點 (4,4)、(9,9)；四人：20×20（另有 24、28），起點在四個角。
// 計分：放上去的格數；21 塊全放完 +15，最後一塊是單格再 +5。

export const PIECES = [
  ['單格', [[0, 0]]],
  ['雙格', [[0, 0], [1, 0]]],
  ['直三', [[0, 0], [1, 0], [2, 0]]],
  ['角三', [[0, 0], [1, 0], [0, 1]]],
  ['直四', [[0, 0], [1, 0], [2, 0], [3, 0]]],
  ['L 四', [[0, 0], [0, 1], [0, 2], [1, 2]]],
  ['T 四', [[0, 0], [1, 0], [2, 0], [1, 1]]],
  ['田四', [[0, 0], [1, 0], [0, 1], [1, 1]]],
  ['S 四', [[1, 0], [2, 0], [0, 1], [1, 1]]],
  ['直五', [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]]],
  ['L 五', [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3]]],
  ['Y 五', [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1]]],
  ['N 五', [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1]]],
  ['P 五', [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2]]],
  ['U 五', [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]]],
  ['V 五', [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]]],
  ['T 五', [[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]]],
  ['W 五', [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]]],
  ['Z 五', [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2]]],
  ['F 五', [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]]],
  ['十五', [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]],
].map(([name, cells], id) => ({ id, name, cells, size: cells.length }));
export const NP = PIECES.length;           // 21
export const TOTAL = PIECES.reduce((s, p) => s + p.size, 0);   // 89

// 8 種變換：t = 翻面×4 + 旋轉次數
function transform(cells, t) {
  return cells.map(([x, y]) => {
    if (t >> 2) x = -x;
    for (let r = 0; r < (t & 3); r++) [x, y] = [-y, x];
    return [x, y];
  });
}
function normalize(cells) {
  const mx = Math.min(...cells.map(c => c[0])), my = Math.min(...cells.map(c => c[1]));
  return cells.map(([x, y]) => [x - mx, y - my]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
}
// ORIENTS[p] = 不重複的擺法；TMAP[p][t] = 第 t 種變換對應的擺法編號
export const ORIENTS = [], TMAP = [];
for (const p of PIECES) {
  const list = [], map = [];
  for (let t = 0; t < 8; t++) {
    const c = normalize(transform(p.cells, t)), key = JSON.stringify(c);
    let k = list.findIndex(o => o.key === key);
    if (k < 0) { k = list.length; list.push({ key, cells: c, w: Math.max(...c.map(q => q[0])) + 1, h: Math.max(...c.map(q => q[1])) + 1 }); }
    map.push(k);
  }
  ORIENTS.push(list); TMAP.push(map);
}

export const SETUPS = {
  2: { n: 14, starts: [[4, 4], [9, 9]], names: ['藍方', '橘方'], colors: ['#3d8bff', '#ff9a1f'] },
  4: { n: 20, starts: [[0, 0], [19, 0], [19, 19], [0, 19]], names: ['藍方', '黃方', '紅方', '綠方'], colors: ['#3d8bff', '#ffd02a', '#ff4d5e', '#2fd36b'] },
};
// 棋盤尺寸：標準／大／超大
export const SIZES = { 2: [14, 17, 20], 4: [20, 24, 28] };
export const SIZE_NAMES = ['標準', '大', '超大'];
function startsFor(np, n) {
  if (np === 4) return [[0, 0], [n - 1, 0], [n - 1, n - 1], [0, n - 1]];
  const k = Math.round((n - 1) * 4 / 13);   // 14 格時在 (4,4)、(9,9)，放大後等比例往外
  return [[k, k], [n - 1 - k, n - 1 - k]];
}
export const REASONS = { end: '大家都放不下了', resign: '對手認輸' };

// 招式編碼：from = 方塊×8 + 擺法，to = 左上角格子 y×n + x
export const enc = (p, k) => p * 8 + k;
export const dec = from => [from >> 3, from & 7];

export function newGame(np = 2, n = SETUPS[np].n) {
  if (!SIZES[np].includes(+n)) n = SETUPS[np].n;
  n = +n;
  return {
    np, n, starts: startsFor(np, n), board: new Uint8Array(n * n),
    turn: 1, left: Array.from({ length: np + 1 }, () => new Array(NP).fill(true)),
    placed: new Array(np + 1).fill(0), lastSize: new Array(np + 1).fill(0), done: new Array(np + 1).fill(false),
    history: [], over: false, winner: null, reason: null,
  };
}
export function cellsOf(g, from, to) {
  const [p, k] = dec(from), o = ORIENTS[p] && ORIENTS[p][k];
  if (!o) return null;
  const x0 = to % g.n, y0 = (to / g.n) | 0, out = [];
  for (const [x, y] of o.cells) {
    const X = x0 + x, Y = y0 + y;
    if (X < 0 || Y < 0 || X >= g.n || Y >= g.n) return null;
    out.push(Y * g.n + X);
  }
  return out;
}
// 這幾格能不能讓 c 放下？
export function canPlace(g, c, xs, ys) {
  const n = g.n, b = g.board, first = g.placed[c] === 0;
  let corner = false;
  const [sx, sy] = g.starts[c - 1];
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i], y = ys[i];
    if (x < 0 || y < 0 || x >= n || y >= n || b[y * n + x]) return false;
    if ((x > 0 && b[y * n + x - 1] === c) || (x < n - 1 && b[y * n + x + 1] === c) || (y > 0 && b[(y - 1) * n + x] === c) || (y < n - 1 && b[(y + 1) * n + x] === c)) return false;
    if (first) { if (x === sx && y === sy) corner = true; }
    else if (!corner && ((x > 0 && y > 0 && b[(y - 1) * n + x - 1] === c) || (x < n - 1 && y > 0 && b[(y - 1) * n + x + 1] === c) || (x > 0 && y < n - 1 && b[(y + 1) * n + x - 1] === c) || (x < n - 1 && y < n - 1 && b[(y + 1) * n + x + 1] === c))) corner = true;
  }
  return corner;
}
export function isLegal(g, c, from, to) {
  const [p, k] = dec(from);
  if (!g.left[c] || !g.left[c][p] || !ORIENTS[p] || !ORIENTS[p][k]) return false;
  const o = ORIENTS[p][k], x0 = to % g.n, y0 = (to / g.n) | 0;
  return canPlace(g, c, o.cells.map(q => q[0] + x0), o.cells.map(q => q[1] + y0));
}
// 為什麼不能放？回傳 { ok, reason, bad: [有問題的格子], text }
export function explain(g, c, from, to) {
  const [p, k] = dec(from), n = g.n;
  if (!g.left[c] || !g.left[c][p]) return { ok: false, reason: 'used', bad: [], text: '這塊已經用過了' };
  const o = ORIENTS[p][k], x0 = to % n, y0 = (to / n) | 0, b = g.board, first = g.placed[c] === 0;
  const occ = [], edge = new Set(); let corner = false, star = false;
  const [sx, sy] = g.starts[c - 1];
  for (const [dx, dy] of o.cells) {
    const x = x0 + dx, y = y0 + dy, i = y * n + x;
    if (x < 0 || y < 0 || x >= n || y >= n) return { ok: false, reason: 'off', bad: [], text: '超出棋盤了' };
    if (b[i]) occ.push(i);
    for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + ex, Y = y + ey; if (X >= 0 && Y >= 0 && X < n && Y < n && b[Y * n + X] === c) edge.add(Y * n + X); }
    for (const [ex, ey] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + ex, Y = y + ey; if (X >= 0 && Y >= 0 && X < n && Y < n && b[Y * n + X] === c) corner = true; }
    if (x === sx && y === sy) star = true;
  }
  if (occ.length) return { ok: false, reason: 'occupied', bad: occ, text: '紅框的格子已經有方塊了' };
  if (edge.size) return { ok: false, reason: 'edge', bad: [...edge], text: '碰到紅框那格：同色不能「邊碰邊」，只能角碰角' };
  if (first && !star) return { ok: false, reason: 'start', bad: [sy * n + sx], text: '第一塊要蓋住你的 ★ 起點' };
  if (!first && !corner) return { ok: false, reason: 'corner', bad: [], text: '要跟自己的方塊「角碰角」接上（發光小點的位置）' };
  return { ok: true, reason: '', bad: [], text: '' };
}
// c 可以接著長出去的「角」：空格、斜對角有自己的格、上下左右沒有自己的格
export function anchors(g, c) {
  const n = g.n, b = g.board, out = [];
  if (g.placed[c] === 0) { const [x, y] = g.starts[c - 1]; if (!b[y * n + x]) out.push(y * n + x); return out; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x; if (b[i]) continue;
    if ((x > 0 && b[i - 1] === c) || (x < n - 1 && b[i + 1] === c) || (y > 0 && b[i - n] === c) || (y < n - 1 && b[i + n] === c)) continue;
    if ((x > 0 && y > 0 && b[i - n - 1] === c) || (x < n - 1 && y > 0 && b[i - n + 1] === c) || (x > 0 && y < n - 1 && b[i + n - 1] === c) || (x < n - 1 && y < n - 1 && b[i + n + 1] === c)) out.push(i);
  }
  return out;
}
// 所有合法招式 [[from, to], ...]；limit=1 就只看有沒有
export function genMoves(g, c = g.turn, limit = Infinity, onlyPiece = -1) {
  const out = [], seen = new Set(), n = g.n, xs = [0, 0, 0, 0, 0], ys = [0, 0, 0, 0, 0];
  const A = anchors(g, c);
  for (const a of A) {
    const ax = a % n, ay = (a / n) | 0;
    for (let p = NP - 1; p >= 0; p--) {
      if (!g.left[c][p] || (onlyPiece >= 0 && p !== onlyPiece)) continue;
      const os = ORIENTS[p];
      for (let k = 0; k < os.length; k++) {
        const cells = os[k].cells, L = cells.length;
        for (let j = 0; j < L; j++) {
          const ox = ax - cells[j][0], oy = ay - cells[j][1];
          if (ox < 0 || oy < 0 || ox + os[k].w > n || oy + os[k].h > n) continue;
          const key = ((p * 8 + k) * n + oy) * n + ox;
          if (seen.has(key)) continue;
          seen.add(key);
          xs.length = ys.length = L;
          for (let q = 0; q < L; q++) { xs[q] = cells[q][0] + ox; ys[q] = cells[q][1] + oy; }
          if (canPlace(g, c, xs, ys)) { out.push([p * 8 + k, oy * n + ox]); if (out.length >= limit) return out; }
        }
      }
    }
  }
  return out;
}
export const hasMove = (g, c) => !g.done[c] && genMoves(g, c, 1).length > 0;

export function score(g, c) {
  let s = 0;
  for (let p = 0; p < NP; p++) if (!g.left[c][p]) s += PIECES[p].size;
  if (g.placed[c] === NP) s += g.lastSize[c] === 1 ? 20 : 15;
  return s;
}
export const leftSquares = (g, c) => PIECES.reduce((s, p) => s + (g.left[c][p.id] ? p.size : 0), 0);
export function ranking(g) {
  const r = []; for (let c = 1; c <= g.np; c++) r.push({ c, score: score(g, c), left: leftSquares(g, c) });
  return r.sort((a, b) => b.score - a.score);
}

// 下一步；不合法會丟出錯誤。回傳 { cells, passed: [跳過的顏色] }
export function play(g, from, to) {
  if (g.over) throw new Error('已經結束了');
  const c = g.turn;
  from = +from; to = +to;
  if (!isLegal(g, c, from, to)) throw new Error('這裡不能放');
  const [p] = dec(from), cells = cellsOf(g, from, to);
  for (const i of cells) g.board[i] = c;
  g.left[c][p] = false; g.placed[c]++; g.lastSize[c] = PIECES[p].size;
  g.history.push({ from, to, c, cells });
  if (g.placed[c] === NP) g.done[c] = true;
  const passed = advance(g);
  g.history[g.history.length - 1].passed = passed;
  return { cells, passed };
}
// 換下一個還能下的人；都不能下就結束
function advance(g) {
  const passed = [];
  for (let s = 1; s <= g.np; s++) {
    const c = ((g.turn - 1 + s) % g.np) + 1;
    if (!g.done[c] && !hasMove(g, c)) { g.done[c] = true; if (g.placed[c] < NP) passed.push(c); }
    if (!g.done[c]) { g.turn = c; return passed; }
  }
  g.over = true; g.reason = 'end';
  const r = ranking(g);
  g.winner = r.length > 1 && r[0].score === r[1].score ? 0 : r[0].c;
  return passed;
}
export function replay(np, moves, n) {
  const g = newGame(np, n);
  for (const m of moves) play(g, m.from ?? m[0], m.to ?? m[1]);
  return g;
}
export function clone(g) {
  return { ...g, board: g.board.slice(), left: g.left.map(a => a.slice()), placed: g.placed.slice(), lastSize: g.lastSize.slice(), done: g.done.slice(), history: g.history.slice() };
}
