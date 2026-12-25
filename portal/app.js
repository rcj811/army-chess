// 桌遊俱樂部首頁：依 games.js 自動排出遊戲架
import { GAMES, COMING, CATS } from './games.js';
import { arrange } from './lobby-config.js';
const ALL_GAMES = GAMES.slice();   // 後台可以調整排序、隱藏遊戲；這份保留 games.js 的原始清單
import { initAuth, signIn, signOut, gameUrl, clubIO, isLocal } from './auth.js';
import { monoAuth, monoOk, monoPopup } from './mono.js';
import { captureRef, processRef } from './club-ref.js';
captureRef();   // 找不同分享連結（?ref=&sid=）：先收起來，登入後幫分享人加道具券
import { clubGate, countOnline, maxOf, DEFAULT_MAX } from './club-gate.js';
import { clubTrack } from './club-track.js';
import { nickAvatar } from './avatar.js';
import { inAppName, escapeLine, showOpenOutside, LOGIN_MSG } from './inapp.js';
escapeLine();

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('club_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('club_' + k, JSON.stringify(v)); } catch { /* 無痕模式 */ } },
};
const isNew = g => g.added && Date.now() - new Date(g.added).getTime() < 30 * 86400000;

// ===== 音效（很小聲的「喀」，可關閉） =====
let ac = null, soundOn = store.get('sound', true);
function blip(f = 660, d = 0.06, type = 'triangle', v = 0.06) {
  if (!soundOn) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d);
    o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d);
  } catch { /* 不支援音效 */ }
}
function fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.12, 'square', 0.05), i * 70)); }
const soundBtn = $('sound');
const drawSound = () => { soundBtn.textContent = soundOn ? '🔊 音效' : '🔇 音效'; };
soundBtn.onclick = () => { soundOn = !soundOn; store.set('sound', soundOn); drawSound(); blip(880); };
drawSound();

function toast(t, ms = 2600) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; $('toasts').appendChild(el); setTimeout(() => el.remove(), ms); }

