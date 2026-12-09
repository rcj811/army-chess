// 電腦玩家：只看自己那一方看得到的資訊（viewFor 之後的畫面），絕不偷看。
// 做法：根據起始位置、有沒有動過、鐵路轉彎、交戰結果，推算每顆暗子可能是什麼；
// 隨機抽出多種「符合目前所有線索」的對方布陣，在每一種裡往下推演，取平均最好的一步。
import {
  CELLS, CAMP, HQ, ROAD, RAIL_LINES, RAIL_ADJ, ON_RAIL, COUNTS, FLAG, MINE, BOMB, ENG, CMDR,
  fight, localRow, randomSetup, PRESETS, validSetup, shuffle, legalActions,
} from './rules.js';

export const LEVELS = {
  easy: { name: '簡單', samples: 3, depth: 1, noise: 4, rand: 0.15 },
  normal: { name: '普通', samples: 6, depth: 2, noise: 1.2, rand: 0.03 },
  hard: { name: '困難', samples: 12, depth: 2, noise: 0.35, rand: 0, threat: true },
  master: { name: '大師', samples: 16, depth: 2, noise: 0.1, rand: 0, threat: true, quiesce: true, ms: 1600 },
};
export const LEVEL_KEYS = Object.keys(LEVELS);
const VAL = [0, 5, 8, 4, 3, 4, 5, 6.5, 8, 10, 13, 17];

// ---------- 布陣 ----------
export function aiSetup(level = 'normal', rnd = Math.random) {
  if (level === 'easy') return randomSetup(rnd);
  let l = PRESETS[Math.floor(rnd() * PRESETS.length)].layout.slice();
  if (rnd() < 0.5) l = mirror(l);
  // 同等級附近的棋稍微交換，讓布陣不會每次都一樣
  const swaps = level === 'normal' ? 6 : 3;
  for (let k = 0; k < swaps * 4; k++) {
    const i = Math.floor(rnd() * 30), j = Math.floor(rnd() * 30);
    if (l[i] < 3 || l[j] < 3 || Math.abs(l[i] - l[j]) > (level === 'normal' ? 3 : 1)) continue;
    const t = l.slice(); [t[i], t[j]] = [t[j], t[i]];
    if (validSetup(t)) l = t;
  }
  return validSetup(l) ? l : randomSetup(rnd);
}
export function mirror(l) { const o = l.slice(); for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) o[r * 5 + c] = l[r * 5 + 4 - c]; return o; }

