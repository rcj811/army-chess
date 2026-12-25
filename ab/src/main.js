// 1A2B 猜數字（中文站）
import { mount, esc } from '../../fleet/src/kit.js';
import { G as R, random, today } from './rules.js';
import { LOOT, stars, lootOf } from './loot.js';
import { Safe } from './scene.js';
import { LV, TIMER, stateOf } from '../../shared/parlor/seats.js';
let cur = null, safe = null, sig = '', D = [], typing = false, note = false, marks = {}, mk = '', tm = 0, sent = -1;
const rd = (k, d) => { try { return JSON.parse(localStorage.getItem('ab_' + k)) ?? d; } catch { return d; } }, wr = (k, v) => { try { localStorage.setItem('ab_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } }, STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.800l3.100 6.700 7.300.9-5.400 5 1.400 7.200L12 18l-6.400 3.600L7 14.400l-5.400-5 7.300-.9z"/></svg>', star = n => `<span class="st" role="img" aria-label="${n} 顆星">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">${STAR}</i>`).join('')}</span>`;
let got = null;
/** 這一局開出什麼；贏的人收進寶物櫃（一局只算一次） */
function prize(v) { const w = v.win.s[0], t = v.win.tries[w], n = stars(v.n, v.mode === 'race' ? Math.ceil(v.log.length / 1.6) : t); return { k: lootOf(v.gid, n), n }; }
function collect(v) {
  if (rd('lastWin', 0) === v.gid) return; wr('lastWin', v.gid); const me = v.win.s.includes(v.you), z = prize(v), S = rd('streak', { n: 0, top: 0 }); got = { gid: v.gid, first: false }; if (me) { const B = rd('loot', {}); got.first = !B[z.k]; B[z.k] = (B[z.k] || 0) + 1; wr('loot', B); }
  if (v.mode !== 'self') { S.n = me ? S.n + 1 : 0; S.top = Math.max(S.top, S.n); wr('streak', S); got.streak = S.n; } if (v.day) { const d = rd('daily', { day: '', n: 0, run: 0 }); const y = new Date(Date.parse(v.day) - 864e5).toISOString().slice(0, 10), same = d.day === v.day, by = same ? d.by || (d.n ? { 4: d.n } : {}) : {}; if (!by[v.n]) by[v.n] = v.log.length; wr('daily', { day: v.day, by, run: same ? d.run : d.day === y ? d.run + 1 : 1 }); }
}
function cabinet() { const B = rd('loot', {}), n = LOOT.filter(x => B[x[0]]).length, d = rd('daily', { day: '', run: 0 }), S = rd('streak', { n: 0, top: 0 }); return `<div class="cab"><h2>寶物櫃 <small>${n} / ${LOOT.length}</small></h2><ul>${LOOT.map(([k, t]) => `<li class="${B[k] ? '' : 'no'}"><img src="loot/${k}.webp" width="72" height="72" alt=""><b>${B[k] ? t : '？？？'}</b>${B[k] > 1 ? `<i>×${B[k]}</i>` : ''}</li>`).join('')}</ul><p>${d.day === today() ? `今日挑戰完成：${Object.entries(d.by || { 4: d.n }).map(([n, t]) => `${n} 位數 ${t} 次`).join('、')}${d.run > 1 ? `，連續 ${d.run} 天` : ''}` : '今天的每日挑戰還沒開'}${S.top > 1 ? `・最高 ${S.top} 連勝` : ''}</p></div>`; }
const MODE = { self: '自己猜', duel: '兩人互猜', race: '輪流搶猜' }, DIG = { k: 'n4', label: '幾位數', opts: [[3, '3 位'], [4, '4 位'], [5, '5 位']] }, best = n => { try { return +localStorage.getItem('ab_best' + n) || 0; } catch { return 0; } };
const $ = s => cur.root().querySelector(s), my = v => v.phase === 'play' && (v.stage === 'set' ? !v.ready[v.you] && v.mode === 'duel' : v.turn === v.you), free = () => my(cur.v) && sent !== cur.v.step, full = () => D.filter(x => x != null).length === cur.v.n, str = () => D.join('');
const ab = (a, b) => `<span class="r"><i class="a">${a}A</i><i class="b">${b}B</i></span>`, row = (l, who) => `<li>${who ? `<em>${who}</em>` : ''}<b>${[...l.d].map(x => `<span>${x}</span>`).join('')}</b>${ab(l.a, l.b)}</li>`;
function show() { const v = cur.v, i = D.findIndex(x => x == null); safe.dial(Array.from({ length: v.n }, (_, k) => D[k] ?? 10)); safe.focus(free() ? i : -1); }
function pad() {
  const v = cur.v, on = free(), set = v.stage === 'set', used = new Set(typing ? D.filter(x => x != null) : []); $('.keys').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(k => `<button type="button" data-d="${k}" class="${used.has(k) ? 'use' : ''} ${marks[k] === 1 ? 'yes' : marks[k] === 2 ? 'no' : ''}" aria-label="${k}${marks[k] === 1 ? '，標記有' : marks[k] === 2 ? '，標記沒有' : ''}">${k}</button>`).join('');
  $('.keys').classList.toggle('off', !on && !note); $('.keys').classList.toggle('nt', note); $('#nt').setAttribute('aria-pressed', note); $('#nt').textContent = note ? '標好了' : '標記'; $('#nt').hidden = set; $('#rd').hidden = !set || !on; $('#bk').disabled = !on || !used.size; const ok = $('#ok'); ok.disabled = !on || !typing || !full(); ok.textContent = set ? (on ? '鎖上密碼' : '等對方') : on ? (typing && full() ? `猜 ${str()}` : '猜！') : '等待中';
}
function start() { if (typing) return; typing = true; D = Array(cur.v.n).fill(null); safe.lamps(0, 0); }
function key(k) {
  const v = cur.v; if (note) { marks[k] = ((marks[k] || 0) + 1) % 3; cur.play('tap'); pad(); return; } if (!free()) { if (v.phase === 'play' && v.stage === 'guess' && v.turn !== v.you) cur.toast(`等一下，現在輪到${v.seats[v.turn].name}`, 1500); return; } start(); cur.hush();
  const at = D.indexOf(k); if (at >= 0) D[at] = null; else { const i = D.findIndex(x => x == null); if (i < 0) { cur.toast(`${v.n} 個數字都選好了，點滾輪或再點一次數字可以拿掉`, 2200); return; } D[i] = k; } cur.play('tap'); show(); pad();
}
function back() { if (!typing) return; let i = D.length - 1; while (i >= 0 && D[i] == null) i--; if (i >= 0) { D[i] = null; show(); pad(); } }
/** 清除：選好的數字全部清空 */
function wipe() { if (!typing || !free()) return; D = Array(cur.v.n).fill(null); cur.play('tap'); show(); pad(); }
function send() {
  const v = cur.v; if (!free() || !typing || !full()) return; const d = str(); if (v.stage === 'guess' && v.log.some(l => l.d === d && (v.mode !== 'duel' || l.s === v.you))) { cur.toast('這組已經猜過了，換一組吧', 2000); cur.play('bad'); return; } sent = v.step; safe.focus(-1); cur.act({ a: v.stage === 'set' ? 'set' : 'guess', d, step: v.step }); if (cur) pad();
}
const onKey = e => { if (!cur || e.target.matches('input') || !document.getElementById('dlg').hidden || !document.getElementById('over').hidden) return; if (/^\d$/.test(e.key)) key(+e.key); else if (e.key === 'Backspace') back(); else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') send(); };
function logs(v) {
  const nm = i => (i === v.you ? '你' : esc(v.seats[i].name)), L = [...v.log].reverse(), none = t => `<li class="z">${t}</li>`; if (v.mode === 'duel') { const o = 1 - v.you, a = L.filter(l => l.s === v.you), b = L.filter(l => l.s === o); return `<section><h3>你猜的<small>${a.length} 次</small></h3><ol>${a.map(l => row(l)).join('') || none('還沒猜')}</ol></section><section><h3><span>${nm(o)}猜你</span><small>${v.mine ? `密碼 ${v.mine}` : ''}</small></h3><ol>${b.map(l => row(l)).join('') || none('還沒猜')}</ol></section>`; }
  return `<section class="one"><h3>${v.mode === 'self' ? '猜過的' : '大家猜過的'}<small>${v.log.length} 次${v.mode === 'self' && best(v.n) ? `・最佳 ${best(v.n)} 次` : ''}</small></h3><ol>${L.map(l => row(l, v.mode === 'race' ? nm(l.s) : '')).join('') || none('猜出來的結果會列在這裡')}</ol></section>`;
}
function told(v) {
  const nm = i => esc(v.seats[i].name); if (v.phase === 'over') return ''; if (v.stage === 'set') return v.ready[v.you] ? `等${nm(1 - v.you)}設定密碼…` : `<b>設密碼</b><span>選 ${v.n} 個不重複的數字給對方猜</span>`;
  if (v.turn !== v.you) return `${nm(v.turn)}推理中…`; return `<b>該你了！</b><span>${v.last ? '對方已經猜中，這是最後機會！' : v.log.length ? '看上面的結果再猜一組' : `猜 ${v.n} 個不重複的數字`}</span>`;
}
const G = {
  ...R, extra: cabinet, art: '<img class="art" src="hero.webp" width="840" height="470" alt="保險箱和前面的寶物">', name: '1A2B 猜數字', verb: '玩', title: '<span>1A2B</span>', color: '#234b5c', tag: '保險箱上了密碼鎖，四個數字都不重複。綠燈亮代表位置也對，黃燈亮代表數字對、位置不對。推理出密碼，把門打開！', friends: '兩個人互猜對方的密碼，或 2～6 個人輪流搶開同一個保險箱。有人斷線電腦會先接手，回來就交還。', friendTitle: '跟朋友一起玩',
  hi: n => `${n}，選好玩法就能開鎖。`, goText: '開始',
  how: ['密碼是幾個<strong>不重複</strong>的數字，0 可以放在開頭。', '每猜一次會告訴你幾 A 幾 B：A（綠燈）是數字和位置都對，B（黃燈）是有這個數字但位置不對。', '例如密碼 1234，猜 1325：1 的位置對、2 和 3 位置不對，就是 1A2B。', '兩人互猜：各自設密碼，先猜中的人贏；先猜的人猜中時，另一個人還有最後一次機會。', '輪流搶猜：大家猜同一組密碼，每個人的結果都看得到，誰猜中誰贏。', '按「標記」再點數字，可以標「一定有」或「一定沒有」。', '猜得越少，星星越多，開出的寶物越稀有。八種寶物都能收進你的寶物櫃。', '每日挑戰：3、4、5 位數每天各有一組新密碼，全站玩家都一樣，跟朋友比誰猜得少。'],
  defaults: { mode: 'duel', n4: 4, size: 2, level: 'normal', timer: 60 }, options: [{ k: 'mode', label: '玩法', opts: [['duel', '兩人互猜'], ['race', '輪流搶猜']] }, DIG, { k: 'size', label: '搶猜人數（不夠電腦補）', opts: [[2, '2 人'], [3, '3 人'], [4, '4 人'], [6, '6 人']] }, TIMER('每次限時', [0, 30, 60, 90]), { k: 'level', label: '電腦實力', opts: LV }],
  ready: (ms, c) => (c.mode === 'duel' && ms.length > 2 ? '互猜只能兩個人，請改選輪流搶猜' : ''),
  solo: { title: '一個人玩', go: '開始猜', options: [{ k: 'mode', label: '玩法', opts: [['daily', '每日挑戰'], ['self', '自己猜'], ['duel', '跟電腦互猜'], ['race', '跟電腦搶猜']] }, DIG, { k: 'level', label: '電腦實力', opts: LV }], seats: n => [{ uid: 'me', name: n }] }, soloDefaults: { mode: 'daily', n4: 4, size: 3, level: 'normal', timer: 0 },
  began: v => v.phase === 'play' && v.log.length < 2,
  open(c) {
    cur = c; sig = ''; c.root().innerHTML = '<div class="ppls"></div><div class="bd"><div class="c3"></div></div><p class="say turn" role="status"></p><div class="logs"></div><div class="pd"><div class="keys"></div><div class="tools"><button class="btn alt" id="nt" type="button">標記</button><button class="btn alt" id="rd" type="button">幫我選</button><button class="btn alt" id="bk" type="button">清除</button><button class="btn" id="ok" type="button">猜！</button></div></div>';
    c.root().addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) key(+b.dataset.d); }); $('#nt').onclick = () => { note = !note; pad(); if (note) c.toast('點數字：一下是「有」，兩下是「沒有」，三下清掉', 2600); }; $('#bk').onclick = wipe; $('#ok').onclick = send; $('#rd').onclick = () => { if (!free()) return; start(); D = [...random(c.v.n)].map(Number); show(); pad(); }; addEventListener('keydown', onKey);
  },
  close() { clearTimeout(tm); removeEventListener('keydown', onKey); if (safe) safe.stop(); safe = null; cur = null; note = false; },
  info: v => `1A2B<small>${v.day ? '每日挑戰' : MODE[v.mode]}・${v.n} 位數${v.mode === 'self' ? '' : `・贏過 ${v.wins[v.you]} 局`}</small>`,
  paint(v, p, c) {
    const fresh = !p, k = String(v.n); if (sig !== k) { sig = k; if (safe) safe.stop(); safe = new Safe($('.c3'), v.n, i => { if (!cur || !free() || !typing || D[i] == null) return; D[i] = null; show(); pad(); }); } if (mk !== String(v.gid)) { mk = String(v.gid); marks = {}; note = false; } clearTimeout(tm);
    if (fresh) { sent = -1; typing = false; D = []; safe.shut(); safe.lamps(0, 0); const l = v.log.at(-1); safe.dial(l ? [...l.d].map(Number) : Array(v.n).fill(10)); if (l) safe.lamps(l.a, l.b); }
    const row = $('.ppls'); row.hidden = v.mode === 'self'; row.innerHTML = v.mode === 'self' ? '' : v.seats.map((s, i) => `<div class="ps ${v.phase === 'play' && v.stage === 'guess' && v.turn === i ? 'on' : ''}"><b>${esc(s.name)}</b><small>${v.stage === 'set' ? (v.ready[i] ? '密碼設好了' : '設密碼中…') : stateOf(v, i, '推理中…') || `猜了 ${v.log.filter(l => l.s === i).length} 次`}</small></div>`).join('');
    const add = p && v.log.length > p.log.length, l = v.log.at(-1); let ms = 0; if (p && p.stage === 'set' && v.stage === 'guess') { typing = false; D = []; safe.dial(Array(v.n).fill(10)); safe.shake(); }
    if (add) { typing = false; D = []; const own = l.s === v.you; safe.lamps(0, 0); const t = own ? 60 : safe.dial([...l.d].map(Number), { turns: 1, ms: 620 }); if (own) safe.dial([...l.d].map(Number)); safe.focus(-1); safe.lamps(l.a, l.b, t + 80); ms = t + 120 + (l.a + l.b) * 120; if (l.a < v.n) tm = setTimeout(() => { if (safe) safe.shake(); }, ms); }
    if (v.phase === 'over') { safe.load(prize(v).k); if (add) collect(v); } if (v.phase === 'over' && add) tm = setTimeout(() => { if (safe) { safe.open(); c.play('good'); } }, ms + 250); if (v.phase === 'over' && v.mode === 'self') { const n = v.log.length, o = best(v.n); if (!o || n < o) try { localStorage.setItem('ab_best' + v.n, n); } catch { /* 無痕 */ } }
    const L = $('.logs'), key = v.log.length + '-' + v.mine + v.gid; if (L.dataset.k !== key) { L.dataset.k = key; L.innerHTML = logs(v); if (add) { const f = L.querySelectorAll('section')[v.mode === 'duel' && l.s !== v.you ? 1 : 0].querySelector('li'); f.classList.add('new'); f.style.animationDelay = ms + 'ms'; } }
    const say = $('.say'), me = my(v) && sent !== v.step; say.innerHTML = told(v); say.classList.toggle('me', me); if (me && (!p || p.turn !== v.turn || p.stage !== v.stage || (add && v.mode === 'self')) && v.mode !== 'self') { c.play('turn'); try { if (navigator.vibrate && !document.hidden) navigator.vibrate([60, 60, 120]); } catch { /* 不支援震動 */ } } if (me && !typing) safe.focus(0); pad();
  },
  result(v) {
    const w = v.win.s, me = w.includes(v.you), n = v.log.length, z = prize(v), S = got && got.gid === v.gid ? got : {}, nm = LOOT.find(x => x[0] === z.k)[1], top = `<div class="pz"><img src="loot/${z.k}.webp" width="110" height="110" alt=""><div>${star(z.n)}<b>${me ? '開出' : '寶物是'}${nm}</b>${me && S.first ? '<em>第一次收集到！</em>' : ''}${me && S.streak > 1 ? `<em>${S.streak} 連勝！</em>` : ''}</div></div>`, o = { wait: 4300, peek: '看紀錄', snd: me ? 'win' : 'lose', won: me }; if (v.mode === 'self') return { ...o, title: '開鎖成功！', html: `${top}<p>密碼是 <strong>${v.sec[0]}</strong>，你猜了 <strong>${n}</strong> 次。${n <= best(v.n) ? `這是你 ${v.n} 位數的最佳紀錄！` : `你的最佳紀錄是 ${best(v.n)} 次。`}</p>`, brief: `${v.day ? '每日挑戰' : `${v.n} 位數`}猜 ${n} 次` };
    const T = `<table class="sc"><tr><th>玩家</th>${v.mode === 'duel' ? '<th>密碼</th>' : ''}<th>猜了</th><th>贏過</th></tr>${v.seats.map((s, i) => `<tr class="${i === v.you ? 'w' : ''}"><td>${esc(s.name)}</td>${v.mode === 'duel' ? `<td>${v.sec[i]}</td>` : ''}<td>${v.win.tries[i]} 次</td><td>${v.wins[i]} 局</td></tr>`).join('')}</table>`; return { ...o, won: w.length > 1 ? undefined : me, title: w.length > 1 ? '同時猜中，平手！' : me ? '你開鎖了！' : `${esc(v.seats[w[0]].name)}開鎖了`, html: top + (v.mode === 'race' ? `<p>密碼是 <strong>${v.sec[0]}</strong>，總共猜了 ${n} 次。</p>` : '') + T, brief: `${v.n} 位數${MODE[v.mode]}` };
  },
};
mount(G);
