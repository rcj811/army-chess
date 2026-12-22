// Sketch Shanty：輪流畫，其他人猜。主持人這邊才知道答案
import { DRAW } from '../words.js';
import { isRude } from '../../src/guest.js';
export const PICK = 15, REVEAL = 7;
export const norm = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().replace(/^(a|an|the) /, '').replace(/ /g, '');
const stem = s => (s.length > 3 ? s.replace(/(es|s)$/, '') : s);
export const same = (a, b) => { a = norm(a); b = norm(b); return !!a && (a === b || stem(a) === stem(b) || a === b + 's' || a + 's' === b); };
export function near(a, b) { a = norm(a); b = norm(b); if (b.length < 4 || Math.abs(a.length - b.length) > 1) return false; let p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length] === 1; }
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pool = lv => (lv === 'easy' ? DRAW.easy : lv === 'hard' ? [...DRAW.mid, ...DRAW.hard] : [...DRAW.easy, ...DRAW.mid]);
const on = s => !s.off && !s.kicked, note = (st, m) => { st.feed.push({ id: ++st.fid, ...m }); if (st.feed.length > 40) st.feed.shift(); };
export const mask = (w, open) => [...w].map((c, i) => (c === ' ' ? ' ' : open.includes(i) ? c : '_')).join('');

