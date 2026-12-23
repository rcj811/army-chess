// 排7接龍：畫面與流程
import { SUITS, SUIT_NAMES, RANKS, suit, rank, red, cardName, whyNot, DEFAULT_CFG } from './game.js';
import { LEVELS } from './ai.js';
import { Host } from './host.js';
import { Room } from './room.js';
import * as A from './audio.js';
import { mountSchool, cheer, calm, fans } from './school.js';
import { fbTransport, localTransport } from '../../mahjong/src/transport.js';
import { currentUser, googleSignIn } from '../../src/net.js';
import { joinClub } from '../../shared/club-gate-game.js';

const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev';
const club = joinClub('sevens', VERSION, { back: '../', top: '58%' });
const $ = id => document.getElementById(id), all = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('sevens_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sevens_' + k, JSON.stringify(v)); } catch { /* 無痕模式 */ } },
  del(k) { try { localStorage.removeItem('sevens_' + k); } catch { /* 無痕模式 */ } },
};
const params = new URLSearchParams(location.search), LOCAL = params.get('net') === 'local';
function toast(t, ms = 2600) { const e = document.createElement('div'); e.textContent = t; $('toasts').append(e); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => e.remove(), ms); }

// 角色（跟變色大戰同一批高學歷人物）：代號、身分、電腦的名字
const ZOD = [['phd', '博士', '林博士'], ['master', '碩士', '陳碩士'], ['bachelor', '學士', '小米學士'], ['prof', '教授', '方教授'], ['acad', '院士', '白院士'], ['zhuang', '狀元', '文狀元'], ['doctor', '醫師', '許醫師'], ['lawyer', '律師', '高律師'], ['sci', '科學家', '阿電博士'], ['astro', '天文學家', '星野老師'], ['scholar', '夫子', '青衫夫子'], ['math', '數學家', '派老師']];
const pic = (z, win) => `img/${ZOD.some(x => x[0] === z) ? z : 'phd'}${win ? '-win' : ''}.webp`;
// 牌形
const FACES = { classic: '經典撲克', gold: '黑金皇家', neon: '霓虹夜光', ink: '水墨宣紙', candy: '糖果四色' };
const TIMERS = [[10, '10 秒'], [15, '15 秒'], [20, '20 秒'], [30, '30 秒'], [45, '45 秒']];

