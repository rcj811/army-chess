// 數字拼磚（中文站）：拖拉或點選都能排；同色連號塞進重複的數字會自動拆成兩組，拿走中間的也會自動斷開
import { mount, esc } from '../../fleet/src/kit.js';
import { G as R, check, order, joker, num, col, FIRST, think } from './rules.js';
import { LV, TIMER, SIZE, stateOf } from '../../shared/parlor/seats.js';
import { snd, rattle } from '../../shared/parlor/sfx.js';
let cur = null, D = null, sel = new Set(), sort = 'color', drag = null, ro = null, key = '', hw = null, waiting = false, tip = null; const CN = ['紅', '藍', '橘', '黑'];
const $ = s => cur.root().querySelector(s), my = () => cur.v.phase === 'play' && cur.v.turn === cur.v.you, was = () => cur.v.sets.flat();
const JOY = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 3l4.600 10.200L35.500 14.500l-8.200 7.400 2.300 10.900L20 27.300l-9.600 5.500 2.300-10.900L4.500 14.500l10.900-1.300z"/></svg>';
const tile = (t, x = '') => `<button type="button" class="tl c${col(t)} ${x} ${sel.has(t) ? 'sel' : ''}" data-t="${t}" aria-pressed="${sel.has(t)}" aria-label="${joker(t) ? '百搭' : CN[col(t)] + num(t)}">${joker(t) ? JOY : `<b>${num(t)}</b><i></i>`}</button>`;
const sorted = h => [...h].sort(sort === 'color' ? (a, b) => col(a) - col(b) || num(a) - num(b) : (a, b) => (joker(a) - joker(b)) || num(a) - num(b) || col(a) - col(b)).sort((a, b) => joker(a) - joker(b));
const reset = () => { D = { sets: cur.v.sets.map(s => [...s]), hand: [...cur.v.hand] }; sel.clear(); };
/** 把一張磚放進一組：找得到合法的位置就放，不行就排在最像的地方（紅框提醒） */
function insert(sets, i, t) {
  const s = sets[i]; for (let k = 0; k <= s.length; k++) { const x = [...s.slice(0, k), t, ...s.slice(k)]; if (check(x)) { sets[i] = x; return; } }
  if (check(s)) { for (let k = 1; k < s.length; k++) { const a = [...s.slice(0, k), t], b = s.slice(k), c = s.slice(0, k), d = [t, ...s.slice(k)]; if (check(a) && check(b)) { sets.splice(i, 1, a, b); return; } if (check(c) && check(d)) { sets.splice(i, 1, c, d); return; } } if (!joker(t)) for (let k = 0; k < s.length; k++) if (joker(s[k])) { const x = [...s]; x[k] = t; if (check(x)) { sets.splice(i, 1, x, [s[k]]); return; } } } sets[i] = order([...s, t]);
}
function take(ts) { for (const t of ts) { const h = D.hand.indexOf(t); if (h >= 0) { D.hand.splice(h, 1); continue; } const i = D.sets.findIndex(s => s.includes(t)); if (i < 0) continue; const s = D.sets[i], k = s.indexOf(t), c = check(s), a = s.slice(0, k), b = s.slice(k + 1); if (c && c.run && a.length && b.length) D.sets.splice(i, 1, a, b); else D.sets[i] = [...a, ...b]; } }
function move(ts, to, on) {
  if (!my()) { cur.toast(`等一下，現在輪到${cur.v.seats[cur.v.turn].name}`, 1500); return; } const w = was(); ts = [...ts].sort((a, b) => joker(a) - joker(b) || num(a) - num(b)); if (to === 'hand') { if (ts.some(t => w.includes(t))) { cur.toast('桌上的磚不能收回手上，只能重新排', 2200); cur.play('bad'); return; } }
  else if (!cur.v.melded[cur.v.you] && (ts.some(t => w.includes(t)) || (to !== 'new' && D.sets[to].some(t => w.includes(t))))) { cur.toast(`第一次要先用自己手上的磚湊滿 ${FIRST} 分，才能動桌上的`, 3000); cur.play('bad'); return; }
  const aim = typeof to === 'number' ? D.sets[to] : null; if (aim) ts = ts.filter(t => !aim.includes(t)); if (!ts.length) return; take(ts); if (to === 'hand') D.hand.push(...ts); else if (to === 'new') D.sets.push(order(ts)); else { const s0 = aim.slice(), jx = ts.length === 1 && on != null && joker(on) ? s0.map(x => (x === on ? ts[0] : x)) : null; if (jx && !joker(ts[0]) && check(jx)) D.sets.splice(D.sets.findIndex(s => s.includes(on)), 1, jx, [on]); else for (const t of ts) { let i = D.sets.findIndex(s => s.some(x => s0.includes(x)) && s.length && (check([...s, t]) || check([t, ...s]))); if (i < 0) i = D.sets.findIndex(s => s.some(x => s0.includes(x))); if (i < 0) D.sets.push([t]); else insert(D.sets, i, t); } }
  D.sets = D.sets.filter(s => s.length); sel.clear(); snd('tile'); draw();
}
const why = () => R.why(cur.v.sets, D.sets, cur.v.hand, cur.v.melded[cur.v.you]), dirty = () => D.hand.length !== cur.v.hand.length || JSON.stringify(D.sets) !== JSON.stringify(cur.v.sets);
/** 找最大的磚尺寸，讓整張桌面剛好放得下 */
function fit() { const b = $('.board'), r = $('.rack'); if (!b || !b.clientWidth) return; for (let s = 50; s >= (innerHeight < 360 ? 17 : 21); s--) { b.style.setProperty('--t', s + 'px'); if (b.scrollHeight <= b.clientHeight + 1 && b.scrollWidth <= b.clientWidth + 1) break; } const max = Math.min(innerHeight * (innerHeight < 520 ? 0.26 : 0.27), 190); for (let s = 50; s >= 28; s--) { r.style.setProperty('--t', s + 'px'); if (r.scrollHeight <= max) break; } }
function draw() {
  if (!cur) return; const v = cur.v, on = my(), old = new Set(was()), fresh = new Set(v.fresh); if (!D) reset();
  if (tip && tip.step !== v.step) tip = null; const opening = on && !v.melded[v.you], pts = opening ? D.sets.filter(x => !old.size || !x.some(t => old.has(t))).reduce((a, x) => a + (check(x) ? check(x).value : 0), 0) : 0;
  $('.board').innerHTML = (opening ? `<div class="cnt ${pts >= FIRST ? 'ok' : ''}"><small>第一次出牌</small><b>${pts}</b><i>／${FIRST} 分</i>${pts >= FIRST ? '<em>夠了！按「排好了，出牌」</em>' : '<em>同色連號或同號不同色，三張以上成一組</em>'}</div>` : '') + (D.sets.length ? D.sets.map((s, i) => `<div class="set ${on && !check(s) ? 'bad' : ''}" data-set="${i}">${s.map(t => tile(t, on && !old.has(t) ? 'mine' : !on && fresh.has(t) ? 'new' : '')).join('')}</div>`).join('') : `<p class="mt">${on ? `把手上的磚拖上來，湊滿 ${FIRST} 分就能開張` : '桌上還沒有磚'}</p>`) + (on && (sel.size || drag) ? '<button type="button" class="spot" data-new>放這裡成為新的一組</button>' : '');
  $('.rack').innerHTML = sorted(D.hand).map(t => tile(t, (t === v.got ? 'got ' : '') + (tip && tip.tiles.has(t) ? 'pop' : ''))).join(''); $('#one').hidden = !opening || dirty(); $('#ap').hidden = !(on && tip && !dirty()); const w = on ? why() : '', dr = on && dirty(); $('#ok').disabled = !on || (dr && !!w); $('#ok').textContent = !on ? '等待中' : dr ? '排好了，出牌' : v.pool ? '抽一張' : '跳過'; $('#un').disabled = !dr; $('#hi').disabled = !on || waiting; $('.say').textContent = v.phase === 'over' ? '' : on ? (dr ? w || '組合都成立，可以出牌' : v.melded[v.you] ? '該你了：排得出就出，不行就抽一張' : `該你了：第一次出牌要湊滿 ${FIRST} 分`) : told(v); $('.say').classList.toggle('er', on && dr && !!w); fit();
}
function told(v) { const e = v.ev, n = e && (e.i === v.you ? '你' : v.seats[e.i].name), t = `${v.seats[v.turn].name}在排磚…`; return e ? `${n}${e.k === 'put' ? `放下 ${e.c} 張` : e.k === 'draw' ? '抽了一張' : '跳過'}・${t}` : t; }
function finish() { if (!my()) return; if (!dirty()) { cur.hush(); cur.act({ a: 'draw', step: cur.v.step }); return; } const w = why(); if (w) { cur.toast(w, 2600); return; } cur.hush(); cur.act({ a: 'put', sets: D.sets, step: cur.v.step }); }
/** 提示：把這一手能出的磚在磚架上「跳起來」，玩家自己出；也可以按「幫我排上去」 */
function apply() { if (!tip || !my()) return; const now = new Set(tip.sets.flat()); D = { sets: tip.sets.map(s => [...s]), hand: cur.v.hand.filter(t => !now.has(t)) }; tip = null; sel.clear(); snd('tile'); cur.toast('排好了，按「排好了，出牌」', 2000); draw(); }
/** 一鍵開張：自動找出手上湊滿 30 分的組合直接出牌 */
function opening() { if (!my() || cur.v.melded[cur.v.you]) return; const r = think({ sets: cur.v.sets, hand: cur.v.hand, melded: false, level: 'hard', pool: cur.v.pool }); if (!r.sets) { cur.toast(`手上的磚還湊不到 ${FIRST} 分，先抽一張吧`, 2600); cur.play('bad'); return; } cur.hush(); tip = null; cur.act({ a: 'put', sets: r.sets, step: cur.v.step }); }
/** 提示：幫你排出這一手能放最多的排法 */
function hint() {
  if (!my() || waiting) return; const v = cur.v, q = { sets: v.sets, hand: v.hand, melded: v.melded[v.you], level: 'hard', pool: v.pool }, id = v.step, got = r => { waiting = false; if (!cur || cur.v.step !== id) return; if (!r.sets) { cur.toast(v.pool ? '目前沒有排得出來的組合，抽一張吧' : '目前沒有排得出來的組合', 2400); draw(); return; } const now = new Set(r.sets.flat()), pick = v.hand.filter(t => now.has(t)); reset(); tip = { step: v.step, sets: r.sets, tiles: new Set(pick) }; snd('tile'); cur.toast(`跳起來的 ${pick.length} 張可以出！自己拖上桌，或按「幫我排上去」`, 3200); draw(); };
  waiting = true; $('#hi').disabled = true; if (typeof Worker === 'undefined' || !__WORKER__) { got(think(q)); return; } if (!hw) hw = new Worker(__WORKER__); hw.onmessage = e => got(e.data.r); hw.onerror = () => { hw = null; got(think(q)); }; hw.postMessage({ key: 'hint', payload: q });
}
function tapTile(t) { const i = D.sets.findIndex(s => s.includes(t)); if (sel.size && !sel.has(t) && i >= 0 && my()) { move([...sel], i, t); return; } if (i >= 0 && !my()) return; if (sel.has(t)) sel.delete(t); else sel.add(t); snd('tile', { v: 0.4 }); draw(); }
function down(e) {
  const el = e.target.closest('.tl'); if (e.button || !el) return; const t = +el.dataset.t; drag = null; const x = e.clientX, y = e.clientY; let g = null; const ok = my(), box = el.getBoundingClientRect();
  const mv = m => { if (!g) { if (!ok || Math.hypot(m.clientX - x, m.clientY - y) < 7) return; const ts = sel.has(t) ? [...sel] : [t]; sel = new Set(ts); drag = ts; g = document.createElement('div'); g.className = 'ghost'; g.style.setProperty('--t', Math.max(38, box.width) + 'px'); g.innerHTML = order(ts).map(k => tile(k)).join(''); document.body.append(g); if (!$('.spot')) $('.board').insertAdjacentHTML('beforeend', '<button type="button" class="spot" data-new>放這裡成為新的一組</button>'); cur.root().querySelectorAll('.tl').forEach(k => k.classList.toggle('lift', ts.includes(+k.dataset.t))); } g.style.transform = `translate(${m.clientX}px,${m.clientY}px) translate(-50%,-85%)`; const at = aim(m); cur.root().querySelectorAll('.over').forEach(k => k.classList.remove('over')); if (at.el) at.el.classList.add('over'); };
  const up = m => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (g) g.remove(); const ts = drag; drag = null; if (!cur) return; if (!ts) { if (m.type === 'pointerup') tapTile(t); return; } const at = aim(m); if (m.type === 'pointercancel' || at.to == null || my() === false) { sel.clear(); draw(); return; } if (at.to === 'hand' && ts.every(k => D.hand.includes(k))) { sel.clear(); draw(); return; } move(ts, at.to, at.on); sel.clear(); draw(); };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
