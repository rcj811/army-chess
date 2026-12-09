// 陸軍棋規則引擎（純邏輯，不碰畫面）
// 棋盤 12 列 × 5 欄，格子編號 i = r*5 + c。
// 座位 0（紅方）在下半部 r=6..11，座位 1（藍方）在上半部 r=0..5。
// 玩法：dark 暗棋（各自布陣、看不到對方，系統當裁判）；flip 翻棋（50 顆全部蓋著亂排，輪流翻或走）。

export const ROWS = 12, COLS = 5, CELLS = 60;
// 棋種代號：0 軍旗 1 地雷 2 炸彈 3 工兵 4 排長 5 連長 6 營長 7 團長 8 旅長 9 師長 10 軍長 11 司令
export const FLAG = 0, MINE = 1, BOMB = 2, ENG = 3, CMDR = 11;
export const NAMES = ['軍旗', '地雷', '炸彈', '工兵', '排長', '連長', '營長', '團長', '旅長', '師長', '軍長', '司令'];
export const SHORT = ['旗', '雷', '炸', '工', '排', '連', '營', '團', '旅', '師', '軍', '司'];
export const COUNTS = [1, 3, 2, 3, 3, 3, 2, 2, 2, 2, 1, 1];   // 每方 25 顆
export const COLOR_NAMES = ['紅', '藍'];
export const MODE_NAMES = { dark: '暗棋（裁判制）', flip: '翻棋' };
export const QUIET_LIMIT = 60;    // 連續幾手沒有交戰（翻棋也算）就和棋
export const MAX_PLY = 1200;

export const rc = i => [Math.floor(i / COLS), i % COLS];
export const cellAt = (r, c) => r * COLS + c;
// 某座位自己陣地的第 k 列（1＝最前線…6＝大本營那一列）
export const localToCell = (seat, k, c) => cellAt(seat === 0 ? 5 + k : 6 - k, c);
export const halfOf = i => (Math.floor(i / COLS) >= 6 ? 0 : 1);
export const localRow = (i, seat) => { const r = Math.floor(i / COLS); return seat === 0 ? r - 5 : 6 - r; };

const CAMP_LOCAL = [[2, 1], [2, 3], [3, 2], [4, 1], [4, 3]];
const HQ_LOCAL = [[6, 1], [6, 3]];
export const CAMP = new Array(CELLS).fill(false), HQ = new Array(CELLS).fill(false);
for (const s of [0, 1]) { for (const [k, c] of CAMP_LOCAL) CAMP[localToCell(s, k, c)] = true; for (const [k, c] of HQ_LOCAL) HQ[localToCell(s, k, c)] = true; }

// 公路：上下左右（兩軍之間只有第 1、3、5 欄相通，第 2、4 欄是山），行營另有斜線
export const ROAD = Array.from({ length: CELLS }, () => []);
for (let i = 0; i < CELLS; i++) {
  const [r, c] = rc(i);
  const add = (r2, c2) => { if (r2 >= 0 && r2 < ROWS && c2 >= 0 && c2 < COLS) { const j = cellAt(r2, c2); if (!ROAD[i].includes(j)) ROAD[i].push(j); if (!ROAD[j].includes(i)) ROAD[j].push(i); } };
  if (c + 1 < COLS) add(r, c + 1);
  if (r + 1 < ROWS && !(r === 5 && (c === 1 || c === 3))) add(r + 1, c);
  if (CAMP[i]) for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(r + dr, c + dc);
}
// 鐵路：每條是一串格子，可沿著直走不限格數
export const RAIL_LINES = [
  [1, 0, 1, 4], [5, 0, 5, 4], [6, 0, 6, 4], [10, 0, 10, 4],   // 橫向
  [1, 0, 10, 0], [1, 4, 10, 4], [5, 2, 6, 2],                  // 縱向（中路只連兩軍前線）
].map(([r1, c1, r2, c2]) => { const out = []; for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) out.push(cellAt(r, c)); return out; });
export const ON_RAIL = new Array(CELLS).fill(false);
export const RAIL_ADJ = Array.from({ length: CELLS }, () => []);
for (const L of RAIL_LINES) for (let k = 0; k < L.length; k++) {
  ON_RAIL[L[k]] = true;
  if (k > 0) { RAIL_ADJ[L[k]].push(L[k - 1]); RAIL_ADJ[L[k - 1]].push(L[k]); }
}
// 每一格可以放棋子的位置（不是行營）
export const SETUP_CELLS = [0, 1].map(s => { const out = []; for (let k = 1; k <= 6; k++) for (let c = 0; c < COLS; c++) { const i = localToCell(s, k, c); if (!CAMP[i]) out.push(i); } return out; });

