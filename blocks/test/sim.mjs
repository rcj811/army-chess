// 難度比較：node blocks/test/sim.mjs 局數 難度A 難度B [人數]
import { newGame, play, ranking } from '../src/rules.js';
import { chooseMove } from '../src/ai.js';
const [N = 6, A = 'hard', B = 'normal', NP = 2] = process.argv.slice(2);
let wa = 0, wb = 0, d = 0, sa = 0, sb = 0; const t0 = Date.now();
for (let i = 0; i < +N; i++) {
  const g = newGame(+NP), aFirst = i % 2 === 0;
  const lv = c => ((c % 2 === 1) === aFirst ? A : B);
  while (!g.over) { const m = chooseMove(g, lv(g.turn), 800); play(g, m[0], m[1]); }
  for (const r of ranking(g)) (lv(r.c) === A ? (sa += r.score) : (sb += r.score));
  if (g.winner === 0) d++; else if (lv(g.winner) === A) wa++; else wb++;
}
console.log(`${A} ${wa} 勝・${B} ${wb} 勝・和 ${d}｜平均分 ${A} ${(sa / N).toFixed(1)}  ${B} ${(sb / N).toFixed(1)}｜${((Date.now() - t0) / 1000).toFixed(1)} 秒`);
