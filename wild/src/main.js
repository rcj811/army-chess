// 變色大戰：畫面與流程。整張桌子的顏色＝現在要出的顏色
import { COLORS, WILD, W4, D2, REV, SKIP, isWild, col, val, cardName } from './cards.js';
import { info } from './cards.info.js';
import { whyNot, RULES, PRESETS, DEFAULT_CFG, ranking } from './game.js';
import { aiAct, LEVELS } from './ai.js';
import { Host } from './host.js';
import { Room } from './room.js';
import { SETS, atlas, at, preview } from './faces.js';
import { Fx } from './fx.js';
import * as A from './audio.js';
import { fbTransport, localTransport } from '../../mahjong/src/transport.js';
import { currentUser, googleSignIn } from '../../src/net.js';
import { joinClub } from '../../shared/club-gate-game.js';

const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev';
// 桌遊俱樂部：來客數限制、對局紀錄、意見回饋、錯誤回報（後台看得到）
const club = joinClub('wild', VERSION, { back: '../' });
const $ = id => document.getElementById(id), all = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('wild_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('wild_' + k, JSON.stringify(v)); } catch { /* 無痕模式 */ } },
  del(k) { try { localStorage.removeItem('wild_' + k); } catch { /* 無痕模式 */ } },
};
const params = new URLSearchParams(location.search), LOCAL = params.get('net') === 'local';
function toast(t, ms = 2600) { const e = document.createElement('div'); e.textContent = t; $('toasts').append(e); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => e.remove(), ms); }

// 十二位高學歷角色（scripts/wild-people.mjs 拍的大頭照）：代號、身分、電腦的名字
const ZOD = [['phd', '博士', '林博士'], ['master', '碩士', '陳碩士'], ['bachelor', '學士', '小米學士'], ['prof', '教授', '方教授'], ['acad', '院士', '白院士'], ['zhuang', '狀元', '文狀元'], ['doctor', '醫師', '許醫師'], ['lawyer', '律師', '高律師'], ['sci', '科學家', '阿電博士'], ['astro', '天文學家', '星野老師'], ['scholar', '夫子', '青衫夫子'], ['math', '數學家', '派老師']];
const pic = (z, m = '') => `img/${ZOD.some(x => x[0] === z) ? z : 'phd'}${m && '-' + m}.webp`;

// ---------- 暱稱與邀請連結（跟大廳同一個網站，網址不帶任何憑證） ----------
let invite = null, nick = store.get('nick', '');
try { const c = JSON.parse(localStorage.getItem('club_nick') || 'null'); if (c) nick = c; } catch { /* 沒有 */ }
{
  const m = location.hash.match(/club=([\w-]+)/), p = location.hash.match(/(?:^#|&)pw=([^&]*)/), code = params.get('room');
  if (m) try { let b = m[1].replace(/-/g, '+').replace(/_/g, '/'); b += '==='.slice((b.length + 3) % 4); const d = JSON.parse(decodeURIComponent(escape(atob(b)))); if (d.n) nick = String(d.n).slice(0, 12); } catch { /* 格式不對 */ }
  if (code) invite = { code, pw: p ? decodeURIComponent(p[1]) : '' };
  if (!invite) try { invite = JSON.parse(sessionStorage.getItem('wild_invite') || 'null'); sessionStorage.removeItem('wild_invite'); } catch { /* 無法存取 */ }
  if (m || p || code) { const q = new URLSearchParams(location.search); q.delete('room'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); }
}
nick = String(nick || '玩家' + Math.floor(100 + Math.random() * 900)).slice(0, 12); store.set('nick', nick);
const pref = { z: ZOD[Math.floor(Math.random() * 12)][0], set: 'pop', solo: { ...DEFAULT_CFG }, room: { ...DEFAULT_CFG }, snd: { sfx: true, voice: true, music: true }, tips: true, one: false, hint: false, ...store.get('pref', {}) };
if (!ZOD.some(x => x[0] === pref.z)) pref.z = 'phd'; if (!SETS[pref.set]) pref.set = 'pop'; const save = () => store.set('pref', pref); Object.assign(A.set, pref.snd); save();

// ---------- 畫面尺寸 ----------
const stage = $('stage'), rootCss = document.documentElement.style, fx = new Fx($('fx')); let W = 0, H = 0, hw = 100, sw = 80, inGame = false, view = null;
async function skin() {
  const S = SETS[pref.set]; S.c.forEach((c, i) => rootCss.setProperty('--c' + i, c)); if (shownColor != null) tint(shownColor);
  const set = pref.set, u = await atlas(set); if (set === pref.set) rootCss.setProperty('--atlas', `url("${u}")`);
}
const tall = () => H > W * 1.05;
function layout() {
  W = innerWidth; H = innerHeight; const p = tall(); stage.style.setProperty('--pw', Math.round(p ? Math.min(W * 0.2, H * 0.115) : Math.min(H * 0.17, W * 0.11)) + 'px'); const low = !p && H < 520; stage.classList.toggle('low', low); stage.style.setProperty('--cy', (p ? 43 : low ? 38 : 43) + '%');
  const n = view ? view.n : 4; stage.style.setProperty('--sw', Math.round(p ? Math.min(W * (n > 6 ? 0.125 : n > 4 ? 0.15 : 0.18), 92) : Math.min(H * (low ? 0.145 : n > 6 ? 0.115 : 0.13), 104)) + 'px'); sw = parseFloat(stage.style.getPropertyValue('--sw'));
  fx.size(W, H); if (view) { seats(); hand(); }
}
addEventListener('resize', () => inGame && layout());
const mid = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; };
const seatEl = s => document.querySelector(`.seat[data-s="${s}"]`);
const seatPos = s => (s === view.you ? { x: W / 2, y: H - 70, w: hw } : mid(seatEl(s).querySelector('.face')));
const pos = k => { const [x, y] = at(k); return `${x / 13 * 100}% ${y / 3 * 100}%`; };
const cardHTML = (k, c = '') => `<i class="cd ${c}" style="background-position:${pos(k)}"></i>`;

// ---------- 桌面顏色 ----------
let shownColor = null;
const SHAPE = ['<circle r="80"/>', '<path d="M0-88 86 70-86 70Z"/>', '<rect x="-72" y="-72" width="144" height="144"/>', '<path d="M0-98 80 0 0 98-80 0Z"/>'];
function tint(c) { const S = SETS[pref.set]; for (const k of ['c', 'l', 'd']) rootCss.setProperty('--' + k, S[k][c]); shownColor = c; const r = $('ring').querySelector('.shape'); if (r) r.innerHTML = SHAPE[c]; }
// 變色：新顏色從牌堆往外淹過整張桌子
function flood(c) {
  if (c === shownColor) return; const S = SETS[pref.set], w = $('wave'), p = mid($('pile')), R = Math.hypot(W, H);
  w.getAnimations().forEach(a => a.cancel()); for (const k of ['c', 'd']) w.style.setProperty('--' + k, S[k][c]);
  const a = w.animate([{ clipPath: `circle(0px at ${p.x}px ${p.y}px)` }, { clipPath: `circle(${R}px at ${p.x}px ${p.y}px)` }], { duration: 520, easing: 'cubic-bezier(.3,.1,.3,1)' });
  shownColor = c; a.onfinish = () => tint(c);
}
function ring() {
  const arrows = [0, 1, 2, 3].map(i => { const a = i * 90, r = v => v * Math.PI / 180, P = t => `${Math.cos(r(t)) * 92} ${Math.sin(r(t)) * 92}`; return `<path class="a" d="M${P(a + 12)}A92 92 0 0 1 ${P(a + 74)}"/><path class="a" transform="rotate(${a + 76}) translate(92 0)" d="M-9-11 0 2 9-11"/>`; }).join('');
  $('ring').innerHTML = `<g class="shape"></g><g class="flip"><g class="spin">${arrows}</g></g>`;
}

// ---------- 牌局來源：單機 host 或線上 room ----------
let host = null, room = null, pw = '', lastEv = 0, sel = null, sent = '', deadline = 0, total = 1, hint = null, shownEnd = '', armed = false, tl = 0, pile = [], timers = new Set();
const send = a => { if (room) room.act(a); else if (host) host.action(0, a); };
const stepKey = () => view.gid + view.step;
const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); if (view) f(); }, ms); timers.add(t); };
function fillSeats(hs, cfg) {
  const used = new Set(hs.map(h => h.z)), bag = ZOD.filter(x => !used.has(x[0])).sort(() => Math.random() - 0.5), s = hs.map(h => ({ ...h }));
  while (s.length < cfg.n) { const b = bag.pop(); s.push({ ai: true, name: b[2], z: b[0], level: cfg.level }); }
  if (room) s.sort(() => Math.random() - 0.5); return s;
}
function solo(cfg) {
  stopAll(); host = new Host({ send: (st, vs) => { store.set('solo', st); if (vs.me) onView(JSON.parse(JSON.stringify(vs.me))); } }); enter();
  if (cfg) { const c = { ...DEFAULT_CFG, ...cfg, timer: 0 }; host.start(c, fillSeats([{ uid: 'me', name: nick, z: pref.z }], c)); return; }
  const st = store.get('solo', null), s = st.seats.find(x => x.uid === 'me'); Object.assign(s, { off: false, z: pref.z, name: nick }); if (s.auto !== 1) s.auto = 0; host.load(st);
}
function stopAll() { if (host) { host.stop(); host = null; } timers.forEach(clearTimeout); timers.clear(); view = null; lastEv = 0; shownEnd = ''; sent = ''; sel = null; hint = null; armed = false; tl = 0; $('fly').innerHTML = ''; $('shouts').innerHTML = ''; $('hand').innerHTML = ''; els.clear(); closePick(); fx.clear(); }
function enter() { inGame = true; $('menu').hidden = true; closeDlg(); stage.hidden = false; $('sheet').hidden = true; $('conn').hidden = true; $('sayBox').hidden = true; A.init(); skin(); layout(); if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); }
function exit() { stopAll(); A.mood(false); inGame = false; stage.hidden = true; home(); }
function quit() { const r = room; room = null; store.del('last'); exit(); if (r) r.leave(); }