// ---------- 暱稱與邀請連結（跟大廳同一個網站，網址不帶任何憑證） ----------
let invite = null, nick = store.get('nick', '');
try { const c = JSON.parse(localStorage.getItem('club_nick') || 'null'); if (c) nick = c; } catch { /* 沒有 */ }
{
  const m = location.hash.match(/club=([\w-]+)/), p = location.hash.match(/(?:^#|&)pw=([^&]*)/), code = params.get('room');
  if (m) try { let b = m[1].replace(/-/g, '+').replace(/_/g, '/'); b += '==='.slice((b.length + 3) % 4); const d = JSON.parse(decodeURIComponent(escape(atob(b)))); if (d.n) nick = String(d.n).slice(0, 12); } catch { /* 格式不對 */ }
  if (code) invite = { code, pw: p ? decodeURIComponent(p[1]) : '' };
  if (!invite) try { invite = JSON.parse(sessionStorage.getItem('sevens_invite') || 'null'); sessionStorage.removeItem('sevens_invite'); } catch { /* 無法存取 */ }
  if (m || p || code) { const q = new URLSearchParams(location.search); q.delete('room'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); }
}
nick = String(nick || '玩家' + Math.floor(100 + Math.random() * 900)).slice(0, 12); store.set('nick', nick);
const pref = { z: ZOD[Math.floor(Math.random() * 12)][0], solo: { ...DEFAULT_CFG }, room: { ...DEFAULT_CFG }, snd: { sfx: true, music: true }, one: false, autoPass: true, ...store.get('pref', {}) };
pref.solo = { ...DEFAULT_CFG, ...pref.solo }; pref.room = { ...DEFAULT_CFG, ...pref.room };
if (!ZOD.some(x => x[0] === pref.z)) pref.z = 'phd'; const save = () => store.set('pref', pref); Object.assign(A.set, pref.snd); save();

// ---------- 牌 ----------
// 撲克牌：左上、右下（倒過來）是數字＋小花色，中間是大大的花色
const cardHTML = (k, cls = '', attr = '') => { const R = `<b${rank(k) === 10 ? ' class="t"' : ''}>${RANKS[rank(k)]}</b><i>${SUITS[suit(k)]}</i>`; return `<div class="cd s${suit(k)} ${red(k) ? 'r' : 'b'} ${cls}" ${attr}><span class="ix tl">${R}</span><u>${SUITS[suit(k)]}</u><span class="ix br">${R}</span></div>`; };
const backHTML = (cls = '') => `<div class="cd bk ${cls}"><em>7</em></div>`;
const schoolDraw = mountSchool($('school'), $('crowd'));
function setFace(f) { document.body.dataset.face = FACES[f] ? f : 'classic'; }

// ---------- 畫面尺寸 ----------
const stage = $('stage'); let W = 0, H = 0, inGame = false, view = null, U = 1;
// 4K 等大螢幕：整個介面一起放大（CSS zoom），座標換算都除以 U
function uiScale() { const iw = innerWidth, ih = innerHeight; U = iw >= 2200 || ih >= 1250 ? Math.max(1, Math.min(iw / 1920, ih / 1000, 2.2)) : 1; document.documentElement.style.setProperty('--ui', U.toFixed(3)); }
uiScale(); addEventListener('resize', uiScale);
function layout() {
  // 扣掉瀏海／圓角的安全區，牌桌才不會跑到被切掉的地方
  const cs = getComputedStyle(stage), px = k => parseFloat(cs[k]) || 0;
  uiScale(); W = innerWidth / U - px('paddingLeft') - px('paddingRight'); H = innerHeight / U - px('paddingTop') - px('paddingBottom'); const ls = W > H * 1.15; stage.classList.toggle('ls', ls); stage.classList.toggle('pt', !ls);
  const side = ls ? Math.min(150, Math.max(92, W * 0.15)) : 0;
  // 牌桌：13 欄 × 4 排；手牌：最多 13 張疊著排
  const short = ls && H < 420; stage.classList.toggle('short', short); // 很矮的橫式（手機橫拿、網址列沒收起）
  const handH = short ? H * 0.24 : ls ? Math.min(H * 0.28, 160) : Math.min(H * 0.23, 200), topH = short ? 60 : ls ? 66 : Math.min(126, H * 0.16);
  // 大螢幕：牌桌往下讓出空間，讓圍觀同學站在黑板字下方、牌桌上方（同學身高約 1.9 × 寬）
  const crowd = ls && H > 520 ? Math.max(0, Math.min(H * 0.42, (boardTextBottom() + 1.9 * Math.min(60, innerHeight / 13)) / U - 20 - topH)) : 0;
  const bw = W - side * 2 - 20 - 36, bh = H - handH - topH - crowd - (short ? 40 : ls ? 64 : 130);
  // 牌桌依螢幕拉長：格子高度由可用高度決定，寬度盡量填滿畫面（最寬到高的 1.8 倍），直式螢幕維持正常牌形
  const ch0 = Math.max(22, Math.min((bh - 3 * 8) / 4 / 1.03, 96));
  const cw = Math.max(16, Math.min(bw / 13.6, ch0 / 0.56, 140)), ch = Math.min(ch0, cw * 1.4), cf = Math.min(cw, ch / 1.4);
  stage.style.setProperty('--cw', cw.toFixed(1) + 'px'); stage.style.setProperty('--ch', ch.toFixed(1) + 'px'); stage.style.setProperty('--cf', cf.toFixed(1) + 'px'); stage.style.setProperty('--side', side + 'px');
  // 矮螢幕：手牌一部分沉到畫面下緣，露出上面七成（數字和花色都看得到）
  const hw = short ? Math.min(handH * 1.05 / 1.4 * 1.3, 90) : Math.min((handH - 20) / 1.4, ls ? 100 : (W - 16) / 4.6, 116); stage.style.setProperty('--hw', hw.toFixed(1) + 'px'); stage.style.setProperty('--hh', handH + 'px'); stage.style.setProperty('--top', topH + 'px');
  // 再量一次牌桌實際分到的高度，放不下就縮（矮螢幕、網址列沒收起時）
  const th = $('table').clientHeight;
  if (th > 0) { const need = 4 * ch + 0.98 * cf + 20; if (need > th - 4) { const ch2 = Math.max(14, (th - 4 - 20 - 0.98 * cf) / 4), cw2 = Math.min(cw, ch2 / 0.56), cf2 = Math.min(cw2, ch2 / 1.4);
    stage.style.setProperty('--ch', ch2.toFixed(1) + 'px'); stage.style.setProperty('--cw', cw2.toFixed(1) + 'px'); stage.style.setProperty('--cf', cf2.toFixed(1) + 'px'); } }
  if (view) { seats(); board(); hand(); }
  crowdAt();
}
// 學生站在牌桌後面，頭頂不能擋到黑板上的字（黑板字底部約在場景 y=222）
let lastStw = 0;
function sceneScale() { const W = innerWidth, H = innerHeight; return W < H * 1.15 ? Math.min(W / 880, H / 600) : W > H * 2 ? Math.min(W / 2400, H / 900) : Math.max(W / 1600, H / 900); }
// 直式平板牌局中：教室往下移，黑板字不被上方對手座位擋住
let sceneTop = 0;
function placeScene() { const pt = innerWidth < innerHeight * 1.15; sceneTop = inGame && pt && innerWidth >= 700 ? Math.round(($('seats').querySelector('.seat.r2') ? $('seats').querySelector('.seat.r2').getBoundingClientRect().bottom : 0) + 6) : 0; const r = document.querySelector('#school .room'); if (r) r.style.transform = sceneTop ? `translateY(${sceneTop}px)` : ''; }
function boardTextBottom() { return sceneTop + 222 * sceneScale() + 6; }
function crowdAt() {
  placeScene();
  const b = document.body.style, W = innerWidth, H = innerHeight, pt = W < H * 1.15;
  const cy = !inGame ? 392 * sceneScale() + Math.min(150, H * 0.18) : Math.max(60, (($('board').getBoundingClientRect().height ? $('board') : $('table')).getBoundingClientRect().top) + 26);
  const tb = boardTextBottom();
  let stw = Math.max(46, Math.min(86, W / 11, H / 6.2));
  const fit = Math.min(stw, (cy + 20 - tb) / 1.9, (cy - 22 - tb) / 1.56); stw = Math.max(30, fit);
  $('crowd').style.visibility = inGame && fit < 34 ? 'hidden' : ''; // 螢幕太矮放不下同學：寧可不顯示，也不擋黑板字
  b.setProperty('--bbB', Math.round(392 * sceneScale() / U) + 'px');
  b.setProperty('--crowdY', cy + 'px'); b.setProperty('--stw', stw.toFixed(1) + 'px');
  if (Math.abs(stw - lastStw) > 1.5) { lastStw = stw; schoolDraw(); }
}
addEventListener('resize', () => (inGame ? layout() : crowdAt()));
const rel = s => (s - view.you + 4) % 4;
const seatEl = s => document.querySelector(`.seat[data-s="${s}"]`);
const mid = el => { const r = el.getBoundingClientRect(); return { x: (r.left + r.width / 2) / U, y: (r.top + r.height / 2) / U }; }; // 換成介面內的 CSS 座標

// ---------- 手機：玩的時候轉橫向，結束恢復直向 ----------
const PHONE = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;
let wantLand = false, portraitOk = false;
async function landscape() {
  if (!PHONE) return; wantLand = true;
  try { const el = document.documentElement; if (!document.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); } catch { /* 不支援全螢幕 */ }
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch { /* 不支援鎖方向（例如 iPhone），改提示手動轉 */ }
  rotHint();
}
function portrait() {
  wantLand = false;
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch { /* 沒鎖 */ }
  if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  rotHint();
}
function rotHint() { const show = PHONE && inGame && wantLand && !portraitOk && innerHeight > innerWidth && !!view && view.phase === 'play'; $('rot').hidden = !show; }
addEventListener('resize', rotHint); if (screen.orientation) screen.orientation.addEventListener('change', rotHint);
$('rotGo').onclick = () => landscape(); $('rotNo').onclick = () => { portraitOk = true; rotHint(); };

// ---------- 開局 ----------
let host = null, room = null, pw = '', lastEv = 0, sel = null, sent = '', deadline = 0, total = 1, shownEnd = '', ticked = -1, autoT = 0;
const timers = new Set();
const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); if (view) f(); }, ms); timers.add(t); };
function fillSeats(hs, cfg) {
  const used = new Set(hs.map(h => h.z)), bag = ZOD.filter(x => !used.has(x[0])).sort(() => Math.random() - 0.5), s = hs.map(h => ({ ...h }));
  while (s.length < 4) { const b = bag.pop(); s.push({ ai: true, name: b[2], z: b[0], level: cfg.level }); }
  if (room) s.sort(() => Math.random() - 0.5); return s;
}
// 存檔要長得像牌局才讀（舊版、壞掉的直接丟掉）
function validSolo(st) {
  try { return !!st && (st.phase === 'play' || st.phase === 'over') && Array.isArray(st.seats) && st.seats.length === 4 && st.seats.some(x => x && x.uid === 'me') && Array.isArray(st.hands) && st.hands.length === 4 && st.hands.every(Array.isArray)
    && Array.isArray(st.covers) && st.covers.length === 4 && Array.isArray(st.rows) && st.rows.length === 4 && Number.isInteger(st.step) && Number.isInteger(st.turn) && Array.isArray(st.ev) && st.cfg && typeof st.cfg === 'object'; } catch { return false; }
}
function solo(cfg) {
  stopAll(); host = new Host({ send: (st, vs) => { store.set('solo', st); if (vs.me) onView(JSON.parse(JSON.stringify(vs.me))); } }); enter();
  if (cfg) { const c = { ...DEFAULT_CFG, ...cfg }; host.start(c, fillSeats([{ uid: 'me', name: nick, z: pref.z }], c)); try { club.start({ mode: 'ai', level: c.level, np: 4 }); } catch { /* 紀錄失敗不影響 */ } return; }
  const st = store.get('solo', null);
  try { if (!validSolo(st)) throw new Error('存檔格式不對'); const s = st.seats.find(x => x.uid === 'me'); Object.assign(s, { off: false, z: pref.z, name: nick }); if (s.auto !== 1) s.auto = 0; host.load(st); }
  catch (e) { console.warn(e); store.del('solo'); toast('上次的存檔讀不出來，已經清掉'); exit(); }
}
function stopAll() { if (host) { host.stop(); host = null; } timers.forEach(clearTimeout); timers.clear(); clearTimeout(autoT); view = null; lastEv = 0; shownEnd = ''; sent = ''; sel = null; $('fly').innerHTML = ''; $('ask').hidden = true; $('throne').hidden = true; $('throne').innerHTML = ''; calm($('crowd')); $('hand').innerHTML = ''; $('board').innerHTML = ''; tip(); }
function enter() { inGame = true; $('menu').hidden = true; closeDlg(); stage.hidden = false; $('conn').hidden = true; A.init(); layout(); if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); }
function exit() { portrait(); stopAll(); A.mood(false); inGame = false; stage.hidden = true; home(); }
function quit() { const r = room; room = null; store.del('last'); exit(); if (r) r.leave(); }
const send = a => { if (room) room.act(a); else if (host) host.action(0, a); };
const stepKey = () => view.gid + ':' + view.step;

