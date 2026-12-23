// 西洋棋引擎：自己寫的走法產生、判和、記譜和電腦。棋盤 0..63，0 = a8、63 = h1；大寫白、小寫黑
export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const N = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], D = [[-1, -1], [-1, 1], [1, -1], [1, 1]], O = [[-1, 0], [1, 0], [0, -1], [0, 1]], K = [...D, ...O];
const walk = (i, [dr, dc], max) => { const a = []; let r = (i >> 3) + dr, c = (i & 7) + dc; while (r >= 0 && r < 8 && c >= 0 && c < 8 && a.length < max) { a.push(r * 8 + c); r += dr; c += dc; } return a; };
const all = f => Array.from({ length: 64 }, (_, i) => f(i)), NT = all(i => N.map(d => walk(i, d, 1)).flat()), KT = all(i => K.map(d => walk(i, d, 1)).flat()), DR = all(i => D.map(d => walk(i, d, 8)).filter(x => x.length)), OR = all(i => O.map(d => walk(i, d, 8)).filter(x => x.length));
// 內部：白 1..6、黑 -1..-6（兵馬象車后王）
const CODE = { P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6 }, CH = ' PNBRQK';
export const sq = i => 'abcdefgh'[i & 7] + (8 - (i >> 3));
export function parse(fen) {
  const [b, t, c, e, h, m] = fen.split(' '), B = new Int8Array(64); let i = 0;
  for (const x of b) { if (x === '/') continue; if (x >= '1' && x <= '8') { i += +x; continue; } const u = x.toUpperCase(); B[i++] = u === x ? CODE[u] : -CODE[u]; }
  return { b: B, t: t === 'w' ? 1 : -1, c: ['K', 'Q', 'k', 'q'].reduce((a, k, j) => a | (c.includes(k) ? 1 << j : 0), 0), e: e === '-' ? -1 : 'abcdefgh'.indexOf(e[0]) + (8 - e[1]) * 8, h: +h || 0, m: +m || 1, k: [B.indexOf(6), B.indexOf(-6)] };
}
export const letter = p => (p > 0 ? CH[p] : CH[-p].toLowerCase());
export const rows = p => { let s = ''; for (let r = 0; r < 8; r++) { let n = 0; for (let c = 0; c < 8; c++) { const x = p.b[r * 8 + c]; if (!x) { n++; continue; } if (n) s += n; n = 0; s += letter(x); } if (n) s += n; if (r < 7) s += '/'; } return s; };
const castle = p => ['K', 'Q', 'k', 'q'].filter((_, j) => p.c >> j & 1).join('') || '-';
export const fen = p => `${rows(p)} ${p.t > 0 ? 'w' : 'b'} ${castle(p)} ${p.e < 0 ? '-' : sq(p.e)} ${p.h} ${p.m}`;
export function hit(b, i, by) { // by 這一方有沒有攻擊到 i
  const r = i >> 3, c = i & 7, pr = r + by; if (pr >= 0 && pr < 8) { if (c && b[pr * 8 + c - 1] === by) return true; if (c < 7 && b[pr * 8 + c + 1] === by) return true; }
  for (const x of NT[i]) if (b[x] === 2 * by) return true; for (const x of KT[i]) if (b[x] === 6 * by) return true;
  for (const ray of DR[i]) for (const x of ray) if (b[x]) { if (b[x] === 3 * by || b[x] === 5 * by) return true; break; }
  for (const ray of OR[i]) for (const x of ray) if (b[x]) { if (b[x] === 4 * by || b[x] === 5 * by) return true; break; } return false;
}
export const inCheck = (p, t = p.t) => hit(p.b, p.k[t > 0 ? 0 : 1], -t);
// 一步棋＝from | to<<6 | 升變<<12 | 特殊<<15（1 吃過路兵 2 入堡 3 兵走兩格）
export const F = m => m & 63, T = m => m >> 6 & 63, P = m => m >> 12 & 7, X = m => m >> 15;
function pseudo(p, cap) {
  const { b, t } = p, L = []; for (let i = 0; i < 64; i++) {
    const v = b[i] * t; if (v <= 0) continue;
    if (v === 1) {
      const r = i >> 3, c = i & 7, last = t > 0 ? 0 : 7, f = i - 8 * t, put = (to, x) => { if (to >> 3 === last) for (const q of [5, 4, 3, 2]) L.push(i | to << 6 | q << 12); else L.push(i | to << 6 | x << 15); };
      if (!b[f]) { if (!cap || f >> 3 === last) put(f, 0); if (!cap && r === (t > 0 ? 6 : 1) && !b[f - 8 * t]) put(f - 8 * t, 3); }
      for (const d of [-1, 1]) if (c + d >= 0 && c + d < 8) { if (b[f + d] * t < 0) put(f + d, 0); else if (f + d === p.e) put(f + d, 1); }
    } else if (v === 2 || v === 6) { for (const x of (v === 2 ? NT : KT)[i]) if (b[x] * t < 0 || (!cap && !b[x])) L.push(i | x << 6); }
    else for (const S of v === 3 ? [DR] : v === 4 ? [OR] : [DR, OR]) for (const ray of S[i]) for (const x of ray) { if (!b[x]) { if (!cap) L.push(i | x << 6); } else { if (b[x] * t < 0) L.push(i | x << 6); break; } }
  }
  if (!cap) { const k = t > 0 ? 60 : 4, s = t > 0 ? 0 : 2; if ((p.c >> s & 3) && !hit(b, k, -t)) { if (p.c >> s & 1 && !b[k + 1] && !b[k + 2] && !hit(b, k + 1, -t)) L.push(k | k + 2 << 6 | 2 << 15); if (p.c >> s & 2 && !b[k - 1] && !b[k - 2] && !b[k - 3] && !hit(b, k - 1, -t)) L.push(k | k - 2 << 6 | 2 << 15); } }
  return L;
}
const CM = new Uint8Array(64).fill(15); CM[60] = 12; CM[4] = 3; CM[63] = 14; CM[56] = 13; CM[7] = 11; CM[0] = 7;
function make(p, m) { const { b, t } = p, f = F(m), to = T(m), x = X(m), u = { m, cap: b[to], c: p.c, e: p.e, h: p.h, v: b[f] }; b[to] = P(m) ? P(m) * t : b[f]; b[f] = 0; if (x === 1) { b[to + 8 * t] = 0; u.cap = -t; } else if (x === 2) { const s = to > f; b[s ? to - 1 : to + 1] = b[s ? to + 1 : to - 2]; b[s ? to + 1 : to - 2] = 0; } if (u.v === 6 * t) p.k[t > 0 ? 0 : 1] = to; p.c &= CM[f] & CM[to]; p.e = x === 3 ? f - 8 * t : -1; p.h = u.cap || u.v === t ? 0 : p.h + 1; if (t < 0) p.m++; p.t = -t; return u; }
function undo(p, u) { const { b } = p, m = u.m, f = F(m), to = T(m), x = X(m), t = -p.t; p.t = t; if (t < 0) p.m--; b[f] = u.v; b[to] = x === 1 ? 0 : u.cap; if (x === 1) b[to + 8 * t] = -t; else if (x === 2) { const s = to > f; b[s ? to + 1 : to - 2] = b[s ? to - 1 : to + 1]; b[s ? to - 1 : to + 1] = 0; } if (u.v === 6 * t) p.k[t > 0 ? 0 : 1] = f; p.c = u.c; p.e = u.e; p.h = u.h; }
export function moves(p, cap) { return pseudo(p, cap).filter(m => { const t = p.t, u = make(p, m), ok = !inCheck(p, t); undo(p, u); return ok; }); }
export const play = (p, m) => { make(p, m); return p; };
export function perft(p, d) { if (!d) return 1; let n = 0; for (const m of moves(p)) { if (d === 1) { n++; continue; } const u = make(p, m); n += perft(p, d - 1); undo(p, u); } return n; }
// 判斷三次重複用的局面鑰匙：吃過路兵真的能走才算
export const key = p => { const ep = p.e >= 0 && moves(p).some(m => X(m) === 1); return `${rows(p)} ${p.t} ${p.c} ${ep ? p.e : '-'}`; };
export function bare(p, side) { // side 這一方連理論上都將不死人（只剩王，或王加一隻馬或象）
  let n = 0; for (const v of p.b) { const x = v * side; if (x <= 0 || x === 6) continue; if (x === 1 || x >= 4) return false; n++; } return n < 2;
}
export function dead(p) { // 雙方都不可能將死
  const m = []; p.b.forEach((v, i) => { const a = Math.abs(v); if (a && a !== 6) m.push([a, ((i >> 3) + i) & 1]); }); if (m.some(([a]) => a === 1 || a >= 4)) return false; return m.length < 2 || (m.every(([a]) => a === 3) && new Set(m.map(x => x[1])).size === 1);
}
export function san(p, m) {
  const L = moves(p), f = F(m), to = T(m), v = Math.abs(p.b[f]), cap = p.b[to] || X(m) === 1; let s;
  if (X(m) === 2) s = to > f ? 'O-O' : 'O-O-O'; else if (v === 1) s = (cap ? 'abcdefgh'[f & 7] + 'x' : '') + sq(to) + (P(m) ? '=' + CH[P(m)] : '');
  else { const R = L.filter(x => x !== m && T(x) === to && p.b[F(x)] === p.b[f]).map(F); s = CH[v] + (R.length ? (R.every(x => (x & 7) !== (f & 7)) ? 'abcdefgh'[f & 7] : R.every(x => x >> 3 !== f >> 3) ? 8 - (f >> 3) : sq(f)) : '') + (cap ? 'x' : '') + sq(to); }
  const u = make(p, m); if (inCheck(p)) s += moves(p).length ? '+' : '#'; undo(p, u); return s;
}

