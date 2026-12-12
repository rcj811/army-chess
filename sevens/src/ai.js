// 電腦出牌：只看自己的手牌和桌上的牌（不偷看）
// 想法參考 GitHub zaymonoid/fan-tan-strategy 的啟發式，程式自行撰寫：
//  1. 下一張也在自己手上的牌先出——出了別人還是接不上，自己卻離出完更近
//  2. 同一個方向後面還有自己的牌，要早點打通，不然最後自己會卡住
//  3. 自己在這個方向的最後一張（後面全是別人的牌）盡量留著，卡住別人
//  4. 某個花色只有一張 7，能不開就不開
//  5. 沒牌可接要蓋牌時：蓋掉的牌後面（離 7 更遠）的牌永遠出不去，所以算「蓋這張會害死自己幾點」，挑最便宜的；
//     困難的電腦還會想：蓋住關鍵牌，別人在那個方向的牌也全卡死
import { suit, rank, card } from './game.js';
export const LEVELS = { easy: '簡單', normal: '普通', hard: '困難' };

function score(k, hand, v, hard, rnd) {
  const s = suit(k), r = rank(k), mine = new Set(hand.filter(x => suit(x) === s).map(rank));
  const dirs = r === 7 ? [-1, 1] : r < 7 ? [-1] : [1];
  let sc = 0;
  for (const d of dirs) {
    let far = 0, gap = 0, next = mine.has(r + d);
    for (let x = r + d; x >= 1 && x <= 13; x += d) if (mine.has(x)) far = Math.abs(x - r);
    for (let x = r + d; Math.abs(x - r) < far; x += d) if (!mine.has(x)) gap++;
    if (next) sc += 10;
    if (far) sc += far * 1.5 - gap * (hard ? 0.6 : 0.3);
    else sc -= r === 7 ? 6 : 4; // 這個方向後面沒有自己的牌：出了只是幫別人
  }
  if (r === 7 && mine.size === 1) sc -= 100;
  if (hard) {
    // 有人快出完了：別再放牌給他們接
    const danger = v.cnt.some((c, i) => i !== v.you && c <= 3);
    if (danger) sc -= dirs.every(d => !mine.has(r + d)) ? 15 : 0;
    // A 和 K 不會幫到任何人，有空就出
    if (r === 1 || r === 13) sc += 4;
  }
  return sc;
}

// rnd：亂數來源（測試傳固定種子，結果才能重現）
export function aiAct(v, level = 'normal', rnd = Math.random) {
  const o = v.opt; if (!o) return null;
  if (o.cover) return { a: 'cover', k: coverPick(v, level, rnd), step: v.step };
  const p = o.play; if (p.length === 1) return { a: 'play', k: p[0], step: v.step };
  if (level === 'easy' && rnd() < 0.65) return { a: 'play', k: p[Math.floor(rnd() * p.length)], step: v.step };
  const hard = level === 'hard';
  let best = p[0], bs = -Infinity;
  for (const k of p) { const s = score(k, v.hand, v, hard, rnd) + rnd() * (hard ? 0.2 : 1.5); if (s > bs) { bs = s; best = k; } }
  return { a: 'play', k: best, step: v.step };
}
// 蓋這張牌的代價：自己因此出不去的點數（含這張），困難再扣掉別人被卡死的點數
function coverPick(v, level, rnd) {
  const h = v.hand, mine = new Set(h), seen = new Set(v.mycov);
  v.rows.forEach((r, s) => { if (r) for (let x = r[0]; x <= r[1]; x++) seen.add(card(s, x)); });
  let best = h[0], bc = Infinity;
  for (const k of h) {
    const s = suit(k), r = rank(k), dirs = r === 7 ? [-1, 1] : r < 7 ? [-1] : [1];
    let me = r, them = 0;
    for (const d of dirs) for (let x = r + d; x >= 1 && x <= 13; x += d) { const c = card(s, x); if (mine.has(c)) me += x; else if (!seen.has(c)) them += x; }
    const cost = me - (level === 'hard' ? 0.35 : level === 'normal' ? 0.1 : 0) * them + (level === 'easy' ? rnd() * 8 : rnd() * 0.5);
    if (cost < bc) { bc = cost; best = k; }
  }
  return best;
}