// ---------- 收到新畫面 ----------
function onView(v) {
  const first = !view || view.gid !== v.gid, evs = v.ev.filter(e => e.i > (first ? 0 : lastEv)), now = performance.now();
  const gap = !first && evs.length && evs[0].i > lastEv + 1 && evs.length > 3; // 落後太多（切到背景回來）就直接跳到最新，不播動畫
  const was = view; view = v; lastEv = v.evn; setFace(v.cfg.face);
  if (first) { $('throne').hidden = true; shownEnd = ''; sel = null; $('label').textContent = room ? `房間 ${room.code}` : `電腦：${LEVELS[v.cfg.level] || ''}`; }
  if (sel != null && (!v.hand.includes(sel) || (was && was.step !== v.step))) sel = null; // 換回合就清掉選的牌
  deadline = v.ms ? now + v.ms : 0; total = Math.max(v.ms || 1, (v.cfg.timer || 1) * 1000); ticked = -1;
  const fresh = evs.find(e => e.t === 'deal');
  // 先記住飛出去的牌原本在哪（自己的手牌或對手的位子）
  const from = {};
  for (const e of evs) if (e.t === 'play') { const h = e.s === v.you && document.querySelector(`#hand .cd[data-k="${e.k}"]`); const se = seatEl(e.s); from[e.k] = h ? mid(h) : se ? mid(se) : { x: W / 2, y: 0 }; }
  seats(); board(gap ? null : evs, from); hand(fresh && !gap ? 'deal' : ''); if (first) crowdAt();
  if (!gap) events(evs, fresh);
  rotHint(); status(); A.mood(v.phase === 'play' && v.cnt.some(c => c > 0 && c <= 2));
  if (v.phase === 'play' && v.turn === v.you && (!was || was.turn !== v.you || first)) { later(fresh ? 1400 : 300, () => yourTurn()); A.play('turn', fresh ? 1.2 : 0.25); if (navigator.vibrate && document.hasFocus()) navigator.vibrate(30); }
  myCov(); if (!$('ask').hidden && $('ask').dataset.key !== stepKey()) $('ask').hidden = true;
  if (v.phase === 'over') { const key = v.gid; if (shownEnd !== key) { shownEnd = key; later(gap ? 100 : 1000, throne); } }
}
// 輪到你：畫面中間大大的「該你打！」，一下就消失
function yourTurn() {
  const v = view; if (!v || v.phase !== 'play' || v.turn !== v.you) return;
  const d = document.createElement('div'); d.className = 'yt'; d.innerHTML = `<b>該你打！</b>${v.opt && v.opt.cover ? '<small>沒牌可接，要蓋一張</small>' : ''}`;
  $('fly').querySelectorAll('.yt').forEach(e => e.remove()); $('fly').append(d); setTimeout(() => d.remove(), 1600);
}
function myCov() { const v = view, el = $('mycov'); if (!v.mycov.length) { el.innerHTML = '<span>還沒蓋牌</span>'; el.classList.remove('has'); return; } el.classList.add('has'); el.innerHTML = `<span>我蓋的牌</span><span class="mc">${v.mycov.map(k => cardHTML(k, 'mini')).join('')}</span><b>${v.mycov.reduce((a, k) => a + rank(k), 0)} 點</b>`; }
function events(evs, fresh) {
  let d = 0;
  for (const e of evs) {
    if (e.t === 'deal') { A.play('deal', 0.05); later(400, () => { if (view.turn === view.you) return; else if (view.seats[view.first]) toast(`${view.seats[view.first].name} 拿到黑桃 7，先出`); }); }
    if (e.t === 'play') {
      A.play(rank(e.k) === 7 ? 'seven' : 'play', d);
      if (rank(e.k) === 7 && !fresh) later(d * 1000 + 200, () => cheer($('crowd')));
      if (rank(e.k) === 7 && e.k !== 6 && !fresh) later(d * 1000 + 300, () => bubble(e.s, `開${SUIT_NAMES[suit(e.k)]}！`, 'open'));
      d += 0.12;
    }
    if (e.t === 'cover') { A.play('cover', d); later(d * 1000, () => { if (e.s !== view.you) bubble(e.s, '蓋牌！', 'pass'); bump(e.s); }); d += 0.12; }
  }
}
function bump(s) { const b = s === view.you ? $('mycov') : seatEl(s) && seatEl(s).querySelector('.cvn'); if (b) { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); } }
function bubble(s, t, cls = '') {
  const se = seatEl(s); if (!se) return; const p = mid(se), d = document.createElement('div'); d.className = 'bub ' + cls; d.textContent = t;
  const me = s === view.you; d.style.left = Math.max(60, Math.min(W - 60, p.x)) + 'px'; d.style.top = (me ? p.y - 40 : p.y + (stage.classList.contains('ls') && rel(s) !== 2 ? -10 : 36)) + 'px';
  $('fly').append(d); setTimeout(() => d.remove(), 1500);
}

// ---------- 座位 ----------
function seats() {
  const v = view, el = $('seats');
  el.innerHTML = v.seats.map((s, i) => {
    const r = rel(i), turn = v.phase === 'play' && v.turn === i, c = v.cnt[i], st = s.off ? '離線，電腦代打' : s.auto ? '託管中' : s.ai ? `電腦・${LEVELS[s.level] || LEVELS[v.cfg.level] || ''}` : '';
    const fan = r ? `<div class="fan">${Array.from({ length: Math.min(c, 13) }, (_, j) => `<i style="--j:${j - (Math.min(c, 13) - 1) / 2}"></i>`).join('')}</div>` : '';
    return `<div class="seat r${r} ${turn ? 'turn' : ''} ${(v.kings || []).includes(i) ? 'win' : ''}" data-s="${i}"><div class="av"><img src="${pic(s.z)}" alt=""><svg class="tm" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"></circle></svg></div><div class="nm"><b>${esc(s.name)}${i === v.you ? '（你）' : ''}</b><small>${st}</small>${r ? `<span class="cvn ${v.cov[i] ? 'on' : ''}">蓋 ${+v.cov[i] | 0} 張</span>` : ''}</div>${r ? `<div class="cnt"><span>${+c | 0}</span>張</div>${fan}` : ''}</div>`;
  }).join('');
}

// ---------- 牌桌（4 排 × 13 格）----------
function targets() {
  const v = view; if (v.phase !== 'play' || v.turn !== v.you || !v.opt || !v.opt.play) return new Set();
  return new Set(v.opt.play);
}
function board(evs, from = {}) {
  const v = view, tg = targets(), fresh = new Map(); (evs || []).filter(e => e.t === 'play').forEach((e, j) => fresh.set(e.k, j));
  let html = '';
  for (let s = 0; s < 4; s++) {
    const row = v.rows[s]; let cells = '';
    for (let r = 1; r <= 13; r++) {
      const k = s * 13 + r - 1, on = row && r >= row[0] && r <= row[1];
      if (on) { const j = fresh.get(k); cells += cardHTML(k, `${j != null ? 'pop' : ''} ${r === 7 ? 'sv' : ''}`, `data-b="${k}"`); }
      else cells += `<div class="slot ${r === 7 ? 'sv' : ''} ${tg.has(k) ? 'tgt' : ''} ${sel === k ? 'sel' : ''}" data-t="${k}"><span>${RANKS[r]}</span></div>`;
    }
    html += `<div class="row s${s} ${red(s * 13) ? 'r' : 'b'} ${row ? 'open' : ''}"><div class="sym">${SUITS[s]}</div>${cells}</div>`;
  }
  $('board').innerHTML = html;
  // 剛出的牌從出牌的人那裡飛過來
  for (const [k, j] of fresh) {
    const el = document.querySelector(`#board [data-b="${k}"]`), f = from[k]; if (!el || !f) continue;
    const p = mid(el); el.style.setProperty('--fx', (f.x - p.x).toFixed(0) + 'px'); el.style.setProperty('--fy', (f.y - p.y).toFixed(0) + 'px'); el.style.animationDelay = j * 120 + 'ms';
  }
}
$('board').onclick = e => { const t = e.target.closest('.slot.tgt'); if (t) tryPlay(+t.dataset.t, true); };

