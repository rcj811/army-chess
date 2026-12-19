// 電腦玩家：只看 viewFor 給的畫面（看不到別人的手牌和牌牆）
// 思路參考 GitHub EndlessCheng/mahjong-helper（MIT）的「向聽數＋進張數＋危險度」攻守判斷，
// 改成台灣十六張的牌型與台數，程式自行撰寫。
import { counts, isHonor, inSet, suitOf } from './tiles.js';
import { shanten, waits } from './hand.js';

export const LEVELS = { easy: '新手', normal: '牌友', hard: '高手' };

function seen(v) {
  const c = new Array(34).fill(0);
  const own = v.hands[v.you]; for (const k of own) c[k]++; if (v.drawn >= 0 && v.drawn != null) c[v.drawn]++;
  for (const r of v.river) for (const x of r) if (!x.c) c[x.k]++;
  for (const ms of v.melds) for (const m of ms) for (const k of m.tiles) if (k >= 0) c[k]++;
  return c;
}
function ukeire(c, op, sn, vis, n) {
  let t = 0;
  for (let k = 0; k < 34; k++) {
    if (!inSet(n, k) || c[k] >= 4) continue;
    const rest = 4 - vis[k]; if (rest <= 0) continue;
    if (!near(c, k)) continue;
    c[k]++; if (shanten(c, op) < sn) t += rest; c[k]--;
  }
  return t;
}
const near = (c, k) => c[k] || (k < 27 && ((k % 9 > 0 && c[k - 1]) || (k % 9 > 1 && c[k - 2]) || (k % 9 < 8 && c[k + 1]) || (k % 9 < 7 && c[k + 2]))) || c.every((x, i) => !x || i === k);