// ---------- 收到新畫面 ----------
function onView(v) {
  const first = !view || view.gid !== v.gid, newHand = first || view.handNo !== v.handNo, n0 = view && view.n;
  const evs = v.ev.filter(e => e.i > (first ? 0 : lastEv)), fresh = newHand && v.ev.length === 1 && v.ev[0].t === 'deal', now = performance.now();
  const gap = !fresh && (first || newHand || document.hidden || (evs.length && evs[0].i > lastEv + 1) || tl - now > 2600); // 落後太多就直接跳到最新
  if (newHand) { timers.forEach(clearTimeout); timers.clear(); tl = 0; $('sheet').hidden = true; sel = null; v.seats.forEach(s => A.loadVoice(s.z)); }
  const mine = sent && evs.some(e => e.t === 'play' && e.s === v.you && e.jump !== 2), was = view; view = v; lastEv = v.evn; hint = null;
  if (n0 !== v.n) layout(); if (!pickStep || pickStep !== stepKey()) closePick();
  if (!v.opt || !(v.opt.play && v.opt.play.length)) armed = false;
  deadline = v.ms ? now + v.ms : 0; total = Math.max(v.ms || 1, (v.cfg.timer || 1) * 1000);
  if (gap || fresh) { $('fly').innerHTML = ''; pile = (fresh ? [v.top] : v.pile).map((k, i) => ({ k, r: ((i * 37 + v.handNo * 11) % 30) - 15 })); drawPile(); tint(v.color); $('ring').classList.toggle('rev', v.dir < 0); }
  seats(); hand(fresh ? 'deal' : gap ? 'snap' : ''); if (!gap || fresh) events(evs, mine, fresh);
  status(); A.mood(v.phase === 'play' && v.cnt.some(c => c === 1)); $('left').textContent = `剩 ${v.left} 張`;
  if (v.phase === 'play' && v.turn === v.you && (!was || was.turn !== v.you || newHand)) later(Math.max(0, tl - now), yourTurn);
  if (v.phase === 'end' || v.phase === 'over') { const key = v.gid + v.handNo; if (shownEnd !== key) { shownEnd = key; later(gap ? 50 : Math.max(0, tl - now) + 1500, () => { if (view.gid + view.handNo === key) result(); }); } else if (!$('sheet').hidden) result(); }
  if (sel) later(240, () => { const it = shownHand.find(x => x.key === sel); if (it) tip(it.k, els.get(sel)); }); else tip(); // 輪到別人時，說明也要跟著更新
  suggest();
}
function drawPile() { pile = pile.slice(-5); $('pile').innerHTML = pile.map(c => `<i class="cd" style="background-position:${pos(c.k)};transform:rotate(${c.r}deg)"></i>`).join(''); }
/** 一張牌從 a 飛到 b */
function fly(k, a, b, { ms = 330, delay = 0, r = 0, up = 0, done } = {}) {
  const e = document.createElement('i'), w = b.w || 60; e.className = 'cd'; e.style.cssText = `--w:${w}px;left:0;top:0;background-position:${pos(k)}`; $('fly').append(e);
  const T = (p, s, q, dy = 0) => `translate(${p.x - w / 2}px,${p.y - w * 0.75 + dy}px) rotate(${q}deg) scale(${s})`, s0 = (a.w || w) / w;
  const an = e.animate([{ transform: T(a, s0, 0) }, { transform: T({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, (1 + s0) / 2 * (up ? 1.25 : 1.06), r / 2, -up) }, { transform: T(b, 1, r) }], { duration: ms, delay, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'both' });
  const end = () => { if (e.isConnected) { e.remove(); if (done && view) done(); } }; an.onfinish = end; an.oncancel = end;
}
// 輪到你：畫面正中間跳出大字，一下子就消失，不擋操作
function yourTurn() {
  if (!myTurn()) return; A.play('turn'); if (navigator.vibrate) navigator.vibrate(40);
  $('shouts').querySelectorAll('.myturn').forEach(e => e.remove());
  const o = view.opt, d = document.createElement('div'); d.className = 'myturn';
  d.innerHTML = `<b>輪到你了！</b><small>${o && o.take ? `被加 ${o.take} 張` : o && !o.play.length && !o.pass ? '沒牌可出，摸一張' : '選一張牌出'}</small>`;
  $('shouts').append(d); setTimeout(() => d.remove(), 1700);
}
function shout(s, t, big = false) { const p = s == null ? { x: W / 2, y: H * 0.38 } : seatPos(s), d = document.createElement('div'); d.className = 'sh' + (big ? ' big' : ''); d.textContent = t; const z = big ? Math.min(W * 0.3, H * 0.34, 230) : Math.max(34, Math.min(W, H) * 0.085); d.style.cssText = `--s:${z}px;left:${Math.max(z * t.length * 0.5, Math.min(W - z * t.length * 0.5, p.x))}px;top:${s === view.you ? H * 0.64 : Math.max(60, p.y)}px`; $('shouts').append(d); setTimeout(() => d.remove(), 1300); }
function cutin(s, t, sub, { mood = 'win', b = '#ffe14a', color = 'var(--ink)' } = {}) { $('shouts').innerHTML = ''; const d = document.createElement('div'); d.className = 'cut'; d.style.cssText = `--b:${b};--t:${color}`; d.innerHTML = `<img src="${pic(view.seats[s].z, mood)}" alt=""><span><small>${esc(sub)}</small>${t}</span>`; $('shouts').append(d); setTimeout(() => d.remove(), 1400); }
function shake() { stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake'); setTimeout(() => stage.classList.remove('shake'), 500); if (navigator.vibrate) navigator.vibrate(60); }

// 照事件一件一件播；後面的等前面播完
function events(evs, mine, fresh) {
  const now = performance.now(); let t = Math.max(0, tl - now); const S = SETS[pref.set], name = s => (s === view.you ? '你' : view.seats[s].name), v0 = view;
  for (const e of evs) {
    const z = e.s != null ? view.seats[e.s].z : null, go = f => later(t, () => { if (view.gid === v0.gid && view.handNo === v0.handNo) f(); });
    if (e.t === 'deal') { if (fresh) { go(() => { A.play('shuffle'); A.play('deal', 0.5); const d = mid($('deck')); for (let j = 0; j < 4; j++) view.seats.forEach((_, i) => { if (i !== view.you) fly(-1, d, { ...seatPos(i), w: 40 }, { delay: 300 + j * 130 + i * 35, ms: 260 }); }); if (view.handNo === 1) A.say(view.seats[(view.you + 1) % view.n].z, 'hi', { delay: 0.4 }); }); t += 900; } }
    else if (e.t === 'play') {
      const local = mine && e.s === view.you; if (local) mine = false;
      go(() => {
        const land = () => { pile.push({ k: e.k, r: ((e.i * 47) % 36) - 18 }); drawPile(); const p = mid($('pile')); if (isWild(e.k)) { flood(e.c); A.play('color'); fx.burst(p.x, p.y, S.c, 40, 560); } else { flood(e.c); fx.burst(p.x, p.y, [S.l[e.c], '#fff'], val(e.k) > 9 ? 18 : 7, 300); } if (e.k === W4) { A.play('boom'); shake(); fx.ring(p.x, p.y, '#fff', 320, 40); shout(null, '+4', true); } };
        if (local) { land(); } else { A.play('play', 0.12); fly(e.k, e.s === view.you ? { x: W / 2, y: H - hw, w: hw } : { ...seatPos(e.s), w: 46 }, mid($('pile')), { r: ((e.i * 47) % 36) - 18, up: e.k >= WILD || val(e.k) > 9 ? 50 : 14, ms: e.k === W4 ? 480 : 340, done: land }); }
        if (e.jump) { shout(e.s, '搶出！'); fx.ring(seatPos(e.s).x, seatPos(e.s).y, '#fff', 120); }
        if (isWild(e.k)) { const c = ['red', 'yellow', 'green', 'blue'][e.c]; if (e.k === W4) { A.say(z, 'four', { delay: 0.35, hard: true }); } else A.say(z, c, { delay: 0.3 }); later(400, () => shout(e.s, COLORS[e.c] + '色')); }
      }); t += local ? 120 : 380;
    } else if (e.t === 'rev') { go(() => { $('ring').classList.toggle('rev', e.dir < 0); A.play('rev'); A.say(z, 'rev'); shout(null, '迴轉'); }); t += 330; }
    else if (e.t === 'skip') { go(() => { A.play('skip'); shout(e.s, '跳過'); const p = prev(evs, e); if (p) A.say(view.seats[p.s].z, 'skip'); }); t += 330; }
    else if (e.t === 'plus') { go(() => { const a = mid($('pile')), b = seatPos(e.s), p = prev(evs, e); fx.bolt(a.x, a.y, b.x, b.y, S.c[view.color]); A.play('plus'); if (p && p.k !== W4) A.say(view.seats[p.s].z, 'plus'); plus(e.n); }); t += 260; }
    else if (e.t === 'draw') {
      go(() => {
        const d = mid($('deck')), b = seatPos(e.s), n = Math.min(e.n, 10), me = e.s === view.you; plus(view.pend); if (e.n && !me) for (let i = 0; i < n; i++) fly(-1, d, { ...b, w: 44 }, { delay: i * 75, ms: 300 }); for (let i = 0; i < n; i++) A.play('draw', i * 0.075);
        if (e.hit && e.n) { shout(e.s, `+${e.n}`); fx.ring(b.x, b.y, '#fff', 130); face(e.s, 'lose'); if (e.n >= 4) { A.say(z, 'hurt', { delay: 0.5 }); if (me) shake(); } } else if (e.n > 2) shout(e.s, `摸 ${e.n} 張`);
      }); t += e.hit ? 420 : 240;
    } else if (e.t === 'call') { go(() => { A.play('one'); A.say(z, 'one', { hard: true, delay: 0.1 }); cutin(e.s, '最後一張！', name(e.s)); }); t += 650; }
    else if (e.t === 'catch') { go(() => { A.play('catch'); A.say(z, 'got', { hard: true, delay: 0.15 }); cutin(e.s, '抓到了！', `${name(e.to)}沒喊最後一張，摸 2 張`, { b: '#17142b', color: '#ffe14a' }); shake(); }); t += 900; }
    else if (e.t === 'chal') { go(() => { A.say(z, 'chal', { hard: true }); cutin(e.s, e.ok ? '質疑成功' : '質疑失敗', e.ok ? `${name(e.to)}手上還有${COLORS[e.c]}色` : `${name(e.to)}真的沒有${COLORS[e.c]}色，${name(e.s)}多摸 2 張`, { mood: e.ok ? 'win' : 'lose', b: e.ok ? '#ffe14a' : '#fff' }); A.play(e.ok ? 'catch' : 'lose'); }); t += 1000; }
    else if (e.t === 'swap') { go(() => { A.play('swap'); A.say(z, 'swap'); const a = seatPos(e.s), b = seatPos(e.to); for (let i = 0; i < 5; i++) { fly(-1, { ...a, w: 46 }, { ...b, w: 46 }, { delay: i * 60, ms: 520, up: 60 }); fly(-1, { ...b, w: 46 }, { ...a, w: 46 }, { delay: i * 60, ms: 520, up: -60 }); } shout(null, '換牌'); toast(`${name(e.s)}和${name(e.to)}交換手牌`); }); t += 750; }
    else if (e.t === 'rotate') { go(() => { A.play('swap'); view.seats.forEach((_, i) => { const j = (i + e.dir + view.n) % view.n; for (let q = 0; q < 3; q++) fly(-1, { ...seatPos(i), w: 46 }, { ...seatPos(j), w: 46 }, { delay: q * 70, ms: 560 }); }); shout(null, '傳牌'); toast('所有人的手牌往下傳一家'); }); t += 800; }
    else if (e.t === 'reshuffle') { go(() => { A.play('shuffle'); toast('牌摸完了，把出過的牌洗一洗再用'); }); t += 200; }
    else if (e.t === 'win') { go(() => { const me = e.s === view.you; A.play(me ? 'win' : 'lose', 0.1); A.say(z, 'win', { hard: true, delay: 0.2 }); cutin(e.s, '贏了！', name(e.s), { b: me ? '#ffe14a' : '#fff' }); if (me) fx.confetti([...S.c, '#fff']); view.seats.forEach((_, i) => face(i, i === e.s ? 'win' : 'lose')); }); t += 600; }
  }
  tl = now + t;
}
const prev = (evs, e) => evs.filter(x => x.t === 'play' && x.i < e.i).at(-1) || view.ev.filter(x => x.t === 'play' && x.i < e.i).at(-1);
function plus(n) { const p = $('plus'); if (!n) { p.hidden = true; return; } if (p.hidden || p.textContent !== `+${n}`) { p.hidden = true; void p.offsetWidth; p.textContent = `+${n}`; p.hidden = false; } }
const moods = {}; function face(s, m) { moods[s] = [m, performance.now() + 1800]; const e = seatEl(s); if (e) e.querySelector('img').src = pic(view.seats[s].z, m); later(1850, () => { const q = seatEl(s); if (q) q.querySelector('img').src = pic(view.seats[s].z); }); }

// ---------- 座位 ----------
function seats() {
  const v = view, m = v.n - 1, p = tall(); let h = '';
  for (let j = 1; j <= m; j++) {
    const i = (v.you + j) % v.n, s = v.seats[i], q = m === 1 ? 0.5 : (j - 1) / (m - 1), span = m === 2 ? 110 : m === 3 ? 170 : 196, a = (270 - span / 2 + span * q) * Math.PI / 180;
    const x = 50 + Math.cos(a) * (p ? 39 : 41), low = stage.classList.contains('low'), half = sw * (low ? 0.68 : 1.06), edge = x / 100 * W < 190 + sw * 0.7 || x / 100 * W > W - 225 - sw * 0.7, y = Math.max((edge && !p ? 62 : p ? 66 : 8) + half, H * (p ? 43 + Math.sin(a) * 28.5 : low ? 38 + Math.sin(a) * 24 : 44 + Math.sin(a) * 28) / 100), on = v.phase === 'play' && v.turn === i, c = v.cnt[i], k = Math.min(c, 9), md = moods[i] && moods[i][1] > performance.now() ? moods[i][0] : '';
    const tag = s.off ? '離線，電腦代打' : v.called[i] && c === 1 ? '<i class="tag one">最後一張</i>' : s.auto ? '託管中' : '';
    h += `<div class="seat ${on ? 'on' : ''}" data-s="${i}" style="left:${x}%;top:${y}px"><div class="face"><img src="${pic(s.z, md)}" alt="">${on ? '<svg class="tm" viewBox="0 0 110 110"><circle cx="55" cy="55" r="51" pathLength="100"/></svg>' : ''}<b class="ct">${c}</b>${tag.startsWith('<') ? tag : tag ? `<i class="tag">${tag}</i>` : ''}</div><div class="nm">${esc(s.name)}</div><div class="fan">${Array.from({ length: k }, (_, n) => `<i class="cd bk" style="transform:translateX(-50%) rotate(${(n - (k - 1) / 2) * Math.min(9, 60 / k)}deg)"></i>`).join('')}</div></div>`;
  }
  $('seats').innerHTML = h;
  $('label').innerHTML = `第 ${v.handNo} 局${v.cfg.goal ? `，${v.score[v.you]} 分<br>先到 ${v.cfg.goal} 分贏` : '<br>一局定勝負'}`;
  const au = v.seats[v.you].auto; $('bAuto').classList.toggle('on', !!au); $('bAuto').textContent = au ? '託管中' : '託管'; $('bHint').classList.toggle('on', !!pref.hint && !room); $('bHint').hidden = !!room;
}

// ---------- 手牌 ----------
const els = new Map(); let shownHand = [];
const ctx = v => ({ top: v.top, color: v.color, pend: v.pend, stack: v.cfg.stack, drawn: v.drawn });
const myTurn = () => view && view.phase === 'play' && view.turn === view.you && sent !== stepKey() && view.seats[view.you].auto !== 1;
/** 這張現在能不能出：'' 可以，否則是原因 */
function reason(k) {
  const v = view; if (v.phase !== 'play') return '這一局結束了'; if (v.seats[v.you].auto === 1) return '託管中，按「託管中」就能自己打';
  if (v.turn !== v.you) return v.opt && v.opt.jump && v.opt.jump.includes(k) && sent !== stepKey() ? '' : `還沒輪到你，現在是${v.seats[v.turn].name}`;
  return whyNot(ctx(v), k);
}
function hand(mode = '') {
  const v = view, cnt = {}, l = v.hand.slice(); if (sent === stepKey() && sentK != null) { const i = l.indexOf(sentK); if (i >= 0) l.splice(i, 1); }
  const items = l.map(k => { cnt[k] = (cnt[k] || 0) + 1; return { k, key: `${k}_${cnt[k]}` }; }), n = items.length, p = tall(); shownHand = items;
  hw = Math.round(p ? Math.min(W * 0.265, H * 0.165) : Math.max(64, Math.min(H * 0.215, W * 0.125, 168))); const pad = 14, avail = W - pad * 2 - hw, ms = hw * 0.43, per0 = Math.max(1, Math.floor(avail / ms) + 1), rows = Math.min(3, Math.ceil(n / per0)) || 1, per = Math.ceil(n / rows), rowH = hw * 0.62, lift = hw * 0.16;
  stage.style.setProperty('--hw', hw + 'px'); stage.style.setProperty('--hh', Math.round(hw * (p ? 1.5 : 1.36) + (rows - 1) * rowH + lift + 6) + 'px');
  const hh = hw * (p ? 1.5 : 1.36) + (rows - 1) * rowH + lift + 6, turn = myTurn(), jump = v.opt && v.opt.jump && sent !== stepKey(), used = new Set(), d = mid($('deck')); let nw = 0;
  if (sel && !items.some(x => x.key === sel)) { sel = null; tip(); }
  items.forEach((it, i) => {
    used.add(it.key); let e = els.get(it.key); const r = Math.floor(i / per), inRow = r === rows - 1 ? n - per * (rows - 1) : per, c = i - r * per, st = inRow > 1 ? Math.min(hw * 0.84, avail / (inRow - 1)) : 0, o = c - (inRow - 1) / 2;
    const can = (turn || jump) && !reason(it.k), up = it.key === sel ? hw * 0.2 : can ? hw * 0.07 : 0, ang = p && rows > 1 ? 0 : o * Math.min(2.2, 22 / inRow), x = W / 2 - hw / 2 + o * st, y = lift + r * rowH - up + (rows > 1 ? 0 : o * o * Math.min(1.1, 26 / (inRow * inRow)) * 1.2), tr = `translate(${x}px,${y}px) rotate(${ang}deg)`;
    if (!e) {
      e = document.createElement('button'); e.type = 'button'; e.style.backgroundPosition = pos(it.k); e.setAttribute('aria-label', cardName(it.k)); els.set(it.key, e); $('hand').append(e);
      if (mode !== 'snap') { const wait = mode === 'deal' ? 350 + i * 80 : Math.max(0, tl - performance.now()) + nw++ * 75; e.animate([{ transform: `translate(${d.x - hw / 2}px,${d.y - (H - hh) - hw * 0.75}px) scale(.8)`, opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: tr, opacity: 1 }], { duration: 360, delay: wait, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' }); }
    }
    e.dataset.key = it.key; e.style.zIndex = i; e.style.transform = tr; e.className = `cd ${it.key === sel ? 'sel' : ''} ${turn && !can ? 'dim' : ''} ${can ? 'can' : ''} ${hint && hint.a === 'play' && hint.k === it.k && turn ? 'sug' : ''}`;
  });
  for (const [k, e] of els) if (!used.has(k)) { e.remove(); els.delete(k); }
  acts();
}
// 每張牌都有說明：牌名、效果、現在能不能出（不能出就寫原因）
function tip(k, anchor) {
  const t = $('tip'); if (k == null || !pref.tips || !view) { t.hidden = true; return; } const f = info(k, view.cfg, view.n), mine = anchor !== $('pile'), why = mine ? reason(k) : '', j = mine && !why && view.turn !== view.you;
  t.innerHTML = `<h4>${f.name}<small>${f.pts} 分</small></h4><p>${f.desc}</p>${mine ? `<div class="${why ? 'ng' : 'ok'}">${why ? '不能出：' + esc(why) : j ? '可以搶出！' : '現在可以出'}</div>` : `<div class="ok">現在的顏色：${COLORS[view.color]}色</div>`}`;
  t.hidden = false; const r = anchor.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight; let x = r.left + r.width / 2 - w / 2; const a = $('deck').getBoundingClientRect(), b = $('pile').getBoundingClientRect(); if (!mine) x = b.right + 14; else if (r.top - h - 10 < b.bottom && x + w > a.left - 12 && x < b.right + 20) x = x + w / 2 < W / 2 ? Math.min(x, a.left - w - 14) : Math.max(x, b.right + 24); // 不擋到檯面的牌
  t.style.left = Math.max(8, Math.min(W - w - 8, x)) + 'px'; t.style.top = Math.max(8, r.top - h - 10) + 'px';
}
function choose(key) { if (sel === key) return; sel = key; hand(); const it = shownHand.find(x => x.key === key); if (it) { tip(it.k, els.get(key)); } else tip(); }

// ---------- 出牌 ----------
let sentK = null, pickStep = '';
function tryPlay(it) {
  const why = reason(it.k), e = els.get(it.key); if (sent === stepKey()) return;
  if (why) { A.play('no'); if (e) { e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); } if (!pref.tips) toast(why); else tip(it.k, e); return; }
  const step = view.step, v = view, go = x => { if (view && view.step === step && sent !== stepKey()) commit(it, { a: 'play', k: it.k, step, ...x }); }; tip();
  if (isWild(it.k)) return pickColor(go); if (v.cfg.seven && val(it.k) === 7 && v.n > 2 && v.hand.length > 1) return pickSeat(go); go({});
}
function commit(it, a) {
  const e = els.get(it.key), from = e ? { ...mid(e), w: hw } : { x: W / 2, y: H - hw, w: hw }; if (armed && view.hand.length === 2) a.call = true; armed = false;
  sent = stepKey(); sentK = it.k; sel = null; hint = null; A.play('play', 0.1); const r = (((view.evn + 1) * 47) % 36) - 18, g = view; fly(it.k, from, mid($('pile')), { r, up: 30, ms: 260 });
  hand(); status(); tl = Math.max(tl, performance.now() + 240); setTimeout(() => { send(a); }, room ? 0 : 130);
  setTimeout(() => { if (view === g && !room) { sent = ''; sentK = null; hand(); status(); } }, 900); // 沒被接受就把牌還回手上
}
function simple(a) { if (!view || sent === stepKey()) return; const s = view.step; if (!['call', 'catch'].includes(a.a)) { sent = stepKey(); sentK = null; } send({ ...a, step: s }); if (view && view.step === s) { acts(); status(); } }
const shapeSvg = c => `<svg viewBox="-100 -100 200 200" fill="#fff">${SHAPE[c]}</svg>`;
function closePick() { $('pick').hidden = true; $('pick').innerHTML = ''; pickStep = ''; }
function openPick(html) { pickStep = stepKey(); $('pick').innerHTML = `<div class="pk">${html}<button class="btn" data-x type="button">先不出</button></div>`; $('pick').hidden = false; $('pick').querySelector('[data-x]').onclick = closePick; }
function pickColor(go) {
  const n = [0, 1, 2, 3].map(c => view.hand.filter(k => col(k) === c).length), S = SETS[pref.set];
  openPick(`<h3>選顏色</h3><div class="cols4">${[0, 1, 2, 3].map(c => `<button type="button" data-c="${c}" style="background:${S.c[c]}">${shapeSvg(c)}${COLORS[c]}色，你有 ${n[c]} 張</button>`).join('')}</div>`);
  all('[data-c]', $('pick')).forEach(b => { b.onclick = () => { closePick(); go({ c: +b.dataset.c }); }; });
}
function pickSeat(go) {
  openPick(`<h3>跟誰換牌</h3><div class="who">${view.seats.map((s, i) => (i === view.you ? '' : `<button type="button" data-s="${i}"><img src="${pic(s.z)}" alt="">${esc(s.name)}<br>${view.cnt[i]} 張</button>`)).join('')}</div>`);
  all('[data-s]', $('pick')).forEach(b => { b.onclick = () => { closePick(); go({ to: +b.dataset.s }); }; });
}
// 電腦：滑過看說明、點一下出牌。手機：點一下看說明、再點一下或往上滑出牌
let down = null; const handEl = $('hand'), hit = e => { const t = e.target.closest && e.target.closest('#hand .cd'); return t ? shownHand.find(x => x.key === t.dataset.key) : null; };
handEl.addEventListener('pointerdown', e => { if (!view) return; A.init(); const it = hit(e); if (!it) return; down = { it, x: e.clientX, y: e.clientY, was: sel === it.key, type: e.pointerType }; if (e.pointerType !== 'mouse') { if (e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId); choose(it.key); } });
handEl.addEventListener('pointermove', e => {
  if (!view) return; if (e.pointerType === 'mouse') { const it = hit(e); if (it) choose(it.key); return; }
  if (!down || down.y - e.clientY > 26) return; const t = document.elementFromPoint(e.clientX, e.clientY), k = t && t.closest('#hand .cd'); if (k && k.dataset.key !== down.it.key && Math.abs(e.clientX - down.x) > 12) { down.it = shownHand.find(x => x.key === k.dataset.key) || down.it; down.was = false; down.slid = true; choose(down.it.key); }
});
handEl.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { sel = null; tip(); if (view) hand(); } });
addEventListener('pointerup', e => { const d = down; down = null; if (!d || !view) return; const up = d.y - e.clientY > 40; if (d.type === 'mouse' ? true : up || d.was || (pref.one && !d.slid)) { if (shownHand.some(x => x.key === d.it.key)) tryPlay(d.it); } });
addEventListener('pointercancel', () => { down = null; });
handEl.addEventListener('focusin', e => { const it = hit(e); if (it && e.target.matches(':focus-visible')) choose(it.key); });
handEl.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const it = hit(e); if (it) { e.preventDefault(); tryPlay(it); } } });
stage.addEventListener('pointerdown', e => { if (!e.target.closest('#hand,#tip,#pile') && sel) { sel = null; tip(); if (view) hand(); } else if (!e.target.closest('#pile,#hand')) tip(); if (!e.target.closest('#sayBox,#bSay')) $('sayBox').hidden = true; });
$('pile').onpointerenter = e => { if (e.pointerType === 'mouse' && view) tip(view.top, $('pile')); }; $('pile').onpointerleave = e => { if (e.pointerType === 'mouse') tip(); }; $('pile').onpointerdown = () => { if (view) tip(view.top, $('pile')); };
$('deck').onclick = () => {
  if (!view) return; A.init(); const o = view.opt; if (!myTurn()) return toast(view.phase === 'play' ? `還沒輪到你，現在是${view.seats[view.turn].name}` : '這一局結束了');
  if (o.take) simple({ a: 'take' }); else if (o.draw) simple({ a: 'draw' }); else if (o.pass) toast('已經摸過了，出剛摸的牌或按「不出」');
};