// ---------- 推算對方暗子 ----------
// 回傳每顆棋可能的棋種（位元遮罩），已知的就只有一種
const ALL = (1 << 12) - 1;
const bit = t => 1 << t;
export function deduce(v, seat) {
  const myC = v.colorOf ? v.colorOf[seat] : null;
  const mask = v.pieces.map(p => (p.t >= 0 ? bit(p.t) : ALL));
  if (v.mode !== 'dark') return mask;
  const enemy = 1 - myC;
  v.pieces.forEach((p, id) => {
    if (p.t >= 0 || p.c !== enemy) return;
    let m = ALL;
    if (!HQ[p.home]) m &= ~bit(FLAG);
    const k = localRow(p.home, enemy);
    if (k < 5) m &= ~bit(MINE);
    if (k === 1) m &= ~bit(BOMB);
    if (p.moved) m &= ~(bit(FLAG) | bit(MINE));
    if (p.eng) m = bit(ENG);
    mask[id] = m;
  });
  // 交戰結果：只要知道其中一方，就能縮小另一方的範圍
  for (const e of v.log) {
    if (e.k !== 'atk') continue;
    const a = v.pieces[e.id], d = v.pieces[e.did];
    if (!a || !d) continue;
    if (a.t >= 0 && d.t < 0) { let m = 0; for (let t = 0; t < 12; t++) if (fight(a.t, t) === e.r) m |= bit(t); mask[e.did] &= m; }
    else if (d.t >= 0 && a.t < 0) { let m = 0; for (let t = BOMB; t < 12; t++) if (fight(t, d.t) === e.r) m |= bit(t); mask[e.id] &= m; }
  }
  return mask;
}
// 抽一種符合所有線索的完整盤面（回傳每顆棋的棋種與顏色）
export function sample(v, seat, mask, rnd) {
  const n = v.pieces.length;
  const t = v.pieces.map(p => p.t), c = v.pieces.map(p => p.c);
  if (v.mode === 'flip') {
    const left = [[...COUNTS], [...COUNTS]];
    v.pieces.forEach(p => { if (p.t >= 0 && p.c >= 0) left[p.c][p.t]--; });
    const pool = []; for (const col of [0, 1]) left[col].forEach((k, ty) => { for (let x = 0; x < k; x++) pool.push([col, ty]); });
    shuffle(pool, rnd);
    let k = 0; for (let id = 0; id < n; id++) if (t[id] < 0) { const [col, ty] = pool[k++] || [0, 4]; c[id] = col; t[id] = ty; }
    return { t, c };
  }
  const enemy = 1 - v.colorOf[seat];
  const unknown = []; const left = [...COUNTS];
  v.pieces.forEach((p, id) => { if (p.c !== enemy) return; if (p.t >= 0) left[p.t]--; else unknown.push(id); });
  for (let tries = 0; tries < 40; tries++) {
    const order = shuffle(unknown.slice(), rnd).sort((a, b) => popcount(mask[a]) - popcount(mask[b]));
    const rem = left.slice(); let ok = true;
    for (const id of order) {
      let tot = 0; for (let ty = 0; ty < 12; ty++) if ((mask[id] & bit(ty)) && rem[ty] > 0) tot += rem[ty];
      if (!tot) { ok = false; break; }
      let x = rnd() * tot;
      for (let ty = 0; ty < 12; ty++) if ((mask[id] & bit(ty)) && rem[ty] > 0) { x -= rem[ty]; if (x < 0) { t[id] = ty; rem[ty]--; break; } }
    }
    if (ok) return { t, c };
  }
  // 線索互相矛盾時（例如紀錄太舊被截掉），退回只照數量亂猜
  const pool = shuffle(left.flatMap((k, ty) => Array(Math.max(0, k)).fill(ty)), rnd);
  // 已經有的明確線索優先
  unknown.forEach(id => { const one = popcount(mask[id]) === 1 ? Math.log2(mask[id]) : -1; t[id] = one >= 0 ? one : (pool.pop() ?? 4); });
  return { t, c };
}
const popcount = m => { let k = 0; while (m) { k += m & 1; m >>= 1; } return k; };

