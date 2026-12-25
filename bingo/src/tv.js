// 夜市賓果・電視搖獎機：電視開房間、負責搖球開獎，大家用手機掃 QR code 進房買卡對號。
// 電視不用登入（用訪客身分連線），也不坐位子；用遙控器的上下左右＋確定就能操作。
// 網址：/bingo/tv.html（電視版 App 直接開這頁）。加 ?net=local 是本機測試（不連網路）。
import * as G from './game.js';
import { BgRoom } from './room.js';
import { Globe, COL, REVEAL, TAIL } from './globe.js';
import { fbTransport, localTransport } from '../../mahjong/src/transport.js';
import { getFirebase } from '../../src/net.js';
import * as A from './audio.js';
import qrcode from 'qrcode-generator';

const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev', $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOCAL = new URLSearchParams(location.search).get('net') === 'local';
const store = { get(k, d) { try { const v = localStorage.getItem('bgtv_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('bgtv_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } } };
const pref = { n: 10, gap: 'normal', fill: false, snd: true, ...store.get('pref', {}) }; const save = () => store.set('pref', pref);
const GAP = { slow: '慢', normal: '普通', fast: '快' }, GAPS = ['slow', 'normal', 'fast'];
// 電視版 App 提供原生中文語音（WebView 沒有瀏覽器語音）；網頁上用瀏覽器語音
const bridge = window.BingoTV;
const say = t => { if (!pref.snd) return; if (bridge && bridge.say) { try { bridge.say(t); return; } catch { /* 改用瀏覽器 */ } } A.say(t); };
const sound = on => { Object.assign(A.set, { sfx: on, voice: on, music: on }); };
sound(pref.snd);
if (bridge) A.init();   // 電視版 App 允許直接播放聲音，不用先按一下

let room = null, globe = null, shown = 0, rkey = '', revealT = 0, winKey = '';
const st = () => room && room.view;

// ---------- 畫面骨架 ----------
$('app').innerHTML = `
<header class="tvh"><h1>夜市賓果<small>電視搖獎機</small></h1><div class="phase" id="phase">準備中…</div><div class="pot"><small>獎池</small><b id="pot">0</b></div></header>
<section class="left"><div id="slot"></div><div class="now" id="now"></div></section>
<section class="right">
  <div class="join"><div class="qr" id="qr"></div><div class="code"><small>手機掃描 QR code 加入，或在「夜市賓果」輸入房號</small><b id="code">------</b><span id="cnt"></span></div></div>
  <div class="tboard" id="tboard"></div>
  <div class="tppl" id="tppl"></div>
</section>
<nav class="ctl" id="ctl" aria-label="搖獎機操作"></nav>
<div id="win" hidden></div>
<p class="ver">版本 ${esc(VERSION)}</p>`;

// 75 號看板：一次建好，之後只切換亮燈
$('tboard').innerHTML = [...G.LETTERS].map((l, r) => `<div class="row"><b style="--c:${COL[l]}">${l}</b>${Array.from({ length: 15 }, (_, i) => `<span id="n${r * 15 + i + 1}">${r * 15 + i + 1}</span>`).join('')}</div>`).join('');

// ---------- 搖獎機 ----------
const cv = $('cv');
try { globe = new Globe(cv); globe.onHit = A.click; globe.onCue = A.play; globe.idle = 1.5; if (document.fonts) document.fonts.load('60px Bowlby', '0123456789BINGO').then(() => globe.reskin()).catch(() => {}); } catch (e) { console.warn('這台電視不能用 3D', e); globe = null; }
const place = () => { const s = $('slot'); if (!globe || !s) { cv.style.display = 'none'; return; } const b = s.getBoundingClientRect(), k = [b.left, b.top, b.width, b.height].join(); if (k === place.k) return; place.k = k; cv.style.transform = `translate(${b.left}px,${b.top}px)`; cv.style.width = b.width + 'px'; cv.style.height = b.height + 'px'; globe.size(b.width, b.height); };
let last = performance.now(); (function loop(t) { requestAnimationFrame(loop); const dt = (t - last) / 1000 || 0; last = t; place(); if (globe && !document.hidden) globe.frame(dt); fx(dt); })(last);
const live = () => globe && !document.hidden;

// ---------- 彩帶 ----------
let bits = null;
function confetti() { const c = $('fx'); c.width = innerWidth; c.height = innerHeight; bits = Array.from({ length: 220 }, (_, i) => ({ x: innerWidth * (i % 2), y: innerHeight * 0.8, vx: (i % 2 ? -1 : 1) * (200 + Math.random() * innerWidth * 0.8), vy: -400 - Math.random() * innerHeight * 1.1, a: Math.random() * 6, w: 8 + Math.random() * 10, c: Object.values(COL).concat('#ffd25a')[i % 6] })); }
function fx(dt) { if (!bits) return; dt = Math.min(dt, 0.05); const c = $('fx'), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); let on = 0; for (const b of bits) { b.vy += 900 * dt; b.vx *= 1 - 1.1 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += dt * 7; if (b.y < c.height + 20) on++; g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.scale(1, Math.cos(b.a * 1.7)); g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.w / 3, b.w, b.w * 0.66); g.restore(); } if (!on) { bits = null; g.clearRect(0, 0, c.width, c.height); } }