// ---------- 交戰 ----------
// 回傳 'A' 攻方贏（守方移除，攻方進入）、'D' 守方贏（攻方移除）、'T' 同歸於盡、'F' 奪下軍旗
export function fight(a, d) {
  if (d === FLAG) return 'F';
  if (a === BOMB || d === BOMB) return 'T';
  if (d === MINE) return a === ENG ? 'A' : 'D';
  if (a === d) return 'T';
  return a > d ? 'A' : 'D';
}
export const RES_TEXT = { A: '攻方勝', D: '守方勝', T: '同歸於盡', F: '奪下軍旗' };

// ---------- 亂數 ----------
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shuffle(arr, rnd = Math.random) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
export const clone = o => JSON.parse(JSON.stringify(o));

// ---------- 布陣（暗棋） ----------
// layout：長度 30 的陣列，依自己陣地第 1 列（前線）到第 6 列、每列第 1～5 欄的順序；行營位置填 -1
export const LOCAL_CAMP_IDX = new Set(CAMP_LOCAL.map(([k, c]) => (k - 1) * 5 + c));
export const LOCAL_HQ_IDX = new Set(HQ_LOCAL.map(([k, c]) => (k - 1) * 5 + c));
export function setupProblems(layout) {
  const errs = [];
  if (!Array.isArray(layout) || layout.length !== 30) return ['布陣資料不完整'];
  const cnt = new Array(12).fill(0);
  layout.forEach((t, idx) => {
    const k = Math.floor(idx / 5) + 1;
    if (LOCAL_CAMP_IDX.has(idx)) { if (t !== -1 && t != null) errs.push('行營開局必須空著'); return; }
    if (!(t >= 0 && t <= 11)) { errs.push('還有空位沒放棋子'); return; }
    cnt[t]++;
    if (t === FLAG && !LOCAL_HQ_IDX.has(idx)) errs.push('軍旗必須放在大本營');
    if (t === MINE && k < 5) errs.push('地雷只能放在最後兩列');
    if (t === BOMB && k === 1) errs.push('炸彈不能放在第一列（前線）');
  });
  COUNTS.forEach((n, t) => { if (cnt[t] !== n) errs.push(`${NAMES[t]}應該有 ${n} 顆，現在 ${cnt[t]} 顆`); });
  return [...new Set(errs)];
}
export const validSetup = l => setupProblems(l).length === 0;
const bag = () => COUNTS.flatMap((n, t) => Array(n).fill(t));
// 隨機合法布陣
export function randomSetup(rnd = Math.random) {
  for (let tries = 0; tries < 200; tries++) {
    const l = new Array(30).fill(-1);
    const free = []; for (let i = 0; i < 30; i++) if (!LOCAL_CAMP_IDX.has(i)) free.push(i);
    const pieces = shuffle(bag(), rnd).sort((a, b) => rank(a) - rank(b));
    let ok = true;
    for (const t of pieces) {
      const opts = free.filter(i => allowedAt(t, i));
      if (!opts.length) { ok = false; break; }
      const i = opts[Math.floor(rnd() * opts.length)]; l[i] = t; free.splice(free.indexOf(i), 1);
    }
    if (ok && validSetup(l)) return l;
  }
  return PRESETS[0].layout.slice();
  function rank(t) { return t === FLAG ? 0 : t === MINE ? 1 : t === BOMB ? 2 : 3; }
}
export function allowedAt(t, idx) {
  const k = Math.floor(idx / 5) + 1;
  if (LOCAL_CAMP_IDX.has(idx)) return false;
  if (t === FLAG) return LOCAL_HQ_IDX.has(idx);
  if (t === MINE) return k >= 5;
  if (t === BOMB) return k >= 2;
  return true;
}
// 經典布陣（前線在最上面一列）
const P = s => s.trim().split(/\s+/).map(x => (x === '.' ? -1 : SHORT.indexOf(x)));
export const PRESETS = [
  { name: '穩守中路', layout: P(`師 軍 旅 司 團
                                 營 . 炸 . 連
                                 排 工 . 營 排
                                 連 . 炸 . 師
                                 團 雷 工 雷 旅
                                 工 旗 雷 連 排`) },
  { name: '左翼強攻', layout: P(`司 師 連 營 排
                                 軍 . 炸 . 團
                                 旅 營 . 連 工
                                 師 . 團 . 排
                                 炸 雷 雷 工 連
                                 雷 旗 工 旅 排`) },
  { name: '右翼強攻', layout: P(`排 營 連 師 司
                                 團 . 炸 . 軍
                                 工 連 . 營 旅
                                 排 . 團 . 師
                                 連 工 雷 雷 炸
                                 排 旅 工 旗 雷`) },
  { name: '鐵桶陣', layout: P(`連 師 營 旅 排
                               團 . 軍 . 司
                               排 連 . 工 營
                               師 . 團 . 旅
                               工 雷 炸 雷 連
                               雷 旗 炸 工 排`) },
];

