// 鬥地主規則（純資料，不碰畫面和網路）：單機、線上、測試共用同一份
// 3 人、54 張（含大小王）：每人 17 張，3 張底牌。輪流叫分（1、2、3 分或不叫，每人一次，叫 3 分直接當地主），
// 叫最高的人當地主、拿走底牌先出；另外兩人是農民一隊。點數 3 最小 … A、2、小王、大王最大，不分花色。
// 牌型：單張、對子、三張、三帶一、三帶一對、順子（5 張以上）、連對（3 對以上）、飛機（連續三張，可帶同數量的單張或對子）、
// 四帶二（兩張單或兩對）、炸彈（四張一樣）、王炸（大小王）。炸彈可以壓任何非炸彈，王炸最大。
// 計分：底分 = 叫的分數，每出一個炸彈或王炸 ×2；地主一手沒讓農民出就贏是「春天」×2，農民讓地主只出一手是「反春」×2。
// 地主贏拿兩家各一份，輸了賠兩份。
import { R, RANKS, counts, consecutive, shuffle, sortHand, SJ, BJ } from '../../shared/climb/cards.js';

export const N = 3, HAND = 17, MAXR = 11; // 順子、連對、飛機最多連到 A（點數序 11），2 和王不能連
export const DEFAULT_CFG = { timer: 20, level: 'normal' };
export const TYPE_NAME = { single: '單張', pair: '對子', triple: '三張', t1: '三帶一', t2: '三帶一對', straight: '順子', pairs: '連對', plane: '飛機', p1: '飛機帶翅膀', p2: '飛機帶翅膀', f1: '四帶二', f2: '四帶兩對', bomb: '炸彈', rocket: '王炸' };

/** 這幾張牌是什麼牌型；不是合法牌型回傳 null。同 t、同 n 才能比 key */
export function combo(ks) {
  const n = ks.length; if (!n || new Set(ks).size !== n) return null;
  const c = counts(ks), rs = [...c.keys()].sort((a, b) => a - b), cnt = r => c.get(r) || 0, of = k => rs.filter(r => cnt(r) === k);
  if (n === 1) return { t: 'single', n, key: rs[0] };
  if (n === 2) { if (ks.includes(SJ) && ks.includes(BJ)) return { t: 'rocket', n, key: 99 }; return rs.length === 1 ? { t: 'pair', n, key: rs[0] } : null; }
  if (n === 3) return rs.length === 1 ? { t: 'triple', n, key: rs[0] } : null;
  if (n === 4) { if (rs.length === 1) return { t: 'bomb', n, key: rs[0] }; const t = of(3)[0]; if (t != null) return { t: 't1', n, key: t }; return null; }
  if (n === 5 && of(3).length === 1 && of(2).length === 1) return { t: 't2', n, key: of(3)[0] };
  if (n >= 5 && rs.length === n && consecutive(rs) && rs[n - 1] <= MAXR) return { t: 'straight', n, key: rs[n - 1] };
  if (n >= 6 && n % 2 === 0 && rs.length === n / 2 && rs.every(r => cnt(r) === 2) && consecutive(rs) && rs[rs.length - 1] <= MAXR) return { t: 'pairs', n, key: rs[rs.length - 1] };
  const pl = plane(c, n); if (pl) return pl;
  const q = of(4)[0];
  if (q != null) {
    if (n === 6) return { t: 'f1', n, key: q };
    if (n === 8 && rs.filter(r => r !== q).every(r => cnt(r) === 2 || cnt(r) === 4)) return { t: 'f2', n, key: q };
  }
  return null;
}
// 飛機：m 組連續三張（m ≥ 2），不帶、帶 m 張單、或帶 m 對。有多種看法時取最長、最大的那組三張
function plane(c, n) {
  const tri = [...c.keys()].filter(r => c.get(r) >= 3 && r <= MAXR).sort((a, b) => a - b);
  for (let m = Math.floor(n / 3); m >= 2; m--) {
    for (let i = tri.length - m; i >= 0; i--) {
      const run = tri.slice(i, i + m); if (!consecutive(run)) continue;
      const rest = new Map(c); run.forEach(r => rest.set(r, rest.get(r) - 3)); const left = n - 3 * m, top = run[m - 1];
      if (left === 0) return { t: 'plane', n, key: top };
      if (left === m) { if (!(rest.get(13) && rest.get(14))) return { t: 'p1', n, key: top }; } // 翅膀不能是王炸
      if (left === 2 * m && [...rest].every(([r, x]) => x % 2 === 0 && (x === 0 || r < 13))) return { t: 'p2', n, key: top };
    }
  }
  return null;
}
export const isBomb = c => !!c && (c.t === 'bomb' || c.t === 'rocket');
/** a 能不能壓過 b（b 是 null 表示自由出） */
export function beats(a, b) {
  if (!a) return false; if (!b) return true;
  if (a.t === 'rocket') return true; if (b.t === 'rocket') return false;
  if (a.t === 'bomb') return b.t !== 'bomb' || a.key > b.key;
  if (b.t === 'bomb') return false;
  return a.t === b.t && a.n === b.n && a.key > b.key;
}
export const comboName = c => (c ? TYPE_NAME[c.t] : '');

