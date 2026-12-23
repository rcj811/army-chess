// Driftwood Chess：對局流程。seats[0]、[1] 是兩個玩家，white 記誰拿白棋
import { START, parse, fen, moves, play, san, key, inCheck, dead, bare, think, F, T, P } from './engine.js';
import { ask } from '../kit/brain.js';
// cfg.clock 是「分+加秒」的文字，off＝不計時（資料庫不能存空值，陣列也不好比對）
const ck = c => (c.clock && c.clock !== 'off' ? String(c.clock).split('+').map(Number) : null), C = c => ck(c)[0] * 60000, inc = c => ck(c)[1] * 1000, side = (st, i) => (i === st.white ? 1 : -1);
function end(st, w, why) { st.phase = 'over'; st.win = { s: w, why }; st.due = null; st.offer = -1; st.step++; if (w >= 0) st.wins[w] += 1; else { st.wins[0] += 0.5; st.wins[1] += 0.5; } }
export const G = {
  id: 'chess', min: 1, max: 2, ownClock: true,
  newMatch(cfg, seats, prev) {
    seats = seats.slice(0, 2); while (seats.length < 2) seats.push({ ai: true, name: 'Bot', level: cfg.level || 'normal' }); const same = prev && prev.seats.every((s, i) => s.uid === seats[i].uid);
    const white = same && cfg.color !== 'w' && cfg.color !== 'b' ? 1 - prev.white : cfg.color === 'w' ? 0 : cfg.color === 'b' ? 1 : Math.floor(Math.random() * 2), now = Date.now();
    return { seats, white, fen: START, seen: [key(parse(START))], hist: [], turn: white, phase: 'play', win: null, offer: -1, wins: same ? prev.wins : [0, 0], clock: ck(cfg) ? [C(cfg), C(cfg)] : null, due: ck(cfg) ? now + C(cfg) : null, at: now };
  },
  reseat: st => st.seats.map(s => (s.off ? { ai: true, name: 'Bot', level: st.cfg.level } : s)),
  go(st, m, now) {
    const p = parse(st.fen), i = st.turn, s = san(p, m), was = st.fen; play(p, m); st.fen = fen(p); st.hist.push({ s, m, f: was, c: st.clock && [...st.clock] }); st.seen.push(key(p)); st.turn = 1 - i; st.step++; st.at = now; st.offer = st.offer === i ? i : -1;
    if (st.clock) { st.clock[i] = Math.max(0, st.due - now) + inc(st.cfg); st.due = now + st.clock[st.turn]; }
    if (!moves(p).length) end(st, inCheck(p) ? i : -1, inCheck(p) ? 'mate' : 'stale'); else if (dead(p)) end(st, -1, 'dead'); else if (p.h >= 100) end(st, -1, 'fifty'); else if (st.seen.filter(x => x === st.seen.at(-1)).length > 2) end(st, -1, 'three'); return true;
  },
  act(st, i, a, now) {
    if (a.a === 'move') { if (i !== st.turn || a.step !== st.step) return false; const m = moves(parse(st.fen)).find(x => F(x) === a.f && T(x) === a.t && P(x) === (a.p || 0)); return m == null ? false : G.go(st, m, now); }
    if (a.a === 'resign') { end(st, 1 - i, 'resign'); return true; }
    if (a.a === 'draw') { if (st.seats[1 - i].ai || st.offer === i || st.hist.length < 2) return false; if (st.offer === 1 - i) end(st, -1, 'agree'); else st.offer = i; return true; }
    if (a.a === 'nodraw') { if (st.offer !== 1 - i) return false; st.offer = -1; return true; }
    if (a.a === 'undo') { if (!st.cfg.solo || st.turn !== i || st.hist.length < 2) return false; const h = st.hist.splice(-2)[0]; st.fen = h.f; st.seen.splice(-2); st.step++; if (st.clock) { st.clock = h.c; st.due = now + st.clock[i]; } return true; }
    return false;
  },
  tick(st, now, h) {
    if (st.due && now >= st.due) { const w = 1 - st.turn; st.clock[st.turn] = 0; if (bare(parse(st.fen), side(st, w))) end(st, -1, 'timebare'); else end(st, w, 'time'); return true; }
    for (const [k, s] of st.seats.entries()) if (!s.ai) { if (s.off) { st.gone = st.gone || {}; st.gone[k] = st.gone[k] || now; if (now - st.gone[k] > 60000) { end(st, 1 - k, 'left'); return true; } } else if (st.gone) delete st.gone[k]; }
    const s = st.seats[st.turn]; if (!s.ai || now - st.at < 700 * h.speed) return false;
    const m = ask(`c${st.gid}_${st.step}`, { fen: st.fen, seen: st.seen, level: s.level }, think); return m == null ? false : G.go(st, m, now);
  },
  join(st, m) { const s = st.seats.find(x => x.ai); if (!s) return false; Object.assign(s, { uid: m.uid, name: m.name, off: false }); delete s.ai; delete s.level; return true; },
  viewFor: st => ({ white: st.white, fen: st.fen, turn: st.turn, san: st.hist.map(h => h.s), last: st.hist.length ? st.hist.at(-1).m : null, offer: st.offer, win: st.win, wins: st.wins, clock: st.clock }),
};