// ---------- 動作按鈕與狀態列 ----------
function acts() {
  const v = view, o = v.opt, el = $('acts'), b = (c, t, a, sub) => `<button type="button" class="act ${c} ${hint && hint.a === a.a && a.a !== 'play' ? 'sug' : ''}" data-a='${JSON.stringify(a)}'>${t}${sub ? `<small>${sub}</small>` : ''}</button>`; let h = '';
  if (o && v.phase === 'play') {
    if (o.catch != null) h += b('catch', '抓！', { a: 'catch', s: o.catch }, `${esc(v.seats[o.catch].name)}沒喊`);
    if (myTurn()) {
      if (o.chal) h += b('', '質疑', { a: 'chal' }, '賭他還有' + COLORS[v.bluffColor] + '色');
      if (o.take) h += b('', `摸 ${o.take} 張`, { a: 'take' }); else if (o.pass) h += b('', '不出', { a: 'pass' }); else if (o.draw) h += b('', '摸牌', { a: 'draw' });
    }
    if (o.call && !armed && v.seats[v.you].auto !== 1) h += b('one', '最後一張！', { a: 'call' });
  }
  if (el.innerHTML !== h && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; all('button', el).forEach(x => { x.onclick = () => { A.init(); simple(JSON.parse(x.dataset.a)); }; }); }
  $('deck').classList.toggle('go', myTurn() && !!o && !o.play.length && !o.pass);
  place();
}
// 提示文字和按鈕排在手牌正上方中間，按鈕在下、提示在上
function place() {
  const a = $('acts'), y = $('say'), low = stage.classList.contains('low'), has = a.children.length > 0;
  for (const e of [a, y]) { e.style.left = ''; e.style.transform = ''; e.style.bottom = ''; }
  y.style.maxWidth = ''; if (!has) return;
  if (low) { const r = a.getBoundingClientRect().left; y.style.maxWidth = Math.max(160, r - 28) + 'px'; y.style.left = Math.max(12, (r - 16 - y.offsetWidth) / 2) + 'px'; y.style.transform = 'none'; return; } // 橫放手機：按鈕在右，提示在左
  const sw = y.textContent ? y.offsetWidth : 0, aw = a.offsetWidth, gap = sw ? 16 : 0, tot = sw + gap + aw;
  if (tot <= W - 24) { // 放得下：提示和按鈕排成同一排，貼在手牌上方，不擋到檯面的牌
    const x = (W - tot) / 2, ah = a.offsetHeight, sh = y.offsetHeight;
    y.style.left = x + 'px'; y.style.transform = 'none'; y.style.bottom = `calc(var(--hh) + ${12 + Math.max(0, (ah - sh) / 2)}px)`;
    a.style.left = x + sw + gap + 'px'; a.style.transform = 'none'; a.style.bottom = `calc(var(--hh) + ${12 + Math.max(0, (sh - ah) / 2)}px)`;
  } else y.style.bottom = `calc(var(--hh) + ${24 + a.offsetHeight}px)`; // 手機直放太窄：提示在按鈕上面
}
let lastSec = -1;
function status() {
  const v = view, s = $('say'); let t = ''; if (!v) return; const me = myTurn();
  let warn = false; const o0 = v.opt, solo1 = v.seats[v.you].auto !== 1;
  if (v.phase !== 'play') t = '';
  else if (o0 && o0.call && v.risk === v.you && solo1) { t = '你只剩 1 張！快按「最後一張！」，不然會被抓、罰 2 張'; warn = true; }
  else if (o0 && o0.call && me && solo1) { t = '你剩 2 張：先按「最後一張！」，再出牌'; warn = true; }
  else if (me) {
    const o = v.opt, c = COLORS[v.color] + '色'; if (o.take) t = o.play.length ? `被加 ${o.take} 張：疊上去，或摸起來` : o.chal ? `被加 ${o.take} 張：摸起來，或質疑他` : `被加 ${o.take} 張，摸起來吧`;
    else if (o.pass) t = `摸到${cardName(v.drawn)}，可以直接出`; else if (!o.play.length) t = '沒有能出的牌，摸一張'; else t = `輪到你：出${c}${isWild(v.top) ? '' : val(v.top) === SKIP ? '、跳過' : val(v.top) === REV ? '、迴轉' : val(v.top) === D2 ? '、加二' : `、${val(v.top)}`}或變色牌`;
  } else if (v.opt && v.opt.jump && sent !== stepKey()) t = `可以搶出${cardName(v.opt.jump[0])}！`; else if (v.turn !== v.you) t = `${v.seats[v.turn].name} 出牌中`; else if (v.seats[v.you].auto === 1) t = '電腦正在幫你打';
  s.className = warn ? 'me warn' : me ? 'me' : ''; s.dataset.t = t; s.innerHTML = t ? esc(t) + '<b id="sec"></b>' : ''; lastSec = -1; place(); plus(v.phase === 'play' && tl < performance.now() ? v.pend : $('plus').hidden ? 0 : v.pend);
}
setInterval(() => {
  if (!view || !inGame || view.phase !== 'play') return; const ms = deadline ? Math.max(0, deadline - performance.now()) : 0, c = document.querySelector('.seat .tm circle'); if (c) c.style.strokeDashoffset = deadline ? 100 - Math.min(1, ms / total) * 100 : 0;
  if (!deadline || !$('sec')) return; const s = Math.ceil(ms / 1000); if (s === lastSec) return; lastSec = s; $('sec').textContent = s; if (view.turn === view.you && s <= 5 && s > 0) A.play('tick');
}, 200);
// 提示：打開後每一手都建議（只在對電腦時有，線上對真人不提供）
function suggest() {
  const v = view; if (!pref.hint || room || !myTurn() || !v.opt) return; setTimeout(() => { if (view !== v || !myTurn()) return; hint = aiAct(v, 'hard'); hand(); }, Math.max(60, tl - performance.now()));
}
$('bHint').onclick = () => { pref.hint = !pref.hint; save(); hint = null; seats(); hand(); suggest(); toast(pref.hint ? '提示開啟：黃框是建議出的牌' : '提示關閉'); };
$('bAuto').onclick = () => { const on = view.seats[view.you].auto !== 1; closePick(); send({ a: 'auto', on }); toast(on ? '託管開啟：電腦一直幫你打，再按一次關閉' : '託管關閉，換你自己打'); };
$('bMenu').onclick = () => gameMenu();
const SAY = { hi: '大家好！', nice: '打得好！', hurry: '快一點嘛！', sorry: '不好意思啦！' };
$('sayBox').innerHTML = Object.entries(SAY).map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join('');
$('bSay').onclick = () => { $('sayBox').hidden = !$('sayBox').hidden; };
$('sayBox').onclick = e => { const k = e.target.dataset.k; if (!k || !view) return; $('sayBox').hidden = true; if (room) room.say('@' + k); else said(view.you, k); };
function said(s, k) { if (s < 0 || !SAY[k] || !view) return; const p = seatPos(s), d = document.createElement('div'); d.className = 'bub'; d.textContent = SAY[k]; d.style.left = Math.max(80, Math.min(W - 80, p.x)) + 'px'; d.style.top = (s === view.you ? H * 0.6 : p.y + p.w * 0.5) + 'px'; stage.append(d); setTimeout(() => d.remove(), 2400); A.say(view.seats[s].z, k, { hard: true }); }

