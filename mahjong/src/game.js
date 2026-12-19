// 牌局引擎（純邏輯，不碰畫面和網路）。整個狀態是一個可以轉成 JSON 的物件，
// 房主斷線時，下一位接手的人讀到這份狀態就能原封不動接著打。
import { fullSet, shuffle, isFlower, counts, deadWall, random } from './tiles.js';
import { isWin, waits, shanten } from './hand.js';
import { score } from './score.js';

export const DEFAULT_CFG = { n: 4, base: 100, tai: 20, rounds: 1, multi: true, timer: 20, level: 'normal' };
const sortHand = h => h.sort((a, b) => a - b);

export function newMatch(cfg, seats, rnd = random) {
  cfg = { ...DEFAULT_CFG, ...cfg };
  const st = { gid: Date.now().toString(36) + Math.floor(rnd() * 1e6).toString(36), cfg, n: cfg.n, seats, score: seats.map(() => 0), first: Math.floor(rnd() * cfg.n), streak: 0, round: 0, handNo: 0, step: 0, evn: 0, ev: [], stat: seats.map(() => ({ hu: 0, zimo: 0, gun: 0, max: 0 })) };
  st.dealer = st.first;
  deal(st, rnd);
  return st;
}
export const seatWind = (st, s) => { const d = (s - st.dealer + st.n) % st.n; return st.n === 2 ? d * 2 : d; };
export const nextSeat = (st, s) => (s + 1) % st.n;
export const left = st => Math.max(0, st.wall.length - st.head - st.tail - deadWall(st.n));

function emit(st, e) { st.ev.push({ i: ++st.evn, ...e }); if (st.ev.length > 40) st.ev.splice(0, st.ev.length - 40); }

export function deal(st, rnd = random) {
  const n = st.n, z = v => Array.from({ length: n }, v);
  Object.assign(st, {
    wall: shuffle(fullSet(n), rnd), head: 0, tail: 0, hands: z(() => []), melds: z(() => []), flowers: z(() => []), river: z(() => []),
    ting: z(() => 0), passHu: z(() => false), acted: z(() => 0), turn: st.dealer, phase: 'play', drawn: null, kong: false, claim: null, result: null, called: false, ready: z(() => false), lastDiscard: null,
  });
  st.handNo++; st.step++; st.ev = [];
  emit(st, { t: 'deal', s: st.dealer, dice: [0, 0, 0].map(() => 1 + Math.floor(rnd() * 6)) });
  for (let r = 0; r < 16; r++) for (let i = 0; i < n; i++) st.hands[(st.dealer + i) % n].push(st.wall[st.head++]);
  st.hands[st.dealer].push(st.wall[st.head++]);
  // 補花：從莊家開始
  for (let i = 0; i < n; i++) {
    const s = (st.dealer + i) % n;
    for (;;) {
      const j = st.hands[s].findIndex(isFlower); if (j < 0) break;
      const k = st.hands[s].splice(j, 1)[0];
      if (flower(st, s, k)) return st;
      st.hands[s].push(tailTile(st));
    }
    sortHand(st.hands[s]);
  }
  const d = st.dealer; st.drawn = st.hands[d].pop(); // 莊家第 17 張當作剛摸進來的
  return st;
}
const tailTile = st => st.wall[st.wall.length - 1 - st.tail++];
// 亮一張花；湊成八仙過海或七搶一就直接結束這局
function flower(st, s, k) {
  st.flowers[s].push(k); emit(st, { t: 'hua', s, k });
  if (st.flowers[s].length === 8) { finish(st, [{ s, from: -1, tai: 8, list: [['八仙過海', 8]] }], k); return true; }
  for (let o = 0; o < st.n; o++) {
    if (o !== s && st.flowers[o].length === 7) { finish(st, [{ s: o, from: s, tai: 8, list: [['七搶一', 8]] }], k); return true; }
    if (o !== s && st.flowers[s].length === 7 && st.flowers[o].length === 1) { finish(st, [{ s, from: o, tai: 8, list: [['七搶一', 8]] }], st.flowers[o][0]); return true; }
  }
  return false;
}
function draw(st, s, tail = false) {
  st.turn = s; st.phase = 'play'; st.claim = null; st.kong = tail; st.step++; st.passHu[s] = false;
  for (;;) {
    if (left(st) <= 0) return flow(st);
    const k = tail ? tailTile(st) : st.wall[st.head++];
    if (isFlower(k)) { if (flower(st, s, k)) return; tail = true; continue; }
    st.drawn = k; emit(st, { t: 'draw', s, k, tail: tail ? 1 : 0 }); return;
  }
}
function flow(st) { emit(st, { t: 'flow' }); st.drawn = null; st.phase = 'end'; st.claim = null; st.step++; st.result = { flow: true, wins: [], delta: st.seats.map(() => 0), keep: true, wait: st.hands.map((h, i) => waits(counts(h), st.melds[i].length)) }; advance(st); }