// ===== 會員：Google 登入與暱稱 =====
let user = null, nickEditing = false;
// ===== 來客數限制：登入後檢查同時在線人數，客滿就先擋在門口 =====
let gate = null, admin = null;   // admin：{ count, max }（只有管理員才有）
async function enterClub() {
  if (!user || gate) return;
  const io = await clubIO().catch(e => { console.warn(e); return null; });
  if (!io) return;
  io.get('config/lobby').then(v => { if (JSON.stringify(v ?? null) === JSON.stringify(store.get('lobbycfg', null))) return; store.set('lobbycfg', v ?? null); applyLobby(v); drawStats(); drawCats(); drawGrid(); drawRecent(); }).catch(e => console.warn('大廳排序', e));
  processRef(Object.assign(io, { local: isLocal }), user).then(m => { if (m) toast(m, 5000); }).catch(() => {});
  gate = clubGate(io, { uid: user.uid, onStatus: s => { if (s.admin && !admin) watchAdmin(io); } });
  // 大廳也記錄開啟次數和程式錯誤（後台看得到）
  clubTrack({ ready: Promise.resolve({ uid: user.uid, name: user.name }), push: io.push, update: io.update, now: io.now }, 'portal', (document.querySelector('meta[name=app-version]') || {}).content || 'dev');
}
// 管理員：大廳顯示目前在線人數，可以直接改上限
function watchAdmin(io) {
  admin = { count: 0, max: DEFAULT_MAX, io };
  io.watch('presence', v => { admin.count = countOnline(v, io.now(), null); drawAdmin(); });
  io.watch('config/maxOnline', v => { admin.max = maxOf(v); drawAdmin(); });
}
function drawAdmin() {
  let el = $('clubAdmin');
  if (!admin || !user) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'clubAdmin'; el.className = 'club-admin'; }
  const card = $('player'); if (el.parentNode !== card) card.appendChild(el);
  if (el.contains(document.activeElement)) { el.querySelector('.ca-now').textContent = admin.count; return; }
  el.innerHTML = `<span class="ca-t">👑 管理員</span><span>目前在線 <b class="ca-now">${admin.count}</b> 人</span><label>同時上限 <input id="caMax" type="number" min="1" max="1000" value="${admin.max}"> 人</label><button class="mini ok" id="caSave" type="button">儲存</button><a class="ca-link" href="admin/${location.search.includes('net=local') ? '?net=local' : ''}">🛠 開啟後台 →</a>`;
  const save = async () => {
    const v = Math.floor(+$('caMax').value);
    if (!(v >= 1 && v <= 1000)) { toast('上限要在 1～1000 之間'); return; }
    try { await admin.io.set('config/maxOnline', v); blip(880); toast(`同時在線上限改成 ${v} 人`); $('caMax').blur(); }
    catch (e) { console.error(e); toast('儲存失敗：' + (e.message || e)); }
  };
  $('caSave').onclick = save;
  $('caMax').onkeydown = e => { if (e.key === 'Enter') save(); };
}
const NICK_A = ['快樂', '無敵', '神算', '閃電', '幸運', '飛天', '雷霆', '常勝', '超級', '酷炫'];
const NICK_B = ['玩家', '棋王', '大富翁', '司令', '骰子王', '小兵', '軍師', '冠軍', '高手', '旅人'];
const avHTML = n => { const a = nickAvatar(n); return `<span class="av nickav${[...a.text].length > 1 ? ' two' : ''}" style="background:${a.color}" title="${esc(n)}">${esc(a.text)}</span>`; };
const getNick = () => store.get('nick', '') || '';
const inApp = !!inAppName();
function drawPlayer(err = '') {
  const el = $('player');
  if (!user) {
    el.innerHTML = `<div class="gate-logo"><span>🎲</span>桌遊俱樂部<small>${NEXT ? '登入後就會帶你進入遊戲' : '請先登入，才能進入大廳'}</small></div><div class="pl-hi"><b>🎟️ 會員登入</b><span>在這裡用 Google 登入一次，進每一款遊戲都會自動登入，不用再登入。</span></div>
      <p class="pl-note">登入只用來記錄你玩過幾局和留言，不會公開你的 Email。</p>
      <button class="btn gbtn" id="glogin" type="button"><span class="g">G</span> 使用 Google 帳號登入</button>
      ${inApp ? '<div class="pl-err">你現在是在「${esc(inAppName())}」App 裡面開啟，Google 不允許在這裡登入。請按上面按鈕改用 Safari／Chrome 開啟。</div>' : ''}
      <div class="pl-err" id="plerr">${err}</div>`;
    if (inApp) setTimeout(showOpenOutside, 300);
    $('glogin').onclick = async () => {
      const b = $('glogin'); b.disabled = true; blip(700);
      try {
        const u = await signIn(); if (!u) return;
        user = u; enterClub(); prepMono();
        if (!getNick()) store.set('nick', (u.name || '').slice(0, 12) || NICK_A[Math.floor(Math.random() * 10)] + NICK_B[Math.floor(Math.random() * 10)]);
        lockScreen(false); fanfare(); drawPlayer(); toast(`歡迎，${getNick() || user.name}！`);
        if (goNext()) return;
        const r = $('player').getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + 30);
      } catch (e) {
        console.error(e); b.disabled = false;
        const m = { ...LOGIN_MSG, 'auth/popup-closed-by-user': '登入視窗被關掉了，請再試一次', 'auth/network-request-failed': '網路連線失敗，請再試一次', 'auth/unauthorized-domain': '這個網址還沒被允許登入，請通知管理員（Firebase 授權網域）', 'auth/operation-not-allowed': '伺服器還沒開啟 Google 登入，請通知管理員' }[e.code];
        $('plerr').textContent = m || '登入失敗：' + (e.code || e.message || e);
      }
    };
    return;
  }
  const nick = getNick();
  // 暱稱就是歡迎詞裡的名字：按旁邊的 ✏️ 直接在原地改，不另外佔一塊
  const editing = !nick || nickEditing;
  const hi = editing
    ? `<div class="pl-edit"><i class="lb">${nick ? '歡迎回來，' : '取個暱稱：'}</i><input id="nick" maxlength="12" value="${esc(nick)}" placeholder="其他玩家看到的名字" aria-label="遊戲暱稱"><button class="mini ok" id="nicksave" type="button" title="儲存（Enter）" aria-label="儲存">✔</button><button class="mini" id="nickrand" type="button" title="隨機取名" aria-label="隨機取名">🎲</button>${nick ? '<button class="mini" id="nickcancel" type="button" title="取消（Esc）" aria-label="取消">✕</button>' : ''}</div>`
    : `<b>歡迎回來，<span class="nm">${esc(nick)}</span>！<button class="pen" id="nickedit" type="button" title="修改暱稱" aria-label="修改暱稱">✏️</button></b>`;
  el.innerHTML = `<div class="pl-row">${avHTML(nick || user.name)}
      <div class="pl-hi">${hi}<span>${esc(user.email)}・進遊戲會自動登入</span></div>
      <button class="btn ghost" id="logout" type="button">登出</button></div>`;
  drawAdmin();
  $('logout').onclick = async () => { if (!confirm('確定要登出嗎？')) return; await signOut(); user = null; nickEditing = false; lockScreen(true); drawPlayer(); location.reload(); };
  if (!editing) { $('nickedit').onclick = () => { nickEditing = true; blip(700); drawPlayer(); const i = $('nick'); i.focus(); i.select(); }; return; }
  const save = () => { const v = $('nick').value.trim(); if (!v) { toast('暱稱不能空白'); return; } store.set('nick', v); nickEditing = false; blip(880); toast('暱稱已儲存，進遊戲會自動帶入'); drawPlayer(); };
  $('nicksave').onclick = save;
  $('nick').onkeydown = e => { if (e.key === 'Enter') save(); if (e.key === 'Escape' && nick) { nickEditing = false; drawPlayer(); } };
  $('nick').oninput = () => { const a = el.querySelector('.nickav'), n = $('nick').value.trim() || user.name, v = nickAvatar(n); a.textContent = v.text; a.style.background = v.color; a.classList.toggle('two', [...v.text].length > 1); };
  $('nickrand').onclick = () => { $('nick').value = NICK_A[Math.floor(Math.random() * 10)] + NICK_B[Math.floor(Math.random() * 10)]; $('nick').oninput(); blip(400 + Math.random() * 400); };
  if ($('nickcancel')) $('nickcancel').onclick = () => { nickEditing = false; drawPlayer(); };
}
// 進遊戲：網址只帶暱稱。登入憑證、Email 一律不放進網址
// （把 Google 憑證放在網址裡交給別的網站，會被 Chrome 安全瀏覽當成騙帳號的釣魚手法）
async function launch(g, x, y) {
  if (!user) {
    const p = $('player'); p.classList.remove('attn'); void p.offsetWidth; p.classList.add('attn');
    p.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast('請先在上面用 Google 登入'); blip(200, 0.15, 'square', 0.05); return false;
  }
  const data = { n: getNick() || user.name };
  // 大富翁（另一個 Firebase 專案）：大廳還沒幫它登入過，就趁這次點擊跳一次 Google 視窗（帶入同一個帳號），之後都不用再登入
  const ask = g.id === 'monopoly' && !isLocal && monoReady && !monoOk(user.email) ? monoPopup(user.email) : null;
  remember(g.id); fanfare(); confetti(x, y);
  const go = () => { location.href = gameUrl(g.url, data); };
  if (ask) { toast('正在用大廳的帳號登入大富翁…'); ask.then(() => setTimeout(go, 200)); } else setTimeout(go, 550);
  return true;
}