// ---------- 手牌 ----------
function hand(mode = '') {
  const v = view, el = $('hand'), my = v.phase === 'play' && v.turn === v.you, ok = targets(), h = v.hand, n = h.length;
  const hw = parseFloat(stage.style.getPropertyValue('--hw')) || 60, avail = Math.min(W - 16, 13 * hw * 0.72 + hw), step = n > 1 ? Math.min(hw * 0.92, (avail - hw) / (n - 1)) : 0, x0 = (W - (step * (n - 1) + hw)) / 2;
  const cv = my && v.opt && v.opt.cover;
  el.innerHTML = h.map((k, i) => cardHTML(k, `${cv ? 'cv' : ''} ${my && ok.has(k) ? 'ok' : ''} ${my && !cv && !ok.has(k) ? 'no' : ''} ${sel === k ? 'sel' : ''} ${mode === 'deal' ? 'deal' : ''}`, `data-k="${k}" style="left:${(x0 + i * step).toFixed(1)}px;z-index:${i + 1};animation-delay:${mode === 'deal' ? i * 60 : 0}ms" role="button" tabindex="0" aria-label="${cardName(k)}"`)).join('');
}
$('hand').onclick = e => { if (performance.now() - drag.end < 350) return; const c = e.target.closest('.cd'); if (c) tryPlay(+c.dataset.k); };
// 拖拉出牌：把牌往上拖到牌桌（離開手牌區）放開就出牌；沒牌可接時，拖上去就是蓋這張
const drag = { end: 0 };
$('hand').addEventListener('pointerdown', e => {
  const c = e.target.closest('.cd'); if (!c || !view || e.button > 0 || !e.isPrimary || drag.k != null) return; // 第二根手指不搶拖拉
  Object.assign(drag, { k: +c.dataset.k, el: c, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, g: null });
});
addEventListener('pointermove', e => {
  if (drag.k == null || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) {
    if (Math.hypot(dx, dy) < 10) return;
    drag.on = true; const r = drag.el.getBoundingClientRect(); drag.ox = (drag.x - r.left) / U; drag.oy = (drag.y - r.top) / U;
    const g = document.createElement('div'); g.className = 'ghost'; g.style.setProperty('--w', r.width + 'px'); g.innerHTML = cardHTML(drag.k); $('fly').append(g); drag.g = g; drag.el.classList.add('drag'); tip();
  }
  drag.g.style.transform = `translate(${e.clientX / U - drag.ox}px,${e.clientY / U - drag.oy}px) rotate(${Math.max(-12, Math.min(12, dx / 12))}deg)`;
  const up = e.clientY < $('hand').getBoundingClientRect().top - 10; drag.g.classList.toggle('go', up); $('board').classList.toggle('drop', up);
  e.preventDefault();
}, { passive: false });
function dragEnd(e) {
  if (drag.k == null || (e && e.pointerId !== drag.id)) return;
  const k = drag.k, was = drag.on, up = e && e.type === 'pointerup' && e.clientY < $('hand').getBoundingClientRect().top - 10;
  if (drag.g) drag.g.remove(); if (drag.el) drag.el.classList.remove('drag'); $('board').classList.remove('drop'); drag.k = null; drag.on = false;
  if (!was) return; drag.end = performance.now();
  if (up) tryPlay(k, true); else if (view) { sel = null; hand(); board(); status(); }
}
addEventListener('pointerup', dragEnd); addEventListener('pointercancel', dragEnd);
$('hand').onkeydown = e => { if (e.key === 'Enter') { const c = e.target.closest('.cd'); if (c) tryPlay(+c.dataset.k); } };
function tryPlay(k, fromBoard = false) {
  const v = view; if (!v || v.phase !== 'play') return;
  if (v.turn !== v.you) { tip(`還沒輪到你，現在是 ${v.seats[v.turn].name}`); A.play('no'); return; }
  if (!v.hand.includes(k)) return;
  if (v.opt && v.opt.cover) { sel = k; A.play('sel'); hand(); status(); askCover(k); return; }
  const why = whyNot(v.rows, k, v.rows.every(r => !r));
  if (why) { tip(why); A.play('no'); shakeCard(k); sel = null; hand(); board(); return; }
  if (sel === k || pref.one || fromBoard) { commit(k); return; }
  sel = k; A.play('sel'); tip(`再點一次出${cardName(k)}，或往上拖到牌桌`); hand(); board(); status();
}
function commit(k) { if (!view.opt || !view.opt.play || !view.opt.play.includes(k)) { sel = null; hand(); board(); status(); return; } if (sent === stepKey()) return; sent = stepKey(); sel = null; tip(); send({ a: 'play', k, step: view.step }); }
// 蓋牌一定要先確認：蓋了就收不回來
function askCover(k) {
  tip(); const el = $('ask'), key = stepKey();
  el.innerHTML = `<div class="ak"><div class="t">確定要蓋這張嗎？</div>${cardHTML(k, 'big')}<p>${cardName(k)}，<b>${rank(k)} 點</b>會算進你的蓋牌點數，<br>蓋了就收不回來。</p><div class="bts"><button class="btn pri cvb" id="akY" type="button">確定蓋牌</button><button class="btn" id="akN" type="button">再想想</button></div></div>`;
  el.hidden = false; el.dataset.key = key;
  $('akY').onclick = () => { el.hidden = true; if (view && stepKey() === key) coverIt(k); };
  $('akN').onclick = () => { el.hidden = true; sel = null; if (view) { hand(); status(); } };
}
function coverIt(k) { if (!view.opt || !view.opt.cover || !view.opt.cover.includes(k) || sent === stepKey()) return; sent = stepKey(); sel = null; tip(); send({ a: 'cover', k, step: view.step }); }
function shakeCard(k) { const c = document.querySelector(`#hand .cd[data-k="${k}"]`); if (c) { c.classList.remove('shk'); void c.offsetWidth; c.classList.add('shk'); } }
let tipT = 0; function tip(t) { clearTimeout(tipT); const e = $('tip'); if (!t) { e.hidden = true; return; } e.textContent = t; e.hidden = false; tipT = setTimeout(() => { e.hidden = true; }, 3200); }

