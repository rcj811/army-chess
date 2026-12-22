import { mount, esc } from '../kit/kit.js';
import { G as R, W, H, slot } from './rules.js';
const C = ['var(--coral)', 'var(--lamp)'], NM = ['Coral', 'Amber'];
const buoy = (p, x = '') => `<svg class="by ${x}" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="27" fill="${p === 1 ? '#e8624a' : '#ffc247'}" stroke="${p === 1 ? '#8e2f1e' : '#9a5f06'}" stroke-width="3"/>${p === 1 ? '<path d="M4 24a27 27 0 0 1 52 0v12a27 27 0 0 1-52 0z" fill="#fff4e0"/><path d="M3.500 33.500a27 27 0 0 0 53 0z" fill="#e8624a"/><path d="M3.500 26.500a27 27 0 0 1 53 0z" fill="#e8624a"/>' : '<path d="M30 3l7 19 20-1-16 13 6 19-17-11-17 11 6-19L3 21l20 1z" fill="#fff4e0"/>'}<ellipse cx="21" cy="15" rx="8" ry="4.500" fill="#fff" opacity=".5"/></svg>`;
let hover = -1;
const G = {
  ...R, name: 'Four Afloat', title: '<span>Four</span><span>Afloat</span>', color: '#2f7f9e', tag: 'Let your buoys go and they float up. First to line up four wins.', friends: 'Two players, one link. A bot steps in if someone drops out.',
  art: `<svg class="art" viewBox="0 0 420 220" aria-hidden="true"><rect y="50" width="420" height="170" rx="14" fill="#24657d"/><path d="M0 60q26-20 52 0t52 0 52 0 52 0 52 0 52 0 52 0 56 0v40H0z" fill="#3d93ae"/>${[[60, 62, 1], [130, 62, 2], [200, 62, 1], [270, 62, 1], [340, 62, 2], [130, 128, 1], [200, 128, 2], [270, 128, 2]].map(([x, y, p]) => `<svg x="${x}" y="${y}" width="58" height="58">${buoy(p)}</svg>`).join('')}</svg>`,
  how: ['Pick a lane and let go. Your buoy floats up until it bumps into something.', 'Line up four of your buoys across, down or diagonally to win.', 'Whoever went second starts the next game.'],
  defaults: { level: 'normal', timer: 30 }, options: [{ k: 'timer', label: 'Turn timer', opts: [[0, 'Off'], [15, '15 s'], [30, '30 s'], [60, '60 s']] }, { k: 'level', label: 'If a bot fills in', opts: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']] }],
  ready: ms => (ms.length > 2 ? 'Only 2 can play' : ''),
  solo: { title: 'Play a bot', go: 'Play now', options: [{ k: 'level', label: 'Level', opts: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']] }], seats: (n, o) => [{ uid: 'me', name: n }, { ai: true, name: 'Bot', level: o.level }] }, soloDefaults: { level: 'normal', timer: 0 },
  badge: () => '',
  open(c) {
    hover = -1; c.root().innerHTML = `<div class="fa"><div class="sides"></div><div class="tank" role="group" aria-label="Board"><div class="wave" aria-hidden="true"></div><div class="grid"></div><div class="lanes">${Array.from({ length: W }, (_, i) => `<button type="button" data-c="${i}" aria-label="Lane ${i + 1}"></button>`).join('')}</div></div><p class="say" role="status"></p></div>`;
    c.root().querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { const v = c.v, i = +b.dataset.c; if (v.phase !== 'play') return; if (v.turn !== v.you) { c.toast(`Hang on, it’s ${v.seats[v.turn].name}’s turn.`); return; } if (slot(v.board, i) < 0) { c.toast('That lane is full. Pick another.'); c.play('bad'); return; } c.act({ a: 'drop', c: i, step: v.step }); }; });
  },
  info: v => `${v.cfg.solo ? 'You vs Bot' : 'Four Afloat'}<small>${v.wins[0]} : ${v.wins[1]} in games</small>`,
  paint(v, p, c) {
    const q = s => c.root().querySelector(s); q('.sides').innerHTML = v.seats.map((s, i) => `<div class="side ${v.phase === 'play' && v.turn === i ? 'on' : ''}" style="--c:${C[i]}">${buoy(i + 1)}<b>${esc(s.name)}${i === v.you ? ' (you)' : ''}</b><small>${s.off ? 'Offline, bot playing' : v.phase === 'play' && v.turn === i ? (i === v.you ? 'Your turn' : 'Thinking…') : `${v.wins[i]} won`}</small></div>`).join('');
    const news = p && v.moves.length === p.moves.length + 1 ? v.moves.at(-1) : -1, g = q('.grid'), win = new Set(v.win ? v.win.cells : []);
    g.innerHTML = v.board.map((b, i) => `<i class="${win.has(i) ? 'win' : ''} ${i === v.moves.at(-1) ? 'last' : ''}">${b ? buoy(b, i === news ? 'up' : '') : ''}</i>`).join(''); if (news >= 0) { g.children[news].style.setProperty('--n', H - Math.floor(news / W)); c.play('bubble'); setTimeout(() => c.play('splash'), 380); }
    const mine = v.phase === 'play' && v.turn === v.you; q('.tank').classList.toggle('my', mine); q('.tank').style.setProperty('--c', C[v.you]); q('.say').textContent = v.phase === 'over' ? '' : mine ? 'Your turn: tap a lane' : `${v.seats[v.turn].name} is choosing…`;
    c.root().querySelectorAll('[data-c]').forEach((b, i) => { b.classList.toggle('full', slot(v.board, i) < 0); });
    if (mine && v.moves.length < 2) c.turn({ sub: `Tap a lane to release your ${NM[v.you].toLowerCase()} buoy`, color: v.you ? '#9a5f06' : '#c2452f', key: `f${v.gid}${v.step}` });
  },
  result(v) { const w = v.win.s, me = w === v.you; return w < 0 ? { title: 'It’s a tie', html: '<p>The tank is full. Nobody got four.</p>', won: undefined, snd: 'near' } : { title: me ? 'You win!' : `${esc(v.seats[w].name)} wins`, html: `<p>Four in a row on move ${v.moves.length}. Games so far: ${v.wins[0]} to ${v.wins[1]}.</p>`, won: me, snd: me ? 'win' : 'lose', wait: 1500 }; },
};
mount(G);