// ===== 招牌燈泡 =====
let bulbSize = '';
function bulbs() {
  const el = $('bulbs');
  const w = el.clientWidth, h = el.clientHeight, gap = 26;
  if (bulbSize === w + 'x' + h) return;   // 招牌大小沒變就不重排
  bulbSize = w + 'x' + h; el.innerHTML = '';
  const pts = [];
  for (let x = 0; x <= w; x += gap) pts.push([x, 0], [x, h]);
  for (let y = gap; y < h; y += gap) pts.push([0, y], [w, y]);
  pts.forEach(([x, y], i) => { const b = document.createElement('i'); b.className = 'bulb b' + (i % 3); b.style.left = x + 'px'; b.style.top = y + 'px'; el.appendChild(b); });
}

// ===== 桌上散落的道具（籌碼、棋子、卡牌、骰子、金幣） =====
const SVG = {
  chip: c => `<svg width="62" height="62" viewBox="0 0 62 62"><circle cx="31" cy="31" r="29" fill="${c}"/><circle cx="31" cy="31" r="29" fill="none" stroke="#fff" stroke-width="6" stroke-dasharray="9 9"/><circle cx="31" cy="31" r="18" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/><circle cx="31" cy="31" r="14" fill="${c}"/></svg>`,
  meeple: c => `<svg width="56" height="60" viewBox="0 0 56 60"><path d="M28 2c7 0 11 5 11 11 0 4-2 7-4 9l15 6c4 2 5 6 3 9s-6 3-9 2l-6-2 9 20c1 2 0 3-2 3H37l-9-14-9 14H11c-2 0-3-1-2-3l9-20-6 2c-3 1-7 1-9-2s-1-7 3-9l15-6c-2-2-4-5-4-9C17 7 21 2 28 2z" fill="${c}" stroke="rgba(0,0,0,.25)" stroke-width="2"/></svg>`,
  card: (c, s) => `<svg width="52" height="72" viewBox="0 0 52 72"><rect x="1" y="1" width="50" height="70" rx="6" fill="#fffdf6" stroke="#ccc"/><text x="8" y="18" font-size="14" font-weight="900" fill="${c}">A</text><text x="26" y="46" font-size="26" text-anchor="middle" fill="${c}">${s}</text></svg>`,
  coin: () => `<svg width="44" height="44" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20" fill="#f2c230" stroke="#b8860b" stroke-width="3"/><circle cx="22" cy="22" r="14" fill="none" stroke="#b8860b" stroke-width="2"/><text x="22" y="29" font-size="18" font-weight="900" text-anchor="middle" fill="#8a5a00">$</text></svg>`,
  pawn: c => `<svg width="40" height="64" viewBox="0 0 40 64"><circle cx="20" cy="13" r="10" fill="${c}"/><path d="M12 26h16l-3 10 7 20H8l7-20z" fill="${c}"/><rect x="4" y="54" width="32" height="8" rx="3" fill="${c}"/></svg>`,
  tank: () => `<svg width="80" height="48" viewBox="0 0 80 48"><rect x="6" y="26" width="68" height="16" rx="8" fill="#3b4a2c"/><rect x="12" y="16" width="52" height="14" rx="4" fill="#5a7040"/><rect x="26" y="6" width="24" height="12" rx="4" fill="#6b8450"/><rect x="48" y="9" width="30" height="5" rx="2" fill="#3b4a2c"/>${[14, 26, 38, 50, 62].map(x => `<circle cx="${x}" cy="34" r="5" fill="#222"/>`).join('')}</svg>`,
  house: () => `<svg width="46" height="42" viewBox="0 0 46 42"><path d="M4 20L23 4l19 16v20H4z" fill="#2f8a57" stroke="#1d5a38" stroke-width="2"/><rect x="18" y="26" width="10" height="14" fill="#1d5a38"/></svg>`,
};
// 固定的亂數：每次排出來的位置都一樣，不會一捲動就全部換位置
function seeded(n) { return () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; }; }
function props() {
  const el = $('props'); el.innerHTML = '';
  const W = innerWidth, H = Math.max(innerHeight, document.body.scrollHeight);
  const rnd = seeded(20261209);
  const kinds = [['chip', '#c8322b'], ['chip', '#2456a8'], ['chip', '#2f8a57'], ['meeple', '#e0a21e'], ['meeple', '#c8322b'], ['card', '#c8322b', '♥'], ['card', '#222', '♠'], ['coin'], ['coin'], ['pawn', '#8a3ab8'], ['tank'], ['house'], ['chip', '#222'], ['meeple', '#2456a8']];
  const n = W < 700 ? 9 : 18;
  for (let i = 0; i < n; i++) {
    const [k, a, b] = kinds[i % kinds.length];
    const d = document.createElement('div'); d.className = 'prop'; d.innerHTML = SVG[k](a, b);
    // 放在左右兩側，避開中間的遊戲架
    const side = i % 2 ? 1 : 0;
    const x = side ? W - 20 - rnd() * Math.max(60, (W - 1180) / 2 + 40) : rnd() * Math.max(60, (W - 1180) / 2 + 40) - 20;
    d.style.left = x + 'px'; d.style.top = (60 + rnd() * (H - 140)) + 'px';
    d.style.transform = `rotate(${Math.round(rnd() * 60 - 30)}deg)`;
    d.style.setProperty('--r2', Math.round(rnd() * 20 - 10) + 'deg');
    d.style.animationDelay = (-rnd() * 7) + 's'; d.style.animationDuration = (5 + rnd() * 5) + 's';
    d.style.opacity = W < 700 ? 0.5 : 0.9;
    el.appendChild(d);
  }
}