// ---------- 狀態列、按鈕、計時 ----------
function status() {
  const v = view, my = v.phase === 'play' && v.turn === v.you, s = $('say'), b = $('acts');
  if (v.phase === 'over') { s.textContent = '全部出完，開始算蓋牌點數！'; b.innerHTML = ''; return; }
  if (my) {
    if (v.opt.cover) { s.innerHTML = '<b>沒牌可接</b>：選一張蓋（點數越小越好）'; b.innerHTML = sel != null ? `<button class="btn pri big cvb" id="bCov" type="button">蓋 ${SUITS[suit(sel)]}${RANKS[rank(sel)]}</button>` : ''; if ($('bCov')) $('bCov').onclick = () => askCover(sel); }
    else { s.innerHTML = v.rows.every(r => !r) ? '<b>先出黑桃 7</b>' : `<b>輪到你</b>：選一張發亮的牌（${v.opt.play.length} 張能出）`; b.innerHTML = sel != null ? `<button class="btn pri big" id="bGo" type="button">出 ${SUITS[suit(sel)]}${RANKS[rank(sel)]}</button>` : ''; if ($('bGo')) $('bGo').onclick = () => commit(sel); }
  } else { s.textContent = `${v.seats[v.turn].name} 想牌中…`; b.innerHTML = ''; }
  const me = v.seats[v.you]; $('bAuto').textContent = me && me.auto ? '取消託管' : '託管'; $('bAuto').classList.toggle('on', !!(me && me.auto));
}
function frame() {
  requestAnimationFrame(frame); if (!view || view.phase !== 'play') { $('timebar').style.transform = 'scaleX(0)'; return; }
  const left = deadline ? Math.max(0, deadline - performance.now()) : 0, f = deadline ? left / total : 0;
  $('timebar').style.transform = `scaleX(${f})`; $('timebar').classList.toggle('low', left < 5000);
  const se = seatEl(view.turn), c = se && se.querySelector('.tm circle'); if (c) c.style.strokeDashoffset = (113 * (1 - (deadline ? f : 1))).toFixed(1);
  if (view.turn === view.you && deadline) { const sec = Math.ceil(left / 1000); if (sec <= 5 && sec > 0 && sec !== ticked) { ticked = sec; A.play('tick'); } }
}
requestAnimationFrame(frame);
$('bMenu').onclick = gameMenu;
$('bAuto').onclick = () => { const me = view && view.seats[view.you]; if (me) send({ a: 'auto', on: !me.auto }); };
$('bSnd').onclick = () => { pref.snd.music = !pref.snd.music; Object.assign(A.set, pref.snd); A.init(); A.music(); save(); sndBtn(); };
const sndBtn = () => { $('bSnd').textContent = pref.snd.music ? '♪ 音樂開' : '♪ 音樂關'; }; sndBtn();

// ---------- 大 7 王座 ----------
const THRONE = `<svg class="chair" viewBox="0 0 400 470" aria-hidden="true"><defs>
<linearGradient id="gd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4b8"/><stop offset=".35" stop-color="#f6c443"/><stop offset=".7" stop-color="#c8871b"/><stop offset="1" stop-color="#ffe27a"/></linearGradient>
<linearGradient id="vv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3123a"/><stop offset="1" stop-color="#5e0619"/></linearGradient>
<radialGradient id="gm" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#ff5d7a"/><stop offset="1" stop-color="#8a0020"/></radialGradient>
<radialGradient id="gb" cx=".35" cy=".35"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#5dc8ff"/><stop offset="1" stop-color="#0b3c8a"/></radialGradient></defs>
<path d="M70 300 V120 Q70 40 200 18 Q330 40 330 120 V300 Z" fill="url(#gd)" stroke="#7a4b08" stroke-width="5"/>
<path d="M98 292 V128 Q98 68 200 50 Q302 68 302 128 V292 Z" fill="url(#vv)"/>
<g fill="none" stroke="#ffd76a" stroke-width="2" opacity=".35"><path d="M120 120 H280 M120 170 H280 M120 220 H280 M120 270 H280"/><path d="M150 90 V290 M200 60 V290 M250 90 V290"/></g>
<circle cx="200" cy="14" r="26" fill="url(#gd)" stroke="#7a4b08" stroke-width="4"/><text x="200" y="27" text-anchor="middle" font-size="38" font-weight="900" fill="#b30f2e" font-family="Georgia,serif">7</text>
<circle cx="70" cy="118" r="15" fill="url(#gm)"/><circle cx="330" cy="118" r="15" fill="url(#gm)"/><circle cx="84" cy="210" r="9" fill="url(#gb)"/><circle cx="316" cy="210" r="9" fill="url(#gb)"/>
<path d="M30 280 Q30 250 62 250 H110 V350 H44 Q30 350 30 330 Z" fill="url(#gd)" stroke="#7a4b08" stroke-width="5"/><path d="M370 280 Q370 250 338 250 H290 V350 H356 Q370 350 370 330 Z" fill="url(#gd)" stroke="#7a4b08" stroke-width="5"/>
<path d="M60 330 H340 Q356 330 356 350 V372 H44 V350 Q44 330 60 330 Z" fill="url(#vv)" stroke="#7a4b08" stroke-width="5"/>
<rect x="40" y="370" width="320" height="40" rx="10" fill="url(#gd)" stroke="#7a4b08" stroke-width="5"/>
<path d="M60 410 L48 462 H86 L96 410 Z M340 410 L352 462 H314 L304 410 Z" fill="url(#gd)" stroke="#7a4b08" stroke-width="5"/>
<text x="200" y="400" text-anchor="middle" font-size="26" font-weight="900" fill="#7a2a00" letter-spacing="6">大 7 王 座</text></svg>`;
const CROWN = `<svg class="crown" viewBox="0 0 120 80" aria-hidden="true"><path d="M8 70 L4 18 L32 42 L60 6 L88 42 L116 18 L112 70 Z" fill="url(#gd2)" stroke="#7a4b08" stroke-width="4" stroke-linejoin="round"/><defs><linearGradient id="gd2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2a8"/><stop offset=".5" stop-color="#f4b62b"/><stop offset="1" stop-color="#c47a12"/></linearGradient></defs><circle cx="60" cy="52" r="8" fill="#e0123d"/><circle cx="30" cy="56" r="6" fill="#1e7bff"/><circle cx="90" cy="56" r="6" fill="#1e7bff"/><circle cx="4" cy="18" r="5" fill="#fff2a8"/><circle cx="60" cy="6" r="5" fill="#fff2a8"/><circle cx="116" cy="18" r="5" fill="#fff2a8"/></svg>`;
const KING = `<svg class="king" viewBox="0 0 640 210" role="img" aria-label="大7王"><defs>
<linearGradient id="kg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset=".42" stop-color="#ffd54a"/><stop offset=".62" stop-color="#e8921a"/><stop offset="1" stop-color="#ffe680"/></linearGradient>
<linearGradient id="k7" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd0d0"/><stop offset=".45" stop-color="#ff3b3b"/><stop offset="1" stop-color="#a30b1f"/></linearGradient></defs>
<g font-weight="900" text-anchor="middle" stroke="#4a1500" stroke-width="16" stroke-linejoin="round" paint-order="stroke">
<text x="118" y="178" font-size="176" fill="url(#kg)" font-family="'Noto Sans TC','PingFang TC','Microsoft JhengHei','Heiti TC',sans-serif">大</text>
</g>
<g transform="rotate(-8 320 104)"><rect x="252" y="4" width="136" height="196" rx="16" fill="#fff" stroke="#4a1500" stroke-width="9"/><rect x="262" y="14" width="116" height="176" rx="10" fill="none" stroke="#e9c45a" stroke-width="3"/>
<g fill="#111" font-family="Georgia,'Times New Roman',serif" font-weight="900" text-anchor="middle"><text x="286" y="72" font-size="70">7</text><text x="286" y="104" font-size="38">♠</text>
<text x="334" y="176" font-size="128">♠</text></g></g>
<g font-weight="900" text-anchor="middle" stroke="#4a1500" stroke-width="16" stroke-linejoin="round" paint-order="stroke">
<text x="522" y="178" font-size="176" fill="url(#kg)" font-family="'Noto Sans TC','PingFang TC','Microsoft JhengHei','Heiti TC',sans-serif">王</text></g></svg>`;
function throne() {
  const v = view; if (!v || v.phase !== 'over') return; portrait(); const w = v.winner, ks = v.kings && v.kings.length ? v.kings : [w], me = ks.includes(v.you), ws = v.seats[w], el = $('throne'); tip();
  try { club.end({ mode: room ? 'online' : 'ai', np: 4, humans: v.seats.filter(s => !s.ai).length, won: me, level: v.cfg.level, result: me ? 'win' : 'lose', pts: v.pts[v.you] }, v.gid); } catch (e) { console.warn(e); }
  const isHost = !room || room.isHost, names = ks.map(i => v.seats[i].name), wp = v.pts[w];
  const rows = v.order.map((i, n) => `<div class="${ks.includes(i) ? 'w' : ''}"><span class="no">${ks.includes(i) ? '👑' : n + 1}</span><img src="${pic(v.seats[i].z)}" alt=""><span class="nm">${esc(v.seats[i].name)}${i === v.you ? '（你）' : ''}</span><span class="cs">${v.covers[i].length ? v.covers[i].map(k => cardHTML(k, 'mini')).join('') : '<b>一張都沒蓋！</b>'}</span><span class="sc">${+v.pts[i] | 0} 點</span></div>`).join('');
  const sub = wp === 0 ? '一張都沒蓋，完美登基！' : `蓋牌只有 ${wp} 點，全場最少！`;
  el.innerHTML = `<div class="rays"></div><div class="spot"></div><canvas id="conf"></canvas>
  <div class="th">${KING}<div class="who k${Math.min(ks.length, 4)} ${names.join('').length > 6 ? 'long' : ''}">${names.map(n => `<span>${esc(n)}</span>`).join('<i>、</i>')}</div>${ks.length > 1 ? `<div class="sub">${ks.length} 人並列大 7 王！</div>` : ''}<div class="thrones" style="--k:${ks.length}">${ks.map((i, n) => `<div class="seatwrap">${n === 0 ? `<div class="fans l">${fans(3, 301)}</div>` : ''}${n === ks.length - 1 ? `<div class="fans r">${fans(3, 777)}</div>` : ''}${THRONE}<div class="hero"><img src="${pic(v.seats[i].z, true)}" alt=""></div>${CROWN}<div class="tag">${esc(v.seats[i].name)}</div></div>`).join('')}</div><div class="sub">${me ? '恭喜你！' : ''}${sub}</div></div>
  <div class="res"><h3>蓋牌點數</h3><div class="rk">${rows}</div><div class="bts">${isHost ? '<button class="btn pri" id="rA" type="button">再來一局</button>' : '<b class="wait">等房主開下一局…</b>'}${room && isHost ? '<button class="btn" id="rL" type="button">回房間改設定</button>' : ''}<button class="btn" id="rQ" type="button">${room ? '離開房間' : '回首頁'}</button></div></div>`;
  el.hidden = false; cheer($('crowd'), true); A.play('win'); if (!me) A.play('lose', 2.4); confetti($('conf'));
  bindThroneButtons(v);
}
// 換房主時只更新結算畫面的按鈕，不重播整個大7王
function throneButtons() {
  const b = $('throne').querySelector('.bts'); if (!b || !view) return; const isHost = !room || room.isHost;
  if (isHost === !!$('rA')) return;
  b.innerHTML = `${isHost ? '<button class="btn pri" id="rA" type="button">再來一局</button>' : '<b class="wait">等房主開下一局…</b>'}${room && isHost ? '<button class="btn" id="rL" type="button">回房間改設定</button>' : ''}<button class="btn" id="rQ" type="button">${room ? '離開房間' : '回首頁'}</button>`;
  bindThroneButtons(view);
}
function bindThroneButtons(v) {
  if ($('rA')) $('rA').onclick = () => { landscape(); if (room) { $('rA').disabled = true; room.start(fillSeats).catch(e => toast(errMsg(e))); } else solo(v.cfg); };
  if ($('rL')) $('rL').onclick = () => room.backToLobby(); $('rQ').onclick = () => { if (!room) store.del('solo'); quit(); };
}
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)');
function confetti(cv) {
  if (REDUCE.matches) return; // 減少動態效果：不放彩帶
  const W = innerWidth / U, H = innerHeight / U, ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
  const C = ['#ffd84a', '#ff4d6d', '#4dc3ff', '#7dff8a', '#ffffff', '#ff9f1c'], ps = [];
  const burst = (x, y, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 9; ps.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 6, r: 4 + Math.random() * 6, c: C[i % C.length], rot: Math.random() * 6, vr: Math.random() * 0.3 - 0.15, t: 0, seven: Math.random() < 0.12 }); } };
  burst(W / 2, H * 0.3, 160); setTimeout(() => burst(W * 0.2, H * 0.4, 90), 500); setTimeout(() => burst(W * 0.8, H * 0.4, 90), 900);
  let t0 = performance.now();
  const step = now => {
    if (!cv.isConnected) return; const dt = Math.min(2, (now - t0) / 16.7); t0 = now; ctx.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += 0.22 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.t += dt; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; if (p.seven) { ctx.font = `900 ${p.r * 3}px Georgia,serif`; ctx.fillText('7', -p.r, p.r); } else ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore(); }
    for (let i = ps.length - 1; i >= 0; i--) if (ps[i].y > H + 40) ps.splice(i, 1);
    if (ps.length < 40 && Math.random() < 0.06) burst(Math.random() * W, -10, 12);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// ---------- 首頁 ----------