// ---------- 結算 ----------
function result() {
  const v = view, r = v.result, over = v.phase === 'over', rk = ranking(v), w = over ? rk[0] : r.w, me = w === v.you, el = $('sheet'); tip(); closePick();
  try { club.round({ mode: room ? 'online' : 'ai', np: v.seats.length, humans: v.seats.filter(s => !s.ai).length, won: r.w === v.you, champion: over ? me : undefined, goal: v.cfg.goal || 0 }, `${v.gid}:${over}:${r.w}:${(r.sum || []).join(',')}:${(v.score || []).join(',')}`); } catch (e) { console.warn(e); }
  const rows = rk.map((i, n) => `<div class="${i === w ? 'w' : ''}"><span class="no">${n + 1}</span><img src="${pic(v.seats[i].z, i === w ? 'win' : 'lose')}" alt=""><span class="nm">${esc(v.seats[i].name)}${i === v.you ? '（你）' : ''}</span><span class="cs">${(v.hands ? v.hands[i] : []).map(k => cardHTML(k)).join('')}</span><span class="sc">${v.cfg.goal ? `${v.score[i]}${i === r.w ? `<small>這局 +${r.gain}</small>` : ''}` : i === r.w ? '<span style="font-family:var(--f);font-weight:900">出完</span>' : `${r.sum[i]}<small>剩牌點數</small>`}</span></div>`).join('');
  const ready = v.ready[v.you], isHost = !room || room.isHost, title = over ? (me ? '你是總冠軍' : `${esc(v.seats[w].name)}勝利`) : me ? '你贏了這局' : `${esc(v.seats[w].name)}贏了這局`;
  el.innerHTML = `<div class="res"><div class="top"><img src="${pic(v.seats[w].z, 'win')}" alt=""><div><h2>${title}</h2><p>${v.cfg.goal ? `贏家拿走其他人剩牌的點數，先到 ${v.cfg.goal} 分獲勝。` : '名次照剩牌點數排。'}抓到沒喊的人：你 ${v.stat[v.you].caught} 次</p></div></div><div class="rk">${rows}</div><div class="bts">${!over ? `<button class="btn pri" id="rN" type="button" ${ready ? 'disabled' : ''}>${ready ? '等其他人…' : '下一局'}</button>` : isHost ? '<button class="btn pri" id="rA" type="button">再來一場</button>' : '<b>等房主開下一場…</b>'}${over && room && isHost ? '<button class="btn" id="rL" type="button">回房間改設定</button>' : ''}<button class="btn" id="rQ" type="button">${room ? '離開房間' : over ? '回首頁' : '離開這場<small>自動存檔，之後可繼續</small>'}</button></div></div>`;
  el.hidden = false; if (over && me && !result.done) { result.done = v.gid; fx.confetti([...SETS[pref.set].c, '#fff'], 220); } if (result.done !== v.gid) result.done = '';
  if ($('rN')) $('rN').onclick = () => { $('rN').disabled = true; send({ a: 'ready', step: v.step }); };
  if ($('rA')) $('rA').onclick = () => { if (room) { $('rA').disabled = true; room.start(fillSeats).catch(e => toast(errMsg(e))); } else solo(v.cfg); };
  if ($('rL')) $('rL').onclick = () => room.backToLobby(); if ($('rQ')) $('rQ').onclick = () => { if (room && !over) return leaveAsk(); if (!room && over) store.del('solo'); quit(); };
}

