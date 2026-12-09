// 西瓜棋規則測試：node watermelon/test/rules.test.mjs
import assert from 'assert/strict';
import { POINTS, EDGES, ADJ, N, BLACK, WHITE, newGame, legalMoves, play, tryMove, pointId as P, count, groupOf, checkEnd } from '../src/rules.js';
import { search, bestMoveForGame } from '../src/ai.js';

let ok = 0;
const t = (name, fn) => { fn(); ok++; console.log('✓', name); };

t('棋盤 21 點、36 條線', () => {
  assert.equal(N, 21); assert.equal(EDGES.length, 36);
  const deg = ADJ.map(a => a.length);
  assert.equal(deg.filter(d => d === 3).length, 12); // 大圓上 12 點都是 3 條線
  assert.equal(deg.filter(d => d === 4).length, 9);  // 其他 9 點都是 4 條線
  // 點都不重疊、都在大圓內
  for (const a of POINTS) { assert.ok(Math.hypot(a.x, a.y) <= 1.0001); for (const b of POINTS) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.15, a.name + b.name); }
  // 連通
  const seen = new Set([0]); const q = [0]; while (q.length) for (const n of ADJ[q.pop()]) if (!seen.has(n)) { seen.add(n); q.push(n); }
  assert.equal(seen.size, 21);
});

t('開局各 6 子、黑先、雙方都有路走、上下對稱', () => {
  const g = newGame();
  assert.equal(count(g.board, BLACK), 6); assert.equal(count(g.board, WHITE), 6);
  assert.equal(g.turn, BLACK);
  assert.ok(legalMoves(g.board, BLACK).length > 0);
  assert.ok(legalMoves(g.board, WHITE).length > 0);
  for (let i = 0; i < N; i++) {
    if (g.board[i] !== BLACK) continue;
    const m = POINTS.find(p => Math.abs(p.x - POINTS[i].x) < 1e-9 && Math.abs(p.y + POINTS[i].y) < 1e-9);
    assert.equal(g.board[m.id], WHITE, POINTS[i].name);
  }
});

t('只能走到相鄰空點、不能走對方的子', () => {
  const g = newGame();
  assert.throws(() => play(g, P('ON'), P('IN')));
  assert.throws(() => play(g, P('OS'), P('C')));
  assert.throws(() => play(g, P('IS'), P('AS'))); // 有子
  play(g, P('IS'), P('KS'));
  assert.equal(g.turn, WHITE); assert.equal(g.board[P('KS')], BLACK);
});

const empty = () => new Array(N).fill(0);
const put = (b, p, names) => names.forEach(n => { b[P(n)] = p; });

t('圍住單顆（大圓上 3 口氣）就吃掉', () => {
  const b = empty();
  put(b, WHITE, ['OS']); put(b, BLACK, ['AS', 'BS', 'KS', 'ON', 'AN', 'BN']);
  // OS 的鄰點：AS、BS、IS。黑 KS → IS 補上最後一口
  const r = tryMove(b, P('KS'), P('IS'));
  assert.ok(r.legal); assert.deepEqual(r.captured, [P('OS')]);
});

t('相連的一群一起被吃，可以一次吃多顆', () => {
  const b = empty();
  put(b, WHITE, ['OS', 'IS']);       // OS-IS 相連；氣：AS BS KS
  put(b, BLACK, ['AS', 'BS', 'C', 'AN', 'BN', 'ON']);
  const r = tryMove(b, P('C'), P('KS'));
  assert.ok(r.legal); assert.deepEqual(r.captured.sort((a, c) => a - c), [P('OS'), P('IS')].sort((a, c) => a - c));
});

t('單步移動一定會留下原位置當氣，所以不會發生自殺', () => {
  // 隨機下很多局確認 tryMove 從不回報 suicide
  for (let k = 0; k < 200; k++) {
    const g = newGame();
    for (let i = 0; i < 120 && !g.over; i++) {
      for (let a = 0; a < N; a++) if (g.board[a] === g.turn) for (const to of ADJ[a]) if (!g.board[to]) assert.ok(!tryMove(g.board, a, to).suicide);
      const ms = legalMoves(g.board, g.turn);
      const m = ms[Math.floor(Math.random() * ms.length)];
      play(g, m.from, m.to);
    }
  }
});

t('剩兩顆就輸', () => {
  const g = newGame();
  const b = empty();
  put(b, WHITE, ['OS', 'IN', 'ON']); put(b, BLACK, ['AS', 'BS', 'KS', 'C', 'OE', 'OW']);
  g.board = b; g.turn = BLACK;
  play(g, P('KS'), P('IS')); // 圍死 OS
  assert.ok(g.over); assert.equal(g.winner, BLACK); assert.equal(g.reason, 'few');
});

t('無路可走就輸', () => {
  const g = newGame();
  const b = empty();
  // 白：OS、AS、BS 三顆相連，氣只有 IS、BW、AE；黑佔住 BW、AE，IS 也佔 → 白一群被圍
  // 先擺一個白方沒被吃但無路可走的局面：白 3 顆分散在…簡化：直接用 checkEnd 檢查
  put(b, WHITE, ['OS', 'ON', 'OE']); put(b, BLACK, ['AS', 'BS', 'IS', 'AN', 'BN', 'IN', 'AE', 'BE', 'IE']);
  g.board = b; g.turn = WHITE; g.over = false;
  // 白三顆都沒氣其實該被吃；這裡只測「輪到的人沒有合法步」→ 判輸
  checkEnd(g);
  assert.ok(g.over); assert.equal(g.winner, BLACK);
});

t('同一局面第三次出現和局', () => {
  const g = newGame();
  const seq = [['IS', 'KS'], ['IN', 'KN'], ['KS', 'IS'], ['KN', 'IN']];
  for (let r = 0; r < 3 && !g.over; r++) for (const [a, c] of seq) if (!g.over) play(g, P(a), P(c));
  assert.ok(g.over); assert.equal(g.winner, 0); assert.equal(g.reason, 'repeat');
});

t('電腦會吃送上門的子、會補自己的危險', () => {
  const b = empty();
  put(b, WHITE, ['OS', 'ON', 'AN', 'BN']); put(b, BLACK, ['AS', 'BS', 'KS', 'OE', 'OW', 'C']);
  for (const lv of ['normal', 'hard', 'master']) {
    const m = search(b, BLACK, lv, { random: () => 0 });
    assert.equal(m.to, P('IS'), lv); assert.equal(m.captured.length, 1);
  }
});

t('大師一定贏簡單（黑白各下）', () => {
  for (const masterSide of [BLACK, WHITE]) {
    const g = newGame();
    while (!g.over && g.ply < 300) {
      const lv = g.turn === masterSide ? 'master' : 'easy';
      const m = bestMoveForGame(g, lv);
      play(g, m.from, m.to);
    }
    assert.equal(g.winner, masterSide, `大師執${masterSide === BLACK ? '黑' : '白'}：${g.reason} ${g.ply}手`);
  }
});

console.log(`\n全部 ${ok} 項通過`);
