// 橋牌叫牌：自然制（五張高花、強無王 15–17）。read() 把每一叫翻成「幾點、幾張」，choose() 用同一套邏輯替電腦叫牌，也拿來教新手
export const SUIT = ['clubs', 'diamonds', 'hearts', 'spades'], N = 4; export const lv = b => Math.floor(b / 5) + 1, st = b => b % 5, B = (l, s) => (l - 1) * 5 + s, isB = b => typeof b === 'number';
export const suitOf = c => Math.floor(c / 13), rank = c => c % 13;
export const hcp = h => h.reduce((a, c) => a + Math.max(0, rank(c) - 8), 0), lens = h => { const l = [0, 0, 0, 0]; h.forEach(c => l[suitOf(c)]++); return l; };
export function status(A, dealer) { // 目前最高的叫品、誰叫的、有沒有賭倍、輪到誰、叫完沒
  let hi = null, by = -1, dbl = 1, pass = 0; A.forEach((b, k) => { const s = (dealer + k) % 4; if (isB(b)) { hi = b; by = s; dbl = 1; pass = 0; } else if (b === 'P') pass++; else { dbl = b === 'X' ? 2 : 4; pass = 0; } });
  return { hi, by, dbl, turn: (dealer + A.length) % 4, end: hi == null ? pass > 3 : pass > 2 };
}
export function legal(A, dealer, b) { const s = status(A, dealer); if (s.end) return false; if (b === 'P') return true; if (b === 'X') return s.hi != null && s.dbl === 1 && (s.by - s.turn) & 1 ? true : false; if (b === 'XX') return s.dbl === 2 && !((s.by - s.turn) & 1); return Number.isInteger(b) && b >= 0 && b < 35 && (s.hi == null || b > s.hi); }
export const declarer = (A, dealer) => { const s = status(A, dealer); if (s.hi == null) return -1; for (let k = 0; k < A.length; k++) { const p = (dealer + k) % 4; if (isB(A[k]) && st(A[k]) === st(s.hi) && !((p - s.by) & 1)) return p; } return -1; };
const game = b => (st(b) === N ? lv(b) >= 3 : st(b) > 1 ? lv(b) >= 4 : lv(b) >= 5);
export function read(A, dealer) {
  const I = [0, 1, 2, 3].map(() => ({ min: 0, max: 37, len: [0, 0, 0, 0], bids: [], bal: false, x: false })), M = []; let open = -1, ob = null, hi = null, hs = -1, dblAt = -1;
  A.forEach((b, k) => {
    const s = (dealer + k) % 4, me = I[s], p = I[(s + 2) % 4], opp = [I[(s + 1) % 4], I[(s + 3) % 4]], set = (min, max, o = {}) => { me.min = Math.max(me.min, min); me.max = Math.max(me.min, Math.min(me.max, max)); (o.l || []).forEach(([u, n]) => { me.len[u] = Math.max(me.len[u], n); }); if (o.bal) me.bal = true; return { min, max, l: o.l || [], f: !!o.f, t: o.t || '' }; };
    let m = null; const first = !me.bids.length && !me.x, L = isB(b) ? lv(b) : 0, u = isB(b) ? st(b) : -1, jump = isB(b) && hi != null ? b - hi > 5 : false, pb = p.bids.at(-1);
    if (b === 'P') { if (open < 0) m = set(0, 11); else if (first && open === (s + 2) % 4 && L === 0 && ob < 5 && st(ob) !== N && hs === open) m = set(0, 5); }
    else if (b === 'X') { if (first && hs !== (s + 2) % 4 && L === 0 && st(hi) !== N && lv(hi) < 4 && !p.bids.length) { m = set(12, 37, { f: true, t: 'Takeout: “partner, bid your best suit”' }); me.x = true; } else m = { min: 0, max: 37, l: [], t: 'For penalty: “they won’t make it”' }; dblAt = s; }
    else if (b === 'XX') m = { min: 10, max: 37, l: [], t: 'Confident the contract makes' };
    else if (open < 0) { // 開叫
      open = s; ob = b; m = b === B(2, 0) ? set(22, 37, { f: true, t: 'Very strong hand, any shape' }) : u === N ? (L === 1 ? set(15, 17, { bal: true }) : L === 2 ? set(20, 21, { bal: true }) : set(25, 27, { bal: true })) : L === 1 ? set(12, 21, { l: [[u, u > 1 ? 5 : u ? 4 : 3]] }) : set(L === 2 ? 5 : 5, 10, { l: [[u, L === 2 ? 6 : 7]] });
    } else if ((open - s) & 1 && first && !p.bids.length && !p.x) m = u === N ? set(L === 1 ? 15 : 18, L === 1 ? 18 : 22, { bal: true }) : jump ? set(5, 11, { l: [[u, 6]] }) : set(L === 1 ? 8 : 11, 16, { l: [[u, 5]] }); // 蓋叫
    else if (p.x && first && pb == null) m = u === N ? set(L === 1 ? 6 : 10, L === 1 ? 10 : 14, { bal: true }) : game(b) ? set(12, 37, { l: [[u, 4]] }) : jump ? set(9, 11, { l: [[u, 4]] }) : set(0, 8, { l: [[u, 4]] }); // 回答迫叫性賭倍
    else if (first && open === (s + 2) % 4) { // 回答開叫
      const o = st(ob), l = lv(ob); if (ob === B(2, 0)) m = b === B(2, 1) ? set(0, 7, { f: true, t: 'Waiting: fewer than 8 points' }) : u === N ? set(8, 37, { bal: true, f: true }) : set(8, 37, { l: [[u, 5]], f: true });
      else if (o === N) m = l === 1 ? (u === N ? (L === 2 ? set(8, 9, { bal: true }) : L === 3 ? set(10, 15, { bal: true }) : L === 4 ? set(16, 17, { bal: true }) : set(18, 37)) : L === 2 ? set(0, 7, { l: [[u, 5]] }) : L === 3 ? set(10, 37, { l: [[u, 5]], f: true }) : set(8, 15, { l: [[u, 6]] })) : (u === N ? (L === 3 ? set(4, 10, { bal: true }) : set(12, 37)) : L === 3 ? set(4, 37, { l: [[u, 5]], f: true }) : set(4, 10, { l: [[u, 6]] }));
      else if (l > 1) m = u === o ? set(0, 14, { l: [[u, 3]] }) : u === N ? set(16, 37) : set(14, 37, { l: [[u, 5]], f: true });
      else if (u === o) m = L === 2 ? set(6, 9, { l: [[u, u > 1 ? 3 : 4]] }) : L === 3 ? set(10, 12, { l: [[u, u > 1 ? 3 : 4]] }) : set(12, 16, { l: [[u, u > 1 ? 3 : 5]] });
      else m = u === N ? (L === 1 ? set(6, 10) : L === 2 ? set(11, 12, { bal: true }) : set(13, 16, { bal: true })) : set(L === 1 ? 6 : 10, 37, { l: [[u, u === 2 && L > 1 ? 5 : 4]], f: true });
    } else if (open === s && me.bids.length === 1 && lv(ob) === 1 && st(ob) !== N && p.bids.length === 1) { // 開叫人的第二叫
      const o = st(ob), pu = st(pb); if (u === N) m = L === 1 ? set(12, 14, { bal: true }) : L === 2 ? (lv(pb) > 1 ? set(12, 14, { bal: true }) : set(18, 19, { bal: true })) : set(18, 20, { bal: true });
      else if (u === pu && pu !== N) m = game(b) ? set(18, 21, { l: [[u, 4]] }) : jump ? set(16, 18, { l: [[u, 4]] }) : set(12, 15, { l: [[u, 4]] });
      else if (u === o) m = game(b) ? set(17, 21, { l: [[u, 6]] }) : jump ? set(16, 18, { l: [[u, 6]] }) : set(12, 15, { l: [[u, u > 1 ? 6 : 5]] }); else m = jump ? set(18, 21, { l: [[u, 4]], f: true }) : set(12, 18, { l: [[u, 4]] });
    } else { const sup = u < N && p.len[u] >= 3; m = u === N ? set(me.min, me.max) : set(me.min, me.max, { l: [[u, sup ? 3 : Math.min(7, Math.max(4, me.len[u] + 1))]] }); }
    if (isB(b)) { me.bids.push(b); hi = b; hs = s; } M.push(m);
  }); return { I, M, open, ob };
}
const list = m => m.l.map(([u, n]) => `${n}+ ${SUIT[u]}`).join(', ');
export function explain(m, b) { if (!m || b === 'P') return ''; const p = m.min <= 0 && m.max >= 37 ? '' : m.max >= 37 ? `${m.min}+ points` : `${m.min}–${m.max} points`; return [m.t, m.t && b === B(2, 0) ? `${m.min}+ points` : m.t ? '' : p, list(m)].filter(Boolean).join(', '); }
export function choose(hand, A, dealer) {
  const S = status(A, dealer), me = S.turn, { I, M, open, ob } = read(A, dealer), P = I[(me + 2) % 4], my = I[me], h = hcp(hand), L = lens(hand), ok = b => legal(A, dealer, b), can = (...c) => c.find(b => b != null && ok(b)) ?? 'P', long = Math.max(...L), bal = Math.min(...L) > 1 && L.filter(x => x === 2).length < 2 && long < 6;
  const pts = h + L.reduce((a, x) => a + Math.max(0, x - 4), 0), up = u => { for (let l = 1; l < 8; l++) if (S.hi == null || B(l, u) > S.hi) return l; return 9; }, bestOf = f => [3, 2, 1, 0].filter(f).sort((a, b) => L[b] - L[a])[0], short = [0, 1, 2, 3].reduce((a, u) => a + [3, 2, 1][L[u]] || a, 0), top = u => hand.filter(c => suitOf(c) === u).reduce((a, c) => a + Math.max(0, rank(c) - 8), 0), oppB = S.hi != null && (S.by - me) & 1, pLast = P.bids.at(-1), stop = u => { const r = hand.filter(c => suitOf(c) === u).map(rank); return r.includes(12) || (r.includes(11) && r.length > 1) || (r.includes(10) && r.length > 2) || (r.includes(9) && r.length > 3); };
  const oppS = [0, 1, 2, 3].filter(u => I[(me + 1) % 4].len[u] >= 4 || I[(me + 3) % 4].len[u] >= 4), nt = oppS.every(stop);
  if (open < 0) { // 開叫
    if (h >= 22) return B(2, 0); if (bal && h >= 20) return B(2, N); if (bal && h >= 15 && h <= 17) return B(1, N);
    if (h >= 12 || (pts >= 13 && h >= 10)) { if (L[3] >= 5 && L[3] >= L[2]) return B(1, 3); if (L[2] >= 5) return B(1, 2); if (L[3] >= 5) return B(1, 3); return B(1, L[1] > L[0] || (L[1] === L[0] && L[1] > 3) ? 1 : 0); }
    const u = bestOf(x => L[x] >= 6); if (u != null && h >= 5 && h <= 10 && top(u) >= 3) { if (L[u] >= 7) return B(3, u); if (u) return B(2, u); } return 'P';
  }
  const mate = open === (me + 2) % 4, first = !my.bids.length && !my.x;
  if (first && !mate && !P.bids.length && !P.x) { // 敵方開叫，我先表態
    if (!oppB) return 'P'; const os = st(S.hi); if (bal && h >= 15 && h <= 18 && lv(S.hi) === 1 && os < N && stop(os)) return can(B(1, N)); const u = bestOf(x => L[x] >= 5 && x !== os);
    if (os < N && lv(S.hi) < 4 && h >= (lv(S.hi) > 2 ? 14 : 12) && L[os] <= 2 && [0, 1, 2, 3].every(x => x === os || L[x] >= 3) && !(u > 1 && L[u] > 5)) return can('X'); if (os < N && h >= 17 && lv(S.hi) < 3) return can('X');
    if (u != null) { const l = up(u); if (l === 1 && h >= 8 && top(u) >= 2) return B(1, u); if (l === 2 && h >= 11 && (L[u] > 5 || top(u) >= 5)) return B(2, u); if (l === 3 && h >= 14 && L[u] > 5) return B(3, u); if (L[u] > 5 && h >= 5 && h < 11 && top(u) >= 4 && lv(S.hi) === 1 && l + 1 < 4) return can(B(l + 1, u)); } return 'P';
  }
  if (first && P.x && !P.bids.length) { // 夥伴賭倍要我叫
    if (S.by === (me + 1) % 4 && isB(A.at(-1))) { if (h < 6) return 'P'; } const os = st(S.hi); if (os < N && L[os] >= 5 && h >= 7) return 'P'; const u = [3, 2, 1, 0].filter(x => x !== os).sort((a, b) => L[b] + (b > 1 ? 0.6 : 0) - L[a] - (a > 1 ? 0.6 : 0))[0], l = up(u); if (os < N && bal && stop(os) && L[u] < 5) { if (h >= 13) return can(B(3, N)); if (h >= 11) return can(B(2, N)); if (h >= 7 && up(N) === 1) return B(1, N); } if (h >= 12 && u > 1) return can(B(4, u)); if (h >= 12) return can(nt ? B(3, N) : null, B(5, u)); if (h >= 9) return can(l < 4 ? B(l + 1, u) : null, B(l, u)); return l < 5 ? can(B(l, u)) : 'P';
  }
  if (first && mate) { // 回答夥伴的開叫
    const o = st(ob), l = lv(ob), big = bestOf(x => x > 1 && L[x] >= 5), clear = !oppB && S.hi === ob; if (ob === B(2, 0)) { if (!clear) return 'P'; if (h < 8) return B(2, 1); const u = bestOf(x => L[x] >= 5); return u != null ? can(B(u < 2 ? 3 : 2, u)) : B(2, N); }
    if (o === N && l === 1) { if (h >= 18) return can(B(6, N)); if (h >= 16) return can(B(4, N)); if (big != null && L[big] > 5 && h >= 8) return can(B(4, big)); if (h >= 10) return big != null ? can(B(3, big), B(3, N)) : can(B(3, N)); if (h >= 8) return clear ? B(2, N) : 'P'; const u = big ?? (L[1] > 5 ? 1 : null); return u != null && clear ? B(2, u) : 'P'; }
    if (o === N) { if (h >= 12) return can(B(6, N)); if (big != null && L[big] > 5 && h >= 3) return can(B(4, big)); if (h >= 4) return big != null ? can(B(3, big), B(3, N)) : can(B(3, N)); return 'P'; }
    if (l > 1) { if (o > 1 && L[o] >= 2 && h + (L[o] > 2 ? short : 0) >= 15) return can(B(4, o)); if (h >= 17 && nt) return can(B(3, N)); if (L[o] >= 3 && l === 2 && h >= 6) return can(B(3, o)); return 'P'; }
    const sp = h + short, sup = L[o] >= (o > 1 ? 3 : 5); if (o > 1 && sup) { if (sp >= 13 && sp < 17) return can(B(4, o)); if (sp >= 10 && sp < 13) return can(B(3, o)); if (sp >= 6 && sp < 10) return can(B(2, o)); }
    if (h < 6 && !(h === 5 && long > 5)) return 'P'; const one = [2, 3].filter(x => L[x] >= 4 && x !== o && up(x) === 1), f = one.length ? (one.length > 1 && L[3] >= 5 && L[3] >= L[2] ? 3 : one[0]) : null; if (f != null) return B(1, L[3] > L[2] && one.includes(3) ? 3 : f);
    if (o === 0 && L[1] >= 5 && up(1) === 1) return B(1, 1); if (h >= 10 || sp >= 17) { const u = [3, 2, 1, 0].filter(x => x !== o && L[x] >= (x === 2 ? 5 : 4) && up(x) === 2).sort((a, b) => L[b] - L[a])[0]; if (u != null && (h >= 11 || L[u] > 5) && !(bal && h > 12 && h < 16 && nt && o < 2)) return B(2, u); }
    if (sup) return sp >= 13 && nt && bal ? can(B(3, N)) : sp >= 10 ? can(B(3, o)) : can(B(2, o)); if (nt && h >= 13 && h <= 16) return can(B(3, N)); if (nt && h >= 11 && h < 13) return can(B(2, N)); if (h <= 10 && (!oppB || nt)) return can(oppB && h < 8 ? null : B(1, N)); if (h >= 13) { const u = bestOf(x => x !== o && L[x] >= 4); return u != null && up(u) < 4 ? B(up(u), u) : can(B(3, N)); } return 'P';
  }
  if (open === me && my.bids.length === 1 && lv(ob) === 1 && st(ob) < N && P.bids.length === 1 && !oppB) { // 開叫人第二叫
    const o = st(ob), pu = st(pLast), pl = lv(pLast), pi = M[A.lastIndexOf(pLast)]; if (pu !== o && pu < N) {
      if (L[pu] >= 4 || (pl === 2 && L[pu] >= 3 && pu > 1)) { const q = h + short; return q >= 19 || (pl === 2 && q >= 15) ? can(B(pu > 1 ? 4 : 5, pu)) : q >= 16 ? can(B(up(pu) + 1, pu), B(up(pu), pu)) : can(B(up(pu), pu)); }
      const n = [3, 2, 1, 0].filter(x => x !== o && x !== pu && L[x] >= 4 && (up(x) === 1 || (up(x) === 2 && (x < o || h >= 17)) || (up(x) === 3 && h >= 16))).sort((a, b) => L[b] - L[a])[0]; if (L[o] >= 6) return h >= 19 ? can(o > 1 ? B(4, o) : B(3, N)) : h >= 16 ? can(B(up(o) + 1, o)) : can(B(up(o), o)); if (n != null && up(n) === 1) return B(1, n);
      if (bal) return h >= 18 ? can(pl === 1 ? B(2, N) : B(3, N)) : pl === 1 ? can(B(1, N), B(2, o)) : can(B(2, N)); if (n != null) return h >= 19 ? can(B(up(n) + 1, n)) : B(up(n), n); return can(B(up(o), o), B(2, N));
    } void pi;
  }
  // ---- 其他情況：兩家牌點加起來，決定停在哪 ----
  const cap = Math.max(P.min, Math.min(P.max, P.min + (P.max > 30 ? 3 : (P.max - P.min) / 2))), fit = [3, 2, 1, 0].filter(u => L[u] + P.len[u] >= 8 && !oppS.includes(u)).sort((a, b) => (b > 1) - (a > 1) || L[b] + P.len[b] - L[a] - P.len[a])[0], v = fit != null ? h + short : pts, lo = v + P.min, mid = v + cap, sig = A.length > 1 ? M[A.lastIndexOf(pLast)] : null, force = sig && sig.f && !oppB && A[A.length - 2] === pLast, mineHi = S.hi != null && !oppB, strong = ob === B(2, 0) && !((open - me) & 1);
  const goal = fit != null ? (fit > 1 ? B(4, fit) : nt && bal ? B(3, N) : lo >= 28 ? B(5, fit) : B(3, N)) : B(3, N), won = mineHi && game(S.hi);
  if (lo >= 33 && (!mineHi || lv(S.hi) < 6)) return fit != null ? can(B(lo >= 37 ? 7 : 6, fit)) : can(B(6, N)); if (won) return 'P';
  if (lo >= 25 || (mid >= 26 && v >= 11) || (strong && !my.bids.includes(goal) && (h >= 22 || fit != null))) { const b = fit == null && !nt ? null : ok(goal) ? goal : null; if (strong && h >= 22 && my.bids.length === 1 && fit == null) { const u = bestOf(x => L[x] >= 5); return bal ? can(h > 24 ? B(3, N) : B(2, N)) : can(u != null ? B(up(u), u) : B(2, N)); } if (b != null) return b; const u = bestOf(x => L[x] >= 6 || (P.len[x] >= 3 && L[x] >= 3)); if (u != null && u > 1) return can(B(4, u)); if (fit != null && fit > 1 && ok(B(4, fit))) return B(4, fit); if (oppB && lv(S.hi) >= 4 && lo >= 24) return can('X'); if (nt || (S.hi != null && S.hi < B(3, N) && !oppS.length)) return can(B(3, N)); }
  if (oppB) { if (fit != null) { const tot = L[fit] + P.len[fit], max = Math.min(4, tot - 6 + (mid > 22 ? 1 : 0)), l = up(fit); if (l <= max && mid >= 17 + l) return B(l, fit); } if (lv(S.hi) >= 4 && lo >= 24 && h >= 10) return can('X'); return 'P'; }
  if (S.hi == null) return 'P'; const cs = st(S.hi);
  if (v + P.max >= 26 && mid >= 24 && P.max < 30 && lv(S.hi) < 3) return fit != null && fit > 1 ? can(B(3, fit)) : nt ? can(B(2, N)) : 'P';
  if (force) { if (fit != null) return can(B(up(fit), fit)); const u = bestOf(x => L[x] >= 5 && up(x) < 4); return u != null ? B(up(u), u) : can(B(up(N), N)); }
  if (cs < N && S.by === (me + 2) % 4 && L[cs] < 2) { const u = bestOf(x => L[x] >= 6 || (P.len[x] >= 4 && L[x] >= 3)); if (u != null && up(u) <= lv(S.hi) + (u > cs ? 0 : 1) && up(u) < 4) return B(up(u), u); } if (cs < N && fit != null && fit !== cs && L[cs] + P.len[cs] < 7 && up(fit) < 4) return B(up(fit), fit);
  if (cs < N && S.by === (me + 2) % 4 && my.bids.some(b => st(b) !== cs && st(b) < N && P.len[st(b)] >= 2 && L[st(b)] > 5 && up(st(b)) < 4) && L[cs] < 3) { const u = st(my.bids[0]); if (u < N) return can(B(up(u), u)); } return 'P';
}