// ===== 統計與分類 =====
function drawStats() { $('stats').innerHTML = [`<b>${GAMES.length}</b> 款遊戲`, '🤖 可跟電腦玩', '🌐 線上開房', '💯 完全免費'].map(t => `<div class="stat">${t}</div>`).join(''); }
// 後台的排序設定：先用上次記住的（畫面不會跳），登入後再讀最新的
function applyLobby(raw) { GAMES.splice(0, GAMES.length, ...arrange(ALL_GAMES, raw)); }
applyLobby(store.get('lobbycfg', null)); drawStats();
let cat = 'all';
function drawCats() {
  const used = new Set(GAMES.flatMap(g => g.cat || []));
  $('cats').innerHTML = CATS.filter(([k]) => k === 'all' || used.has(k)).map(([k, l]) => `<button class="chip ${k === cat ? 'on' : ''}" data-c="${k}" type="button">${l}</button>`).join('');
  $('cats').querySelectorAll('[data-c]').forEach(b => b.onclick = () => { cat = b.dataset.c; blip(520 + Math.random() * 200); drawCats(); drawGrid(); });
}

// ===== 遊戲架 =====
function boxHTML(g, i) {
  const badge = g.badge || (isNew(g) ? '新上架' : '');
  return `<a class="box" href="${esc(g.url)}" data-id="${esc(g.id)}" style="--c:${esc(g.color)};animation-delay:${i * 0.09}s">
    ${badge ? `<div class="ribbon ${/新/.test(badge) ? 'new' : ''}">${esc(badge)}</div>` : ''}
    <div class="cover">${g.img ? `<img src="${esc(g.img)}" alt="${esc(g.name)} 遊戲畫面" loading="lazy" width="880" height="540">` : `<div class="noimg">${esc(g.icon || '🎲')}</div>`}
      <div class="title-plate"><span class="ic">${esc(g.icon || '🎲')}</span><div><b>${esc(g.name)}</b><small>${esc(g.sub || '')}</small></div></div></div>
    <div class="body">
      <p class="desc">${esc(g.desc)}</p>
      <div class="meta"><span>👥 ${esc(g.players)}</span><span>⏱️ ${esc(g.time)}</span></div>
      <div class="tags">${(g.modes || []).map(m => `<span class="tag">${esc(m)}</span>`).join('')}</div>
      <span class="play">開始遊戲 <span class="arrow">▶</span></span>
    </div></a>`;
}
function drawGrid() {
  const list = GAMES.filter(g => cat === 'all' || (g.cat || []).includes(cat));
  let html = list.map(boxHTML).join('');
  // 空位補上「開發中」，讓架子看起來還有位置
  const cols = Math.max(1, Math.floor(($('grid').clientWidth + 26) / 326));
  const slots = cat === 'all' ? ((cols - (list.length % cols)) % cols || 1) : 0;
  for (let k = 0; k < slots; k++) { const c = COMING[k % Math.max(1, COMING.length)] || { icon: '❓', name: '新遊戲開發中', hint: '敬請期待' }; html += `<div class="soon" style="animation-delay:${(list.length + k) * 0.09}s"><div class="q">${esc(c.icon)}</div><b>${esc(c.name)}</b><span>${esc(c.hint)}</span></div>`; }
  if (!list.length) html = '<div class="soon"><div class="q">🔍</div><b>這個分類還沒有遊戲</b><span>之後會陸續增加</span></div>';
  $('grid').innerHTML = html;
  gridCols = cols;
  bindBoxes();
}
let gridCols = 0;
function bindBoxes() {
  document.querySelectorAll('.box').forEach(el => {
    el.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--ry', (x * 10).toFixed(1) + 'deg'); el.style.setProperty('--rx', (-y * 8).toFixed(1) + 'deg');
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--ry', '0deg'); el.style.setProperty('--rx', '0deg'); });
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') blip(740, 0.05); });
    el.addEventListener('click', e => {
      e.preventDefault();
      const g = GAMES.find(x => x.id === el.dataset.id);
      launch(g, e.clientX, e.clientY).then(ok => { if (ok) el.style.transform = 'perspective(900px) scale(.96)'; });
    });
  });
}