/** 手指下面是哪裡：組合、空桌面、磚架。靠近組合邊緣也算 */
function aim(e) { const p = document.elementFromPoint(e.clientX, e.clientY); if (!p) return {}; const s = p.closest('[data-set]'); if (s) { const o = p.closest('.tl'); return { to: +s.dataset.set, el: s, on: o ? +o.dataset.t : null }; } if (p.closest('.rk')) return { to: 'hand', el: $('.rk') }; if (p.closest('.board')) { let b = null, d = 16; $('.board').querySelectorAll('[data-set]').forEach(k => { const r = k.getBoundingClientRect(), q = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (q < d) { d = q; b = k; } }); return b && !p.closest('.spot') ? { to: +b.dataset.set, el: b } : { to: 'new', el: $('.spot') || $('.board') }; } return {}; }
const G = {
  ...R, name: '數字拼磚', verb: '玩', title: '<span>數字拼磚</span>', color: '#1f6f63', tag: '同色連號、同號不同色，三張以上就成一組。桌上的組合全部可以拆開重拼，最先把手上的磚出完的人贏！', friends: '2～4 個人一起玩，不夠的位子由電腦補。有人斷線電腦會先接手，回來就交還。', friendTitle: '跟家人朋友一起玩',
  hi: n => `${n}，選好人數就能洗磚。`, goText: '洗磚開始', art: '<img class="art" src="hero.webp" width="840" height="470" alt="磨石子桌面上排好的數字磚">',
  how: ['每人 14 張。三張以上同色連號（紅 4、5、6），或三、四張同號不同色（紅 7、藍 7、黑 7）就是一組。', `第一次出牌，要只用手上的磚湊滿 ${FIRST} 分（照數字加總）。`, '之後桌上所有組合都能拆開、搬動、重拼，只要最後每一組都成立就行。', '星星是百搭，可以當任何一張；拿真的那張磚去換，就能把百搭用到別組。', '出不了就抽一張，換下一個人。', '最先出完的人贏，其他人照剩下的數字扣分（百搭扣 30）。磚抽完又都出不了時，剩最少分的人贏。'],
  defaults: { size: 4, level: 'normal', timer: 90 }, options: [SIZE(2, 4), TIMER('每次限時', [0, 60, 90, 120]), { k: 'level', label: '電腦實力', opts: LV }],
  solo: { title: '跟電腦玩', go: '洗磚開始', options: [SIZE(2, 4), { k: 'level', label: '電腦實力', opts: LV }], seats: n => [{ uid: 'me', name: n }] }, soloDefaults: { size: 3, level: 'normal', timer: 0 },
  began: v => v.phase === 'play' && v.n < 2,
  open(c) {
    cur = c; D = null; key = ''; waiting = false; tip = null; sel.clear(); c.root().innerHTML = '<div class="ppls"></div><div class="board"></div><p class="say" role="status"></p><div class="rk"><div class="rack"></div></div><div class="tools"><button class="btn alt" id="so" type="button">依數字排</button><button class="btn alt" id="hi" type="button">提示</button><button class="btn alt" id="ap" type="button" hidden>幫我排上去</button><button class="btn hot" id="one" type="button" hidden>一鍵出牌湊滿 ' + FIRST + ' 分</button><button class="btn alt" id="un" type="button">復原</button><button class="btn" id="ok" type="button">抽一張</button></div>';
    $('#ok').onclick = finish; $('#hi').onclick = hint; $('#ap').onclick = apply; $('#one').onclick = opening; $('#un').onclick = () => { reset(); snd('tile'); draw(); }; $('#so').onclick = () => { sort = sort === 'color' ? 'num' : 'color'; $('#so').textContent = sort === 'color' ? '依數字排' : '依顏色排'; snd('tile', { v: 0.5 }); draw(); };
    c.root().addEventListener('pointerdown', down); c.root().addEventListener('click', e => { if (e.detail === 0 && e.target.closest('.tl')) { tapTile(+e.target.closest('.tl').dataset.t); return; } if (e.target.closest('.tl')) return; if (!sel.size) return; const s = e.target.closest('[data-set]'); if (s) move([...sel], +s.dataset.set); else if (e.target.closest('[data-new]')) move([...sel], 'new'); else if (e.target.closest('.rk') && [...sel].some(t => !D.hand.includes(t))) move([...sel], 'hand'); });
    let w = 0, told = false; ro = new ResizeObserver(() => { const k = innerWidth * 1e4 + innerHeight; if (k !== w) { w = k; if (!told && innerHeight < 480 && innerWidth > innerHeight) { told = true; c.toast('把手機轉直，磚會比較大、比較好排', 3600); } if (D) fit(); } }); ro.observe(c.root());
  },
  close() { if (ro) ro.disconnect(); ro = null; cur = null; D = null; drag = null; document.querySelectorAll('.ghost').forEach(g => g.remove()); },
  info: v => `數字拼磚<small>累計 ${v.score[v.you] > 0 ? '+' : ''}${v.score[v.you]} 分・還有 ${v.pool} 張可抽</small>`,
  paint(v, p, c) {
    const k = `${v.gid}-${v.step}`; if (k !== key) { key = k; const keep = p && p.turn !== v.you && v.turn !== v.you ? new Set(sel) : null; reset(); if (keep) sel = new Set([...keep].filter(t => D.hand.includes(t))); if (!p) rattle('tile', 900, 22); else if (v.ev && v.ev.i !== v.you) { if (v.ev.k === 'put') rattle('tile', 60 * v.ev.c, v.ev.c); else snd('tile', { v: 0.5 }); } else if (v.ev) snd('tile'); }
    $('.ppls').innerHTML = v.seats.map((s, i) => `<div class="ps ${v.phase === 'play' && v.turn === i ? 'on' : ''}"><span class="em lf">${v.left[i]}</span><b>${esc(s.name)}</b><small>${stateOf(v, i, '排磚中…') || (v.melded[i] ? `累計 ${v.score[i]}` : '還沒開張')}</small></div>`).join(''); if (!drag) draw();
    if (my()) c.turn({ title: '該你了！', sub: v.melded[v.you] ? '拖磚到桌上，或抽一張' : `第一次出牌要湊滿 ${FIRST} 分`, color: '#1f6f63', key: k, ms: 900 }); else c.hush();
  },
  result(v) {
    const w = v.win, me = w.s === v.you, o = v.seats.map((_, i) => i).sort((a, b) => w.d[b] - w.d[a]); return { title: me ? '你贏了！' : `${esc(v.seats[w.s].name)}獲勝`, html: `<p>${w.out ? '手上的磚全部出完了。' : '磚抽完了，剩下的分數最少。'}</p><table class="sc"><tr><th>玩家</th><th>剩幾張</th><th>輸贏</th><th>累計</th></tr>${o.map(i => `<tr class="${i === v.you ? 'w' : ''}"><td>${esc(v.seats[i].name)}</td><td>${w.left[i]}</td><td>${w.d[i] > 0 ? '+' : ''}${w.d[i]}</td><td>${v.score[i] > 0 ? '+' : ''}${v.score[i]}</td></tr>`).join('')}</table>`, brief: me ? '出完全部的磚' : `剩 ${w.left[v.you]} 張`, won: me, snd: me ? 'win' : 'lose', wait: 1400, peek: '看桌面' };
  },
};
mount(G);