// ---------- 連線、開房 ----------
async function transport() {
  if (LOCAL) return localTransport();
  const { a, auth } = await getFirebase();
  if (a.authStateReady) await a.authStateReady();
  if (!a.currentUser) await auth.signInAnonymously(a);   // 電視不用登入：訪客身分
  return fbTransport({ probe: 'bglobby/000000' });   // 訪客讀不到陸軍棋的 lobby，改用賓果的路徑確認連線
}
const joinUrl = code => `${location.origin}${location.pathname.replace(/tv\.html$/, '')}?${LOCAL ? 'net=local&' : ''}room=${code}`;
async function open() {
  $('phase').textContent = '開房間中…';
  try {
    const t = await transport();
    room = await BgRoom.create(t, '電視搖獎機', { n: pref.n, gap: pref.gap }, { tv: true, hide: true, fill: pref.fill });
  } catch (e) {
    console.error(e); $('phase').textContent = '連不上伺服器';
    ctl(`<p class="msg">連不上伺服器：${esc(e.message || e)}</p><button type="button" data-a="retry">重新連線</button>`); return;
  }
  $('code').textContent = room.code.replace(/(\d{3})(\d{3})/, '$1 $2');
  const q = qrcode(0, 'M'); q.addData(joinUrl(room.code)); q.make(); $('qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  room.on((w, x) => {
    if (w === 'pre') preDraw(x);
    if (w === 'view') onView();
    if (w === 'members' || w === 'meta') paint();
    if (w === 'closed') { room = null; toast('房間關閉了，重新開房'); setTimeout(open, 1500); }
    if (w === 'conn') $('phase').classList.toggle('off', !room.connected);
  });
  if (room.view) onView();
}

