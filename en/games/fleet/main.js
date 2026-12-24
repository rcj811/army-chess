import { mount, esc } from '../kit/kit.js';
import { G as R, S, SHIPS, cells, valid, shuffle } from './rules.js';
import { water } from './water.js';
import { draw, FALL, LIFE } from './fx.js';
// 軍艦是 scripts/plankade/fleet-art.mjs 建模算出來的俯視圖，橫直各一張（光影方向才會一致）
const boat = (k, v) => `<img class="bt" src="ship${k}${v ? 'v' : 'h'}.webp" alt="" draggable="false" decoding="sync">`;
let L = null, grab = null, pick = [], c0 = null, busy = 0;
const $ = s => c0.root().querySelector(s);
const place = ([i, v], k, x = '', w = '') => `<div class="sh ${x}" data-k="${k}" style="${w};grid-area:${Math.floor(i / S) + 1}/${i % S + 1}/span ${v ? SHIPS[k][1] : 1}/span ${v ? 1 : SHIPS[k][1]}">${boat(k, v)}</div>`;
const mark = s => (s === 2 ? '<i class="hit"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="12.5"/><circle cx="20" cy="20" r="12.5"/></svg></i>' : s === 1 ? '<i class="mis"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M9.500 9.500l21 21M30.500 9.500l-21 21"/><path d="M9.500 9.500l21 21M30.500 9.500l-21 21"/></svg></i>' : '');
// ---------- 海面與投彈 ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)'); let sea = null, raf = 0, tick0 = 0, shots = [], snd = []; const bomb = new Image(); bomb.src = 'bomb.webp';
// 炸彈落下之前，結果先不亮出來
const wait = q => `--w:${Math.round(q.t0 + FALL - performance.now())}ms`, side = (i, me) => { const q = shots.find(x => x.i === i && x.me === me && performance.now() < x.t0 + FALL + 400); return q ? wait(q) : null; };
function loop(now) {
  raf = 0; const fl = c0 && $('.fl'); if (!fl) { if (sea) { sea.free(); sea = null; } return; } raf = requestAnimationFrame(loop);
  if (sea && !calm.matches && now - tick0 > 40) { tick0 = now; const im = sea.draw(now / 1000 % 3600); fl.querySelectorAll('.wat').forEach((c, k) => { if (!c.offsetWidth) return; const g = c.getContext('2d'); if (c.width !== 420) c.width = c.height = 420; if (k) { g.setTransform(-1, 0, 0, -1, 420, 420); } g.drawImage(im, 0, 0); }); }
  for (const q of ['foe', 'own']) { const L2 = shots.filter(x => x.me === (q === 'foe')), c = fl.querySelector(`.${q} .fx`); if (!L2.length) { if (c.dataset.on) { c.getContext('2d').clearRect(0, 0, c.width, c.height); delete c.dataset.on; } continue; }
    const b = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), W = Math.round(b.width * d), H = Math.round(b.height * d), g = c.getContext('2d'); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } g.clearRect(0, 0, W, H); c.dataset.on = 1; const a = fl.querySelector(`.${q} .sea`).getBoundingClientRect(), s = a.width / S * d, ox = (a.left - b.left) * d, oy = (a.top - b.top) * d; for (const x of L2) draw(g, { x: ox + s * (0.5 + x.i % S), y: oy + s * (0.5 + Math.floor(x.i / S)), hit: x.hit, big: x.big, seed: x.i + 1 }, s, now - x.t0, bomb); }
  shots = shots.filter(x => now - x.t0 < FALL + LIFE);
}
function fire(l, me) { // 這一輪打的每一格各丟一顆，間隔一點點
  if (calm.matches) { c0.play(l.h.some(Boolean) ? 'boom' : 'plunge'); return 0; } const t = performance.now(); shots = shots.filter(x => x.me !== me);
  l.c.forEach((i, j) => { shots.push({ i, me, hit: !!l.h[j], big: l.s.length > 0, sk: l.s, t0: t + j * 150 }); snd.push(setTimeout(() => c0.play(l.h[j] ? 'boom' : 'plunge'), FALL + j * 150)); }); c0.play('fall'); return FALL + (l.c.length - 1) * 150;
}
const sinkAt = (me, k) => { const L2 = shots.filter(x => x.me === me && x.sk.includes(k)); return L2.length ? wait(L2[L2.length - 1]) : '--w:-9s'; };
function mine() { // 我的海面（佈陣時可以拖、點一下轉向）
  const v = c0.v, ed = v.phase === 'place' && !v.ready[v.you], A = ed ? L : v.mine; const bad = ed && !valid(L);
  $('.own .sea').innerHTML = v.sea[0].map((s, i) => `<span style="${side(i, false) || ''};grid-area:${Math.floor(i / S) + 1}/${i % S + 1}" class="${s ? 'dn' : ''} ${side(i, false) ? 'new' : ''} ${v.last && v.last.by !== v.you && v.last.c.includes(i) ? 'lt' : ''}">${mark(s)}</span>`).join('') + A.map((p, k) => place(p, k, `${v.sunk[0][k] ? 'gone' : ''} ${grab && grab.k === k ? 'up' : ''} ${ed && clash(k) ? 'bad' : ''}`, sinkAt(false, k))).join('');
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
  $('.foe .sea').innerHTML = v.sea[1].map((s, i) => `<button type="button" data-i="${i}" style="${side(i, true) || ''};grid-area:${Math.floor(i / S) + 1}/${i % S + 1}" class="${pick.includes(i) ? 'aim' : ''} ${side(i, true) ? 'new' : ''} ${now.includes(i) ? 'lt' : ''}" ${s ? 'aria-disabled="true"' : ''} aria-label="${'ABCDEFGHIJ'[Math.floor(i / S)]}${i % S + 1}${s === 2 ? ', hit' : s === 1 ? ', miss' : ''}">${mark(s)}</button>`).join('') + v.theirs.map((p, k) => (p ? place(p, k, v.sunk[1][k] ? 'gone up2' : 'left', sinkAt(true, k)) : '')).join(''); $('.foe').classList.toggle('my', my);
}
const list = d => SHIPS.map(([n, z], k) => `<li class="${d[k] ? 'x' : ''}">${boat(k, false)}<span>${n}${d[k] ? ', sunk' : ''}</span></li>`).join('');
const LV = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']], MODE = [['one', 'One shot each'], ['again', 'Hit and go again'], ['salvo', 'One per ship']];
const G = {
  ...R, name: 'Foghorn Fleet', title: '<span>Foghorn</span><span>Fleet</span>', color: '#35607a', tag: 'Hide five warships at sea. Then drop your bombs and sink theirs first.', friends: 'Two players, one link. A bot steps in if someone drops out.',
  art: '<img class="hero" src="hero.webp" width="840" height="470" alt="">',
  how: ['Drag your five ships into place. Tap one to turn it.', 'Take turns: tap a square of their sea to drop a bomb. A green O is a hit, a red X is a miss.', 'Hit every part of a ship to sink it. Sink all five and you win.', 'House rules: one shot each, go again after a hit, or one shot for every ship you still have.'],
  defaults: { mode: 'again', timer: 30, level: 'normal' }, options: [{ k: 'mode', label: 'Shots', opts: MODE }, { k: 'timer', label: 'Turn timer', opts: [[0, 'Off'], [15, '15 s'], [30, '30 s'], [60, '60 s']] }, { k: 'level', label: 'If a bot fills in', opts: LV }],
  ready: ms => (ms.length > 2 ? 'Only 2 can play' : ''),
  solo: { title: 'Play a bot', go: 'Play now', options: [{ k: 'level', label: 'Level', opts: LV }, { k: 'mode', label: 'Shots', opts: MODE }], seats: (n, o) => [{ uid: 'me', name: n }, { ai: true, name: 'Bot', level: o.level }] }, soloDefaults: { level: 'normal', mode: 'again', timer: 0 },
  open(c) {
    c0 = c; L = null; pick = []; grab = null; clearTimeout(busy);
    c.root().innerHTML = '<div class="fl"><p class="say" role="status"></p><section class="foe"><h2></h2><div class="box2"><canvas class="wat"></canvas><div class="sea" role="group" aria-label="Their sea"></div><canvas class="fx"></canvas></div><div class="ctl"></div></section><section class="own"><h2>Your sea</h2><div class="box2"><canvas class="wat"></canvas><div class="sea"></div><canvas class="fx"></canvas></div><div class="ctl"></div></section><ul class="lst"></ul></div>';
    snd.forEach(clearTimeout); snd = []; shots = []; sea = sea || water({ force: /sea=live/.test(location.search) }); if (sea) $('.fl').parentNode.classList.add('live'); if (!raf) raf = requestAnimationFrame(loop);
    dragSetup(); $('.foe .sea').onclick = e => { const b = e.target.closest('[data-i]'), v = c.v; if (!b || v.phase !== 'fire') return; const i = +b.dataset.i; if (v.turn !== v.you) { c.toast(`Hang on, it’s ${v.seats[v.turn].name}’s shot.`, 1500); return; } if (v.sea[1][i]) { c.toast('You already fired there.', 1500); return; } if (v.quota === 1) { c.act({ a: 'fire', c: [i], step: v.step }); pick = [i]; foe(); return; } pick = pick.includes(i) ? pick.filter(x => x !== i) : pick.length < v.quota ? [...pick, i] : [...pick.slice(1), i]; c.play('tap'); foe(); ctl(); };
  },
  close() { clearTimeout(busy); snd.forEach(clearTimeout); snd = []; shots = []; },
  info: v => `${v.cfg.solo ? 'You vs Bot' : 'Foghorn Fleet'}<small>${v.wins[0]} : ${v.wins[1]} in games</small>`,
  paint(v, p, c) {
    c0 = c; if (!p) { L = v.mine.map(x => [...x]); pick = []; } if (p && p.step !== v.step) pick = []; const o = 1 - v.you, pl = v.phase === 'place'; $('.fl').className = `fl ${v.phase} ${v.phase === 'fire' ? (v.turn === v.you ? 'atk' : 'def') : ''}`;
    const l = v.last, nw = p && p.step !== v.step && l && v.phase !== 'place' && (!p.last || JSON.stringify(p.last) !== JSON.stringify(l)); if (nw) { const d = fire(l, l.by === v.you); if (l.s.length) snd.push(setTimeout(() => { c.play('kraken'); c.toast(l.by === v.you ? `You sank the ${SHIPS[l.s[0]][0].toLowerCase()}!` : `Your ${SHIPS[l.s[0]][0].toLowerCase()} went down.`, 2600); }, d + 120)); }
    $('.foe h2').textContent = `${v.seats[o].name}’s sea`; mine(); foe(); ctl(); $('.lst').innerHTML = pl ? '' : list(v.sunk[1]);
    $('.say').textContent = pl ? (v.ready[v.you] ? `Waiting for ${v.seats[o].name}…` : 'Place your ships') : v.phase === 'over' ? '' : v.turn === v.you ? (v.quota > 1 ? `Pick ${v.quota} spots, then fire` : l && l.by === v.you && l.h[0] ? 'Hit! Go again' : 'Your turn: tap to bomb') : `${v.seats[v.turn].name} is taking aim…`;
    if (v.phase === 'fire' && v.turn === v.you && p && p.phase === 'place') c.turn({ title: 'Fire away!', sub: 'Tap a square to drop a bomb', color: '#2b5067', key: `n${v.gid}` });
  },
  result(v) { const w = v.win.s, me = w === v.you, sh = v.sea[1].filter(Boolean).length, h = v.sea[1].filter(x => x === 2).length; return { title: me ? 'You win!' : `${esc(v.seats[w].name)} wins`, html: `<p>${me ? 'Their whole fleet is on the bottom.' : 'Your last ship went down.'}</p><p>You hit ${h} of ${sh} shots${sh ? ` (${Math.round(h / sh * 100)}%)` : ''}. Games so far: ${v.wins[0]} to ${v.wins[1]}.</p>`, won: me, snd: me ? 'win' : 'lose', wait: 2600, peek: 'See both fleets' }; },
};
function ctl() {
  const v = c0.v, a = $('.own .ctl'), b = $('.foe .ctl'); b.innerHTML = v.phase === 'fire' && v.turn === v.you && v.quota > 1 ? `<button class="btn" id="fr" type="button" ${pick.length === v.quota ? '' : 'disabled'}>${pick.length === v.quota ? 'Drop the bombs!' : `${pick.length} of ${v.quota} picked`}</button>` : ''; const f = $('#fr'); if (f) f.onclick = () => c0.act({ a: 'fire', c: pick, step: c0.v.step });
  if (v.phase !== 'place') { a.innerHTML = ''; return; } a.innerHTML = v.ready[v.you] ? '<button class="btn alt" id="ed" type="button">Move my ships</button>' : '<button class="btn" id="go" type="button">Ready</button><button class="btn alt" id="mx" type="button">Shuffle</button><p>Drag to move, tap to turn.</p>';
  if ($('#ed')) $('#ed').onclick = () => c0.act({ a: 'edit' }); if ($('#go')) { $('#go').disabled = !valid(L); $('#go').onclick = () => { if (valid(L)) c0.act({ a: 'ready', L }); }; $('#mx').onclick = () => { L = shuffle(); c0.play('tap'); mine(); }; }
}
mount(G);
