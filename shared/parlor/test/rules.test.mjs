// 五款遊戲的規則與電腦對打模擬。node shared/parlor/test/rules.test.mjs [局數倍率]
import assert from 'assert';
import { makeHost } from '../../../en/games/kit/host.js';
const X = +(process.argv[2] || 1), load = async g => (await import(`../../../${g}/src/rules.js`)), log = (...a) => console.log('  ', ...a);
/** 用假時鐘把一局電腦對打跑完；check 每一步都檢查 */
function run(G, cfg, check = () => {}, cap = 20000) {
  let now = 1.8e12; const H = makeHost(G), real = Date.now; Date.now = () => now; let views = 0;
  const h = new H({ send: (st, vs) => { views++; for (const v of Object.values(vs)) JSON.stringify(v); }, now: () => now, isOn: () => false, speed: 1 });
  try { const st = h.begin(cfg, [{ uid: 'u1', name: '真人' }], null); h.st = st; st.gid = now; st.seats[0].gone = true; st.seats[0].level = cfg.level; h.at = now; let n = 0, last = -1, idle = 0; check(st);
    while (st.phase !== 'over' && n++ < cap) { now += 400; const t = real(); if (G.tick(st, now, h)) { h.flush(); check(st, real() - t); idle = 0; } else if (++idle > 60) throw new Error(`${G.id} 卡住了（第 ${st.step} 步）`); last = st.step; }
    assert.equal(st.phase, 'over', `${G.id} 沒有結束`); const p = st.seats.map(s => s.name).join(); const nx = h.begin(cfg, G.reseat(st), st); assert.equal(nx.seats.length, st.seats.length); void p; void last; return st; } finally { Date.now = real; }
}
{ // 黑白棋
  const M = await load('reversi'), { G } = M; const b = Array(64).fill(0); b[27] = b[36] = 2; b[28] = b[35] = 1; assert.deepEqual(M.moves(b, 1).sort((a, c) => a - c), [19, 26, 37, 44]);
  // perft：標準開局 1～6 層的走法數
  const perft = (b, p, d, ps) => { if (!d) return 1; const m = M.moves(b, p); if (!m.length) return ps ? 1 : perft(b, 3 - p, d - 1, true); let n = 0; for (const i of m) { const c = b.slice(); for (const k of M.flips(b, i, p)) c[k] = p; c[i] = p; n += perft(c, 3 - p, d - 1, false); } return n; }; assert.deepEqual([1, 2, 3, 4, 5, 6].map(d => perft(b, 1, d, false)), [4, 12, 56, 244, 1396, 8200]);
  let win = 0; const N = Math.ceil(6 * X); for (let k = 0; k < N; k++) { let s = null; s = run(G, { solo: true, level: 'normal' }); assert(s.win.b + s.win.w <= 64); } for (let k = 0; k < N; k++) { const st = Object.assign(G.newMatch({ solo: true }, [{ uid: 'a', name: 'a' }], null), { cfg: {}, step: 0 }); while (st.phase === 'play') { const me = M.colorOf(st, st.turn); G.put(st, M.think({ board: st.board, me, level: st.turn === k % 2 ? 'normal' : 'easy' }).i, 0); } if (st.win.s === k % 2) win++; } log(`黑白棋：perft 正確；普通 對 簡單 勝 ${win}/${N}`);
}
{ // 彈珠跳棋
  const M = await load('marbles'), { G } = M; assert.equal(M.CELLS.length, 121); assert(M.HOME.every(h => h.length === 10)); const T = [];
  for (const size of [2, 3, 4, 5, 6]) for (const far of [false, true]) for (const level of ['easy', 'normal', 'hard']) { if (level === 'hard' && size > 3 && X < 2) continue; let mx = 0; const st = run(G, { solo: true, size, far, level }, (s, ms = 0) => { mx = Math.max(mx, ms); for (let i = 0; i < size; i++) assert.equal(s.b.filter(x => x === i + 1).length, 10); }); const r = Math.round(st.n / size); assert(r < 200, `${size} 人 ${level} ${far ? '遠跳' : ''} 走不完（${r} 輪）`); T.push(`${size}人${far ? '遠' : ''}${level[0]}:${r}輪/${mx}ms`); } log('彈珠跳棋：' + T.join(' '));
}
{ // 吹牛骰子
  const M = await load('liar'), { G } = M; assert(Math.abs(M.atLeast(5, 1, 1 / 3) - (1 - (2 / 3) ** 5)) < 1e-9); assert(M.higher(3, 1, { n: 3, f: 6 }) && !M.higher(3, 2, { n: 3, f: 6 }) && !M.higher(2, 1, { n: 3, f: 2 }));
  let op = 0, ok = 0, rounds = 0; for (let k = 0; k < 60 * X; k++) { const size = 2 + k % 5; let r = -1; run(G, { solo: true, size, hp: 3, pure: k % 3 === 0, level: ['easy', 'normal', 'hard'][k % 3] }, s => { const v = G.viewFor(s, 0); if (s.stage !== 'show') v.dice.slice(1).flat().forEach(d => assert.equal(d, 0, '看得到別人的骰子')); if (s.show && s.round !== r) { r = s.round; op++; rounds++; const all = s.dice.flat(), c = all.filter(x => x === s.show.f || (s.show.w && x === 1)).length; assert.equal(c, s.show.count); if (s.show.loser === s.show.s) ok++; } }); } log(`吹牛骰子：${60 * X} 桌 ${rounds} 輪，抓對 ${Math.round(ok / op * 100)}%`);
}
{ // 撿紅點
  const M = await load('redten'), { G } = M, avg = {}; for (let k = 0; k < 300 * X; k++) { const size = 2 + k % 3, st = run(G, { solo: true, size, level: 'normal' }, s => { const all = [...s.table.map(t => t.k), ...s.hands.flat(), ...s.deck, ...s.won.flat()]; assert.equal(new Set(all).size, 52); assert.equal(all.length, 52); assert.equal(new Set(s.table.map(t => t.s)).size, s.table.length); }); assert.equal(st.table.length, 0, `桌上剩 ${st.table.map(t => M.name(t.k))}`); assert.equal(st.win.p.reduce((a, b) => a + b, 0), M.BASE[size] * size); assert.equal(st.win.d.reduce((a, b) => a + b, 0), 0); avg[size] = (avg[size] || 0) + 1; } log('撿紅點：每局 52 張都對、桌上清空、輸贏加總為 0', JSON.stringify(avg));
}
{ // 數字拼磚
  const M = await load('tiles'), { G } = M; const J = 104, t = (c, n) => c * 13 + n - 1; assert(M.check([t(0, 4), t(0, 5), t(0, 6)]).run); assert(!M.check([t(0, 12), t(0, 13), t(0, 1)])); assert(!M.check([t(0, 7), t(0, 7) + 52, t(1, 7)])); assert.equal(M.check([t(0, 7), J, t(1, 7)]).value, 21); assert(!M.check([t(0, 12), t(0, 13), J])); assert(M.check([J, t(0, 12), t(0, 13)]));
  // 求解器跟暴力法比對（小題目）
  const brute = (T, H) => { let best = -1; const go = (L, used) => { if (!L.length) { best = Math.max(best, used); return; } const [a, ...r] = L; for (let m = 0; m < 1 << r.length; m++) { const s = [a, ...r.filter((_, i) => m >> i & 1)]; if (s.length < 3 || s.length > 5) continue; if (M.check(M.order(s)) || perm(s)) go(r.filter((_, i) => !(m >> i & 1)), used); } }; const perm = s => { const js = s.filter(M.joker), n = s.filter(x => !M.joker(x)); if (!js.length) return false; const ins = (a, k) => (k === js.length ? !!M.check(a) : a.some((_, i) => ins([...a.slice(0, i), js[k], ...a.slice(i)], k + 1)) || ins([...a, js[k]], k + 1)); return ins(M.order(n), 0); }; for (let m = 0; m < 1 << H.length; m++) { const h = H.filter((_, i) => m >> i & 1); if (h.length > best) go([...T, ...h], h.length); } return best; };
  for (let k = 0; k < 120 * X; k++) { const pool = [...Array(106).keys()].filter(x => M.joker(x) || (M.num(x) < 7 && M.col(x) < 3)).sort(() => Math.random() - 0.5), H = pool.slice(0, 8), r = M.solve([], H), n = r ? r.flat().length : 0; r.forEach(s => assert(M.check(s), '求解器給了不合法的組合 ' + s)); assert.equal(n, Math.max(0, brute([], H)), `沒找到最佳解 ${H}`); }
  let mx = 0, turns = 0, out = 0; const rp = 8 * X; for (let k = 0; k < rp; k++) { const size = 2 + k % 3, st = run(G, { solo: true, size, level: ['normal', 'hard', 'easy'][k % 3] }, (s, ms = 0) => { mx = Math.max(mx, ms); const all = [...s.sets.flat(), ...s.hands.flat(), ...s.pool]; assert.equal(all.length, 106); assert.equal(new Set(all).size, 106); s.sets.forEach(q => assert(M.check(q))); }); turns += st.n; if (st.win.out) out++; assert.equal(st.win.d.reduce((a, b) => a + b, 0), 0); } log(`數字拼磚：求解器與暴力法一致；${rp} 局平均 ${Math.round(turns / rp)} 手、${out} 局有人出完、單次思考最久 ${mx}ms`);
}
{ // 1A2B
  const M = await load('ab'), { G } = M; assert.deepEqual(M.judge('1234', '1325'), [1, 2]); assert.deepEqual(M.judge('0123', '0123'), [4, 0]); assert.deepEqual(M.judge('1234', '5678'), [0, 0]); assert.equal(M.all(4).length, 5040); assert(!M.valid('1123', 4) && M.valid('0123', 4) && !M.valid('123', 4)); const T = [];
  for (const n of [3, 4, 5]) { const d = M.daily('2026-12-25', n); assert(M.valid(d, n)); assert.equal(d, M.daily('2026-12-25', n)); assert.notEqual(d, M.daily('2026-12-26', n)); } assert(!M.daily('2026-12-25', 5).startsWith(M.daily('2026-12-25', 4)));
  for (const mode of ['daily', 'self', 'duel', 'race']) for (const n4 of [3, 4, 5]) { const st = G.newMatch({ solo: true, mode, n4, size: 3 }, [{ uid: 'a', name: 'a' }], null); assert.equal(st.n, n4, `${mode} 選 ${n4} 位卻變成 ${st.n} 位`); }
  for (const mode of ['self', 'duel', 'race']) for (const n4 of [3, 4, 5]) for (const level of ['easy', 'normal', 'hard']) { let sum = 0; const K = Math.ceil(4 * X); for (let k = 0; k < K; k++) { const st = run(G, { solo: true, mode, n4, size: 4, level }, s => { const v = G.viewFor(s, 0); if (s.phase !== 'over') assert.equal(v.sec, null, '密碼外洩'); }); sum += st.log.length / (mode === 'duel' ? 2 : 1); if (mode === 'duel') { const c = [0, 1].map(i => st.log.filter(l => l.s === i).length); assert(c[st.first] - c[1 - st.first] === 0 || !st.win.s.includes(st.first), '先猜的人多猜一次'); } } if (mode === 'self') T.push(`${n4}位${level[0]}:${(sum / K).toFixed(1)}次`); } log('1A2B：三種玩法都能結束、密碼不外洩；電腦平均 ' + T.join(' '));
}
console.log('六款規則測試通過');