const seg = (id, opts, cur) => `<div class="seg" data-seg="${id}">${opts.map(([v, l]) => `<button type="button" data-v='${JSON.stringify(v)}' class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
function bindSeg(el, f) { all('[data-seg]', el).forEach(s => all('button', s).forEach(b => { b.onclick = () => { all('button', s).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); f(s.dataset.seg, JSON.parse(b.dataset.v)); }; })); }
const LV = Object.entries(LEVELS);
const faceHTML = cur => `<div class="faces" data-seg="face">${Object.entries(FACES).map(([k, n]) => `<button type="button" data-v='"${k}"' class="${k === cur ? 'on' : ''}" aria-pressed="${k === cur}"><span class="pv" data-face="${k}">${cardHTML(6)}${cardHTML(13 + 11)}${cardHTML(26)}${cardHTML(39 + 12)}</span>${n}</button>`).join('')}</div>`;
const zodHTML = () => `<div class="zs">${ZOD.map(([k, n]) => `<button type="button" data-z="${k}" class="${k === pref.z ? 'on' : ''}" aria-pressed="${k === pref.z}"><img src="${pic(k)}" alt="" loading="lazy">${n}</button>`).join('')}</div>`;
function bindZod(el) { all('[data-z]', el).forEach(b => { b.onclick = () => { pref.z = b.dataset.z; save(); all('[data-z]', el).forEach(x => x.classList.toggle('on', x === b)); if (room) room.setMe({ z: pref.z }); }; }); }
function home() {
  inGame = false; crowdAt(); const m = $('menu'), s = store.get('solo', null), old = validSolo(s) && s.phase === 'play', last = store.get('last', null), c = pref.solo; m.hidden = false; setFace(c.face);
  m.innerHTML = `<div class="home"><a class="homeback" href="../" aria-label="回桌遊俱樂部">←<span> 回桌遊俱樂部</span></a>
  <section class="play">${last ? `<button class="btn online" id="gBack" type="button">回到房間 ${esc(last.code)}</button>` : ''}
  <div class="panel"><h3>跟 3 位電腦玩</h3><div class="row"><label>電腦</label>${seg('level', LV, c.level)}</div><div class="row"><label>出牌秒數</label>${seg('timer', [[0, '不限'], ...TIMERS.slice(0, 4)], c.timer)}</div><span class="fl">牌形</span>${faceHTML(c.face)}<div class="bts"><button class="btn pri" id="gSolo" type="button">開始玩</button>${old ? '<button class="btn" id="gCont" type="button">繼續上次</button>' : ''}</div></div>
  <button class="btn room online" id="gOn" type="button">建立房間<small>跟朋友線上玩，4 人一桌，不夠的由電腦補上</small></button>
</section><section class="play">
  <div class="panel"><h3>你的角色</h3>${zodHTML()}<span class="fl">暱稱</span><input type="text" id="hNick" maxlength="12" value="${esc(nick)}"></div>
  <div class="links"><button id="gRule" type="button">怎麼玩</button><button id="gSet" type="button">設定</button><button id="gCred" type="button">素材來源</button></div><p class="sum">4 人一桌，從 7 開始往上、往下接；能出一定要出，沒牌可接就蓋一張。最後蓋牌點數最少的人坐上<b>大 7 王座</b>！</p></section><div class="ver">${esc(VERSION)}</div></div>`;
  bindZod(m); bindSeg(m, (k, v) => { c[k] = v; save(); if (k === 'face') setFace(v); });
  $('hNick').onchange = () => { const v = $('hNick').value.trim().slice(0, 12); if (v) { nick = v; store.set('nick', v); } };
  $('gSolo').onclick = () => { landscape(); solo(c); }; if ($('gCont')) $('gCont').onclick = () => { landscape(); solo(null); }; $('gOn').onclick = () => online(); if ($('gBack')) $('gBack').onclick = () => doJoin(last.code, last.pw); $('gRule').onclick = rules; $('gSet').onclick = settings; $('gCred').onclick = credits;
}