function nextTurn(st, now) {
  const c = st.seats.map((s, i) => [st.drawn[i], i]).filter(([d, i]) => on(st.seats[i]) && d < st.cfg.rounds).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  st.step++; st.got = []; st.open = []; st.flags = []; st.gain = null; st.word = '';
  if (!c.length || st.seats.filter(on).length < 2) { st.phase = 'over'; st.due = null; st.who = -1; return; }
  st.who = c[0][1]; st.drawn[st.who]++; st.round = st.drawn[st.who]; const p = pool(st.cfg.words), left = p.filter(w => !st.used.includes(w)); if (left.length < 3) st.used = []; st.pick = shuffle([...(left.length < 3 ? p : left)]).slice(0, 3); st.used.push(...st.pick);
  st.phase = 'pick'; st.pid = 'd' + st.gid36 + st.step; st.due = now + PICK * 1000;
}
function choose(st, i, now) { st.word = st.pick[i]; st.phase = 'draw'; st.t0 = now; st.due = now + st.cfg.secs * 1000; st.step++; note(st, { k: 'sys', t: `${st.seats[st.who].name} is drawing` }); }
function finish(st, now, why) {
  st.gain = st.seats.map(() => 0); if (why !== 'skip') { for (const g of st.got) st.gain[g.i] += g.p; if (st.got.length) st.gain[st.who] += Math.round(st.got.reduce((a, g) => a + g.p, 0) / Math.max(1, st.seats.filter((s, i) => i !== st.who && on(s)).length) * 0.8); }
  st.gain.forEach((g, i) => { st.score[i] += g; }); st.why = why; st.phase = 'reveal'; st.due = now + REVEAL * 1000; st.step++; note(st, { k: 'sys', t: `The word was “${st.word}”` });
}
const all = st => st.seats.every((s, i) => i === st.who || !on(s) || st.got.some(g => g.i === i));
export const G = {
  id: 'sketch', min: 2, max: 8,
  newMatch(cfg, seats, prev) { const now = Date.now(), st = { seats, cfg, step: prev ? prev.step + 1 : 0, score: seats.map(() => 0), drawn: seats.map(() => 0), used: prev ? prev.used : [], feed: [], fid: prev ? prev.fid : 0, gid36: now.toString(36) }; nextTurn(st, now); return st; },
  act(st, i, a, now) {
    if (a.a === 'pick') { if (st.phase !== 'pick' || i !== st.who || !st.pick[a.w]) return false; choose(st, a.w, now); return true; }
    if (a.a === 'done') { if (st.phase !== 'draw' || i !== st.who || !st.got.length) return false; finish(st, now, 'done'); return true; }
    if (a.a === 'flag') { if (st.phase !== 'draw' || i === st.who || st.flags.includes(i)) return false; st.flags.push(i); const n = st.seats.filter((s, k) => k !== st.who && on(s)).length; if (st.flags.length > n / 2) { note(st, { k: 'sys', t: 'Players voted to skip this drawing' }); finish(st, now, 'skip'); } return true; }
    if (a.a === 'guess') {
      const t = String(a.t || '').replace(/\s+/g, ' ').trim().slice(0, 40); if (!t || st.phase !== 'draw' || i === st.who || st.got.some(g => g.i === i)) return false; if (st.last && now - (st.last[i] || 0) < 400) return false; (st.last = st.last || {})[i] = now;
      if (same(t, st.word)) { const f = Math.max(0, (st.due - now) / (st.cfg.secs * 1000)); st.got.push({ i, p: Math.round(40 + 60 * f) + (st.got.length ? 0 : 20) }); note(st, { k: 'ok', i }); if (all(st)) finish(st, now, 'all'); return true; }
      if (near(t, st.word)) note(st, { k: 'near', i, t, to: i }); else if (norm(t).includes(norm(st.word))) note(st, { k: 'near', i, t, to: i }); else note(st, { k: 'say', i, t: isRude(t) ? '***' : t }); return true;
    }
    return false;
  },
  tick(st, now) {
    if (st.seats.filter(on).length < 2) { st.lone = st.lone || now; if (now - st.lone > 20000) { st.phase = 'over'; st.due = null; st.step++; return true; } } else st.lone = 0;
    const late = now >= st.due;
    if (st.phase === 'pick') { if (!on(st.seats[st.who]) && now > st.due - (PICK - 4) * 1000) { note(st, { k: 'sys', t: `${st.seats[st.who].name} is away` }); nextTurn(st, now); return true; } if (late) { choose(st, 0, now); return true; } return false; }
    if (st.phase === 'reveal') { if (late) { nextTurn(st, now); return true; } return false; }
    if (st.phase !== 'draw') return false;
    if (late || all(st)) { finish(st, now, late ? 'time' : 'all'); return true; }
    if (!on(st.seats[st.who])) { st.gone = st.gone || now; if (now - st.gone > 6000) { st.gone = 0; finish(st, now, 'gone'); return true; } } else st.gone = 0;
    const f = 1 - (st.due - now) / (st.cfg.secs * 1000), L = [...st.word].map((c, i) => [c, i]).filter(([c]) => c !== ' ').map(x => x[1]), want = !st.cfg.hints ? 0 : Math.min(Math.floor(L.length / 2), Math.floor(Math.max(0, f - 0.4) / 0.6 * (L.length / 2 + 1)));
    if (st.open.length < want) { st.open.push(shuffle(L.filter(i => !st.open.includes(i)))[0]); return true; } return false;
  },
  viewFor(st, i) {
    const me = i === st.who, know = me || st.phase === 'reveal' || st.phase === 'over' || st.got.some(g => g.i === i);
    return { who: st.who, round: st.round, score: st.score, pid: st.pid, got: st.got.map(g => g.i), flags: st.flags.length, flagged: st.flags.includes(i), gain: st.gain, why: st.why, word: st.phase === 'pick' ? '' : know ? st.word : mask(st.word, st.open), know: st.phase !== 'pick' && know, pick: me && st.phase === 'pick' ? st.pick : null, feed: st.feed.filter(m => m.to == null || m.to === i) };
  },
  pen: st => (st.phase === 'draw' || st.phase === 'pick' ? { uid: st.seats[st.who].uid, id: st.pid } : null),
  join(st, m) { st.seats.push(m); st.score.push(0); st.drawn.push(Math.max(0, Math.min(...st.drawn))); if (st.gain) st.gain.push(0); note(st, { k: 'sys', t: `${m.name} joined` }); return true; },
};
