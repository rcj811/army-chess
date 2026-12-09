// 電腦對戰模擬：node watermelon/test/sim.mjs 局數 難度A 難度B
import { newGame, play, BLACK, WHITE } from '../src/rules.js';
import { bestMoveForGame } from '../src/ai.js';
const [n = 6, A = 'hard', B = 'normal'] = process.argv.slice(2);
const res = { [A]: 0, [B]: 0, draw: 0 }; let plies = 0;
for (let i = 0; i < +n; i++) {
  const aSide = i % 2 ? WHITE : BLACK;
  const g = newGame();
  while (!g.over && g.ply < 400) { const m = bestMoveForGame(g, g.turn === aSide ? A : B); play(g, m.from, m.to); }
  plies += g.ply;
  if (!g.winner) res.draw++; else res[g.winner === aSide ? A : B]++;
  console.log(`第${i + 1}局 ${A}執${aSide === BLACK ? '黑' : '白'} → ${g.winner ? (g.winner === aSide ? A : B) + ' 勝' : '和'}（${g.reason}，${g.ply} 手）`);
}
console.log(res, '平均手數', Math.round(plies / n));