// ===== 最近玩過 =====
function remember(id) { const r = store.get('recent', []).filter(x => x !== id); r.unshift(id); store.set('recent', r.slice(0, 6)); }
function drawRecent() {
  const r = store.get('recent', []).map(id => GAMES.find(g => g.id === id)).filter(Boolean);
  $('recentWrap').hidden = !r.length;
  $('recent').innerHTML = r.map(g => `<a class="rcard" href="${esc(g.url)}" style="--c:${esc(g.color)}">${g.img ? `<img src="${esc(g.img)}" alt="">` : `<span style="font-size:30px">${esc(g.icon)}</span>`}<div><b>${esc(g.name)}</b><small>再玩一次 ▶</small></div></a>`).join('');
  $('recent').querySelectorAll('a').forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); launch(r[i], e.clientX, e.clientY); }));
}

// ===== 隨機挑一款 =====
$('lucky').onclick = e => {
  e.preventDefault();
  const boxes = [...document.querySelectorAll('.box')]; if (!boxes.length) return;
  let k = 0; const total = 10 + Math.floor(Math.random() * boxes.length * 2);
  boxes.forEach(b => b.style.outline = '');
  const step = () => {
    boxes.forEach(b => b.style.outline = ''); const b = boxes[k % boxes.length]; b.style.outline = '6px solid #ffcf4a'; blip(500 + (k % 5) * 80, 0.05, 'square', 0.04);
    if (++k < total) setTimeout(step, 70 + k * 12);
    else { b.scrollIntoView({ behavior: 'smooth', block: 'center' }); fanfare(); const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 3); setTimeout(() => { b.style.outline = ''; }, 2500); }
  };
  step();
};
// 骰子點一下會加速
['die1', 'die2'].forEach(id => { const d = $(id); d.style.cursor = 'pointer'; d.parentElement.style.pointerEvents = 'auto'; d.onclick = () => { d.style.animationDuration = '0.8s'; blip(300, 0.1, 'square', 0.05); setTimeout(() => { d.style.animationDuration = ''; }, 1200); }; });

