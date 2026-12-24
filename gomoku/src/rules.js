// 五子棋規則（純邏輯）：自由規則、連珠禁手規則
export const BLACK = 1, WHITE = -1, N = 15;
export const SIDE_NAME = { [BLACK]: '黑方', [WHITE]: '白方' };
export const RULES = {
  free: { name: '自由規則', desc: '連成五顆或更多就贏，黑白都沒有限制。' },
  renju: { name: '職業禁手', desc: '黑棋不能下三三、四四、長連（六顆以上），白棋沒有限制。' },
};
export const REASONS = { five: '五子連珠', forbid: '黑棋沒有合法的點可下', full: '棋盤下滿了', resign: '認輸' };
export const FORBID_NAME = { overline: '長連禁手', four: '四四禁手', three: '三三禁手' };
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
export const rowOf = s => Math.floor(s / N), colOf = s => s % N, at = (r, c) => r * N + c;
// 座標：橫向 A～O，直向由下往上 1～15（天元是 H8）
export const coord = s => String.fromCharCode(65 + colOf(s)) + (N - rowOf(s));

const cell = (b, r, c) => (r < 0 || c < 0 || r >= N || c >= N ? 9 : b[r * N + c]);
// 通過 s 的這條線上，跟 s 同色連在一起的格子
function run(b, s, [dr, dc]) {
  const v = b[s], out = [s]; let r = rowOf(s) + dr, c = colOf(s) + dc;
  while (cell(b, r, c) === v) { out.push(at(r, c)); r += dr; c += dc; }
  r = rowOf(s) - dr; c = colOf(s) - dc;
  while (cell(b, r, c) === v) { out.unshift(at(r, c)); r -= dr; c -= dc; }
  return out;
}
// 剛下在 s 的這顆有沒有連成五（回傳連線的格子，沒有就是 null）
export function fiveAt(b, s, rule) {
  const exact = rule === 'renju' && b[s] === BLACK;
  for (const d of DIRS) { const l = run(b, s, d); if (exact ? l.length === 5 : l.length >= 5) return l; }
  return null;
}
// 黑子已經放在 s：沿方向 d 再補一顆就剛好五連的空點
function fivePoints(b, s, d) {
  const out = [];
  for (let k = -4; k <= 4; k++) {
    if (!k) continue;
    const r = rowOf(s) + d[0] * k, c = colOf(s) + d[1] * k;
    if (cell(b, r, c) !== 0) continue;
    const e = at(r, c); b[e] = BLACK; const l = run(b, e, d); b[e] = 0;
    if (l.length === 5 && l.includes(s)) out.push({ e, k });
  }
  return out;
}
// 活四：兩端各補一顆都是五連（相距 5 格）；同一線上兩個各自獨立的四算兩個四
const isStraight = p => p.length === 2 && Math.abs(p[0].k - p[1].k) === 5;
function foursIn(b, s, d) { const p = fivePoints(b, s, d); return !p.length ? 0 : p.length === 1 || isStraight(p) ? 1 : 2; }
function threeIn(b, s, d, depth) {
  for (let k = -3; k <= 3; k++) {
    if (!k) continue;
    const r = rowOf(s) + d[0] * k, c = colOf(s) + d[1] * k;
    if (cell(b, r, c) !== 0) continue;
    const e = at(r, c); b[e] = BLACK;
    const ok = isStraight(fivePoints(b, e, d)) && run(b, e, d).includes(s);
    b[e] = 0;
    if (ok && !forbidden(b, e, depth + 1)) return true;   // 補成活四的那一點本身是禁手，就不算活三
  }
  return false;
}
// 黑棋下在 s 是不是禁手（null 不是；否則回傳種類）
export function forbidden(b, s, depth = 0) {
  if (b[s] !== 0) return null;
  b[s] = BLACK;
  try {
    let over = false;
    for (const d of DIRS) { const n = run(b, s, d).length; if (n === 5) return null; if (n > 5) over = true; }   // 五連優先，禁手失效
    if (over) return 'overline';
    let fours = 0; const has = [];
    for (const d of DIRS) { const f = foursIn(b, s, d); fours += f; has.push(f); }
    if (fours >= 2) return 'four';
    if (depth > 5) return null;
    let threes = 0;
    DIRS.forEach((d, i) => { if (!has[i] && threes < 2 && threeIn(b, s, d, depth)) threes++; });
    return threes >= 2 ? 'three' : null;
  } finally { b[s] = 0; }
}
export function forbiddenPoints(b) {
  const out = [];
  for (let s = 0; s < N * N; s++) {
    if (b[s]) continue;
    let near = 0;   // 附近至少要有三顆黑子才可能是禁手，先篩掉大部分空點
    for (const [dr, dc] of DIRS) for (let k = -4; k <= 4; k++) if (k && cell(b, rowOf(s) + dr * k, colOf(s) + dc * k) === BLACK) near++;
    if (near >= 4) { const kind = forbidden(b, s); if (kind) out.push({ sq: s, kind }); }
  }
  return out;
}
export function newGame(rule = 'free') {
  return { board: new Int8Array(N * N), rule: RULES[rule] ? rule : 'free', turn: BLACK, history: [], over: false, winner: null, reason: null, line: null };
}
export function play(g, s) {
  if (g.over) throw new Error('這局已經結束了');
  if (!Number.isInteger(s) || s < 0 || s >= N * N) throw new Error('不在棋盤上');
  if (g.board[s]) throw new Error('這裡已經有棋子了');
  const by = g.turn;
  if (g.rule === 'renju' && by === BLACK) { const k = forbidden(g.board, s); if (k) throw new Error(`${coord(s)} 是${FORBID_NAME[k]}，黑棋不能下`); }
  g.board[s] = by;
  const rec = { sq: s, by, n: g.history.length + 1 };
  g.history.push(rec);
  const line = fiveAt(g.board, s, g.rule);
  if (line) { g.over = true; g.winner = by; g.reason = 'five'; g.line = line; }
  else if (g.history.length === N * N) { g.over = true; g.winner = 0; g.reason = 'full'; }
  g.turn = -by;
  return rec;
}
export function replay(rule, sqs) { const g = newGame(rule); for (const s of sqs) play(g, s); return g; }