// ---------- 能做什麼 ----------
function winInfo(st, s, k, self, extra = {}) {
  const hand = [...st.hands[s], k];
  if (!isWin(counts(hand), st.melds[s].length)) return null;
  const untouched = !st.called && st.acted[s] === 0;
  const first = untouched ? (self ? (s === st.dealer ? 'tian' : 'di') : 'ren') : null;
  return score({ hand, melds: st.melds[s], flowers: st.flowers[s], win: k, self, seatWind: seatWind(st, s), roundWind: st.round, kong: st.kong, last: left(st) === 0, first: st.kong ? null : first, ting: st.ting[s], ...extra });
}
// 必須先報聽才能胡；開局還沒動過（天胡、地胡、人胡）例外
const mayWin = (st, s) => !!st.ting[s] || (!st.called && st.acted[s] === 0);
export function turnOptions(st, s) {
  if (st.phase !== 'play' || st.turn !== s) return null;
  const o = { discard: true, zimo: false, ankan: [], kakan: [], ting: [] };
  if (st.drawn != null && winInfo(st, s, st.drawn, true)) { if (mayWin(st, s)) o.zimo = true; else o.noTing = true; }
  if (st.ting[s]) { o.only = st.drawn; return o; }
  if (st.drawn != null && left(st) > 0) {
    const c = counts([...st.hands[s], st.drawn]);
    c.forEach((v, k) => { if (v === 4) o.ankan.push(k); if (v && st.melds[s].some(m => m.t === 'pon' && m.k === k)) o.kakan.push(k); });
  }
  // 打哪些牌可以報聽
  const all = st.drawn == null ? st.hands[s] : [...st.hands[s], st.drawn], c = counts(all), op = st.melds[s].length;
  if (left(st) > 0 && (shanten(c, op) <= 0 || isWin(c, op))) for (const k of new Set(all)) { c[k]--; if (waits(c, op).length) o.ting.push(k); c[k]++; }
  return o;
}
function claimOptions(st, s, k, from, rob) {
  const o = {}; const c = counts(st.hands[s]);
  if (!st.passHu[s] && mayWin(st, s) && winInfo(st, s, k, false, { kong: false, rob })) o.hu = true;
  if (rob || st.ting[s]) return o.hu ? o : null;
  if (left(st) > 0) {
    if (c[k] >= 2) o.pon = true;
    if (c[k] === 3) o.kan = true;
    if (s === nextSeat(st, from) && k < 27) {
      const r = k % 9, l = [];
      for (const d of [-2, -1, 0]) { const b = k + d; if (r + d < 0 || r + d > 6) continue; if ([b, b + 1, b + 2].every(x => x === k || c[x])) l.push(b); }
      if (l.length) o.chi = l;
    }
  }
  return Object.keys(o).length ? o : null;
}
function openClaim(st, k, from, rob) {
  const opt = {}; let any = false;
  for (let s = 0; s < st.n; s++) if (s !== from) { const o = claimOptions(st, s, k, from, rob); if (o) { opt[s] = o; any = true; } }
  if (!any) return false;
  st.phase = 'claim'; st.claim = { k, from, rob: rob ? 1 : 0, opt, resp: {} }; st.step++; return true;
}
// 還在等誰（座位號碼）
export function waiting(st) {
  if (st.phase === 'play') return [st.turn];
  if (st.phase === 'claim') return Object.keys(st.claim.opt).map(Number).filter(s => !st.claim.resp[s]);
  if (st.phase === 'end') return st.seats.map((_, i) => i).filter(i => !st.ready[i]);
  return [];
}