// ---------- 找出所有能出的牌（提示和電腦用） ----------
// 每個點數挑最小的幾張；帶的牌（翅膀）挑最小、而且盡量不拆炸彈和王炸
function pick(hand, r, k) { return hand.filter(x => R(x) === r).slice(0, k); }
export function moves(hand, last) {
  const h = [...hand].sort((a, b) => a - b), c = counts(h), rs = [...c.keys()].sort((a, b) => a - b), cnt = r => c.get(r) || 0, out = [], seen = new Set();
  const add = ks => { const key = [...ks].sort((a, b) => a - b).join(); if (seen.has(key)) return; const cb = combo(ks); if (cb && beats(cb, last)) { seen.add(key); out.push({ ks, c: cb }); } };
  const kick = (avoid, k, size) => { // 帶 k 份 size 張的小牌，不用 avoid 裡的點數
    const pool = rs.filter(r => !avoid.includes(r) && cnt(r) >= size && cnt(r) < 4 && !(size === 1 && r >= 13 && cnt(13) && cnt(14)));
    const extra = rs.filter(r => !avoid.includes(r) && cnt(r) >= size && !pool.includes(r));
    const use = [...pool, ...extra].slice(0, k); return use.length === k ? use.flatMap(r => pick(h, r, size)) : null;
  };
  const want = t => !last || last.t === t || true; // 跟牌時由 beats 過濾
  if (want()) {
    for (const r of rs) { add(pick(h, r, 1)); if (cnt(r) >= 2) add(pick(h, r, 2)); if (cnt(r) >= 3) { const t = pick(h, r, 3); add(t); const k1 = kick([r], 1, 1); if (k1) add([...t, ...k1]); const k2 = kick([r], 1, 2); if (k2) add([...t, ...k2]); } if (cnt(r) === 4) { const f = pick(h, r, 4); add(f); const s2 = kick([r], 2, 1); if (s2) add([...f, ...s2]); const p2 = kick([r], 2, 2); if (p2) add([...f, ...p2]); } }
    if (cnt(13) && cnt(14)) add([SJ, BJ]);
    // 連續的：順子（≥5 單）、連對（≥3 對）、飛機（≥2 組三張）
    const runs = (need, min) => { const res = []; for (let i = 0; i < rs.length; i++) { const run = []; for (let r = rs[i]; r <= MAXR && cnt(r) >= need; r++) { run.push(r); if (run.length >= min) res.push(run.slice()); } } return res; };
    for (const run of runs(1, 5)) add(run.flatMap(r => pick(h, r, 1)));
    for (const run of runs(2, 3)) add(run.flatMap(r => pick(h, r, 2)));
    for (const run of runs(3, 2)) { const t = run.flatMap(r => pick(h, r, 3)); add(t); const k1 = kick(run, run.length, 1); if (k1) add([...t, ...k1]); const k2 = kick(run, run.length, 2); if (k2) add([...t, ...k2]); }
  }
  return out;
}

// ---------- 牌局 ----------
function deal(st, rnd) {
  const deck = shuffle([...Array(54).keys()], rnd);
  st.hands = Array.from({ length: N }, (_, i) => sortHand(deck.slice(i * HAND, i * HAND + HAND))); st.bottom = sortHand(deck.slice(51));
  st.phase = 'bid'; st.bids = Array(N).fill(null); st.bid = 0; st.lord = null; st.turn = st.bidFirst; st.nbid = 0;
}
export function newMatch(cfg, seats, rnd = Math.random) {
  const st = {
    gid: Math.floor(rnd() * 1e9).toString(36) + Date.now().toString(36), game: 'doudizhu', cfg: { ...DEFAULT_CFG, ...cfg }, n: N, seats,
    bidFirst: Math.floor(rnd() * N), last: null, passes: 0, tr: Array(N).fill(null), played: Array(N).fill(0), bombs: 0, spring: 0,
    step: 1, evn: 0, ev: [], rev: 0, winner: null, order: [], pts: Array(N).fill(0), redeals: 0, seed: Math.floor(rnd() * 1e9),
  };
  deal(st, rnd); emit(st, { t: 'deal', first: st.turn }); return st;
}
function emit(st, e) { e.i = ++st.evn; st.ev.push(e); if (st.ev.length > 30) st.ev.shift(); }
export function waiting(st) { return st.phase === 'bid' || st.phase === 'play' ? [st.turn] : []; }
export function options(st, s) {
  if (st.turn !== s) return null;
  if (st.phase === 'bid') return { bid: [0, 1, 2, 3].filter(v => v === 0 || v > st.bid) };
  if (st.phase === 'play') return { lead: !st.last, pass: !!st.last };
  return null;
}
export function whyNot(st, s, ks) {
  if (!ks.length) return '先選牌';
  const c = combo(ks); if (!c) return '這幾張不是合法的牌型';
  const l = st.last && st.last.c;
  if (l && !beats(c, l)) return l.t !== c.t || l.n !== c.n ? `要出一樣的牌型（${TYPE_NAME[l.t]}${l.n >= 5 && l.t !== 't2' ? ` ${l.n} 張` : ''}），或炸彈` : `壓不過上家的${TYPE_NAME[l.t]}`;
  return '';
}
// 洗牌用的亂數：重發時要能重現（線上換房主也一樣），所以用牌局自己的種子
function seeded(st) { let x = (st.seed + st.redeals * 7919) >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }

export function act(st, s, a) {
  if (!a || s !== st.turn || a.step !== st.step) return false;
  if (st.phase === 'bid') {
    if (a.a !== 'bid') return false; const v = a.v | 0; if (v !== 0 && (v <= st.bid || v > 3)) return false;
    st.bids[s] = v; st.nbid++; emit(st, { t: 'bid', s, v }); st.step++;
    if (v) { st.bid = v; st.lord = s; }
    if (v === 3 || st.nbid >= N) {
      if (!st.bid) { st.redeals++; st.bidFirst = (st.bidFirst + 1) % N; deal(st, seeded(st)); emit(st, { t: 'redeal', first: st.turn }); return true; }
      st.phase = 'play'; st.hands[st.lord] = sortHand([...st.hands[st.lord], ...st.bottom]); st.turn = st.lord; st.mult = st.bid;
      emit(st, { t: 'lord', s: st.lord, bottom: [...st.bottom], bid: st.bid }); return true;
    }
    st.turn = (s + 1) % N; return true;
  }
  if (st.phase !== 'play') return false;
  const h = st.hands[s];
  if (a.a === 'pass') {
    if (!st.last) return false;
    st.passes++; st.tr[s] = 'pass'; emit(st, { t: 'pass', s }); st.step++; st.turn = (s + 1) % N;
    if (st.passes >= N - 1) { st.passes = 0; st.last = null; st.tr = Array(N).fill(null); emit(st, { t: 'clear', s: st.turn }); }
    return true;
  }
  if (a.a !== 'play' || !Array.isArray(a.ks) || !a.ks.every(k => h.includes(k)) || new Set(a.ks).size !== a.ks.length || whyNot(st, s, a.ks)) return false;
  const ks = [...a.ks].sort((x, y) => x - y), c = combo(ks);
  for (const k of ks) h.splice(h.indexOf(k), 1);
  if (isBomb(c)) st.bombs++;
  st.last = { s, ks, c }; st.passes = 0; st.tr[s] = ks; st.played[s]++;
  emit(st, { t: 'play', s, ks, c: { t: c.t, n: c.n }, left: h.length }); st.step++;
  if (!h.length) { finish(st, s); return true; }
  st.turn = (s + 1) % N; return true;
}
export const farmers = st => [...Array(N).keys()].filter(i => i !== st.lord);
function finish(st, w) {
  st.phase = 'over'; st.winner = w; const lordWin = w === st.lord, fs = farmers(st);
  st.spring = lordWin && fs.every(i => !st.played[i]) ? 1 : !lordWin && st.played[st.lord] === 1 ? 2 : 0; // 1 春天、2 反春
  st.mult = st.bid * 2 ** st.bombs * (st.spring ? 2 : 1);
  const v = st.mult; st.pts = [...Array(N).keys()].map(i => (i === st.lord ? (lordWin ? 2 * v : -2 * v) : lordWin ? -v : v));
  st.order = lordWin ? [st.lord, ...fs] : [...fs, st.lord];
  emit(st, { t: 'over', s: w, lordWin });
}
export function viewFor(st, i) {
  return {
    game: 'doudizhu', gid: st.gid, step: st.step, phase: st.phase, n: N, you: i, cfg: st.cfg,
    seats: st.seats.map(s => ({ uid: s.uid || null, name: s.name, z: s.z, ai: !!s.ai, level: s.level, off: !!s.off, auto: s.auto || 0 })),
    cnt: st.hands.map(h => h.length), hand: st.hands[i] ? [...st.hands[i]] : [], turn: st.turn, opt: options(st, i),
    last: st.last ? { s: st.last.s, ks: [...st.last.ks], c: st.last.c } : null, tr: st.tr.map(x => (Array.isArray(x) ? [...x] : x)),
    bids: [...st.bids], bid: st.bid, lord: st.phase === 'bid' ? null : st.lord, bottom: st.phase === 'bid' ? null : [...st.bottom],
    mult: st.phase === 'bid' ? 0 : st.bid * 2 ** st.bombs, bombs: st.bombs, spring: st.spring, redeals: st.redeals,
    ev: st.ev.slice(), evn: st.evn, winner: st.winner, order: st.order, played: [...st.played],
    hands: st.phase === 'over' ? st.hands.map(h => [...h]) : null, pts: st.phase === 'over' ? [...st.pts] : null, total: st.phase === 'over' ? st.mult : 0,
  };
}
export { RANKS };