// ---------- 開號 ----------
function onView() {
  const v = st(); if (!v) return; const key = v.gid + v.round, k = v.balls.length;
  if (key !== rkey) { const first = !rkey; rkey = key; shown = first ? k : 0; winKey = ''; $('win').hidden = true; if (globe) { globe.reset(v.balls.slice(0, shown)); globe.idle = 0; } }
  if (globe) globe.idle = v.phase === 'play' && !k ? 3.4 : v.phase === 'buy' ? 1.5 : 0;
  if (k > shown && pre && pre.k === k) { shown = k; callPre(); }   // 電視自己先搖過了；最晚在球號送出的這一刻喊號
  if (k > shown && onView.k !== key + '_' + k) {
    onView.k = key + '_' + k; if (k - shown > 1) { shown = k - 1; if (globe) globe.reset(v.balls.slice(0, shown)); }
    const n = v.balls[k - 1], gap = G.GAPS[v.cfg.gap], shake = Math.max(950, gap - 3300); clearTimeout(revealT);
    const done = () => { clearTimeout(revealT); if (room && rkey === key && shown < k) reveal(k); };
    if (live()) globe.draw(n, shake / 1000, Math.max(0.3, (gap - shake) / 1000 - REVEAL - TAIL - 0.1), done); else A.play('roll');
    revealT = setTimeout(done, live() ? shake + REVEAL * 1000 + 700 : 900);
  }
  if (v.phase === 'end' && shown >= k && winKey !== rkey) { clearTimeout(onView.w); onView.w = setTimeout(showWin, 700); }
  paint();
}
// 電視是主持人：先搖球、喊號，喊號那一刻房間才把球號送給手機（手機收到就直接亮號）
let pre = null;
// 喊號（每顆只喊一次）：搖獎動畫跑完、或球號送出給手機，哪個先到就那時候喊
function callPre() { if (!pre || pre.said) return; pre.said = true; clearTimeout(revealT); A.play('ball'); say(`${G.letter(pre.n)}，${pre.n} 號`); paint(); }
function preDraw({ n, lead }) {
  const v = st(); if (!v) return; const key = rkey, k = v.balls.length + 1; pre = { k, n }; clearTimeout(revealT);
  const shake = Math.max(300, lead - REVEAL * 1000), done = () => { if (pre && pre.k === k && rkey === key) callPre(); };
  if (live()) globe.draw(n, shake / 1000, 0.6, done); else A.play('roll');
  revealT = setTimeout(done, lead + 400);
}
function reveal(k) {
  const v = st(), n = v.balls[k - 1]; shown = k; A.play('ball'); say(`${G.letter(n)}，${n} 號`); paint();
  if (v.phase === 'end' && v.balls.length === k) setTimeout(() => { if (st() === v || (st() && st().gid + st().round === rkey)) showWin(); }, 700);
}

// ---------- 畫面更新 ----------
const set = (id, html) => { const e = $(id); if (e && e._h !== html) { e._h = html; e.innerHTML = html; } };
const ballHTML = n => `<span class="tball" style="--c:${COL[G.letter(n)]}"><i>${G.letter(n)}</i>${n}</span>`;
function paint() {
  const v = st(); if (!v) return;
  const balls = v.balls.slice(0, shown), hit = new Set(balls), cur = balls.at(-1), over = v.phase === 'end' && shown >= v.balls.length;
  const ph = v.phase === 'end' && !over ? 'play' : v.phase, seats = v.seats, bought = seats.filter(s => s.cards.length);
  $('pot').textContent = G.pot(v).toLocaleString();
  $('phase').textContent = ph === 'buy' ? `第 ${v.round} 場・連 ${G.needOf(v)} 條賓果・等大家買卡（${bought.length}/${seats.length} 人買好）` : ph === 'play' ? `第 ${v.round} 場・連 ${G.needOf(v)} 條賓果・開獎中　已開 ${shown} 顆` : `第 ${v.round} 場・開獎結束`;
  for (let i = 1; i <= 75; i++) { const e = $('n' + i); e.className = hit.has(i) ? (i === cur ? 'on cur' : 'on') : ''; }
  set('now', cur ? `${ballHTML(cur)}<div class="last"><small>最近開出</small>${balls.slice(-6, -1).reverse().map(ballHTML).join('')}</div>` : `<p class="idle">${ph === 'buy' ? '大家買好卡、按「準備好了」，再按下面的「開始搖獎」' : '準備開出第一顆球…'}</p>`);
  const hs = G.humans(v).length;
  $('cnt').textContent = `${hs} 位玩家${seats.some(s => s.ai) ? `＋${seats.filter(s => s.ai).length} 位電腦` : ''}（上限 ${v.cfg.n} 人）`;
  set('tppl', seats.length ? seats.map(s => {
    let tag = '';
    if (ph === 'buy') tag = !s.cards.length ? '挑卡中' : s.ready || s.ai ? `${s.cards.length} 張・準備好了` : `${s.cards.length} 張・還沒準備`;
    else { const best = s.cards.length ? Math.min(...s.cards.map(c => G.near(G.card(v.seed, c), hit, G.needOf(v)).best)) : 9; tag = over && v.win.some(w => w.s === s.id) ? '賓果！' : best === 1 ? '差 1 個！' : best < 9 ? `還差 ${best} 個` : '沒買卡'; }
    const hot = /差 1|賓果/.test(tag) ? ' hot' : '', off = s.off ? ' off' : '';
    return `<div class="tp${hot}${off}"><i>${G.FOODS[s.av]}</i><b>${esc(s.name)}</b><small>${tag}${s.off ? '・斷線' : ''}</small></div>`;
  }).join('') : '<p class="empty">還沒有人進來。拿出手機掃左上角的 QR code 就能加入！</p>');
  ctlPaint(v, ph, over);
}

