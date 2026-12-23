import { mount, esc } from '../kit/kit.js';
import { G as R, S, SHIPS, cells, valid, shuffle } from './rules.js';
// 五種船都自己畫，橫的；直的就旋轉。寬＝格數×40
const HULL = ['#e8624a', '#1c8f86', '#ffc247', '#c9b8f0', '#f0a08a'];
const boat = (k, v, x = '') => {
  const n = SHIPS[k][1], w = n * 40, c = HULL[k], top = [`<path d="M34 7h${w - 78}v26H34z" fill="#fff4e0"/>${[0, 1, 2, 3, 4].map(j => `<circle cx="${50 + j * 22}" cy="20" r="4.500" fill="#2f7f9e"/>`).join('')}<path d="M${w - 40} 12h12v16h-12z" fill="#22201d"/>`, `<path d="M16 9h24v22H16z" fill="#fff4e0"/>${['#e8624a', '#ffc247', '#fff4e0'].map((q, j) => `<path d="M${50 + j * 30} 9h26v22h-26z" fill="${q}" stroke="#22201d" stroke-width="2"/>`).join('')}`, '<path d="M18 11h26v18H18z" fill="#fff4e0"/><path d="M56 9v22M76 11v18" stroke="#7d4e28" stroke-width="4"/><path d="M56 20h36" stroke="#7d4e28" stroke-width="3"/>', '<circle cx="44" cy="20" r="11" fill="#e8624a" stroke="#22201d" stroke-width="3"/><path d="M66 12h24v16H66z" fill="#fff4e0"/>', '<path d="M22 12v16M40 10v20" stroke="#7d4e28" stroke-width="5"/>'][k];
  return `<svg class="bt ${x}" viewBox="0 0 ${v ? 40 : w} ${v ? w : 40}" aria-hidden="true"><g ${v ? 'transform="translate(40 0) rotate(90)"' : ''}><path d="M10 4h${w - 34}q18 3 20 16-2 13-20 16H10q-6-4-6-16T10 4z" fill="${c}" stroke="#22201d" stroke-width="3"/>${top}</g></svg>`;
};
let L = null, grab = null, pick = [], c0 = null, busy = 0;
const $ = s => c0.root().querySelector(s);
const place = ([i, v], k, x = '', inner = '') => `<div class="sh ${x}" data-k="${k}" style="grid-area:${Math.floor(i / S) + 1}/${i % S + 1}/span ${v ? SHIPS[k][1] : 1}/span ${v ? 1 : SHIPS[k][1]}">${boat(k, v)}${inner}</div>`;
const mark = s => (s === 2 ? '<i class="hit"></i>' : s === 1 ? '<i class="mis"></i>' : '');
function mine() { // 我的海面（佈陣時可以拖、點一下轉向）
  const v = c0.v, ed = v.phase === 'place' && !v.ready[v.you], A = ed ? L : v.mine; const bad = ed && !valid(L);
  $('.own .sea').innerHTML = v.sea[0].map((s, i) => `<span style="grid-area:${Math.floor(i / S) + 1}/${i % S + 1}" class="${v.last && v.last.by !== v.you && v.last.c.includes(i) ? 'new' : ''}">${mark(s)}</span>`).join('') + A.map((p, k) => place(p, k, `${v.sunk[0][k] ? 'gone' : ''} ${grab && grab.k === k ? 'up' : ''} ${ed && clash(k) ? 'bad' : ''}`)).join('');
  $('.own').classList.toggle('ed', ed); const b = $('#go'); if (b) b.disabled = bad;
}
const clash = k => { const a = cells(k, ...L[k]); return !a || L.some((p, j) => j !== k && (cells(j, ...p) || []).some(x => a.includes(x))); };
const fit = (k, r, c, v) => { const n = SHIPS[k][1]; r = Math.max(0, Math.min(S - (v ? n : 1), r)); c = Math.max(0, Math.min(S - (v ? 1 : n), c)); return [r * S + c, v]; };
const seat = k => { if (!clash(k)) return; const [i, v] = L[k], r0 = Math.floor(i / S), c0 = i % S, O = []; for (const w of [v, !v]) for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) O.push([Math.hypot(r - r0, c - c0) + (w === v ? 0 : 3), r, c, w]); O.sort((a, b) => a[0] - b[0]); const old = L[k]; for (const [, r, c, w] of O) { if (!cells(k, r * S + c, w)) continue; L[k] = [r * S + c, w]; if (!clash(k)) return; } L[k] = old; };
function dragSetup() {
  const sea = $('.own .sea'), pt = e => { const b = sea.getBoundingClientRect(); return [(e.clientY - b.top) / b.height * S, (e.clientX - b.left) / b.width * S]; };
  sea.onpointerdown = e => { const v = c0.v; if (v.phase !== 'place' || v.ready[v.you] || e.button > 0) return; const s = e.target.closest('.sh'); if (!s) return; e.preventDefault(); const k = +s.dataset.k, [y, x] = pt(e), [i] = L[k]; grab = { k, dy: y - Math.floor(i / S), dx: x - i % S, id: e.pointerId, moved: false, x: e.clientX, y: e.clientY }; try { sea.setPointerCapture(e.pointerId); } catch { /* 沒關係 */ } mine(); };
  sea.onpointermove = e => { if (!grab || grab.id !== e.pointerId) return; if (!grab.moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) < 6) return; grab.moved = true; const [y, x] = pt(e), n = fit(grab.k, Math.round(y - grab.dy), Math.round(x - grab.dx), L[grab.k][1]); if (n[0] !== L[grab.k][0]) { L[grab.k] = n; mine(); } };
  const up = e => { if (!grab || grab.id !== e.pointerId) return; const { k, moved } = grab; grab = null; if (!moved) { const [i, v] = L[k]; L[k] = fit(k, Math.floor(i / S), i % S, !v); } seat(k); c0.play('tap'); mine(); }; sea.onpointerup = up; sea.onpointercancel = up;
}
function foe() {
  const v = c0.v, my = v.phase === 'fire' && v.turn === v.you, now = v.last && v.last.by === v.you ? v.last.c : [];
  $('.foe .sea').innerHTML = v.sea[1].map((s, i) => `<button type="button" data-i="${i}" style="grid-area:${Math.floor(i / S) + 1}/${i % S + 1}" class="${pick.includes(i) ? 'aim' : ''} ${now.includes(i) ? 'new' : ''}" ${s ? 'aria-disabled="true"' : ''} aria-label="${'ABCDEFGHIJ'[Math.floor(i / S)]}${i % S + 1}${s === 2 ? ', hit' : s === 1 ? ', miss' : ''}">${mark(s)}</button>`).join('') + v.theirs.map((p, k) => (p ? place(p, k, v.sunk[1][k] ? 'gone' : 'left') : '')).join(''); $('.foe').classList.toggle('my', my);
}
const list = d => SHIPS.map(([n, z], k) => `<li class="${d[k] ? 'x' : ''}">${boat(k, false)}<span>${n}${d[k] ? ', sunk' : ''}</span></li>`).join('');
const LV = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], MODE = [['one', 'One shot each'], ['again', 'Hit and go again'], ['salvo', 'One per ship']];
const G = {
  ...R, name: 'Foghorn Fleet', title: '<span>Foghorn</span><span>Fleet</span>', color: '#35607a', tag: 'Hide five boats in the fog. Then call your shots and sink theirs first.', friends: 'Two players, one link. A bot steps in if someone drops out.',
  art: `<svg class="art" viewBox="0 0 420 200" aria-hidden="true"><path d="M0 60h420v140H0z" fill="#24657d"/><path d="M0 60${'q21-18 42 0'.repeat(10)}v20H0z" fill="#3d93ae"/><svg x="30" y="86" width="230" height="46">${boat(0, false)}</svg><svg x="270" y="126" width="130" height="42">${boat(3, false)}</svg><g fill="#dbe7ea" opacity=".85"><ellipse cx="330" cy="70" rx="80" ry="20"/><ellipse cx="270" cy="82" rx="56" ry="14"/><ellipse cx="60" cy="160" rx="80" ry="16"/></g></svg>`,
  how: ['Drag your five boats into place. Tap one to turn it.', 'Take turns firing at the other side of the fog. Red means a hit, white is a splash.', 'Find every part of a boat to sink it. Sink all five and you win.', 'House rules: one shot each, go again after a hit, or one shot for every boat you still have.'],
  defaults: { mode: 'again', timer: 30, level: 'normal' }, options: [{ k: 'mode', label: 'Shots', opts: MODE }, { k: 'timer', label: 'Turn timer', opts: [[0, 'Off'], [15, '15 s'], [30, '30 s'], [60, '60 s']] }, { k: 'level', label: 'If a bot fills in', opts: LV }],
  ready: ms => (ms.length > 2 ? 'Only 2 can play' : ''),
  solo: { title: 'Play a bot', go: 'Play now', options: [{ k: 'level', label: 'Level', opts: LV }, { k: 'mode', label: 'Shots', opts: MODE }], seats: (n, o) => [{ uid: 'me', name: n }, { ai: true, name: 'Bot', level: o.level }] }, soloDefaults: { level: 'normal', mode: 'again', timer: 0 },
  open(c) {
    c0 = c; L = null; pick = []; grab = null; clearTimeout(busy);
    c.root().innerHTML = '<div class="fl"><p class="say" role="status"></p><section class="foe"><h2></h2><div class="box2"><div class="sea" role="group" aria-label="Their water"></div></div><div class="ctl"></div></section><section class="own"><h2>Your water</h2><div class="box2"><div class="sea"></div></div><div class="ctl"></div></section><ul class="lst"></ul></div>';
    dragSetup(); $('.foe .sea').onclick = e => { const b = e.target.closest('[data-i]'), v = c.v; if (!b || v.phase !== 'fire') return; const i = +b.dataset.i; if (v.turn !== v.you) { c.toast(`Hang on, it’s ${v.seats[v.turn].name}’s shot.`, 1500); return; } if (v.sea[1][i]) { c.toast('You already fired there.', 1500); return; } if (v.quota === 1) { c.act({ a: 'fire', c: [i], step: v.step }); pick = [i]; foe(); return; } pick = pick.includes(i) ? pick.filter(x => x !== i) : pick.length < v.quota ? [...pick, i] : [...pick.slice(1), i]; c.play('tap'); foe(); ctl(); };
  },
  close() { clearTimeout(busy); },
  info: v => `${v.cfg.solo ? 'You vs Bot' : 'Foghorn Fleet'}<small>${v.wins[0]} : ${v.wins[1]} in games</small>`,
  paint(v, p, c) {
    c0 = c; if (!p) { L = v.mine.map(x => [...x]); pick = []; } if (p && p.step !== v.step) pick = []; const o = 1 - v.you, pl = v.phase === 'place'; $('.fl').className = `fl ${v.phase} ${v.phase === 'fire' ? (v.turn === v.you ? 'atk' : 'def') : ''}`;
    $('.foe h2').textContent = `${v.seats[o].name}’s water`; mine(); foe(); ctl(); $('.lst').innerHTML = pl ? '' : list(v.sunk[1]);
    const l = v.last, nw = p && p.step !== v.step && l && v.phase !== 'place' && (!p.last || JSON.stringify(p.last) !== JSON.stringify(l)); if (nw) { const h = l.h.some(Boolean); c.play(l.s.length ? 'kraken' : h ? 'crate' : 'splash'); if (l.s.length) c.toast(l.by === v.you ? `You sank the ${SHIPS[l.s[0]][0]}!` : `Your ${SHIPS[l.s[0]][0]} went down.`, 2600); }
    $('.say').textContent = pl ? (v.ready[v.you] ? `Waiting for ${v.seats[o].name}…` : 'Hide your boats') : v.phase === 'over' ? '' : v.turn === v.you ? (v.quota > 1 ? `Pick ${v.quota} spots, then fire` : l && l.by === v.you && l.h[0] ? 'Hit! Go again' : 'Your shot: tap a square') : `${v.seats[v.turn].name} is taking aim…`;
    if (v.phase === 'fire' && v.turn === v.you && p && p.phase === 'place') c.turn({ title: 'Fire away!', sub: 'Tap a square in the fog', color: '#2b5067', key: `n${v.gid}` });
  },
  result(v) { const w = v.win.s, me = w === v.you, sh = v.sea[1].filter(Boolean).length, h = v.sea[1].filter(x => x === 2).length; return { title: me ? 'You win!' : `${esc(v.seats[w].name)} wins`, html: `<p>${me ? 'Their whole fleet is on the bottom.' : 'Your last boat went down.'}</p><p>You hit ${h} of ${sh} shots${sh ? ` (${Math.round(h / sh * 100)}%)` : ''}. Games so far: ${v.wins[0]} to ${v.wins[1]}.</p>`, won: me, snd: me ? 'win' : 'lose', wait: 1600, peek: 'See both fleets' }; },
};
function ctl() {
  const v = c0.v, a = $('.own .ctl'), b = $('.foe .ctl'); b.innerHTML = v.phase === 'fire' && v.turn === v.you && v.quota > 1 ? `<button class="btn" id="fr" type="button" ${pick.length === v.quota ? '' : 'disabled'}>${pick.length === v.quota ? 'Fire!' : `${pick.length} of ${v.quota} picked`}</button>` : ''; const f = $('#fr'); if (f) f.onclick = () => c0.act({ a: 'fire', c: pick, step: c0.v.step });
  if (v.phase !== 'place') { a.innerHTML = ''; return; } a.innerHTML = v.ready[v.you] ? '<button class="btn alt" id="ed" type="button">Move my boats</button>' : '<button class="btn" id="go" type="button">Ready</button><button class="btn alt" id="mx" type="button">Shuffle</button><p>Drag to move, tap to turn.</p>';
  if ($('#ed')) $('#ed').onclick = () => c0.act({ a: 'edit' }); if ($('#go')) { $('#go').disabled = !valid(L); $('#go').onclick = () => { if (valid(L)) c0.act({ a: 'ready', L }); }; $('#mx').onclick = () => { L = shuffle(); c0.play('tap'); mine(); }; }
}
mount(G);