// ---------- 對話框 ----------
let screenNow = '';
function dlg(html, wide) { $('dlg').innerHTML = `<div class="card ${wide ? 'wide' : ''}" role="dialog">${html}</div>`; $('dlg').hidden = false; const c = $('dlg').querySelector('[data-close]'); if (c) c.onclick = closeDlg; }
function closeDlg() { $('dlg').hidden = true; $('dlg').innerHTML = ''; screenNow = ''; lobby.html = ''; if (room && room.meta && room.meta.status === 'lobby' && !inGame) lobby(); }
const OK = '<div class="bts"><button class="btn pri" data-close type="button">好</button></div>';
function settings() {
  const c = (k, t, on) => `<label class="chk"><input type="checkbox" data-c="${k}" ${on ? 'checked' : ''}><span>${t}</span></label>`;
  dlg(`<h2>設定</h2>${c('one', '點一下就出牌／蓋牌（不用點兩下）', pref.one)}${c('sfx', '音效', pref.snd.sfx)}${c('music', '背景音樂', pref.snd.music)}${OK}`);
  all('[data-c]', $('dlg')).forEach(i => { i.onchange = () => { const k = i.dataset.c; if (k in pref.snd) { pref.snd[k] = i.checked; Object.assign(A.set, pref.snd); A.init(); A.music(); sndBtn(); } else pref[k] = i.checked; save(); }; });
}
function rules() {
  dlg(`<h2>怎麼玩</h2><p><b>人數：</b>一定 4 人一桌，每人 13 張。線上房間人不夠，空位由電腦接替。</p><p><b>開局：</b>拿到<b>黑桃 7</b> 的人先出黑桃 7。</p><p><b>接龍：</b>之後輪到你時，可以出任何一張 <b>7</b> 開新的一排；或在已經開的排上，往下接 6、5、4…A，往上接 8、9、10…K。一次出一張，按逆時針輪流。</p><p><b>能出一定要出：</b>手上有能接的牌就一定要接。</p><p><b>蓋牌：</b>完全沒有能接的牌，就要挑一張手牌<b>蓋起來</b>（別人看不到是哪張）。蓋掉的牌點數算你的：A 是 1 點、2～10 照數字、J 11、Q 12、K 13。</p><p><b>勝負：</b>全部的牌都出完或蓋完後攤開來算，<b>蓋牌點數最少</b>的人坐上<b>大 7 王座</b>！一樣多就比蓋的張數少。</p><p><b>小技巧：</b>能接的牌有好幾張時，先出「下一張也在自己手上」的，別人還是接不上。要蓋牌時挑點數小的；但小心——蓋掉 8，你手上同花色的 9、10、J…也永遠出不去了。反過來，蓋住別人要的關鍵牌，他們只好跟著蓋。</p><p><b>操作：</b>能出的牌會亮起來。把牌<b>往上拖到牌桌</b>就出牌；或點一下選牌、再點一次出牌（設定裡可改成點一下就出）；也可以點牌桌上發亮的格子。點不能出的牌，會告訴你為什麼。</p>${OK}`);
}
function credits() { dlg(`<h2>素材來源</h2><p>排七（Sevens／Fan Tan）是傳統撲克牌遊戲。牌面、大 7 王座、特效、音效和配樂都由程式產生。</p><p><b>做法參考：</b>GitHub zaymonoid/fan-tan-strategy 的電腦出牌想法（優先出下一張也在自己手上的牌、留住卡別人的牌）；線上房間沿用本站台灣麻將的連線架構。規則、電腦與畫面程式自行撰寫。</p><p><b>角色頭像：</b>與變色大戰相同的原創角色。</p>${OK}`); }
function gameMenu() {
  dlg(`<h2>${room ? `房間 ${esc(room.code)}` : '選單'}</h2>${room ? `<p>密碼：<b>${esc(pw)}</b></p>` : ''}<div style="display:grid;gap:12px">${room ? '<button class="btn" id="mI" type="button">複製邀請連結</button>' : ''}<button class="btn" id="mR" type="button">怎麼玩</button><button class="btn" id="mS" type="button">設定</button><button class="btn" id="mQ" type="button">${room ? '離開房間' : '回首頁（自動存檔）'}</button><button class="btn pri" data-close type="button">繼續玩</button></div>`);
  if ($('mI')) $('mI').onclick = () => copyInvite(); $('mR').onclick = rules; $('mS').onclick = settings; $('mQ').onclick = () => { if (room && view && view.phase !== 'over') leaveAsk(); else { closeDlg(); quit(); } };
}
function leaveAsk() { dlg('<h2>離開房間？</h2><p>電腦會接手你的位子。用同一個帳號再進房，可以接回來繼續打。</p><div class="bts"><button class="btn pri" id="lvY" type="button">離開房間</button><button class="btn" data-close type="button">繼續玩</button></div>'); $('lvY').onclick = () => { closeDlg(); quit(); }; }