// ===== 彩帶 =====
const cv = $('confetti'), cx = cv.getContext('2d'); let bits = [], raf = 0;
function confetti(x, y) {
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; cx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
  const cols = ['#ffcf4a', '#c8322b', '#2456a8', '#2f8a57', '#ff7ab0', '#ffffff'];
  for (let i = 0; i < 90; i++) { const a = Math.random() * Math.PI * 2, s = 3 + Math.random() * 7; bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 4, r: Math.random() * 6, vr: Math.random() - 0.5, w: 6 + Math.random() * 6, h: 4 + Math.random() * 6, c: cols[i % cols.length], life: 60 + Math.random() * 30 }); }
  if (!raf) raf = requestAnimationFrame(tick);
}
function tick() {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  bits = bits.filter(b => b.life-- > 0);
  for (const b of bits) { b.vy += 0.25; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += b.vr; cx.save(); cx.translate(b.x, b.y); cx.rotate(b.r); cx.globalAlpha = Math.min(1, b.life / 20); cx.fillStyle = b.c; cx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); cx.restore(); }
  raf = bits.length ? requestAnimationFrame(tick) : 0;
}

// ===== 從遊戲被送回來登入：登入後自動帶回原本要去的遊戲（房間邀請也會保留） =====
const NEXT = (() => {
  const n = new URLSearchParams(location.search).get('next');
  if (!n) return null;
  if (n.startsWith('/') && !n.startsWith('//')) return n;
  try {   // 別的網站的遊戲（大富翁、陸軍棋）：只接受遊戲清單裡的網址
    const u = new URL(n);
    if (u.origin === location.origin) return u.pathname + u.search + u.hash;   // 本站的遊戲（大富翁從舊網址轉過來時是完整網址）
    if (u.protocol === 'https:' && GAMES.some(g => /^https:/.test(g.url) && new URL(g.url).origin === u.origin)) return n;
  } catch { /* 格式不對 */ }
  return null;
})();
function goNext() {
  if (!NEXT || !user) return false;
  // 保險：短時間內同一個地方來回超過 2 次就停下來，不要一直彈來彈去
  let hop = { n: NEXT, c: 0, t: 0 };
  try { const h = JSON.parse(sessionStorage.getItem('club_hop') || 'null'); if (h && h.n === NEXT && Date.now() - h.t < 20000) hop = h; } catch { /* 無法存取 */ }
  hop.c++; hop.t = Date.now();
  try { sessionStorage.setItem('club_hop', JSON.stringify(hop)); } catch { /* 無法存取 */ }
  if (hop.c > 2) { history.replaceState(null, '', location.pathname + (new URLSearchParams(location.search).get('net') ? '?net=local' : '')); toast('進入遊戲時出了問題，請直接點下面的遊戲'); return false; }
  const g = GAMES.find(x => (/^https?:/.test(x.url) ? NEXT.startsWith(new URL(x.url).origin) : NEXT.startsWith('/' + x.url.replace(/\/$/, ''))));
  if (g) remember(g.id);
  toast('正在帶你回到遊戲…'); fanfare();
  setTimeout(() => { location.replace(gameUrl(NEXT, { n: getNick() || user.name })); }, 500);
  return true;
}
// 先把大富翁的登入準備好（點大富翁時才能立刻跳出登入視窗，不會被瀏覽器擋掉）
let monoReady = false;
function prepMono() { if (!user || isLocal || monoReady) return; monoAuth().then(() => { monoReady = true; }).catch(e => console.warn('大富翁登入準備', e)); }
// 沒登入時整個畫面只顯示登入（網頁、App 都一樣）
function lockScreen(on) { document.body.classList.toggle('locked', !!on); }

