// 主程式：畫面切換、對局流程、連線房間
import { Scene3D, COLOR_HEX } from './scene.js';
import * as R from './rules.js';
import { aiAction, aiSetup, LEVELS, mirror } from './ai.js';
import { Room, firebaseTransport, broadcastTransport } from './net.js';
import { initCloud } from './cloud.js';
import { inAppName, escapeLine, LOGIN_MSG } from '../portal/inapp.js';
escapeLine();
import { takeClubData, CLUB_URL } from './club.js';
import { sfx, unlock, setMusic, setSfx, audioPrefs, setMusicVolume, setSfxVolume, setTrack, setMood, previewTrack, currentTrack, TRACKS } from './audio.js';
import { nickAvatar } from '../portal/avatar.js';
import { joinClub } from '../shared/club-gate-game.js';
import { yourTurn } from '../shared/your-turn.js';
import { offerShare } from '../portal/club-share.js';
document.addEventListener('pointerdown', () => unlock(), { capture: true });
document.addEventListener('click', e => { if (e.target.closest('button')) sfx.click(); }, { capture: true });

const $ui = document.getElementById('ui');
export const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : '開發版';
{ const v = document.createElement('div'); v.className = 'version'; v.textContent = '版本 ' + VERSION; document.body.appendChild(v); }
const verNum = v => { const m = /v1\.(\d+)/.exec(v || ''); return m ? +m[1] : 0; };
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('ac_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ac_' + k, JSON.stringify(v)); } catch { /* 無法存取 */ } },
  del(k) { try { localStorage.removeItem('ac_' + k); } catch { /* 無法存取 */ } },
};
const params = new URLSearchParams(location.search);
// 邀請連結 ?room=房號#pw=密碼：讀出密碼後從網址拿掉
const INVITE_PW = (() => {
  const m = location.hash.match(/(?:^#|&)pw=([^&]*)/);
  let pw = '';
  if (m) { history.replaceState(null, '', location.pathname + location.search); try { pw = decodeURIComponent(m[1]); } catch { /* 格式不對 */ } }
  // 要轉址去 Google 登入時密碼會不見，先記在這個分頁裡
  try { if (pw) sessionStorage.setItem('ac_invite', JSON.stringify([params.get('room'), pw])); else { const v = JSON.parse(sessionStorage.getItem('ac_invite') || 'null'); if (v && v[0] === params.get('room')) pw = v[1]; } } catch { /* 無法存取 */ }
  return pw;
})();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clone = o => JSON.parse(JSON.stringify(o));
const LV = k => (LEVELS[k] ? LEVELS[k].name : '普通');
const pieceName = t => (t >= 0 ? R.NAMES[t] : '暗棋');
const colorName = c => (c === 0 ? '紅' : c === 1 ? '藍' : '');
const dot = c => `<span class="cdot" style="background:${c >= 0 ? COLOR_HEX[c] : '#a89772'}"></span>`;

// ===== 新版本提醒 =====
let latestVersion = null;
async function checkUpdate() {
  if (VERSION === '開發版') return;
  try {
    const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
    const v = (await r.text()).trim();
    if (v && v !== VERSION && verNum(v) > verNum(VERSION)) { latestVersion = v; showUpdateBar(); }
  } catch { /* 離線時略過 */ }
}
function showUpdateBar() {
  if (document.getElementById('updbar')) return;
  const el = document.createElement('div'); el.id = 'updbar'; el.className = 'updbar';
  const playing = G.mode === 'online-game' && G.view && G.view.phase !== 'over';
  el.innerHTML = `<span>🆕 有新版本 ${esc(latestVersion)}${playing ? '（建議這局結束後再更新）' : ''}</span><button id="updgo">立即更新</button><button class="ghost" id="updlater">稍後</button>`;
  document.body.appendChild(el);
  el.querySelector('#updgo').onclick = () => doUpdate();
  el.querySelector('#updlater').onclick = () => { el.remove(); setTimeout(showUpdateBar, 10 * 60000); };
}
function doUpdate(rejoin) { try { if (rejoin) sessionStorage.setItem('ac_rejoin', JSON.stringify(rejoin)); } catch { /* 無法存取 */ } location.reload(); }
setInterval(checkUpdate, 3 * 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
setTimeout(checkUpdate, 5000);

// ===== 全域狀態 =====
// mode：null 首頁、'local' 本機對局、'online' 房間大廳、'online-game' 連線對局
// full：完整狀態（本機或房主才有）；view：目前畫面上顯示的（某一方看得到的）
const G = {
  mode: null, full: null, view: null, viewer: 0, players: null, room: null, queue: [], busy: false,
  sel: -1, layout: null, swapIdx: -1, marks: {}, sheet: null, cover: null, waiting: false, aiTimer: null, turnSince: Date.now(),
};
window.__G = G;   // 方便測試
window.__R = R;
let scene;
function boot() {
  scene = new Scene3D(document.getElementById('stage'));
  if (store.get('lowPower', matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 600)) scene.setLowPower(true);   // 手機預設省電模式
  scene.battleStyle = store.get('battleStyle', 'full');
  window.__scene = scene;
  scene.onCellClick = cell => onCell(cell);
  scene.onCellHold = cell => onHold(cell);
  // 按住自己的棋拖到目的地放開（布陣時拖到另一顆自己的棋上就交換）
  scene.onDragCheck = cell => !!dragInfo(cell, false);
  scene.onDragStart = cell => dragInfo(cell, true);
  scene.onDrop = (from, to) => {
    const v = G.view; if (!v) return false; const me = mySeatNow();
    if (v.phase === 'setup') { G.swapIdx = cellToIdx(me, from); onCell(to); return false; }
    G.sel = from; onCell(to); return true;
  };
  scene.onDragCancel = () => { render(); };
  scene.onStep = (rail, first) => { if (rail) { if (first) sfx.rail(); } else sfx.step(); };
  scene.onAmbient = name => { if (sfx[name] && !document.hidden) sfx[name](); };
  const ld = document.getElementById('loading');
  scene.onProgress = p => { ld.textContent = `載入戰場 ${Math.round(p * 100)}%`; };
  scene.ready.then(() => ld.remove());
  // 首頁背景：示範布陣
  const demo = R.createGame({ mode: 'dark', players: [{ name: 'A' }, { name: 'B' }] });
  scene.preview = [aiSetup('hard'), null];
  scene.sync(demo, 0); scene.preview = null;
  Room.version = VERSION;
  let rejoin = null; try { rejoin = JSON.parse(sessionStorage.getItem('ac_rejoin') || 'null'); sessionStorage.removeItem('ac_rejoin'); } catch { /* 無法存取 */ }
  $ui.innerHTML = '<div class="screen"><div class="card stack"><div class="title">陸軍棋</div><div class="sub">連線中…</div></div></div>';
  initCloud(params.get('net') === 'local').then(async c => {
    G.cloud = c; await useClub(c); if (c.user) recordLoginOnce(); route(rejoin);
  }).catch(e => {
    console.error(e);
    $ui.innerHTML = `<div class="screen"><div class="card stack"><div class="title">陸軍棋</div><div class="err">無法連線到伺服器：${esc(e.message || e)}<br>請確認網路後重新整理。</div><button class="primary" onclick="location.reload()">重新整理</button></div></div>`;
  });
}
// 從桌遊俱樂部進來：帶入暱稱，並用大廳交過來的 Google 憑證自動登入
async function useClub(c) {
  const club = takeClubData(); if (!club) return;
  if (club.n) store.set('name', String(club.n).slice(0, 12));
  // 安全：不接受網址帶來的登入憑證（別人可以做一個連結，讓你被登入成他的帳號）；只讀暱稱
}
function route(rejoin) {
  if (location.hash === '#admin') { showAdmin(); return; }
  if (!G.cloud.user) { showLogin(rejoin); return; }
  if (rejoin) { showHome(); doJoin(rejoin.code, rejoin.password, store.get('name', '玩家')); return; }
  if (params.get('room')) showJoin(params.get('room'), INVITE_PW); else autoResume();
}
// 重新整理或重開網頁：上次的房間還在（沒按離開、還沒結束）就自動回去，跟大富翁、西瓜棋一樣
async function autoResume() {
  const last = store.get('lastRoom', null);
  if (!last || !last.password) { showHome(); return; }
  $ui.innerHTML = `<div class="screen"><div class="card">正在回到房間 ${esc(last.code)}…</div></div>`;
  try {
    const t = await transport();
    if (await Room.alive(t, last.code)) { await doJoin(last.code, last.password, store.get('name', '玩家')); return; }
    store.del('lastRoom');
  } catch { /* 回不去就回首頁 */ }
  showHome();
}
window.addEventListener('hashchange', () => { if (G.cloud && location.hash === '#admin' && !inGame()) route(); });
const inGame = () => (G.mode === 'local' || G.mode === 'online-game') && G.view && G.view.phase !== 'over';
function recordLoginOnce() {
  try { if (sessionStorage.getItem('ac_login_rec') === G.cloud.user.uid) return; sessionStorage.setItem('ac_login_rec', G.cloud.user.uid); } catch { /* 無法存取 */ }
  G.cloud.recordLogin(store.get('name', '')).catch(e => console.warn('recordLogin', e));
}
const inApp = !!inAppName();
function on(id, fn) { const el = document.getElementById(id); if (el) el.onclick = fn; }

// ======================= 登入 =======================
function showLogin(rejoin) {
  setMood('home'); resetBoard();
  $ui.innerHTML = `<div class="screen"><div class="card stack">
    <div class="title">陸軍棋</div>
    <div class="sub">3D 立體・暗棋裁判制 × 翻棋</div>
    <p style="margin:4px 0">請先用 Google 帳號登入再開始玩。登入只用來記錄你玩過幾局和你的留言，不會公開你的 Email。</p>
    <button class="primary gbtn" id="glogin"><span class="g">G</span> 使用 Google 帳號登入</button>
    ${inApp ? '<div class="err">你現在是在 LINE／Facebook 等 App 裡面開啟，Google 不允許在這裡登入。請點右上角選單，選「用預設瀏覽器開啟」（Chrome 或 Safari）再登入。</div>' : ''}
    ${G.clubErr ? `<div class="err">${esc(G.clubErr)}</div>` : ''}
    <div class="err" id="err"></div>
    <div class="small" style="text-align:center">版本 ${esc(VERSION)}</div>
  </div></div>`;
  on('glogin', async () => {
    const b = document.getElementById('glogin'); b.disabled = true;
    try {
      await G.cloud.signIn();
      if (!G.cloud.user) return;
      if (!store.get('name', '')) store.set('name', G.cloud.user.name.slice(0, 12));
      recordLoginOnce(); route(rejoin);
    } catch (e) {
      console.error(e); b.disabled = false;
      const m = { ...LOGIN_MSG, 'auth/popup-closed-by-user': '登入視窗被關掉了，請再試一次', 'auth/network-request-failed': '網路連線失敗，請再試一次', 'auth/operation-not-allowed': '伺服器還沒開啟 Google 登入，請通知管理員', 'auth/unauthorized-domain': '這個網址還沒被允許登入，請通知管理員' }[e.code];
      document.getElementById('err').textContent = m || ('登入失敗：' + (e.code || e.message || e));
    }
  });
}

// ======================= 首頁 =======================
const NICK_A = ['鐵血', '無敵', '神算', '閃電', '鋼鐵', '飛虎', '雷霆', '常勝', '神勇', '迷彩'];
const NICK_B = ['司令', '軍長', '工兵', '小兵', '參謀', '將軍', '排長', '炮兵', '連長', '旗手'];
function defaultName() {
  let n = store.get('name', '');
  if (!n) { n = NICK_A[Math.floor(Math.random() * 10)] + NICK_B[Math.floor(Math.random() * 10)]; store.set('name', n); }
  return n;
}
function resetBoard() {
  if (!scene) return;
  scene.preview = [aiSetup('hard'), aiSetup('hard')];
  scene.setHighlights({}); scene.setMarks({});
  scene.sync(R.createGame({ mode: 'dark', players: [{ name: 'A' }, { name: 'B' }] }), 0);
  scene.preview = null;
}
function showHome() {
  setMood('home');
  if (!G.cloud || !G.cloud.user) { leaveRoom(); if (G.cloud) showLogin(); return; }
  leaveRoom(); stopGame(); resetBoard();
  G.mode = null;
  const name = defaultName(); const u = G.cloud.user;
  const last = store.get('lastRoom', null);
  $ui.innerHTML = `<div class="screen"><div class="card stack">
    <div class="userbar"><span class="av nickav" id="myav"></span><span class="un"></span><button class="ghost sm" id="admin" style="display:none">🛠 後台</button><button class="ghost sm" id="logout">登出</button></div>
    <div class="title">陸軍棋</div>
    <div class="sub">3D 立體・暗棋裁判制 × 翻棋</div>
    <div><label for="nm">你的暱稱（可以自己改）</label><input id="nm" maxlength="12" value="${esc(name)}"></div>
    <button class="primary" id="local">對電腦（練習）</button>
    <div class="row"><button id="create">🌐 建立房間</button><button id="join">🚪 加入房間</button></div>
    <div class="small" style="text-align:center">跟朋友對戰：建立房間後把邀請連結傳給朋友，點開就能進房</div>
    ${last ? `<button class="ghost" id="rejoin" style="visibility:hidden">回到上次的房間 ${esc(last.code)}</button>` : ''}
    <div class="row"><button class="ghost" id="rules">📖 規則說明</button><button class="ghost" id="haudio">🎵 音樂與音效</button><button class="ghost" id="fb">💬 留言評分</button></div>
    <button class="ghost" id="club">🎲 回桌遊俱樂部（更多遊戲）</button>
    <div class="err" id="err"></div>
    <div class="small" style="text-align:center">版本 ${esc(VERSION)}</div>
  </div></div>`;
  const paintAv = () => { const el = document.getElementById('myav'), n = document.getElementById('nm').value.trim() || name, a = nickAvatar(n); el.textContent = a.text; el.style.background = a.color; el.title = n; el.classList.toggle('two', [...a.text].length > 1); };
  paintAv(); document.getElementById('nm').addEventListener('input', paintAv);
  const nm = () => { const v = document.getElementById('nm').value.trim(); if (!v) { document.getElementById('err').textContent = '請先輸入暱稱'; return null; } store.set('name', v); return v; };
  on('local', () => { if (nm()) showSetup('local'); });
  on('create', () => { if (nm()) showSetup('online'); });
  on('join', () => { if (nm()) showJoin(''); });
  on('fb', () => openFeedback());
  on('club', () => { location.href = CLUB_URL; }); on('haudio', () => openAudio()); on('rules', () => openRules());
  on('logout', async () => { if (!confirm('確定要登出嗎？')) return; await G.cloud.signOut(); try { sessionStorage.removeItem('ac_login_rec'); } catch { /* 無法存取 */ } G.transport = null; showLogin(); });
  on('admin', () => { location.hash = '#admin'; });
  G.cloud.adminUid().then(a => { const b = document.getElementById('admin'); if (b && a && a === u.uid) b.style.display = ''; }).catch(() => {});
  if (last) (async () => {
    try {
      const t = await transport(); const ok = await Room.alive(t, last.code);
      const b = document.getElementById('rejoin');
      if (!ok) { store.del('lastRoom'); if (b) b.remove(); } else if (b) b.style.visibility = 'visible';
      Room.cleanup(t);
    } catch { const b = document.getElementById('rejoin'); if (b) b.remove(); }
  })();
  on('rejoin', async () => { const n = nm(); if (!n) return; const l = store.get('lastRoom'); await doJoin(l.code, l.password, n); });
}

// ======================= 對局設定 =======================
const SETUP_DEFAULT = { mode: 'dark', opp: 'ai', level: 'normal', levelB: 'hard', side: 'red', quietLimit: 60, showFights: false, revealFlag: true, moveSec: 0 };
function optionsHTML(cfg, kind, disabled = false) {
  const d = disabled ? 'disabled' : '';
  const seg = (id, list, cur) => `<div class="seg" id="${id}">${list.map(([v, l]) => `<button ${d} data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  return `<label>玩法</label>${seg('o-mode', [['dark', '暗棋（裁判制）'], ['flip', '翻棋']], cfg.mode)}
    <div class="small">${cfg.mode === 'dark' ? '各自布陣，看不到對方的棋。撞上時由系統當裁判，只告訴你誰贏。' : '50 顆棋全部蓋著亂排，輪流「翻一顆」或「走一步」。第一個翻的人拿到翻出來的顏色。'}</div>
    ${kind === 'local' ? `<label>對手</label>${seg('o-opp', [['ai', '電腦'], ['watch', '電腦對電腦（觀戰）']], cfg.opp)}` : ''}
    ${kind === 'local' && cfg.opp !== 'human' ? `<label>${cfg.opp === 'watch' ? '紅方電腦難度' : '電腦難度'}</label>${seg('o-level', Object.keys(LEVELS).map(k => [k, LEVELS[k].name]), cfg.level)}` : ''}
    ${kind === 'local' && cfg.opp === 'watch' ? `<label>藍方電腦難度</label>${seg('o-levelB', Object.keys(LEVELS).map(k => [k, LEVELS[k].name]), cfg.levelB)}` : ''}
    ${(kind === 'local' && cfg.opp === 'ai') || kind === 'online' ? `<label>${kind === 'online' ? '房主（你）執' : '你執'}${cfg.mode === 'flip' ? '（翻棋時代表先後手）' : ''}</label>${seg('o-side', [['red', '紅方・先手'], ['blue', '藍方・後手'], ['rand', '隨機']], cfg.side)}` : ''}
    <label>和棋規則</label>${seg('o-quiet', [[40, '40 手'], [60, '60 手'], [100, '100 手']], cfg.quietLimit)}
    <div class="small">連續這麼多手沒有交戰${cfg.mode === 'flip' ? '（翻棋也算）' : ''}就判和棋。</div>
    ${cfg.mode === 'dark' ? `<label>交戰後</label>${seg('o-show', [[0, '不亮棋（標準）'], [1, '亮出雙方棋子']], cfg.showFights ? 1 : 0)}<label>司令陣亡時</label>${seg('o-reveal', [[1, '亮出軍旗位置（傳統）'], [0, '不亮軍旗']], cfg.revealFlag ? 1 : 0)}` : ''}
    ${kind === 'online' ? `<label>每步限時</label>${seg('o-sec', [[0, '不限'], [30, '30 秒'], [60, '60 秒'], [120, '2 分']], cfg.moveSec)}<div class="small">超過時間沒走，由電腦代走一步。</div>` : ''}`;
}
function bindOptions(cfg, redraw) {
  const map = { 'o-mode': ['mode', v => v], 'o-opp': ['opp', v => v], 'o-level': ['level', v => v], 'o-levelB': ['levelB', v => v], 'o-side': ['side', v => v], 'o-quiet': ['quietLimit', Number], 'o-show': ['showFights', v => v === '1'], 'o-reveal': ['revealFlag', v => v === '1'], 'o-sec': ['moveSec', Number] };
  for (const [id, [k, f]] of Object.entries(map)) document.querySelectorAll(`#${id} button`).forEach(b => { b.onclick = () => { cfg[k] = f(b.dataset.v); redraw(); }; });
}
function showSetup(kind) {
  const cfg = { ...SETUP_DEFAULT, ...store.get('setup', {}) };
  if (cfg.opp === 'human') cfg.opp = 'ai';   // 同一台兩人已改成線上房間
  if (cfg.rv !== 2) { cfg.revealFlag = true; cfg.rv = 2; }   // 之前版本預設不亮，改回傳統規則
  const me = store.get('name', '玩家');
  const draw = () => {
    $ui.innerHTML = `<div class="screen"><div class="card">
      <h2>${kind === 'local' ? '對電腦' : '建立房間'}</h2>
      ${optionsHTML(cfg, kind)}
      ${kind === 'online' ? `<label>對手</label><div class="seg" id="o-seat">${[['open', '等朋友加入'], ...Object.keys(LEVELS).map(k => [k, '電腦' + LEVELS[k].name])].map(([v, l]) => `<button data-v="${v}" class="${(cfg.seat || 'open') === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        <label for="pw">房間密碼（4～12 字）</label><input id="pw" maxlength="12" placeholder="朋友要輸入這組密碼才能進來" value="${esc(G.pwDraft || '')}">` : ''}
      <div class="err" id="err"></div>
      <div class="row" style="margin-top:12px"><button class="ghost" id="back">返回</button><button class="primary" id="go">${kind === 'local' ? '開始' : '建立房間'}</button></div>
    </div></div>`;
    bindOptions(cfg, () => { const pw = document.getElementById('pw'); if (pw) G.pwDraft = pw.value; draw(); });
    document.querySelectorAll('#o-seat button').forEach(b => { b.onclick = () => { cfg.seat = b.dataset.v; const pw = document.getElementById('pw'); if (pw) G.pwDraft = pw.value; draw(); }; });
    on('back', showHome);
    on('go', async () => {
      store.set('setup', cfg);
      if (kind === 'local') { startLocal(cfg, me); return; }
      const pw = document.getElementById('pw').value.trim();
      if (pw.length < 4) { document.getElementById('err').textContent = '密碼至少 4 個字'; return; }
      const btn = document.getElementById('go'); btn.disabled = true; btn.textContent = '建立中…';
      try {
        const t = await transport(); Room.cleanup(t);
        const settings = { mode: cfg.mode, side: cfg.side, quietLimit: cfg.quietLimit, showFights: cfg.showFights, revealFlag: cfg.revealFlag, moveSec: cfg.moveSec };
        const seat2 = (cfg.seat || 'open') === 'open' ? { type: 'open' } : { type: 'ai', level: cfg.seat };
        const room = await Room.create(t, me, pw, settings, [{ type: 'human' }, seat2]);
        store.set('lastRoom', { code: room.code, password: pw });
        G.password = pw; G.pwDraft = ''; enterRoom(room);
      } catch (e) { console.error(e); document.getElementById('err').textContent = '建立失敗：' + (e.message || e); btn.disabled = false; btn.textContent = '建立房間'; }
    });
  };
  draw();
}
const pickSide = side => (side === 'blue' ? 1 : side === 'rand' ? (Math.random() < 0.5 ? 0 : 1) : 0);

// ======================= 本機對局 =======================
function startLocal(cfg, me) {
  stopGame();
  const players = [null, null];
  if (cfg.opp === 'watch') { players[0] = { name: '紅方電腦・' + LV(cfg.level), ai: cfg.level }; players[1] = { name: '藍方電腦・' + LV(cfg.levelB), ai: cfg.levelB }; }
  else if (cfg.opp === 'human') { players[0] = { name: me + '（紅）' }; players[1] = { name: '玩家二（藍）' }; }
  else { const s = pickSide(cfg.side); players[s] = { name: me }; players[1 - s] = { name: '電腦・' + LV(cfg.level), ai: cfg.level }; }
  const st = R.createGame({ mode: cfg.mode, players, seed: (Math.random() * 2 ** 31) | 0, quietLimit: cfg.quietLimit, showFights: cfg.showFights, revealFlag: cfg.revealFlag });
  G.mode = 'local'; G.cfg = cfg; G.full = st; G.players = st.players;
  G.mySeats = new Set(st.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0));
  G.hotseat = G.mySeats.size === 2;
  G.viewer = cfg.opp === 'watch' ? 'all' : G.hotseat ? 0 : [...G.mySeats][0];
  newGameUI(st);
  recordGameStart(st, 'local');
  publish();
}
function newGameUI(st) {
  G.view = null; G.queue = []; G.busy = false; G.sel = -1; G.swapIdx = -1; G.layout = null; G.sheet = null; G.waiting = false;
  G.marks = store.get('marks_' + st.gid, {}) || {};
  G.cover = null; G.overShown = false; G.turnSince = Date.now();
  scene.setMarks(G.marks); scene.setHighlights({});
  setMood(st.phase === 'setup' ? 'calm' : 'battle');
}
function stopGame() { clearTimeout(G.aiTimer); G.aiTimer = null; G.thinking = false; G.full = null; G.view = null; G.queue = []; G.cover = null; G.layout = null; G.waiting = false; const c = document.getElementById('cover'); if (c) c.remove(); }
// 看的人：本機同一台兩人時，暗棋要換人看；觀戰全明
function viewerSeat() {
  if (G.viewer === 'all') return 'all';
  if (G.hotseat && G.full && G.full.mode === 'dark') {
    const s = G.full;
    if (s.phase === 'setup') return s.setups[0] ? 1 : 0;
    if (s.phase === 'play') return s.turn;
    return G.viewer;
  }
  return G.viewer;
}
// 本機或房主：狀態變了就把畫面送出去
function publish() {
  const s = G.full; if (!s) return;
  G.turnSince = Date.now();
  if (G.mode === 'online-game' && G.room && G.room.isHost) {
    const views = {};
    s.players.forEach((p, i) => { if (p.uid) views[p.uid] = R.viewFor(s, i); });
    G.room.writeViews(s, views).catch(e => { console.error(e); toast('寫入房間失敗：' + (e.message || e)); });
    if (s.phase === 'over') G.room.markOver(true);
  }
  const vs = viewerSeat();
  if (G.hotseat && s.mode === 'dark' && vs !== G.viewer && s.phase !== 'over') {
    // 換人看：先蓋住畫面，按下去才顯示
    const old = G.viewer; G.viewer = vs;
    if (s.phase === 'play' && old !== 'all') enqueue(R.viewFor(s, old));
    enqueue(R.viewFor(s, vs), { cover: vs });
  } else enqueue(R.viewFor(s, vs === 'all' ? 'all' : vs));
}
// 送出動作（自己是房主或本機就直接套用，否則送給房主）
function submit(seat, a) {
  if (G.mode === 'online-game' && G.room && !G.room.isHost) {
    G.waiting = true; G.sel = -1; render();
    G.room.sendAction(a).catch(e => { G.waiting = false; toast('送出失敗：' + (e.message || e)); render(); });
    setTimeout(() => { if (G.waiting) { G.waiting = false; render(); } }, 8000);
    return;
  }
  doApply(seat, a);
}
function doApply(seat, a) {
  if (!G.full) return;
  try { G.full = R.applyAction(G.full, seat, a); }
  catch (e) { console.warn('動作無效', e.message, a); if (G.mySeats.has(seat)) toast(e.message); return; }
  G.sel = -1;
  if (a.type === 'setup' && G.mySeats.has(seat)) { G.layout = null; G.swapIdx = -1; }
  publish();
}

// ===== 畫面佇列：一個事件播完再播下一個；落後時直接跳 =====
function enqueue(v, opt = {}) { G.queue.push({ v, opt }); pump(); }
// 輪到你：畫面中間大大的提醒（同一步只跳一次；開戰時等「開戰！」橫幅先過）
function callTurn() {
  const v = G.view; const me = mySeatNow();
  if (!v || v.phase !== 'play' || me < 0 || v.turn !== me || G.busy || G.waiting) return;
  yourTurn({ sub: v.mode === 'flip' && !v.colorOf ? '點一顆蓋著的棋翻開' : v.mode === 'flip' ? '翻一顆，或走一步' : '選一顆自己的棋走一步', color: '#c8322b', key: `ac:${v.gid}:${v.seq}:${me}` });
}
async function pump() {
  if (G.busy) return; G.busy = true;
  try {
    while (G.queue.length) {
      const { v, opt } = G.queue.shift();
      await present(v, G.queue.some(x => !x.opt.cover), opt);
    }
  } finally { G.busy = false; }
  afterIdle();
  const v0 = G.view; setTimeout(() => { if (G.view === v0) callTurn(); }, v0 && v0.seq <= 1 ? 1500 : 250);
}
async function present(v, fast, opt) {
  const prev = G.view;
  const sameGame = prev && prev.gid === v.gid;
  const viewSeat = v.viewer ?? (G.viewer === 'all' ? 0 : G.viewer);
  if (opt.cover != null) { await showCover(opt.cover, v); }
  if (!sameGame) {
    if (prev) { G.sel = -1; G.layout = null; G.swapIdx = -1; G.overShown = false; G.marks = store.get('marks_' + v.gid, {}) || {}; scene.setMarks(G.marks); document.getElementById('overbox')?.remove(); setMood(v.phase === 'setup' ? 'calm' : 'battle'); }
    G.view = v; scene.sync(v, viewSeat === 'all' ? 0 : viewSeat); render(); announceStart(v);
    if (v.phase === 'over' && !G.overShown) { G.overShown = true; gameOver(v); }
    return;
  }
  if (v.seq <= prev.seq && !opt.cover) { if (v.seq === prev.seq) { G.view = v; render(); } return; }
  G.view = v;
  const ev = v.ev;
  if (ev && ev.n === v.seq && !opt.cover) {
    render(true);
    await scene.play(ev, prev, v, fast, {
      onCharge: () => sfx.charge(), onFlip: () => sfx.pop(), onDig: () => sfx.dig(),
      onShot: heavy => sfx.shot(heavy), onHit: () => sfx.hit(), onClash: () => sfx.clash(), onTick: () => sfx.tick(),
      onImpact: () => eventSound(ev, v, 'impact'), onResult: () => { eventSound(ev, v, 'result'); eventBanner(ev, v); },
    });
    if (!fast && ev.kind === 'resign') eventBanner(ev, v);
    G.turnSince = Date.now();   // 戰鬥演完才開始算這一步的限時
  } else scene.sync(v, viewSeat === 'all' ? 0 : viewSeat);
  if (v.phase === 'play' && prev.phase === 'setup') { sfx.bugle(); banner('⚔️', '開戰！', `${v.players[0].name}（紅）先走`, '#c8322b'); setMood('battle'); }
  render();
  if (v.phase === 'over' && !G.overShown) { G.overShown = true; gameOver(v); }
}
function announceStart(v) {
  if (v.phase === 'setup') banner('🎖️', '布陣', '點兩顆自己的棋可以交換位置，排好後按「布陣完成」', '#2d6a4e', 3200);
  else if (v.mode === 'flip' && v.ply === 0) banner('🎴', '翻棋開始', '先翻一顆棋，翻到什麼顏色你就是那一方', '#7a5a2a', 3200);
}

// ===== 輪到電腦（或斷線、超時的玩家）時由本機或房主代走 =====
function controlledBy(seat) {
  const s = G.full; const p = s.players[seat];
  if (p.ai) return p.ai;
  if (G.mode === 'online-game') {
    if (p.uid && !G.room.isOnline(p.uid)) return 'normal';   // 斷線：電腦立刻接手
    const sec = (G.room.meta && G.room.meta.settings && G.room.meta.settings.moveSec) || 0;
    if (sec && s.phase === 'play' && s.turn === seat && Date.now() - G.turnSince > sec * 1000) return 'normal';
  }
  return null;
}
function afterIdle() {
  const s = G.full;
  if (!s || s.phase === 'over' || G.busy || G.queue.length || G.cover != null) return;
  if (!(G.mode === 'local' || (G.mode === 'online-game' && G.room && G.room.isHost))) return;
  if (G.aiTimer || G.thinking) return;
  let seat = -1, level = null;
  if (s.phase === 'setup') { for (const i of [0, 1]) if (!s.setups[i] && (level = controlledBy(i))) { seat = i; break; } }
  else if ((level = controlledBy(s.turn))) seat = s.turn;
  if (seat < 0) return;
  const delay = s.phase === 'setup' ? 500 : G.viewer === 'all' ? 450 : 650;
  G.aiTimer = setTimeout(() => {
    G.aiTimer = null;
    const cur = G.full; if (!cur || cur !== s) { afterIdle(); return; }
    G.thinking = true;
    think(R.viewFor(cur, seat), seat, level).then(a => {
      G.thinking = false;
      if (G.full !== cur) { afterIdle(); return; }   // 想的時候局面變了（例如重新開局）
      if (!a) { const acts = R.legalActions(cur, seat); a = cur.phase === 'setup' ? { type: 'setup', layout: R.randomSetup() } : acts[0]; }
      if (a) doApply(seat, a);
    });
  }, delay);
}
setInterval(() => { tickTimer(); afterIdle(); }, 1000);
// 電腦思考：優先用背景執行緒；不支援時就在主執行緒算
let worker = null, wseq = 0; const wwait = new Map();
function think(view, seat, level) {
  try {
    if (!worker && typeof Worker !== 'undefined' && typeof __AIWORKER__ !== 'undefined') {
      worker = new Worker(__AIWORKER__, { type: 'module' });
      worker.onmessage = e => { const f = wwait.get(e.data.id); if (f) { wwait.delete(e.data.id); if (e.data.error) console.error('電腦思考出錯', e.data.error); f(e.data.action); } };
      worker.onerror = e => { console.warn('背景執行緒失敗，改用主執行緒', e.message); worker = false; for (const [, f] of wwait) f(null); wwait.clear(); };
    }
  } catch (e) { console.warn(e); worker = false; }
  if (worker) return new Promise(res => { const id = ++wseq; wwait.set(id, res); worker.postMessage({ id, view, seat, level }); setTimeout(() => { if (wwait.has(id)) { wwait.delete(id); res(syncThink(view, seat, level)); } }, 15000); });
  return Promise.resolve(syncThink(view, seat, level));
}
function syncThink(view, seat, level) { try { return aiAction(view, seat, level); } catch (e) { console.error('電腦思考出錯', e); return null; } }

// ======================= 點棋盤 =======================
const mySeatNow = () => {
  const v = G.view; if (!v) return -1;
  if (G.viewer === 'all') return -1;
  if (G.hotseat) return v.mode === 'dark' ? v.viewer : v.turn;
  return G.viewer;
};
const canPlay = () => { const v = G.view; const me = mySeatNow(); return v && v.phase === 'play' && me >= 0 && v.turn === me && !G.busy && !G.waiting && G.cover == null && G.full !== undefined && (G.mode !== 'local' || G.full.seq === v.seq); };
function cellToIdx(seat, cell) { const k = R.localRow(cell, seat); if (k < 1 || k > 6 || R.halfOf(cell) !== seat) return -1; return (k - 1) * 5 + (cell % 5); }
// 這格的棋能不能拖；commit 為真時順便選起來，並回傳可以放下的格子
function dragInfo(cell, commit) {
  const v = G.view; if (!v || G.cover != null) return null;
  const me = mySeatNow(); if (me < 0) return null;
  if (v.phase === 'setup') {
    if (!G.layout || (v.setups[me] && v.setups[me] !== true && Array.isArray(v.setups[me]))) return null;
    const idx = cellToIdx(me, cell); if (idx < 0 || R.LOCAL_CAMP_IDX.has(idx)) return null;
    if (!commit) return true;
    G.swapIdx = idx; sfx.select(); drawSetupPreview(); render();
    const out = []; for (let c = 0; c < R.CELLS; c++) { const k = cellToIdx(me, c); if (k >= 0 && k !== idx && !R.LOCAL_CAMP_IDX.has(k)) out.push(c); }
    return out;
  }
  if (v.phase !== 'play' || !canPlay()) return null;
  const id = v.board[cell]; const p = id >= 0 ? v.pieces[id] : null;
  const myC = v.colorOf ? v.colorOf[me] : null;
  if (!p || p.c !== myC || p.t < 0 || (v.mode === 'flip' && !p.up)) return null;
  const ms = R.movesFrom(v, cell); if (!ms.length) return null;
  if (!commit) return true;
  G.sel = cell; sfx.select(); render();
  return ms.map(m => m.to);
}
function onCell(cell) {
  const v = G.view; if (!v || G.cover != null) return;
  const me = mySeatNow();
  if (v.phase === 'setup') {
    if (me < 0 || !G.layout || (v.setups[me] && v.setups[me] !== true && Array.isArray(v.setups[me]))) return;
    const idx = cellToIdx(me, cell); if (idx < 0 || R.LOCAL_CAMP_IDX.has(idx)) return;
    if (G.swapIdx < 0) { G.swapIdx = idx; sfx.select(); }
    else if (G.swapIdx === idx) G.swapIdx = -1;
    else { const l = G.layout; [l[G.swapIdx], l[idx]] = [l[idx], l[G.swapIdx]]; G.swapIdx = -1; sfx.place(); }
    drawSetupPreview(); render(); return;
  }
  if (!canPlay()) { if (v.phase === 'play' && me >= 0 && v.turn !== me) toast('還沒輪到你'); return; }
  const id = v.board[cell]; const p = id >= 0 ? v.pieces[id] : null;
  const myC = v.colorOf ? v.colorOf[me] : null;
  if (G.sel >= 0) {
    const m = R.movesFrom(v, G.sel).find(x => x.to === cell);
    if (m) { const from = G.sel; G.sel = -1; submit(me, { type: 'move', from, to: cell }); return; }
  }
  if (p && v.mode === 'flip' && !p.up) { G.sel = -1; submit(me, { type: 'flip', at: cell }); return; }
  if (p && p.c === myC && p.t >= 0) {
    if (G.sel === cell) { G.sel = -1; render(); return; }
    const ms = R.movesFrom(v, cell);
    if (!ms.length) { toast(p.t === R.FLAG || p.t === R.MINE ? `${R.NAMES[p.t]}不能移動` : R.HQ[cell] ? '進了大本營的棋不能再移動' : '這顆棋現在沒有地方可以走'); G.sel = -1; render(); return; }
    G.sel = cell; sfx.select(); render(); return;
  }
  G.sel = -1; render();
}
// 長按／右鍵：在敵方暗子上標記猜測
function onHold(cell) {
  const v = G.view; if (!v || v.phase !== 'play') return;
  const id = v.board[cell]; if (id < 0) return;
  const p = v.pieces[id]; const me = mySeatNow();
  const myC = v.colorOf && me >= 0 ? v.colorOf[me] : null;
  if (p.t >= 0 || (v.mode === 'dark' && p.c === myC)) return;
  if (v.mode === 'flip') { toast('翻棋時蓋著的棋誰都不知道，直接翻開吧'); return; }
  const el = document.createElement('div'); el.className = 'modal'; el.id = 'markbox';
  el.innerHTML = `<div class="gcard"><div class="head" style="background:#333"><span>🔍 你猜這顆是？</span><button class="xbtn" id="mx">✕</button></div><div class="inner">
    <div class="markgrid">${[11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(t => `<button data-t="${R.SHORT[t]}">${R.NAMES[t]}</button>`).join('')}<button data-t="大">大棋</button><button data-t="小">小棋</button><button data-t="" class="ghost">清除</button></div>
    <div class="small">標記只有你自己看得到，方便記住推理。</div></div></div>`;
  document.body.appendChild(el);
  const close = () => el.remove();
  el.onclick = e => { if (e.target === el) close(); };
  el.querySelector('#mx').onclick = close;
  el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
    if (b.dataset.t) G.marks[id] = b.dataset.t; else delete G.marks[id];
    store.set('marks_' + v.gid, G.marks); scene.setMarks(G.marks); close();
  });
}

// ======================= 布陣 =======================
function ensureLayout() {
  const v = G.view; const me = mySeatNow();
  if (!v || v.phase !== 'setup' || me < 0) return;
  if (Array.isArray(v.setups[me])) return;   // 已經布好了
  if (!G.layout || G.layoutSeat !== me) { G.layout = (store.get('myLayout', null) && R.validSetup(store.get('myLayout'))) ? store.get('myLayout').slice() : R.PRESETS[0].layout.slice(); G.layoutSeat = me; G.swapIdx = -1; drawSetupPreview(); }
}
function drawSetupPreview() {
  const v = G.view; const me = mySeatNow(); if (!v || me < 0 || !G.layout) return;
  const pv = [null, null]; pv[me] = G.layout;
  scene.preview = pv; scene.sync(v, me); scene.preview = null;
  scene.setHighlights({ swap: G.swapIdx >= 0 ? R.localToCell(me, Math.floor(G.swapIdx / 5) + 1, G.swapIdx % 5) : -1 });
}
function setupBarHTML(v, me) {
  const ready = Array.isArray(v.setups[me]);
  const other = 1 - me; const otherReady = !!v.setups[other];
  if (ready) return `<div class="bar setupbar"><div class="msg">✅ 布陣完成，${otherReady ? '開戰中…' : `等待 ${esc(v.players[other].name)} 布陣…`}</div>${G.mode === 'online-game' || !G.hotseat ? '<button id="unready">重新布陣</button>' : ''}</div>`;
  const probs = R.setupProblems(G.layout || []);
  return `<div class="bar setupbar">
    <div class="msg">${probs.length ? `⚠️ ${esc(probs[0])}` : '點兩顆自己的棋交換位置。軍旗放大本營、地雷放最後兩列、炸彈不能放第一列。'}</div>
    <div class="acts">
      <button id="lrand">🎲 隨機</button><button id="lpreset">📋 經典陣型</button><button id="lai">🧠 軍師推薦</button><button id="lmirror">↔️ 左右翻轉</button><button id="lsave">💾 存成我的陣型</button>
      <button class="primary" id="lok" ${probs.length ? 'disabled' : ''}>布陣完成</button>
    </div>${otherReady ? `<div class="small">${esc(v.players[other].name)} 已經布好了</div>` : ''}</div>`;
}
function bindSetup(me) {
  const set = l => { G.layout = l; G.swapIdx = -1; drawSetupPreview(); render(); sfx.place(); };
  on('lrand', () => set(R.randomSetup()));
  on('lpreset', () => { G.presetIdx = ((G.presetIdx ?? -1) + 1) % R.PRESETS.length; set(R.PRESETS[G.presetIdx].layout.slice()); toast('經典陣型：' + R.PRESETS[G.presetIdx].name); });
  on('lai', () => set(aiSetup('master')));
  on('lmirror', () => set(mirror(G.layout)));
  on('lsave', () => { if (!R.validSetup(G.layout)) { toast('布陣還不合規則，不能存'); return; } store.set('myLayout', G.layout); toast('已存成你的陣型，下次布陣會自動帶入'); });
  on('lok', () => { if (!R.validSetup(G.layout)) return; submit(me, { type: 'setup', layout: G.layout.slice() }); });
  on('unready', () => { G.layout = Array.isArray(G.view.setups[me]) ? G.view.setups[me].slice() : G.layout; submit(me, { type: 'unready' }); });
}

// ======================= 遊戲畫面 =======================
function render(animating = false) {
  const v = G.view; if (!v || !(G.mode === 'local' || G.mode === 'online-game')) return;
  const me = mySeatNow();
  // 標示：選取、可走、上一步
  if (v.phase === 'setup') { ensureLayout(); if (G.layout && me >= 0 && !Array.isArray(v.setups[me])) drawSetupPreview(); }
  else {
    const targets = G.sel >= 0 && canPlay() ? R.movesFrom(v, G.sel).map(m => ({ to: m.to, atk: m.atk })) : [];
    const ev = v.ev && (v.ev.kind === 'move' || v.ev.kind === 'attack') ? { from: v.ev.from, to: v.ev.to } : v.ev && v.ev.kind === 'flip' ? { from: v.ev.at, to: -1 } : null;
    scene.setHighlights({ sel: G.sel, targets, last: animating ? null : ev });
  }
  const P = v.players;
  const cName = (i) => { const c = v.colorOf ? v.colorOf[i] : null; return c == null ? '' : colorName(c); };
  const online = i => G.mode === 'online-game' && P[i].uid ? (G.room.isOnline(P[i].uid) ? '' : '<span class="off">📴 電腦代打</span>') : '';
  const chip = i => `<div class="pchip ${v.phase === 'play' && v.turn === i ? 'cur' : ''} ${i === me ? 'me' : ''}">${dot(v.colorOf ? v.colorOf[i] : -1)}<b>${esc(P[i].name)}</b>${cName(i) ? `<span class="small">${cName(i)}方</span>` : ''}${i === me ? '<span class="tagme">你</span>' : ''}${online(i)}</div>`;
  const turnMsg = v.phase === 'over' ? '對局結束' : v.phase === 'setup' ? '布陣中' : G.waiting ? '送出中…' : v.turn === me ? (v.mode === 'flip' && !v.colorOf ? '輪到你：翻一顆棋' : '輪到你') : `輪到 ${esc(P[v.turn].name)}${P[v.turn].ai ? '・思考中' : ''}`;
  if (!G.busy && !animating) callTurn();
  const quietLeft = (v.settings.quietLimit || 60) - v.quiet;
  const sec = G.mode === 'online-game' && G.room.meta && G.room.meta.settings ? G.room.meta.settings.moveSec : 0;
  const hud = `<div class="hud">
    <div class="players2">${chip(0)}<div class="vs ${v.turn === me && v.phase === 'play' ? 'mine' : ''}">${turnMsg}${sec && v.phase === 'play' ? ' <span id="mtimer" class="num"></span>' : ''}</div>${chip(1)}</div>
    ${v.phase === 'play' && quietLeft <= 15 ? `<div class="quiet">⏳ 再 ${quietLeft} 手沒有交戰就和棋</div>` : ''}
  </div>`;
  const btns = `<div class="topright"><button id="mcam" title="重設視角">🎥</button><button id="mforce" title="兵力">🎖️</button><button id="mlog" title="戰報">📜</button>${G.mode === 'online-game' ? `<button id="mchat" title="聊天">💬${G.unread ? `<i class="badge">${G.unread}</i>` : ''}</button>` : ''}<button id="mmenu" title="選單">☰</button></div>`;
  let bar = '';
  if (v.phase === 'setup' && me >= 0) bar = setupBarHTML(v, me);
  else if (v.phase === 'setup') bar = `<div class="bar setupbar"><div class="msg">雙方布陣中…</div></div>`;
  else if (v.phase === 'play' && me >= 0 && v.turn === me && !G.busy) bar = `<div class="bar hintbar"><div class="msg">${G.sel >= 0 ? '點綠點移動、紅圈攻擊；再點一次取消' : v.mode === 'flip' ? '點蓋著的棋翻開，或點自己的棋走一步' : '點自己的棋選取'}${v.mode === 'dark' ? '<span class="small">　長按敵棋可以標記猜測</span>' : ''}</div></div>`;
  // 畫面分成幾塊，各自只在內容變了才重畫（不然按鈕會在按下去的瞬間被換掉，那一下就失效）
  if (!document.getElementById('p-hud')) { $ui.innerHTML = '<div id="p-hud"></div><div id="p-btn"></div><div id="p-bar"></div><div id="p-sheet"></div><div id="p-menu"></div>'; }
  const part = (id, html, bind) => { const el = document.getElementById(id); if (el._h === html) return; el._h = html; el.innerHTML = html; if (bind) bind(); };
  part('p-hud', hud);
  part('p-btn', btns, () => {
    on('mcam', () => scene.resetCamera());
    on('mforce', () => { G.sheet = G.sheet === 'force' ? null : 'force'; render(); });
    on('mlog', () => { G.sheet = G.sheet === 'log' ? null : 'log'; render(); });
    on('mchat', () => { G.sheet = G.sheet === 'chat' ? null : 'chat'; G.unread = 0; render(); });
    on('mmenu', () => { G.menu = !G.menu; render(); });
  });
  part('p-bar', bar, () => { if (v.phase === 'setup' && me >= 0) bindSetup(me); });
  const draft = document.getElementById('chatin'); const draftText = draft ? draft.value : '';
  part('p-sheet', G.sheet ? sheetHTML(v, me) : '', () => {
    on('shx', () => { G.sheet = null; render(); });
    if (draftText && document.getElementById('chatin')) document.getElementById('chatin').value = draftText;
    bindChat();
  });
  part('p-menu', G.menu ? menuHTML() : '', () => bindMenu());
  tickTimer();
}
function sheetHTML(v, me) {
  if (G.sheet === 'force') {
    const myC = v.colorOf && me >= 0 ? v.colorOf[me] : 0;
    const side = c => {
      const f = R.forces(v, c);
      const row = t => { const total = R.COUNTS[t]; const dead = f.dead[t]; return `<tr><td>${R.NAMES[t]}</td><td class="num">${'●'.repeat(Math.max(0, total - dead))}<span class="deadp">${'○'.repeat(dead)}</span></td></tr>`; };
      return `<div class="force"><h3>${dot(c)} ${colorName(c)}方${c === myC && me >= 0 ? '（你）' : ''}</h3><table>${[11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(row).join('')}</table>${f.unknownDead ? `<div class="small">另有 ${f.unknownDead} 顆陣亡的棋不知道是什麼</div>` : ''}</div>`;
    };
    return `<div class="sheet"><header><h3>🎖️ 兵力（● 還在 ○ 已知陣亡）</h3><button id="shx">✕</button></header><div class="body forces">${side(0)}${side(1)}</div>${v.mode === 'dark' ? '<div class="small" style="padding:0 14px 12px">暗棋看不到對方陣亡的是什麼，只有亮出來的才會標成 ○，所以對方那一欄是「最多還剩」。</div>' : ''}</div>`;
  }
  if (G.sheet === 'log') {
    const lines = v.log.slice(-60).reverse().map(e => logLine(v, e, me)).join('');
    return `<div class="sheet"><header><h3>📜 戰報</h3><button id="shx">✕</button></header><div class="body log">${lines || '<div class="small">還沒有任何動作</div>'}</div></div>`;
  }
  if (G.sheet === 'chat') {
    const r = G.room;
    return `<div class="sheet"><header><h3>💬 聊天</h3><button id="shx">✕</button></header><div class="body chatbox" id="chatlog">${(r ? r.chat : []).map(c => `<div><b>${esc(c.name)}</b>：${esc(c.text)}</div>`).join('') || '<div class="small">說點什麼吧</div>'}</div>
      <div class="row" style="padding:0 12px 12px"><input id="chatin" maxlength="200" placeholder="輸入訊息"><button id="chatgo" style="flex:0 0 auto">送出</button></div>
      <div class="row quick" style="padding:0 12px 12px">${['好棋！', '哈哈', '等等我想一下', '再來一局？', 'GG'].map(t => `<button class="mini" data-q="${t}">${t}</button>`).join('')}</div></div>`;
  }
  return '';
}
const posName = cell => { const [r, c] = R.rc(cell); const side = R.halfOf(cell); return `${side === 0 ? '紅' : '藍'}陣${R.localRow(cell, side)}-${c + 1}`; };
function logLine(v, e, me) {
  const who = v.players[e.s] ? v.players[e.s].name : '';
  const pn = id => { const p = v.pieces[id]; return p ? `${dot(p.c)}${pieceName(p.t)}` : '?'; };
  if (e.k === 'flip') return `<div>${esc(who)} 翻開 ${pn(e.id)}</div>`;
  if (e.k === 'mv') return `<div>${esc(who)} ${pn(e.id)} ${posName(e.from)} → ${posName(e.to)}</div>`;
  return `<div class="atk">${esc(who)} ${pn(e.id)} ⚔ ${pn(e.did)}：<b>${R.RES_TEXT[e.r]}</b></div>`;
}
function bindChat() {
  const inp = document.getElementById('chatin'); if (!inp) return;
  const send = t => { if (G.room && t.trim()) G.room.sendChat(t); inp.value = ''; };
  on('chatgo', () => send(inp.value));
  inp.onkeydown = e => { if (e.key === 'Enter') send(inp.value); };
  document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => send(b.dataset.q));
  const log = document.getElementById('chatlog'); if (log) log.scrollTop = log.scrollHeight;
}
function menuHTML() {
  const v = G.view; const me = mySeatNow();
  return `<div class="modal" id="menubox"><div class="gcard"><div class="head" style="background:var(--ink)"><span>☰ 選單</span><button class="xbtn" id="menux">✕</button></div><div class="inner stack">
    ${v && v.phase === 'play' && me >= 0 ? '<button id="mresign">🏳️ 投降</button>' : ''}
    <button id="maudio">🎵 音樂與音效</button>
    <button id="mrules">📖 規則說明</button>
    <button id="mbattle">${scene.battleStyle === 'short' ? '⚔️ 戰鬥演出：簡短（點這裡改成完整戰爭）' : '⚔️ 戰鬥演出：完整戰爭（點這裡改成簡短）'}</button>
    <button id="mlow">${scene.lowPower ? '✨ 開啟高畫質' : '🔋 省電模式（手機發燙時用）'}</button>
    <button id="mfb">💬 留言評分</button>
    <button class="ghost" id="mhome">離開對局，回首頁</button>
  </div></div></div>`;
}
function bindMenu() {
  if (!G.menu) return;
  const close = () => { G.menu = false; render(); };
  on('menux', close);
  const box = document.getElementById('menubox'); if (box) box.onclick = e => { if (e.target === box) close(); };
  on('mresign', () => { G.menu = false; confirmBox('確定要投降嗎？', () => submit(mySeatNow(), { type: 'resign' })); render(); });
  on('maudio', () => { G.menu = false; render(); openAudio(); });
  on('mrules', () => { G.menu = false; render(); openRules(); });
  on('mbattle', () => { scene.battleStyle = scene.battleStyle === 'short' ? 'full' : 'short'; store.set('battleStyle', scene.battleStyle); toast(scene.battleStyle === 'short' ? '戰鬥改成簡短演出' : '戰鬥改成完整戰爭演出'); close(); });
  on('mlow', () => { const on2 = !scene.lowPower; scene.setLowPower(on2); store.set('lowPower', on2); close(); });
  on('mfb', () => { G.menu = false; render(); openFeedback(); });
  on('mhome', () => { G.menu = false; const go = () => { if (G.mode === 'online-game') store.del('lastRoom'); showHome(); }; if (inGame()) confirmBox('離開後這局就不會繼續了，確定嗎？', go); else go(); });
}
function tickTimer() {
  const el = document.getElementById('mtimer'); if (!el || !G.view || G.view.phase !== 'play') return;
  const sec = G.room && G.room.meta && G.room.meta.settings ? G.room.meta.settings.moveSec : 0; if (!sec) return;
  const left = Math.max(0, Math.ceil(sec - (Date.now() - G.turnSince) / 1000));
  el.textContent = `⏱${left}`; el.classList.toggle('neg', left <= 10);
}

// ===== 事件的聲音與文字 =====
function eventSound(ev, v, when) {
  if (ev.kind !== 'attack') return;
  const aT = v.pieces[ev.id].t, dT = v.pieces[ev.did].t;
  if (when === 'impact') {
    if (aT === R.BOMB || dT === R.BOMB) sfx.boom();
    else if (dT === R.MINE && ev.res === 'D') sfx.mine();
    else if (dT === R.MINE && ev.res === 'A') sfx.dig();
    else if (aT === 10 || aT === 11) sfx.zap();
    else sfx.clash();
    return;
  }
  // 結果：倒下的「咚」＋自己這邊輸贏的音效
  if (ev.res === 'F') { sfx.flag(); return; }
  setTimeout(() => sfx.ko(), 150);
  const me = mySeatNow(); const myC = v.colorOf && me >= 0 ? v.colorOf[me] : null;
  if (myC == null) { setTimeout(() => sfx.cheer(), 700); return; }
  const iAtk = v.pieces[ev.id].c === myC;
  setTimeout(() => { if (ev.res === 'T') sfx.tie(); else if ((ev.res === 'A') === iAtk) sfx.cheer(); else sfx.lose(); }, 650);
}
function eventBanner(ev, v) {
  if (ev.kind !== 'attack') { if (ev.kind === 'resign') banner('🏳️', `${v.players[ev.seat].name} 投降`, '', '#555'); return; }
  const a = v.pieces[ev.id], d = v.pieces[ev.did];
  const me = mySeatNow(); const myC = v.colorOf && me >= 0 ? v.colorOf[me] : null;
  const nm = p => `${colorName(p.c)}方${p.c === myC ? '（你）' : ''}的${pieceName(p.t)}`;
  let icon = '⚔️', title, col = '#444';
  if (ev.res === 'F') { icon = '🚩'; title = `${nm(a)} 奪下軍旗！`; col = '#c8322b'; }
  else if (ev.res === 'T') { icon = a.t === R.BOMB || d.t === R.BOMB ? '💥' : '🤝'; title = `${nm(a)} 與 ${nm(d)} 同歸於盡`; }
  else if (ev.res === 'A') { icon = d.t === R.MINE ? '⛏️' : '⚔️'; title = d.t === R.MINE ? `${nm(a)} 挖掉了地雷` : `${nm(a)} 擊敗 ${nm(d)}`; col = myC == null ? '#444' : a.c === myC ? '#2d6a4e' : '#8b2a1e'; }
  else { icon = d.t === R.MINE ? '💣' : '🛡️'; title = d.t === R.MINE ? `${nm(a)} 踩到地雷` : `${nm(a)} 攻擊失敗，被 ${nm(d)} 擋下`; col = myC == null ? '#444' : d.c === myC ? '#2d6a4e' : '#8b2a1e'; }
  const sub = ev.flagShown ? ev.flagShown.map(c => `${colorName(c)}方司令陣亡，軍旗位置亮出！`).join(' ') : '';
  banner(icon, title, sub, col, 2400, true);
}
let curBanner = null;
function banner(icon, title, sub, color, ms = 2200, low = false) {
  if (curBanner) curBanner.remove();
  const el = document.createElement('div'); el.className = 'evbanner' + (low ? ' low' : ''); el.style.setProperty('--c', color);
  el.innerHTML = `<div class="ei">${icon}</div><div><div class="et">${esc(title)}</div>${sub ? `<div class="es">${esc(sub)}</div>` : ''}</div>`;
  document.body.appendChild(el); curBanner = el;
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms);
}

// ===== 同一台兩人：換人時蓋住畫面 =====
function showCover(seat, v) {
  return new Promise(res => {
    G.cover = seat;
    const el = document.createElement('div'); el.id = 'cover'; el.className = 'cover';
    const p = v.players[seat];
    el.innerHTML = `<div class="card stack" style="text-align:center"><div style="font-size:54px">🙈</div><h2>請把畫面交給 ${esc(p.name)}</h2><p class="small">另一位玩家請不要偷看喔！</p><button class="primary" id="cgo">我是 ${esc(p.name)}，開始</button></div>`;
    document.body.appendChild(el);
    el.querySelector('#cgo').onclick = () => { el.remove(); G.cover = null; scene.sync(v, seat); res(); };
  });
}

// ===== 結束 =====
function gameOver(v) {
  const me = mySeatNow() >= 0 ? mySeatNow() : (G.hotseat ? -1 : G.viewer);
  const won = typeof me === 'number' && me >= 0 && v.winner === me;
  const draw = v.winner === -1;
  setMood(draw ? 'calm' : 'home');
  setTimeout(() => (won ? sfx.victory() : draw ? sfx.tie() : (G.viewer === 'all' || G.hotseat ? sfx.victory() : sfx.defeat())), 600);
  recordGameEnd(v);
  if (G.viewer !== 'all') { try { offerShare('army', { mode: G.mode === 'online-game' ? 'online' : 'ai', won, draw, moves: v.ply }, 2600); } catch (e) { console.warn(e); } }
  const title = draw ? '和棋' : G.viewer === 'all' || G.hotseat ? `${v.players[v.winner].name} 獲勝！` : won ? '你贏了！' : '你輸了';
  const host = G.mode === 'local' || (G.room && G.room.isHost);
  setTimeout(() => {
    const el = document.createElement('div'); el.className = 'modal'; el.id = 'overbox';
    el.innerHTML = `<div class="gcard"><div class="head" style="background:${draw ? '#555' : won || G.viewer === 'all' || G.hotseat ? '#2d6a4e' : '#8b2a1e'}"><span>${draw ? '🤝' : won ? '🏆' : '🎖️'} ${esc(title)}</span><button class="xbtn" id="ovx">✕</button></div><div class="inner stack">
      <p>${esc(v.reason)}，共 ${v.ply} 手。</p><p class="small">棋盤上已經亮出所有棋子，可以轉動視角看看對方的布陣。</p>
      ${host ? '<button class="primary" id="again">再來一局</button>' : '<div class="small">等房主開新的一局…</div>'}
      <button id="ovfb">💬 留言評分</button>
      <button class="ghost" id="ovhome">回首頁</button></div></div>`;
    document.body.appendChild(el);
    const close = () => el.remove();
    el.querySelector('#ovx').onclick = close;
    el.querySelector('#ovhome').onclick = () => { close(); if (G.mode === 'online-game') store.del('lastRoom'); showHome(); };
    el.querySelector('#ovfb').onclick = () => openFeedback();
    const ag = el.querySelector('#again'); if (ag) ag.onclick = () => { close(); if (G.mode === 'local') startLocal(G.cfg, store.get('name', '玩家')); else hostNewGame(); };
  }, v.ev && v.ev.res === 'F' ? 2200 : 900);
}

// ======================= 連線房間 =======================
function showJoin(code, pw0 = '') {
  stopGame();
  $ui.innerHTML = `<div class="screen"><div class="card stack">
    <h2>加入房間</h2>
    <div><label for="nm">你的暱稱</label><input id="nm" maxlength="12" value="${esc(defaultName())}"></div>
    <div><label for="code">房號</label><input id="code" inputmode="numeric" maxlength="6" value="${esc(code)}" placeholder="6 位數字"></div>
    <div><label for="pw">密碼</label><input id="pw" maxlength="12" value="${esc(pw0)}"></div>
    <div class="err" id="err"></div>
    <div class="row"><button class="ghost" id="back">返回</button><button class="primary" id="go">加入</button></div>
  </div></div>`;
  on('back', showHome);
  on('go', async () => {
    const nmEl = document.getElementById('nm');
    if (!nmEl.value.trim()) { document.getElementById('err').textContent = '請輸入暱稱'; return; }
    store.set('name', nmEl.value.trim());
    await doJoin(document.getElementById('code').value, document.getElementById('pw').value.trim(), store.get('name'));
  });
  if (code && pw0 && document.getElementById('nm').value.trim()) document.getElementById('go').click();
}
async function doJoin(code, pw, name) {
  const err = document.getElementById('err');
  try {
    if (err) err.textContent = '連線中…';
    const t = await transport();
    const room = await Room.join(t, code, pw, name);
    store.set('lastRoom', { code: room.code, password: pw });
    G.password = pw; enterRoom(room);
  } catch (e) { console.error(e); if (err) err.textContent = e.message || '加入失敗'; else showHome(); }
}
async function transport() {
  if (G.transport) return G.transport;
  G.transport = params.get('net') === 'local' ? await broadcastTransport() : await firebaseTransport();
  return G.transport;
}
function enterRoom(room) {
  stopGame();
  G.room = room; G.mode = 'online';
  let prevOnline = {};
  const onCh = async what => {
    if (!G.room || G.room !== room) return;
    if (what === 'members') {
      for (const [uid, m] of Object.entries(room.members)) {
        if (uid === room.uid) continue;
        if (prevOnline[uid] === true && !m.online) toast(`📴 ${m.name} 離線了${G.mode === 'online-game' ? '，由電腦暫時接手' : ''}`);
        if (prevOnline[uid] === false && m.online) toast(`📶 ${m.name} 重新連線了`);
        prevOnline[uid] = !!m.online;
      }
      if (G.mode === 'online-game') { render(); afterIdle(); }
    }
    if (what === 'conn') { renderConn(); return; }
    if (what === 'chat') { if (G.mode === 'online-game') { if (G.sheet !== 'chat') { G.unread = (G.unread || 0) + 1; const c = room.chat[room.chat.length - 1]; if (c && c.uid !== room.uid) toast(`💬 ${c.name}：${c.text}`); } render(); } else renderLobby(); return; }
    if (what === 'meta' && !room.meta && room.listeners.size) { toast('這個房間已經關閉了'); store.del('lastRoom'); showHome(); return; }
    const playing = room.meta && room.meta.status === 'playing';
    if (playing) {
      if (G.mode !== 'online-game') await startOnlineGame();
      else if (what === 'view' && !room.isHost && room.view) { G.waiting = false; G.turnSince = Date.now(); enqueue(room.view); }
    } else if (G.mode !== 'online-game' || (room.meta && room.meta.status === 'lobby')) {
      if (G.mode === 'online-game') { stopGame(); G.mode = 'online'; }
      renderLobby();
    }
  };
  room.onChange(onCh);
  renderLobby();
  // 進房時資料可能已經先到了（在開始監聽之前），主動處理一次，免得卡在等待畫面
  if (room.meta) onCh('meta');
}
function renderConn() {
  let el = document.getElementById('connbar');
  const down = G.room && G.room.connected === false;
  if (!down) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'connbar'; el.className = 'connbar'; document.body.appendChild(el); }
  el.textContent = '連線中斷，正在重新連線…（這段時間由電腦代打）';
}
function leaveRoom() { if (G.room) { G.room.leave(); G.room = null; } clearTimeout(G.aiTimer); G.aiTimer = null; }
function renderLobby() {
  const r = G.room; if (!r || !r.meta) { $ui.innerHTML = '<div class="screen"><div class="card">連線中…</div></div>'; return; }
  const host = r.isHost; const cfg = { ...SETUP_DEFAULT, ...r.meta.settings };
  const meSeat = r.seats.findIndex(s => s.uid === r.uid);
  const humans = r.seats.filter(s => s.type === 'human');
  const allReady = humans.every(s => s.uid === r.meta.hostUid || (r.members[s.uid] && r.members[s.uid].ready));
  const hostVer = (r.members[r.meta.hostUid] && r.members[r.meta.hostUid].ver) || r.meta.ver || '';
  const badVer = humans.filter(s => r.members[s.uid] && r.members[s.uid].ver !== hostVer);
  const iAmOld = !host && VERSION !== hostVer && verNum(VERSION) < verNum(hostVer);
  const url = location.origin + location.pathname;
  $ui.innerHTML = `<div class="screen"><div class="card">
    <div class="small" style="text-align:center">房號</div>
    <div class="code num">${esc(r.code)}</div>
    <div class="row"><button id="copy">📋 複製／分享邀請連結</button></div>
    <div class="small" style="text-align:center">密碼：${esc(G.password || '')}　朋友點連結就能直接進房</div>
    <label for="rn">你的暱稱</label><div class="row"><input id="rn" maxlength="12" value="${esc(r.name)}"><button class="mini" id="rnbtn" style="flex:0 0 auto">改名</button></div>
    <label>玩家</label>
    ${r.seats.map((s, i) => {
      const m = s.uid && r.members[s.uid];
      const label = s.type === 'human' ? `${esc(s.name)}${s.uid === r.meta.hostUid ? '（房主）' : ''}${s.uid === r.uid ? '（你）' : ''}<span class="online ${m && m.online ? '' : 'offline'}"></span>${m && m.ready && s.uid !== r.meta.hostUid ? ' ✅ 準備好了' : ''}` : s.type === 'open' ? '<span class="small">等待朋友加入…</span>' : `電腦・${LV(s.level)}`;
      const ctl = host && i > 0 ? `<select data-seat="${i}"><option value="open">開放給朋友</option>${Object.keys(LEVELS).map(k => `<option value="${k}">電腦・${LEVELS[k].name}</option>`).join('')}${s.type === 'human' ? '<option value="keep" selected>保留這位玩家</option>' : ''}</select>` : '';
      return `<div class="lobbyseat"><span class="dot" style="background:${i === 0 ? '#c8322b' : '#2456a8'}"></span><div>${label}</div>${ctl}</div>`;
    }).join('')}
    ${optionsHTML(cfg, 'online', !host)}
    ${iAmOld ? '<div class="hint">你的版本比房主舊，請先更新。<div class="row" style="margin-top:6px"><button class="primary" id="verupd">更新並回到房間</button></div></div>' : ''}
    ${host && badVer.length ? `<div class="hint">${badVer.map(s => esc(s.name)).join('、')} 的版本和你不同，請對方按「更新並回到房間」。</div>` : ''}
    <div class="err" id="err"></div>
    <div class="row" style="margin-top:10px">
      <button class="ghost" id="leave">離開</button>
      ${host ? `<button class="primary" id="start" ${allReady && !badVer.length ? '' : 'disabled'}>${badVer.length ? '等對方更新版本' : allReady ? '開始對戰' : '等對方按準備'}</button>`
    : meSeat >= 0 ? `<button class="${r.members[r.uid] && r.members[r.uid].ready ? '' : 'primary'}" id="ready">${r.members[r.uid] && r.members[r.uid].ready ? '取消準備' : '我準備好了'}</button>` : '<span class="small">座位已滿</span>'}
    </div>
    ${host && r.seats.some(s => s.type === 'open') ? '<div class="small">開始時如果還沒人加入，由電腦（普通）代打。</div>' : ''}
  </div></div>`;
  document.querySelectorAll('[data-seat]').forEach(sel => {
    const i = +sel.dataset.seat; const s = r.seats[i];
    if (s.type !== 'human') sel.value = s.type === 'open' ? 'open' : s.level;
    sel.onchange = () => { if (sel.value === 'keep') return; const seats = clone(r.seats); seats[i] = sel.value === 'open' ? { type: 'open' } : { type: 'ai', level: sel.value }; r.setSeats(seats); };
  });
  if (host) bindOptions(cfg, () => r.setSettings({ mode: cfg.mode, side: cfg.side, quietLimit: cfg.quietLimit, showFights: cfg.showFights, revealFlag: cfg.revealFlag, moveSec: cfg.moveSec }));
  on('copy', async () => {
    const link = `${url}?room=${r.code}${G.password ? '#pw=' + encodeURIComponent(G.password) : ''}`;
    const text = `一起來下陸軍棋！點連結直接進房：\n${link}\n（房號：${r.code}${G.password ? '・密碼：' + G.password : ''}）`;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: '陸軍棋', text }); return; } catch { /* 取消就改用複製 */ } }
    try { await navigator.clipboard.writeText(text); toast('已複製，貼給朋友吧！'); } catch { toast('無法自動複製，請手動告訴朋友房號'); }
  });
  on('rnbtn', async () => { const v = document.getElementById('rn').value.trim(); if (v) { store.set('name', v); await r.rename(v); toast('暱稱已更新'); } });
  on('verupd', () => doUpdate({ code: r.code, password: G.password || (store.get('lastRoom') || {}).password }));
  on('ready', () => r.setReady(!(r.members[r.uid] && r.members[r.uid].ready)));
  on('leave', () => { store.del('lastRoom'); showHome(); });
  on('start', async () => {
    const b = document.getElementById('start'); if (b) { b.disabled = true; b.textContent = '開始中…'; }
    try { await hostNewGame(); }
    catch (e) { console.error(e); toast('開始失敗：' + (e.code || e.message || e) + '，請再按一次'); renderLobby(); }
  });
}
async function hostNewGame() {
  const r = G.room; if (!r || !r.isHost) return;
  const st = r.meta.settings || {};
  const seats = r.seats;
  const hostP = { name: seats[0].name || r.name, uid: r.uid };
  const s1 = seats[1] || { type: 'open' };
  const otherP = s1.type === 'human' ? { name: s1.name, uid: s1.uid } : { name: '電腦・' + LV(s1.type === 'ai' ? s1.level : 'normal'), ai: s1.type === 'ai' ? s1.level : 'normal' };
  const side = pickSide(st.side);
  const players = side === 0 ? [hostP, otherP] : [otherP, hostP];
  const full = R.createGame({ mode: st.mode || 'dark', players, seed: (Math.random() * 2 ** 31) | 0, quietLimit: st.quietLimit || 60, showFights: !!st.showFights, revealFlag: st.revealFlag !== false });
  stopGame();
  G.full = full;
  const views = {}; full.players.forEach((p, i) => { if (p.uid) views[p.uid] = R.viewFor(full, i); });
  await r.writeViews(full, views);
  r.markOver(false);
  if (r.meta.status !== 'playing') await r.setStatus('playing');
  else { G.mode = 'online'; await startOnlineGame(); }
}
async function startOnlineGame() {
  const r = G.room;
  if (r.isHost && !G.full) G.full = await r.readHostState();
  if (!r.isHost && !r.view) { $ui.innerHTML = '<div class="screen"><div class="card">對局載入中…</div></div>'; return; }
  const base = r.isHost ? G.full : r.view;
  if (!base) { $ui.innerHTML = '<div class="screen"><div class="card">對局載入中…</div></div>'; return; }
  G.mode = 'online-game'; G.players = base.players; G.hotseat = false;
  const mySeat = base.players.findIndex(p => p.uid === r.uid);
  G.mySeats = new Set(mySeat >= 0 ? [mySeat] : []);
  G.viewer = mySeat >= 0 ? mySeat : 0;
  newGameUI(base);
  if (r.isHost && !r.listening) {
    r.listening = true;
    r.listenActions((uid, a) => {
      if (G.mode !== 'online-game' || G.room !== r || !G.full) return;
      const seat = G.full.players.findIndex(p => p.uid === uid);
      if (seat < 0) return;
      if (['setup', 'unready', 'resign'].includes(a.type) || (G.full.phase === 'play' && G.full.turn === seat)) doApply(seat, a);
    });
  }
  recordGameStart(base, 'online');
  if (r.isHost) publish(); else enqueue(r.view);
}

// ===== 遊玩紀錄 =====
function recordGameStart(s, mode) {
  if (!G.cloud || !G.cloud.user || !s || s.phase === 'over') return;
  const key = s.gid; const recs = store.get('gameRecs', {}); if (recs[key]) return;
  const humans = s.players.filter(p => !p.ai).length;
  G.cloud.gameStart({ mode, humans, ais: 2 - humans, rule: s.mode, opp: s.players.filter(p => p.ai).map(p => p.ai).join(','), ver: VERSION })
    .then(id => { if (!id) return; const r = store.get('gameRecs', {}); r[key] = { id }; const ks = Object.keys(r); if (ks.length > 20) delete r[ks[0]]; store.set('gameRecs', r); })
    .catch(e => console.warn('gameStart', e));
  recs[key] = { id: null }; store.set('gameRecs', recs);
}
function recordGameEnd(v) {
  if (!G.cloud || !G.cloud.user) return;
  const recs = store.get('gameRecs', {}); const r = recs[v.gid];
  if (!r || !r.id || r.done) return;
  r.done = true; store.set('gameRecs', recs);
  const won = G.mySeats && [...G.mySeats].includes(v.winner) && !G.hotseat;
  const w = v.players[v.winner] || {};
  G.cloud.gameEnd(r.id, { rounds: v.ply, won, winner: v.winner === -1 ? '和棋' : w.name || '', reason: v.reason || '' }).catch(e => console.warn('gameEnd', e));
}

// ======================= 小工具 =======================
function confirmBox(text, yes) {
  const el = document.createElement('div'); el.className = 'modal confirmtop';
  el.innerHTML = `<div class="gcard"><div class="inner"><p>${esc(text)}</p><div class="acts"><button class="primary" id="cy">確定</button><button id="cn">取消</button></div></div></div>`;
  document.body.appendChild(el);
  el.querySelector('#cy').onclick = () => { el.remove(); yes(); };
  el.querySelector('#cn').onclick = () => el.remove();
}
function toast(text, ms = 2700) {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.id = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = text; box.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
function openRules() {
  const el = document.createElement('div'); el.className = 'modal fbmodal';
  el.innerHTML = `<div class="gcard rules"><div class="head" style="background:#2d4a3e"><span>📖 陸軍棋規則</span><button class="xbtn" id="rx">✕</button></div><div class="inner">
    <h3>棋子（每方 25 顆）</h3><p>司令 ＞ 軍長 ＞ 師長(2) ＞ 旅長(2) ＞ 團長(2) ＞ 營長(2) ＞ 連長(3) ＞ 排長(3) ＞ 工兵(3)。大吃小，一樣大同歸於盡。</p>
    <p><b>炸彈(2)</b>：撞到誰（或被誰撞）都同歸於盡。<b>地雷(3)</b>：不能動，除了工兵和炸彈，誰撞到誰死。<b>軍旗(1)</b>：不能動，被吃掉就輸。</p>
    <h3>移動</h3><p>細線是公路，一次走一格；粗的黑白線是鐵路，可以直線走到底（不能跳過棋子）；<b>工兵</b>在鐵路上可以轉彎。圓圈<b>行營</b>裡的棋不能被攻擊；走進<b>大本營</b>就不能再動。兩軍之間只有左、中、右三條路，第 2、4 欄是山。</p>
    <h3>暗棋（裁判制）</h3><p>布陣：軍旗放大本營、地雷放最後兩列、炸彈不能放第一列、行營空著。對戰時看不到對方的棋，撞上時系統只告訴你結果；對方的每一顆棋看起來都一樣。<b>司令陣亡要亮出軍旗位置</b>（傳統規則，開局時可改成不亮）。長按（電腦按右鍵）敵棋可以標記你的猜測。</p>
    <h3>翻棋</h3><p>50 顆棋全部蓋著亂排，每回合「翻一顆」或「走一步」。第一個翻的人拿到翻出來的顏色。蓋著的棋不能攻擊、不能跳過。對方的<b>地雷全部清光</b>之後才能扛他的軍旗。</p>
    <h3>勝負</h3><p>奪下軍旗、或對方沒棋可走就贏；連續很多手沒有交戰算和棋。</p>
    <h3>特效</h3><p>每種棋子攻擊和陣亡都有自己的特效：司令金色光爆、軍長紫色雷電、師長藍色光槍、旅長火焰、團長旋風、營長冰刺、連長火花、排長刀光、工兵挖土、炸彈爆炸、地雷沖天火柱、軍旗煙火。暗棋看不到的敵棋只有煙霧。</p>
  </div></div>`;
  document.body.appendChild(el);
  el.onclick = e => { if (e.target === el) el.remove(); };
  el.querySelector('#rx').onclick = () => el.remove();
}

// ======================= 留言評分 =======================
function openFeedback() {
  const old = document.getElementById('fbbox'); if (old) old.remove();
  const el = document.createElement('div'); el.id = 'fbbox'; el.className = 'modal fbmodal';
  let rating = 0;
  el.innerHTML = `<div class="gcard"><div class="head" style="background:var(--green,#2f8a57)"><span>💬 留言評分</span><button class="xbtn" id="fbx" aria-label="關閉">✕</button></div><div class="inner stack">
    <label>好不好玩？</label>
    <div class="stars" id="stars">${[1, 2, 3, 4, 5].map(n => `<button data-r="${n}" aria-label="${n} 顆星">☆</button>`).join('')}</div>
    <div class="small" id="rtxt">點星星評分</div>
    <label for="fbt">哪裡好玩、哪裡可以改進？（遇到問題也可以寫在這裡）</label>
    <textarea id="fbt" maxlength="1000" rows="5" placeholder="例如：特效很酷，但電腦太強了…"></textarea>
    <div class="err" id="fberr"></div>
    <div class="row"><button class="ghost" id="fbcancel">取消</button><button class="primary" id="fbsend">送出</button></div>
    <div class="small">留言只有管理員看得到。</div>
  </div></div>`;
  document.body.appendChild(el);
  const close = () => el.remove();
  el.onclick = e => { if (e.target === el) close(); };
  el.querySelector('#fbx').onclick = close; el.querySelector('#fbcancel').onclick = close;
  const WORD = ['', '不好玩', '普通偏弱', '還可以', '好玩', '超好玩！'];
  el.querySelectorAll('#stars button').forEach(b => b.onclick = () => {
    rating = +b.dataset.r;
    el.querySelectorAll('#stars button').forEach(x => { x.textContent = +x.dataset.r <= rating ? '★' : '☆'; x.classList.toggle('on', +x.dataset.r <= rating); });
    el.querySelector('#rtxt').textContent = WORD[rating];
  });
  el.querySelector('#fbsend').onclick = async () => {
    const text = el.querySelector('#fbt').value.trim(); const err = el.querySelector('#fberr');
    if (!rating) { err.textContent = '請先點星星評分'; return; }
    const b = el.querySelector('#fbsend'); b.disabled = true; b.textContent = '送出中…';
    try {
      await G.cloud.sendFeedback({ rating, text, nick: store.get('name', ''), ver: VERSION, where: G.view && G.view.phase === 'over' ? '對局結束' : G.mode ? '對局中' : '首頁' });
      close(); toast('謝謝你的留言！');
    } catch (e) { console.error(e); err.textContent = '送出失敗，請再試一次'; b.disabled = false; b.textContent = '送出'; }
  };
}

// ======================= 管理員後台 =======================
const dstr = t => { if (!t) return '—'; const d = new Date(t); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const DAY = 86400000;
async function showAdmin(tab = 'overview') {
  leaveRoom(); stopGame(); G.mode = null;
  const back = () => { history.replaceState(null, '', location.pathname + location.search); showHome(); };
  const frame = body => { $ui.innerHTML = `<div class="admin"><div class="ahead"><b>🛠 陸軍棋・管理後台</b><span class="small">${G.cloud.user ? esc(G.cloud.user.email || G.cloud.user.name) : ''}</span><button class="ghost sm" id="aback">回首頁</button></div><div class="abody">${body}</div></div>`; on('aback', back); };
  if (!G.cloud.user) {
    frame('<div class="card stack"><p>請先用 Google 帳號登入。</p><button class="primary" id="alogin">使用 Google 帳號登入</button><div class="err" id="err"></div></div>');
    on('alogin', async () => { try { await G.cloud.signIn(); if (G.cloud.user) { recordLoginOnce(); showAdmin(); } } catch (e) { document.getElementById('err').textContent = '登入失敗：' + (e.code || e.message); } });
    return;
  }
  frame('<div class="card">讀取中…</div>');
  let admin = null; try { admin = await G.cloud.adminUid(); } catch (e) { console.error(e); }
  if (!admin) {
    frame(`<div class="card stack"><h2>設定管理員</h2><p>目前還沒有管理員。按下面的按鈕，你現在登入的帳號（${esc(G.cloud.user.email)}）就會成為唯一的管理員，之後其他人都不能再認領。</p><button class="primary" id="claim">我是管理員，認領後台</button><div class="err" id="err"></div></div>`);
    on('claim', async () => { try { await G.cloud.claimAdmin(); toast('你已經是管理員了'); showAdmin(); } catch (e) { document.getElementById('err').textContent = '認領失敗：' + (e.message || e); } });
    return;
  }
  if (admin !== G.cloud.user.uid) { frame('<div class="card stack"><h2>沒有權限</h2><p>後台只有管理員可以進入。</p></div>'); return; }
  let data;
  try { data = await G.cloud.adminData(); } catch (e) { console.error(e); frame(`<div class="card err">讀取失敗：${esc(e.message || e)}</div>`); return; }
  const users = Object.entries(data.users).map(([uid, u]) => ({ uid, ...u })).sort((a, b) => (b.last || 0) - (a.last || 0));
  const games = Object.entries(data.games).map(([id, g]) => ({ id, ...g })).sort((a, b) => (b.t || 0) - (a.t || 0));
  const fbs = Object.entries(data.feedback).map(([id, f]) => ({ id, ...f })).sort((a, b) => (b.t || 0) - (a.t || 0));
  const t = Date.now();
  const active7 = users.filter(u => t - (u.last || 0) < 7 * DAY).length, new7 = users.filter(u => t - (u.first || 0) < 7 * DAY).length;
  const played = users.filter(u => (u.plays || 0) > 0).length, g7 = games.filter(g => t - g.t < 7 * DAY).length, finished = games.filter(g => g.end).length;
  const avg = fbs.length ? fbs.reduce((a, f) => a + (f.rating || 0), 0) / fbs.length : 0;
  const dist = [5, 4, 3, 2, 1].map(n => [n, fbs.filter(f => f.rating === n).length]);
  const days = Array.from({ length: 14 }, (_, k) => { const d = new Date(t - (13 - k) * DAY); d.setHours(0, 0, 0, 0); return d.getTime(); });
  const perDay = days.map(d => games.filter(g => g.t >= d && g.t < d + DAY).length); const maxDay = Math.max(1, ...perDay);
  const stat = (n, l) => `<div class="astat"><b>${n}</b><span>${l}</span></div>`;
  const stars = n => '★'.repeat(n || 0) + '☆'.repeat(5 - (n || 0));
  const tabs = [['overview', '總覽'], ['feedback', `留言（${fbs.length}）`], ['users', `玩家（${users.length}）`], ['games', `對局紀錄（${games.length}）`]];
  const fbItem = f => `<div class="fbitem"><div><span class="st">${stars(f.rating)}</span> <b>${esc(f.nick || f.name)}</b> <span class="small">${esc(f.email || '')}・${dstr(f.t)}・${esc(f.where || '')}・${esc((f.ver || '').split('・')[0])}</span>
      <button class="ghost sm" data-del="${esc(f.id)}">刪除</button></div><p>${f.text ? esc(f.text).replace(/\n/g, '<br>') : '<span class="small">（只有評分，沒有文字）</span>'}</p></div>`;
  let body = `<div class="seg atabs">${tabs.map(([k, l]) => `<button data-at="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  if (tab === 'overview') body += `<div class="astats">${stat(users.length, '登入過的玩家')}${stat(played, '實際玩過的玩家')}${stat(active7, '最近 7 天有來')}${stat(new7, '最近 7 天新玩家')}${stat(games.length, '總共開了幾局')}${stat(finished, '下到結束的局數')}${stat(g7, '最近 7 天的局數')}${stat(fbs.length ? avg.toFixed(1) + ' ★' : '—', `平均評分（${fbs.length} 則）`)}</div>
      <div class="card"><h3>最近 14 天每天開了幾局</h3><div class="bars">${perDay.map((n, k) => `<div class="abar"><span class="v">${n || ''}</span><i style="height:${Math.round(n / maxDay * 100)}%"></i><span class="d">${new Date(days[k]).getMonth() + 1}/${new Date(days[k]).getDate()}</span></div>`).join('')}</div></div>
      <div class="card"><h3>評分分布</h3>${dist.map(([n, c]) => `<div class="dist"><span>${n} ★</span><i style="width:${fbs.length ? c / fbs.length * 100 : 0}%"></i><span>${c}</span></div>`).join('')}</div>
      <div class="card"><h3>最新留言</h3>${fbs.slice(0, 5).map(fbItem).join('') || '<p class="small">還沒有人留言。</p>'}</div>
      <div class="card stack"><h3>📊 整個桌遊俱樂部的後台</h3><p class="small">各遊戲的留言、問題回報、程式錯誤、對局紀錄和開發建議，都在桌遊俱樂部的後台。</p><a class="primary" style="display:inline-block;text-align:center;text-decoration:none;padding:10px" href="https://rcj-boardgame-club.web.app/admin/" target="_blank" rel="noopener">開啟桌遊俱樂部後台 →</a></div>
      <div class="card stack"><h3>🎪 桌遊俱樂部來客數</h3><p class="small">同時在線超過上限時，新來的人會先看到「客滿」，有人離開才能進來（管理員不受限制）。整個桌遊俱樂部（大廳＋所有遊戲）一起算。</p>
        <div class="row wrap"><span>目前在線 <b id="clubNow">…</b> 人</span><label>同時上限 <input id="clubMax" type="number" min="1" max="1000" style="width:6em"> 人</label><button class="primary sm" id="clubSave">儲存</button></div></div>
      <div class="card stack danger"><h3>🗑️ 清除紀錄</h3><p class="small">清除後無法復原。管理員身分不會被清掉。</p>
        <div class="row wrap"><button class="ghost" data-clear="games">清除對局紀錄（${games.length} 局）</button><button class="ghost" data-clear="feedback">清除留言（${fbs.length} 則）</button><button class="ghost" data-clear="users">清除玩家資料（${users.length} 人）</button><button class="primary" data-clear="all">全部清除</button></div></div>`;
  if (tab === 'feedback') body += `<div class="card">${fbs.map(fbItem).join('') || '<p class="small">還沒有人留言。</p>'}</div>`;
  if (tab === 'users') body += `<div class="card ascroll"><table class="atable"><tr><th>玩家</th><th>Email</th><th>遊戲暱稱</th><th>下過幾局</th><th>登入次數</th><th>第一次來</th><th>最近一次</th></tr>${users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.nick || '')}</td><td>${u.plays || 0}</td><td>${u.logins || 0}</td><td>${dstr(u.first)}</td><td>${dstr(u.last)}</td></tr>`).join('')}</table></div>`;
  if (tab === 'games') body += `<div class="card ascroll"><table class="atable"><tr><th>開始</th><th>玩家</th><th>方式</th><th>玩法</th><th>對手</th><th>結果</th><th>手數</th><th>下了多久</th></tr>${games.slice(0, 300).map(g => `<tr><td>${dstr(g.t)}</td><td>${esc(g.name)}</td><td>${g.mode === 'online' ? '連線房間' : '本機'}</td><td>${g.rule === 'flip' ? '翻棋' : '暗棋'}</td><td>${g.opp ? esc(g.opp.split(',').map(LV).join('、')) : (g.humans === 2 ? '真人' : '')}</td><td>${g.end ? (g.won ? '🏆 獲勝' : `${esc(g.winner || '')}${g.winner === '和棋' ? '' : ' 贏'}`) : (g.last && Date.now() - g.last < 30 * 60000 ? '進行中' : g.t && Date.now() - g.t < 30 * 60000 ? '進行中' : '沒下完')}</td><td>${g.rounds || '—'}</td><td>${g.end ? Math.max(1, Math.round((g.end - g.t) / 60000)) + ' 分' : '—'}</td></tr>`).join('')}</table>${games.length > 300 ? '<p class="small">只顯示最近 300 局</p>' : ''}</div>`;
  frame(body);
  document.querySelectorAll('[data-at]').forEach(b => b.onclick = () => showAdmin(b.dataset.at));
  const $c = id => document.getElementById(id);
  if ($c('clubMax')) {
    G.cloud.clubLimit().then(l => { $c('clubNow').textContent = l.count; $c('clubMax').value = l.max; }).catch(e => { $c('clubNow').textContent = '讀取失敗'; console.error(e); });
    $c('clubSave').onclick = async () => {
      const v = Math.floor(+$c('clubMax').value);
      if (!(v >= 1 && v <= 1000)) { alert('上限要在 1～1000 之間'); return; }
      try { await G.cloud.setClubLimit(v); $c('clubSave').textContent = '已儲存 ✔'; setTimeout(() => { if ($c('clubSave')) $c('clubSave').textContent = '儲存'; }, 1500); }
      catch (e) { alert('儲存失敗：' + (e.message || e)); }
    };
  }
  const CLR = { games: ['games'], feedback: ['feedback'], users: ['users'], all: ['games', 'feedback', 'users'] };
  const CLR_NAME = { games: '所有對局紀錄', feedback: '所有留言', users: '所有玩家資料', all: '所有對局紀錄、留言和玩家資料' };
  document.querySelectorAll('[data-clear]').forEach(b => b.onclick = async () => {
    const k = b.dataset.clear;
    if (!confirm(`確定要清除${CLR_NAME[k]}嗎？\n清除後無法復原。`)) return;
    if (k === 'all' && prompt('最後確認：請輸入「清除」兩個字') !== '清除') { toast('沒有清除'); return; }
    try { await G.cloud.clearAll(CLR[k]); store.del('gameRecs'); toast('已清除' + CLR_NAME[k]); showAdmin(tab); } catch (e) { console.error(e); toast('清除失敗：' + (e.message || e)); }
  });
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('確定要刪除這則留言嗎？')) return; await G.cloud.deleteFeedback(b.dataset.del); toast('已刪除'); showAdmin(tab); });
}

// ======================= 音樂與音效設定 =======================
function openAudio() {
  const old = document.getElementById('audiobox'); if (old) old.remove();
  const el = document.createElement('div'); el.id = 'audiobox'; el.className = 'modal fbmodal';
  const draw = () => {
    const a = audioPrefs(); const playing = currentTrack();
    el.innerHTML = `<div class="gcard"><div class="head" style="background:var(--ink)"><span>🎵 音樂與音效</span><button class="xbtn" id="ax" aria-label="關閉">✕</button></div><div class="inner stack">
      <div class="arow"><button class="tog ${a.music ? 'on' : ''}" id="amusic">${a.music ? '🔊' : '🔇'} 背景音樂</button><input type="range" class="vol" min="0" max="100" step="5" value="${a.musicVol}" style="--v:${a.musicVol}%" id="amvol" aria-label="背景音樂音量"><b class="num" id="amvt">${a.musicVol}</b></div>
      <div class="arow"><button class="tog ${a.sfx ? 'on' : ''}" id="asfx">${a.sfx ? '🔊' : '🔇'} 音效</button><input type="range" class="vol" min="0" max="100" step="5" value="${a.sfxVol}" style="--v:${a.sfxVol}%" id="asvol" aria-label="音效音量"><b class="num" id="asvt">${a.sfxVol}</b></div>
      <label>選曲</label>
      <div class="tracks">
        <button class="trk ${a.track === 'auto' ? 'on' : ''}" data-trk="auto"><span class="ti">🎬</span><b>自動依情境</b><span class="small">首頁悠閒、布陣溫暖、對戰換戰鬥曲</span></button>
        ${Object.entries(TRACKS).map(([id, t]) => `<button class="trk ${a.track === id ? 'on' : ''}" data-trk="${id}"><span class="ti">${t.icon}</span><b>${t.name}${playing === id && a.music ? ' <span class="playing">♪ 播放中</span>' : ''}</b><span class="small">${t.desc}</span></button>`).join('')}
      </div>
      <button class="primary" id="aok">完成</button>
    </div></div>`;
    const $ = id => el.querySelector('#' + id);
    $('ax').onclick = $('aok').onclick = () => el.remove();
    $('amusic').onclick = () => { unlock(); setMusic(!audioPrefs().music); draw(); };
    $('asfx').onclick = () => { unlock(); setSfx(!audioPrefs().sfx); draw(); if (audioPrefs().sfx) sfx.clash(); };
    $('amvol').oninput = e => { unlock(); setMusicVolume(e.target.value); $('amvt').textContent = e.target.value; e.target.style.setProperty('--v', e.target.value + '%'); };
    $('amvol').onchange = () => draw();
    $('asvol').oninput = e => { setSfxVolume(e.target.value); $('asvt').textContent = e.target.value; e.target.style.setProperty('--v', e.target.value + '%'); };
    $('asvol').onchange = () => { unlock(); sfx.clash(); draw(); };
    el.querySelectorAll('[data-trk]').forEach(b => b.onclick = () => { unlock(); const id = b.dataset.trk; setTrack(id); if (id !== 'auto') previewTrack(id); setTimeout(draw, 250); });
  };
  el.onclick = e => { if (e.target === el) el.remove(); };
  document.body.appendChild(el); draw();
}

boot();

// 桌遊俱樂部：來客數限制、開啟紀錄、錯誤回報（留言沿用陸軍棋自己的「意見」）
joinClub('army', VERSION, { tab: false });