// ---------- 線上 ----------
let T = null;
async function login(ask) {
  if (LOCAL) return true; const u = await currentUser(); if (u && !u.isAnonymous) return true; if (!ask) return false;
  if (invite) try { sessionStorage.setItem('sevens_invite', JSON.stringify(invite)); } catch { /* 無法存取 */ } return !!(await googleSignIn());
}
const trans = async () => T || (T = LOCAL ? await localTransport() : await fbTransport());
const errMsg = e => ({ 'auth/popup-closed-by-user': '登入視窗被關掉了，請再試一次', 'auth/network-request-failed': '網路連線失敗，請再試一次' }[e && e.code] || (/permission/i.test((e && e.message) || '') ? '沒有權限：房間可能已經關閉' : (e && e.message) || String(e)));
async function online(code = '', pass = '') {
  const c = pref.room;
  dlg(`<h2>跟朋友線上玩</h2><div id="lg"></div><span class="fl">你的暱稱</span><input type="text" id="nk" maxlength="12" value="${esc(nick)}"><div class="two"><section><h3>開新房間</h3><div class="row"><label>出牌秒數</label>${seg('timer', TIMERS, c.timer)}</div><div class="row"><label>補位電腦</label>${seg('level', LV, c.level)}</div><span class="fl">牌形</span>${faceHTML(c.face)}<span class="fl">房間密碼（4 到 12 字）</span><input type="text" id="pw" maxlength="12" value="${esc(store.get('pw', String(Math.floor(100000 + Math.random() * 900000))))}"><div class="bts"><button class="btn pri" id="mk" type="button">建立房間</button></div></section><section><h3>加入朋友的房間</h3><span class="fl">房號</span><input type="text" id="cd" inputmode="numeric" maxlength="6" placeholder="6 位數字" value="${esc(code)}"><span class="fl">密碼</span><input type="text" id="jp" maxlength="12" value="${esc(pass)}"><div class="bts"><button class="btn pri" id="jn" type="button">加入房間</button></div></section></div><div class="err" id="err"></div><button class="btn" data-close type="button">返回</button>`, true);
  screenNow = 'online'; const err = t => { if ($('err')) $('err').textContent = t; };
  if (!TIMERS.some(t => t[0] === c.timer)) c.timer = 15;
  bindSeg($('dlg'), (k, v) => { c[k] = v; save(); if (k === 'face') setFace(v); });
  const nk = () => { const v = $('nk').value.trim(); if (!v) { err('請先輸入暱稱'); return false; } nick = v; store.set('nick', v); return true; };
  $('mk').onclick = async () => {
    if (!nk()) return; const p = $('pw').value.trim(); if (p.length < 4) return err('密碼至少 4 個字'); $('mk').disabled = true; err('建立中…'); A.init();
    try { if (!(await login(true))) throw new Error('需要先登入 Google'); const t = await trans(); pw = p; store.set('pw', p); bindRoom(await Room.create(t, { name: nick, z: pref.z }, p, { ...c, n: 4 })); } catch (e) { console.error(e); err(errMsg(e)); if ($('mk')) $('mk').disabled = false; }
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
  const show = () => { if (!inGame) { enter(); if (PHONE && r.view && r.view.phase === 'play') { wantLand = true; landscape(); } } onView(r.view); };
  r.on((w) => {
    if (room !== r) return;
    if (w === 'closed') { toast('房間已經關閉'); room = null; store.del('last'); closeDlg(); exit(); return; }
    if (w === 'view' && r.view && ((r.meta && r.meta.status === 'playing') || (r.isHost && r.host))) show();
    if (w === 'meta' && r.meta) { if (r.meta.status === 'lobby') { if (inGame) { stopAll(); inGame = false; stage.hidden = true; } lobby(); } else if (r.view && !inGame) show(); if (inGame && view && view.phase === 'over' && !$('throne').hidden) throneButtons(); }
    if (w === 'members') { for (const [u, m] of Object.entries(r.members)) { if (u !== r.uid && inGame) { if (prevOn[u] === true && !m.online) toast(`${m.name} 斷線了，電腦先幫他打`); if (prevOn[u] === false && m.online) toast(`${m.name} 回來了`); } prevOn[u] = !!m.online; } if (r.meta && r.meta.status === 'lobby') lobby(); }
    if (w === 'host') toast('原房主離線，已自動接手，牌局繼續'); if (w === 'conn') conn();
  });
  if (r.view && r.meta && r.meta.status === 'playing') show(); else lobby();
}
let connT = 0;
function conn() { clearTimeout(connT); if (!room || room.connected) { if (!$('conn').hidden) toast('已重新連上'); $('conn').hidden = true; return; } connT = setTimeout(() => { if (room && !room.connected) { $('conn').innerHTML = '網路不穩，重新連線中…<br>電腦會先幫你打，連上就還給你'; $('conn').hidden = false; } }, 1500); }
const link = () => `${location.origin}${location.pathname}${LOCAL ? '?net=local&' : '?'}room=${room.code}#pw=${encodeURIComponent(pw)}`;
async function copyInvite(share) { const t = `來玩排7接龍！點連結直接進房：\n${link()}\n（房號 ${room.code}，密碼 ${pw}）`; if (share && navigator.share) { try { await navigator.share({ title: '排7接龍', text: t }); } catch { /* 取消分享 */ } return; } try { await navigator.clipboard.writeText(t); toast('邀請已複製，貼給朋友就能進來'); } catch { toast(`房號 ${room.code}，密碼 ${pw}`, 6000); } }
function lobby() {
  if (!room || !room.meta || room.meta.status !== 'lobby' || inGame) return; const c = { ...DEFAULT_CFG, ...room.meta.cfg }, ms = room.roster(), h = room.isHost; let s = '';
  setFace(c.face);
  for (let i = 0; i < 4; i++) { const m = ms[i]; s += m ? `<div><img src="${pic(m.z)}" alt=""><span>${esc(m.name)}${m.uid === room.uid ? '（你）' : ''}<small>${m.uid === room.meta.hostUid ? '房主' : '已入座'}${m.on ? '' : '，暫時離線'}</small></span></div>` : `<div class="no">空位・電腦補上</div>`; }
  const html = `<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-end"><div>房號<div class="code">${esc(room.code)}</div>密碼 <b>${esc(pw)}</b></div><div class="bts" style="margin:0"><button class="btn" id="lC" type="button">複製邀請連結</button>${navigator.share ? '<button class="btn" id="lS" type="button">分享</button>' : ''}</div></div><div class="lob">${s}</div>${h ? `<div class="row"><label>出牌秒數</label>${seg('timer', TIMERS, c.timer)}</div><div class="row"><label>補位電腦</label>${seg('level', LV, c.level)}</div><span class="fl">牌形</span>${faceHTML(c.face)}` : `<p>每手 ${+c.timer | 0} 秒，牌形「${esc(FACES[c.face] || '')}」，補位電腦${esc(LEVELS[c.level] || '')}。</p>`}<details><summary>換角色</summary>${zodHTML()}</details><div class="bts">${h ? `<button class="btn pri" id="lG" type="button">開始玩${ms.length < 4 ? `（${4 - ms.length} 位電腦）` : ''}</button>` : '<b style="align-self:center">等房主開始…</b>'}<button class="btn" id="lL" type="button">離開房間</button></div>`;
  if (lobby.html === html && screenNow === 'lobby') return; const open = screenNow === 'lobby' && $('dlg').querySelector('details[open]'), top = $('dlg').scrollTop; dlg(html, true); lobby.html = html; screenNow = 'lobby'; if (open) $('dlg').querySelector('details').open = true; $('dlg').scrollTop = top;
  bindZod($('dlg')); $('lC').onclick = () => copyInvite(); if ($('lS')) $('lS').onclick = () => copyInvite(true); $('lL').onclick = () => { const r = room; room = null; closeDlg(); room = r; quit(); };
  bindSeg($('dlg'), (k, v) => { room.setCfg({ ...c, [k]: v }); });
  if ($('lG')) $('lG').onclick = () => { landscape(); $('lG').disabled = true; A.init(); room.start(fillSeats).catch(e => { toast(errMsg(e)); lobby.html = ''; lobby(); }); };
}
addEventListener('pagehide', () => { if (room) room.bye(); });

home();
(async () => {
  if (invite) { const i = invite; if (i.pw && await doJoin(i.code, i.pw, true)) return; if (screenNow !== 'online') online(i.code, i.pw); return; }
  const last = store.get('last', null); if (last) try { if (await login(false)) { if (await Room.alive(await trans(), last.code)) { if (!(await doJoin(last.code, last.pw, true))) { closeDlg(); home(); } } else { store.del('last'); home(); } } } catch { /* 之後再手動進房 */ }
})();
window.__sevens = { get view() { return view; }, get room() { return room; }, get host() { return host; }, pref, solo, throne, layout };