// ---------- 首頁 ----------
const seg = (id, opts, cur) => `<div class="seg" data-seg="${id}">${opts.map(([v, l]) => `<button type="button" data-v='${JSON.stringify(v)}' class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
function bindSeg(el, f) { all('[data-seg]', el).forEach(s => all('button', s).forEach(b => { b.onclick = () => { all('button', s).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); f(s.dataset.seg, JSON.parse(b.dataset.v)); }; })); }
const N = [2, 3, 4, 5, 6, 8].map(n => [n, `${n} 人`]), GOAL = [[0, '一局'], [200, '200 分'], [500, '500 分']], LV = Object.entries(LEVELS);
const presetOf = c => Object.keys(PRESETS).find(p => RULES.every(([k]) => !!c[k] === PRESETS[p][1][k])) || '';
const rulesHTML = c => `<div class="row"><label>玩法</label>${seg('preset', Object.entries(PRESETS).map(([k, p]) => [k, p[0]]), presetOf(c))}</div><details><summary>自己挑規則</summary><div class="rules">${RULES.map(([k, n, d]) => `<label class="chk"><input type="checkbox" data-r="${k}" ${c[k] ? 'checked' : ''}><span>${n}<small>${d}</small></span></label>`).join('')}</div></details>`;
function bindRules(el, c, done) {
  const sync = () => { all('[data-r]', el).forEach(i => { i.checked = !!c[i.dataset.r]; }); const p = presetOf(c); all('[data-seg=preset] button', el).forEach(b => b.classList.toggle('on', JSON.parse(b.dataset.v) === p)); };
  all('[data-r]', el).forEach(i => { i.onchange = () => { c[i.dataset.r] = i.checked; sync(); done(); }; }); return p => { Object.assign(c, PRESETS[p][1]); sync(); done(); };
}
const setsHTML = () => `<div class="sets">${Object.entries(SETS).map(([k, s]) => `<button type="button" data-t="${k}" class="${k === pref.set ? 'on' : ''}" aria-pressed="${k === pref.set}"><canvas width="330" height="156" data-pv="${k}"></canvas>${s.n}</button>`).join('')}</div>`;
function bindSets(el) { all('[data-pv]', el).forEach(c => preview(c, c.dataset.pv)); all('[data-t]', el).forEach(b => { b.onclick = () => { pref.set = b.dataset.t; save(); skin(); all('[data-t]', el).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }; }); }
const zodHTML = () => `<div class="zs">${ZOD.map(([k, n]) => `<button type="button" data-z="${k}" class="${k === pref.z ? 'on' : ''}" aria-pressed="${k === pref.z}"><img src="${pic(k)}" alt="" loading="lazy">${n}</button>`).join('')}</div>`;
function bindZod(el) { all('[data-z]', el).forEach(b => { b.onclick = () => { pref.z = b.dataset.z; save(); all('[data-z]', el).forEach(x => x.classList.toggle('on', x === b)); if (room) room.setMe({ z: pref.z }); A.init(); setTimeout(() => A.say(pref.z, 'one', { hard: true }), 250); }; }); }
function home() {
  const m = $('menu'), s = store.get('solo', null), old = s && s.phase !== 'over', last = store.get('last', null), c = pref.solo; m.hidden = false;
  m.innerHTML = `<div class="home"><header class="hero"><h1 aria-label="變色大戰"><span>變</span><span>色</span><span>大</span><span>戰</span></h1><p>同色或同號就能接著出。出變色牌，整張桌子跟著變色；手牌最先出完的人贏。</p><a class="back" href="../">回桌遊俱樂部</a></header>
  <section><h3>選牌面</h3>${setsHTML()}<h3 style="margin-top:22px">選角色</h3>${zodHTML()}</section>
  <section class="play"><button class="btn pri online" id="gOn" type="button">跟朋友線上玩<small>2 到 8 人，空位電腦補</small></button>${last ? `<button class="btn online" id="gBack" type="button">回到房間 ${esc(last.code)}</button>` : ''}
  <div class="panel"><h3>跟電腦玩</h3><div class="row"><label>人數</label>${seg('n', N, c.n)}</div><div class="row"><label>電腦</label>${seg('level', LV, c.level)}</div><div class="row"><label>長度</label>${seg('goal', GOAL, c.goal)}</div>${rulesHTML(c)}<div class="bts"><button class="btn pri" id="gSolo" type="button">開始玩</button>${old ? '<button class="btn" id="gCont" type="button">繼續上次</button>' : ''}</div></div>
  <div class="links"><button id="gRule" type="button">規則和每張牌的說明</button><button id="gSet" type="button">設定</button><button id="gCred" type="button">素材來源</button></div></section><div class="ver">${esc(VERSION)}</div></div>`;
  const preset = bindRules(m, c, save); bindSets(m); bindZod(m); bindSeg(m, (k, v) => { if (k === 'preset') preset(v); else { c[k] = v; save(); } });
  $('gSolo').onclick = () => solo(c); if ($('gCont')) $('gCont').onclick = () => solo(null); $('gOn').onclick = () => online(); if ($('gBack')) $('gBack').onclick = () => doJoin(last.code, last.pw); $('gRule').onclick = rules; $('gSet').onclick = settings; $('gCred').onclick = credits;
}

