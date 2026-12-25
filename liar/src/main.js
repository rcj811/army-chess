// 吹牛骰子（中文站）
import { mount, esc } from '../../fleet/src/kit.js';
import { G as R, higher, hits, atLeast, N } from './rules.js';
import { Table } from './scene.js';
import { LV, TIMER, SIZE, stateOf } from '../../shared/parlor/seats.js';
const PIP = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const die = (n, x = '') => `<span class="dd p${n} ${x}" role="img" aria-label="${n} 點">${PIP[n].map(p => `<i style="grid-area:${Math.ceil(p / 3)}/${(p - 1) % 3 + 1}"></i>`).join('')}</span>`;
let tb = null, sig = '', num = 1, face = 2, cur = null;
const HPS = { k: 'hp', label: '每人籌碼', opts: [[2, '2 個'], [3, '3 個'], [5, '5 個']] }, PURE = { k: 'pure', label: '1 點', opts: [[false, '當萬用'], [true, '不當萬用']] };
const min = (f, b) => (!b ? 1 : higher(b.n, f, b) ? b.n : b.n + 1);
function panel() {
  const c = cur, v = c.v, el = c.root().querySelector('.pan'); if (!el) return; const on = v.stage === 'bid' && v.turn === v.you && v.phase === 'play'; el.hidden = false; el.classList.toggle('off', !on); el.classList.toggle('res', v.stage === 'show' && v.phase === 'play'); if (v.stage === 'show' && v.phase === 'play') return;
  if (num > v.total) num = Math.max(1, v.total); const ok = higher(num, face, v.bid), mine = hits(v.dice[v.you], face, v.wild && face !== 1);
  el.innerHTML = `<div class="step"><button type="button" class="ic" data-n="-1" aria-label="少一個" ${num <= 1 ? 'disabled' : ''}>−</button><output>${num}<small>個</small></output><button type="button" class="ic" data-n="1" aria-label="多一個" ${num >= v.total ? 'disabled' : ''}>+</button></div><div class="fcs">${[2, 3, 4, 5, 6, 1].map(f => `<button type="button" data-f="${f}" aria-pressed="${f === face}">${die(f)}</button>`).join('')}</div>
    <p class="why">${!on ? (v.hp[v.you] <= 0 ? '你出局了，看大家吹牛' : v.stage === 'shake' ? '搖骰中…' : v.stage === 'show' ? '掀盅數骰子' : '先想好要喊什麼，輪到你就能喊') : ok ? `你手上有 ${mine} 顆${v.wild && face !== 1 ? '（1 點也算）' : ''}${face === 1 && v.wild ? '。喊 1 點之後，1 就不再是萬用' : ''}` : `要比「${v.bid.n} 個 ${v.bid.f}」大：數量加多，或同數量換更大的點數`}</p>
    <div class="go"><button class="btn" id="bd" type="button" ${ok && on ? '' : 'disabled'}>喊 ${num} 個 ${face}</button><button class="btn red" id="op" type="button" ${v.bid && on ? '' : 'disabled'}>抓吹牛！</button></div>`;
  el.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { num = Math.max(1, Math.min(v.total, num + +b.dataset.n)); c.play('tap'); panel(); }; }); el.querySelectorAll('[data-f]').forEach(b => { b.onclick = () => { face = +b.dataset.f; if (!higher(num, face, v.bid)) num = Math.min(v.total, min(face, v.bid)); c.play('tap'); panel(); }; });
  document.getElementById('bd').onclick = () => { c.hush(); c.act({ a: 'bid', n: num, f: face, step: v.step }); }; document.getElementById('op').onclick = () => { c.hush(); c.act({ a: 'open', step: v.step }); };
}
function tags() {
  const c = cur; if (!c || !tb || !c.v) return; const v = c.v, box = c.root().querySelector('.tags'); if (!box) return; const last = {}; v.hist.forEach(h => { last[h.s] = h; });
  box.innerHTML = v.seats.map((s, i) => { if (i === v.you) return ''; const [x, y] = tb.spot(i), h = last[i], now = v.bid && v.bid.s === i, w = tb.s.w; return `<div class="tg ${v.stage === 'bid' && v.turn === i ? 'on' : ''} ${v.hp[i] <= 0 && !(v.show && v.show.loser === i) ? 'out' : ''}" style="left:${Math.max(62, Math.min(w - 62, x))}px;top:${Math.max(h && v.stage === 'bid' ? 74 : 46, y)}px">${h && v.stage === 'bid' ? `<span class="bub ${now ? 'now' : ''}">${h.n} 個 ${die(h.f)}</span>` : ''}<b>${esc(s.name)}</b><small>${chips(v, i)}${stateOf(v, i, '想一想…') && v.stage === 'bid' ? ` ${stateOf(v, i, '想一想…')}` : ''}</small></div>`; }).join('');
  // 小螢幕六個人時，同一側的兩張名牌會疊到：把下面那張往下推
  const T = [...box.children].map(e => ({ e, r: e.getBoundingClientRect(), d: 0 })).sort((a, b) => a.r.bottom - b.r.bottom); T.forEach((t, i) => { for (const u of T.slice(0, i)) { if (Math.min(t.r.right, u.r.right) - Math.max(t.r.left, u.r.left) <= 0) continue; const o = u.r.bottom + u.d + 4 - (t.r.top + t.d); if (o > 0) t.d += o; } if (t.d) t.e.style.marginTop = t.d + 'px'; });
}
const chips = (v, i) => (v.hp[i] > 0 ? `<span class="hp" role="img" aria-label="剩 ${v.hp[i]} 個籌碼">${'<i></i>'.repeat(v.hp[i])}</span>` : '出局');
const G = {
  ...R, name: '吹牛骰子', verb: '玩', title: '<span>吹牛骰子</span>', color: '#b3201a', tag: '五顆骰子蓋在盅裡，只有自己看得到。輪流往上喊，喊得像真的一樣，或是抓到別人吹牛！', friends: '2～6 個人一起玩，不夠的位子由電腦補。有人斷線電腦會先接手，回來就交還。', friendTitle: '跟朋友一起玩',
  hi: n => `${n}，選好人數就能搖骰。`, goText: '開始搖骰', art: '<img class="art" src="hero.webp" width="840" height="470" alt="紅漆骰盅和骰子">',
  how: ['每人五顆骰子，只看得到自己的。輪流喊「全場加起來至少有幾個幾點」。', '每次都要喊得更大：數量加多，或同樣數量換更大的點數（2＜3＜4＜5＜6＜1）。', '1 點是萬用，可以當任何點數；但只要有人喊了 1 點，這一輪的 1 就不再萬用。', '不相信上一家就按「抓吹牛」，全部掀開來數。真的有那麼多，抓的人少一個籌碼；不夠，喊的人少一個。', '籌碼沒了就出局，撐到最後的人贏。'],
  defaults: { size: 4, hp: 3, pure: false, level: 'normal', timer: 45 }, options: [SIZE(2, 6), HPS, PURE, TIMER('每次限時', [0, 30, 45, 90]), { k: 'level', label: '電腦棋力', opts: LV }],
  solo: { title: '跟電腦玩', go: '開始搖骰', options: [SIZE(2, 6), HPS, PURE, { k: 'level', label: '電腦實力', opts: LV }], seats: n => [{ uid: 'me', name: n }] }, soloDefaults: { size: 4, hp: 3, pure: false, level: 'normal', timer: 0 },
  began: v => v.phase === 'play' && v.round < 2,
  open(c) { cur = c; sig = ''; c.root().innerHTML = '<div class="tbl"><div class="c3"></div><div class="tags"></div><div class="mid" role="status"></div></div><div class="me"></div><div class="pan off"></div>'; tb = new Table(c.root().querySelector('.c3')); tb.s.onView = tags; tb.onCount = n => { const e = c.root().querySelector('.pan .ct'); if (e) { e.textContent = n; e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } }; },
  close() { if (tb) tb.stop(); tb = null; cur = null; },
  info: v => `第 ${v.round} 輪<small>全場 ${v.total} 顆骰子・1 點${v.wild ? '萬用' : '不是萬用'}</small>`,
  paint(v, p, c) {
    const q = s => c.root().querySelector(s), key = `${v.seats.length}-${v.you}`, fresh = sig !== key; if (fresh) { sig = key; tb.setup(v.seats.length, v.you); }
    if (fresh || !p || p.round !== v.round || p.stage !== v.stage) tb.update(v, !!p || v.stage === 'shake'); tags();
    const b = v.bid, sh = v.show, mid = q('.mid'); if (v.stage === 'show') {
      mid.innerHTML = ''; if (!p || p.stage !== 'show' || !q('.rs')) { const nm = i => (i === v.you ? '你' : esc(v.seats[i].name)); const pn = q('.pan'); pn.innerHTML = `<div class="rs"><p>${nm(sh.by)}抓${nm(sh.s)}吹牛：${sh.n} 個 ${die(sh.f)}</p><b class="ct">0</b><p class="vd">${sh.count >= sh.n ? `真的有！${nm(sh.by)}少一個籌碼` : `吹牛！${nm(sh.s)}少一個籌碼`}${sh.dead ? '，出局' : ''}</p></div>`; pn.querySelector('.vd').style.animationDelay = `${p ? 1500 + sh.count * 230 : 0}ms`; if (!p) pn.querySelector('.ct').textContent = sh.count; else { c.play('crate'); setTimeout(() => { if (c.v && c.v.gid === v.gid && c.v.round === v.round) c.play(sh.loser === v.you ? 'bad' : 'good'); }, 1500 + sh.count * 230); } }
    } else mid.innerHTML = v.phase === 'over' ? '' : v.stage === 'shake' ? '<p class="cry">搖骰中…</p>' : b ? `<p class="cry"><small>${b.s === v.you ? '你' : esc(v.seats[b.s].name)}喊</small><span>${b.n} 個 ${die(b.f)}</span></p>` : `<p class="cry"><small>${v.turn === v.you ? '你先喊' : `${esc(v.seats[v.turn].name)}先喊`}</small></p>`;
    q('.me').innerHTML = `<b>${esc(v.seats[v.you].name)}</b>${chips(v, v.you)}<span class="st">${v.phase === 'over' ? '' : v.hp[v.you] <= 0 ? '你出局了，看大家吹牛' : v.stage === 'bid' && v.turn !== v.you ? `${esc(v.seats[v.turn].name)}想一想…` : v.stage === 'bid' ? '該你喊了' : ''}</span>`;
    const mine = v.stage === 'bid' && v.turn === v.you && v.phase === 'play', turned = mine && (!p || p.step !== v.step);
    if (turned) { if (!b) { const d = v.dice[v.you]; face = [2, 3, 4, 5, 6].sort((x, y) => hits(d, y, v.wild) - hits(d, x, v.wild))[0]; num = Math.max(1, hits(d, face, v.wild)); } else { const m = v.total - N, w = f => v.wild && f !== 1, P = f => atLeast(m, min(f, b) - hits(v.dice[v.you], f, w(f)), w(f) ? 1 / 3 : 1 / 6); face = [2, 3, 4, 5, 6].filter(f => min(f, b) <= v.total).sort((x, y) => P(y) - P(x))[0] || 1; num = Math.min(v.total, min(face, b)); } c.turn({ title: '該你了！', sub: b ? `${v.seats[b.s].name}喊 ${b.n} 個 ${b.f}，要加碼還是抓吹牛？` : '這一輪由你先喊', color: '#b3201a', key: `${v.gid}-${v.step}`, ms: 1000 }); } else if (!mine) c.hush();
    if (p && v.hist.length > p.hist.length && b.s !== v.you) c.play('pop'); panel();
  },
  result(v) { const w = v.win.s, me = w === v.you; return { title: me ? '你贏了！' : `${esc(v.seats[w].name)}獲勝`, html: `<table class="sc"><tr><th>名次</th><th>贏過</th></tr>${v.win.rank.map((i, n) => `<tr class="${i === v.you ? 'w' : ''}"><td>${n + 1}. ${esc(v.seats[i].name)}</td><td>${v.wins[i]} 局</td></tr>`).join('')}</table>`, brief: `第 ${v.win.rank.indexOf(v.you) + 1} 名（${v.seats.length} 人）`, won: me, snd: me ? 'win' : 'lose', wait: 700, peek: '看桌面' }; },
};
mount(G);
