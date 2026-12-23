// 鬥地主電腦：只看自己的手牌、桌上的牌、底牌和每家剩幾張（不偷看）
// 想法（參考 GitHub 上鬥地主啟發式 AI 的思路：先把手牌拆成最少手數、叫分看王/2/炸彈；程式自行撰寫）：
//  叫分：大王 3、小王 2、每張 2 算 1.5、每個炸彈 3、A 算 0.5，越強叫越高
//  自由出：一次出越多張小牌越好（飛機、順子、連對、三帶優先），2、王、炸彈留著控場
//  跟牌：用剛好壓得過的最小牌；隊友（另一個農民）出的牌通常不壓；地主快出完時，農民不計代價擋
//  敵人只剩 1 張時，自由出盡量不出單張
import { moves, isBomb } from './game.js';
import { R, counts } from '../../shared/climb/cards.js';
export const LEVELS = { easy: '簡單', normal: '普通', hard: '困難' };

export function strength(hand) {
  const c = counts(hand); let s = 0;
  if (c.get(14)) s += 3; if (c.get(13)) s += 2; if (c.get(13) && c.get(14)) s += 1;
  s += (c.get(12) || 0) * 1.5 + (c.get(11) || 0) * 0.5;
  for (const [r, n] of c) if (n === 4 && r < 13) s += 3;
  return s;
}
function cost(m, hand) {
  const c = counts(hand), used = counts(m.ks); let x = 0;
  for (const k of m.ks) { const r = R(k); if (r >= 13) x += 7; else if (r === 12) x += 4; else if (r === 11) x += 1; }
  if (isBomb(m.c)) x += 16;
  for (const [r, n] of used) { const have = c.get(r); if (have === 4 && n < 4) x += 8; else if (have > n && m.c.t !== 't1' && m.c.t !== 'p1') x += 1.5; }
  return x;
}
const BONUS = { plane: 4, p1: 4, p2: 4, straight: 3, pairs: 3, t1: 2, t2: 2 };
// 困難電腦：估計「這手牌還要幾手才出得完」——每次挑張數最多（同張數挑最小）的牌型拆掉，數要拆幾次；
// 2、王、炸彈這些控場牌能搶回出牌權，每張抵掉半手
function turns(hand, mv) {
  let h = [...hand], t = 0, ctl = 0;
  for (const k of h) if (R(k) >= 12) ctl += 0.5;
  while (h.length && t < 20) { const ms = mv(h); let b = ms[0]; for (const m of ms) if (m.ks.length > b.ks.length || (m.ks.length === b.ks.length && m.c.key < b.c.key)) b = m; const used = new Set(b.ks); h = h.filter(k => !used.has(k)); t++; if (isBomb(b.c)) ctl += 1; }
  return t - ctl;
}


export function aiAct(v, level = 'normal', rnd = Math.random) {
  const o = v.opt; if (!o) return null; const step = v.step, me = v.you;
  if (o.bid) {
    const s = strength(v.hand) + (level === 'easy' ? rnd() * 3 - 1.5 : 0);
    const want = s >= 8 ? 3 : s >= 6 ? 2 : s >= 4 ? 1 : 0;
    return { a: 'bid', v: want > v.bid ? want : 0, step };
  }
  const last = v.last && v.last.c, ms = moves(v.hand, last), pass = { a: 'pass', step }, play = m => ({ a: 'play', ks: m.ks, step });
  if (!ms.length) return o.pass ? pass : null;
  const done = ms.find(m => m.ks.length === v.hand.length); if (done) return play(done);
  const lord = v.lord, iAmLord = me === lord, enemies = iAmLord ? [0, 1, 2].filter(i => i !== me) : [lord];
  const danger = Math.min(...enemies.map(i => v.cnt[i]));
  if (level === 'easy') {
    if (o.pass && rnd() < 0.3) return pass;
    const cheap = ms.filter(m => !isBomb(m.c)).sort((a, b) => cost(a, v.hand) - cost(b, v.hand) || a.c.key - b.c.key).slice(0, 4);
    return play((cheap.length ? cheap : ms)[Math.floor(rnd() * (cheap.length || ms.length))]);
  }
  const hard = level === 'hard', mv = h => moves(h, null), rest = m => v.hand.filter(k => !m.ks.includes(k));
  if (!last) {
    let best = null, bs = -Infinity;
    for (const m of ms) {
      let s = hard ? -turns(rest(m), mv) * 4 + (BONUS[m.c.t] || 0) * 0.5 - m.c.key * 0.25 - cost(m, v.hand) * 0.6 : m.ks.length * 1.8 + (BONUS[m.c.t] || 0) - m.c.key * 0.3 - cost(m, v.hand);
      if (danger === 1 && m.c.t === 'single') s += hard ? m.c.key * 0.8 - 8 : -5; // 敵人剩一張：不出單張（要出就出大的）
      if (danger === 2 && m.c.t === 'pair') s -= 4;
      s += rnd() * (hard ? 0.3 : 1);
      if (s > bs) { bs = s; best = m; }
    }
    return play(best);
  }
  // 跟牌
  const fromMate = !iAmLord && v.last.s !== lord;
  if (fromMate) { // 隊友的牌：通常不壓；隊友出很大、或地主快出完時更不要搶
    const cheap = ms.filter(m => !isBomb(m.c) && cost(m, v.hand) < 2 && m.c.key <= 8);
    if (!(v.cnt[v.last.s] > 6 && v.cnt[lord] > 6 && cheap.length && v.last.c.key < 6 && rnd() < 0.3)) return pass;
    return play(cheap[0]);
  }
  const base = hard ? turns(v.hand, mv) : 0;
  const sorted = ms.map(m => ({ m, x: cost(m, v.hand) + (hard ? (turns(rest(m), mv) - base + 1) * 3 : 0) })).sort((a, b) => (isBomb(a.m.c) - isBomb(b.m.c)) || a.x - b.x || a.m.c.key - b.m.c.key);
  const pick = sorted[0], urgent = v.cnt[v.last.s] <= (hard ? 2 : 3);
  if (isBomb(pick.m.c)) { // 只剩炸彈壓得過
    if (urgent || v.hand.length <= pick.m.ks.length + 2 || (hard && v.cnt[v.last.s] <= 6)) return play(pick.m);
    return pass;
  }
  if (urgent) return play(hard && v.cnt[v.last.s] === 1 ? sorted.filter(s => !isBomb(s.m.c)).reduce((a, b) => (b.m.c.key > a.m.c.key ? b : a)).m : pick.m);
  if (pick.x >= (hard ? 7 : 6) && v.hand.length > 5 && rnd() < 0.75) return pass;
  return play(pick.m);
}