// ---------- 建立遊戲 ----------
// players：[{ name, ai?: 'easy'|'normal'|'hard'|'master' }, …] 兩位
export function createGame({ mode = 'dark', players, seed = Date.now(), quietLimit = QUIET_LIMIT, showFights = false, revealFlag = false } = {}) {
  const s = {
    v: 1, gid: (seed >>> 0).toString(36) + Date.now().toString(36), mode, seq: 0, phase: mode === 'dark' ? 'setup' : 'play', turn: 0, ply: 0, quiet: 0,
    players: players.map(p => ({ name: p.name, ai: p.ai || null, ...(p.uid ? { uid: p.uid } : {}) })),
    colorOf: mode === 'dark' ? [0, 1] : null,   // 翻棋：第一次翻開才決定顏色
    setups: [null, null], board: new Array(CELLS).fill(-1), pieces: [],
    settings: { quietLimit, showFights: !!showFights, revealFlag: !!revealFlag },
    ev: null, log: [], winner: null, reason: '', startedAt: Date.now(), rs: seed >>> 0,
  };
  if (mode === 'flip') {
    const r = rng(seed);
    const all = [0, 1].flatMap(c => bag().map(t => ({ c, t })));
    shuffle(all, r);
    const cells = [];
    for (let i = 0; i < CELLS; i++) if (!CAMP[i]) cells.push(i);
    all.forEach((p, id) => { s.pieces.push({ c: p.c, t: p.t, at: cells[id], up: false, home: cells[id] }); s.board[cells[id]] = id; });
  }
  return s;
}

// ---------- 查詢 ----------
export const colorOfSeat = (s, seat) => (s.colorOf ? s.colorOf[seat] : null);
export const seatOfColor = (s, c) => (s.colorOf ? s.colorOf.indexOf(c) : -1);
export const pieceAt = (s, i) => (s.board[i] >= 0 ? s.pieces[s.board[i]] : null);
// 這顆棋目前誰看得到它是什麼
export function visibleTo(s, p, seat) {
  if (s.phase === 'over' || seat === 'all') return true;
  if (s.mode === 'flip') return !!p.up;
  return p.rev || (s.colorOf && p.c === s.colorOf[seat]);
}
const immobile = (s, p) => p.t === FLAG || p.t === MINE || HQ[p.at] || (s.mode === 'flip' && !p.up);

