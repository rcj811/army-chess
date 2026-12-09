// 規則單元測試
import * as R from '../src/rules.js';
let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.error('✗', msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}：得到 ${JSON.stringify(a)}，應為 ${JSON.stringify(b)}`);
const C = (r, c) => R.cellAt(r, c);

// 盤面
eq(R.SETUP_CELLS[0].length, 25, '紅方可布陣格數');
eq(R.SETUP_CELLS[1].length, 25, '藍方可布陣格數');
eq(R.CAMP.filter(Boolean).length, 10, '行營數');
eq(R.HQ.filter(Boolean).length, 4, '大本營數');
ok(R.CAMP[C(7, 1)] && R.CAMP[C(8, 2)] && R.CAMP[C(9, 3)], '紅方行營位置');
ok(R.HQ[C(11, 1)] && R.HQ[C(0, 3)], '大本營位置');
for (let i = 0; i < 60; i++) for (const j of R.ROAD[i]) ok(R.ROAD[j].includes(i), `公路雙向 ${i}-${j}`);
ok(!R.ROAD[C(5, 1)].includes(C(6, 1)) && !R.ROAD[C(5, 3)].includes(C(6, 3)), '第 2、4 欄是山，不能過河');
ok(R.ROAD[C(5, 2)].includes(C(6, 2)) && R.ROAD[C(5, 0)].includes(C(6, 0)), '第 1、3、5 欄可過河');
ok(R.ROAD[C(8, 2)].includes(C(7, 1)) && R.ROAD[C(8, 2)].includes(C(9, 3)), '行營斜線');
ok(!R.ROAD[C(6, 0)].includes(C(7, 1)) || R.CAMP[C(7, 1)], '一般格不能斜走（除了行營）');
ok(!R.ROAD[C(10, 0)].includes(C(11, 1)), '大本營沒有斜線');
ok(R.ON_RAIL[C(6, 2)] && R.ON_RAIL[C(10, 3)] && R.ON_RAIL[C(8, 0)] && !R.ON_RAIL[C(8, 2)] && !R.ON_RAIL[C(11, 0)], '鐵路位置');

// 交戰
eq(R.fight(11, 10), 'A', '司令吃軍長'); eq(R.fight(5, 9), 'D', '連長撞師長'); eq(R.fight(7, 7), 'T', '同級同歸於盡');
eq(R.fight(11, 2), 'T', '司令撞炸彈'); eq(R.fight(2, 0), 'F', '炸彈撞軍旗也算奪旗'); eq(R.fight(3, 1), 'A', '工兵挖雷');
eq(R.fight(11, 1), 'D', '司令撞雷'); eq(R.fight(2, 1), 'T', '炸彈炸雷'); eq(R.fight(3, 0), 'F', '奪旗');

// 布陣
for (const p of R.PRESETS) eq(R.setupProblems(p.layout), [], '經典布陣合法：' + p.name);
for (let k = 0; k < 300; k++) { const l = R.randomSetup(); ok(R.validSetup(l), '隨機布陣合法 ' + R.setupProblems(l).join(',')); }
{ const l = R.PRESETS[0].layout.slice(); const fi = l.indexOf(0), xi = 0; [l[fi], l[xi]] = [l[xi], l[fi]]; ok(R.setupProblems(l).includes('軍旗必須放在大本營'), '軍旗不在大本營要擋'); }
{ const l = R.PRESETS[0].layout.slice(); const bi = l.indexOf(2); const ti = 0; [l[bi], l[ti]] = [l[ti], l[bi]]; ok(R.setupProblems(l).some(e => e.includes('炸彈')), '炸彈放前線要擋'); }
{ const l = R.PRESETS[0].layout.slice(); const mi = l.indexOf(1); const ti = 5; [l[mi], l[ti]] = [l[ti], l[mi]]; ok(R.setupProblems(l).some(e => e.includes('地雷')), '地雷放前面要擋'); }

// 走法：自己擺一個盤面
function custom(list) { // list: [cell, color, type]
  const s = R.createGame({ mode: 'dark', players: [{ name: 'A' }, { name: 'B' }] });
  s.phase = 'play'; s.board = new Array(60).fill(-1); s.pieces = [];
  for (const [cell, c, t] of list) { s.board[cell] = s.pieces.length; s.pieces.push({ c, t, at: cell, home: cell }); }
  return s;
}
{
  const s = custom([[C(10, 0), 0, 11], [C(1, 4), 1, 0], [C(0, 1), 1, 0], [C(0, 3), 1, 4]]);
  const to = R.movesFrom(s, C(10, 0)).map(m => m.to).sort((a, b) => a - b);
  ok(to.includes(C(1, 0)) && to.includes(C(10, 4)) && to.includes(C(11, 0)) && to.includes(C(9, 1)) && !to.includes(C(6, 1)), '司令沿鐵路直走，不轉彎（9,1 是行營斜線）');
  ok(!to.includes(C(6, 2)), '一般棋在鐵路不能轉彎到 6,2');
}
{
  const s = custom([[C(10, 0), 0, 3], [C(0, 1), 1, 0], [C(6, 3), 1, 5]]);
  const ms = R.movesFrom(s, C(10, 0)); const to = ms.map(m => m.to);
  ok(to.includes(C(6, 2)) && to.includes(C(5, 2)) && to.includes(C(1, 3)), '工兵在鐵路可轉彎');
  ok(to.includes(C(6, 3)) && ms.find(m => m.to === C(6, 3)).atk, '工兵可沿鐵路攻擊敵棋');
  ok(R.movesFrom(s, C(10, 0)).find(m => m.to === C(6, 4)).path.includes(C(10, 4)), '工兵不能穿過敵棋（要繞右邊）');
}
{
  const s = custom([[C(6, 1), 0, 9], [C(5, 1), 1, 5], [C(0, 1), 1, 0], [C(11, 1), 0, 0]]);
  ok(!R.movesFrom(s, C(6, 1)).some(m => m.to === C(5, 1)), '隔山不能攻擊');
}
{
  const s = custom([[C(8, 1), 0, 9], [C(8, 2), 1, 4], [C(0, 1), 1, 0], [C(11, 1), 0, 0]]);
  ok(!R.movesFrom(s, C(8, 1)).some(m => m.to === C(8, 2)), '行營裡的敵棋不能攻擊');
}
{
  const s = custom([[C(11, 3), 0, 9], [C(0, 1), 1, 0], [C(11, 1), 0, 0]]);
  eq(R.movesFrom(s, C(11, 3)).length, 0, '進了大本營不能再動');
}
// 司令陣亡亮旗
{
  const base = custom([[C(6, 2), 0, 11], [C(5, 2), 1, 2], [C(0, 1), 1, 0], [C(11, 1), 0, 0], [C(10, 0), 0, 5], [C(1, 0), 1, 5]]);
  const off = R.applyAction(base, 0, { type: 'move', from: C(6, 2), to: C(5, 2) });
  ok(off.pieces.find(p => p.c === 0 && p.t === 0).rev, '預設（傳統規則）：司令陣亡亮出軍旗');
  base.settings.revealFlag = false;
  const hid = R.applyAction(base, 0, { type: 'move', from: C(6, 2), to: C(5, 2) });
  ok(R.viewFor(hid, 1).pieces.filter(p => p.c === 0).every(p => p.t === -1), '選「不亮軍旗」時，對方看不到任何紅棋');
  base.settings.revealFlag = true;
  let s = R.applyAction(base, 0, { type: 'move', from: C(6, 2), to: C(5, 2) });
  eq(s.ev.res, 'T', '司令撞炸彈');
  ok(s.pieces.find(p => p.c === 0 && p.t === 0).rev, '紅方司令陣亡，紅旗亮出');
  const v = R.viewFor(s, 1); ok(v.pieces.find(p => p.c === 0 && p.at === C(11, 1)).t === 0, '對方看得到亮出的軍旗');
}
// 視圖隱藏
{
  let s = R.createGame({ mode: 'dark', players: [{ name: 'A' }, { name: 'B' }] });
  s = R.applyAction(s, 0, { type: 'setup', layout: R.PRESETS[0].layout });
  const v1 = R.viewFor(s, 1); eq(v1.setups[0], true, '布陣中看不到對方的布陣');
  s = R.applyAction(s, 1, { type: 'setup', layout: R.PRESETS[1].layout });
  eq(s.phase, 'play', '雙方布好開戰');
  const v = R.viewFor(s, 1);
  ok(v.pieces.filter(p => p.c === 0).every(p => p.t === -1), '藍方看不到紅方棋子');
  ok(v.pieces.filter(p => p.c === 1).every(p => p.t >= 0), '藍方看得到自己的棋子');
  ok(!('rs' in v), '視圖不帶亂數種子');
}

// 隨機對局：檢查不變量
function invariants(s, tag) {
  for (let i = 0; i < 60; i++) { const id = s.board[i]; if (id >= 0) ok(s.pieces[id].at === i, tag + ' 棋盤與棋子位置一致'); }
  s.pieces.forEach((p, id) => { if (p.at >= 0) ok(s.board[p.at] === id, tag + ' 棋子位置在棋盤上'); });
  ok(s.pieces.every(p => p.at < 0 || !R.CAMP[p.at] || p.t !== 1), tag + ' 地雷不會跑進行營');
}
let ends = { dark: {}, flip: {} };
for (const mode of ['dark', 'flip']) for (let g = 0; g < 150; g++) {
  const rnd = R.rng(1000 + g);
  let s = R.createGame({ mode, players: [{ name: 'A' }, { name: 'B' }], seed: 77 + g });
  if (mode === 'dark') { s = R.applyAction(s, 0, { type: 'setup', layout: R.randomSetup(rnd) }); s = R.applyAction(s, 1, { type: 'setup', layout: R.randomSetup(rnd) }); }
  let n = 0;
  while (s.phase === 'play' && n++ < 2000) {
    const acts = R.legalActions(s, s.turn);
    ok(acts.length > 0, '輪到的人一定有棋可走');
    if (!acts.length) break;
    const atks = acts.filter(a => a.type === 'move' && s.board[a.to] >= 0);
    const a = atks.length && rnd() < 0.5 ? atks[Math.floor(rnd() * atks.length)] : acts[Math.floor(rnd() * acts.length)];
    s = R.applyAction(s, s.turn, a);
    if (n % 25 === 0) invariants(s, mode);
  }
  ok(s.phase === 'over', mode + ' 對局會結束');
  const key = s.reason.replace(/^[AB] /, '');
  ends[mode][key] = (ends[mode][key] || 0) + 1;
}
console.log('隨機對局結束原因', JSON.stringify(ends));
// 翻棋：第一次翻決定顏色
{
  let s = R.createGame({ mode: 'flip', players: [{ name: 'A' }, { name: 'B' }], seed: 5 });
  eq(R.legalActions(s, 0).every(a => a.type === 'flip'), true, '翻棋一開始只能翻');
  const at = R.legalActions(s, 0)[0].at; const c = s.pieces[s.board[at]].c;
  s = R.applyAction(s, 0, { type: 'flip', at });
  eq(s.colorOf[0], c, '第一個翻的人拿到翻出來的顏色');
  const v = R.viewFor(s, 1); ok(v.pieces.filter(p => !p.up).every(p => p.t === -1 && p.c === -1), '蓋著的棋誰都看不到');
}
// 翻棋：地雷沒清完不能扛旗
{
  let s = R.createGame({ mode: 'flip', players: [{ name: 'A' }, { name: 'B' }], seed: 1 });
  s.board = new Array(60).fill(-1); s.pieces = [];
  const put = (cell, c, t, up = true) => { s.board[cell] = s.pieces.length; s.pieces.push({ c, t, at: cell, up, home: cell }); };
  put(C(6, 0), 0, 9); put(C(5, 0), 1, 0); put(C(1, 1), 1, 1, false); put(C(10, 2), 1, 5);
  s.colorOf = [0, 1];
  ok(!R.movesFrom(s, C(6, 0)).some(m => m.to === C(5, 0)), '還有地雷時不能攻擊軍旗');
  s.pieces[2].at = -1; s.pieces[2].up = true; s.board[C(1, 1)] = -1; s.pieces.push({ c: 1, t: 1, at: -1, up: true }, { c: 1, t: 1, at: -1, up: true });
  ok(R.movesFrom(s, C(6, 0)).some(m => m.to === C(5, 0)), '地雷清完可以扛旗');
}
console.log(`規則測試：${passes} 通過，${fails} 失敗`);
if (fails) process.exit(1);
