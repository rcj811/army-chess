// 暗棋（台灣玩法）規則：半張象棋盤 4×8，32 顆棋子全部蓋著洗亂
// 棋盤：8 列 × 4 行，格子編號 sq = 列 * 4 + 行（0～31）
// 棋子：正數紅、負數黑；絕對值 1帥 2仕 3相 4俥 5傌 6炮 7兵
// 玩家：A（先手）＝ 1，B（後手）＝ -1。第一個翻出來的棋子是什麼顏色，翻的人就執那個顏色
export const ROWS = 8, COLS = 4, SQ = 32;
export const A = 1, B = -1;
export const RED = 1, BLACK = -1;
export const K = 1, G = 2, E = 3, R = 4, H = 5, C = 6, P = 7;
export const MAX_QUIET = 50;   // 連續 50 步沒翻棋也沒吃子就和局
const NAME = { [RED]: ['', '帥', '仕', '相', '俥', '傌', '炮', '兵'], [BLACK]: ['', '將', '士', '象', '車', '馬', '砲', '卒'] };
export const COLOR_NAME = { [RED]: '紅方', [BLACK]: '黑方' };
export const PLAYER_NAME = { [A]: '先手', [B]: '後手' };
export const COUNT = [0, 1, 2, 2, 2, 2, 2, 5];   // 每種棋子各幾顆
export const colorOf = p => (p > 0 ? RED : p < 0 ? BLACK : 0);
export const pieceName = p => (p ? NAME[colorOf(p)][Math.abs(p)] : '');
export const fullName = p => (p ? (p > 0 ? '紅' : '黑') + pieceName(p) : '');
export const rowOf = s => s >> 2, colOf = s => s & 3;
export const sqOf = (r, c) => r * 4 + c;
export const coord = s => 'ABCD'[colOf(s)] + (rowOf(s) + 1);
export const REASONS = {
  wipe: '吃光對方所有棋子', stuck: '對方無棋可走', quiet: `連續 ${MAX_QUIET} 步沒有翻棋或吃子`,
  resign: '對方認輸', repeat: '同一局面重複三次',
};
const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
export const NEIGHBORS = Array.from({ length: SQ }, (_, s) => DIRS.map(([dr, dc]) => [rowOf(s) + dr, colOf(s) + dc]).filter(([r, c]) => r >= 0 && r < ROWS && c >= 0 && c < COLS).map(([r, c]) => sqOf(r, c)));
// 斜角相鄰（馬可以斜走）
export const DIAGS = Array.from({ length: SQ }, (_, s) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([dr, dc]) => [rowOf(s) + dr, colOf(s) + dc]).filter(([r, c]) => r >= 0 && r < ROWS && c >= 0 && c < COLS).map(([r, c]) => sqOf(r, c)));
export const HSTEPS = NEIGHBORS.map((n, s) => n.concat(DIAGS[s]));
// 炮、車的四條射線（由近到遠）
export const RAYS = Array.from({ length: SQ }, (_, s) => DIRS.map(([dr, dc]) => { const out = []; let r = rowOf(s) + dr, c = colOf(s) + dc; while (r >= 0 && r < ROWS && c >= 0 && c < COLS) { out.push(sqOf(r, c)); r += dr; c += dc; } return out; }));

// 可以吃嗎（不含炮的隔子規則）：大吃小、同級可互吃；兵可以吃帥，帥不能吃兵
export function canEat(att, def) {
  const a = Math.abs(att), d = Math.abs(def);
  if (a === K && d === P) return false;
  if (a === P) return d === P || d === K;
  return a <= d;
}

// 洗牌：用種子決定，房主和客人用同一個種子就會得到同樣的盤面
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function deal(seed) {
  const pcs = [];
  for (const col of [RED, BLACK]) for (let t = 1; t <= 7; t++) for (let i = 0; i < COUNT[t]; i++) pcs.push(col * t);
  const r = rng(seed);
  for (let i = pcs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pcs[i], pcs[j]] = [pcs[j], pcs[i]]; }
  return pcs;
}