// ---------- 遙控器操作列 ----------
function ctl(html) { const c = $('ctl'), had = document.activeElement && c.contains(document.activeElement) ? document.activeElement.dataset.a : null; if (c._h === html) return; c._h = html; c.innerHTML = html; const b = (had && c.querySelector(`[data-a="${had}"]`)) || c.querySelector('button:not([disabled])'); if (b && (!document.activeElement || document.activeElement === document.body || had)) b.focus(); }
function ctlPaint(v, ph, over) {
  const notReady = v.seats.filter(s => !(s.cards.length && (s.ready || s.off))).length, ok = v.seats.length >= G.MIN_N && !notReady;
  const main = ph === 'buy'
    ? `<button type="button" class="pri" data-a="go" ${ok ? '' : 'disabled'}>${ok ? '開始搖獎' : v.seats.length < G.MIN_N ? '等玩家進來…' : `還有 ${notReady} 人沒準備好`}</button>`
    : over ? '<button type="button" class="pri" data-a="next">開下一場</button>' : '<button type="button" class="pri" disabled>開獎中…</button>';
  ctl(`${main}
    <button type="button" data-a="gap">速度：${GAP[v.cfg.gap]}</button>
    ${ph === 'buy' ? `<button type="button" data-a="need">賓果：連 ${G.needOf(v)} 條</button>` : ''}
    <button type="button" data-a="fill" aria-pressed="${!!v.fill}">電腦補位：${v.fill ? '開' : '關'}</button>
    <button type="button" data-a="nm" aria-label="人數上限減少">－</button><span class="nv">上限 ${v.cfg.n} 人</span><button type="button" data-a="np" aria-label="人數上限增加">＋</button>
    <button type="button" data-a="snd">聲音：${pref.snd ? '開' : '關'}</button>
    ${ph === 'buy' && !ok && v.seats.length < G.MIN_N ? `<p class="msg">至少要 ${G.MIN_N} 位玩家才能開始（人不夠可以開「電腦補位」）</p>` : ''}`);
  // 「開始搖獎」剛變成可以按：遙控器焦點直接跳過去，按確定就開始
  if (ph === 'buy' && ok && !ctlPaint.ok) { const g = document.querySelector('#ctl [data-a=go]'); if (g && $('win').hidden) g.focus(); }
  ctlPaint.ok = ph === 'buy' && ok;
}

