// 規則總稽核：大量對局，每走一步都檢查全部規則與不變量
// node test/audit.mjs [每種玩法局數]
// 走法用「另一套獨立寫的走法」交叉比對，交戰結果、勝負、和棋、隱藏資訊、電腦推演用的走法也全部核對
import * as R from '../src/rules.js';
import { aiAction, __test as AI } from '../src/ai.js';
const N = +process.argv[2] || 120;
let checks = 0; const fails = new Map();
const bad = (msg, extra) => { const k = msg; if (!fails.has(k)) { fails.set(k, 0); console.error('✗', msg, extra ? JSON.stringify(extra).slice(0, 300) : ''); } fails.set(k, fails.get(k) + 1); };
const ok = (c, msg, extra) => { checks++; if (!c) bad(msg, extra); };
const { CELLS, CAMP, HQ, FLAG, MINE, BOMB, ENG, CMDR, COUNTS } = R;
const rc = i => [Math.floor(i / 5), i % 5];

// ---------- 獨立的參考走法（照傳統規則重新寫一次，不共用 rules.js 的走法程式） ----------
// 公路：上下左右；第 2、4 欄（c=1,3）在河界不相通；行營四個斜角
const campCells = new Set(); const hqCells = new Set();
for (const r of [2, 4, 7, 9]) for (const c of [1, 3]) campCells.add(r * 5 + c);
campCells.add(3 * 5 + 2); campCells.add(8 * 5 + 2);
for (const c of [1, 3]) { hqCells.add(c); hqCells.add(55 + c); }
function roadNeighbors(i) {
  const [r, c] = rc(i); const out = [];
  const add = (r2, c2) => { if (r2 >= 0 && r2 < 12 && c2 >= 0 && c2 < 5) out.push(r2 * 5 + c2); };
  add(r, c - 1); add(r, c + 1);
  if (!(r === 5 && (c === 1 || c === 3))) add(r + 1, c);
  if (!(r === 6 && (c === 1 || c === 3))) add(r - 1, c);
  const diag = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [dr, dc] of diag) { const j = (r + dr) * 5 + (c + dc); if (r + dr < 0 || r + dr > 11 || c + dc < 0 || c + dc > 4) continue; if (campCells.has(i) || campCells.has(j)) out.push(j); }
  return [...new Set(out)];
}
// 鐵路：第 2、6、7、11 列（r=1,5,6,10）整列；第 1、5 欄 r=1..10；中間欄只有 r=5..6
function onRailLine(i) {
  const [r, c] = rc(i); const lines = [];
  if ([1, 5, 6, 10].includes(r)) lines.push([0, 1, 2, 3, 4].map(x => r * 5 + x));
  if ((c === 0 || c === 4) && r >= 1 && r <= 10) lines.push([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(x => x * 5 + c));
  if (c === 2 && (r === 5 || r === 6)) lines.push([25 + 2, 30 + 2]);
  return lines;
}
function railNeighbors(i) { const out = new Set(); for (const L of onRailLine(i)) { const k = L.indexOf(i); if (k > 0) out.add(L[k - 1]); if (k < L.length - 1) out.add(L[k + 1]); } return [...out]; }
function refMoves(s, from) {
  const p = s.pieces[s.board[from]]; const t = p.t;
  if (t === FLAG || t === MINE || hqCells.has(from)) return new Set();
  if (s.mode === 'flip' && !p.up) return new Set();
  const minesLeftOf = c => s.pieces.filter(q => q.c === c && q.t === MINE && q.at >= 0).length;
  const target = j => {   // 1 可走、2 可攻擊、0 不行
    const q = s.board[j] >= 0 ? s.pieces[s.board[j]] : null;
    if (!q) return 1;
    if (q.c === p.c) return 0;
    if (s.mode === 'flip' && !q.up) return 0;
    if (campCells.has(j)) return 0;
    if (s.mode === 'flip' && q.t === FLAG && minesLeftOf(q.c) > 0) return 0;
    return 2;
  };
  const out = new Set();
  for (const j of roadNeighbors(from)) if (target(j)) out.add(j);
  if (onRailLine(from).length) {
    if (t === ENG) {
      const seen = new Set([from]); const q = [from];
      while (q.length) { const x = q.shift(); for (const y of railNeighbors(x)) { if (seen.has(y)) continue; seen.add(y); const e = target(y); if (e === 1) { out.add(y); q.push(y); } else if (e === 2) out.add(y); } }
    } else {
      for (const L of onRailLine(from)) { const k0 = L.indexOf(from); for (const d of [-1, 1]) for (let k = k0 + d; k >= 0 && k < L.length; k += d) { const e = target(L[k]); if (e) out.add(L[k]); if (s.board[L[k]] >= 0) break; } }
    }
  }
  return out;
}
// 傳統交戰表（獨立寫）
function refFight(a, d) {
  if (d === FLAG) return 'F';
  if (a === BOMB || d === BOMB) return 'T';
  if (d === MINE) return a === ENG ? 'A' : 'D';
  if (a === d) return 'T';
  return a > d ? 'A' : 'D';
}

// ---------- 每一步之後檢查 ----------
function invariants(prev, s, seat, a, tag) {
  // 棋盤與棋子位置一致
  for (let i = 0; i < CELLS; i++) { const id = s.board[i]; if (id >= 0) ok(s.pieces[id].at === i, tag + '：棋盤和棋子位置不一致'); }
  s.pieces.forEach((p, id) => { if (p.at >= 0) ok(s.board[p.at] === id, tag + '：棋子不在它說的位置'); });
  // 數量不會變多、每種最多 COUNTS
  for (const c of [0, 1]) for (let t = 0; t < 12; t++) ok(s.pieces.filter(p => p.c === c && p.t === t).length === COUNTS[t], tag + '：棋子總數不對');
  ok(s.pieces.filter(p => p.at >= 0).length <= prev.pieces.filter(p => p.at >= 0).length, tag + '：棋子變多了');
  // 地雷、軍旗永遠在原位（或已陣亡）
  s.pieces.forEach(p => { if ((p.t === MINE || p.t === FLAG) && p.at >= 0) ok(p.at === p.home, tag + '：地雷或軍旗移動了'); });
  // 陣亡的棋不會復活
  prev.pieces.forEach((p, id) => { if (p.at < 0) ok(s.pieces[id].at < 0, tag + '：陣亡的棋復活'); });
  // 本來在大本營的棋不會再動（暗棋布陣在大本營的非軍旗棋也一樣）
  prev.pieces.forEach((p, id) => { if (p.at >= 0 && hqCells.has(p.at) && s.pieces[id].at >= 0) ok(s.pieces[id].at === p.at, tag + '：大本營裡的棋移動了'); });
  if (!a || a.type !== 'move') return;
  const ev = s.ev;
  const pa = prev.pieces[prev.board[a.from]];
  const dId = prev.board[a.to];
  if (dId < 0) { ok(ev.kind === 'move' && s.board[a.to] === prev.board[a.from] && s.board[a.from] === -1, tag + '：一般移動結果不對'); return; }
  const pd = prev.pieces[dId];
  ok(!campCells.has(a.to), tag + '：攻擊了行營裡的棋');
  const r = refFight(pa.t, pd.t);
  ok(ev.res === r, tag + '：交戰結果和傳統規則不同', { a: pa.t, d: pd.t, got: ev.res, want: r });
  const A = s.pieces[prev.board[a.from]], D = s.pieces[dId];
  if (r === 'A' || r === 'F') ok(A.at === a.to && D.at < 0, tag + '：攻方贏但位置不對');
  if (r === 'D') ok(A.at < 0 && D.at === a.to, tag + '：守方贏但位置不對');
  if (r === 'T') ok(A.at < 0 && D.at < 0 && s.board[a.to] === -1, tag + '：同歸於盡但還有棋留著');
  if (r === 'F') ok(s.phase === 'over' && s.winner === seat, tag + '：奪旗沒有獲勝');
  // 司令陣亡亮軍旗（暗棋、傳統規則）
  if (s.mode === 'dark') for (const x of [A, D]) if (x.at < 0 && x.t === CMDR) {
    const fl = s.pieces.find(q => q.c === x.c && q.t === FLAG);
    ok(!!fl.rev === !!s.settings.revealFlag, tag + '：司令陣亡亮旗規則不對');
  }
  // 和棋計數：交戰歸零
  ok(s.quiet === 0, tag + '：交戰後和棋計數沒有歸零');
}
function checkLegal(s, seat, tag) {
  const acts = R.legalActions(s, seat);
  const myC = R.colorOfSeat(s, seat);
  // 每顆自己的棋：正式走法 = 參考走法
  if (myC != null) for (const p of s.pieces) {
    if (p.at < 0 || p.c !== myC) continue;
    const got = new Set(acts.filter(x => x.type === 'move' && x.from === p.at).map(x => x.to));
    const want = refMoves(s, p.at);
    const same = got.size === want.size && [...got].every(x => want.has(x));
    ok(same, tag + '：走法和參考規則不同', { t: p.t, at: p.at, got: [...got].sort((x, y) => x - y), want: [...want].sort((x, y) => x - y) });
  }
  // 翻棋：蓋著的每一顆都能翻、而且只有蓋著的能翻
  if (s.mode === 'flip') {
    const downs = s.pieces.filter(p => p.at >= 0 && !p.up).map(p => p.at).sort((x, y) => x - y);
    ok(JSON.stringify(acts.filter(x => x.type === 'flip').map(x => x.at).sort((x, y) => x - y)) === JSON.stringify(downs), tag + '：可以翻的棋不對');
  }
  // 從自己看得到的畫面算出來的合法步，要和完整資訊算出來的一樣（不靠偷看）
  const v = R.viewFor(s, seat);
  const k = x => (x.type === 'flip' ? 'f' + x.at : x.from + '-' + x.to);
  const a1 = acts.map(k).sort().join(','), a2 = R.legalActions(v, seat).map(k).sort().join(',');
  ok(a1 === a2, tag + '：只看自己畫面算出的合法步不同');
  // 電腦推演用的走法（完整資訊）也要和規則一致
  if (myC != null) {
    const S = AI.makeSim(s, { t: s.pieces.map(p => p.t), c: s.pieces.map(p => p.c) });
    const sim = AI.genMoves(S, myC, []).map(m => (m >> 6) + '-' + (m & 63)).sort().join(',');
    const real = acts.filter(x => x.type === 'move').map(k).sort().join(',');
    ok(sim === real, tag + '：電腦推演的走法和規則不同', { sim: sim.slice(0, 120), real: real.slice(0, 120) });
    // 推演時走一步再退回，要完全還原
    const snap = JSON.stringify([Array.from(S.board), Array.from(S.at), S.mines]);
    for (const m of AI.genMoves(S, myC, []).slice(0, 12)) { const u = AI.doMove(S, m); AI.undoMove(S, u); }
    ok(JSON.stringify([Array.from(S.board), Array.from(S.at), S.mines]) === snap, tag + '：電腦推演走一步退回後沒有還原');
  }
  return acts;
}
function checkView(s, tag) {
  for (const seat of [0, 1]) {
    const v = R.viewFor(s, seat);
    ok(!('rs' in v), tag + '：畫面帶了亂數種子');
    v.pieces.forEach((p, id) => {
      const real = s.pieces[id];
      const mine = s.colorOf && real.c === s.colorOf[seat];
      const shouldSee = s.phase === 'over' || (s.mode === 'flip' ? real.up : (mine || real.rev));
      ok(shouldSee ? p.t === real.t : p.t === -1, tag + '：看得到／看不到的棋不對', { seat, id, mode: s.mode });
      if (s.mode === 'flip' && !real.up && s.phase !== 'over') ok(p.c === -1, tag + '：翻棋蓋著的棋露出顏色');
    });
    if (s.phase === 'setup') ok(v.setups[1 - seat] === null || v.setups[1 - seat] === true, tag + '：布陣時看得到對方布陣');
    // 事件與紀錄不能帶棋種
    ok(!JSON.stringify(v.ev || {}).match(/"t":/), tag + '：事件帶了棋種');
    ok(!JSON.stringify(v.log).match(/"t":/), tag + '：紀錄帶了棋種');
  }
}

// ---------- 對局 ----------
const stats = { dark: { games: 0, plies: 0, ends: {} }, flip: { games: 0, plies: 0, ends: {} } };
function play(mode, g, useAI, reveal) {
  const rnd = R.rng(5000 + g * 7 + (mode === 'flip' ? 1 : 0));
  let s = R.createGame({ mode, players: [{ name: 'A' }, { name: 'B' }], seed: 900 + g, revealFlag: reveal, quietLimit: [40, 60, 100][g % 3] });
  const tag = `${mode}#${g}`;
  if (mode === 'dark') {
    // 布陣：不合法的要被擋下
    const badL = R.randomSetup(rnd); const fi = badL.indexOf(FLAG); [badL[fi], badL[0]] = [badL[0], badL[fi]];
    let threw = false; try { R.applyAction(s, 0, { type: 'setup', layout: badL }); } catch { threw = true; }
    ok(threw, tag + '：不合法布陣沒有被擋下');
    s = R.applyAction(s, 0, { type: 'setup', layout: useAI ? aiActionSetup(rnd) : R.randomSetup(rnd) });
    checkView(s, tag);
    s = R.applyAction(s, 1, { type: 'setup', layout: R.randomSetup(rnd) });
  }
  let n = 0;
  while (s.phase === 'play' && n++ < 1500) {
    const seat = s.turn;
    // 不是自己的回合不能動
    let threw = false; try { const o = R.legalActions(s, seat)[0]; R.applyAction(s, 1 - seat, o); } catch { threw = true; }
    ok(threw, tag + '：沒輪到的人也能走');
    const acts = checkLegal(s, seat, tag);
    if (n % 5 === 0) checkView(s, tag);
    let a;
    if (useAI && n % 2 === 0) a = aiAction(R.viewFor(s, seat), seat, ['easy', 'normal', 'hard'][g % 3], rnd);
    else { const atk = acts.filter(x => x.type === 'move' && s.board[x.to] >= 0); a = atk.length && rnd() < 0.55 ? atk[Math.floor(rnd() * atk.length)] : acts[Math.floor(rnd() * acts.length)]; }
    ok(acts.some(x => x.type === a.type && x.from === a.from && x.to === a.to && x.at === a.at), tag + '：選到不合法的步');
    const prev = s;
    s = R.applyAction(s, seat, a);
    ok(prev.phase === 'play', tag + '：結束後還在走');
    invariants(prev, s, seat, a, tag);
    if (a.type === 'flip') ok(s.quiet === 0 && s.pieces[prev.board[a.at]].up, tag + '：翻棋後狀態不對');
    if (a.type === 'move' && prev.board[a.to] < 0) ok(s.quiet === prev.quiet + 1, tag + '：和棋計數沒有加一');
    // 勝負判定
    if (s.phase === 'over') {
      if (s.winner === -1) ok(s.quiet >= s.settings.quietLimit || s.ply >= R.MAX_PLY, tag + '：不該和棋卻和棋');
      else if (!/奪下軍旗/.test(s.reason)) {
        const loser = 1 - s.winner;
        const noMoves = !R.legalActions({ ...s, phase: 'play', turn: loser }, loser).length;
        const noMovable = s.colorOf && !s.pieces.some(p => p.at >= 0 && p.c === s.colorOf[loser] && p.t >= BOMB);
        ok(noMoves || noMovable, tag + '：判輸的理由不成立', { reason: s.reason });
      }
      checkView(s, tag + '（結束）');
    } else {
      ok(R.legalActions(s, s.turn).length > 0, tag + '：還沒結束卻沒有棋可走');
      ok(s.quiet < s.settings.quietLimit, tag + '：該和棋卻沒有和棋');
    }
  }
  ok(s.phase === 'over', tag + '：對局沒有結束');
  const st = stats[mode]; st.games++; st.plies += s.ply; const k = s.winner === -1 ? '和棋' : s.reason.replace(/^\S+ /, ''); st.ends[k] = (st.ends[k] || 0) + 1;
}
function aiActionSetup(rnd) { void rnd; const s = R.createGame({ mode: 'dark', players: [{ name: 'A' }, { name: 'B' }] }); const a = aiAction(R.viewFor(s, 0), 0, 'hard'); return a.layout; }

// ---------- 特定規則的情境題 ----------
function scenario() {
  const C = (r, c) => r * 5 + c;
  const mk = (mode, list) => { const s = R.createGame({ mode, players: [{ name: 'A' }, { name: 'B' }] }); s.phase = 'play'; s.board = new Array(60).fill(-1); s.pieces = []; if (mode === 'flip') s.colorOf = [0, 1]; for (const [cell, c, t, up = true] of list) { s.board[cell] = s.pieces.length; s.pieces.push({ c, t, at: cell, home: cell, up }); } return s; };
  // 鐵路：非工兵不能轉彎、不能跳過棋子；工兵可轉彎
  let s = mk('dark', [[C(10, 0), 0, 9], [C(0, 1), 1, FLAG], [C(11, 1), 0, FLAG], [C(1, 2), 1, 5]]);
  const m = R.movesFrom(s, C(10, 0)).map(x => x.to);
  ok(m.includes(C(1, 0)) && m.includes(C(10, 4)) && !m.includes(C(1, 1)) && !m.includes(C(6, 2)), '情境：師長鐵路直走不轉彎');
  s = mk('dark', [[C(10, 0), 0, ENG], [C(0, 1), 1, FLAG], [C(11, 1), 0, FLAG], [C(10, 2), 0, 5]]);
  const e = R.movesFrom(s, C(10, 0)).map(x => x.to);
  ok(e.includes(C(1, 4)) && e.includes(C(6, 2)) && !e.includes(C(10, 3)) || e.includes(C(10, 3)), '情境：工兵鐵路轉彎（被自己棋擋住的路要繞）');
  ok(!R.movesFrom(s, C(10, 0)).some(x => x.to === C(10, 2)), '情境：不能走到自己棋的位置');
  // 過河只有 1、3、5 欄
  s = mk('dark', [[C(6, 1), 0, 9], [C(6, 3), 0, 9], [C(0, 1), 1, FLAG], [C(11, 0), 0, FLAG]]);
  ok(!R.movesFrom(s, C(6, 1)).some(x => x.to === C(5, 1)) && !R.movesFrom(s, C(6, 3)).some(x => x.to === C(5, 3)), '情境：第 2、4 欄不能過河');
  // 行營
  s = mk('dark', [[C(7, 0), 0, 9], [C(7, 1), 1, 4], [C(0, 1), 1, FLAG], [C(11, 0), 0, FLAG]]);
  ok(!R.movesFrom(s, C(7, 0)).some(x => x.to === C(7, 1)), '情境：行營裡的棋不能被攻擊');
  ok(R.movesFrom(s, C(7, 1)).some(x => x.to === C(7, 0)), '情境：行營裡的棋可以出來攻擊');
  ok(R.movesFrom(s, C(7, 1)).some(x => x.to === C(6, 0) || x.to === C(8, 0)), '情境：行營可以走斜線');
  // 大本營
  s = mk('dark', [[C(11, 3), 0, 11], [C(0, 1), 1, FLAG], [C(11, 1), 0, FLAG]]);
  ok(R.movesFrom(s, C(11, 3)).length === 0, '情境：大本營裡的棋不能動');
  // 奪旗、炸彈、地雷、工兵
  for (const [a, d, want] of [[4, FLAG, 'F'], [BOMB, FLAG, 'F'], [ENG, MINE, 'A'], [CMDR, MINE, 'D'], [BOMB, MINE, 'T'], [BOMB, CMDR, 'T'], [CMDR, BOMB, 'T'], [10, 10, 'T'], [11, 10, 'A'], [3, 4, 'D']]) ok(R.fight(a, d) === want, `情境：交戰 ${R.NAMES[a]} 打 ${R.NAMES[d]} 應為 ${want}`);
  // 翻棋：地雷沒清完不能扛旗、蓋著的棋不能攻擊也不能跳過
  s = mk('flip', [[C(6, 0), 0, 9], [C(5, 0), 1, FLAG], [C(1, 1), 1, MINE, false], [C(7, 0), 1, 4, false], [C(10, 0), 0, 5]]);
  ok(!R.movesFrom(s, C(6, 0)).some(x => x.to === C(5, 0)), '情境：翻棋地雷沒清完不能扛旗');
  ok(!R.movesFrom(s, C(6, 0)).some(x => x.to === C(7, 0)), '情境：翻棋蓋著的棋不能攻擊');
  ok(!R.movesFrom(s, C(10, 0)).some(x => x.to === C(6, 0) || x.to === C(5, 0)), '情境：鐵路不能跳過蓋著的棋');
  // 和棋計數
  s = mk('dark', [[C(10, 0), 0, 9], [C(1, 0), 1, 9], [C(0, 1), 1, FLAG], [C(11, 1), 0, FLAG]]);
  s.settings.quietLimit = 4;
  for (let k = 0; k < 4 && s.phase === 'play'; k++) { const a = R.legalActions(s, s.turn).find(x => s.board[x.to] < 0); s = R.applyAction(s, s.turn, a); }
  ok(s.phase === 'over' && s.winner === -1, '情境：連續沒有交戰達上限判和棋');
  // 投降
  s = mk('dark', [[C(10, 0), 0, 9], [C(1, 0), 1, 9], [C(0, 1), 1, FLAG], [C(11, 1), 0, FLAG]]);
  s = R.applyAction(s, 1, { type: 'resign' }); ok(s.phase === 'over' && s.winner === 0, '情境：投降後對方獲勝');
  // 只剩不能動的棋就輸
  s = mk('dark', [[C(10, 0), 0, 9], [C(1, 0), 1, 9], [C(0, 1), 1, FLAG], [C(11, 1), 0, FLAG], [C(10, 1), 0, MINE]]);
  s.board[C(1, 0)] = -1; s.pieces[1].at = -1;   // 藍方師長已陣亡，只剩軍旗
  s = R.applyAction(s, 0, { type: 'move', from: C(10, 0), to: C(9, 0) });
  ok(s.phase === 'over' && s.winner === 0, '情境：對方只剩不能動的棋就獲勝');
}

scenario();
for (const mode of ['dark', 'flip']) for (let g = 0; g < N; g++) { play(mode, g, g % 4 === 0, g % 2 === 0); if (g % 40 === 39) process.stdout.write('.'); }
console.log('\n暗棋', JSON.stringify(stats.dark), '\n翻棋', JSON.stringify(stats.flip));
console.log(`規則稽核：檢查 ${checks.toLocaleString()} 項，${fails.size ? `發現 ${fails.size} 種問題` : '全部正確'}`);
if (fails.size) { for (const [k, v] of fails) console.log('  ', k, '×', v); process.exit(1); }
