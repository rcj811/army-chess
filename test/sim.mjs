// 電腦對電腦模擬：node test/sim.mjs [局數] [dark|flip|both] [等級A] [等級B]
// 確認對局都能正常結束、每步思考時間合理，並比較難度強弱
import * as R from '../src/rules.js';
import { aiAction } from '../src/ai.js';
const N = +process.argv[2] || 10;
const modes = (process.argv[3] || 'both') === 'both' ? ['dark', 'flip'] : [process.argv[3]];
const A = process.argv[4] || 'hard', B = process.argv[5] || 'easy';
let bad = 0;
for (const mode of modes) {
  const tally = { [A]: 0, [B]: 0, draw: 0 }; const reasons = {}; let maxMs = 0, totMs = 0, moves = 0, plies = 0;
  for (let g = 0; g < N; g++) {
    const rnd = R.rng(9000 + g);
    const swap = g % 2 === 1; // 輪流先手
    const lv = swap ? [B, A] : [A, B];
    let s = R.createGame({ mode, players: [{ name: lv[0], ai: lv[0] }, { name: lv[1], ai: lv[1] }], seed: 300 + g });
    let guard = 0;
    while (s.phase !== 'over' && guard++ < 3000) {
      const seat = s.phase === 'setup' ? (s.setups[0] ? 1 : 0) : s.turn;
      const t0 = Date.now();
      const a = aiAction(R.viewFor(s, seat), seat, lv[seat], rnd);
      const ms = Date.now() - t0;
      if (!a) { console.error('電腦沒有動作', mode, g, s.phase); bad++; break; }
      if (s.phase === 'play') { maxMs = Math.max(maxMs, ms); totMs += ms; moves++; }
      try { s = R.applyAction(s, seat, a); } catch (e) { console.error('電腦走了不合法的步', mode, g, e.message, a); bad++; break; }
    }
    plies += s.ply;
    if (s.phase !== 'over') { console.error('對局沒有結束', mode, g); bad++; continue; }
    const w = s.winner === -1 ? 'draw' : lv[s.winner];
    if (A === B) tally[w === 'draw' ? 'draw' : (swap ? 1 - s.winner : s.winner) === 0 ? A : B]++; else tally[w]++;
    const key = s.reason.replace(/^\S+ /, ''); reasons[key] = (reasons[key] || 0) + 1;
  }
  console.log(`${mode}：${A} vs ${B}，${N} 局 →`, JSON.stringify(tally), '結束原因', JSON.stringify(reasons), `平均 ${Math.round(plies / N)} 手，每步平均 ${Math.round(totMs / Math.max(1, moves))}ms，最久 ${maxMs}ms`);
}
if (bad) { console.error('模擬發現問題', bad); process.exit(1); }
