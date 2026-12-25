// 夜市賓果：畫面與流程
import * as G from './game.js';
import { BgRoom } from './room.js';
import { Globe, COL, REVEAL, TAIL } from './globe.js';
import { fbTransport, localTransport, memTransport } from '../../mahjong/src/transport.js';
import { currentUser, googleSignIn, memoryHub } from '../../src/net.js';
import * as A from './audio.js';
import { papers } from './paper.js';
import { Fortune } from './fortune.js';
import { joinClub } from '../../shared/club-gate-game.js';

const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev', $ = id => document.getElementById(id);
// 桌遊俱樂部：來客數限制、對局紀錄、意見回饋、錯誤回報（後台看得到）
const club = joinClub('bingo', VERSION, { back: '../' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem('bg_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('bg_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } }, del(k) { try { localStorage.removeItem('bg_' + k); } catch { /* 無痕 */ } } };
const params = new URLSearchParams(location.search), LOCAL = params.get('net') === 'local' || typeof __PREVIEW__ !== 'undefined';
const toast = (t, ms = 3000) => { const e = document.createElement('div'); e.textContent = t; $('toasts').append(e); setTimeout(() => e.remove(), ms); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 暱稱（跟桌遊俱樂部共用）、邀請連結 ----------
let nick = store.get('nick', ''), invite = params.get('room');
try { nick = JSON.parse(localStorage.getItem('club_nick') || 'null') || nick; } catch { /* 沒有 */ }
{ const m = location.hash.match(/club=([\w-]+)/); if (m) try { let b = m[1].replace(/-/g, '+').replace(/_/g, '/'); b += '==='.slice((b.length + 3) % 4); const d = JSON.parse(decodeURIComponent(escape(atob(b)))); if (d.n) nick = String(d.n); } catch { /* 格式不對 */ }
  if (!invite) try { invite = sessionStorage.getItem('bg_invite'); sessionStorage.removeItem('bg_invite'); } catch { /* 無法存取 */ }
  if (m || params.get('room')) history.replaceState(null, '', location.pathname + (LOCAL ? '?net=local' : '')); }
nick = String(nick || '玩家' + (100 + G.rnd(900))).slice(0, 12); store.set('nick', nick);
const pref = { n: 4, gap: 'normal', need: 1, hide: false, sn: 4, sgap: 'normal', sneed: 1, snd: { ...A.set }, ...store.get('pref', {}) }, save = () => store.set('pref', pref); Object.assign(A.set, pref.snd);

// ---------- 搖球機 ----------
const cv = $('cv'), small = () => innerWidth <= 700 || innerHeight <= 560; let globe = null, dead = false, isSmall = small();
// 螢幕小：不建立也不畫搖獎機，只留開出的球和賓果卡
function needGlobe() {
  if (globe || dead || !$('slot')) return; try { globe = new Globe(cv); } catch (e) { console.warn('這台裝置不能用 3D', e); dead = true; return; } globe.onHit = A.click; globe.onCue = A.play;
  if (document.fonts) document.fonts.load('60px Bowlby', '0123456789BINGO').then(() => globe.reskin()).catch(() => {}); if (room && st()) { globe.reset(st().balls.slice(0, shown)); globe.idle = 0; } else globe.idle = 1.5;
}
const place = () => { const s = $('slot'); cv.style.display = s && globe ? '' : 'none'; if (!s || !globe) return; const b = s.getBoundingClientRect(), k = [b.left, b.top + scrollY, b.width, b.height].join(); if (k === place.k) return; place.k = k; cv.style.transform = `translate(${b.left + scrollX}px,${b.top + scrollY}px)`; cv.style.width = b.width + 'px'; cv.style.height = b.height + 'px'; globe.size(b.width, b.height); };
const live = () => globe && $('slot') && !document.hidden;
addEventListener('resize', () => { if (small() === isSmall) return; isSmall = small(); document.body.classList.toggle('small', isSmall); if (room) { const v = st(); if ($('main')) $('main').dataset.m = ''; if (v && globe) { onView.k = ''; globe.reset(v.balls.slice(0, shown)); } if (v) onView(); } else home(); });
let last = performance.now(); (function loop(t) { requestAnimationFrame(loop); const dt = (t - last) / 1000 || 0; last = t; place(); if (globe && $('slot')) globe.frame(dt); fxFrame(dt); })(last);

// ---------- 彩帶 ----------
var bits; function confetti(n = 170) { if (calm) return; const c = $('fx'); c.width = innerWidth; c.height = innerHeight; bits = Array.from({ length: n }, (_, i) => ({ x: innerWidth * (i % 2), y: innerHeight * 0.75, vx: (i % 2 ? -1 : 1) * (200 + Math.random() * innerWidth * 0.8), vy: -400 - Math.random() * innerHeight * 1.1, a: Math.random() * 6, w: 6 + Math.random() * 8, c: Object.values(COL).concat('#ffd25a')[i % 6] })); }
function fxFrame(dt) { if (!bits) return; dt = Math.min(dt, 0.05); const c = $('fx'), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); let on = 0; for (const b of bits) { b.vy += 900 * dt; b.vx *= 1 - 1.1 * dt; b.vy *= 1 - 0.7 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 7; if (b.y < c.height + 20) on++; g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.a * 1.7)); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.w / 3, b.w, b.w * 0.66); g.restore(); } if (!on) bits = null; }

