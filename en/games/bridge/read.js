// 每一叫代表什麼（自然制＋Stayman＋Blackwood，見 docs/designs/bridge-ai-test.md 第 4 節）。電腦叫牌、解讀夥伴、提示說明都只認這一份
export const SUIT = ['clubs', 'diamonds', 'hearts', 'spades'], N = 4, lv = b => Math.floor(b / 5) + 1, st = b => b % 5, B = (l, s) => (l - 1) * 5 + s, isB = b => typeof b === 'number';
export const suitOf = c => Math.floor(c / 13), rank = c => c % 13;
export const hcp = h => h.reduce((a, c) => a + Math.max(0, rank(c) - 8), 0), lens = h => { const l = [0, 0, 0, 0]; h.forEach(c => l[suitOf(c)]++); return l; };
/** 支持夥伴花色時的點數：大牌點＋短門（有 4 張以上支持時，缺門 5、單張 3、雙張 1；3 張支持時 3、2、1），有 5 張以上支持再加 2 */
export const support = (h, L, u) => h + L.reduce((a, x, k) => a + (k === u ? 0 : L[u] > 3 ? [5, 3, 1][x] || 0 : L[u] > 2 ? [3, 2, 1][x] || 0 : 0), 0) + (L[u] > 4 ? 2 : 0);
export const balanced = L => Math.min(...L) > 1 && L.filter(x => x === 2).length < 2 && Math.max(...L) < 6;
export function status(A, dealer) { // 目前最高的叫品、誰叫的、有沒有賭倍、輪到誰、叫完沒
  let hi = null, by = -1, dbl = 1, pass = 0; A.forEach((b, k) => { const s = (dealer + k) % 4; if (isB(b)) { hi = b; by = s; dbl = 1; pass = 0; } else if (b === 'P') pass++; else { dbl = b === 'X' ? 2 : 4; pass = 0; } });
  return { hi, by, dbl, turn: (dealer + A.length) % 4, end: hi == null ? pass > 3 : pass > 2 };
}
export function legal(A, dealer, b) { const s = status(A, dealer); if (s.end) return false; if (b === 'P') return true; if (b === 'X') return s.hi != null && s.dbl === 1 && !!((s.by - s.turn) & 1); if (b === 'XX') return s.dbl === 2 && !((s.by - s.turn) & 1); return Number.isInteger(b) && b >= 0 && b < 35 && (s.hi == null || b > s.hi); }
export const declarer = (A, dealer) => { const s = status(A, dealer); if (s.hi == null) return -1; for (let k = 0; k < A.length; k++) { const p = (dealer + k) % 4; if (isB(A[k]) && st(A[k]) === st(s.hi) && !((p - s.by) & 1)) return p; } return -1; };
export const game = b => (st(b) === N ? lv(b) >= 3 : st(b) > 1 ? lv(b) >= 4 : lv(b) >= 5);

/** 一叫的意思 m：min–max 點（sp＝含牌型的支持點、花色 su；op＝開叫點）、l 至少幾張、mx 最多幾張、bal 平均牌、ac 可能有幾個 A、
 *  f 夥伴一定要回答、inv 邀請（成局叫品）、bw 問 A、qt 邀請 6NT、so 就停在這裡、t 說明文字、no 不講點數 */
