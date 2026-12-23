// 大老二電腦：只看自己的手牌、桌上的牌和每家剩幾張（不偷看）
// 想法（參考 GitHub 上台灣大老二 AI 的啟發式，程式自行撰寫）：
//  1. 能一次出完就出完
//  2. 自由出時先清小牌：能一次出掉多張小牌的五張牌型、對子優先；2、A、鐵支、同花順留著當控制牌
//  3. 跟牌時出「剛好壓得過」的最小牌；要動用 2 或炸彈才壓得過，除非有人快出完，否則不要
//  4. 下家只剩 1 張時，自由出不出單張（要出就出最大的單張）；有人快出完時，跟牌就用大牌擋
//  5. 盡量不拆對子、葫蘆、鐵支
import { moves, isBomb } from './game.js';
import { R, counts } from '../../shared/climb/cards.js';
export const LEVELS = { easy: '簡單', normal: '普通', hard: '困難' };

function cost(m, hand) {
  const c = counts(hand), used = counts(m.ks); let x = 0;
  for (const k of m.ks) { if (R(k) === 12) x += 6; else if (R(k) === 11) x += 2; }
  if (isBomb(m.c)) x += 14;
  if (m.ks.length < 5) for (const [r, n] of used) { const have = c.get(r); if (have > n) x += have === 4 ? 5 : 2; } // 拆了對子、三張、四張
  return x;
}
const avgR = ks => ks.reduce((a, k) => a + R(k), 0) / ks.length;
// 困難電腦：估計「這手牌還要幾手才出得完」——每次挑張數最多（同張數挑最小）的牌型拆掉，數要拆幾次；
// 2、王、炸彈這些控場牌能搶回出牌權，每張抵掉半手
function turns(hand, mv) {
  let h = [...hand], t = 0, ctl = 0;
  for (const k of h) if (R(k) >= 12) ctl += 0.5;
  while (h.length && t < 20) { const ms = mv(h); let b = ms[0]; for (const m of ms) if (m.ks.length > b.ks.length || (m.ks.length === b.ks.length && m.c.key < b.c.key)) b = m; const used = new Set(b.ks); h = h.filter(k => !used.has(k)); t++; if (isBomb(b.c)) ctl += 1; }
  return t - ctl;
}


export function aiAct(v, level = 'normal', rnd = Math.random) {
  const o = v.opt; if (!o) return null; const step = v.step, me = v.you, n = v.n;
  const last = v.last && v.last.c, ms = moves(v.hand, last, v.opening, v.cfg.flush);
  const pass = { a: 'pass', step };
  if (!ms.length) return o.pass ? pass : null;
  const play = m => ({ a: 'play', ks: m.ks, step });
  const done = ms.find(m => m.ks.length === v.hand.length); if (done) return play(done);
  const others = [...Array(n).keys()].filter(i => i !== me), danger = Math.min(...others.map(i => v.cnt[i])), nextOne = v.cnt[(me + 1) % n] === 1;
  if (level === 'easy') {
    if (o.pass && rnd() < 0.3) return pass;
    const cheap = ms.filter(m => !isBomb(m.c)).sort((a, b) => cost(a, v.hand) - cost(b, v.hand) || a.c.key - b.c.key).slice(0, 4);
    return play((cheap.length ? cheap : ms)[Math.floor(rnd() * (cheap.length || ms.length))]);
  }
  const hard = level === 'hard', mv = h => moves(h, null, false, v.cfg.flush), rest = m => v.hand.filter(k => !m.ks.includes(k));
  if (!last) {
    // 自由出：分數高的先出
    let best = null, bs = -Infinity;
    for (const m of ms) {
      let s = hard ? -turns(rest(m), mv) * 4 - avgR(m.ks) * 0.35 - cost(m, v.hand) * 0.6 : m.ks.length * 2.3 - avgR(m.ks) * 0.45 - cost(m, v.hand);
      if (nextOne && m.ks.length === 1) s += hard ? R(m.ks[0]) * 0.9 - 6 : -4; // 下家剩一張：不給他出單張的機會
      if (danger <= 2 && m.ks.length >= 2) s += 3;
      s += rnd() * (hard ? 0.3 : 1.2);
      if (s > bs) { bs = s; best = m; }
    }
    return play(best);
  }
  // 跟牌：同牌型裡最小、代價最低的
  const base = hard ? turns(v.hand, mv) : 0;
  const sorted = ms.map(m => ({ m, x: cost(m, v.hand) + (hard ? (turns(rest(m), mv) - base + 1) * 3 : 0) })).sort((a, b) => (isBomb(a.m.c) - isBomb(b.m.c)) || a.x - b.x || a.m.c.key - b.m.c.key);
  const pick = sorted[0], urgent = danger <= 2 && v.last.s !== me, lastOne = v.cnt[v.last.s] === 1;
  if (urgent) { // 有人快出完：困難的電腦在對手只剩 1 張時用最大的擋，其他時候用剛好壓得過的
    const sameType = ms.filter(m => !isBomb(m.c)); const pool = sameType.length ? sameType : ms;
    return play(hard && lastOne ? pool.reduce((a, b) => (b.c.key > a.c.key ? b : a)) : pick.m);
  }
  if (pick.x >= 5 && v.hand.length > (hard ? 3 : 4) && rnd() < (hard ? 0.9 : 0.7)) return pass; // 要用 2、炸彈才壓得過：先留著
  return play(pick.m);
}
