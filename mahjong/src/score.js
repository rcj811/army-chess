// 台灣十六張麻將算台
import { counts, isHonor, suitOf, WIND, NAMES } from './tiles.js';
import { decompose, waits, isLigu } from './hand.js';

// 台型說明（遊戲裡的「台數表」也用這一份）
export const TABLE = [
  ['莊家', 1, '莊家胡牌、放槍給莊家、或莊家被自摸'], ['連N拉N', '2N', '莊家每連莊一次加 2 台'],
  ['門清', 1, '沒有吃、碰、明槓，胡別人的牌'], ['自摸', 1, '自己摸到胡的牌'], ['門清自摸', 3, '門清又自摸（不另計門清、自摸）'],
  ['報聽', 1, '宣告聽牌後胡牌'], ['天聽', 8, '自己打出的第一張牌就報聽，而且之前沒人吃碰槓'],
  ['獨聽', 1, '只聽一種牌（邊張、中洞、單吊）'], ['槓上開花', 1, '槓牌補進來的牌自摸'], ['搶槓', 1, '胡別人加槓的那張牌'],
  ['海底撈月', 1, '最後一張牌自摸'], ['河底撈魚', 1, '胡最後一張打出的牌'],
  ['圈風刻', 1, '當圈風牌的刻子'], ['門風刻', 1, '自己門風的刻子（莊家是東）'], ['三元刻', 1, '中、發、白每組刻子 1 台'],
  ['正花', 1, '東：春梅、南：夏蘭、西：秋菊、北：冬竹'], ['花槓', 2, '春夏秋冬或梅蘭菊竹集滿一組（不另計該組正花）'],
  ['半求', 1, '五組都吃碰，單吊自摸'], ['全求', 2, '五組都吃碰，單吊胡別人的牌'],
  ['平胡', 2, '全部順子、無字無花、雙面聽、胡別人的牌'], ['三暗刻', 2, '三組沒碰的刻子'],
  ['碰碰胡', 4, '全部都是刻子'], ['混一色', 4, '一種花色加字牌'], ['小三元', 4, '兩組三元刻加一對三元將（不另計三元刻）'],
  ['四暗刻', 5, '四組暗刻'], ['五暗刻', 8, '五組暗刻'], ['大三元', 8, '中發白三組刻子（不另計三元刻）'], ['小四喜', 8, '三組風刻加風牌將（不另計風刻）'],
  ['清一色', 8, '全部同一種花色'], ['嚦咕嚦咕', 8, '門清七對加一組刻子'], ['八仙過海', 8, '一個人集滿八張花，三家都付'], ['七搶一', 8, '有七張花，搶別人的第八張，由他付'],
  ['人胡', 8, '第一巡、自己還沒摸牌就胡別人的牌'], ['字一色', 16, '全部都是字牌'], ['大四喜', 16, '東南西北四組刻子（不另計風刻）'],
  ['地胡', 16, '閒家摸第一張就自摸，之前沒人吃碰槓'], ['天胡', 24, '莊家配完牌就胡'],
];
const TAI = Object.fromEntries(TABLE.map(([n, t]) => [n, t]));

/** x = { hand:含胡的那張, melds, flowers, win, self, seatWind, roundWind, kong, rob, last, first:'tian'|'di'|'ren', ting:0|1|2 } */
export function score(x) {
  const c = counts(x.hand), open = x.melds.length, openOnly = x.melds.filter(m => m.t !== 'ankan');
  const base = [];
  const add = (l, n, t = TAI[n]) => l.push([n, t]);
  const menqing = openOnly.length === 0, heaven = x.first === 'tian' || x.first === 'di';
  if (x.first === 'tian') add(base, '天胡'); else if (x.first === 'di') add(base, '地胡'); else if (x.first === 'ren') add(base, '人胡');
  if (!heaven) { if (menqing && x.self) add(base, '門清自摸'); else if (menqing) add(base, '門清'); else if (x.self) add(base, '自摸'); }
  if (x.ting === 2) add(base, '天聽'); else if (x.ting) add(base, '報聽');
  if (x.self && x.kong) add(base, '槓上開花');
  if (x.rob) add(base, '搶槓');
  if (x.last) add(base, x.self ? '海底撈月' : '河底撈魚');
  for (const g of [0, 1]) {
    const f = x.flowers.filter(k => Math.floor((k - 34) / 4) === g);
    if (f.length === 4) add(base, '花槓'); else if (f.includes(34 + g * 4 + x.seatWind)) base.push([`正花（${NAMES[34 + g * 4 + x.seatWind]}）`, 1]);
  }
  const all = [...x.hand, ...x.melds.flatMap(m => m.tiles)];
  const suits = new Set(all.filter(k => !isHonor(k)).map(suitOf)), hon = all.some(isHonor);
  if (!suits.size) add(base, '字一色'); else if (suits.size === 1) add(base, hon ? '混一色' : '清一色');
  c[x.win]--; const ws = waits(c, open); c[x.win]++;
  const allOut = openOnly.length === 5;
  if (allOut) add(base, x.self ? '半求' : '全求');
  else if (ws.length === 1 && !x.first) add(base, '獨聽');

  let best = null;
  const take = l => { const t = l.reduce((s, v) => s + v[1], 0); if (!best || t > best.tai) best = { tai: t, list: l }; };
  for (const d of decompose(c, open)) {
    // 胡的那張放在哪一組，會影響暗刻和平胡，全部試過取最高
    const spots = d.sets.map((s, i) => (s.t === 'tri' ? s.k === x.win : x.win >= s.k && x.win <= s.k + 2 && x.win < 27) ? i : -1).filter(i => i >= 0);
    if (d.pair === x.win) spots.push(-1);
    for (const sp of spots) {
      const l = base.slice();
      const tri = [...d.sets.filter(s => s.t === 'tri').map(s => s.k), ...x.melds.filter(m => m.t !== 'chi').map(m => m.k)];
      const an = d.sets.filter((s, i) => s.t === 'tri' && (x.self || i !== sp)).length + x.melds.filter(m => m.t === 'ankan').length;
      if (tri.length === 5) add(l, '碰碰胡');
      if (an === 5) add(l, '五暗刻'); else if (an === 4) add(l, '四暗刻'); else if (an === 3) add(l, '三暗刻');
      const dr = tri.filter(k => k >= 31), wi = tri.filter(k => k >= 27 && k < 31);
      if (dr.length === 3) add(l, '大三元'); else if (dr.length === 2 && d.pair >= 31) add(l, '小三元'); else for (const k of dr) l.push([`${NAMES[k]}刻`, 1]);
      if (wi.length === 4) add(l, '大四喜'); else if (wi.length === 3 && d.pair >= 27 && d.pair < 31) add(l, '小四喜');
      else {
        if (wi.includes(27 + x.roundWind)) l.push([`圈風刻（${WIND[x.roundWind]}）`, 1]);
        if (wi.includes(27 + x.seatWind)) l.push([`門風刻（${WIND[x.seatWind]}）`, 1]);
      }
      if (!tri.length && !hon && !x.flowers.length && !x.self && ws.length > 1 && sp >= 0) {
        const s = d.sets[sp], p = x.win - s.k;
        if ((p === 0 && s.k % 9 !== 6) || (p === 2 && s.k % 9 !== 0)) add(l, '平胡');
      }
      take(l);
    }
  }
  if (open === 0 && isLigu(c)) { const l = base.slice(); add(l, '嚦咕嚦咕'); take(l); }
  return best;
}
