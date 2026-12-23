// 自動對打：電腦打電腦很多局，確認不會卡住、每一步都合法、分數加起來是 0
// 用法：node shared/climb/sim.test.mjs bigtwo 300
import assert from 'assert';
const [, , game = 'bigtwo', games = '200'] = process.argv;
const G = await import(`../../${game}/src/game.js`), AI = await import(`../../${game}/src/ai.js`);
let seed = 12345; const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
const lv = ['easy', 'normal', 'hard'], wins = { easy: 0, normal: 0, hard: 0 }, seatsLv = [];
let steps = 0, bombs = 0, redeals = 0, springs = 0, flushOn = 0;
for (let g = 0; g < +games; g++) {
  const n = G.N, cfg = { level: 'normal', ...(game === 'bigtwo' && g % 2 ? { flush: true } : {}) }; if (cfg.flush) flushOn++;
  const seats = Array.from({ length: n }, (_, i) => ({ name: 'C' + i, ai: true, level: lv[(i + g) % 3] }));
  const st = G.newMatch(cfg, seats, rnd); let guard = 0;
  while (st.phase !== 'over') {
    const i = G.waiting(st)[0], v = G.viewFor(st, i), a = AI.aiAct(v, seats[i].level, rnd);
    assert(a, `電腦沒有動作（第 ${g} 局，${st.phase}）`);
    const ok = G.act(st, i, a); assert(ok, `電腦的動作不合法：${JSON.stringify(a)}，上家 ${JSON.stringify(st.last && st.last.c)}`);
    if (a.a === 'play' && G.isBomb(G.combo(a.ks, cfg.flush))) bombs++;
    steps++; assert(++guard < 2000, '牌局太長，可能卡住了');
  }
  assert.equal(st.pts.reduce((x, y) => x + y, 0), 0, '分數加起來要是 0');
  assert.equal(st.hands[st.winner].length, 0);
  wins[seats[st.winner].level]++; redeals += st.redeals || 0; if (st.spring) springs++;
}
console.log(`${game} 自動對打 ${games} 局全部打完：平均每局 ${Math.round(steps / games)} 步、炸彈 ${bombs} 次${game === 'doudizhu' ? `、重發 ${redeals} 次、春天/反春 ${springs} 局` : `（其中 ${flushOn} 局開同花）`}`);
console.log(`  先出完的人：困難 ${wins.hard}、普通 ${wins.normal}、簡單 ${wins.easy}`);