// ---------- 快速推演用的盤面 ----------
function makeSim(v, smp) {
  const n = v.pieces.length;
  const S = {
    flip: v.mode === 'flip', board: Int16Array.from(v.board), t: Int8Array.from(smp.t), c: Int8Array.from(smp.c),
    at: Int16Array.from(v.pieces.map(p => p.at)), up: Uint8Array.from(v.pieces.map(p => (v.mode === 'flip' ? (p.up ? 1 : 0) : 1))),
    colorOf: v.colorOf ? v.colorOf.slice() : null, n, mines: [0, 0],
  };
  for (let id = 0; id < n; id++) if (S.at[id] >= 0 && S.t[id] === MINE) S.mines[S.c[id]]++;
  return S;
}
function canEnter(S, myC, j) {
  const q = S.board[j]; if (q < 0) return 1;
  if (S.c[q] === myC || !S.up[q] || CAMP[j]) return 0;
  if (S.flip && S.t[q] === FLAG && S.mines[S.c[q]] > 0) return 0;
  return 2;
}
function genMoves(S, myC, out) {
  out.length = 0;
  const seen = new Int16Array(CELLS);
  let stamp = 0;
  for (let id = 0; id < S.n; id++) {
    const from = S.at[id];
    if (from < 0 || S.c[id] !== myC || !S.up[id]) continue;
    const ty = S.t[id];
    if (ty === FLAG || ty === MINE || HQ[from]) continue;
    stamp++;
    const push = j => { if (seen[j] !== stamp) { seen[j] = stamp; out.push(from * 64 + j); } };
    for (const j of ROAD[from]) if (canEnter(S, myC, j)) push(j);
    if (!ON_RAIL[from]) continue;
    if (ty === ENG) {
      const vis = new Uint8Array(CELLS); vis[from] = 1; const q = [from];
      while (q.length) {
        const x = q.pop();
        for (const y of RAIL_ADJ[x]) {
          if (vis[y]) continue; vis[y] = 1;
          const e = canEnter(S, myC, y);
          if (e === 1) { push(y); q.push(y); } else if (e === 2) push(y);
        }
      }
    } else {
      for (const L of RAIL_LINES) {
        const k0 = L.indexOf(from); if (k0 < 0) continue;
        for (const dir of [-1, 1]) for (let k = k0 + dir; k >= 0 && k < L.length; k += dir) {
          const j = L[k]; const e = canEnter(S, myC, j);
          if (e) push(j);
          if (S.board[j] >= 0) break;
        }
      }
    }
  }
  return out;
}
// 走一步（會改動 S），回傳還原用的資料；winner：奪旗時是攻方顏色
function doMove(S, mv) {
  const from = mv >> 6, to = mv & 63;
  const id = S.board[from], did = S.board[to];
  const u = { from, to, id, did, r: 'M' };
  if (did < 0) { S.board[from] = -1; S.board[to] = id; S.at[id] = to; return u; }
  const r = fight(S.t[id], S.t[did]); u.r = r;
  if (r === 'A' || r === 'F') { S.board[from] = -1; S.board[to] = id; S.at[id] = to; S.at[did] = -1; if (S.t[did] === MINE) S.mines[S.c[did]]--; }
  else if (r === 'D') { S.board[from] = -1; S.at[id] = -1; if (S.t[id] === MINE) S.mines[S.c[id]]--; }
  else { S.board[from] = -1; S.board[to] = -1; S.at[id] = -1; S.at[did] = -1; if (S.t[did] === MINE) S.mines[S.c[did]]--; }
  if (r === 'F') u.win = S.c[id];
  return u;
}
function undoMove(S, u) {
  const { from, to, id, did, r } = u;
  if (r === 'M') { S.board[to] = -1; S.board[from] = id; S.at[id] = from; return; }
  if (r === 'A' || r === 'F') { if (S.t[did] === MINE) S.mines[S.c[did]]++; }
  else if (r === 'D') { if (S.t[id] === MINE) S.mines[S.c[id]]++; }
  else { if (S.t[did] === MINE) S.mines[S.c[did]]++; }
  S.board[from] = id; S.at[id] = from; S.board[to] = did; S.at[did] = to;
}
function doFlip(S, at, seatIdx) {
  const id = S.board[at]; S.up[id] = 1;
  const u = { flip: id, prevColor: S.colorOf };
  if (!S.colorOf) S.colorOf = seatIdx === 0 ? [S.c[id], 1 - S.c[id]] : [1 - S.c[id], S.c[id]];
  return u;
}
function undoFlip(S, u) { S.up[u.flip] = 0; S.colorOf = u.prevColor; }