// 某顆棋可以走到哪些格子：[{ to, path, atk }]
export function movesFrom(s, from, typeOverride) {
  const id = s.board[from]; if (id < 0) return [];
  const p = s.pieces[id];
  const t = typeOverride ?? p.t;
  if (t === FLAG || t === MINE || HQ[from] || (s.mode === 'flip' && !p.up)) return [];
  const out = new Map();
  const canEnter = j => {
    const q = s.board[j]; if (q < 0) return 'empty';
    const o = s.pieces[q];
    if (o.c === p.c) return null;
    if (s.mode === 'flip' && !o.up) return null;
    if (CAMP[j]) return null;
    if (s.mode === 'flip' && o.t === FLAG && minesLeft(s, o.c) > 0) return null;
    return 'enemy';
  };
  for (const j of ROAD[from]) { const k = canEnter(j); if (k) out.set(j, { to: j, path: [from, j], atk: k === 'enemy' }); }
  if (ON_RAIL[from]) {
    if (t === ENG) {
      // 工兵：沿鐵路任意轉彎（BFS）
      const prev = new Map([[from, -1]]); const q = [from];
      while (q.length) {
        const x = q.shift();
        for (const y of RAIL_ADJ[x]) {
          if (prev.has(y)) continue;
          const k = canEnter(y);
          if (s.board[y] >= 0) { if (k === 'enemy') { prev.set(y, x); if (!out.has(y) || out.get(y).path.length > 2) out.set(y, { to: y, path: trace(prev, y), atk: true }); } continue; }
          prev.set(y, x); q.push(y);
          if (!out.has(y)) out.set(y, { to: y, path: trace(prev, y), atk: false });
        }
      }
    } else {
      for (const L of RAIL_LINES) {
        const k0 = L.indexOf(from); if (k0 < 0) continue;
        for (const dir of [-1, 1]) {
          for (let k = k0 + dir; k >= 0 && k < L.length; k += dir) {
            const j = L[k]; const e = canEnter(j);
            if (s.board[j] >= 0) { if (e === 'enemy' && !out.has(j)) out.set(j, { to: j, path: L.slice(Math.min(k0, k), Math.max(k0, k) + 1)[dir > 0 ? 'slice' : 'reverse'](), atk: true }); break; }
            if (!out.has(j) || out.get(j).path.length > Math.abs(k - k0) + 1) { const seg = L.slice(Math.min(k0, k), Math.max(k0, k) + 1); out.set(j, { to: j, path: dir > 0 ? seg : seg.reverse(), atk: false }); }
          }
        }
      }
    }
  }
  return [...out.values()];
}
function trace(prev, y) { const out = []; for (let x = y; x !== -1; x = prev.get(x)) out.push(x); return out.reverse(); }
// 還剩幾顆地雷：用「已經陣亡的地雷」來算，蓋著的棋看不到也能算對（翻棋時陣亡的棋一定已經翻開）
export function minesLeft(s, color) { let n = COUNTS[MINE]; for (const p of s.pieces) if (p.c === color && p.t === MINE && p.at < 0) n--; return n; }

// 輪到 seat 時所有合法動作
export function legalActions(s, seat) {
  if (s.phase !== 'play' || s.turn !== seat) return [];
  const out = [];
  const myC = colorOfSeat(s, seat);
  if (s.mode === 'flip') for (const p of s.pieces) if (p.at >= 0 && !p.up) out.push({ type: 'flip', at: p.at });
  if (myC != null) for (const p of s.pieces) {
    if (p.at < 0 || p.c !== myC) continue;
    if (immobile(s, p)) continue;
    for (const m of movesFrom(s, p.at)) out.push({ type: 'move', from: p.at, to: m.to });
  }
  return out;
}
const hasMovable = (s, color) => s.pieces.some(p => p.at >= 0 && p.c === color && p.t >= BOMB);

