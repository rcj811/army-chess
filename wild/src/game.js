// 牌局規則（純資料，不碰畫面和網路）：單機、線上、測試共用同一份
// 每個動作都會留下事件（st.ev），畫面只照事件播動畫
import { SKIP, REV, D2, WILD, W4, COLORS, isWild, col, val, pts, deck, shuffle, sortHand, cardName } from './cards.js';

export const RULES = [
  ['stack', '加牌可以疊', '被加二可以再出加二、加四丟給下一家，加二不能疊在加四上'],
  ['jump', '搶出', '手上有跟檯面一模一樣的牌（同色同號），沒輪到你也能搶著出，從你繼續'],
  ['seven', '7 換牌、0 傳牌', '出 7 指定一個人交換手牌；出 0 全部人的手牌往下傳'],
  ['until', '摸到能出為止', '沒牌可出時一直摸，直到摸到能出的牌'],
  ['chal', '加四可以質疑', '懷疑對方明明有同色牌卻出加四，可以質疑：抓到換他摸，猜錯自己多摸 2 張'],
];
export const PRESETS = {
  classic: ['經典', { stack: false, jump: false, seven: false, until: false, chal: true }],
  party: ['派對', { stack: true, jump: true, seven: false, until: false, chal: false }],
  crazy: ['瘋狂', { stack: true, jump: true, seven: true, until: true, chal: true }],
};
export const DEFAULT_CFG = { n: 4, goal: 200, timer: 20, level: 'normal', ...PRESETS.classic[1] };
export const HAND = 7;

export function newMatch(cfg, seats, rnd = Math.random) {
  const st = {
    gid: Math.floor(rnd() * 1e9).toString(36) + Date.now().toString(36), cfg, n: seats.length, seats, score: seats.map(() => 0), stat: seats.map(() => ({ win: 0, caught: 0, drew: 0 })),
    handNo: 0, step: 0, evn: 0, ev: [], rev: 0, first: Math.floor(rnd() * seats.length),
  };
  deal(st, rnd); return st;
}
export function deal(st, rnd = Math.random) {
  const n = st.n; st.handNo++; st.step++; st.ev = [];
  st.deck = shuffle(deck(), rnd); st.hands = Array.from({ length: n }, () => sortHand(st.deck.splice(0, HAND)));
  const i = st.deck.findIndex(k => !isWild(k) && val(k) < 10); // 第一張翻到數字牌為止
  st.pile = st.deck.splice(i, 1); st.color = col(st.pile[0]);
  st.turn = st.first; st.dir = 1; st.phase = 'play'; st.pend = 0; st.drawn = null; st.called = Array(n).fill(false); st.risk = null; st.bluff = null; st.idle = 0;
  st.void = Array.from({ length: n }, () => []); // 公開資訊：這個人在哪些顏色摸過牌（當時沒有那個顏色）
  st.result = null; st.ready = Array(n).fill(false);
  emit(st, { t: 'deal', k: st.pile[0], first: st.first });
}
function emit(st, e) { e.i = ++st.evn; st.ev.push(e); if (st.ev.length > 40) st.ev.shift(); }
export const nextSeat = (st, s = st.turn, d = 1) => (((s + st.dir * d) % st.n) + st.n) % st.n;
export const top = st => st.pile[st.pile.length - 1];

// 這張牌現在能不能出；不能時回傳原因（給畫面提示用）
export function whyNot({ top: t, color, pend, stack, drawn }, k) {
  if (drawn != null && k !== drawn) return `只能出剛摸到的${cardName(drawn)}，或按「不出」`;
  if (pend) {
    if (!stack) return `你被加 ${pend} 張，只能先摸牌`;
    if (k === W4 || (val(k) === D2 && val(t) === D2)) return '';
    return val(t) === D2 ? '要疊加二或加四，不然就把牌摸起來' : '檯面是加四，只能再疊加四，不然就把牌摸起來';
  }
  if (isWild(k) || col(k) === color || (!isWild(t) && val(k) === val(t))) return '';
  return isWild(t) ? `現在指定${COLORS[color]}色，要出${COLORS[color]}色或變色牌` : `要出${COLORS[color]}色、${['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '「跳過」', '「迴轉」', '「加二」'][val(t)]}，或變色牌`;
}
const ctx = st => ({ top: top(st), color: st.color, pend: st.pend, stack: st.cfg.stack, drawn: st.drawn });
const uniq = a => [...new Set(a)];