// ---------- 對話框 ----------
let screenNow = '';
function dlg(html, wide) { $('dlg').innerHTML = `<div class="card ${wide ? 'wide' : ''}" role="dialog">${html}</div>`; $('dlg').hidden = false; const c = $('dlg').querySelector('[data-close]'); if (c) c.onclick = closeDlg; }
function closeDlg() { $('dlg').hidden = true; $('dlg').innerHTML = ''; screenNow = ''; lobby.html = ''; if (room && room.meta && room.meta.status === 'lobby' && !inGame) lobby(); }
const OK = '<div class="bts"><button class="btn pri" data-close type="button">好</button></div>';
function settings() {
  const c = (k, t, on) => `<label class="chk"><input type="checkbox" data-c="${k}" ${on ? 'checked' : ''}><span>${t}</span></label>`;
  dlg(`<h2>設定</h2>${c('tips', '每張牌顯示說明', pref.tips)}${c('one', '手機點一下就出牌（不用點兩下）', pref.one)}${c('sfx', '音效', pref.snd.sfx)}${c('voice', '角色語音', pref.snd.voice)}${c('music', '背景音樂', pref.snd.music)}<span class="fl">牌面</span>${setsHTML()}${OK}`, true); bindSets($('dlg'));
  all('[data-c]', $('dlg')).forEach(i => { i.onchange = () => { const k = i.dataset.c; if (k in pref.snd) { pref.snd[k] = i.checked; Object.assign(A.set, pref.snd); A.music(); } else pref[k] = i.checked; save(); }; });
}
async function rules() {
  await skin(); const cfg = view ? view.cfg : pref.solo, n = view ? view.n : pref.solo.n;
  dlg(`<h2>規則</h2><p>每人 7 張。輪到你時，出一張跟檯面<b>同色</b>或<b>同號</b>的牌，或出變色牌。沒得出就摸一張，摸到能出的可以馬上出。</p><p><b>剩一張要喊：</b>出倒數第二張之前或之後按「最後一張！」。忘了喊，在下一家動作之前被抓到就摸 2 張。</p><p><b>算分：</b>有人出完，其他人剩牌的點數都給他。數字牌照面值，跳過、迴轉、加二各 20 分，變色牌 50 分。</p><p><b>操作：</b>電腦滑過牌看說明，點一下出牌。手機點一下看說明，再點一下或往上滑出牌。</p><h3 style="margin-top:16px">每張牌的說明</h3><div class="guide">${[5, 13 + SKIP, 26 + REV, 39 + D2, WILD, W4, ...(cfg.seven ? [7, 13] : [])].map(k => { const f = info(k, cfg, n); return `<div>${cardHTML(k)}<span><b>${k === 5 ? '數字牌' : f.name.replace(/^[紅黃綠藍]/, '')}</b>${f.desc}${k === 5 ? '' : `（${f.pts} 分）`}</span></div>`; }).join('')}</div><h3 style="margin-top:16px">可選規則${view ? '（這一場）' : ''}</h3>${RULES.map(([k, t, d]) => `<p><b>${t}${view ? (cfg[k] ? '：有開' : '：沒開') : ''}</b><br>${d}</p>`).join('')}${OK}`, true);
}
function credits() { dlg(`<h2>素材來源</h2><p>玩法是傳統的同色同號接龍牌戲。六組牌面、特效、音效和配樂都是原創，由程式產生；本遊戲與市售卡牌品牌無關。</p><p><b>做法參考：</b>braedonsaunders/parlour（MIT）的事件驅動動畫與電腦測試方式、letsuno/uno-online 的可選規則分類、colyseus/turnbased-cards-demo 的回合制架構。規則、電腦與畫面程式自行撰寫。</p><p><b>語音：</b>Kokoro-82M（Apache 2.0），由 k2-fsa/sherpa-onnx 合成。</p><p><b>字型：</b>Dela Gothic One、Lilita One、Yuji Boku、Press Start 2P（SIL OFL 1.1）。</p>${OK}`); }
function gameMenu() {
  dlg(`<h2>${room ? `房間 ${esc(room.code)}` : '選單'}</h2>${room ? `<p>密碼：<b>${esc(pw)}</b></p>` : ''}<div style="display:grid;gap:12px">${room ? '<button class="btn" id="mI" type="button">複製邀請連結</button>' : ''}<button class="btn" id="mR" type="button">規則和每張牌的說明</button><button class="btn" id="mS" type="button">設定、換牌面</button><button class="btn" id="mQ" type="button">${room ? '離開房間' : '回首頁（自動存檔）'}</button><button class="btn pri" data-close type="button">繼續玩</button></div>`);
  if ($('mI')) $('mI').onclick = () => copyInvite(); $('mR').onclick = rules; $('mS').onclick = settings; $('mQ').onclick = () => { if (room && view && view.phase !== 'over') leaveAsk(); else { closeDlg(); quit(); } };
}
function leaveAsk() { dlg('<h2>離開房間？</h2><p>電腦會接手你的位子。用同一個帳號再進房，可以接回來繼續打。</p><div class="bts"><button class="btn pri" id="lvY" type="button">離開房間</button><button class="btn" data-close type="button">繼續玩</button></div>'); $('lvY').onclick = () => { closeDlg(); quit(); }; }

