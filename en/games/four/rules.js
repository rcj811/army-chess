// Four Afloat：七條水道、六層深。放開浮球就往上浮，四顆連線獲勝
export const W = 7, H = 6;   // 第 0 層是水面
export const LINES = []; for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) { const e = [0, 1, 2, 3].map(k => [r + dr * k, c + dc * k]); if (e.every(([a, b]) => a >= 0 && a < H && b >= 0 && b < W)) LINES.push(e.map(([a, b]) => a * W + b)); }
const AT = Array.from({ length: W * H }, (_, i) => LINES.filter(l => l.includes(i)));
export const slot = (b, c) => { for (let r = 0; r < H; r++) if (!b[r * W + c]) return r * W + c; return -1; };
export const won = (b, i) => { const p = b[i], hit = AT[i].filter(l => l.every(x => b[x] === p)); return hit.length ? [...new Set(hit.flat())] : null; };
const ORD = [3, 2, 4, 1, 5, 0, 6];
const evalB = (b, me) => { let s = 0; for (const l of LINES) { let a = 0, o = 0; for (const x of l) { if (b[x] === me) a++; else if (b[x]) o++; } if (a && o) continue; s += a ? [0, 1, 6, 30][a] || 0 : o ? -([0, 1, 6, 34][o] || 0) : 0; } return s; };
function search(b, me, d, al, be, n) {
  if (n === W * H) return 0; if (!d) return evalB(b, me);
  for (const c of ORD) { const i = slot(b, c); if (i < 0) continue; b[i] = me; const w = won(b, i); b[i] = 0; if (w) return 1e5 + d; }
  let best = -1e9; for (const c of ORD) { const i = slot(b, c); if (i < 0) continue; b[i] = me; const v = -search(b, 3 - me, d - 1, -be, -al, n + 1); b[i] = 0; if (v > best) best = v; if (v > al) al = v; if (al >= be) break; }
  return best;
}
export function think(board, me, level = 'normal') {
  const b = board.slice(), n = b.filter(Boolean).length, free = ORD.filter(c => slot(b, c) >= 0), D = { easy: 2, normal: 4, hard: 7 }[level] || 4; if (!n) return level === 'easy' ? free[Math.floor(Math.random() * free.length)] : 3;
  if (level === 'easy' && Math.random() < 0.3) return free[Math.floor(Math.random() * free.length)];
  const S = free.map(c => { const i = slot(b, c); b[i] = me; const v = won(b, i) ? 1e6 : -search(b, 3 - me, D - 1, -1e9, 1e9, n + 1); b[i] = 0; return [v + Math.random() * (level === 'hard' ? 0.5 : 3), c]; }); return S.sort((x, y) => y[0] - x[0])[0][1];
}
const T = cfg => (cfg.timer ? cfg.timer * 1000 : 0);
export const G = {
  id: 'four', min: 1, max: 2,
  newMatch(cfg, seats, prev) {
    seats = seats.slice(0, 2); while (seats.length < 2) seats.push({ ai: true, name: 'Bot', level: cfg.level || 'normal' }); const first = prev ? 1 - prev.first : cfg.solo ? 0 : Math.floor(Math.random() * 2);
    return { seats, first, turn: first, board: Array(W * H).fill(0), moves: [], phase: 'play', win: null, wins: prev && prev.seats.every((s, i) => s.uid === seats[i].uid) ? prev.wins : [0, 0], due: cfg.timer ? Date.now() + T(cfg) : null };
  },
  reseat: st => st.seats.map(s => (s.off ? { ai: true, name: 'Bot', level: st.cfg.level } : s)),
  drop(st, c, now) {
    const i = slot(st.board, c); if (i < 0) return false; st.board[i] = st.turn + 1; st.moves.push(i); st.step++; st.at = now; const w = won(st.board, i);
    if (w || st.moves.length === W * H) { st.phase = 'over'; st.due = null; st.win = { s: w ? st.turn : -1, cells: w || [] }; if (w) st.wins[st.turn]++; } else { st.turn = 1 - st.turn; st.due = T(st.cfg) ? now + T(st.cfg) : null; } return true;
  },
  act(st, i, a, now) { return a.a === 'drop' && a.step === st.step && i === st.turn && a.c >= 0 && a.c < W ? G.drop(st, a.c, now) : false; },
  tick(st, now, h) {
    const s = st.seats[st.turn], late = st.due && now >= st.due; st.at = st.at || now; if (!(s.ai || s.off || late)) return false; if (!late && now - st.at < (s.off && !s.ai ? 3000 : 900) * h.speed) return false;
    return G.drop(st, think(st.board, st.turn + 1, s.level || (late ? 'easy' : 'normal')), now);
  },
  viewFor: st => ({ board: st.board, moves: st.moves, turn: st.turn, first: st.first, win: st.win, wins: st.wins }),
  join(st, m) { const s = st.seats.find(x => x.ai); if (!s) return false; Object.assign(s, { uid: m.uid, name: m.name, off: false }); delete s.ai; delete s.level; return true; },
};