// ---------- 狀態 ----------
let room = null, solo = false, shown = 0, rkey = '', sel = [], page = 0, winOpen = false, T = null, rooms = null, unList = null, revealAt = 0, dlgName = '';
const set = (id, html) => { const e = $(id); if (e && e._h !== html) { e._h = html; e.innerHTML = html; } };
const st = () => room && room.view, hitSet = () => new Set(st().balls.slice(0, shown));
const face = s => `<i class="av">${G.FOODS[s.av]}</i>`;
const ball = (n, c = '') => `<span class="ball ${c}" role="img" aria-label="${G.letter(n)} ${n}" style="background-position:${((n - 1) % 10) / 9 * 100}% ${Math.floor((n - 1) / 10) / 7 * 100}%"></span>`;

// ---------- 賓果卡 ----------
function cardHTML(no, o = {}) {
  const v = st(), cd = G.card(v.seed, no), hit = o.hit || new Set(), need = G.needOf(v), nr = o.hit ? G.near(cd, hit, need) : null, drawn = o.lines || (nr && nr.done && need > 1 ? G.fullLines(cd, hit) : []), ln = new Set((o.lines || []).flat()), fresh = o.fresh;
  const cells = cd.map((n, i) => { const on = !n || hit.has(n); return `<div class="${on ? 'on' : ''} ${n && n === fresh ? 'new' : ''} ${ln.has(i) ? 'ln' : ''} ${nr && !o.done && !on && nr.want.has(n) ? 'want' : ''}">${n ? `<span class="${n < 10 ? 'd1' : 'd2'}">${n}</span>` : '<em>免費</em>'}${on ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><use href="#o${(i + no) % 3}"/></svg>` : ''}</div>`; }).join('');
  const P = i => [(i % 5) * 20 + 10, Math.floor(i / 5) * 20 + 10], strike = drawn.map(l => { const [a, b] = P(l[0]), [c, d] = P(l[4]); return `<line x1="${a - Math.sign(c - a) * 7}" y1="${b - Math.sign(d - b) * 7}" x2="${c + Math.sign(c - a) * 7}" y2="${d + Math.sign(d - b) * 7}"/>`; }).join('');
  const tag = o.lines ? '賓果！' : nr && nr.best === 1 ? `差 1 個：${[...nr.want].sort((a, b) => a - b).slice(0, 4).join('、')}` : nr ? `${nr.done && need > 1 ? `已連 ${nr.done} 條，` : ''}還差 ${nr.best} 個` : '';
  return `<div class="card p${no % 4} ${nr && nr.best === 1 && !o.done ? 'hot' : ''} ${o.cls || ''}"><div class="bd"><div class="hd">${[...G.LETTERS].map(l => `<b style="--c:${COL[l]}">${l}</b>`).join('')}</div><div class="gr">${cells}${strike ? `<svg class="strike" viewBox="0 0 100 100" preserveAspectRatio="none">${strike}</svg>` : ''}</div></div><footer><span>No.${String(no).padStart(6, '0')}</span><b>${tag}</b></footer></div>`;
}

// ---------- 首頁 ----------
const seg = (k, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-a="pref" data-k="${k}" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('')}</div>`;
const num = (k, v, min) => `<div class="num"><button type="button" data-a="num" data-k="${k}" data-d="-1" ${v <= min ? 'disabled' : ''} aria-label="減少">－</button><b>${v} 人</b><button type="button" data-a="num" data-k="${k}" data-d="1" ${v >= G.MAX_N ? 'disabled' : ''} aria-label="增加">＋</button></div>`;
const GAP = [['slow', '慢'], ['normal', '普通'], ['fast', '快']];
function home() {
  room = null; winOpen = false; endWin(); rkey = ''; document.body.className = 'home' + (isSmall ? ' small' : ''); place.k = ''; if (globe) { globe.reset(); globe.idle = 1.5; }
  $('app').innerHTML = `<main class="hm"><section class="hero"><h1>夜市賓果</h1><p>挑幾張賓果卡，等賓果機開號。最先連成一條線的人中大賓果！</p>${isSmall ? '' : '<div id="slot"></div>'}</section><section class="menu" id="menu"></section></main><p class="ver">${esc(VERSION)}　金幣只是遊戲積分，沒有金錢價值</p>`; menu(); list(); needGlobe();
}
function menu() {
  if (!$('menu')) return; const l = store.get('last', null);
  set('menu', `<div class="top"><label>暱稱 <input id="nk" maxlength="12" value="${esc(nick)}" autocomplete="off"></label><a href="../">回桌遊俱樂部</a></div>
  <div class="box"><h2>現在的房間</h2><div id="rooms"></div><form id="jf"><input id="cd" inputmode="numeric" maxlength="6" placeholder="輸入 6 位數房號" aria-label="房號"><button class="btn sm">加入</button></form>${l ? `<button class="btn alt sm" data-a="join" data-c="${esc(l)}" type="button">回到房間 ${esc(l)}</button>` : ''}</div>
  <div class="box"><h2>開新房間</h2><div class="row"><span>幾個人玩</span>${num('n', pref.n, G.MIN_N)}</div><div class="row"><span>搖球速度</span>${seg('gap', GAP, pref.gap)}</div><div class="row"><span>連幾條賓果</span>${seg('need', [[1, '1 條'], [2, '2 條'], [3, '3 條']], pref.need)}</div><div class="row"><span>誰能進來</span>${seg('hide', [[false, '大家都可以'], [true, '有連結的人']], pref.hide)}</div><button class="btn" data-a="create" type="button">開房間</button></div>
  <div class="box"><h2>自己跟電腦玩</h2><div class="row"><span>幾個人玩</span>${num('sn', pref.sn, G.MIN_N)}</div><div class="row"><span>搖球速度</span>${seg('sgap', GAP, pref.sgap)}</div><div class="row"><span>連幾條賓果</span>${seg('sneed', [[1, '1 條'], [2, '2 條'], [3, '3 條']], pref.sneed)}</div><button class="btn alt" data-a="solo" type="button">馬上開始</button></div>`); listHTML();
}
const PH = { buy: '買卡中', play: '搖球中', end: '等下一場' };
const listHTML = () => set('rooms', !rooms ? `<p>登入後就能看到開著的房間。</p><button class="btn sm" data-a="login" type="button">用 Google 登入</button>` : rooms === 'wait' ? '<p>找房間中…</p>' : rooms.length ? rooms.map(r => `<div class="rm"><span><b>${esc(r.name)}的房間</b><small>${r.c}／${r.n} 人，連 ${r.w || 1} 條，${PH[r.st] || ''}</small></span><button class="btn sm" data-a="join" data-c="${r.code}" type="button" ${r.c >= r.n ? 'disabled' : ''}>${r.c >= r.n ? '滿了' : '進去'}</button></div>`).join('') : '<p>現在沒有公開的房間，開一間等朋友來吧。</p>');
async function list() { try { if (await login(false)) { if (!rooms) rooms = 'wait'; listHTML(); const t = await trans(); if (room || unList) return; unList = BgRoom.listen(t, v => { rooms = v; listHTML(); }); } } catch (e) { console.warn(e); rooms = null; set('rooms', `<p>連不上伺服器：${esc(err(e))}</p>`); } }
async function login(ask) { if (LOCAL) return true; const u = await currentUser(); if (u && !u.isAnonymous) return true; if (!ask) return false; if (invite) try { sessionStorage.setItem('bg_invite', invite); } catch { /* 無法存取 */ } return !!(await googleSignIn()); }
const trans = async () => T || (T = LOCAL ? await localTransport() : await fbTransport());
const err = e => ({ 'auth/popup-closed-by-user': '登入視窗被關掉了，請再試一次', 'auth/network-request-failed': '網路連線失敗，請再試一次' }[e.code] || (/permission/i.test(e.message || '') ? '房間已經關閉，或沒有權限' : e.message || String(e)));
let busy = false;
async function go(f) { if (busy) return; busy = true; document.body.classList.add('busy'); A.init(); try { await f(); } catch (e) { console.error(e); toast(err(e), 4500); } busy = false; document.body.classList.remove('busy'); }
const needLogin = async () => { if (!(await login(true))) throw new Error('要先登入 Google 才能進房間'); return trans(); };
const create = () => go(async () => bind(await BgRoom.create(await needLogin(), nick, { n: pref.n, gap: pref.gap, need: pref.need }, { hide: pref.hide })));
const join = c => go(async () => { try { bind(await BgRoom.join(await needLogin(), c, nick)); invite = null; } catch (e) { if (e.fatal && store.get('last', null) === String(c)) { store.del('last'); menu(); } throw e; } });
const playSolo = () => go(async () => bind(await BgRoom.create(memTransport(memoryHub(), 'me'), nick, { n: pref.sn, gap: pref.sgap, need: pref.sneed }, { fill: true }), true));

// ---------- 房間 ----------
function bind(r, alone = false) {
  if (unList) { unList(); unList = null; } close(); room = r; solo = alone; shown = 0; rkey = ''; sel = []; winOpen = false; if (!solo) store.set('last', r.code); document.body.className = 'game' + (isSmall ? ' small' : ''); scrollTo(0, 0);
  $('app').innerHTML = `<header id="bar"></header><div id="ppl"></div><div id="wish"></div><main id="main"></main><div id="foot"></div><div id="foot2"></div><div id="win" hidden><canvas id="fc"></canvas><div id="wi"></div></div><div id="conn" hidden>網路不穩，重新連線中…買好的卡會照樣幫你對號</div>`; place.k = '';
  const prev = {};
  r.on((w, x) => {
    if (room !== r) return;
    if (w === 'closed' || w === 'kicked') { const k = w === 'kicked'; if (k) r.leave(); store.del('last'); home(); toast(k ? '房主請你離開這個房間' : '房間已經關閉'); return; }
    if (w === 'view') onView(); if (w === 'meta') paint();
    if (w === 'conn') { clearTimeout(bind.t); if (r.connected) $('conn').hidden = true; else bind.t = setTimeout(() => { if (room === r && !r.connected) $('conn').hidden = false; }, 1500); }
    if (w === 'members') for (const [u, m] of Object.entries(r.members)) { if (u !== r.uid && prev[u] === true && !m.online) toast(`${m.name} 斷線了`); prev[u] = !!m.online; }
    if (w === 'chat') { const s = st() && st().seats.find(q => q.uid === x.uid), e = s && document.querySelector(`[data-s="${s.id}"]`); if (e) { const b = document.createElement('div'), q = e.getBoundingClientRect(); b.className = 'pop'; b.textContent = x.text; b.style.cssText = `left:${Math.max(8, q.left)}px;top:${q.bottom}px`; document.body.append(b); setTimeout(() => b.remove(), 2200); } }
  });
  if (r.view) onView(); else set('main', '<p class="wait">進房中…</p>');
  // 同時有人搶走最後一個位子：沒有座位就退出來
  setTimeout(() => { if (room === r && r.view && !r.me && G.humans(r.view).length >= r.view.cfg.n) { leave(); toast('這間房剛好滿了'); } }, 9000);
}
async function leave() { const r = room; store.del('last'); home(); if (r) await r.leave().catch(() => {}); }
const myNear = h => { const m = room.me; return m && m.cards.length ? Math.min(...m.cards.map(n => G.near(G.card(st().seed, n), h, G.needOf(st())).best)) : 9; };
function onView() {
  const v = st(), key = v.gid + v.round, k = v.balls.length;
  if (key !== rkey) { const first = !rkey; rkey = key; sel = []; page = 0; winOpen = false; endWin(); shown = first ? k : 0; if (globe) { globe.reset(v.balls.slice(0, shown)); globe.idle = 0; } if (first && v.phase === 'end') setTimeout(() => { if (room && rkey === key) openWin(true); }, 300); }
  if (globe) globe.idle = v.phase === 'play' && !k ? 3.4 : 0;
  if (k > shown && onView.k !== key + '_' + k) {
    { onView.k = key + '_' + k; if (k - shown > 1) { shown = k - 1; if (globe) globe.reset(v.balls.slice(0, shown)); }
      // 電視帶頭開獎：電視已經搖完、喊號了，手機收到就直接亮號（不再自己搖一次，才不會比電視慢、也不會比電視快）
      if (v.led) { clearTimeout(revealAt); if (globe) globe.reset(v.balls.slice(0, k)); reveal(k); } else {
      const n = v.balls[k - 1], gap = G.GAPS[v.cfg.gap], shake = Math.max(950, gap - 3300); clearTimeout(revealAt); const done = () => { clearTimeout(revealAt); if (room && rkey === key && shown < k) reveal(k); };
      if (live()) globe.draw(n, shake / 1000, Math.max(0.3, (gap - shake) / 1000 - REVEAL - TAIL - 0.1), done); revealAt = setTimeout(done, live() ? shake + REVEAL * 1000 + 700 : document.hidden ? 250 : 900); if (!live()) A.play('roll'); } } // 計時器是保險：分頁在背景時動畫不會跑
  }
  paint();
}
function reveal(k) {
  const v = st(), n = v.balls[k - 1], before = myNear(hitSet()), old = hitSet(); shown = k; const h = hitSet(), m = room.me; A.play('ball'); A.say(`${G.letter(n)}，${n} 號`);
  if (m && m.cards.some(c => G.card(v.seed, c).includes(n) && !old.has(n))) setTimeout(() => A.play('mark'), 260); if (before > 1 && myNear(h) === 1) setTimeout(() => A.play('near'), 520);
  paint(); if (v.phase === 'end' && v.balls.length === k) { const key = rkey; setTimeout(() => { if (room && rkey === key) openWin(); }, v.led ? 700 : 1300); }
}
// 財神爺牽著得主出場；stage 0 走紅毯、1 亮出號碼和名字
let god = null, stage = 1, godOK = true;
function openWin(quiet) {
  winOpen = true; const v = st(), key = rkey, ws = v.seats.filter(s => v.win.some(w => w.s === s.id)), mine = ws.some(s => s === room.me), last = v.balls.at(-1);
  try { club.round({ mode: 'online', np: v.seats.length, cards: room.me && room.me.cards ? room.me.cards.length : undefined, won: mine, balls: v.balls.length }, 'b' + key); quiet = quiet || calm; stage = quiet ? 1 : 0; document.body.classList.add('won'); } catch (e) { console.warn(e); }
  const hit = () => { if (rkey !== key || !winOpen) return; stage = 1; A.play('win'); A.say(`賓果！${mine ? '你' : ws.map(s => s.name).join('、')}，中獎號碼 ${G.letter(last)}，${last} 號，恭喜中大賓果！`); confetti(mine ? 260 : 120); paint(); };
  paint(); if (!ws.length) { stage = 1; paint(); return; }
  try {
    if (!godOK) throw 0; if (!god) { const c = document.createElement('canvas'); god = new Fortune(c); } const old = $('fc'); if (old !== god.cv) { god.cv.id = 'fc'; old.replaceWith(god.cv); }
    god.cue = c => { if (c === 'hit') hit(); else A.play(c); }; if (!quiet) A.say('財神到！');
    god.start({ winners: ws.map(s => { const w = v.win.find(x => x.s === s.id); return { seat: s, no: s.cards[w.c], lines: w.l }; }), seed: v.seed, hit: new Set(v.balls), last, skip: quiet, free: () => { const e = $('stg'); return e && e.getBoundingClientRect(); } });
  } catch (e) { if (e) console.warn('不能播 3D 動畫', e); godOK = false; if (!quiet) hit(); else paint(); }
}
const endWin = () => { if (god) god.stop(); document.body.classList.remove('won'); if ($('win')) { $('win').hidden = true; if ($('wi')) $('wi')._h = ''; } };

// ---------- 畫面 ----------
function paint() {
  const v = st(); if (!v || !$('bar')) return; const m = room.me, host = room.isHost, h = hitSet(), over = v.phase === 'end' && shown >= v.balls.length, ph = v.phase === 'end' && !over ? 'play' : v.phase;
  const coins = m ? m.coins - (v.phase === 'end' && !over && v.win.some(w => w.s === m.id) ? v.prize : 0) : 0;
  set('bar', `<button class="ic" data-a="menu" type="button" aria-label="選單">☰</button><div class="ti"><b>${solo ? '跟電腦玩' : `房號 <em>${room.code}</em>`}</b><small>第 ${v.round} 場・連 ${G.needOf(v)} 條${isSmall ? `<span>獎池 <i>${G.pot(v)}</i></span><span>金幣 <i>${coins}</i></span>` : ''}</small></div><div class="pot"><small>獎池</small><b>${G.pot(v)}</b></div><div class="pot me"><small>我的金幣</small><b>${coins}</b></div><button class="ic" data-a="snd" type="button" aria-label="聲音">${pref.snd.sfx || pref.snd.music || pref.snd.voice ? '🔊' : '🔇'}</button>${solo ? '' : `<button class="btn sm" data-a="invite" type="button">${isSmall ? '邀請' : '邀請朋友'}</button>`}`);
  set('ppl', v.seats.map(s => {
    let t = '', c = ''; if (ph === 'buy') { t = s.ready ? `${s.cards.length} 張，準備好了` : s.cards.length ? `買了 ${s.cards.length} 張` : '選卡中'; c = s.ready ? 'ok' : ''; } else if (s.wait) t = '等下一場'; else if (over) { const w = v.win.some(x => x.s === s.id); t = w ? '大賓果！' : s.ready ? '要玩下一場' : '還沒決定'; c = w ? 'won' : s.ready ? 'ok' : ''; } else { const b = Math.min(...s.cards.map(n => G.near(G.card(v.seed, n), h, G.needOf(v)).best)); const q = b === 1 ? [...new Set(s.cards.flatMap(n => [...G.near(G.card(v.seed, n), h, G.needOf(v)).want]))].sort((x, y) => x - y) : []; t = q.length ? `等 ${q.slice(0, 5).join('、')}${q.length > 5 ? '…' : ''}` : `${s.cards.length} 張，差 ${b} 個`; c = b === 1 ? 'hot' : ''; }
    if (s.out) t = '離開了，' + (ph === 'play' ? '電腦接手' : ''); else if (s.off) t = '斷線，' + (s.cards.length ? '電腦接手' : '等他回來'); return `<div class="pp ${c} ${s.uid === room.uid ? 'me' : ''} ${s.off ? 'off' : ''}" data-s="${s.id}">${face(s)}<span><b>${esc(s.name)}${s.wins ? `<i>${s.wins} 勝</i>` : ''}</b><small>${t}</small></span></div>`;
  }).join('') + (ph === 'buy' ? `<div class="pp no">${v.seats.length < v.cfg.n ? `還有 ${v.cfg.n - v.seats.length} 個空位` : `${v.cfg.n} 人到齊`}</div>` : ''));
  const bought = m && m.cards.length, mode = ph === 'buy' ? (bought || !m ? 'ready' : 'shop') : 'play';
  if ($('main').dataset.m !== mode) { $('main').dataset.m = mode; $('main')._h = ''; $('main').innerHTML = mode === 'shop' ? '<div class="shop"><div class="sh"><h2>挑你的賓果卡</h2><p id="aid"></p></div><div id="shelf"></div></div>' : `<div id="cl" class="cards"></div><div class="mid">${isSmall ? '' : '<div id="slot"></div>'}<div id="now"></div><div id="rec"></div></div><div id="cr" class="cards"></div><div id="board"></div>`; place.k = ''; scrollTo(0, 0); needGlobe(); }
  if (mode === 'shop') {
    const nos = shelf(m); set('aid', m.aid ? `金幣不夠了，攤位老闆補你到 ${G.MAX_CARDS * G.PRICE} 金幣。` : isSmall ? `每張 ${G.PRICE} 金幣，已選 ${sel.length}／${G.MAX_CARDS}` : `一張 ${G.PRICE} 金幣，最多買 ${G.MAX_CARDS} 張，全場每張都不一樣。已選 ${sel.length} 張，沒選滿會自動補到 ${G.MAX_CARDS} 張。`);
    set('shelf', nos.map(n => `<button type="button" class="pick" data-a="pick" data-n="${n}" aria-pressed="${sel.includes(n)}">${cardHTML(n)}</button>`).join(''));
    set('foot', `<div class="buy"><button class="btn alt" data-a="more" type="button" ${sel.length >= G.MAX_CARDS ? 'disabled' : ''}>換一批</button><button class="btn" data-a="buy" type="button" ${room.pend ? 'disabled' : ''}>${fill(m)}</button></div>`);
  } else {
    const cs = m ? m.cards : [], fresh = v.balls[shown - 1], one = (n, i) => { const w = over && v.win.find(x => x.s === m.id && x.c === i); return cardHTML(n, { hit: h, fresh, done: over, ...(w ? { lines: w.l } : {}) }); };
    $('main').dataset.c = Math.min(cs.length, 5); $('main').dataset.many = cs.length > 4 ? (cs.length > 6 ? 3 : 2) : ''; $('main').style.setProperty('--n', cs.length); if (isSmall) { set('cl', cs.map(one).join('')); set('cr', ''); } else { set('cl', cs.map((n, i) => (i % 2 ? '' : one(n, i))).join('')); set('cr', cs.map((n, i) => (i % 2 ? one(n, i) : '')).join('')); }
    const left = v.seats.filter(s => !s.ready && !s.off && s !== m).map(s => s.name);
    set('now', ph === 'buy' ? `<p>${!m ? '入座中…' : !m.ready ? '卡買好了，按「準備好了」' : left.length ? `等 ${esc(left.slice(0, 3).join('、'))}${left.length > 3 ? ` 等 ${left.length} 人` : ''}準備好` : v.seats.length < v.cfg.n && !v.go && !v.led ? `等人進來，還差 ${v.cfg.n - v.seats.length} 位` : v.led ? '大家都準備好了，等主持人按「開始搖獎」' : '要開始搖球了！'}</p>` : !shown ? `<p>${m && m.wait ? '這場已經開始，先看大家玩，下一場就輪到你' : '搖球機轉起來了…'}</p>` : `<p class="call">${ball(fresh, 'xl')}<span><b>${G.letter(fresh)} ${fresh}</b><small>第 ${shown} 顆${m && m.wait ? '，你下一場加入' : ''}</small></span>${over && !winOpen ? '<button class="btn" data-a="openwin" type="button">看結果</button>' : ''}</p>`);
    set('rec', ph === 'buy' ? '' : v.balls.slice(Math.max(0, shown - 7), Math.max(0, shown - 1)).reverse().map(n => ball(n)).join(''));
    set('board', ph === 'buy' ? '' : [...G.LETTERS].map((l, c) => `<div style="--c:${COL[l]}"><b>${l}</b>${Array.from({ length: 15 }, (_, i) => { const n = c * 15 + i + 1; return `<i class="${h.has(n) ? 'on' : ''} ${n === fresh ? 'new' : ''}">${n}</i>`; }).join('')}</div>`).join(''));
    set('foot', ph === 'buy' ? `${bought ? `<div class="buy">${m.ready ? '<button class="btn alt" data-a="unready" type="button">取消準備</button>' : '<button class="btn alt" data-a="unbuy" type="button">退掉重選</button><button class="btn big" data-a="ready" type="button">準備好了</button>'}</div>` : ''}` : '');
  }
  set('foot2', ph === 'buy' ? ctl(v, host) : '');
  // 聽號碼：開出這些號碼就會賓果
  const want = m && ph === 'play' && !over ? [...new Set(m.cards.flatMap(n => [...G.near(G.card(v.seed, n), h, G.needOf(v)).want]))].sort((a, b) => a - b) : [], min = m && m.cards.length ? myNear(h) : 0;
  set('wish', ph !== 'play' || over || !m || !m.cards.length ? '' : want.length ? `<b>開這${want.length > 1 ? '些' : '個'}號碼，你就賓果！</b><span>${want.map(n => ball(n, 'w')).join('')}</span>` : `<small>最快的一張還差 ${min} 個${isSmall ? '' : '號碼，差 1 個時會在這裡顯示要等的號碼'}</small>`); $('wish').className = want.length ? 'on' : ''; $('wish').hidden = ph === 'buy' || !m || !m.cards.length;
  $('win').hidden = !(winOpen && over); if (winOpen && over) set('wi', winHTML(v, m, h));
  if (dlgName === 'menu') menuDlg();
}
// 一批 10 張：已選的排前面，其餘補新卡到 10 張
const fill = m => { const max = Math.min(G.MAX_CARDS, Math.floor(m.coins / G.PRICE)), k = Math.min(sel.length, max); return k >= max ? `買 ${max} 張${isSmall ? '' : `，${max * G.PRICE} 金幣`}` : k ? `買 ${max} 張（自動補 ${max - k} 張）` : `買 ${max} 張（自動挑）`; };
function shelf(m) { const key = rkey + m.id + page; if (shelf.k !== key) { shelf.k = key; const want = Math.max(0, 10 - sel.length), fresh = []; for (let i = 0; fresh.length < want && i < 40; i++) { const n = m.id * 1000 + (page * 10 + i) % 1000; if (!sel.includes(n)) fresh.push(n); } shelf.v = [...sel, ...fresh]; } return shelf.v; }
function ctl(v, host) {
  if (!host) return solo ? '' : '<p class="hint">人數和電腦補位由房主設定</p>'; const empty = v.cfg.n - v.seats.length, all = v.seats.length >= 2 && v.seats.every(s => s.ready || (s.off && s.cards.length));
  return `<div class="ctl"><div class="row"><span>幾個人玩</span>${num('room', v.cfg.n, Math.max(G.MIN_N, G.humans(v).length))}</div><label class="row"><span>空位由電腦補</span><input type="checkbox" class="sw" data-a="fill" ${v.fill ? 'checked' : ''}></label><div class="row"><span>搖球速度</span>${seg('rgap', GAP, v.cfg.gap)}</div><div class="row"><span>連幾條賓果</span>${seg('rneed', [[1, '1 條'], [2, '2 條'], [3, '3 條']], G.needOf(v))}</div>${empty > 0 && all && !v.go ? '<button class="btn sm" data-a="go" type="button">不等了，現在開始</button>' : ''}</div>`;
}
function winHTML(v, m, h) {
  const ws = v.seats.filter(s => v.win.some(w => w.s === s.id)), mine = m && ws.includes(m), act = v.seats.filter(s => !s.ai && !s.off), wait = act.filter(s => !s.ready && s !== m);
  if (!stage) return `<div class="wb" data-a="skipgod"><h2 class="come">財神到！</h2><div id="stg"></div><p class="tapskip">點畫面跳過</p></div>`;
  const name = ws.map(s => s.name).join('、'), last = v.balls.at(-1), len = Math.max(3, [...name].reduce((t, c) => t + (c.charCodeAt(0) < 256 ? 0.6 : 1), 0));
  return `<div class="wb ${mine ? 'mine' : ''}" role="dialog" aria-label="這場結果"><div class="wt"><h2>恭喜 中大賓果！</h2><p class="name" style="--len:${len.toFixed(1)}">${esc(name)}</p><p class="who">${ws.length > 1 ? '同時連線，' : ''}中獎號碼 ${ball(last)}</p></div>
  <div id="stg">${godOK ? '' : `<div class="wc">${v.win.slice(0, 2).map(w => { const s = v.seats.find(x => x.id === w.s); return s ? cardHTML(s.cards[w.c], { hit: h, done: true, lines: w.l }) : ''; }).join('')}</div>`}</div>
  <div class="wf"><div class="act">${m && m.ready ? `<p>${wait.length ? `等 ${esc(wait.map(s => s.name).join('、'))} 決定` : '準備下一場…'}</p>` : '<button class="btn big" data-a="ready" type="button">玩下一場</button>'}<button class="btn alt" data-a="quit" type="button">退出</button><button class="btn alt" data-a="closewin" type="button">看我的卡</button></div>${room.isHost && wait.length ? `<p class="kick">${wait.map(s => `<button class="lnk" data-a="kick" data-n="${s.id}" type="button">不等 ${esc(s.name)}，請他離開</button>`).join('')}</p>` : ''}</div></div>`;
}

// ---------- 選單、邀請 ----------
const link = () => `${location.origin}${location.pathname}?${LOCAL ? 'net=local&' : ''}room=${room.code}`;
async function inviteNow() { const t = `來玩夜市賓果！點連結直接進房：\n${link()}\n（房號 ${room.code}）`; if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text: t }); } catch { /* 取消 */ } return; } try { await navigator.clipboard.writeText(t); toast('邀請連結已複製，貼給朋友就能進來'); } catch { toast(`房號 ${room.code}`); } }
const dlg = (n, h) => { dlgName = n; set('dlg', `<div class="db" role="dialog">${h}<button class="btn" data-a="close" type="button">關閉</button></div>`); $('dlg').hidden = false; }, close = () => { dlgName = ''; $('dlg').hidden = true; };
const sw = (k, t) => `<label class="row"><span>${t}</span><input type="checkbox" class="sw" data-a="sound" data-k="${k}" ${pref.snd[k] ? 'checked' : ''}></label>`, sndDlg = () => dlg('snd', `<h2>聲音</h2>${sw('voice', '報號語音')}${sw('sfx', '音效')}${sw('music', '背景音樂')}`);
function menuDlg() {
  const v = st(), o = v.seats.filter(s => !s.ai && s.uid !== room.uid);
  dlg('menu', `<h2>${solo ? '跟電腦玩' : '房號 ' + room.code}</h2><p><b>怎麼玩：</b>買 1 到 10 張卡，按「準備好了」。全部的人都準備好就開始搖球。開出的號碼會自動畫圈。橫、直、斜的線（中間是免費格），一張卡上先連成房主設定的條數（1、2 或 3 條）就贏，獎池全拿；同一顆球同時連線就平分。</p><p>全部的人都退出，房間就會關閉。</p>${solo ? '' : `<div class="say">${['👍', '😂', '😭', '🔥', '🙏', '快一點'].map(t => `<button type="button" data-a="say" data-t="${t}">${t}</button>`).join('')}</div>`}${room.isHost && o.length && v.phase !== 'play' ? `<p class="kick">${o.map(s => `<button class="lnk" data-a="kick" data-n="${s.id}" type="button">請 ${esc(s.name)} 離開</button>`).join('')}</p>` : ''}<button class="btn alt" data-a="snd" type="button">聲音設定</button><button class="btn alt" data-a="quit" type="button">退出${solo ? '' : '房間'}</button>`);
}