// 牌的價值：大牌方向（同花色、字牌對子、三元／風牌）
function flavor(v, k, c) {
  let s = 0;
  if (isHonor(k)) {
    const good = k >= 31 || k === 27 + v.round || k === 27 + v.winds[v.you];
    s += c[k] >= 2 ? (good ? 3 : 1.5) : good ? 0.35 : 0;
  } else { const r = k % 9; s += 0.25 * Math.min(r, 8 - r); }
  // 已經偏向某一花色時，留那一色和字牌
  const all = [0, 0, 0, 0]; c.forEach((x, i) => { all[suitOf(i)] += x; });
  for (const m of v.melds[v.you]) all[suitOf(m.tiles[0])] += 3;
  const top = [0, 1, 2].reduce((a, b) => (all[b] > all[a] ? b : a), 0);
  if (v.n === 4 && all[top] + all[3] >= 13) s += suitOf(k) === top ? 2.2 : suitOf(k) === 3 ? 1.2 : 0;
  return s;
}
// 危險度：對報聽或吃碰很多組的人，哪些牌比較安全
function danger(v, k, vis) {
  let d = 0;
  for (let s = 0; s < v.n; s++) {
    if (s === v.you) continue;
    const threat = v.ting[s] ? 3 : v.melds[s].length >= 4 ? 2.2 : v.melds[s].length === 3 ? 1 : v.left < 25 ? 0.6 : 0;
    if (!threat) continue;
    if (v.river[s].some(x => x.k === k)) { d += threat * 0.15; continue; }
    const rest = 4 - vis[k];
    let x = isHonor(k) ? [0.1, 0.6, 1.1, 1.3][Math.max(0, rest)] ?? 1.3 : 1 + 0.12 * Math.min(k % 9, 8 - k % 9);
    const suits = v.melds[s].filter(m => m.k >= 0).map(m => suitOf(m.tiles[0]));
    if (suits.length >= 2 && suits.every(q => q === suits[0] || q === 3)) x *= suitOf(k) === suits.find(q => q < 3) || suitOf(k) === 3 ? 1.7 : 0.5;
    d += threat * x;
  }
  return d;
}
export function chooseDiscard(v, level = 'normal', hand = null) {
  const all = hand || (v.drawn != null && v.drawn >= 0 ? [...v.hands[v.you], v.drawn] : v.hands[v.you].slice());
  const op = v.melds[v.you].length, c = counts(all), vis = seen(v), list = [];
  for (const k of new Set(all)) { c[k]--; list.push({ k, sn: shanten(c, op) }); c[k]++; }
  const min = Math.min(...list.map(x => x.sn));
  for (const x of list) {
    c[x.k]--;
    x.uk = x.sn === min ? ukeire(c, op, x.sn, vis, v.n) : 0;
    c[x.k]++;
    x.v = -100 * (x.sn - min) + x.uk - flavor(v, x.k, c) * (level === 'easy' ? 0.3 : 1);
    if (level === 'easy') x.v += Math.random() * 34;
    else if (level === 'hard' || min > 1) {
      const dg = danger(v, x.k, vis);
      // 高手：離聽牌還遠時，遇到有人聽牌就棄胡打安全牌
      const w = level === 'hard' ? (min <= 0 ? 0.5 : min === 1 ? 2 : 6) : 2.5;
      x.v -= dg * w; if (level === 'hard' && min >= 3 && v.ting.some((t, s) => t && s !== v.you)) x.v += 70 * (x.sn - min);
    }
  }
  list.sort((a, b) => b.v - a.v);
  // 高手：差一兩張聽牌時多想一步——比較「進張之後」還剩多少好牌
  if (level === 'hard' && (min === 1 || min === 2)) {
    for (const x of list.filter(y => y.sn === min).slice(0, min === 1 ? 5 : 3)) {
      c[x.k]--; let sum = 0;
      for (let k = 0; k < 34; k++) {
        const rest = 4 - vis[k]; if (!inSet(v.n, k) || rest <= 0 || c[k] >= 4 || !near(c, k)) continue;
        c[k]++;
        if (shanten(c, op) < min) {
          vis[k]++; let b = 0;
          for (let d = 0; d < 34; d++) if (c[d] && d !== k) { c[d]--; if (shanten(c, op) < min) b = Math.max(b, ukeire(c, op, min - 1, vis, v.n)); c[d]++; }
          vis[k]--; sum += rest * b;
        }
        c[k]--;
      }
      c[x.k]++; x.v += sum / (min === 1 ? 6 : 14);
    }
    list.sort((a, b) => b.v - a.v);
  }
  return { ...list[0], list };
}
export function aiTurn(v, level = 'normal') {
  const o = v.opt, a = { step: v.step };
  if (o.zimo) return { ...a, a: 'zimo' };
  if (v.ting[v.you]) return { ...a, a: 'discard', k: v.drawn };
  const op = v.melds[v.you].length, all = v.drawn != null ? [...v.hands[v.you], v.drawn] : v.hands[v.you], c = counts(all), now = shanten(c, op);
  for (const k of o.kakan) { c[k]--; const s = shanten(c, op); c[k]++; if (s <= now && !(level === 'hard' && v.ting.some((t, i) => t && i !== v.you) && s > 0)) return { ...a, a: 'kakan', k }; }
  for (const k of o.ankan) { c[k] -= 4; const s = shanten(c, op + 1); c[k] += 4; if (s <= now) return { ...a, a: 'ankan', k }; }
  const d = chooseDiscard(v, level), r = { ...a, a: 'discard', k: d.k };
  // 規則：要報聽才能胡 → 聽得到就挑剩最多張的打法報聽
  if (o.ting.length) {
    const vis = seen(v); let best = null;
    for (const k of o.ting) { c[k]--; const n = waits(c, op).reduce((s, x) => s + Math.max(0, 4 - vis[x]), 0); c[k]++; if (n > 0 && (!best || n > best.n || (n === best.n && k === d.k))) best = { k, n }; }
    if (best) return { ...a, a: 'discard', k: best.k, ting: true };
  }
  return r;
}
export function aiClaim(v, level = 'normal') {
  const o = v.opt, a = { step: v.step }, pass = { ...a, a: 'pass' };
  if (o.hu) return { ...a, a: 'hu' };
  const hand = v.hands[v.you], op = v.melds[v.you].length, c = counts(hand), now = shanten(c, op), k = v.claim.k;
  const after = use => { const h = hand.slice(); for (const x of use) h.splice(h.indexOf(x), 1); const cc = counts(h); let m = 9; for (const x of new Set(h)) { cc[x]--; m = Math.min(m, shanten(cc, op + 1)); cc[x]++; } return m; };
  const good = k >= 31 || k === 27 + v.round || k === 27 + v.winds[v.you];
  if (o.kan) { const cc = counts(hand.filter(x => x !== k)); if (shanten(cc, op + 1) <= now && (level !== 'hard' || !v.ting.some(t => t))) return { ...a, a: 'kan' }; }
  const eager = level === 'easy' ? 5 : op > 0 ? 4 : 3;   // 門清時不急著吃碰
  if (o.pon) { const s = after([k, k]); if (s < now && (now <= eager || good)) return { ...a, a: 'pon' }; if (good && s <= now && now >= 1) return { ...a, a: 'pon' }; }
  if (o.chi) {
    let b = null; for (const l of o.chi) { const s = after([l, l + 1, l + 2].filter(x => x !== k)); if (s < now && (!b || s < b.s)) b = { l, s }; }
    if (b && now <= eager) return { ...a, a: 'chi', k: b.l };
  }
  return pass;
}
export const aiAct = (v, level) => (v.phase === 'claim' ? aiClaim(v, level) : aiTurn(v, level));
