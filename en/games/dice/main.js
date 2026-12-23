import { mount, esc, hue } from '../kit/kit.js';
import { G as R, CATS, HINT, advise } from './rules.js';
const PIP = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }, ROT = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
const cube = `<div class="cube">${[1, 2, 3, 4, 5, 6].map(n => `<div class="fc fc${n}">${PIP[n].map(p => `<i style="grid-area:${Math.ceil(p / 3)}/${(p - 1) % 3 + 1}"></i>`).join('')}</div>`).join('')}</div>`;
let c0 = null, hold = [], look = -1, spin = [], rolling = 0, sure = -1;
const $ = s => c0.root().querySelector(s), my = () => c0.v.phase === 'roll' && c0.v.turn === c0.v.you;
function dice(rolled) {
  const v = c0.v; $('.tray').querySelectorAll('.die').forEach((b, i) => {
    const x = v.dice[i], h = v.rolls < 3 && (my() ? hold[i] : v.hold[i]); b.classList.toggle('kept', !!h); b.classList.toggle('none', !x); b.disabled = !my() || !x; b.setAttribute('aria-pressed', !!h); b.setAttribute('aria-label', x ? `Die showing ${x}${h ? ', kept' : ''}` : 'Not rolled yet');
    if (!x) return; if (rolled && !v.hold[i]) spin[i] = (spin[i] || 0) + 1 + i % 2; const [rx, ry] = ROT[x], s = (spin[i] || 0) * 360; b.querySelector('.cube').style.transform = `rotateX(${rx - s}deg) rotateY(${ry + s}deg)`;
  });
}
function card() {
  const v = c0.v, i = look >= 0 && v.p[look] ? look : v.phase === 'over' ? v.you : v.turn, p = v.p[i], t = v.tot[i], live = i === v.turn && v.opt && v.phase === 'roll' && !rolling, can = live && my();
  const row = k => { const s = p.card[k], o = live ? v.opt.O[k] : null, l = v.last && v.last.i === i && v.last.k === k; return `<button type="button" class="ct ${s != null ? 'done' : o != null ? 'open' : ''} ${sure === k ? 'sure' : ''} ${l ? 'lst' : ''} ${o ? 'pos' : ''}" data-k="${k}" ${can && o != null ? '' : 'disabled'} title="${HINT[k]}"><span>${CATS[k][1]}</span><b>${s != null ? s : o != null ? o : ''}</b></button>`; };
  $('.card2').innerHTML = `<h2>${i === v.you ? 'Your card' : `${esc(v.seats[i].name)}’s card`}</h2><div class="two"><div>${[0, 1, 2, 3, 4, 5].map(row).join('')}<p class="bn"><span>Bonus at 63</span><b>${t.b ? '+35' : `${t.up} / 63`}</b></p></div><div>${[6, 7, 8, 9, 10, 11, 12].map(row).join('')}</div></div>${t.x ? `<p class="bn"><span>Extra five-alikes</span><b>+${t.x}</b></p>` : ''}`;
}
function ctl() {
  const v = c0.v, el = $('.ctl'); if (v.phase !== 'roll') { el.innerHTML = ''; return; }
  if (!my()) { el.innerHTML = `<p>${esc(v.seats[v.turn].name)} is rolling…</p>`; return; }
  if (sure >= 0 && v.opt && v.opt.O[sure] != null) { el.innerHTML = `<button class="btn big" id="sc" type="button">Score ${v.opt.O[sure]} in ${CATS[sure][1]}</button>${v.rolls ? '<button class="btn alt" id="no" type="button">Keep rolling</button>' : ''}`; $('#sc').onclick = () => { c0.act({ a: 'score', k: sure, step: c0.v.step }); sure = -1; }; if ($('#no')) $('#no').onclick = () => { sure = -1; card(); ctl(); }; return; }
  const all = v.rolls < 3 && hold.every(Boolean); el.innerHTML = v.rolls ? `<button class="btn big" id="rl" type="button" ${rolling || all ? 'disabled' : ''}>${v.rolls === 3 ? 'Roll the dice' : `Roll again (${v.rolls} left)`}</button>${v.rolls < 3 ? '<button class="btn alt" id="hp" type="button">What would you keep?</button>' : ''}<p>${v.rolls === 3 ? '' : all ? 'You’re keeping all five. Pick a line to score.' : 'Tap dice to keep them, or pick a line to score.'}</p>` : '<p class="pk">Out of rolls. Pick a line to score.</p>';
  if ($('#rl')) $('#rl').onclick = () => { look = -1; c0.act({ a: 'roll', h: hold, step: c0.v.step }); };
  if ($('#hp')) $('#hp').onclick = () => { hold = advise(v.p[v.you].card, v.dice, v.rolls); c0.act({ a: 'hold', h: hold }); c0.toast(hold.every(Boolean) ? 'I’d stop here and score it.' : hold.some(Boolean) ? 'I’d keep these and roll the rest.' : 'I’d roll them all again.', 2600); dice(); ctl(); };
}
const LV = [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']];
const G = {
  ...R, name: 'Dockside Dice', title: '<span>Dockside</span><span>Dice</span>', color: '#b5452f', tag: 'Five dice, three rolls, thirteen lines to fill. Push your luck, then live with it.', friends: '2 to 6 players. Open a room and pass the dice around.',
  art: `<svg class="art" viewBox="0 0 420 190" aria-hidden="true"><path d="M20 120h380v50H20z" fill="#7d4e28"/><path d="M20 120h380v10H20z" fill="#a9713f"/>${[[40, 5, -8, '#fff4e0'], [122, 5, 6, '#e8624a'], [204, 5, -4, '#fff4e0'], [286, 2, 10, '#ffc247']].map(([x, n, a, f]) => `<g transform="translate(${x} 46) rotate(${a} 36 36)"><rect width="74" height="74" rx="14" fill="${f}" stroke="#22201d" stroke-width="4"/>${PIP[n].map(p => `<circle cx="${17 + ((p - 1) % 3) * 20}" cy="${17 + (Math.ceil(p / 3) - 1) * 20}" r="7" fill="#22201d"/>`).join('')}</g>`).join('')}</svg>`,
  how: ['Roll five dice up to three times. Tap the ones you want to keep between rolls.', 'Then pick one line on your card. Every line can be used only once, even if it scores zero.', 'Get 63 or more in the top half for a 35-point bonus.', 'Roll five alike again after scoring 50 for it, and each one is worth 100 extra.'],
  defaults: { bots: 0, timer: 60, level: 'normal' }, options: [{ k: 'bots', label: 'Add bots', opts: [[0, 'None'], [1, '1'], [2, '2'], [3, '3']] }, { k: 'level', label: 'Bot level', opts: LV }, { k: 'timer', label: 'Turn timer', opts: [[0, 'Off'], [30, '30 s'], [60, '60 s'], [90, '90 s']] }],
  ready: (ms, c) => (ms.length + (c.bots || 0) < 2 ? 'Invite someone or add a bot' : ''),
  solo: { title: 'Play on your own', go: 'Play now', options: [{ k: 'n', label: 'Bots', opts: [[0, 'Just me'], [1, '1'], [2, '2'], [3, '3']] }, { k: 'level', label: 'Bot level', opts: LV }], seats: (n, o) => [{ uid: 'me', name: n }, ...['Bot Ollie', 'Bot Marge', 'Bot Finn'].slice(0, o.n).map(name => ({ ai: true, name, level: o.level }))] }, soloDefaults: { n: 1, level: 'normal', timer: 0 },
  open(c) {
    c0 = c; hold = Array(5).fill(false); look = sure = -1; spin = []; rolling = 0; c.root().innerHTML = `<div class="dk"><ul class="pls"></ul><section class="tray"><div class="row5">${Array.from({ length: 5 }, (_, i) => `<button type="button" class="die none" data-d="${i}">${cube}</button>`).join('')}</div><div class="ctl"></div></section><section class="card2"></section></div>`;
    $('.row5').onclick = e => { const b = e.target.closest('[data-d]'); if (!b || !my() || c.v.rolls === 3 || rolling) return; if (!c.v.rolls) { c.toast('No rolls left. Pick a line to score.', 1800); return; } const i = +b.dataset.d; hold[i] = !hold[i]; sure = -1; c.play('tap'); c.act({ a: 'hold', h: hold }); dice(); card(); ctl(); };
    $('.card2').onclick = e => { const b = e.target.closest('[data-k]'); if (!b || b.disabled) return; const k = +b.dataset.k; sure = sure === k ? -1 : k; c.play('tap'); card(); ctl(); };
    $('.pls').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; const i = +b.dataset.p; look = look === i ? -1 : i; paintP(); card(); };
  },
  close() { clearTimeout(rolling); rolling = 0; },
  info: v => { const r = Math.min(13, Math.max(...v.p.map(p => p.card.filter(x => x != null).length)) + (v.phase === 'over' ? 0 : v.p.every(p => p.card.filter(x => x != null).length === v.p[0].card.filter(x => x != null).length) ? 1 : 0)); return `Round ${Math.max(1, r)} of 13<small>${v.phase === 'over' ? 'All done' : my0(v) ? 'Your turn' : `${esc(v.seats[v.turn].name)}’s turn`}</small>`; },
  paint(v, p, c) {
    c0 = c; const nt = !p || p.turn !== v.turn || v.rolls === 3, rolled = p && v.rolls < p.rolls && p.turn === v.turn || (p && v.rolls === 2 && p.turn !== v.turn); if (nt) { hold = Array(5).fill(false); sure = -1; if (!p || p.turn !== v.turn) look = -1; } if (rolled) { hold = [...v.hold]; sure = -1; clearTimeout(rolling); rolling = setTimeout(() => { rolling = 0; if (c0.v.gid === v.gid && $('.card2')) { card(); ctl(); } }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 50 : 850); c.play('crate'); setTimeout(() => c.play('crate'), 160); }
    dice(rolled); paintP(); card(); ctl(); const l = v.last; if (p && l && JSON.stringify(l) !== JSON.stringify(p.last)) { c.play(l.v >= 25 || l.b ? 'good' : l.v ? 'pop' : 'bad'); if (l.i !== v.you || l.b) c.toast(`${l.i === v.you ? 'You' : v.seats[l.i].name}: ${l.v} in ${CATS[l.k][1]}${l.b ? `, plus ${l.b} bonus` : ''}`, 2400); }
    if (my() && v.rolls === 3 && v.seats.length > 1 && (!p || p.turn !== v.turn || p.gid !== v.gid)) c.turn({ sub: 'Roll the dice', color: '#b5452f', key: `d${v.gid}${v.step}` });
  },
  result(v) { const r = v.tot.map((t, i) => [t.all, i]).filter(x => !v.seats[x[1]].kicked).sort((a, b) => b[0] - a[0]), me = v.win.includes(v.you), one = r.length < 2; return { title: one ? `${r[0][0]} points` : me ? (v.win.length > 1 ? 'You tied for first!' : 'You win!') : `${esc(v.seats[v.win[0]].name)} wins`, html: one ? '<p>Around 200 is a good card. Past 250 is a great one.</p>' : `<ol class="rank">${r.map(([s, i]) => `<li class="${i === v.you ? 'me' : ''}"><b>${esc(v.seats[i].name)}</b><span>${s}</span></li>`).join('')}</ol>`, won: one ? undefined : me, snd: me ? 'win' : 'lose', wait: 1200, peek: 'See the cards' }; },
};
const my0 = v => v.turn === v.you;
function paintP() { const v = c0.v; $('.pls').innerHTML = v.seats.map((s, i) => (s.kicked ? '' : `<li><button type="button" data-p="${i}" class="${v.turn === i && v.phase === 'roll' ? 'on' : ''}" aria-pressed="${look === i}"><i style="--h:${hue(s.uid || s.name)}">${esc([...s.name.replace('Bot ', '')][0])}</i><b>${esc(s.name)}${i === v.you ? ' (you)' : ''}</b><span>${v.tot[i].all}</span>${s.gone ? '<small>Away, bot rolling</small>' : s.off ? '<small>Reconnecting…</small>' : ''}</button></li>`)).join('') + (v.wait.length ? `<li class="wt">${v.wait.map(esc).join(', ')} will join next game</li>` : ''); }
mount(G);