export function read(A, dealer) {
  const I = [0, 1, 2, 3].map(() => ({ min: 0, max: 37, len: [0, 0, 0, 0], bids: [], cons: [], x: false, passed: false, nt: false, stay: false, last: null })), M = [], ag = [null, null], gf = [false, false], act = [0, 0], dbls = [0, 0]; let open = -1, ob = null, hi = null, hs = -1, asked = -1, askSuit = null;
  A.forEach((b, k) => {
    const s = (dealer + k) % 4, me = I[s], p = I[(s + 2) % 4], sd = s & 1, rho = k > 0 ? A[k - 1] : 'P', clear = rho === 'P', L = isB(b) ? lv(b) : 0, u = isB(b) ? st(b) : -1, over = isB(b) && hi != null ? b - hi : 0, jump = over > 5, theirs = hi != null && ((hs - s) & 1) === 1, pb = p.bids.at(-1), first = !me.bids.length && !me.x, bal4 = theirs && k > 1 && A[k - 1] === 'P' && A[k - 2] === 'P', oppSuit = x => x < N && (I[(s + 1) % 4].bids.some(q => st(q) === x) || I[(s + 3) % 4].bids.some(q => st(q) === x));
    const m = (min, max, o = {}) => ({ min, max, l: [], ...o }), ln = n => ({ l: [[u, n]] }), sup = n => (u > 1 ? { l: [[u, n]], sp: true, su: u } : { l: [[u, n]] }), play = (o = {}) => m(0, 37, { no: true, so: true, t: 'To play: the best spot I can see', ...(isB(b) && u < N ? { l: [[u, p.len[u] > 2 ? Math.max(2, Math.min(4, 8 - p.len[u])) : me.len[u] > 2 ? Math.max(5, Math.min(7, me.len[u] + 1)) : 6]] } : {}), ...o });
    const late = () => { // 後面幾輪：依「誰的花色、第幾階」定意思
      if (u === N) { if (L === 1) return m(6, 12, { bal: false }); if (L === 2) return p.max < 18 && p.min > 9 && !me.nt ? m(theirs ? 9 : 10, 12, { inv: B(3, N), t: 'Inviting 3NT' }) : m(me.min, me.max, { no: true, inv: B(3, N), t: 'Suggesting no trumps' }); return play(); }
      if (oppSuit(u) && !me.len[u] && !p.len[u]) return m(12, 37, { f: true, t: 'Bidding their suit: a very strong hand, keep bidding' });
      if (game(b)) return play(); if (p.len[u] >= 3) { const need = Math.max(2, Math.min(4, 8 - p.len[u])), agreed = ag[sd] === u; if (theirs || act[1 - sd]) return m(0, 37, { no: true, l: [[u, Math.min(3, need)]], t: 'Competing: happy with your suit' }); if (jump || L === 3) { if (p.bids.length === 1 && lv(p.bids[0]) === 1 && !agreed || me.bids.length === 1 && !agreed) return u > 1 ? m(10, 12, { l: [[u, need]], sp: true, su: u, inv: B(4, u), t: 'Inviting game' }) : m(10, 12, { l: [[u, need]], sp: true, su: u, inv: B(3, N), t: 'Inviting game' }); return agreed && me.bids.length ? m(0, 37, { no: true, l: [], inv: u > 1 ? B(4, u) : B(3, N), t: 'Inviting game' }) : m(0, 37, { no: true, l: [[u, need]], t: 'Happy with your suit' }); } return m(0, 37, { no: true, l: [[u, Math.min(2, need)]], t: 'Back to your suit' }); }
      if (me.len[u] >= 3) { const n = Math.min(7, me.len[u] + (me.bids.filter(x => st(x) === u).length > 1 ? 0 : me.len[u] > 5 ? 0 : me.len[u] > 4 ? 1 : 2)); return jump ? m(open === s ? 16 : 10, open === s ? 21 : 12, { l: [[u, Math.max(6, n)]], inv: u > 1 ? B(4, u) : B(3, N), t: 'Inviting game' }) : m(0, 37, { no: true, l: [[u, Math.max(5, n)]], t: 'A long suit of my own' }); }
      if (theirs || act[1 - sd]) return m(0, 37, { no: true, l: [[u, 4]], t: 'Another suit to choose from' }); const low = me.bids.length && u < st(me.bids[0]) && L === 2 && p.nt; return low ? m(0, 11, { l: [[u, 4]], t: 'Pick one of my two suits' }) : m(11, 37, { l: [[u, 4]], f: true });
    };
    let r = null;
    if (b === 'P') r = open < 0 ? m(0, 12, { no: true }) : first && !me.passed && open === (s + 2) % 4 && ob < 5 && st(ob) < N && clear && hs === open ? m(0, 5) : m(0, 37, { no: true });
    else if (b === 'XX') r = m(10, 37, { t: 'Confident we’ll make it' });
    else if (b === 'X') { const o = st(hi), to = theirs && o < N && lv(hi) < 4 && !p.bids.length && !dbls[sd]; r = to ? m(me.bids.length ? 14 : bal4 ? 9 : 12, 37, { f: true, to: true, os: o, re: !!me.bids.length, t: 'Takeout: “partner, bid your best suit”' }) : m(0, 37, { no: true, pen: true, t: 'For penalty: “they won’t make it”' }); }
    else if (asked === (s + 2) % 4 && clear && hi === B(4, N) && L === 5 && u < N) r = m(0, 37, { no: true, l: [], ac: [[0, 4], [1], [2], [3]][u], f: true, ans: true, t: ['Answering: no aces, or all four', 'Answering: one ace', 'Answering: two aces', 'Answering: three aces'][u] });
    else if (b === B(4, N) && ag[sd] != null && !me.bids.includes(b)) r = m(0, 37, { no: true, f: true, bw: true, t: 'Asking partner: how many aces do you have?' });
    else if (asked === s && L > 4) r = play({ stop: true });
    else if (open < 0) r = b === B(2, 0) ? m(22, 37, { f: true, gf: true, t: 'Very strong hand, any shape' }) : u === N ? (L === 1 ? m(15, 17, { bal: true }) : L === 2 ? m(20, 21, { bal: true }) : m(25, 27, { bal: true })) : L === 1 ? m(12, 21, { op: true, l: [[u, u > 1 ? 5 : 3]], best: u }) : m(5, L > 3 ? 14 : 10, ln(L === 2 ? 6 : 7));
    else if (((open - s) & 1) && !act[sd] && !p.x && !me.x) r = u === N ? (L === 1 ? (bal4 ? m(11, 15, { bal: true }) : m(15, 18, { bal: true })) : L === 2 ? m(15, 19, { bal: true }) : m(16, 37, { so: true })) : oppSuit(u) ? m(12, 37, { f: true, t: 'Bidding their suit: a very strong hand, keep bidding' }) : L >= 4 ? m(5, 37, { no: true, l: [[u, 7]], t: 'A very long suit' }) : jump && lv(ob) === 1 ? m(5, 11, ln(6)) : m(L === 1 ? 8 : L === 2 ? 10 : 12, 17, ln(L > 2 ? 6 : 5)); // 蓋叫
    else if (p.x && p.last && p.last.to && first && pb == null) { const free = !clear; r = u === N ? (L === 1 ? m(6, 10) : L === 2 ? m(11, 12) : m(13, 37, { so: true })) : oppSuit(u) ? m(12, 37, { f: true, t: 'Bidding their suit: a very strong hand, keep bidding' }) : game(b) ? m(10, 37, { sp: true, su: u, l: [[u, 4]], so: true }) : jump ? m(9, 11, { ...ln(4), inv: u > 1 ? B(4, u) : B(3, N) }) : m(free ? 6 : 0, free ? 10 : 8, ln(free ? 4 : 3)); } // 回答技術性賭倍
    else if (first && open === (s + 2) % 4 && p.bids.length === 1) { // 回答夥伴的開叫
      const o = st(ob), l = lv(ob), own = hi === ob, big = me.passed ? 12 : 37, F = !me.passed && clear;
      if (ob === B(2, 0)) r = b === B(2, 1) ? m(0, 7, { f: true, t: 'Waiting: fewer than 8 points' }) : u === N ? m(8, 37, { bal: true, f: true }) : m(8, 37, { ...ln(5), f: true });
      else if (o === N && l === 1) r = b === B(2, 0) && own ? m(8, 37, { stay: true, f: true, t: 'Asking for a 4-card major (hearts or spades). It says nothing about clubs' }) : u === N ? (L === 2 ? m(8, 9, { inv: B(3, N) }) : L === 3 ? m(9, 15, { so: true }) : L === 4 ? m(16, 17, { qt: true, inv: B(6, N), t: 'Inviting 6NT' }) : m(18, 37, { so: true })) : L === 2 ? (own ? m(0, 7, { ...ln(5), so: true, t: 'Please pass: I just want to play here' }) : m(4, 9, ln(5))) : L === 3 ? m(own ? 10 : 9, 37, { ...ln(5), f: true }) : m(7, 15, { ...ln(6), so: true });
      else if (o === N) r = u === N ? (L === 3 ? m(4, 10, { so: true }) : L === 4 ? m(11, 12, { qt: true, inv: B(6, N), t: 'Inviting 6NT' }) : m(12, 37, { so: true })) : L === 3 ? m(4, 37, { ...ln(5), f: true }) : m(2, 11, { ...ln(6), so: true });
      else if (l > 1) r = u === o ? (game(b) ? play({ l: [[u, 2]] }) : m(0, 37, { no: true, l: [[u, 3]], so: true, t: 'Keeping the opponents out' })) : u === N ? play() : m(14, 37, { ...ln(5), f: !me.passed });
      else if (oppSuit(u)) r = m(12, 37, { f: true, t: 'Bidding their suit: a very strong hand, keep bidding' });
      else if (u === o) r = L === 2 ? m(6, 9, sup(u > 1 ? 3 : 4)) : L === 3 ? m(10, 12, { ...sup(u > 1 ? 3 : 4), inv: u > 1 ? B(4, u) : B(3, N) }) : m(13, 37, { ...sup(u > 1 ? 3 : 5), so: true });
      else if (u === N) r = L === 1 ? m(6, 10) : L === 2 ? m(11, 12, { inv: B(3, N) }) : m(13, 16, { so: true });
      else r = jump && L > 2 ? (game(b) ? play({ l: [[u, 6]] }) : m(10, 37, { ...ln(5), f: F })) : m(L === 1 ? 6 : jump ? 10 : 10, big, { ...ln(L > 1 && u === 2 ? 5 : 4), f: F });
    } else if (p.stay && open === s && me.bids.length === 1 && hi === B(2, 0) && clear && L === 2 && u > 0 && u < N) r = u === 1 ? m(0, 37, { no: true, l: [], mx: [[2, 3], [3, 3]], f: false, t: 'No 4-card major' }) : u === 2 ? m(0, 37, { no: true, l: [[2, 4]], t: 'Four hearts (maybe four spades too)' }) : m(0, 37, { no: true, l: [[3, 4]], mx: [[2, 3]], t: 'Four spades, not four hearts' });
    else if (me.stay && me.bids.length === 1 && clear) { const a = pb; r = u === N ? (L === 2 ? m(8, 9, { inv: B(3, N), mx: st(a) > 1 ? [[st(a), 3]] : [], l: a === B(2, 2) ? [[3, 4]] : [] }) : L === 3 ? m(9, 15, { l: a === B(2, 2) ? [[3, 4]] : [], mx: st(a) > 1 ? [[st(a), 3]] : [] }) : L === 4 ? m(16, 17, { qt: true, inv: B(6, N), t: 'Inviting 6NT' }) : m(18, 37, { so: true })) : u === st(a) && u > 1 ? (L === 3 ? m(8, 10, { l: [[u, 4]], sp: true, su: u, inv: B(4, u), t: 'Inviting game' }) : L === 4 ? m(9, 16, { l: [[u, 4]], sp: true, su: u, so: true }) : play({ l: [[u, 4]] })) : L === 2 ? m(8, 9, ln(5)) : game(b) ? play({ l: [[u, 5]] }) : m(10, 37, { ...ln(5), f: true }); }
    else if (open === s && ob === B(2, 0) && me.bids.length === 1) r = u === N ? (L === 2 ? m(22, 24, { bal: true }) : m(25, 37, { bal: true, no: false })) : game(b) ? play({ l: [[u, 6]] }) : m(22, 37, { ...ln(5), f: true, gf: true });
    else if (open === s && me.bids.length === 1 && lv(ob) === 1 && st(ob) !== N && p.bids.length === 1 && !(st(pb) === st(ob))) { // 開叫人第二叫
      const o = st(ob), pu = st(pb), hi2 = lv(pb) > 1; if (u === N) r = L === 1 ? m(12, 14, { bal: true }) : L === 2 ? (hi2 ? m(12, 14, { bal: true }) : m(theirs ? 16 : 18, 19, { bal: true, inv: B(3, N) })) : m(hi2 ? 15 : 18, 21, { so: true });
      else if (oppSuit(u)) r = m(16, 37, { f: true, t: 'Bidding their suit: a very strong hand, keep bidding' });
      else if (u === pu) { const n = hi2 && u > 1 ? 3 : 4; r = game(b) ? m(hi2 ? 14 : 19, 37, { ...sup(n), so: true }) : jump ? m(16, 18, { ...sup(n), inv: u > 1 ? B(4, u) : B(3, N) }) : m(12, 15, sup(theirs ? 3 : n)); }
      else if (u === o) r = game(b) ? m(15, 37, { ...ln(6), so: true, lp: true }) : jump ? m(16, 18, { ...ln(6), lp: true, inv: u > 1 ? B(4, u) : B(3, N) }) : m(12, 16, { ...ln(u > 1 ? 5 : 5), lp: true });
      else r = jump ? m(19, 37, { ...ln(4), f: true, lp: true }) : L > 1 && u > o ? m(16, 37, { ...ln(4), f: true, lp: true }) : m(12, 18, { ...ln(u > 1 && L === 1 ? 4 : L > 1 ? 4 : 4), lp: true });
    } else if (open === s && me.bids.length === 1 && lv(ob) === 1 && st(ob) < N && pb != null && st(pb) === st(ob) && !theirs && u === st(ob) && !game(b)) r = m(16, 18, { ...sup(u > 1 ? 5 : 4), inv: u > 1 ? B(4, u) : B(3, N), t: 'Inviting game' });
    else if (first && p.bids.length === 1 && ((open - s) & 1) && !p.x) { // 夥伴蓋叫後
      const o = st(pb); r = o === N && lv(pb) === 1 ? (u === N ? (L === 2 ? m(8, 9, { inv: B(3, N) }) : m(10, 15, { so: true })) : oppSuit(u) ? m(10, 37, { f: true, t: 'Bidding their suit: a strong hand, keep bidding' }) : L === 2 ? m(0, 8, ln(5)) : game(b) ? m(8, 15, { ...ln(6), so: true }) : m(9, 37, { ...ln(5), f: clear })) : oppSuit(u) ? m(12, 37, { f: true, t: 'Bidding their suit: a strong hand, keep bidding' }) : u === o ? (game(b) ? play({ l: [[u, 3]] }) : jump ? m(10, 13, { ...sup(3), inv: B(4, u) }) : m(6, 10, sup(3))) : u === N ? (L === 1 ? m(8, 11) : L === 2 ? m(12, 14, { inv: B(3, N) }) : play()) : game(b) ? play({ l: [[u, 6]] }) : m(L > 2 ? 11 : 8, 37, ln(5));
    } else r = late();
    if (r.gf) gf[sd] = true; if (r.bw) { asked = s; askSuit = ag[sd]; } else if (isB(b) && !r.ans && asked >= 0 && ((asked - s) & 1) === 0) asked = asked === s ? -1 : asked;
    if (gf[sd] && ob === B(2, 0) && open === s && me.bids.length === 1 && u === N) gf[sd] = false; if (gf[sd] && isB(b) && !game(b)) r = { ...r, f: true, so: false };
    // 把意思記到這個人身上
    if (isB(b) && u < N && !r.bw && !r.ans && !r.stay) { const q = r.l.find(x => x[0] === u); if (p.len[u] >= 3 && p.bids.some(x => st(x) === u) && q || p.len[u] >= 4 && q && q[1] >= 3) ag[sd] = u; }
    const lo = r.sp ? Math.max(0, r.min - 4) : r.op || r.lp ? Math.max(0, r.min - 1) : r.min, up = r.sp ? r.max : r.max; if (!r.no || r.min > 0) { me.min = Math.min(Math.max(me.min, lo), 37); me.max = Math.max(me.min, Math.min(me.max, up)); }
    r.l.forEach(([x, n]) => { me.len[x] = Math.max(me.len[x], n); }); me.cons.push(r); me.last = r; if (r.stay) me.stay = true; if (u === N && isB(b) && !r.bw) me.nt = true;
    if (b === 'X') { dbls[sd]++; if (r.to) { me.x = true; act[sd] = 1; } } if (b === 'P' && open < 0) me.passed = true; if (isB(b)) { if (open < 0) { open = s; ob = b; } me.bids.push(b); hi = b; hs = s; act[sd] = 1; } M.push(r);
  });
  return { I, M, open, ob, ag, gf, asked, askSuit };
}
/** 手牌（點數 h、張數 L、A 的數目 a）離這一叫的意思差多少；0＝完全符合 */
export function gap(m, h, L, a = 0) {
  let e = 0; if (!m.no) { const v = m.sp ? support(h, L, m.su) : m.op || m.lp ? h + (h >= m.min - 1 ? L.reduce((q, x) => q + Math.max(0, x - 4), 0) : 0) : h; if (v < m.min) e += m.min - v; else if ((m.op || m.lp ? h : v) > m.max) e += (m.op || m.lp ? h : v) - m.max; } else if (h < m.min) e += m.min - h;
  for (const [u, n] of m.l) if (L[u] < n) e += 1.5 * (n - L[u]); if (m.mx) for (const [u, n] of m.mx) if (L[u] > n) e += 1.5 * (L[u] - n); if (m.best != null) { if (m.best < 2) { for (const x of [2, 3]) if (L[x] > 4 && L[x] >= L[m.best]) e += 1.5; if (m.best && L[1] < 4 && !(L[2] > 3 && L[3] > 3)) e += 1.5; } } if (m.bal && !balanced(L)) e += 2; if (m.ac && !m.ac.includes(a)) e += 3; if (m.stay && L[2] < 4 && L[3] < 4) e += 2; if (m.to && h < 18) { e += Math.max(0, L[m.os] - (m.re && h < 17 ? 1 : 2)) * 1.5; for (let u = 0; u < 4; u++) if (u !== m.os && L[u] < 3) e += 1; } return e;
}
const list = m => m.l.map(([u, n]) => `${n}+ ${SUIT[u]}`).join(', ');
/** 給玩家看的一句話 */
export function explain(m, b) { if (!m || b === 'P') return ''; const q = m.max >= 37 ? (m.min > 0 ? `${m.min}+ points` : '') : `${m.min}–${m.max} points`, p = m.no || !q || /\d/.test(m.t || '') && !m.stay ? '' : q + (m.sp ? ' (counting shape)' : ''), a = [m.t, p, list(m), m.bal && !m.t ? 'even shape' : ''].filter(Boolean); return a.join(', ') || (m.so ? 'To play' : 'Natural: I like this spot'); }
