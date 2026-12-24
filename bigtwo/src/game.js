// 大老二規則（純資料，不碰畫面和網路）：單機、線上、測試共用同一份
// 台灣常見玩法：4 人各 13 張；點數 3 最小、2 最大；花色 ♣ < ♦ < ♥ < ♠。
// 拿到梅花 3 的人先出，第一手一定要含梅花 3。之後輪流出「同樣張數、更大」的牌，或「不要（過）」；
// 其他 3 家都不要，最後出牌的人重新自由出。最先出完的人贏，其他人照剩下的張數扣分。
// 牌型：單張、對子、五張牌（順子、葫蘆、鐵支、同花順）。跟牌要同牌型：順子只能壓順子、葫蘆只能壓葫蘆；
// 只有鐵支和同花順可以壓任何牌（同花順 > 鐵支）。
// 台灣玩法不算「同花」、三條不能單獨出；房間可以打開「同花算牌型」（同花也只能壓同花）。
import { R, S, RANKS, SUITS, counts, consecutive, choose, shuffle, sortHand } from '../../shared/climb/cards.js';

export const N = 4, HAND = 13, FIRST = 0; // 梅花 3 = 點數序 0、花色序 0
export const DEFAULT_CFG = { timer: 20, level: 'normal', flush: false };
export const TYPE_NAME = { single: '單張', pair: '對子', straight: '順子', flush: '同花', full: '葫蘆', four: '鐵支', sf: '同花順' };
// 順子的大小（台灣常見）：34567 最小 … 10JQKA，再來 A2345，2 3456 最大；J Q K A 2 不算順子
const SEQS = [...Array(8).keys()].map(i => [i, i + 1, i + 2, i + 3, i + 4]).concat([[0, 1, 2, 11, 12], [0, 1, 2, 3, 12]]);
const seqKey = rs => SEQS.findIndex(q => q.join() === rs.join());

/** 這幾張牌是什麼牌型；不是合法牌型就回傳 null。key 越大越強（同牌型才比） */
export function combo(ks, flushOk = false) {
  const n = ks.length; if (!n || new Set(ks).size !== n) return null; const s = [...ks].sort((a, b) => a - b), top = s[n - 1];
  if (n === 1) return { t: 'single', n, key: top };
  if (n === 2) return R(s[0]) === R(s[1]) ? { t: 'pair', n, key: top } : null;
  if (n !== 5) return null;
  const c = counts(s), rs = [...c.keys()].sort((a, b) => a - b), flush = s.every(k => S(k) === S(s[0]));
  const q = rs.length === 5 ? seqKey(rs) : -1;
  if (q >= 0) return { t: flush ? 'sf' : 'straight', n, key: q * 100 + top };
  if (flush && flushOk) return { t: 'flush', n, key: top };
  const v = [...c.values()].sort();
  if (v.join() === '2,3') return { t: 'full', n, key: [...c].find(([, x]) => x === 3)[0] };
  if (v.join() === '1,4') return { t: 'four', n, key: [...c].find(([, x]) => x === 4)[0] };
  return null;
}
export const isBomb = c => !!c && (c.t === 'four' || c.t === 'sf');
/** a 能不能壓過 b（b 是 null 表示自由出） */
export function beats(a, b) {
  if (!a) return false; if (!b) return true;
  if (a.t === b.t) return a.key > b.key;
  return a.t === 'sf' || (a.t === 'four' && b.t !== 'sf'); // 不同牌型：只有鐵支、同花順能壓
}
/** 所有能出的牌（提示和電腦用）：單張、對子、五張牌型，篩掉壓不過的、第一手沒含梅花 3 的 */
export function moves(hand, last, mustFirst = false, flushOk = false) {
  const out = [], h = [...hand].sort((a, b) => a - b), add = ks => { const c = combo(ks, flushOk); if (c && beats(c, last) && (!mustFirst || ks.includes(FIRST))) out.push({ ks, c }); };
  const want = n => !last || last.n === n || (last.n < 5 && n === 5);
  if (want(1)) h.forEach(k => add([k]));
  if (want(2)) for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length && R(h[j]) === R(h[i]); j++) add([h[i], h[j]]);
  if (want(5) && h.length >= 5) for (const ks of choose(h, 5)) add(ks);
  return out;
}
export const comboName = c => (c ? TYPE_NAME[c.t] : '');

