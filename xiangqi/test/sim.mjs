// 電腦對打模擬：node xiangqi/test/sim.mjs 局數 紅方難度 黑方難度 [每步毫秒]
import * as R from '../src/rules.js';
import { search } from '../src/ai.js';
const [games = 2, lr = 'normal', lb = 'easy', ms] = process.argv.slice(2);
const res = { red: 0, black: 0, draw: 0 };
for (let i = 0; i < +games; i++) {
  // 輪流換邊，比較公平
  const swap = i % 2 === 1; const lvR = swap ? lb : lr, lvB = swap ? lr : lb;
  const g = R.newGame();
  while (!g.over && g.ply < 300) {
    const seen = R.seenKeys(g);
    const m = search(g.board, g.turn, g.turn === R.RED ? lvR : lvB, { time: ms ? +ms : undefined, avoid: p => seen[p.h1 + ':' + p.h2] >= 1 });
    if (!m) throw new Error('沒有走法卻沒判結束');
    R.play(g, m.from, m.to);
  }
  const w = g.winner === R.RED ? lvR : g.winner === R.BLACK ? lvB : null;
  if (!w) res.draw++; else if (w === lr) res.red++; else res.black++;
  console.log(`第 ${i + 1} 局：紅 ${lvR} vs 黑 ${lvB} → ${g.winner ? (g.winner === R.RED ? '紅勝' : '黑勝') : '和'}（${R.REASONS[g.reason] || '手數上限'}，${g.ply} 手）`);
}
console.log(`${lr} 贏 ${res.red}、${lb} 贏 ${res.black}、和 ${res.draw}`);
