import { mount, esc } from '../kit/kit.js';
import { G as R, W, H, slot } from './rules.js';
import { sea } from './sea.js';
const C = ['var(--coral)', 'var(--lamp)'], NM = ['Coral', 'Amber'];
// 立體浮球是 scripts/plankade/four-art.mjs 建模算出來的；紅白條紋、黃底白星，看不出顏色也分得清
const buoy = (p, x = '') => `<img class="by ${x}" src="buoy${p}.webp" alt="" draggable="false" decoding="sync">`;
const SEA = '<div class="sea" aria-hidden="true"><canvas></canvas><svg class="wave" preserveAspectRatio="none" viewBox="0 0 1200 40"><path class="w2" d="M0 16q37.500-15 75 0t75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0 75 0V40H0z"/><path class="w1" d="M0 20q50-16 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0V40H0z"/></svg></div>';
let live = null;
let wait = null, ro = null;
const G = {
  ...R, name: 'Four Afloat', title: '<span>Four</span><span>Afloat</span>', color: '#2f7f9e', tag: 'Let your buoys go and they float up. First to line up four wins.', friends: 'Two players, one link. A bot steps in if someone drops out.',
  art: '<img class="art" src="hero.webp" width="840" height="470" alt="">',
  how: ['Pick a lane and let go. Your buoy floats up until it bumps into something.', 'Line up four of your buoys across, down or diagonally to win.', 'Whoever went second starts the next game.'],
  defaults: { level: 'normal', timer: 30 }, options: [{ k: 'timer', label: 'Turn timer', opts: [[0, 'Off'], [15, '15 s'], [30, '30 s'], [60, '60 s']] }, { k: 'level', label: 'If a bot fills in', opts: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']] }],
  ready: ms => (ms.length > 2 ? 'Only 2 can play' : ''),
  solo: { title: 'Play a bot', go: 'Play now', options: [{ k: 'level', label: 'Level', opts: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']] }], seats: (n, o) => [{ uid: 'me', name: n }, { ai: true, name: 'Bot', level: o.level }] }, soloDefaults: { level: 'normal', timer: 0 },
  badge: () => '',
  open(c) {
    c.root().innerHTML = `${SEA}<div class="fa"><div class="sides"></div><div class="tank" role="group" aria-label="Board"><div class="grid"></div><div class="launch" aria-hidden="true"></div><div class="lanes">${Array.from({ length: W }, (_, i) => `<button type="button" data-c="${i}" aria-label="Lane ${i + 1}"></button>`).join('')}</div></div><p class="say" role="status"></p></div>`;
    const line = () => { const t = c.root().querySelector('.tank'); if (t) c.root().style.setProperty('--wl', t.getBoundingClientRect().top + scrollY + 'px'); }; line(); if (live) live.stop(); live = sea(c.root().querySelector('.sea canvas')); ro = new ResizeObserver(line); ro.observe(document.body); // 海面對齊棋盤最上緣
    c.root().querySelectorAll('[data-c]').forEach((b, i) => { b.onpointerenter = () => c.root().querySelectorAll('.launch i').forEach((x, k) => x.classList.toggle('on', k === i)); b.onclick = () => { const v = c.v, i = +b.dataset.c; if (v.phase !== 'play') return; if (v.turn !== v.you) { if (wait) wait.remove(); wait = c.toast(`Hang on, it’s ${v.seats[v.turn].name}’s turn.`); return; } if (slot(v.board, i) < 0) { c.toast('That lane is full. Pick another.'); c.play('bad'); return; } c.act({ a: 'drop', c: i, step: v.step }); }; });
  },
  close() { if (ro) ro.disconnect(); ro = null; if (live) live.stop(); live = null; },
  info: v => `${v.cfg.solo ? 'You vs Bot' : 'Four Afloat'}<small>${v.wins[0]} : ${v.wins[1]} in games</small>`,
  paint(v, p, c) {
    const q = s => c.root().querySelector(s); q('.sides').innerHTML = v.seats.map((s, i) => `<div class="side ${v.phase === 'play' && v.turn === i ? 'on' : ''}" style="--c:${C[i]}">${buoy(i + 1)}<b>${esc(s.name)}${i === v.you ? ' (you)' : ''}</b><small>${s.gone ? 'Away, bot playing' : s.off ? 'Reconnecting…' : v.phase === 'play' && v.turn === i ? (i === v.you ? 'Your turn' : 'Thinking…') : `${v.wins[i]} won`}</small></div>`).join('');
    const news = p && v.moves.length === p.moves.length + 1 ? v.moves.at(-1) : -1, g = q('.grid'), win = new Set(v.win ? v.win.cells : []);
    g.innerHTML = v.board.map((b, i) => `<i class="${win.has(i) ? 'win' : ''} ${i === v.moves.at(-1) ? 'last' : ''}">${b ? buoy(b, i === news ? 'up' : '') : ''}</i>`).join(''); if (news >= 0) { g.children[news].style.setProperty('--n', H - Math.floor(news / W)); const r = g.children[news].getBoundingClientRect(); if (live) live.puff(r.left + r.width / 2, r.bottom + r.height * Math.max(0, H - 1 - Math.floor(news / W)) * 0.6, 14); c.play('bubble'); setTimeout(() => c.play('splash'), 380); }
    const mine = v.phase === 'play' && v.turn === v.you; if (wait && (mine || v.phase === 'over')) { wait.remove(); wait = null; }
    q('.launch').innerHTML = Array.from({ length: W }, (_, i) => `<i>${mine && slot(v.board, i) >= 0 ? `<svg class="up1" viewBox="0 0 40 40"><path d="M8 24l12-12 12 12"/></svg>${buoy(v.you + 1)}` : ''}</i>`).join(''); q('.tank').classList.toggle('my', mine); q('.tank').style.setProperty('--c', C[v.you]); q('.say').textContent = v.phase === 'over' ? '' : mine ? 'Your turn: tap a lane and your buoy floats up' : `${v.seats[v.turn].name} is choosing…`;
    c.root().querySelectorAll('[data-c]').forEach((b, i) => { b.classList.toggle('full', slot(v.board, i) < 0); });
    if (mine && v.moves.length < 2) c.turn({ sub: `Tap a lane to release your ${NM[v.you].toLowerCase()} buoy`, color: v.you ? '#9a5f06' : '#c2452f', key: `f${v.gid}${v.step}` });
  },
  result(v) { const w = v.win.s, me = w === v.you; return w < 0 ? { title: 'It’s a tie', html: '<p>The tank is full. Nobody got four.</p>', won: undefined, snd: 'near' } : { title: me ? 'You win!' : `${esc(v.seats[w].name)} wins`, html: `<p>Four in a row on move ${v.moves.length}. Games so far: ${v.wins[0]} to ${v.wins[1]}.</p>`, won: me, snd: me ? 'win' : 'lose', wait: 1500 }; },
};
mount(G);
