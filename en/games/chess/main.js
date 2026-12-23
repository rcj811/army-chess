import { mount, esc } from '../kit/kit.js';
import { G as R } from './rules.js';
import { parse, letter, moves, inCheck, F, T, P, sq } from './engine.js';
import { piece } from './pieces.js';
const NAME = { P: 'pawn', N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king' }, VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const WHY = { mate: 'Checkmate', stale: 'Stalemate: no legal moves, but no check', dead: 'Not enough pieces left to checkmate', fifty: '50 moves without a capture or pawn move', three: 'The same position came up three times', agree: 'Draw agreed', resign: 'By resignation', time: 'Out of time', timebare: 'Time ran out, but the other side can’t checkmate', left: 'The other player left' };
let sel = -1, pos = null, legal = [], c0 = null, drag = null, iv = 0, flip = false, ask = null;
const $ = s => c0.root().querySelector(s), my = () => c0.v.phase === 'play' && c0.v.turn === c0.v.you, col = i => (i === c0.v.white ? 1 : -1);
function go(f, t) {
  const L = legal.filter(m => F(m) === f && T(m) === t); if (!L.length) return false; sel = -1;
  if (P(L[0])) { ask = { f, t }; const w = pos.t > 0; c0.dlg(`<h2>Promote to</h2><div class="pro">${[5, 4, 3, 2].map(k => { const l = ' PNBRQK'[k]; return `<button type="button" data-pr="${k}" aria-label="${NAME[l]}">${piece(w ? l : l.toLowerCase())}</button>`; }).join('')}</div>`); document.querySelectorAll('[data-pr]').forEach(b => { b.onclick = () => { const a = ask; c0.closeDlg(); send(a.f, a.t, +b.dataset.pr); }; }); board(); return true; }
  send(f, t); return true;
}
function send(f, t, p) { const v = c0.v; c0.act({ a: 'move', f, t, ...(p ? { p } : {}), step: v.step }); legal = []; board([f, t]); }
function tap(i) { if (!my()) { if (c0.v.phase === 'play') c0.toast(`${c0.v.seats[c0.v.turn].name} is thinking.`, 1500); return; } if (sel >= 0 && sel !== i && go(sel, i)) return; const own = pos.b[i] * pos.t > 0; if (own && !legal.some(m => F(m) === i) && legal.length) c0.toast(inCheck(pos) ? 'You’re in check. Deal with that first.' : 'That piece can’t move right now.', 1800); sel = own && sel !== i && legal.some(m => F(m) === i) ? i : -1; c0.play('tap'); board(); }
function board(ghost) {
  const v = c0.v, last = v.last, to = new Set(sel >= 0 ? legal.filter(m => F(m) === sel).map(T) : []), chk = v.phase !== 'over' || v.win.why === 'mate' ? (inCheck(pos) ? pos.k[pos.t > 0 ? 0 : 1] : -1) : -1; let h = '';
  for (let k = 0; k < 64; k++) { const i = flip ? 63 - k : k, x = pos.b[i], r = k >> 3, c = k & 7, dk = ((i >> 3) + i) & 1, hidden = ghost && ghost[0] === i, sh = ghost && ghost[1] === i ? pos.b[ghost[0]] : hidden ? 0 : x;
    h += `<button type="button" data-i="${i}" class="${dk ? 'dk' : 'lt'} ${sel === i ? 'sel' : ''} ${last != null && (F(last) === i || T(last) === i) ? 'last' : ''} ${to.has(i) ? (x || i === pos.e && Math.abs(pos.b[sel]) === 1 ? 'cap' : 'dot') : ''} ${chk === i ? 'chk' : ''}" aria-label="${sq(i)}${x ? `, ${x > 0 ? 'white' : 'black'} ${NAME[letter(Math.abs(x))]}` : ''}">${sh ? piece(letter(sh)) : ''}${c === 0 ? `<i class="rk">${8 - (i >> 3)}</i>` : ''}${r === 7 ? `<i class="fl">${'abcdefgh'[i & 7]}</i>` : ''}</button>`; }
  $('.bd').innerHTML = h;
}
const at = e => { const b = document.elementFromPoint(e.clientX, e.clientY), q = b && b.closest && b.closest('.bd [data-i]'); return q ? +q.dataset.i : -1; };
function taken(p, side) { const n = { q: 1, r: 2, b: 2, n: 2, p: 8 }, o = []; let s = 0; for (const k of 'qrbnp') { let c = 0; p.b.forEach(x => { if (x && (x > 0) === (side < 0) && letter(x).toLowerCase() === k) c++; }); for (let j = 0; j < Math.max(0, n[k] - c); j++) o.push(side < 0 ? k.toUpperCase() : k); } p.b.forEach(x => { const l = letter(x || 1).toLowerCase(); if (x) s += (x > 0 ? 1 : -1) * side * (VAL[l] || 0); }); return `${o.map(k => piece(k)).join('')}${s > 0 ? `<b>+${s}</b>` : ''}`; }
const mmss = t => { t = Math.max(0, t); const s = Math.ceil(t / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function clocks() { const v = c0 && c0.v; if (!v || !v.clock) return; c0.root().querySelectorAll('[data-ck]').forEach(e => { const i = +e.dataset.ck, run = v.phase === 'play' && v.turn === i, t = run ? c0.due - performance.now() : v.clock[i]; e.textContent = mmss(t); e.classList.toggle('hot', run && t < 20000); }); }
const LV = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], CK = [[null, 'None'], [[5, 0], '5 min'], [[10, 0], '10 min'], [[15, 10], '15 + 10'], [[30, 0], '30 min']];
const G = {
  ...R, name: 'Driftwood Chess', title: '<span>Driftwood</span><span>Chess</span>', color: '#3f6f6a', tag: 'The full game of chess, with a friend or a patient bot. No account, no ratings, no fuss.', friends: 'Two players, one link. Colors are drawn at random, then swap every game.',
  art: `<svg class="art" viewBox="0 0 420 200" aria-hidden="true"><path d="M20 150h380l14 30H6z" fill="#7d4e28"/>${[0, 1, 2, 3, 4, 5].map(k => `<path d="M${20 + k * 63.3} 150h63.300l${(k - 2) * 1.6} 22h-${64}z" fill="${k % 2 ? '#a9713f' : '#f0dcb4'}"/>`).join('')}${['K', 'n', 'Q', 'r', 'B', 'p'].map((p, k) => `<svg x="${18 + k * 63.300}" y="${72}" width="66" height="84">${piece(p)}</svg>`).join('')}</svg>`,
  how: ['White moves first. Tap a piece to see where it can go, then tap a square. You can also drag.', 'Attack the king so it can’t get away. That’s checkmate, and you win.', 'Castling, en passant and promotion all work. Repeating a position three times is a draw.', 'If a player drops out for a full minute, the other one wins.'],
  defaults: { level: 'normal', clock: null }, options: [{ k: 'clock', label: 'Clock per player', opts: CK }, { k: 'level', label: 'If nobody joins, bot level', opts: LV }],
  ready: ms => (ms.length > 2 ? 'Only 2 can play' : ''),
  solo: { title: 'Play a bot', go: 'Play now', options: [{ k: 'level', label: 'Level', opts: LV }, { k: 'color', label: 'You play', opts: [['w', 'White'], ['b', 'Black'], ['r', 'Random']] }], seats: (n, o) => [{ uid: 'me', name: n }, { ai: true, name: 'Bot', level: o.level }] }, soloDefaults: { level: 'easy', color: 'w', clock: null },
  open(c) {
    c0 = c; sel = -1; c.root().innerHTML = '<div class="ch"><div class="pl top"></div><div class="frame"><div class="bd" role="group" aria-label="Chessboard"></div></div><div class="pl bot"></div><aside><p class="say" role="status"></p><ol class="mv" aria-label="Moves"></ol><div class="ac"></div></aside></div>';
    const bd = $('.bd'); bd.onclick = e => { const b = e.target.closest('[data-i]'); if (b && !(drag && drag.done)) tap(+b.dataset.i); drag = null; };
    bd.onpointerdown = e => { const i = at(e); drag = null; if (e.button > 0 || !my() || i < 0 || pos.b[i] * pos.t <= 0 || !legal.some(m => F(m) === i)) return; drag = { i, x: e.clientX, y: e.clientY, id: e.pointerId }; };
    bd.onpointermove = e => { if (!drag || drag.id !== e.pointerId || drag.done) return; if (!drag.el) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return; const s = bd.querySelector('.bd [data-i]').getBoundingClientRect().width; sel = drag.i; board(); const src = bd.querySelector(`[data-i="${drag.i}"] .pc`); drag.el = document.createElement('div'); drag.el.className = 'fly'; drag.el.style.cssText = `width:${s}px;height:${s}px`; drag.el.append(src.cloneNode(true)); src.style.opacity = 0.25; document.body.append(drag.el); try { bd.setPointerCapture(e.pointerId); } catch { /* 沒關係 */ } drag.s = s; } drag.el.style.transform = `translate(${e.clientX - drag.s / 2}px,${e.clientY - drag.s / 2}px)`; };
    const up = e => { if (!drag || !drag.el) return; drag.el.remove(); const f = drag.i, t = e.type === 'pointerup' ? at(e) : -1; drag = { done: true }; setTimeout(() => { drag = null; }, 0); if (t >= 0 && t !== f && go(f, t)) return; board(); }; bd.onpointerup = up; bd.onpointercancel = up;
    clearInterval(iv); iv = setInterval(clocks, 200);
  },
  close() { clearInterval(iv); if (drag && drag.el) drag.el.remove(); drag = null; },
  info: v => `${v.cfg.solo ? 'You vs Bot' : 'Driftwood Chess'}<small>${v.wins[0]} : ${v.wins[1]} in games</small>`,
  paint(v, p, c) {
    c0 = c; const fresh = !p || p.fen !== v.fen; pos = parse(v.fen); flip = v.white !== v.you; const mine = v.phase === 'play' && v.turn === v.you; legal = mine ? moves(pos) : []; if (fresh) { sel = -1; if (ask) { c.closeDlg(); ask = null; } } if (!(drag && drag.el)) board();
    if (p && v.san.length > p.san.length) { const s = v.san.at(-1); c.play(/#/.test(s) ? 'crate' : /\+/.test(s) ? 'near' : /x/.test(s) ? 'crate' : 'pop'); }
    const opp = 1 - v.you, row = i => { const s = v.seats[i]; return `<span class="cn ${i === v.white ? 'w' : 'b'}"></span><b>${esc(s.name)}${i === v.you ? ' (you)' : ''}</b><span class="tk">${taken(pos, col(i))}</span>${v.clock ? `<span class="ck" data-ck="${i}"></span>` : s.off ? '<small>Offline</small>' : ''}`; };
    [['.top', opp], ['.bot', v.you]].forEach(([k, i]) => { const e = $(k); e.innerHTML = row(i); e.classList.toggle('on', v.phase === 'play' && v.turn === i); }); clocks();
    const off = v.phase === 'play' && v.seats[opp].off; $('.say').textContent = v.phase === 'over' ? WHY[v.win.why] : off ? `${v.seats[opp].name} dropped out. You win if they’re gone a full minute.` : mine ? (inCheck(pos) ? 'Check! Your move' : 'Your move') : `${v.seats[v.turn].name} is thinking…`;
    const m = $('.mv'), L = []; for (let k = 0; k < v.san.length; k += 2) L.push(`<li><span>${k / 2 + 1}.</span><b>${v.san[k]}</b><b>${v.san[k + 1] || ''}</b></li>`); m.innerHTML = L.join('') || '<li class="no">Moves will show up here.</li>'; m.scrollTop = m.scrollHeight; m.scrollLeft = m.scrollWidth;
    const ac = $('.ac'); if (v.phase === 'over') { ac.innerHTML = ''; return; }
    const theirs = v.offer === opp; ac.innerHTML = `${theirs ? `<p>${esc(v.seats[opp].name)} offers a draw.</p><button class="btn" data-a="draw" type="button">Accept draw</button><button class="btn alt" data-a="nodraw" type="button">Play on</button>` : `${v.cfg.solo ? `<button class="btn alt" data-a="undo" type="button" ${mine && v.san.length > 1 ? '' : 'disabled'}>Take back</button>` : v.seats[opp].ai ? '' : `<button class="btn alt" data-a="draw" type="button" ${v.offer === v.you || v.san.length < 2 ? 'disabled' : ''}>${v.offer === v.you ? 'Draw offered' : 'Offer draw'}</button>`}<button class="btn alt" data-a="resign" type="button">Resign</button>`}`;
    ac.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => { const a = b.dataset.a; if (a !== 'resign') { c.act({ a }); return; } c.dlg('<h2>Resign this game?</h2><p>The other side wins right away.</p><div class="bts"><button class="btn" id="rs" type="button">Resign</button><button class="btn alt" data-close type="button">Keep playing</button></div>'); document.getElementById('rs').onclick = () => { c.closeDlg(); c.act({ a: 'resign' }); }; }; });
    if (theirs && (!p || p.offer !== opp)) c.play('turn'); if (mine && v.san.length < 2 && fresh) c.turn({ sub: `You play ${v.you === v.white ? 'White' : 'Black'}`, color: '#2f5a55', key: `c${v.gid}` });
  },
  result(v) { const w = v.win.s, me = w === v.you; return { title: w < 0 ? 'It’s a draw' : me ? 'You win!' : `${esc(v.seats[w].name)} wins`, html: `<p>${WHY[v.win.why]}.</p><p>Games so far: ${v.wins[0]} to ${v.wins[1]}.</p>`, won: w < 0 ? undefined : me, snd: w < 0 ? 'near' : me ? 'win' : 'lose', wait: 1300 }; },
};
mount(G);