export function options(st, s) {
  if (st.phase !== 'play') return null;
  const h = st.hands[s], o = {};
  if (st.turn === s) {
    o.play = uniq(h).filter(k => !whyNot(ctx(st), k));
    if (st.pend) { o.take = st.pend; if (st.bluff) o.chal = true; } else if (st.drawn != null) o.pass = true; else o.draw = true;
  } else if (st.cfg.jump && !st.pend && st.drawn == null && !isWild(top(st)) && h.includes(top(st))) o.jump = [top(st)];
  if (!st.called[s] && (st.risk === s || (st.turn === s && h.length === 2 && o.play.length))) o.call = true;
  if (st.risk != null && st.risk !== s) o.catch = st.risk;
  return Object.keys(o).length ? o : null;
}

function drawN(st, s, n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    if (!st.deck.length) { if (st.pile.length < 2) break; const t = st.pile.pop(); st.deck = shuffle(st.pile); st.pile = [t]; emit(st, { t: 'reshuffle' }); }
    got.push(st.deck.pop());
  }
  st.hands[s].push(...got); sortHand(st.hands[s]); if (got.length) { st.called[s] = false; if (st.risk === s) st.risk = null; st.stat[s].drew += got.length; }
  return got;
}
const move = (st, d = 1) => { st.turn = nextSeat(st, st.turn, d); st.drawn = null; };

function play(st, s, a, jump) {
  const k = a.k, h = st.hands[s], before = st.color, others = h.some(x => x !== k && !isWild(x) && col(x) === before);
  const left = h.length - 1, to = st.n === 2 ? 1 - s : a.to;
  if (isWild(k) && !(Number.isInteger(a.c) && a.c >= 0 && a.c < 4)) return false;
  const swap = st.cfg.seven && val(k) === 7 && left > 0; if (swap && !(Number.isInteger(to) && to >= 0 && to < st.n && to !== s)) return false;
  h.splice(h.indexOf(k), 1); st.pile.push(k); st.color = isWild(k) ? a.c : col(k); st.turn = s; st.drawn = null; st.risk = null; st.idle = 0; st.bluff = null;
  if (isWild(k)) st.void[s] = [];
  emit(st, { t: 'play', s, k, c: st.color, ...(jump ? { jump: 1 } : {}) });
  if (a.call && left === 1 && !st.called[s]) { st.called[s] = true; emit(st, { t: 'call', s }); }
  if (left !== 1) st.called[s] = false;
  if (val(k) === D2 || k === W4) {
    st.pend += k === W4 ? 4 : 2; const v = nextSeat(st);
    if (!left) { const n = st.pend, got = drawN(st, v, n); emit(st, { t: 'draw', s: v, n: got.length, ks: got, hit: 1 }); st.pend = 0; return finish(st, s); }
    if (k === W4 && st.cfg.chal) st.bluff = { s, had: others, c: before };
    const can = st.cfg.stack || st.bluff;
    emit(st, { t: 'plus', s: v, n: st.pend }); move(st);
    if (!can) take(st, v);
  } else {
    if (!left) return finish(st, s);
    if (val(k) === REV) { st.dir *= -1; emit(st, { t: 'rev', s, dir: st.dir }); move(st, st.n === 2 ? 2 : 1); }
    else if (val(k) === SKIP) { emit(st, { t: 'skip', s: nextSeat(st) }); move(st, 2); }
    else {
      if (swap) { [st.hands[s], st.hands[to]] = [st.hands[to], st.hands[s]]; st.void[s] = []; st.void[to] = []; handsMoved(st); emit(st, { t: 'swap', s, to }); }
      else if (st.cfg.seven && val(k) === 0) { const old = st.hands; st.hands = old.map((_, i) => old[nextSeat(st, i, -1)]); st.void = st.void.map(() => []); handsMoved(st); emit(st, { t: 'rotate', dir: st.dir }); }
      move(st);
    }
  }
  // 剩一張卻沒喊：在下一家行動之前，別人可以抓
  if (st.hands[s].length === 1 && !st.called[s]) st.risk = s;
  return true;
}
// 換來的手牌剛好剩一張，不用喊也不會被抓
function handsMoved(st) { st.called = st.hands.map(h => h.length === 1); }
function take(st, s) {
  const got = drawN(st, s, st.pend); emit(st, { t: 'draw', s, n: got.length, ks: got, hit: 1 }); st.void[s] = []; st.pend = 0; st.bluff = null; move(st);
}