export function newMatch(cfg, seats, rnd = Math.random) {
  const deck = shuffle([...Array(52).keys()], rnd), hands = Array.from({ length: N }, (_, i) => sortHand(deck.slice(i * HAND, i * HAND + HAND)));
  const first = hands.findIndex(h => h.includes(FIRST));
  const st = {
    gid: Math.floor(rnd() * 1e9).toString(36) + Date.now().toString(36), game: 'bigtwo', cfg: { ...DEFAULT_CFG, ...cfg }, n: N, seats,
    hands, turn: first, first, opening: true, last: null, passes: 0, tr: Array(N).fill(null), played: Array(N).fill(0),
    pile: [], from: 0, la: Array(N).fill(false), // 整局出過的牌（留在桌上）、這一輪從第幾手開始、誰已經喊「拉」
    step: 1, evn: 0, ev: [], rev: 0, phase: 'play', winner: null, order: [], pts: Array(N).fill(0), mult: Array(N).fill(1),
  };
  emit(st, { t: 'deal', first }); return st;
}
function emit(st, e) { e.i = ++st.evn; st.ev.push(e); if (st.ev.length > 30) st.ev.shift(); }
export function waiting(st) { return st.phase === 'play' ? [st.turn] : []; }
export function options(st, s) {
  if (st.phase !== 'play' || st.turn !== s) return null;
  return { lead: !st.last, pass: !!st.last, first: st.opening };
}
/** 剩下的牌是不是「最後一手」：一張，或剛好是一組能一次出完的牌。出牌後剩這樣就要喊「拉」 */
export const isLast = (h, flushOk = false) => !!combo(h, flushOk);
/** 這手為什麼不能出（畫面提示用）；能出回傳空字串 */
export function whyNot(st, s, ks) {
  if (!ks.length) return '先選牌';
  const c = combo(ks, st.cfg.flush);
  if (!c) return ks.length === 3 || ks.length === 4 ? '大老二只能出 1、2 或 5 張' : ks.length > 5 ? '最多出 5 張' : '這幾張不是合法的牌型';
  if (st.opening && !ks.includes(FIRST)) return '第一手一定要含梅花 3';
  const l = st.last && st.last.c;
  if (l && !beats(c, l) && l.n === 5 && c.n === 5 && c.t !== l.t) return isBomb(l) ? `${TYPE_NAME[c.t]}壓不過${TYPE_NAME[l.t]}` : `${TYPE_NAME[c.t]}不能壓${TYPE_NAME[l.t]}：要出更大的${TYPE_NAME[l.t]}，或鐵支、同花順`;
  if (l && !beats(c, l)) return l.n !== c.n && !isBomb(c) ? `要出 ${l.n} 張（${TYPE_NAME[l.t]}）` : `壓不過上家的${TYPE_NAME[l.t]}`;
  return '';
}

/** 執行動作，不合法回傳 false（牌局不變） */
export function act(st, s, a) {
  if (!a || st.phase !== 'play' || s !== st.turn || a.step !== st.step) return false;
  const h = st.hands[s];
  if (a.a === 'pass') {
    if (!st.last) return false; // 自由出的時候不能不要
    st.passes++; st.tr[s] = 'pass'; emit(st, { t: 'pass', s }); st.step++;
    st.turn = (s + 1) % N;
    if (st.passes >= N - 1) { st.passes = 0; st.last = null; st.tr = Array(N).fill(null); st.from = (st.pile || []).length; emit(st, { t: 'clear', s: st.turn }); }
    return true;
  }
  if (a.a !== 'play' || !Array.isArray(a.ks) || !a.ks.every(k => h.includes(k)) || whyNot(st, s, a.ks)) return false;
  const ks = [...a.ks].sort((x, y) => x - y), c = combo(ks, st.cfg.flush);
  for (const k of ks) h.splice(h.indexOf(k), 1);
  st.last = { s, ks, c }; st.passes = 0; st.opening = false; st.tr[s] = ks; st.played[s]++;
  (st.pile ||= []).push({ s, ks, c: { t: c.t, n: c.n } });
  const la = isLast(h, st.cfg.flush); (st.la ||= Array(N).fill(false))[s] = la; // 拉了以後還是可以拆牌：拆完不是一手就取消，再剩一手時再喊一次
  emit(st, { t: 'play', s, ks, c: { t: c.t, n: c.n }, left: h.length, ...(la ? { la: 1 } : {}) }); st.step++;
  if (!h.length) { finish(st, s); return true; }
  st.turn = (s + 1) % N; return true;
}
// 計分：沒出完的人照剩下張數扣分；剩 10 張以上加倍、一張都沒出（13 張）三倍。贏家拿走全部
export function penalty(n) { return n * (n >= HAND ? 3 : n >= 10 ? 2 : 1); }
function finish(st, w) {
  st.phase = 'over'; st.winner = w; const left = st.hands.map(h => h.length);
  st.mult = left.map(n => (n >= HAND ? 3 : n >= 10 ? 2 : 1));
  st.pts = left.map((n, i) => (i === w ? 0 : -penalty(n))); st.pts[w] = -st.pts.reduce((a, b) => a + b, 0);
  st.order = [...Array(N).keys()].sort((a, b) => (a === w ? -1 : b === w ? 1 : left[a] - left[b] || a - b));
  emit(st, { t: 'over', s: w });
}
export function viewFor(st, i) {
  return {
    game: 'bigtwo', gid: st.gid, step: st.step, phase: st.phase, n: N, you: i, cfg: st.cfg, first: st.first, opening: st.opening,
    seats: st.seats.map(s => ({ uid: s.uid || null, name: s.name, z: s.z, ai: !!s.ai, level: s.level, off: !!s.off, auto: s.auto || 0 })),
    cnt: st.hands.map(h => h.length), hand: st.hands[i] ? [...st.hands[i]] : [], turn: st.turn, opt: options(st, i),
    last: st.last ? { s: st.last.s, ks: [...st.last.ks], c: st.last.c } : null, tr: st.tr.map(x => (Array.isArray(x) ? [...x] : x)),
    pile: (st.pile || []).map(x => ({ ...x, ks: [...x.ks] })), from: st.from || 0, la: [...(st.la || Array(N).fill(false))],
    ev: st.ev.slice(), evn: st.evn, winner: st.winner, order: st.order, played: [...st.played],
    hands: st.phase === 'over' ? st.hands.map(h => [...h]) : null, pts: st.phase === 'over' ? [...st.pts] : null, mult: st.phase === 'over' ? [...st.mult] : null,
  };
}
export { RANKS, SUITS };