export function newGame(seed = (Math.random() * 2 ** 31) | 0) {
  return {
    seed, board: Int8Array.from(deal(seed)), up: new Uint8Array(SQ),
    turn: A, color: { [A]: 0, [B]: 0 }, ply: 0, quiet: 0, history: [], seen: {},
    over: false, winner: 0, reason: '',
  };
}
export const colorOfPlayer = (g, pl) => g.color[pl];
export const playerOfColor = (g, col) => (g.color[A] === col ? A : g.color[B] === col ? B : 0);

// 某一方所有合法的走法：[from, to]；from === to 表示翻棋
// 只看 board/up/顏色，給電腦搜尋用
export function genMoves(board, up, col, out = []) {
  for (let s = 0; s < SQ; s++) {
    const p = board[s];
    if (!p) continue;
    if (!up[s]) { out.push(s, s); continue; }
    if (!col || colorOf(p) !== col) continue;
    const t = Math.abs(p);
    if (t === R) {
      // 車：走只能走一格；吃子時，中間隔著空格（一格以上、路上全空）就能直線飛過去，吃什麼棋都可以
      for (const ray of RAYS[s]) for (let i = 0; i < ray.length; i++) {
        const n = ray[i], q = board[n];
        if (!q) { if (i === 0) out.push(s, n); continue; }
        if (up[n] && colorOf(q) !== col && (i > 0 || canEat(p, q))) out.push(s, n);
        break;
      }
      continue;
    }
    for (const n of NEIGHBORS[s]) {
      const q = board[n];
      if (!q) out.push(s, n);
      else if (t !== C && up[n] && colorOf(q) !== col && canEat(p, q)) out.push(s, n);
    }
    // 馬只有吃子才能斜走一格，斜著吃不看大小，比牠大的也能吃
    if (t === H) for (const n of DIAGS[s]) {
      const q = board[n];
      if (q && up[n] && colorOf(q) !== col) out.push(s, n);
    }
    if (t === C) {
      for (const ray of RAYS[s]) {
        let screen = false;
        for (const n of ray) {
          if (!board[n]) continue;
          if (!screen) { screen = true; continue; }
          if (up[n] && colorOf(board[n]) !== col) out.push(s, n);
          break;
        }
      }
    }
  }
  return out;
}
export function legalMoves(g) {
  const a = genMoves(g.board, g.up, g.color[g.turn]); const out = [];
  for (let i = 0; i < a.length; i += 2) out.push({ from: a[i], to: a[i + 1] });
  return out;
}
const posKey = g => Array.from(g.board, (p, i) => (g.up[i] ? p + 8 : 0)).join(',') + '|' + g.turn;

// 說明為什麼不能這樣走（給玩家看）
export function whyNot(g, from, to) {
  const p = g.board[from], q = g.board[to], col = g.color[g.turn];
  if (!p) return '那裡沒有棋子';
  if (from === to) return g.up[from] ? '這顆已經翻開了' : '';
  if (!g.up[from]) return '蓋著的棋子要先翻開';
  if (colorOf(p) !== col) return `那是對方的${pieceName(p)}`;
  const t = Math.abs(p);
  const adj = NEIGHBORS[from].includes(to);
  if (q && !g.up[to]) return t === C ? '炮只能打翻開的棋子' : '蓋著的棋子不能吃，要先翻開';
  if (q && colorOf(q) === col) return '不能吃自己的棋子';
  if (t === C) {
    if (!q) return adj ? '' : '炮不吃子時只能走一格';
    if (adj) return '炮吃子要隔一顆棋子（翻山打）';
    const ray = RAYS[from].find(rr => rr.includes(to));
    if (!ray) return '炮只能直線打';
    const between = ray.slice(0, ray.indexOf(to)).filter(n => g.board[n]).length;
    return between === 1 ? '' : between === 0 ? '炮吃子中間要剛好隔一顆棋子' : '中間隔了太多顆棋子，炮打不到';
  }
  if (t === R) {
    const ray = RAYS[from].find(rr => rr.includes(to));
    if (!ray) return '車只能直走或橫走';
    if (!q && !adj) return '車走路只能走一格，隔著空格飛過去只能用來吃子';
    if (ray.slice(0, ray.indexOf(to)).some(n => g.board[n])) return '車飛過去的路上被棋子擋住了';
    if (!adj) return '';  } else if (t === H) {
    if (!adj && !DIAGS[from].includes(to)) return '馬每次只能走一格';
    if (!adj) return q ? '' : '馬只有吃子的時候才能斜走';
  } else if (!adj) return '每次只能直走或橫走一格';
  if (!q) return '';
  if (Math.abs(p) === K && Math.abs(q) === P) return `${pieceName(p)}不能吃${pieceName(q)}（兵卒專剋帥將）`;
  if (!canEat(p, q)) return `${pieceName(p)}比${pieceName(q)}小，吃不了`;
  return '';
}

