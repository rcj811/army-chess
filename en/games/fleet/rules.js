// Foghorn Fleet：10×10 海面，各藏五艘船。對手的船位只留在主持人這邊
export const S = 10, SHIPS = [['Ferry', 5], ['Freighter', 4], ['Trawler', 3], ['Tugboat', 3], ['Skiff', 2]];
export const cells = (k, i, v) => { const n = SHIPS[k][1], r = Math.floor(i / S), c = i % S; if (!Number.isInteger(i) || i < 0 || i >= S * S || (v ? r + n > S : c + n > S)) return null; return Array.from({ length: n }, (_, j) => i + j * (v ? S : 1)); };
/** 佈陣合不合法：L＝[[起點, 直的嗎], …] 五艘 */
export function valid(L) { if (!Array.isArray(L) || L.length !== SHIPS.length) return false; const u = new Set(); for (let k = 0; k < L.length; k++) { const c = Array.isArray(L[k]) && cells(k, L[k][0], !!L[k][1]); if (!c) return false; for (const x of c) { if (u.has(x)) return false; u.add(x); } } return true; }
export function shuffle() { for (;;) { const L = SHIPS.map(() => [Math.floor(Math.random() * S * S), Math.random() < 0.5]); if (valid(L)) return L; } }
const map = L => { const m = Array(S * S).fill(-1); L.forEach(([i, v], k) => cells(k, i, v).forEach(x => { m[x] = k; })); return m; };
const sunk = (st, i) => SHIPS.map((_, k) => cells(k, ...st.ships[i][k]).every(x => st.shots[i][x])); // i 的哪些船沉了
const alive = (st, i) => sunk(st, i).filter(x => !x).length, T = c => (c.timer ? c.timer * 1000 : 0);
export const quota = (st, i) => (st.cfg.mode === 'salvo' ? Math.min(alive(st, i), st.shots[1 - i].filter(x => !x).length) : 1);
/** 電腦挑一格：known＝對 1-i 開過的砲與結果（不偷看船位） */
export function aim(st, i, level, skip = []) {
  const o = 1 - i, sh = st.shots[o], m = map(st.ships[o]), sk = sunk(st, o), free = []; for (let x = 0; x < S * S; x++) if (!sh[x] && !skip.includes(x)) free.push(x); const rnd = a => a[Math.floor(Math.random() * a.length)];
  const hits = []; for (let x = 0; x < S * S; x++) if (sh[x] && m[x] >= 0 && !sk[m[x]]) hits.push(x); // 打中但還沒沉
  if (level === 'easy' && Math.random() < 0.35) return rnd(free);
  if (level !== 'hard') { const nb = x => [x % S ? x - 1 : -1, x % S < 9 ? x + 1 : -1, x - S, x + S].filter(y => free.includes(y)); const line = hits.flatMap(x => [1, S].filter(d => hits.includes(x + d) && (d === S || x % S < 9)).flatMap(d => [x - d, x + 2 * d].filter(y => nb(x).includes(y) || nb(x + d).includes(y)))), t = (level === 'normal' && line.length) ? line : hits.flatMap(nb); if (t.length) return rnd(t); const par = free.filter(x => (Math.floor(x / S) + x) % 2 === 0); return rnd(level === 'normal' && par.length ? par : free); }
  const w = new Float64Array(S * S); SHIPS.forEach((_, k) => { if (sk[k]) return; for (let x = 0; x < S * S; x++) for (const v of [false, true]) { const c = cells(k, x, v); if (!c) continue; let h = 0, ok = true; for (const y of c) { if (sh[y]) { if (hits.includes(y)) h++; else { ok = false; break; } } } if (!ok) continue; const q = h ? 60 ** h : 1; for (const y of c) if (!sh[y]) w[y] += q; } });
  let b = -1, B = []; for (const x of free) { if (w[x] > b + 1e-9) { b = w[x]; B = [x]; } else if (Math.abs(w[x] - b) < 1e-9) B.push(x); } return rnd(B);
}
export const G = {
  id: 'fleet', min: 1, max: 2,
  newMatch(cfg, seats, prev) {
    seats = seats.slice(0, 2); while (seats.length < 2) seats.push({ ai: true, name: 'Bot', level: cfg.level || 'normal' }); const now = Date.now(), same = prev && prev.seats.every((s, i) => s.uid === seats[i].uid);
    return { seats, phase: 'place', ships: seats.map(shuffle), ready: seats.map(s => !!s.ai), shots: [0, 1].map(() => Array(S * S).fill(false)), turn: 0, first: prev ? 1 - prev.first : cfg.solo ? 0 : Math.floor(Math.random() * 2), last: null, n: [0, 0], win: null, wins: same ? prev.wins : [0, 0], due: now + 120000, at: now };
  },
  reseat: st => st.seats.map(s => (s.off ? { ai: true, name: 'Bot', level: st.cfg.level } : s)),
  begin(st, now) { st.phase = 'fire'; st.turn = st.first; st.step++; st.at = now; st.due = T(st.cfg) ? now + T(st.cfg) : null; },
  fire(st, C, now) {
    const i = st.turn, o = 1 - i, m = map(st.ships[o]), was = sunk(st, o); let hit = false; for (const x of C) { st.shots[o][x] = true; st.n[i]++; if (m[x] >= 0) hit = true; } const is = sunk(st, o); st.last = { by: i, c: C, h: C.map(x => m[x] >= 0), s: is.map((x, k) => (x && !was[k] ? k : -1)).filter(k => k >= 0) }; st.step++; st.at = now;
    if (is.every(Boolean)) { st.phase = 'over'; st.win = { s: i, why: 'all' }; st.wins[i]++; st.due = null; return true; } if (!(st.cfg.mode === 'again' && hit)) st.turn = o; st.due = T(st.cfg) ? now + T(st.cfg) : null; return true;
  },
  act(st, i, a, now) {
    if (st.phase === 'place') { if (a.a === 'ready' && !st.ready[i] && valid(a.L)) { st.ships[i] = a.L.map(([x, v]) => [x, !!v]); st.ready[i] = true; if (st.ready.every(Boolean)) G.begin(st, now); return true; } if (a.a === 'edit' && st.ready[i]) { st.ready[i] = false; return true; } return false; }
    if (a.a !== 'fire' || i !== st.turn || a.step !== st.step || !Array.isArray(a.c)) return false; const C = [...new Set(a.c)]; if (C.length !== a.c.length || C.length !== quota(st, i) || !C.every(x => Number.isInteger(x) && x >= 0 && x < S * S && !st.shots[1 - i][x])) return false; return G.fire(st, C, now);
  },
  tick(st, now, h) {
    const both = st.seats.map(s => s.ai || s.off); if (st.phase === 'place') { let ch = false; if (now >= st.due || both.some((x, k) => x && !st.ready[k])) st.seats.forEach((s, k) => { if (!st.ready[k] && (now >= st.due || (both[k] && now - st.at > 8000))) { st.ready[k] = true; ch = true; } }); if (st.ready.every(Boolean)) { G.begin(st, now); return true; } return ch; }
    const s = st.seats[st.turn], late = st.due && now >= st.due; if (!both[st.turn] && !late) return false; if (!late && now - st.at < (s.off && !s.ai ? 4000 : st.last && st.last.by === st.turn ? 1100 : 1500) * h.speed) return false;
    const C = []; for (let k = quota(st, st.turn); k > 0; k--) C.push(aim(st, st.turn, s.level || (late ? 'easy' : 'normal'), C)); return G.fire(st, C, now);
  },
  viewFor(st, i) {
    const o = 1 - i, side = k => { const m = map(st.ships[k]); return st.shots[k].map((x, j) => (x ? (m[j] >= 0 ? 2 : 1) : 0)); }, so = sunk(st, o);
    return { mine: st.ships[i], ready: st.ready, sea: [side(i), side(o)], sunk: [sunk(st, i), so], theirs: st.phase === 'place' ? [] : st.ships[o].map((L, k) => (so[k] || st.phase === 'over' ? L : null)), turn: st.turn, last: st.last, quota: st.phase === 'fire' ? quota(st, st.turn) : 0, n: st.n, win: st.win, wins: st.wins };
  },
  join(st, m) { const s = st.seats.find(x => x.ai); if (!s) return false; Object.assign(s, { uid: m.uid, name: m.name, off: false }); delete s.ai; delete s.level; return true; },
};