/** 執行動作，不合法就回傳 false（牌局不變） */
export function act(st, s, a) {
  if (!a || s < 0 || s >= st.n) return false;
  if (a.a === 'call') { const o = options(st, s); if (!o || !o.call) return false; st.called[s] = true; if (st.risk === s) st.risk = null; emit(st, { t: 'call', s }); return true; }
  if (a.a === 'catch') {
    const r = st.risk; if (st.phase !== 'play' || r == null || r === s || a.s !== r) return false;
    st.risk = null; st.stat[s].caught++; emit(st, { t: 'catch', s, to: r }); const got = drawN(st, r, 2); emit(st, { t: 'draw', s: r, n: got.length, ks: got, hit: 1 }); return true;
  }
  if (a.step !== st.step) return false;
  if (a.a === 'ready') {
    if (st.phase !== 'end' || st.ready[s]) return false; st.ready[s] = true;
    if (st.ready.every(Boolean)) deal(st); return true;
  }
  const o = options(st, s); if (!o) return false;
  if (a.a === 'play') {
    const mine = o.play && o.play.includes(a.k), jump = !mine && o.jump && o.jump.includes(a.k);
    if (!mine && !jump) return false; if (!play(st, s, a, jump)) return false;
  } else if (a.a === 'draw' && o.draw) {
    st.risk = null; if (!st.void[s].includes(st.color)) st.void[s].push(st.color);
    const got = []; let ok = false;
    do { const g = drawN(st, s, 1); if (!g.length) break; got.push(g[0]); ok = !whyNot({ ...ctx(st), drawn: null }, g[0]); } while (st.cfg.until && !ok);
    emit(st, { t: 'draw', s, n: got.length, ks: got });
    if (ok) st.drawn = got[got.length - 1]; else { if (!got.length) st.idle++; move(st); }
    if (st.idle > st.n * 2) finish(st, null); // 牌全在大家手上又沒人能出：比剩牌點數
  } else if (a.a === 'pass' && o.pass) { st.risk = null; emit(st, { t: 'pass', s }); move(st); }
  else if (a.a === 'take' && o.take) { st.risk = null; take(st, s); }
  else if (a.a === 'chal' && o.chal) {
    st.risk = null; const b = st.bluff, n = st.pend; st.bluff = null; st.pend = 0;
    emit(st, { t: 'chal', s, to: b.s, ok: b.had, c: b.c });
    if (b.had) { const g = drawN(st, b.s, n); emit(st, { t: 'draw', s: b.s, n: g.length, ks: g, hit: 1 }); } // 抓到：對方摸，換質疑的人正常出牌
    else { const g = drawN(st, s, n + 2); emit(st, { t: 'draw', s, n: g.length, ks: g, hit: 1 }); move(st); }
  } else return false;
  st.step++; return true;
}

function finish(st, s) {
  const sum = st.hands.map(h => h.reduce((t, k) => t + pts(k), 0));
  if (s == null) s = sum.indexOf(Math.min(...sum));
  const gain = sum.reduce((t, x, i) => t + (i === s ? 0 : x), 0);
  st.score[s] += gain; st.stat[s].win++; st.first = s; st.risk = null; st.bluff = null; st.pend = 0; st.drawn = null;
  st.result = { w: s, gain, sum }; emit(st, { t: 'win', s, gain });
  st.phase = !st.cfg.goal || st.score[s] >= st.cfg.goal ? 'over' : 'end'; return true;
}
// 名次：一局定勝負比剩牌點數，積分賽比總分
export function ranking(v) { return v.seats.map((_, i) => i).sort((a, b) => (v.cfg.goal ? v.score[b] - v.score[a] : 0) || (b === v.result.w) - (a === v.result.w) || v.result.sum[a] - v.result.sum[b]); }

export const waiting = st => (st.phase === 'play' ? [st.turn] : st.phase === 'end' ? st.ready.flatMap((r, i) => (r ? [] : [i])) : []);

/** 某個座位看得到的內容（別人的手牌只給張數） */
export function viewFor(st, s) {
  const open = st.phase !== 'play';
  return {
    gid: st.gid, rev: st.rev, step: st.step, handNo: st.handNo, n: st.n, you: s, cfg: st.cfg, seats: st.seats, score: st.score, stat: st.stat,
    phase: st.phase, turn: st.turn, dir: st.dir, color: st.color, top: top(st), pile: st.pile.slice(-5), left: st.deck.length, pend: st.pend, drawn: st.turn === s ? st.drawn : null, mid: st.drawn != null,
    hand: st.hands[s], cnt: st.hands.map(h => h.length), called: st.called, risk: st.risk, void: st.void, bluffer: st.bluff ? st.bluff.s : null, bluffColor: st.bluff ? st.bluff.c : null,
    hands: open ? st.hands : null, result: st.result, ready: st.ready, opt: options(st, s),
    seen: st.pile.slice(), evn: st.evn, ev: st.ev.map(e => (e.ks && e.s !== s ? { ...e, ks: undefined } : e)),
  };
}