// 走一步（會檢查是否合法），回傳這一步的紀錄
export function play(g, from, to) {
  if (g.over) throw new Error('這局已經結束了');
  const ok = genMoves(g.board, g.up, g.color[g.turn]);
  let legal = false; for (let i = 0; i < ok.length; i += 2) if (ok[i] === from && ok[i + 1] === to) { legal = true; break; }
  if (!legal) throw new Error(whyNot(g, from, to) || '不能這樣走');
  const by = g.turn, p = g.board[from];
  const rec = { by, from, to, piece: p, captured: 0, flip: from === to };
  if (rec.flip) {
    g.up[from] = 1;
    if (!g.color[A]) { g.color[by] = colorOf(p); g.color[-by] = -colorOf(p); rec.assign = true; }
    rec.text = `翻出${fullName(p)}（${coord(from)}）`;
    g.quiet = 0;
  } else {
    const q = g.board[to];
    g.board[to] = p; g.board[from] = 0; g.up[to] = 1; g.up[from] = 0;
    if (q) { rec.captured = q; g.quiet = 0; rec.text = `${fullName(p)}吃${fullName(q)}（${coord(to)}）`; }
    else { g.quiet++; rec.text = `${fullName(p)} ${coord(from)}→${coord(to)}`; }
  }
  g.history.push(rec); g.ply++; g.turn = -by;
  // 勝負
  const oppCol = g.color[g.turn];
  if (oppCol) {
    let left = 0; for (let s = 0; s < SQ; s++) if (colorOf(g.board[s]) === oppCol) left++;
    if (!left) { g.over = true; g.winner = by; g.reason = 'wipe'; return rec; }
  }
  if (!genMoves(g.board, g.up, oppCol).length) { g.over = true; g.winner = by; g.reason = 'stuck'; return rec; }
  if (g.quiet >= MAX_QUIET) { g.over = true; g.winner = 0; g.reason = 'quiet'; return rec; }
  const k = posKey(g); g.seen[k] = (g.seen[k] || 0) + 1;
  if (!rec.flip && !rec.captured && g.seen[k] >= 3) { g.over = true; g.winner = 0; g.reason = 'repeat'; }
  return rec;
}
export function replay(seed, moves) {
  const g = newGame(seed);
  for (const m of moves) play(g, m.from, m.to);
  return g;
}
// 還沒翻開的棋子有哪些（大家都看得到的資訊：總數減掉已翻開和被吃掉的）
export function hiddenPool(g) {
  const pool = {};
  for (const col of [RED, BLACK]) for (let t = 1; t <= 7; t++) pool[col * t] = COUNT[t];
  for (let s = 0; s < SQ; s++) if (g.board[s] && g.up[s]) pool[g.board[s]]--;
  for (const h of g.history) if (h.captured) pool[h.captured]--;
  return pool;
}
// 被吃掉的棋子（某顏色）
export const lostOf = (g, col) => g.history.filter(h => h.captured && colorOf(h.captured) === col).map(h => h.captured);