// ---------- 執行動作：回傳 true 表示有效 ----------
export function act(st, s, a, rnd = random) {
  if (!a || a.step !== st.step) return false;
  if (st.phase === 'end') { if (a.a !== 'ready' || st.ready[s]) return false; st.ready[s] = true; if (!waiting(st).length) { st.result.over ? (st.phase = 'over', st.step++) : (applyNext(st), deal(st, rnd)); } return true; }
  if (st.phase === 'claim') return claimAct(st, s, a);
  if (st.phase !== 'play' || st.turn !== s) return false;
  const o = turnOptions(st, s), h = st.hands[s];
  if (a.a === 'zimo') { if (!o.zimo) return false; const w = winInfo(st, s, st.drawn, true); emit(st, { t: 'hu', s, self: 1, k: st.drawn }); finish(st, [{ s, from: -1, ...w }], st.drawn); return true; }
  if (a.a === 'ankan') {
    if (!o.ankan.includes(a.k)) return false;
    putBack(st, s); st.hands[s] = h.filter(x => x !== a.k); st.melds[s].push({ t: 'ankan', k: a.k, tiles: [a.k, a.k, a.k, a.k], from: s });
    st.called = true; emit(st, { t: 'kan', s, k: a.k, kind: 'ankan' }); draw(st, s, true); return true;
  }
  if (a.a === 'kakan') {
    if (!o.kakan.includes(a.k)) return false;
    putBack(st, s); h.splice(h.indexOf(a.k), 1); const m = st.melds[s].find(x => x.t === 'pon' && x.k === a.k); m.t = 'kakan'; m.tiles.push(a.k);
    st.called = true; emit(st, { t: 'kan', s, k: a.k, kind: 'kakan' }); st.lastDiscard = null;
    if (!openClaim(st, a.k, s, true)) draw(st, s, true);
    return true;
  }
  if (a.a === 'discard') {
    const k = a.k; if (st.ting[s] && k !== st.drawn) return false;
    const tsumo = st.drawn === k && !a.hand;
    if (!tsumo && !h.includes(k) && st.drawn !== k) return false;
    if (a.ting && !o.ting.includes(k)) return false;
    if (tsumo || !h.includes(k)) st.drawn = null; else { h.splice(h.indexOf(k), 1); putBack(st, s); }
    if (a.ting && !st.ting[s]) { st.ting[s] = !st.called && st.acted[s] === 0 ? 2 : 1; emit(st, { t: 'ting', s, v: st.ting[s] }); }
    st.acted[s]++; st.kong = false; st.river[s].push({ k, t: a.ting ? 1 : 0, m: tsumo ? 1 : 0 }); st.lastDiscard = { s, k };
    emit(st, { t: 'discard', s, k, m: tsumo ? 1 : 0 });
    if (!openClaim(st, k, s, false)) draw(st, nextSeat(st, s));
    return true;
  }
  return false;
}
function putBack(st, s) { if (st.drawn != null) { st.hands[s].push(st.drawn); st.drawn = null; sortHand(st.hands[s]); } }

const PRI = { hu: 3, kan: 2, pon: 2, chi: 1, pass: 0 };
function claimAct(st, s, a) {
  const c = st.claim, o = c.opt[s]; if (!o || c.resp[s]) return false;
  if (a.a === 'chi') { if (!o.chi || !o.chi.includes(a.k)) return false; } else if (a.a !== 'pass' && !o[a.a]) return false;
  if (!(a.a in PRI)) return false;
  c.resp[s] = { a: a.a, k: a.k ?? null };
  if (o.hu && a.a !== 'hu') st.passHu[s] = true; // 過水：到自己下次摸牌前不能胡別人的牌
  resolve(st); return true;
}
function resolve(st) {
  const c = st.claim, order = []; for (let i = 1; i < st.n; i++) order.push((c.from + i) % st.n);
  const pend = order.filter(s => c.opt[s] && !c.resp[s]);
  const maxOf = s => Math.max(...Object.keys(c.opt[s]).map(x => PRI[x]));
  const done = order.filter(s => c.resp[s]);
  const hus = done.filter(s => c.resp[s].a === 'hu');
  const pendHu = pend.filter(s => c.opt[s].hu);
  if (hus.length) {
    if (st.cfg.multi ? pendHu.length : pendHu.some(s => order.indexOf(s) < order.indexOf(hus[0]))) return;
    const win = st.cfg.multi ? hus : [hus[0]];
    const ws = win.map(s => ({ s, from: c.from, ...winInfo(st, s, c.k, false, { kong: false, rob: !!c.rob }) }));
    for (const s of win) emit(st, { t: 'hu', s, from: c.from, k: c.k });
    if (c.rob) { const m = st.melds[c.from].find(x => x.t === 'kakan' && x.k === c.k); if (m) { m.t = 'pon'; m.tiles.pop(); } } else st.river[c.from].at(-1).c = 2;
    return finish(st, ws, c.k);
  }
  let best = null; for (const s of done) if (c.resp[s].a !== 'pass' && (best == null || PRI[c.resp[s].a] > PRI[c.resp[best].a])) best = s;
  const bp = best == null ? 0 : PRI[c.resp[best].a];
  if (pend.some(s => maxOf(s) > bp || (bp === 0))) return;
  if (best == null) return c.rob ? draw(st, c.from, true) : draw(st, nextSeat(st, c.from));
  const r = c.resp[best], k = c.k, h = st.hands[best], rm = x => h.splice(h.indexOf(x), 1);
  st.river[c.from].at(-1).c = 1; st.called = true; st.lastDiscard = null;
  if (r.a === 'chi') { const t = [r.k, r.k + 1, r.k + 2].filter(x => x !== k); t.forEach(rm); st.melds[best].push({ t: 'chi', k: r.k, tiles: [t[0], k, t[1]], got: k, from: c.from }); }
  else { const n = r.a === 'kan' ? 3 : 2; for (let i = 0; i < n; i++) rm(k); st.melds[best].push({ t: r.a, k, tiles: new Array(n + 1).fill(k), got: k, from: c.from }); }
  emit(st, { t: r.a, s: best, from: c.from, k, low: r.k, kind: r.a === 'kan' ? 'kan' : undefined });
  st.claim = null;
  if (r.a === 'kan') return draw(st, best, true);
  st.turn = best; st.phase = 'play'; st.drawn = null; st.kong = false; st.step++; st.passHu[best] = false;
}