// ---------- 電腦 ----------
const V = [0, 100, 320, 330, 500, 900, 0];
const cen = i => { const r = i >> 3, c = i & 7; return 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)); }; // 0 邊 … 3 中央
const PT = [null, all(i => { const r = i >> 3, c = i & 7; return (r === 0 || r === 7) ? 0 : [0, 60, 26, 12, 6, 0, 0, 0][r] + (c === 3 || c === 4 ? [0, 0, 10, 16, 22, 4, -18, 0][r] : 0) - (c === 0 || c === 7 ? 4 : 0); }), all(i => cen(i) * 16 - 30), all(i => cen(i) * 8 - 8 - (i >> 3 === 7 ? 10 : 0)), all(i => (i >> 3 === 1 ? 14 : 0) + ((i & 7) === 3 || (i & 7) === 4 ? 6 : 0)), all(i => cen(i) * 3 - (i >> 3 === 7 ? 3 : 0))];
const KM = all(i => { const r = i >> 3, c = i & 7; return (r === 7 ? 12 : r === 6 ? -6 : -40) + (r === 7 && (c === 6 || c === 2 || c === 1) ? 26 : c === 3 || c === 4 ? -14 : 0); }), KE = all(i => cen(i) * 14 - 14);
function evalP(p) {
  let s = 0, mat = 0; const { b } = p, wp = new Int8Array(8), bp = new Int8Array(8); let wb = 0, bb = 0;
  for (let i = 0; i < 64; i++) { const v = b[i]; if (!v) continue; const a = v > 0 ? v : -v; if (a === 1) (v > 0 ? wp : bp)[i & 7]++; else if (a < 6) mat += V[a]; if (a === 3) v > 0 ? wb++ : bb++; if (a < 6) s += v > 0 ? V[a] + PT[a][i] : -V[a] - PT[a][i ^ 56]; }
  const eg = mat < 2600, KT2 = eg ? KE : KM; s += KT2[p.k[0]] - KT2[p.k[1] ^ 56]; if (wb > 1) s += 30; if (bb > 1) s -= 30;
  for (let i = 0; i < 64; i++) { const v = b[i], a = v > 0 ? v : -v; if (a === 1) { const c = i & 7, own = v > 0 ? wp : bp, o = v > 0 ? bp : wp; let d = 0; if (own[c] > 1) d -= 8; if (!(c && own[c - 1]) && !(c < 7 && own[c + 1])) d -= 12; let pass = true; for (let r = (i >> 3) - v; r > 0 && r < 7 && pass; r -= v) for (const k of [c - 1, c, c + 1]) if (k >= 0 && k < 8 && o[k] && b[r * 8 + k] === -v) pass = false; if (pass) d += [0, 90, 55, 30, 16, 8, 5, 0][v > 0 ? i >> 3 : 7 - (i >> 3)] * (eg ? 1.5 : 1); s += v * d; } else if (a === 4) { const c = i & 7; if (!(v > 0 ? wp : bp)[c]) s += v > 0 ? ((bp[c] ? 10 : 20)) : -(wp[c] ? 10 : 20); } else if (a === 3 || a === 5) { let n = 0; for (const ray of DR[i]) for (const x of ray) { n++; if (b[x]) break; } s += v > 0 ? n * 2 : -n * 2; } }
  if (!eg) for (const t of [1, -1]) { const k = p.k[t > 0 ? 0 : 1], r = (k >> 3) - t; if (r >= 0 && r < 8 && ((k & 7) < 3 || (k & 7) > 4)) for (const c of [(k & 7) - 1, k & 7, (k & 7) + 1]) if (c >= 0 && c < 8 && b[r * 8 + c] === t) s += t * 9; }
  if (eg && Math.abs(s) > 350) { const l = p.k[s > 0 ? 1 : 0], w = p.k[s > 0 ? 0 : 1]; const e = (3 - cen(l)) * 12 + (14 - Math.abs((l >> 3) - (w >> 3)) - Math.abs((l & 7) - (w & 7))) * 4; s += s > 0 ? e : -e; }
  return p.t * Math.round(s) + 8;
}
const Z = Array.from({ length: 13 * 64 + 90 }, () => [Math.random() * 2 ** 32 | 0, Math.random() * 2 ** 21 | 0]);
const hash = p => { let a = p.t, c = 0; for (let i = 0; i < 64; i++) if (p.b[i]) { const z = Z[(p.b[i] + 6) * 64 + i]; a ^= z[0]; c ^= z[1]; } const z = Z[13 * 64 + p.c], e = Z[13 * 64 + 16 + (p.e < 0 ? 0 : 1 + p.e)]; return ((a ^ z[0] ^ e[0]) >>> 0) + (c ^ z[1] ^ e[1]) * 2 ** 32; };
export function think({ fen: fs, seen = [], level = 'normal', ms }) {
  const p = parse(fs), L = moves(p); if (L.length < 2) return L[0]; const rnd = a => a[Math.floor(Math.random() * a.length)];
  if (level === 'easy' && Math.random() < 0.22) return rnd(L);
  const maxD = level === 'easy' ? 1 : level === 'normal' ? 3 : 40, end = Date.now() + (ms || (level === 'hard' ? 1500 : 900)), tt = new Map(), kill = [], hist = new Int32Array(4096), rep = {}; for (const k of seen) rep[k] = (rep[k] || 0) + 1; let nodes = 0, stop = false; const path = [];
  const order = (M, best, ply) => { const S = M.map(m => { const c = X(m) === 1 ? 1 : Math.abs(p.b[T(m)]); return m === best ? 1e9 : c ? 1e6 + V[c] * 10 - V[Math.abs(p.b[F(m)])] : P(m) ? 9e5 : kill[ply] === m ? 8e5 : hist[m & 4095]; }), I = M.map((_, i) => i).sort((a, b) => S[b] - S[a]); return I.map(i => M[i]); };
  function q(al, be) { if (!(++nodes & 1023) && Date.now() > end) stop = true; let s = evalP(p); if (s >= be || stop) return s; if (s > al) al = s; for (const m of order(pseudo(p, true), 0, 99)) { if (!P(m) && s + V[Math.abs(p.b[T(m)]) || 1] + 200 < al) continue; const t = p.t, u = make(p, m); if (inCheck(p, t)) { undo(p, u); continue; } const v = -q(-be, -al); undo(p, u); if (v > s) s = v; if (v > al) al = v; if (al >= be) break; } return s; }
  function ab(d, al, be, ply, nul) {
    if (!(++nodes & 1023) && Date.now() > end) stop = true; if (stop) return 0; if (p.h >= 100) return 0; const h = hash(p); if (path.includes(h)) return 0; const chk = inCheck(p); if (chk) d++; if (d <= 0) return q(al, be);
    const e = tt.get(h); if (e && e.d >= d && ply) { if (e.f === 0 || (e.f === 1 && e.s >= be) || (e.f === 2 && e.s <= al)) return e.s; }
    if (nul && !chk && d > 2 && ply && p.b.some(v => v * p.t > 1 && v * p.t < 6)) { const pe = p.e; p.e = -1; p.t = -p.t; const v = -ab(d - 3, -be, -be + 1, ply + 1, false); p.t = -p.t; p.e = pe; if (v >= be && !stop) return be; }
    path.push(h); let best = -1e9, bm = 0, n = 0; const a0 = al;
    for (const m of order(pseudo(p), e && e.m, ply)) { const t = p.t, quiet = !p.b[T(m)] && !P(m), u = make(p, m); if (inCheck(p, t)) { undo(p, u); continue; } n++; let v; if (n === 1) v = -ab(d - 1, -be, -al, ply + 1, true); else { const r = quiet && n > 4 && d > 2 && !chk ? 2 : 1; v = -ab(d - r, -al - 1, -al, ply + 1, true); if (v > al && (r > 1 || v < be)) v = -ab(d - 1, -be, -al, ply + 1, true); } undo(p, u); if (stop) break; if (v > best) { best = v; bm = m; } if (v > al) al = v; if (al >= be) { if (quiet) { kill[ply] = m; hist[m & 4095] += d * d; } break; } }
    path.pop(); if (stop) return 0; if (!n) return chk ? -1e5 + ply : 0; if (tt.size > 6e5) tt.clear(); tt.set(h, { d, s: best, m: bm, f: best >= be ? 1 : best > a0 ? 0 : 2 }); return best;
  }
  const noise = { easy: 70, normal: 22, hard: 4 }[level]; let R = L.map(m => ({ m, v: 0 })).sort(() => Math.random() - 0.5), pick = R[0].m, D = 0;
  for (let d = 1; d <= maxD && !stop; d++) {
    const S = []; let al = -1e9; for (const o of R) { const u = make(p, o.m), again = rep[key(p)] || 0, h = hash(p); let v = again >= 1 ? 0 : -ab(d - 1, -1e9, level === 'hard' ? -al : 1e9, 1, true); void h; undo(p, u); if (stop) break; S.push({ m: o.m, v }); if (v > al) al = v; }
    if (S.length && (!stop || S.length > 1)) { if (!stop) { R = S.sort((a, b) => b.v - a.v); pick = R[0].m; D = d; if (R[0].v > 9e4) break; } else { const b = S.reduce((a, x) => (x.v > a.v ? x : a)); if (b.v > R[0].v - 30 && S[0].m === R[0].m) pick = b.m; } }
  }
  if (level !== 'hard' && R[0].v < 9e4) pick = R.map(o => ({ m: o.m, v: o.v + Math.random() * noise })).sort((a, b) => b.v - a.v)[0].m; think.info = { D, nodes, v: R[0].v }; return pick;
}