// ---------- 套用動作（回傳新的狀態） ----------
export function applyAction(s0, seat, a) {
  const s = clone(s0);
  if (!a || !a.type) throw new Error('動作格式錯誤');
  if (s.phase === 'over') throw new Error('遊戲已經結束');
  if (a.type === 'resign') { end(s, 1 - seat, `${s.players[seat].name} 投降`); s.ev = { n: s.seq + 1, kind: 'resign', seat }; s.seq++; return s; }
  if (a.type === 'setup') {
    if (s.phase !== 'setup') throw new Error('現在不是布陣階段');
    const errs = setupProblems(a.layout); if (errs.length) throw new Error(errs[0]);
    s.setups[seat] = a.layout.slice();
    s.ev = { n: s.seq + 1, kind: 'ready', seat };
    if (s.setups[0] && s.setups[1]) startPlay(s);
    s.seq++; return s;
  }
  if (a.type === 'unready') {
    if (s.phase !== 'setup') throw new Error('已經開戰了');
    s.setups[seat] = null; s.seq++; s.ev = { n: s.seq, kind: 'unready', seat }; return s;
  }
  if (s.phase !== 'play') throw new Error('還沒開戰');
  if (s.turn !== seat) throw new Error('還沒輪到你');
  if (a.type === 'flip') {
    const id = s.board[a.at]; const p = id >= 0 ? s.pieces[id] : null;
    if (!p || p.up) throw new Error('這裡沒有蓋著的棋');
    p.up = true;
    if (!s.colorOf) { s.colorOf = seat === 0 ? [p.c, 1 - p.c] : [1 - p.c, p.c]; }
    s.quiet = 0;
    s.ev = { n: s.seq + 1, kind: 'flip', seat, at: a.at, id };
    s.log.push({ k: 'flip', s: seat, at: a.at, id });
  } else if (a.type === 'move') {
    const id = s.board[a.from]; const p = id >= 0 ? s.pieces[id] : null;
    if (!p || p.c !== colorOfSeat(s, seat)) throw new Error('那不是你的棋');
    if (immobile(s, p)) throw new Error('這顆棋不能移動');
    const m = movesFrom(s, a.from).find(x => x.to === a.to);
    if (!m) throw new Error('不能走到那裡');
    p.moved = true;
    // 鐵路上轉了彎，對方就知道它是工兵
    if (p.t === ENG && m.path.length > 2 && !collinear(m.path)) p.eng = true;
    const ev = { n: s.seq + 1, kind: 'move', seat, from: a.from, to: a.to, path: m.path, id };
    const did = s.board[a.to];
    if (did >= 0) {
      const d = s.pieces[did];
      const r = fight(p.t, d.t);
      ev.kind = 'attack'; ev.did = did; ev.res = r;
      s.quiet = 0;
      if (s.settings.showFights || s.mode === 'flip') { p.rev = true; d.rev = true; }
      if (r === 'F') { s.board[a.from] = -1; d.at = -1; d.dead = s.ply; p.at = a.to; s.board[a.to] = id; }
      else if (r === 'A') { s.board[a.from] = -1; d.at = -1; d.dead = s.ply; p.at = a.to; s.board[a.to] = id; }
      else if (r === 'D') { s.board[a.from] = -1; p.at = -1; p.dead = s.ply; }
      else { s.board[a.from] = -1; s.board[a.to] = -1; p.at = -1; d.at = -1; p.dead = d.dead = s.ply; }
      // 司令陣亡亮出軍旗（傳統規則，房間可選；預設不亮，對方永遠看不出軍旗在哪）
      if (s.settings.revealFlag) for (const x of [p, d]) if (x.at < 0 && x.t === CMDR && s.mode === 'dark') { const fl = s.pieces.find(q => q.c === x.c && q.t === FLAG); if (fl) fl.rev = true; ev.flagShown = (ev.flagShown || []).concat(x.c); }
      s.log.push({ k: 'atk', s: seat, from: a.from, to: a.to, id, did, r });
      if (r === 'F') { s.ev = ev; s.ply++; s.seq++; end(s, seat, `${s.players[seat].name} 奪下軍旗`); return s; }
    } else {
      s.board[a.from] = -1; s.board[a.to] = id; p.at = a.to; s.quiet++;
      s.log.push({ k: 'mv', s: seat, from: a.from, to: a.to, id });
    }
    s.ev = ev;
  } else throw new Error('不認識的動作');
  // 紀錄太長時只丟掉最舊的「單純移動」，交戰與翻棋都留著（電腦推算敵情要用）
  if (s.log.length > 300) { const k = s.log.findIndex(x => x.k === 'mv'); if (k >= 0) s.log.splice(k, 1); }
  s.ply++; s.seq++;
  s.turn = 1 - seat;
  checkEnd(s);
  return s;
}
function collinear(path) { return RAIL_LINES.some(L => path.every(x => L.includes(x))); }
function startPlay(s) {
  s.pieces = []; s.board = new Array(CELLS).fill(-1);
  for (const seat of [0, 1]) s.setups[seat].forEach((t, idx) => {
    if (t < 0) return;
    const cell = localToCell(seat, Math.floor(idx / 5) + 1, idx % 5);
    const id = s.pieces.length; s.pieces.push({ c: seat, t, at: cell, home: cell }); s.board[cell] = id;
  });
  s.phase = 'play'; s.turn = 0; s.startedPlay = Date.now();
}
function checkEnd(s) {
  if (s.phase !== 'play') return;
  const seat = s.turn;
  if (s.colorOf) {
    for (const x of [seat, 1 - seat]) if (!hasMovable(s, s.colorOf[x])) { end(s, 1 - x, `${s.players[x].name} 已經沒有可以移動的棋子`); return; }
  }
  if (!legalActions(s, seat).length) { end(s, 1 - seat, `${s.players[seat].name} 無棋可走`); return; }
  if (s.quiet >= (s.settings.quietLimit || QUIET_LIMIT)) { end(s, -1, `連續 ${s.settings.quietLimit || QUIET_LIMIT} 手沒有交戰，和棋`); return; }
  if (s.ply >= MAX_PLY) end(s, -1, '下太久了，判和棋');
}
function end(s, winner, reason) { s.phase = 'over'; s.winner = winner; s.reason = reason; s.endedAt = Date.now(); }

// ---------- 給某位玩家看的畫面（藏起看不到的資訊） ----------
// seat：0、1，或 'all'（觀戰全明）
export function viewFor(s, seat) {
  if (seat === 'all') return s;
  const v = clone(s);
  v.viewer = seat;
  v.setups = v.setups.map((l, i) => (i === seat ? l : l ? true : null));
  v.pieces.forEach(p => { if (!visibleTo(s, p, seat)) { p.t = -1; if (s.mode === 'flip') p.c = -1; } });
  delete v.rs;
  return v;
}
// 計算剩下的兵力（給畫面顯示：已知陣亡的、剩下未知的）
export function forces(v, color) {
  const alive = new Array(12).fill(0), dead = new Array(12).fill(0); let unknownDead = 0, unknownAlive = 0;
  for (const p of v.pieces) {
    if (p.c !== color) continue;
    if (p.t < 0) { if (p.at >= 0) unknownAlive++; else unknownDead++; continue; }
    (p.at >= 0 ? alive : dead)[p.t]++;
  }
  return { alive, dead, unknownDead, unknownAlive };
}