// 盤面評分（站在 myC 這一方）
function evaluate(S, myC, ctx) {
  let sc = 0;
  const enemy = 1 - myC;
  let myMov = 0, enMov = 0;
  for (let id = 0; id < S.n; id++) {
    const at = S.at[id]; if (at < 0) continue;
    const ty = S.t[id]; const mine = S.c[id] === myC;
    let v = VAL[ty];
    if (ty === ENG) v += 0.6 * Math.min(3, S.mines[mine ? enemy : myC]);
    if (ty === BOMB) v += 0.15 * ctx.bigLeft[mine ? enemy : myC];
    if (S.flip && !S.up[id]) { sc += (mine ? 1 : -1) * v * 0.9; continue; }
    if (ty >= BOMB) { if (mine) myMov++; else enMov++; }
    if (ty >= BOMB && HQ[at]) v *= halfOfCell(at) === S.c[id] ? 0.35 : 1;   // 走進自己的大本營就再也不能動
    // 位置：往前推進、待在行營、工兵在鐵路
    if (ty >= ENG) {
      const side = S.c[id];
      const adv = localRow(at, side) <= 6 && halfOfCell(at) !== side ? 1 : 0;
      v += adv * (ty >= 8 ? 0.35 : 0.2) + (CAMP[at] ? 0.25 : 0) + (ty === ENG && ON_RAIL[at] ? 0.15 : 0);
      if (adv) v += 0.04 * (7 - distToFlag(at, ctx.flagCell[side === myC ? enemy : myC]));
    }
    sc += mine ? v : -v;
  }
  if (!myMov) sc -= 400; if (!enMov) sc += 400;
  // 壓力：每顆能打的棋，離「打得贏的敵棋」越近越好（雙方都算），讓電腦願意交戰、不會一直原地踱步
  for (let id = 0; id < S.n; id++) {
    const at = S.at[id]; if (at < 0 || !S.up[id]) continue;
    const ty = S.t[id]; if (ty < BOMB || HQ[at]) continue;
    let best = 0;
    for (let j = 0; j < S.n; j++) {
      const bt = S.at[j]; if (bt < 0 || S.c[j] === S.c[id] || !S.up[j] || CAMP[bt]) continue;
      const tj = S.t[j];
      if (ty === BOMB ? tj < 9 : fight(ty, tj) !== 'A') { if (!(tj === FLAG && !(S.flip && S.mines[S.c[j]] > 0))) continue; }
      const d = Math.max(Math.abs((at / 5 | 0) - (bt / 5 | 0)), Math.abs(at % 5 - bt % 5));
      const g = (VAL[tj] + (tj === FLAG ? 25 : 0)) * (6 - Math.min(6, d)) / 6;
      if (g > best) best = g;
    }
    sc += (S.c[id] === myC ? 1 : -1) * 0.05 * best;
  }
  return sc;
}
const halfOfCell = i => (i >= 30 ? 0 : 1);
function distToFlag(at, f) { if (f < 0) return 6; const r = Math.floor(at / 5) - Math.floor(f / 5), c = at % 5 - f % 5; return Math.min(6, Math.max(Math.abs(r), Math.abs(c))); }

// 走完 mv 之後，對方能不能立刻奪旗（大師／困難多看這一步）
function flagThreat(S, side) { const mv = genMoves(S, side, []); for (const m of mv) { const d = S.board[m & 63]; if (d >= 0 && S.t[d] === FLAG) return true; } return false; }