// ---------- 線上 ----------
let T = null;
async function login(ask) {
  if (LOCAL) return true; const u = await currentUser(); if (u && !u.isAnonymous) return true; if (!ask) return false;
  if (invite) try { sessionStorage.setItem('wild_invite', JSON.stringify(invite)); } catch { /* 無法存取 */ } return !!(await googleSignIn());
}
const trans = async () => T || (T = LOCAL ? await localTransport() : await fbTransport());
const errMsg = e => ({ 'auth/popup-closed-by-user': '登入視窗被關掉了，請再試一次', 'auth/network-request-failed': '網路連線失敗，請再試一次' }[e && e.code] || (/permission/i.test((e && e.message) || '') ? '沒有權限：房間可能已經關閉' : (e && e.message) || String(e)));
const TM = [[10, '10 秒'], [20, '20 秒'], [40, '40 秒']];
async function online(code = '', pass = '') {
  const c = pref.room;
  dlg(`<h2>跟朋友線上玩</h2><div id="lg"></div><span class="fl">你的暱稱</span><input type="text" id="nk" maxlength="12" value="${esc(nick)}"><div class="two"><section><h3>開新房間</h3><div class="row"><label>人數</label>${seg('n', N, c.n)}</div><div class="row"><label>長度</label>${seg('goal', GOAL, c.goal)}</div><div class="row"><label>每手</label>${seg('timer', TM, c.timer)}</div><div class="row"><label>補位電腦</label>${seg('level', LV, c.level)}</div>${rulesHTML(c)}<span class="fl">房間密碼（4 到 12 字）</span><input type="text" id="pw" maxlength="12" value="${esc(store.get('pw', String(Math.floor(1000 + Math.random() * 9000))))}"><div class="bts"><button class="btn pri" id="mk" type="button">建立房間</button></div></section><section><h3>加入朋友的房間</h3><span class="fl">房號</span><input type="text" id="cd" inputmode="numeric" maxlength="6" placeholder="6 位數字" value="${esc(code)}"><span class="fl">密碼</span><input type="text" id="jp" maxlength="12" value="${esc(pass)}"><div class="bts"><button class="btn pri" id="jn" type="button">加入房間</button></div></section></div><div class="err" id="err"></div><button class="btn" data-close type="button">返回</button>`, true);
  screenNow = 'online'; const preset = bindRules($('dlg'), c, save), err = t => { if ($('err')) $('err').textContent = t; }; bindSeg($('dlg'), (k, v) => { if (k === 'preset') preset(v); else { c[k] = v; save(); } });
  const nk = () => { const v = $('nk').value.trim(); if (!v) { err('請先輸入暱稱'); return false; } nick = v; store.set('nick', v); return true; };
  $('mk').onclick = async () => {
    if (!nk()) return; const p = $('pw').value.trim(); if (p.length < 4) return err('密碼至少 4 個字'); $('mk').disabled = true; err('建立中…'); A.init();
    try { if (!(await login(true))) throw new Error('需要先登入 Google'); const t = await trans(); pw = p; store.set('pw', p); bindRoom(await Room.create(t, { name: nick, z: pref.z }, p, { ...c })); } catch (e) { console.error(e); err(errMsg(e)); if ($('mk')) $('mk').disabled = false; }
  };
  $('jn').onclick = () => { if (nk()) { A.init(); doJoin($('cd').value, $('jp').value.trim()); } };
  try { if (!(await login(false)) && $('lg')) { $('lg').innerHTML = '<p>線上玩要先登入 Google，斷線後才認得出你、把位子還給你。</p><button class="btn pri" id="gl" type="button">用 Google 登入</button>'; $('gl').onclick = async () => { try { if (await login(true)) { $('lg').innerHTML = ''; toast('登入成功'); } } catch (e) { err(errMsg(e)); } }; } } catch (e) { err('連不上伺服器：' + errMsg(e)); }
}
async function doJoin(code, pass, quiet) {
  const say = t => { if ($('err')) $('err').textContent = t; else if (!quiet) toast(t); }; say('連線中…');
  try { if (!(await login(!quiet))) { online(code, pass); return false; } const r = await Room.join(await trans(), code, pass, { name: nick, z: pref.z }); pw = pass; invite = null; bindRoom(r); return true; }
  catch (e) { console.error(e); const l = store.get('last', null); if (e.fatal && l && l.code === String(code)) store.del('last'); if (!$('err')) online(code, pass); say(errMsg(e)); return false; }
}
function bindRoom(r) {
  stopAll(); room = r; store.set('last', { code: r.code, pw }); const prevOn = {}; screenNow = ''; lobby.html = '';
  const show = () => { if (!inGame) enter(); onView(r.view); };
  r.on((w, x) => {
    if (room !== r) return;
    if (w === 'closed') { toast('房間已經關閉'); room = null; store.del('last'); closeDlg(); exit(); return; }
    if (w === 'view' && r.view && ((r.meta && r.meta.status === 'playing') || (r.isHost && r.host))) show();
    if (w === 'meta' && r.meta) { if (r.meta.status === 'lobby') { if (inGame) exit(); lobby(); } else if (r.view && !inGame) show(); if (inGame && view && view.phase === 'over' && !$('sheet').hidden) result(); }
    if (w === 'members') { for (const [u, m] of Object.entries(r.members)) { if (u !== r.uid && inGame) { if (prevOn[u] === true && !m.online) toast(`${m.name} 斷線了，電腦先幫他打`); if (prevOn[u] === false && m.online) toast(`${m.name} 回來了`); } prevOn[u] = !!m.online; } if (r.meta && r.meta.status === 'lobby') lobby(); }
    if (w === 'host') toast('原房主離線，已自動接手，牌局繼續'); if (w === 'conn') conn(); if (w === 'chat' && view && x.text[0] === '@') said(view.seats.findIndex(s => s.uid === x.uid), x.text.slice(1));
  });
  if (r.view && r.meta && r.meta.status === 'playing') show(); else lobby();
}
let connT = 0;
function conn() { clearTimeout(connT); if (!room || room.connected) { if (!$('conn').hidden) toast('已重新連上'); $('conn').hidden = true; return; } connT = setTimeout(() => { if (room && !room.connected) { $('conn').innerHTML = '網路不穩，重新連線中…<br>電腦會先幫你打，連上就還給你'; $('conn').hidden = false; } }, 1500); }
const link = () => `${location.origin}${location.pathname}${LOCAL ? '?net=local&' : '?'}room=${room.code}#pw=${encodeURIComponent(pw)}`;
async function copyInvite(share) { const t = `來玩變色大戰！點連結直接進房：\n${link()}\n（房號 ${room.code}，密碼 ${pw}）`; if (share && navigator.share) { try { await navigator.share({ title: '變色大戰', text: t }); } catch { /* 取消分享 */ } return; } try { await navigator.clipboard.writeText(t); toast('邀請已複製，貼給朋友就能進來'); } catch { toast(`房號 ${room.code}，密碼 ${pw}`, 6000); } }
function lobby() {
  if (!room || !room.meta || room.meta.status !== 'lobby' || inGame) return; const c = room.meta.cfg, ms = room.roster(), h = room.isHost, on = RULES.filter(([k]) => c[k]).map(x => x[1]); let s = '';
  for (let i = 0; i < c.n; i++) { const m = ms[i]; s += m ? `<div><img src="${pic(m.z)}" alt=""><span>${esc(m.name)}${m.uid === room.uid ? '（你）' : ''}<small>${m.uid === room.meta.hostUid ? '房主' : '已入座'}${m.on ? '' : '，暫時離線'}</small></span></div>` : `<div class="no">空位，電腦（${LEVELS[c.level]}）補上</div>`; }
  const html = `<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-end"><div>房號<div class="code">${esc(room.code)}</div>密碼 <b>${esc(pw)}</b></div><div class="bts" style="margin:0"><button class="btn" id="lC" type="button">複製邀請連結</button>${navigator.share ? '<button class="btn" id="lS" type="button">分享</button>' : ''}</div></div><div class="lob">${s}</div>${h ? `<div class="row"><label>人數</label>${seg('n', N, c.n)}</div><div class="row"><label>玩法</label>${seg('preset', Object.entries(PRESETS).map(([k, p]) => [k, p[0]]), presetOf(c))}</div>` : ''}<p>${c.goal ? `先到 ${c.goal} 分獲勝` : '一局定勝負'}，每手 ${c.timer} 秒。${on.length ? `開啟的規則：${on.join('、')}。` : '沒有開額外規則。'}</p><details><summary>換角色、換牌面</summary>${zodHTML()}<div style="height:12px"></div>${setsHTML()}</details><div class="bts">${h ? `<button class="btn pri" id="lG" type="button">開始玩${ms.length < c.n ? `（${c.n - ms.length} 位電腦）` : ''}</button>` : '<b style="align-self:center">等房主開始…</b>'}<button class="btn" id="lL" type="button">離開房間</button></div>`;
  if (lobby.html === html && screenNow === 'lobby') return; const open = screenNow === 'lobby' && $('dlg').querySelector('details[open]'), top = $('dlg').scrollTop; dlg(html, true); lobby.html = html; screenNow = 'lobby'; if (open) $('dlg').querySelector('details').open = true; $('dlg').scrollTop = top;
  bindZod($('dlg')); bindSets($('dlg')); $('lC').onclick = () => copyInvite(); if ($('lS')) $('lS').onclick = () => copyInvite(true); $('lL').onclick = () => { const r = room; room = null; closeDlg(); room = r; quit(); };
  bindSeg($('dlg'), (k, v) => { if (k === 'n' && v < ms.length) { toast(`房間裡有 ${ms.length} 個人，不能改成 ${v} 人`); lobby.html = ''; lobby(); return; } room.setCfg({ ...c, ...(k === 'preset' ? PRESETS[v][1] : { [k]: v }) }); });
  if ($('lG')) $('lG').onclick = () => { $('lG').disabled = true; A.init(); room.start(fillSeats).catch(e => { toast(errMsg(e)); lobby.html = ''; lobby(); }); };
}
addEventListener('pagehide', () => { if (room) room.bye(); });

ring(); skin(); home();
(async () => {
  if (invite) { const i = invite; if (i.pw && await doJoin(i.code, i.pw, true)) return; if (screenNow !== 'online') online(i.code, i.pw); return; }
  const last = store.get('last', null); if (last) try { if (await login(false)) { if (await Room.alive(await trans(), last.code)) { if (!(await doJoin(last.code, last.pw, true))) { closeDlg(); home(); } } else { store.del('last'); home(); } } } catch { /* 之後再手動進房 */ }
})();
window.__wild = { get view() { return view; }, get room() { return room; }, get host() { return host; }, pref, solo, Room, fx, hand, onView };