const acts = {
  retry: () => open(),
  go: () => room.ctl({ go: true }),
  need: () => { const n = G.needOf(st()) % 3 + 1; pref.need = n; save(); room.ctl({ need: n }); },
  next: () => room.ctl({ next: true }),
  gap: () => { const v = st(), g = GAPS[(GAPS.indexOf(v.cfg.gap) + 1) % 3]; pref.gap = g; save(); room.ctl({ gap: g }); },
  fill: () => { const f = !st().fill; pref.fill = f; save(); room.ctl({ fill: f }); },
  nm: () => { const n = Math.max(G.MIN_N, st().cfg.n - 1); pref.n = n; save(); room.ctl({ n }); },
  np: () => { const n = Math.min(G.MAX_N, st().cfg.n + 1); pref.n = n; save(); room.ctl({ n }); },
  snd: () => { pref.snd = !pref.snd; save(); sound(pref.snd); A.init(); paint(); },
  closewin: () => { $('win').hidden = true; paint(); },
};
document.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b || b.disabled) return; A.init(); A.play('tap'); const f = acts[b.dataset.a]; if (f) f(); });

// 遙控器方向鍵：找那個方向上最近的按鈕（電視的網頁不會自己移動焦點）
const FOCUS = 'button:not([disabled])';
function move(dx, dy) {
  const all = [...document.querySelectorAll(FOCUS)].filter(b => b.offsetParent && !(b.closest('#win') && $('win').hidden) && (!$('win').hidden ? b.closest('#win') : true));
  const cur = document.activeElement && all.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) { if (all[0]) all[0].focus(); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bd = 1e9;
  for (const b of all) { if (b === cur) continue; const q = b.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy; const along = dx ? x * dx : y * dy, side = dx ? Math.abs(y) : Math.abs(x); if (along <= 4) continue; const d = along + side * 2.5; if (d < bd) { bd = d; best = b; } }
  if (best) { best.focus(); A.init(); }
}
addEventListener('keydown', e => {
  const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (k) { e.preventDefault(); move(...k); return; }
  if ((e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack') && !$('win').hidden) { e.preventDefault(); acts.closewin(); }
  A.init();
});
// 電視版 App 按「返回」時先問網頁：中獎畫面開著就先關掉（回傳 true 表示網頁處理掉了）
window.bingoBack = () => { if (!$('win').hidden) { acts.closewin(); return true; } return false; };

// ---------- 中獎畫面 ----------
function cardHTML(v, no, lines) {
  const cd = G.card(v.seed, no), hit = new Set(v.balls), ln = new Set(lines.flat());
  return `<div class="tcard">${[...G.LETTERS].map(l => `<b style="--c:${COL[l]}">${l}</b>`).join('')}${cd.map((n, i) => `<span class="${!n || hit.has(n) ? 'on' : ''}${ln.has(i) ? ' ln' : ''}">${n || '★'}</span>`).join('')}</div>`;
}
function showWin() {
  const v = st(); if (!v || v.phase !== 'end' || winKey === rkey) return; winKey = rkey;
  const ws = v.seats.filter(s => v.win.some(w => w.s === s.id));
  $('win').innerHTML = `<div class="wbox"><h2>賓果！</h2><p class="who">${ws.map(s => `<span><i>${G.FOODS[s.av]}</i>${esc(s.name)}</span>`).join('')}</p>
    <p class="prize">${ws.length > 1 ? `${ws.length} 人平分，每人` : '贏得'} <b>${(v.prize || 0).toLocaleString()}</b> 金幣・開到第 ${v.balls.length} 顆</p>
    <div class="tcards">${v.win.slice(0, 3).map(w => cardHTML(v, v.seats.find(s => s.id === w.s).cards[w.c], w.l)).join('')}</div>
    <div class="twb"><button type="button" class="pri" data-a="next">開下一場</button><button type="button" data-a="closewin">看看號碼</button></div></div>`;
  $('win').hidden = false; A.play('win'); say(`賓果！恭喜 ${ws.map(s => s.name).join('、')}`); confetti();
  const b = $('win').querySelector('.pri'); if (b) b.focus();
}

const toast = t => { const e = document.createElement('div'); e.textContent = t; $('toasts').append(e); setTimeout(() => e.remove(), 3000); };
addEventListener('pagehide', () => { if (room) room.bye(); });
open();