// ---------- 選一步 ----------
export function aiAction(v, seat, level = 'normal', rnd = Math.random) {
  const L = LEVELS[level] || LEVELS.normal;
  if (v.phase === 'setup') return v.setups[seat] && v.setups[seat] !== true ? null : { type: 'setup', layout: aiSetup(level, rnd) };
  const acts = legalActions(v, seat);
  if (!acts.length) return null;
  if (acts.length === 1) return acts[0];
  if (L.rand && rnd() < L.rand) return acts[Math.floor(rnd() * acts.length)];
  // 翻棋開局還沒顏色：隨便翻一顆，但避開會被立刻吃的位置（沒資訊可用，簡單處理）
  const myC = v.colorOf ? v.colorOf[seat] : null;
  const mask = deduce(v, seat);
  const t0 = Date.now();
  const scores = new Map(acts.map(a => [key(a), 0]));
  let used = 0;
  // 翻棋時，對方剩下的大棋數量（給炸彈估價用）
  for (let k = 0; k < L.samples; k++) {
    if (L.ms && k >= 4 && Date.now() - t0 > L.ms) break;
    const smp = sample(v, seat, mask, rnd);
    const S = makeSim(v, smp);
    const ctx = context(S);
    used++;
    for (const a of acts) {
      let val;
      if (a.type === 'flip') {
        const u = doFlip(S, a.at, seat);
        const me = S.colorOf[seat];
        val = L.depth >= 2 ? reply(S, me, ctx, L, true) : evaluate(S, me, ctx);
        undoFlip(S, u);
      } else {
        const u = doMove(S, a.from * 64 + a.to);
        if (u.win != null) val = 10000;
        else val = L.depth >= 2 ? reply(S, myC, ctx, L, false) : evaluate(S, myC, ctx) - (L.threat && flagThreat(S, 1 - myC) ? 3000 : 0);
        undoMove(S, u);
      }
      scores.set(key(a), scores.get(key(a)) + val);
    }
  }
  // 平均後加一點雜訊；避免來回踱步
  const lastMine = [...v.log].reverse().find(e => e.s === seat && e.k === 'mv');
  let best = null, bestV = -Infinity;
  for (const a of acts) {
    let val = scores.get(key(a)) / used + (rnd() - 0.5) * 2 * L.noise;
    if (lastMine && a.type === 'move' && a.from === lastMine.to && a.to === lastMine.from) val -= 0.6;
    if (a.type === 'move' && v.quiet > (v.settings.quietLimit || 60) - 12 && v.board[a.to] >= 0) val += 0.5;   // 快和棋時積極一點
    if (val > bestV) { bestV = val; best = a; }
  }
  return best;
}
const key = a => (a.type === 'flip' ? 'f' + a.at : a.from + '-' + a.to);
function context(S) {
  const flagCell = [-1, -1], bigLeft = [0, 0];
  for (let id = 0; id < S.n; id++) { if (S.at[id] < 0) continue; if (S.t[id] === FLAG) flagCell[S.c[id]] = S.at[id]; if (S.t[id] >= 9) bigLeft[S.c[id]]++; }
  return { flagCell, bigLeft };
}
// 對方回應：取對方最好的一步（翻棋時也考慮「去翻一顆」，用靜態分數代替）
function reply(S, myC, ctx, L, afterFlip) {
  const enemy = myC == null ? null : 1 - myC;
  let worst = evaluate(S, myC, ctx);   // 對方選擇翻棋／不吃子時大約維持現狀
  if (enemy == null) return worst;
  const mv = genMoves(S, enemy, []);
  if (!mv.length && !S.flip) return 5000;
  for (const m of mv) {
    const u = doMove(S, m);
    let val;
    if (u.win != null) val = -10000;
    else { val = evaluate(S, myC, ctx); if (L.quiesce && val < worst + 6) val = Math.max(val, recapture(S, myC, ctx)); }
    undoMove(S, u);
    if (val < worst) worst = val;
    if (worst <= -10000) break;
  }
  // 困難以上：如果我走完後對方下一步能奪旗，前面已算到；再看我自己的旗是不是還會被兩步威脅
  if (L.threat && worst > -10000) {
    if (flagThreat(S, enemy)) worst -= 25;
  }
  void afterFlip;
  return worst;
}
// 大師多看一步：對方走完後，我最好的吃子（只看交戰，不看一般移動）
function recapture(S, myC, ctx) {
  let best = -Infinity;
  const mv = genMoves(S, myC, []);
  for (const m of mv) {
    if (S.board[m & 63] < 0) continue;
    const u = doMove(S, m);
    const val = u.win != null ? 10000 : evaluate(S, myC, ctx);
    undoMove(S, u);
    if (val > best) best = val;
  }
  return best;
}

// 測試用：讓稽核程式能檢查電腦推演用的走法是否和正式規則一致
export const __test = { makeSim, genMoves, doMove, undoMove, doFlip, undoFlip };