// ---------- 操作 ----------
const ACT = {
  login: () => go(async () => { await needLogin(); await list(); }), create, solo: playSolo, join: d => join(d.c), menu: menuDlg, snd: sndDlg, close, invite: inviteNow,
  pref: d => { let v = d.v === 'true' ? true : d.v === 'false' ? false : d.v; if (/need$/.test(d.k)) v = +v; if (d.k === 'rgap') room.ctl({ gap: v }); else if (d.k === 'rneed') room.ctl({ need: v }); else { pref[d.k] = v; save(); menu(); } },
  num: d => { if (d.k === 'room') room.ctl({ n: st().cfg.n + +d.d }); else { pref[d.k] = Math.max(G.MIN_N, Math.min(G.MAX_N, pref[d.k] + +d.d)); save(); menu(); } },
  pick: d => { const n = +d.n, i = sel.indexOf(n), max = Math.min(G.MAX_CARDS, Math.floor(room.me.coins / G.PRICE)); if (i >= 0) sel.splice(i, 1); else if (sel.length >= max) return toast(max < G.MAX_CARDS ? `金幣只夠買 ${max} 張` : `每個人最多買 ${G.MAX_CARDS} 張，先取消一張再換`); else sel.push(n); paint(); },
  more: () => { page++; paint(); },
  // 沒選滿 10 張：先用這批沒選的補，不夠再拿新卡，自動補到 10 張（金幣不夠就補到買得起的張數）
  buy: () => { const max = Math.min(G.MAX_CARDS, Math.floor(room.me.coins / G.PRICE)), nos = sel.slice(0, max); for (let i = 0; nos.length < max && i < 1000; i++) { const n = i < shelf.v.length ? shelf.v[i] : room.me.id * 1000 + (page * 10 + i) % 1000; if (!nos.includes(n)) nos.push(n); } if (!nos.length) return; sel = nos; A.play('coin'); room.act({ a: 'buy', nos }); paint(); }, unbuy: () => { sel = []; room.act({ a: 'unbuy' }); }, unready: () => room.act({ a: 'unready' }),
  fill: (d, e) => room.ctl({ fill: e.checked }), go: () => room.ctl({ go: true }), ready: () => { room.act({ a: 'ready' }); if (room && $('win') && !room.isHost) { const b = document.querySelector('[data-a=ready]'); if (b) b.disabled = true; } },
  quit: () => { const v = st(); if (!solo && v && v.phase === 'play' && room.me && room.me.cards.length && dlgName !== 'sure') { dlg('sure', '<h2>這場還沒結束</h2><p>現在退出，你買的卡會由電腦接手到這場結束。</p><button class="btn alt" data-a="quit" type="button">確定退出</button>'); return; } close(); leave(); },
  closewin: () => { winOpen = false; endWin(); paint(); }, openwin: () => openWin(true), skipgod: () => god && god.skip(), kick: d => room.ctl({ kick: +d.n }), say: d => { room.say(d.t); close(); },
  sound: (d, e) => { pref.snd[d.k] = e.checked; Object.assign(A.set, pref.snd); save(); if (room) paint(); },
};
document.addEventListener('click', e => { A.init(); if (e.target === $('dlg')) return close(); const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.type === 'checkbox') return; if (b.dataset.a !== 'buy') A.play('tap'); ACT[b.dataset.a](b.dataset, b); });
document.addEventListener('change', e => { const b = e.target; if (b.dataset.a) ACT[b.dataset.a](b.dataset, b); });
document.addEventListener('input', e => { if (e.target.id === 'nk') { const v = e.target.value.trim(); if (v) { nick = v; store.set('nick', v); } } });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'jf') join($('cd').value); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
addEventListener('pagehide', () => { if (room) room.bye(); });
$('lights').innerHTML = `<svg viewBox="0 0 1200 90" preserveAspectRatio="none"><path d="M0 8Q150 78 300 14T600 14T900 14T1200 8" /></svg>`;
papers(); home();
(async () => { if (invite) { const c = invite; if (await login(false).catch(() => false)) return join(c); dlg('inv', `<h2>朋友邀請你玩賓果</h2><p>房號 ${esc(c)}。登入後就會直接進房。</p><button class="btn" data-a="join" data-c="${esc(c)}" type="button">用 Google 登入並進房</button>`); return; } const l = store.get('last', null); if (l && !LOCAL && await login(false).catch(() => false)) join(l); })();
window.__bg = { get room() { return room; }, get globe() { return globe; }, get god() { return god; }, openWin, BgRoom, confetti };

