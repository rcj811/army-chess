// 撿紅點（中文站）
import { mount, esc } from '../../fleet/src/kit.js';
import { G as R, takes, pts, sum, name, BASE, red } from './rules.js';
import { face } from './cards.js';
import { LV, TIMER, SIZE, stateOf } from '../../shared/parlor/seats.js';
import { snd, rattle } from '../../shared/parlor/sfx.js';
let run = 0, cur = null, sel = -1, busy = 0, T = [], drag = null, ro = null, shown = null, gone = -1;
const later = (f, ms) => T.push(setTimeout(f, ms)), stop = () => { run++; T.forEach(clearTimeout); T = []; }, still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => cur.root().querySelector(s), $$ = s => [...cur.root().querySelectorAll(s)];
const card = (k, x = '', st = '') => `<div class="pc ${x}" data-k="${k}" style="${st}">${face(k)}</div>`, scoreOf = (v, i) => sum(v.won[i], v.seats.length);
function grid(n) { const b = $('.sea').getBoundingClientRect(), g = 8; let best = null; for (let c = 2; c <= 10; c++) { const r = Math.ceil(n / c), w = Math.min((b.width - g * (c + 1)) / c, (b.height - g * (r + 1)) / r / 1.4, 108); if (!best || w > best.w + 0.5) best = { c, r, w }; } const { c, r, w } = best, h = w * 1.4; return { w, h, at: s => [(b.width - c * w - (c - 1) * g) / 2 + s % c * (w + g), (b.height - r * h - (r - 1) * g) / 2 + (s / c | 0) * (h + g)] }; }
let slots = 8, laid = 0;
function table(list) { const g = grid(slots), box = $('.sea'); laid = box.clientHeight; box.style.setProperty('--w', g.w + 'px'); box.innerHTML = list.map(({ k, s }) => { const [x, y] = g.at(s); return card(k, 't', `left:${x}px;top:${y}px`); }).join(''); marks(); }
function hand(v) { const n = v.hand.length, w = $('.hand').clientWidth || 360, cw = innerHeight > 600 ? Math.min(104, Math.max(66, w / 4.9)) : 58, step = n > 1 ? Math.min(cw + 8, (w - 24 - cw) / (n - 1)) : 0, x0 = (w - (step * (n - 1) + cw)) / 2; $('.hand').style.setProperty('--w', cw + 'px'); $('.hand').innerHTML = v.hand.map((k, i) => `<button type="button" class="pc h ${k === sel ? 'sel' : ''}" data-k="${k}" aria-label="${name(k)}" style="left:${x0 + i * step}px">${face(k)}</button>`).join(''); $$('.hand .pc').forEach(b => { b.onpointerdown = e => grab(e, +b.dataset.k); b.onclick = e => { if (e.detail === 0) tap(+b.dataset.k); }; }); marks(); }
const mine = () => { const v = cur.v; return v.phase === 'play' && v.turn === v.you && performance.now() > busy && gone !== v.step; };
/** 標出能撿的牌：手牌裡能撿的加亮，選起來的牌會撿走誰畫金框 */
function marks() {
  const v = cur && cur.v; if (!v) return; const on = mine(), tb = v.table.map(t => t.k), n = v.seats.length, hit = on && sel >= 0 ? takes(sel, tb, n) : []; $$('.sea .pc').forEach(e => e.classList.toggle('hit', hit.includes(+e.dataset.k))); $$('.hand .pc').forEach(e => { const k = +e.dataset.k; e.classList.toggle('sel', k === sel); e.classList.toggle('can', on && takes(k, tb, n).length > 0); e.classList.toggle('dim', !on); });
  const b = $('#pl'); b.disabled = !on || sel < 0; b.textContent = sel < 0 || !on ? '出牌' : hit.length ? `撿 ${pts(sel, n) + sum(hit, n)} 分` : '丟到桌上'; if (on) $('.say').textContent = sel < 0 ? '該你了，選一張牌（亮邊的可以撿）' : hit.length ? `${name(sel)} 撿 ${hit.map(name).join('、')}` : `${name(sel)} 撿不到牌，會留在桌上`;
}
function tap(k) { const v = cur.v; if (!mine()) { if (v.phase === 'play' && v.turn === v.you && gone !== v.step) { sel = sel === k ? -1 : k; marks(); return; } if (v.phase === 'play' && v.turn !== v.you) cur.toast(`等一下，現在輪到${v.seats[v.turn].name}`, 1500); return; } if (sel === k) { play(); return; } sel = k; snd('card', { v: 0.5 }); cur.hush(); marks(); }
function play() { if (!mine() || sel < 0) return; const k = sel; sel = -1; gone = cur.v.step; cur.act({ a: 'play', k, step: cur.v.step }); marks(); }
function grab(e, k) { if (e.button) return; e.preventDefault(); const el = e.currentTarget; drag = { k, el, x: e.clientX, y: e.clientY, on: false }; el.setPointerCapture(e.pointerId);
  el.onpointermove = m => { if (!drag) return; const dx = m.clientX - drag.x, dy = m.clientY - drag.y; if (!drag.on && Math.hypot(dx, dy) > 8 && mine()) { drag.on = true; sel = k; marks(); el.classList.add('drag'); } if (drag.on) el.style.transform = `translate(${dx}px,${dy}px) scale(1.06)`; };
  el.onpointerup = el.onpointercancel = m => { const d = drag; drag = null; el.onpointermove = el.onpointerup = el.onpointercancel = null; el.classList.remove('drag'); el.style.transform = ''; if (!d) return; if (d.on) { if (m.type === 'pointerup' && m.clientY < $('.sea').getBoundingClientRect().bottom) play(); } else if (m.type === 'pointerup') tap(k); }; }