// ===== 開始 =====
drawCats(); drawGrid(); drawRecent();
// 舊版遊戲按「從桌遊俱樂部登入」會帶 ?relink= 回來
const relink = new URLSearchParams(location.search).get('relink');
initAuth().then(r => {
  user = r.user; lockScreen(!user); drawPlayer(); enterClub(); prepMono();
  if (user) goNext();
  if (relink) {   // 舊版遊戲會帶 ?relink= 回來，現在只要清掉網址就好
    history.replaceState(null, '', location.pathname + (new URLSearchParams(location.search).get('net') ? '?net=local' : ''));
  }
}).catch(e => { console.error(e); user = null; lockScreen(true); drawPlayer('無法連線到登入伺服器：' + (e.message || e)); });
requestAnimationFrame(() => { bulbs(); props(); });
// 手機、平板捲動時網址列會縮起來，瀏覽器會當成「視窗變高」：
// 只有寬度真的改變（轉向、拉視窗）才重排，而且遊戲卡片只有欄數變了才重畫，避免看起來像整頁重新整理
let rt, lastW = innerWidth;
addEventListener('resize', () => {
  clearTimeout(rt);
  rt = setTimeout(() => {
    if (Math.abs(innerWidth - lastW) < 2) return;
    lastW = innerWidth;
    bulbs(); props();
    const cols = Math.max(1, Math.floor(($('grid').clientWidth + 26) / 326));
    if (cols !== gridCols) drawGrid();
  }, 250);
});
// 從遊戲按上一頁回來時，重新整理「最近玩過」
addEventListener('pageshow', () => { drawRecent(); document.querySelectorAll('.box').forEach(b => { b.style.transform = ''; }); });