// ---------- 結算 ----------
function finish(st, wins, k) {
  const { base, tai } = st.cfg, delta = st.seats.map(() => 0), bonus = 2 * st.streak + 1;
  for (const w of wins) {
    w.pay = [];
    const payers = w.from >= 0 ? [w.from] : st.seats.map((_, i) => i).filter(i => i !== w.s);
    for (const p of payers) {
      const d = w.s === st.dealer || p === st.dealer ? bonus : 0, v = base + tai * (w.tai + d);
      w.pay.push({ p, tai: w.tai + d, dealer: d, v }); delta[w.s] += v; delta[p] -= v;
    }
    const q = st.stat[w.s]; q.hu++; if (w.from < 0) q.zimo++; else st.stat[w.from].gun++;
    q.max = Math.max(q.max, ...w.pay.map(x => x.tai));
  }
  delta.forEach((v, i) => { st.score[i] += v; });
  st.phase = 'end'; st.claim = null; st.step++;
  st.result = { flow: false, wins, k, delta, streak: st.streak, dealer: st.dealer, keep: wins.some(w => w.s === st.dealer) };
  advance(st);
}
// 決定下一局的莊家、圈風；整場結束就標記 over。真正換莊在 deal 之前套用
function advance(st) {
  const r = st.result; st.ready = st.seats.map(() => false);
  r.label = handLabel(st); r.dealer = st.dealer; r.streak = st.streak; r.round = st.round;
  r.seatWind = st.seats.map((_, i) => seatWind(st, i));
  if (r.keep) r.next = { dealer: st.dealer, streak: st.streak + 1, round: st.round };
  else { const d = nextSeat(st, st.dealer), round = st.round + (d === st.first ? 1 : 0); r.next = { dealer: d, streak: 0, round }; if (round >= st.cfg.rounds) r.over = true; }
}
// 下一局開始前套用換莊
export function applyNext(st) { if (st.result && st.result.next) { Object.assign(st, st.result.next); } }
export const handLabel = st => `${'東南西北'[st.round % 4]}風圈・${'東南西北'[((st.dealer - st.first + st.n) % st.n) % 4]}局${st.streak ? `・連${st.streak}拉${st.streak}` : ''}`;

// ---------- 每個人看到的畫面（別人的手牌、牌牆都不會送出去） ----------
export function viewFor(st, me) {
  const open = st.phase === 'end' || st.phase === 'over';
  const v = {
    gid: st.gid, you: me, n: st.n, cfg: st.cfg, seats: st.seats, score: st.score, dealer: st.dealer, first: st.first, streak: st.streak, round: st.round, handNo: st.handNo, step: st.step, stat: st.stat,
    label: open && st.result ? st.result.label : handLabel(st), left: left(st), wallUsed: [st.head, st.tail], turn: st.turn, phase: st.phase, ting: st.ting, river: st.river, flowers: st.flowers, ready: st.ready, lastDiscard: st.lastDiscard,
    winds: open && st.result ? st.result.seatWind : st.seats.map((_, i) => seatWind(st, i)),
    hands: st.hands.map((h, i) => (i === me || open ? h : h.length)),
    drawn: st.phase === 'play' ? (st.turn === me ? st.drawn : st.drawn == null ? null : -1) : null,
    melds: st.melds.map((ms, i) => ms.map(m => (m.t === 'ankan' && i !== me && !open ? { t: 'ankan', k: -1, tiles: [-1, -1, -1, -1], from: m.from } : m))),
    result: st.result && open ? st.result : null, opt: null, pass: !!st.passHu[me], // pass：過水中
   
    ev: st.ev.map(e => ((e.t === 'draw' && e.s !== me) || (e.kind === 'ankan' && e.s !== me) ? { ...e, k: -1 } : e)),
  };
  if (st.phase === 'claim') v.claim = { k: st.claim.k, from: st.claim.from, rob: st.claim.rob, mine: st.claim.resp[me] || null };
  if (st.phase === 'play') v.opt = turnOptions(st, me);
  else if (st.phase === 'claim') v.opt = st.claim.resp[me] ? null : st.claim.opt[me] || null;
  return v;
}