/** 飛牌：從一個位置飛到另一個位置 */
function fly(k, from, to, { ms = 380, delay = 0, flip = false, fade = false, done } = {}) {
  if (still()) { later(() => done && done(), delay); return; } later(() => { if (!cur) return; const id = run, box = $('.air'), b = box.getBoundingClientRect(), e = document.createElement('div'); e.className = 'fl'; e.style.cssText = `left:${from.left - b.left}px;top:${from.top - b.top}px;width:${from.width}px;height:${from.width * 1.4}px`; e.innerHTML = flip ? `<div class="fp"><div>${face(-1)}</div><div>${face(k)}</div></div>` : face(k); box.append(e);
    const a = e.animate([{ transform: 'none' }, { transform: `translate(${(to.left - from.left) / 2}px,${(to.top - from.top) / 2 - 26}px) scale(${(1 + to.width / from.width) / 2 * 1.1})`, offset: 0.5 }, { transform: `translate(${to.left - from.left}px,${to.top - from.top}px) scale(${to.width / from.width})`, opacity: fade ? 0.2 : 1 }], { duration: ms, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' }); e.style.transformOrigin = '0 0'; if (flip) e.firstChild.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(180deg)' }], { duration: ms, fill: 'forwards' }); a.onfinish = () => { e.remove(); if (done && id === run) done(); }; }, delay);
}
const rect = e => { const r = e.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width }; }, seat = i => { const r = $$('.ps')[i].getBoundingClientRect(); return { left: r.left + 10, top: r.top + 4, width: 30 }; };
/** 播放一手：出牌 → 撿 → 翻牌 → 撿 */
function replay(v, p) {
  const e = v.ev, n = v.seats.length, g = grid(slots), sb = $('.sea').getBoundingClientRect(), cell = s => { const [x, y] = g.at(s); return { left: sb.left + x, top: sb.top + y, width: g.w }; }, on = k => $(`.sea .pc[data-k="${k}"]`), src = e.i === v.you ? $(`.hand .pc[data-k="${e.k}"]`) : null, from = src ? rect(src) : seat(e.i); if (src) src.style.visibility = 'hidden';
  let list = p.table.slice(); const drop = (k, took, slot, start, o) => {
    const tgt = took.length ? on(took[0]) : null, to = tgt ? rect(tgt) : cell(slot); if (tgt) { to.left += g.w * 0.22; to.top += g.h * 0.14; }
    fly(k, start, to, { ...o, done: () => { if (!cur) return; snd('card'); if (!took.length) { list.push({ k, s: slot }); table(list); return; } const tmp = document.createElement('div'); tmp.className = 'pc t hit'; tmp.style.cssText = `left:${to.left - sb.left}px;top:${to.top - sb.top}px;z-index:3`; tmp.innerHTML = face(k); $('.sea').append(tmp); took.forEach(x => on(x) && on(x).classList.add('hit'));
      later(() => { if (!cur) return; const gain = pts(k, n) + sum(took, n); [k, ...took].forEach((x, j) => { const el = x === k ? tmp : on(x); if (el) { fly(x, rect(el), seat(e.i), { ms: 420, delay: j * 50, fade: true }); el.remove(); } }); list = list.filter(t => !took.includes(t.k)); if (gain) { const b = document.createElement('span'); b.className = 'gain'; b.textContent = `+${gain}`; $$('.ps')[e.i].append(b); setTimeout(() => b.remove(), 1300); cur.play(gain >= 20 ? 'good' : 'pop'); } }, 430); } });
  };
  drop(e.k, e.took, e.slot, from, { ms: 340 }); const t1 = e.took.length ? 1080 : 620; later(() => { if (!cur) return; const d = rect($('.deck .pc') || $('.deck')); drop(e.f, e.ftook, e.fslot, d, { ms: 460, flip: true }); $('.deck').dataset.n = v.deck; }, t1); return t1 + (e.ftook.length ? 1420 : 620);
}
function settle(v) { if (!cur) return; $('.air').innerHTML = ''; table(v.table); hand(v); seats(v); $('.deck').innerHTML = v.deck ? card(-1) + (v.deck > 6 ? card(-1) + card(-1) : '') : ''; $('.deck').dataset.n = v.deck; shown = v; }
function seats(v) { $('.ppls').innerHTML = v.seats.map((s, i) => `<button type="button" data-w="${i}" class="ps ${v.phase === 'play' && v.turn === i ? 'on' : ''}"><span class="em pile">${v.won[i].filter(red).length}</span><b>${esc(s.name)}</b><small><strong>${scoreOf(v, i)}</strong> 分<span class="rm">・${stateOf(v, i, '想一想…') || `剩 ${v.left[i]} 張`}</span></small></button>`).join(''); $$('[data-w]').forEach(b => { b.onclick = () => { const i = +b.dataset.w, w = cur.v.won[i].filter(k => pts(k, v.seats.length)).sort((a, c) => pts(c, v.seats.length) - pts(a, v.seats.length)); cur.dlg(`<h2>${esc(v.seats[i].name)}撿到的分數牌</h2>${w.length ? `<div class="wl">${w.map(k => card(k)).join('')}</div>` : '<p>還沒撿到有分數的牌。</p>'}<div class="bts"><button class="btn" data-close type="button">繼續玩</button></div>`); }; }); }
const G = {
  ...R, name: '撿紅點', verb: '玩', title: '<span>撿紅點</span>', color: '#a81f1c', tag: '過年圍爐必玩！湊成 10 就能撿走，紅色的牌才有分數。跟阿公阿嬤一起玩，邊玩邊練加法。', friends: '2～4 個人一起玩，不夠的位子由電腦補。有人斷線電腦會先接手，回來就交還。', friendTitle: '跟家人朋友一起玩',
  hi: n => `${n}，選好人數就能發牌。`, goText: '發牌', art: '<img class="art" src="hero.webp" width="840" height="470" alt="紅色桌布上的撲克牌">',
  how: ['出一張手牌，跟桌上的牌湊成 10（A 配 9、2 配 8、3 配 7、4 配 6、5 配 5）就能撿走；10、J、Q、K 要找一樣的。', '接著從牌堆翻一張，湊得到也歸你；湊不到的牌留在桌上。能撿好幾張時，自動幫你撿分數最高的。', '紅色 A 20 分，紅色 9、10、J、Q、K 各 10 分，紅色 2～8 照數字算。黑色沒有分數，但三人以上黑桃 A 30 分、四人時梅花 A 40 分。', '桌上一開始就有三張同樣的 5、10、J、Q 或 K，出第四張就整組撿走。', '結算時扣掉基本分（兩人 105、三人 80、四人 70），多的是贏、少的是輸，分數會一直累計。'],
  defaults: { size: 4, level: 'normal', timer: 30 }, options: [SIZE(2, 4), TIMER('每次限時', [0, 20, 30, 60]), { k: 'level', label: '電腦實力', opts: LV }],
  solo: { title: '跟電腦玩', go: '發牌', options: [SIZE(2, 4), { k: 'level', label: '電腦實力', opts: LV }], seats: n => [{ uid: 'me', name: n }] }, soloDefaults: { size: 4, level: 'normal', timer: 0 },
  began: v => v.phase === 'play' && v.n < 2,
  open(c) { cur = c; sel = -1; shown = null; gone = -1; slots = 8; c.root().innerHTML = '<div class="ppls"></div><div class="mat"><div class="deck"></div><div class="sea"></div></div><p class="say" role="status"></p><div class="hand"></div><div class="tools"><button class="btn" id="pl" type="button">出牌</button></div><div class="air" aria-hidden="true"></div>'; $('#pl').onclick = play; let w = 0; ro = new ResizeObserver(() => { const k = innerWidth * 1e4 + innerHeight; if (w && k !== w && shown) { stop(); busy = 0; settle(cur.v); } w = k; }); ro.observe(c.root()); const so = new ResizeObserver(() => { const k = $('.sea') ? $('.sea').clientHeight : 0; if (Math.abs(k - laid) > 3 && shown && performance.now() > busy) table(cur.v.table); }); so.observe($('.sea')); const od = ro.disconnect.bind(ro); ro.disconnect = () => { od(); so.disconnect(); }; },
  close() { stop(); if (ro) ro.disconnect(); ro = null; cur = null; },
  info: v => `撿紅點<small>累計 ${v.score[v.you] > 0 ? '+' : ''}${v.score[v.you]} 分・牌堆剩 ${v.deck} 張</small>`,
  paint(v, p, c) {
    slots = Math.max(8, ...v.table.map(t => t.s + 1), ...(p ? p.table.map(t => t.s + 1) : [])); const moved = p && v.n === p.n + 1; if (p && v.n === p.n) { if (performance.now() > busy) seats(v); return; }
    if (!p) { gone = -1; sel = -1; busy = 0; } stop(); if (shown && moved && shown.n !== p.n) settle(p); if (!moved) { settle(v); if (!p) rattle('card', 700, 9); } else { seats({ ...v, won: p.won }); const ms = replay(v, p); busy = performance.now() + ms; later(() => { busy = 0; settle(v); turn(); }, ms); }
    if (sel >= 0 && !v.hand.includes(sel)) sel = -1; const my = v.phase === 'play' && v.turn === v.you; $('.say').textContent = v.phase === 'over' ? '結算中…' : moved ? `${v.ev.i === v.you ? '你' : v.seats[v.ev.i].name}出${name(v.ev.k)}，翻到${name(v.ev.f)}` : my ? '' : `${v.seats[v.turn].name}想一想…`; if (!my) c.hush(); if (!moved) turn(); marks();
  },
  result(v) {
    const w = v.win, me = w.s.includes(v.you), n = v.seats.length, tie = w.s.length > 1, o = v.seats.map((_, i) => i).sort((a, b) => w.p[b] - w.p[a]);
    return { title: me ? (tie ? '並列第一！' : '你贏了！') : `${w.s.map(i => esc(v.seats[i].name)).join('、')}獲勝`, html: `<table class="sc"><tr><th>基本分 ${BASE[n]}</th><th>撿到</th><th>輸贏</th><th>累計</th></tr>${o.map(i => `<tr class="${i === v.you ? 'w' : ''}"><td>${esc(v.seats[i].name)}</td><td>${w.p[i]}</td><td>${w.d[i] > 0 ? '+' : ''}${w.d[i]}</td><td>${v.score[i] > 0 ? '+' : ''}${v.score[i]}</td></tr>`).join('')}</table>`, brief: `撿到 ${w.p[v.you]} 分（${n} 人）`, won: me, snd: me ? 'win' : 'lose', wait: 3400, peek: '看桌面' };
  },
};
function turn() { const v = cur && cur.v; if (!v) return; if (v.phase === 'play' && v.turn === v.you) { marks(); cur.turn({ title: '該你了！', sub: '選一張牌出', color: '#a81f1c', key: `${v.gid}-${v.n}`, ms: 850 }); } else if (v.phase === 'play') $('.say').textContent = `${v.seats[v.turn].name}想一想…`; }
mount(G);
