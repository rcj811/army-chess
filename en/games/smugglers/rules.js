// Word Smugglers：兩隊船員、25 個貨箱。船長看得到貨單，用一個英文字加一個數字打暗號
import { NOUN } from '../words.js';
import { isRude } from '../../src/guest.js';
export const TEAM = ['Coral', 'Teal'];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const on = s => !s.off && !s.kicked, T = c => (c.timer ? c.timer * 1000 : 0), left = (st, t) => st.key.filter((k, i) => k === t && !st.open[i]).length;
/** 暗號合不合規定；合就回傳空字串 */
export function badSignal(w, words) {
  w = String(w || '').trim().toLowerCase(); if (!w) return 'Type one word as your signal.'; if (/\s/.test(w)) return 'Just one word, please.'; if (!/^[a-z][a-z'-]{0,19}$/.test(w)) return 'Letters only, up to 20.'; if (isRude(w)) return 'Let’s keep it friendly. Try another word.';
  const s = w.replace(/[^a-z]/g, ''), st = x => (x.length > 3 ? x.replace(/(es|s)$/, '') : x), hit = words.find(x => s === x || st(s) === st(x) || (x.length > 3 && s.includes(x)) || (s.length > 3 && x.includes(s))); return hit ? `Too close to “${hit}”, which is still on the dock.` : '';
}
/** 分隊：先照大家選的，再補平衡；每隊至少 2 人 */
export function split(hs) {
  const S = hs.map(m => ({ uid: m.uid, name: m.name, t: m.z && m.z[0] === 'A' ? 0 : m.z && m.z[0] === 'B' ? 1 : -1, c: !!(m.z && m.z[1] === '!') })), n = t => S.filter(s => s.t === t).length;
  for (const s of shuffle(S.filter(x => x.t < 0))) s.t = n(0) === n(1) ? Math.floor(Math.random() * 2) : n(0) < n(1) ? 0 : 1;
  for (const t of [0, 1]) while (n(t) < 2 && n(1 - t) > 2) { const k = S.filter(s => s.t !== t).sort((a, b) => a.c - b.c)[0]; k.t = t; k.c = false; }
  for (const t of [0, 1]) { const m = S.filter(s => s.t === t), c = m.find(s => s.c) || m[Math.floor(Math.random() * m.length)]; m.forEach(s => { s.cap = s === c; delete s.c; }); } return S;
}
const log = (st, m) => { st.log.push(m); if (st.log.length > 30) st.log.shift(); };
function turn(st, t, now) { st.team = t; st.phase = 'signal'; st.sig = null; st.marks = {}; st.step++; st.due = T(st.cfg) ? now + T(st.cfg) : null; }
function end(st, t, why) { st.phase = 'over'; st.win = { t, why }; st.wins[t]++; st.due = null; st.marks = {}; st.step++; }
export const G = {
  id: 'smugglers', min: 4, max: 10, split,
  newMatch(cfg, seats, prev) {
    const first = prev ? 1 - prev.first : Math.floor(Math.random() * 2), used = prev ? prev.used : [], pool = NOUN.filter(w => !used.includes(w)), words = shuffle(pool.length >= 25 ? pool : [...NOUN]).slice(0, 25);
    if (prev) { // 再來一局：隊伍不變，船長換人當；有人離開就重新平衡
      seats = seats.map((s, i) => ({ ...s, t: prev.seats.find(x => x.uid === s.uid).t })); const n = t => seats.filter(s => s.t === t).length; for (const t of [0, 1]) while (n(t) < 2 && n(1 - t) > 2) seats.find(s => s.t !== t).t = t;
      for (const t of [0, 1]) { const m = seats.filter(s => s.t === t), k = m.findIndex(s => (prev.seats.find(x => x.uid === s.uid) || {}).cap); m.forEach((s, i) => { s.cap = i === (k + 1) % m.length; }); }
    } else { const P = cfg.teams || {}; seats = seats.map(s => ({ ...s, ...(P[s.uid] || {}) })); if (seats.some(s => s.t == null)) seats = split(seats); }
    const st = { cfg, seats, first, words, key: shuffle([...Array(9).fill(first), ...Array(8).fill(1 - first), ...Array(7).fill(2), 3]), open: Array(25).fill(false), used: [...used, ...words].slice(-250), log: [], wins: prev ? prev.wins : [0, 0], step: prev ? prev.step + 1 : 0, win: null, marks: {} };
    if ([0, 1].some(t => seats.filter(s => s.t === t).length < 2)) { st.team = first; end(st, seats.filter(s => s.t === 0).length < 2 ? 1 : 0, 'left'); return st; }
    turn(st, first, Date.now() + 8000); return st;
  },
  act(st, i, a, now) {
    const s = st.seats[i]; if (s.t !== st.team) return false;
    if (a.a === 'signal') { const n = a.n; if (st.phase !== 'signal' || !s.cap || a.step !== st.step || !Number.isInteger(n) || n < 1 || n > 9 || badSignal(a.w, st.words.filter((w, k) => !st.open[k]))) return false; st.sig = { w: String(a.w).trim().toLowerCase(), n, left: n + 1, hit: 0 }; log(st, { t: st.team, w: st.sig.w, n, o: [] }); st.phase = 'guess'; st.step++; st.due = T(st.cfg) ? now + T(st.cfg) : null; return true; }
    if (st.phase !== 'guess' || s.cap) return false;
    if (a.a === 'mark') { if (!(a.i >= 0 && a.i < 25) || st.open[a.i]) return false; if (st.marks[s.uid] === a.i) delete st.marks[s.uid]; else st.marks[s.uid] = a.i; return true; }
    if (a.a === 'pass') { if (a.step !== st.step || !st.log.at(-1).o.length) return false; turn(st, 1 - st.team, now); return true; }
    if (a.a === 'open') {
      if (a.step !== st.step || !(a.i >= 0 && a.i < 25) || st.open[a.i]) return false; const k = st.key[a.i], t = st.team; st.open[a.i] = true; st.last = a.i; st.step++; for (const u in st.marks) if (st.marks[u] === a.i) delete st.marks[u]; st.log.at(-1).o.push([st.words[a.i], k]);
      if (k === 3) end(st, 1 - t, 'kraken'); else if (!left(st, 0)) end(st, 0, 'all'); else if (!left(st, 1)) end(st, 1, 'all'); else if (k !== t || --st.sig.left <= 0) turn(st, 1 - t, now); return true;
    }
    return false;
  },
  tick(st, now) {
    let ch = false;
    for (const t of [0, 1]) { // 船長斷線太久就由隊友接手；一隊剩不到 2 人就結束
      const m = st.seats.filter(s => s.t === t && on(s)), c = m.find(s => s.cap); st.miss = st.miss || [0, 0]; st.few = st.few || [0, 0];
      if (m.length < 2) { st.few[t] = st.few[t] || now; if (now - st.few[t] > 120000) { end(st, 1 - t, 'left'); return true; } } else st.few[t] = 0;
      if (!c && m.length >= 2) { st.miss[t] = st.miss[t] || now; if (now - st.miss[t] > 30000) { st.seats.forEach(s => { if (s.t === t) s.cap = false; }); m[0].cap = true; st.miss[t] = 0; delete st.marks[m[0].uid]; ch = true; } } else st.miss[t] = 0;
    }
    if (st.due && now >= st.due) { turn(st, 1 - st.team, now); return true; } return ch;
  },
  viewFor(st, i) {
    const s = st.seats[i], all = s.cap || st.phase === 'over';
    return { words: st.words, key: st.key.map((k, j) => (all || st.open[j] ? k : -1)), open: st.open, team: st.team, first: st.first, sig: st.sig, marks: st.marks, log: st.log, last: st.last, left: [left(st, 0), left(st, 1)], wins: st.wins, win: st.win, seats: st.seats.map(({ uid, name, t, cap, off, kicked }) => ({ uid, name, t, cap: !!cap, off, kicked })) };
  },
  join(st, m) { const n = t => st.seats.filter(s => s.t === t && on(s)).length; st.seats.push({ ...m, t: n(0) <= n(1) ? 0 : 1, cap: false }); return true; },
};
