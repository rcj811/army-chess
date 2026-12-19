import assert from 'assert';
import { NAMES, counts, fullSet, random } from '../src/tiles.js';
import { shanten, isWin, waits, isLigu } from '../src/hand.js';
import { score } from '../src/score.js';
import { newMatch, act, viewFor, waiting, left } from '../src/game.js';
import { aiAct } from '../src/ai.js';
// 牌寫法：123m 萬、p 筒、s 條、z 東南西北中發白
const T = s => { const o = []; for (const m of s.matchAll(/(\d+)([mpsz])/g)) for (const d of m[1]) o.push('mpsz'.indexOf(m[2]) * 9 + +d - 1); return o; };
let n = 0; const ok = (name, f) => { f(); n++; console.log('  ✓', name); };
ok('牌數：四人 144、兩人 72', () => { assert.equal(fullSet(4).length, 144); assert.equal(fullSet(2).length, 72); assert.equal(NAMES.length, 42); });
ok('向聽、胡牌、聽牌', () => {
  assert(isWin(counts(T('123456789m123p11z111s'))));
  assert(!isWin(counts(T('123456789m123p12z111s'))));
  assert.equal(shanten(counts(T('123456789m123p1z111s'))), 0);
  assert.deepEqual(waits(counts(T('123456789m12355p23s'))), T('14s'));
  assert.deepEqual(waits(counts(T('1z')), 5), T('1z'));
  assert.deepEqual(waits(counts(T('1112345678999m111z'))), T('123456789m'));
  assert(isLigu(counts(T('1133557799m224466p') .concat(T('1z')))) === false);
  assert(isLigu(counts(T('1133557799m2244p111z'))));
  assert(isWin(counts(T('1133557799m2244p111z'))));
});
ok('向聽數與暴力搜尋一致', () => {
  for (let i = 0; i < 300; i++) {
    const w = fullSet(4).filter(k => k < (i % 2 ? 18 : 34)); const h = []; for (let j = 0; j < 16; j++) h.push(w.splice(Math.floor(Math.random() * w.length), 1)[0]);
    const c = counts(h), s = shanten(c); if (s === 0) { let any = false; for (let k = 0; k < 34; k++) { if (c[k] === 4) continue; c[k]++; if (shanten(c) === -1) any = true; c[k]--; } assert(any || c.some(v => v === 4)); }
    let m = 99; for (let k = 0; k < 34; k++) { if (c[k] >= 4) continue; c[k]++; m = Math.min(m, shanten(c)); c[k]--; } if (!c.some(v => v === 4)) assert.equal(m, s - 1);
  }
});
const S = (hand, win, o = {}) => { const r = score({ hand: T(hand), melds: [], flowers: [], win: T(win)[0], self: false, seatWind: 1, roundWind: 0, ...o }); return [r.tai, r.list.map(x => x[0]).join(',')]; };
const chi = s => { const t = T(s); return { t: 'chi', k: t[0], tiles: t }; }, pon = s => { const t = T(s); return { t: 'pon', k: t[0], tiles: t }; };
ok('算台', () => {
  assert.deepEqual(S('123456m345789p34599s', '3s'), [3, '門清,平胡']);
  assert.deepEqual(S('123456m345789p34599s', '4s'), [2, '門清,獨聽']);
  assert.deepEqual(S('123456m345789p34599s', '3s', { self: true }), [3, '門清自摸']);
  assert.deepEqual(S('123456m345789p34599s', '3s', { flowers: [35] }), [2, '門清,正花（夏）']);
  assert.deepEqual(S('123456m345789p34599s', '3s', { flowers: [34, 35, 36, 37] }), [3, '門清,花槓']);
  assert.deepEqual(S('111333555m777p22299s', '9s', { self: true }), [16, '門清自摸,獨聽,碰碰胡,五暗刻']);
  assert.deepEqual(S('11z', '1z', { melds: [chi('123m'), chi('456m'), chi('789m'), chi('123m'), pon('555z')] }), [7, '混一色,全求,紅中刻']);
  assert.deepEqual(S('11z', '1z', { self: true, melds: [chi('123m'), chi('456m'), chi('789m'), chi('123p'), pon('555z')] }), [3, '自摸,半求,紅中刻']);
  assert.deepEqual(S('11122233344455566z', '6z'), [1 + 16 + 1 + 4 + 8 + 16 + 1, '門清,字一色,獨聽,碰碰胡,五暗刻,紅中刻,大四喜']);
  assert.deepEqual(S('123456m123p55566677z', '7z'), [6, '門清,獨聽,小三元']);
  assert.deepEqual(S('12345699m555666777z', '9m'), [1 + 4 + 2 + 8 + 1, '門清,混一色,獨聽,三暗刻,大三元']);
  assert.deepEqual(S('1133557799m2244p111z', '4p'), [10, '門清,獨聽,嚦咕嚦咕']);
  assert.deepEqual(S('11222333m', '3m', { melds: [chi('456m'), chi('789m'), chi('789m')], seatWind: 0 })?.[1].includes('清一色'), true);
  // 別人放槍完成的刻子不算暗刻
  assert.equal(S('111222m345456p33399s', '3s')[1].includes('三暗刻'), false);
  assert.equal(S('111222m345456p33399s', '3s', { self: true })[1].includes('三暗刻'), true);
});
// 每一步都檢查：牌數守恆、別人的畫面看不到手牌
function play(cfg, lv, check) {
  const seats = Array.from({ length: cfg.n }, (_, i) => ({ name: 'P' + i, z: 'rat' })); let st = newMatch(cfg, seats), g = 0, stat = { hands: 0, flow: 0, self: 0, multi: 0, tai: 0, wins: 0, ting: 0 }, steps = 0;
  while (st.phase !== 'over') {
    if (++steps > 60000) throw new Error('沒有結束');
    const w = waiting(st); assert(w.length, '沒有人要動：' + st.phase);
    const s = w[Math.floor(Math.random() * w.length)];
    if (check) {
      const fl = st.flowers.flat(), inHand = st.hands.flat().length + (st.drawn != null ? 1 : 0), melds = st.melds.flat().reduce((a, m) => a + m.tiles.length, 0), riv = st.river.flat().filter(x => !x.c).length;
      if (st.phase === 'play' || (st.phase === 'claim' && !st.claim.rob)) assert.equal(fl.length + inHand + melds + riv + st.wall.length - st.head - st.tail, fullSet(cfg.n).length, '牌數不對');
      st.hands.forEach((h, i) => { if (st.phase === 'play' || st.phase === 'claim') assert.equal(h.length + st.melds[i].length * 3 - (st.phase === 'play' && st.turn === i && st.drawn == null ? 1 : 0), 16 ,'手牌張數 ' + i); });
      const v = viewFor(st, s); if (st.phase === 'play' || st.phase === 'claim') v.hands.forEach((h, i) => assert(i === s ? Array.isArray(h) : typeof h === 'number')); assert(!('wall' in v));
      assert.equal(st.score.reduce((a, b) => a + b, 0), 0);
      if (steps % 50 === 0) st = JSON.parse(JSON.stringify(st)); // 模擬房主換人
    }
    if (st.phase === 'end') { const r = st.result; if (!st.ready.some(x => x)) { stat.hands++; if (r.flow) stat.flow++; else { stat.wins += r.wins.length; if (r.wins.length > 1) stat.multi++; if (r.wins[0].from < 0) stat.self++; stat.tai += r.wins[0].tai; } stat.ting += st.ting.filter(Boolean).length; } assert(act(st, s, { a: 'ready', step: st.step })); continue; }
    const a = aiAct(viewFor(st, s), lv[s]);
    assert(act(st, s, a), '電腦出了不合法的動作 ' + JSON.stringify(a));
  }
  return { st, stat };
}
ok('四人整場模擬（一將）', () => { for (let i = 0; i < 2; i++) { const { st, stat } = play({ n: 4, rounds: 2 }, ['normal', 'hard', 'easy', 'normal'], true); console.log('   ', JSON.stringify(stat), st.score.join(' ')); } });
ok('兩人整場模擬', () => { for (let i = 0; i < 6; i++) { const { st, stat } = play({ n: 2, rounds: 4, multi: false }, ['hard', 'normal'], true); console.log('   ', JSON.stringify(stat), st.score.join(' ')); } });
ok('舊的動作（步數不符）會被拒絕', () => { const st = newMatch({ n: 4 }, [1, 2, 3, 4].map(() => ({}))); assert(!act(st, st.turn, { a: 'discard', k: st.hands[st.turn][0], step: st.step - 1 })); assert(!act(st, (st.turn + 1) % 4, { a: 'discard', k: 0, step: st.step })); });
ok('沒報聽不能胡，報聽才能胡；開局天胡例外', () => {
  const st = newMatch({ n: 2, base: 100, tai: 20, rounds: 1 }, [{ uid: 'a', name: 'a', z: 'rat' }, { uid: 'b', name: 'b', z: 'ox' }]);
  st.hands[0] = [0, 1, 2, 3, 4, 5, 9, 10, 11, 18, 19, 20, 14, 15, 27, 27]; st.melds = [[], []]; st.turn = 0; st.phase = 'play'; st.drawn = 16; st.called = true; st.acted = [3, 3]; st.ting = [0, 0];
  let v = viewFor(st, 0); assert(!v.opt.zimo && v.opt.noTing, '沒報聽卻可以自摸');
  st.ting = [1, 0]; v = viewFor(st, 0); assert(v.opt.zimo, '報聽了卻不能自摸');
  st.ting = [0, 0]; st.called = false; st.acted = [0, 0]; v = viewFor(st, 0); assert(v.opt.zimo, '天胡應該可以');
});
if (process.argv[2] === 'sim') { const t = [0, 0, 0, 0], N = +process.argv[3] || 10, lv = (process.argv[4] || 'hard,normal,easy,normal').split(','); const a = { hands: 0, flow: 0, self: 0, wins: 0, tai: 0, multi: 0, ting: 0 }; for (let i = 0; i < N; i++) { const { st, stat } = play({ n: lv.length, rounds: 1 }, lv); st.score.forEach((v, j) => { t[j] += v; }); for (const k in a) a[k] += stat[k]; } console.log(lv.join(' '), t.join(' '), JSON.stringify(a)); }
console.log(`麻將規則測試通過（${n} 項）`);
// 託管：自己按的只有再按一次才關；連續超時的代打，一出手就恢復
{
  const { Host } = await import('../src/host.js'); let t = 0; const h = new Host({ send() {}, now: () => t }), st = newMatch({ n: 2, rounds: 4, timer: 0 }, [{ uid: 'me', name: 'A' }, { ai: true, name: 'B' }]); h.load(st); clearInterval(h.iv);
  h.action(0, { a: 'auto', on: true }); let hands = 0, last = st.handNo;
  for (let i = 0; i < 200000 && hands < 3 && st.phase !== 'over'; i++) { t += 200; h.tick(); assert.equal(st.seats[0].auto, 1, '託管自己關掉了'); if (st.handNo !== last) { last = st.handNo; hands++; } }
  assert(hands >= 3, '託管沒有自動進下一局'); while (st.phase !== 'end') { t += 200; h.tick(); } h.action(0, { a: 'ready', step: st.step }); assert.equal(st.seats[0].auto, 1, '按下一局不該取消託管'); h.action(0, { a: 'auto', on: false }); assert.equal(st.seats[0].auto, 0);
  console.log('  ✓ 託管跨局一直開著，再按一次才關');
}
