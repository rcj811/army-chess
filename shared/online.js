// 線上房間（西瓜棋、山水象棋、暗棋共用）
// 房號＋密碼，或直接點分享連結進房。房主的裝置負責驗證每一步，雙方畫面同步。
// 底層沿用陸軍棋的房間程式（src/net.js），資料庫規則相同。
import { firebaseTransport, broadcastTransport, Room, currentUser, googleSignIn } from '../src/net.js';
import { checkEntry } from '../portal/club-entry.js';
const ENTRY = checkEntry();   // 先確認是從大廳進來的（要在清掉網址裡的密碼之前）

const params = new URLSearchParams(location.search);
const LOCAL = params.get('net') === 'local';

// 登入：跟桌遊俱樂部同一個網站，大廳登入過這裡就自動是登入狀態（網址裡不帶任何憑證）
// 分享連結：?room=房號#pw=密碼
let invite = null;
{
  const code = params.get('room');
  const pm = location.hash.match(/(?:^#|&)pw=([^&]*)/);
  if (code) invite = { code, pw: pm ? decodeURIComponent(pm[1]) : '' };
  if (pm && ENTRY) history.replaceState(null, '', location.pathname + location.search);
  if (!invite) { try { const v = JSON.parse(sessionStorage.getItem('ol_invite') || 'null'); if (v) invite = v; } catch { /* 無法存取 */ } }
  try { sessionStorage.removeItem('ol_invite'); } catch { /* 無法存取 */ }
}

const CSS = `
.olw{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:rgba(20,14,8,.55);padding:14px;font-family:system-ui,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif}
.olw[hidden]{display:none}
.olc{background:#fffaf0;color:#3b2f22;border-radius:18px;padding:20px 22px;width:100%;max-width:420px;max-height:100%;overflow:auto;box-shadow:0 18px 50px rgba(0,0,0,.45);text-align:center}
.olc h2{margin:0 0 10px;font-size:22px}
.olc label{display:block;text-align:left;font-size:13px;color:#7a6a55;margin:10px 0 4px}
.olc input{width:100%;box-sizing:border-box;font:inherit;font-size:17px;padding:10px 12px;border-radius:10px;border:2px solid #e3d5bd;background:#fff;color:#3b2f22}
.olc input:focus{outline:none;border-color:#e0a03c}
.olc button{font:inherit;font-size:16px;font-weight:800;border:0;border-radius:12px;padding:12px;margin-top:10px;width:100%;cursor:pointer;background:#efe4d0;color:#3b2f22}
.olc button.p{background:linear-gradient(#f0a53a,#d9822b);color:#fff}
.olc button.g{background:transparent;color:#8a7760;font-weight:600}
.olc button:disabled{opacity:.45;cursor:default}
.olc .row{display:flex;gap:8px}.olc .row>*{flex:1}
.olc .err{color:#c0392b;font-size:14px;min-height:20px;margin-top:8px}
.olc .code{font-size:44px;font-weight:900;letter-spacing:.12em;color:#c46a12;line-height:1.1;margin:2px 0}
.olc .sm{font-size:13px;color:#8a7760}
.olc .seat{display:flex;align-items:center;gap:10px;background:#f6ecdb;border-radius:12px;padding:10px 12px;margin-top:8px;text-align:left;font-size:16px}
.olc .seat i{width:22px;height:22px;border-radius:50%;flex:0 0 auto;border:2px solid rgba(0,0,0,.15)}
.olc .seat b{flex:1}
.olc .dot{width:10px;height:10px;border-radius:50%;background:#2fb35a;display:inline-block;margin-left:6px}
.olc .dot.off{background:#bbb}
.olc .seg{display:flex;gap:6px}.olc .seg button{margin-top:0;padding:9px 4px;font-size:15px}
.olc .seg button.on{background:#3b2f22;color:#fff}
.olpill{position:fixed;left:8px;bottom:10px;z-index:60;display:flex;align-items:center;gap:7px;background:rgba(30,22,14,.82);color:#fff;border-radius:999px;padding:5px 6px 5px 12px;font:600 13px system-ui,"Noto Sans TC",sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3);white-space:nowrap}
@media (max-width:760px){.olpill{bottom:96px;left:50%;transform:translateX(-50%)}}
.olpill small{font-size:11px;opacity:.8;font-weight:500}
.olpill[hidden]{display:none}
.olpill .dot{width:9px;height:9px;border-radius:50%;background:#2fb35a}
.olpill .dot.off{background:#e74c3c}
.olpill button{font:inherit;border:0;border-radius:999px;padding:6px 10px;background:#f0a53a;color:#fff;font-weight:800;cursor:pointer}
`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * o = {
 *   game, title, version,
 *   sides: [{ c, name, color }, { c, name, color }]   // 第一個是先手
 *   newGame(gid), play(g, from, to), replay(moves, gid), other(c),   // gid：這局的編號（暗棋拿來當洗牌種子）
 *   opts: [{ key, label, vals: [[值, 名稱], …] }]     // 可省略：開房選項（例如五子棋規則），newGame(gid, opt)、replay(moves, gid, opt) 會收到
 *   getNick(), setNick(n),
 *   onState(st, myColor)   // 收到最新局面（雙方都會收到，包含自己剛走的）
 *   onLeave()              // 離開房間
 *   onToast(text)
 * }
 */
export function createOnline(o) {
  const store = {
    get(k, d) { try { const v = localStorage.getItem(`ol_${o.game}_${k}`); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(`ol_${o.game}_${k}`, JSON.stringify(v)); } catch { /* 無痕 */ } },
    del(k) { try { localStorage.removeItem(`ol_${o.game}_${k}`); } catch { /* 無痕 */ } },
  };
  Room.version = o.version || '';
  if (!document.getElementById('olcss')) { const s = document.createElement('style'); s.id = 'olcss'; s.textContent = CSS; document.head.appendChild(s); }
  const wrap = document.createElement('div'); wrap.className = 'olw'; wrap.hidden = true; document.body.appendChild(wrap);
  const pill = document.createElement('div'); pill.className = 'olpill'; pill.hidden = true; document.body.appendChild(pill);

  let t = null, room = null, pw = '', hg = null, full = null, screen = null, prevOnline = {};
  let early = [];     // 房主：棋局還沒讀回來之前就收到的動作，先排隊，不要丟掉
  let mine = null;    // 自己送出、房主還沒確認的那一步（太久沒確認就重送）
  const api = {
    st: null,
    get inRoom() { return !!room; },
    get playing() { return !!room && !!api.st && !!room.meta && room.meta.status === 'playing'; },
    get myColor() { return api.st && room ? api.st.colors[room.uid] : null; },
    get uid() { return room ? room.uid : null; },
    nameOf(c) { if (!api.st) return ''; const uid = Object.keys(api.st.colors).find(u => api.st.colors[u] === c); return (uid && room && room.members[uid] && room.members[uid].name) || api.st.names[c] || ''; },
    oppOnline() { if (!room || !api.st) return true; const uid = Object.keys(api.st.colors).find(u => u !== room.uid); return !uid || room.isOnline(uid); },
    open, leave, move, resign, rematch, autoResume, hasInvite: () => !!invite,
  };

  // ---------- 連線 ----------
  async function transport() {
    if (t) return t;
    t = LOCAL ? await broadcastTransport() : await firebaseTransport();
    return t;
  }
  async function ensureLogin() {
    if (LOCAL) return true;
    let u = null;
    try { u = await currentUser(); } catch (e) { throw new Error('無法連線：' + (e.message || e)); }
    if (u) return true;
    return false;
  }
  function show(html) { wrap.innerHTML = `<div class="olc">${html}</div>`; wrap.hidden = false; pill.hidden = true; }
  function hide() { wrap.hidden = true; screen = null; drawPill(); }
  // 開房選項（遊戲有給 opts 才會出現）
  const optOf = (st, d) => (st && d.vals.some(v => v[0] === st[d.key]) ? st[d.key] : d.vals[0][0]);
  const optSegs = st => (o.opts || []).map(d => `<label>${d.label}</label><div class="seg">${d.vals.map(([v, l]) => `<button data-ok="${d.key}" data-ov="${v}" class="${optOf(st, d) === v ? 'on' : ''}">${l}</button>`).join('')}</div>`).join('');
  const optText = st => (o.opts || []).map(d => `<label>${d.label}</label><div class="sm" style="text-align:left">${d.vals.find(v => v[0] === optOf(st, d))[1]}</div>`).join('');
  const optPick = st => Object.fromEntries((o.opts || []).map(d => [d.key, optOf(st, d)]));
  const $ = id => wrap.querySelector('#' + id);
  const err = msg => { const e = $('olErr'); if (e) e.textContent = msg; };
  const busy = (id, on, text) => { const b = $(id); if (b) { b.disabled = on; if (text) b.textContent = text; } };

  // ---------- 畫面：首頁 ----------
  async function open() {
    if (room) { if (room.meta && room.meta.status !== 'playing') return lobby(); return roomMenu(); }
    screen = 'home';
    show(`<h2>🌐 線上房間</h2><div class="sm">開一間房，把房號和密碼（或連結）傳給朋友，就能各用各的裝置對戰</div>
      <div id="olLoginBox"></div>
      <label for="olNick">你的暱稱</label><input id="olNick" maxlength="12" value="${esc(o.getNick() || '')}" placeholder="朋友會看到這個名字">
      <button class="p" id="olCreate">🏠 建立房間</button>
      <button id="olJoin">🚪 加入房間</button>
      <button id="olBack" hidden></button>
      <div class="err" id="olErr"></div>
      <button class="g" id="olClose">返回</button>`);
    $('olClose').onclick = () => { hide(); o.onLeave && o.onLeave(true); };
    const nick = () => { const v = $('olNick').value.trim(); if (!v) { err('請先輸入暱稱'); return null; } o.setNick(v); return v; };
    $('olCreate').onclick = () => { if (nick()) createScreen(); };
    $('olJoin').onclick = () => { if (nick()) joinScreen('', ''); };
    const last = store.get('last', null);
    if (last) {
      try {
        if (await ensureLogin()) {
          const tt = await transport();
          if (await Room.alive(tt, last.code) && screen === 'home') {
            const b = $('olBack'); b.hidden = false; b.textContent = `↩️ 回到房間 ${last.code}`;
            b.onclick = () => { if (nick()) doJoin(last.code, last.pw); };
          } else store.del('last');
        }
      } catch { /* 之後再說 */ }
    }
    loginBox();
  }
  async function loginBox() {
    let ok = false; try { ok = await ensureLogin(); } catch (e) { err(e.message); }
    const box = $('olLoginBox'); if (!box || ok) return;
    box.innerHTML = `<div class="sm" style="margin-top:8px">線上對戰需要先登入 Google</div><button class="p" id="olLogin">用 Google 登入</button>`;
    ['olCreate', 'olJoin'].forEach(id => { const b = $(id); if (b) b.disabled = true; });
    $('olLogin').onclick = async () => {
      try {
        if (invite) { try { sessionStorage.setItem('ol_invite', JSON.stringify(invite)); } catch { /* 無法存取 */ } }
        const u = await googleSignIn();
        if (u) { if (!o.getNick() && u.displayName) o.setNick(u.displayName.slice(0, 12)); invite ? joinScreen(invite.code, invite.pw, true) : open(); }
      } catch (e) { err(/^(club\/|auth\/popup-blocked)/.test(e.code || '') ? e.message : '登入失敗：' + (e.code || e.message || e)); }
    };
  }

  // ---------- 畫面：建立 / 加入 ----------
  function createScreen() {
    screen = 'create';
    let side = store.get('side', 'rand'), opt = optPick(store.get('opt', null));
    const draw = () => {
      show(`<h2>🏠 建立房間</h2>
        <label for="olPw">房間密碼（4～12 字，朋友要輸入才能進來）</label><input id="olPw" maxlength="12" value="${esc(pw)}" placeholder="例如 1234">
        <label>你要下哪一方</label>
        <div class="seg">${[['first', `${o.sides[0].name}（先手）`], ['second', `${o.sides[1].name}（後手）`], ['rand', '隨機']].map(([v, l]) => `<button data-s="${v}" class="${side === v ? 'on' : ''}">${l}</button>`).join('')}</div>
        ${optSegs(opt)}
        <button class="p" id="olGo">建立房間</button>
        <div class="err" id="olErr"></div>
        <button class="g" id="olBk">返回</button>`);
      wrap.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => { pw = $('olPw').value; side = b.dataset.s; store.set('side', side); draw(); }; });
      wrap.querySelectorAll('[data-ok]').forEach(b => { b.onclick = () => { pw = $('olPw').value; opt = { ...opt, [b.dataset.ok]: b.dataset.ov }; store.set('opt', opt); draw(); }; });
      $('olBk').onclick = () => open();
      $('olGo').onclick = async () => {
        pw = $('olPw').value.trim();
        if (pw.length < 4) return err('密碼至少 4 個字');
        busy('olGo', true, '建立中…');
        try {
          if (!(await ensureLogin())) { busy('olGo', false, '建立房間'); return open(); }
          const tt = await transport(); Room.cleanup(tt);
          const r = await Room.create(tt, o.getNick(), pw, { game: o.game, side, ...opt }, [{ type: 'human' }, { type: 'open' }]);
          enterRoom(r);
        } catch (e) { console.error(e); err('建立失敗：' + (e.message || e)); busy('olGo', false, '建立房間'); }
      };
    };
    draw();
  }
  function joinScreen(code, pass, auto) {
    screen = 'join';
    show(`<h2>🚪 加入房間</h2>
      <label for="olNick">你的暱稱</label><input id="olNick" maxlength="12" value="${esc(o.getNick() || '')}">
      <label for="olCode">房號</label><input id="olCode" inputmode="numeric" maxlength="6" value="${esc(code)}" placeholder="6 位數字">
      <label for="olPw">密碼</label><input id="olPw" maxlength="12" value="${esc(pass)}">
      <button class="p" id="olGo">加入</button>
      <div class="err" id="olErr"></div>
      <button class="g" id="olBk">返回</button>`);
    $('olBk').onclick = () => { invite = null; open(); };
    $('olGo').onclick = () => {
      const n = $('olNick').value.trim(); if (!n) return err('請輸入暱稱'); o.setNick(n);
      doJoin($('olCode').value, $('olPw').value.trim());
    };
    if (auto && code && pass && o.getNick()) $('olGo').onclick();
  }
  async function doJoin(code, pass) {
    busy('olGo', true, '連線中…'); err('');
    try {
      if (!(await ensureLogin())) { busy('olGo', false, '加入'); invite = { code, pw: pass }; return open(); }
      const tt = await transport();
      const r = await Room.join(tt, code, pass, o.getNick(), o.game);
      pw = pass; invite = null; dropRoomParam(); enterRoom(r);
    } catch (e) { console.error(e); err(e.message || '加入失敗'); busy('olGo', false, '加入'); const b = $('olBack'); if (b) b.disabled = false; }
  }

  // ---------- 房間 ----------
  function enterRoom(r) {
    room = r; store.set('last', { code: r.code, pw });
    let resumed = false, listening = false;
    prevOnline = {};
    const onCh = async what => {
      if (room !== r) return;
      if (what === 'meta') {
        if (!r.meta) { o.onToast && o.onToast('這個房間已經關閉了'); cleanup(); o.onLeave && o.onLeave(); return; }
        if (r.isHost && !listening) { listening = true; r.listenActions(handle); }
        if (r.isHost && r.meta.status === 'playing' && !hg && !resumed) { resumed = true; await resumeHost(); }
        if (r.meta.status !== 'playing' && screen !== 'menu') lobby();
        // 對局畫面可能比「開始對戰」的狀態先到（Firebase 會先通知自己寫的資料），狀態到了要補進對局
        if (r.meta.status === 'playing' && r.view) { api.st = r.view; if (screen === 'lobby') hide(); drawPill(); o.onState(api.st, api.myColor); }
        // 房間已經在對戰、但自己沒有座位（第三個人拿到房號進來）：房間畫面會說明，不要一直等
        if (r.meta.status === 'playing' && !r.view && screen !== 'menu') lobby();
      }
      if (what === 'members') {
        for (const [uid, m] of Object.entries(r.members)) {
          if (uid === r.uid) continue;
          if (prevOnline[uid] === true && !m.online) o.onToast && o.onToast(`📴 ${m.name} 斷線了，等他回來…`);
          if (prevOnline[uid] === false && m.online) o.onToast && o.onToast(`📶 ${m.name} 回來了`);
          prevOnline[uid] = !!m.online;
        }
        if (r.meta && r.meta.status !== 'playing' && screen === 'lobby') lobby();
        drawPill();
      }
      if (what === 'seats' && screen === 'lobby') lobby();
      if (what === 'conn') drawPill();
      if (what === 'view' && r.view) {
        api.st = r.view;
        if (mine && (api.st.gid !== mine.a.gid || (api.st.moves || []).length > mine.a.n || api.st.over)) mine = null;
        if (r.meta && r.meta.status === 'playing') { if (screen === 'lobby') hide(); drawPill(); o.onState(api.st, api.myColor); }
      }
    };
    r.onChange(onCh);
    lobby();
    // 進房時資料可能已經先到了（在開始監聽之前），主動處理一次，免得卡在「對局載入中」
    if (r.meta) onCh('meta');
    if (r.view) onCh('view');
  }
  function link() { return `${location.origin}${location.pathname}?room=${room.code}#pw=${encodeURIComponent(pw)}`; }
  async function shareInvite(native) {
    const text = `一起來玩${o.title}！點連結直接進房：\n${link()}\n（房號 ${room.code}・密碼 ${pw}）`;
    if (native && navigator.share) { try { await navigator.share({ title: o.title, text }); return; } catch { /* 取消 */ } }
    try { await navigator.clipboard.writeText(text); o.onToast && o.onToast('邀請已複製，貼給朋友吧！'); err('✅ 已複製邀請連結'); }
    catch { err('無法自動複製，請把房號和密碼告訴朋友'); }
  }
  function lobby() {
    screen = 'lobby';
    if (!room || !room.meta) return show('<h2>連線中…</h2><button class="g" id="olLeave">離開房間</button>'), ($('olLeave').onclick = () => leave());
    const r = room, host = r.isHost, side = (r.meta.settings && r.meta.settings.side) || 'rand';
    const guest = r.seats[1] && r.seats[1].type === 'human' ? r.seats[1] : null;
    const guestOn = guest && r.isOnline(guest.uid);
    const hostSeat = r.seats[0] || {};
    const sideTxt = { first: `${o.sides[0].name}（先手）`, second: `${o.sides[1].name}（後手）`, rand: '隨機' };
    show(`<div class="sm">房號</div><div class="code">${esc(r.code)}</div>
      <div class="sm">密碼：<b>${esc(pw)}</b></div>
      <div class="row"><button id="olCopy">📋 複製邀請連結</button>${navigator.share ? '<button id="olShare">📤 分享</button>' : ''}</div>
      <label>玩家</label>
      <div class="seat"><i style="background:#e0a03c"></i><b>${esc(hostSeat.name || '')}（房主）${hostSeat.uid === r.uid ? '・你' : ''}</b><span class="dot ${r.isOnline(hostSeat.uid) ? '' : 'off'}"></span></div>
      <div class="seat"><i style="background:#8fb3d9"></i><b>${guest ? esc(guest.name) + (guest.uid === r.uid ? '・你' : '') : '<span class="sm">等朋友加入…</span>'}</b>${guest ? `<span class="dot ${guestOn ? '' : 'off'}"></span>` : ''}</div>
      <label>房主下哪一方</label>
      ${host ? `<div class="seg">${Object.entries(sideTxt).map(([v, l]) => `<button data-s="${v}" class="${side === v ? 'on' : ''}">${l}</button>`).join('')}</div>` : `<div class="sm" style="text-align:left">${sideTxt[side]}</div>`}
      ${host ? optSegs(r.meta.settings) : optText(r.meta.settings)}
      ${host && r.meta.status === 'playing' ? '<div class="sm" style="margin-top:12px">對局載入中…</div>' : host ? `<button class="p" id="olStart" ${guest && guestOn ? '' : 'disabled'}>${guest ? (guestOn ? '▶ 開始對戰' : '朋友斷線中…') : '等朋友加入才能開始'}</button>` : (r.meta.status === 'playing' && !r.seats.some(x => x.uid === r.uid) ? '<div class="err" style="margin-top:12px">這間房正在對戰中，兩個座位都有人了，請按「離開房間」</div>' : '<div class="sm" style="margin-top:12px">等房主按「開始對戰」…</div>')}
      <div class="err" id="olErr"></div>
      <button class="g" id="olLeave">離開房間</button>`);
    $('olCopy').onclick = () => shareInvite(false);
    if ($('olShare')) $('olShare').onclick = () => shareInvite(true);
    wrap.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => r.setSettings({ ...r.meta.settings, side: b.dataset.s }); });
    wrap.querySelectorAll('[data-ok]').forEach(b => { b.onclick = () => r.setSettings({ ...r.meta.settings, [b.dataset.ok]: b.dataset.ov }); });
    if ($('olStart')) $('olStart').onclick = () => hostStart();
    $('olLeave').onclick = () => leave();
  }
  function roomMenu() {
    screen = 'menu';
    show(`<h2>🌐 房間 ${esc(room.code)}</h2><div class="sm">密碼：<b>${esc(pw)}</b></div>
      <div class="row"><button id="olCopy">📋 複製邀請</button>${navigator.share ? '<button id="olShare">📤 分享</button>' : ''}</div>
      <button class="p" id="olBackGame">回到棋局</button>
      <div class="err" id="olErr"></div>
      <button class="g" id="olLeave">離開房間</button>`);
    $('olCopy').onclick = () => shareInvite(false);
    if ($('olShare')) $('olShare').onclick = () => shareInvite(true);
    $('olBackGame').onclick = () => hide();
    $('olLeave').onclick = () => { if (!api.st || (api.st.over || confirm('離開後這局就不能繼續了，確定嗎？'))) leave(); };
  }
  function drawPill() {
    if (!room || !wrap.hidden || !api.playing) { pill.hidden = true; return; }
    const opp = Object.keys(api.st.colors).find(u => u !== room.uid);
    const on = opp ? room.isOnline(opp) : false;
    pill.innerHTML = `<span>🌐 ${esc(room.code)}</span><span class="dot ${on && room.connected !== false ? '' : 'off'}"></span><small>${on ? '對手在線' : '對手斷線'}</small><button>房間</button>`;
    pill.querySelector('button').onclick = () => roomMenu();
    pill.hidden = false;
  }
  function cleanup() {
    if (room) { try { room.leave(); } catch { /* 已經離開 */ } }
    room = null; hg = null; full = null; api.st = null; early = []; mine = null; store.del('last');
    wrap.hidden = true; pill.hidden = true; screen = null;
  }
  async function leave() {
    const r = room;
    if (r && r.isHost && r.meta && r.meta.status !== 'playing') { try { await r.close(); } catch { /* 規則不允許就算了 */ } }
    cleanup(); o.onLeave && o.onLeave();
  }
  // 重新整理後自動回到房間（上次沒按「離開」的話）
  async function autoResume() {
    const last = store.get('last', null);
    if (invite && !invite.pw && last && last.code === invite.code) invite.pw = last.pw;
    if (invite && last && last.code === invite.code && invite.pw === last.pw) invite = null;
    if (invite) { const v = invite; open().then(() => joinScreen(v.code, v.pw, true)); return true; }
    if (!last) return false;
    try {
      if (!(await ensureLogin())) return false;
      const tt = await transport();
      if (!(await Room.alive(tt, last.code))) { store.del('last'); return false; }
      const r = await Room.join(tt, last.code, last.pw, o.getNick() || '玩家', o.game);
      pw = last.pw; dropRoomParam(); enterRoom(r); return true;
    } catch (e) { if (e.fatal) store.del('last'); else if (o.onToast) o.onToast('網路不穩，等一下再按「回到房間」'); return false; }
  }

  // ---------- 房主：開局、驗證每一步 ----------
  function write() {
    full.seq = (full.seq || 0) + 1;
    full.phase = full.over ? 'over' : 'play'; full.turn = hg.turn; full.winner = full.over ? full.over.winner : null;
    const views = {}; for (const uid of Object.keys(full.colors)) views[uid] = full;
    return room.writeViews(full, views);
  }
  async function hostStart() {
    const r = room; if (!r || !r.isHost) return;
    const guest = r.seats[1]; if (!guest || guest.type !== 'human') return;
    busy('olStart', true, '開始中…');
    const side = (r.meta.settings && r.meta.settings.side) || 'rand';
    const hostFirst = side === 'first' ? true : side === 'second' ? false : Math.random() < 0.5;
    const [a, b] = [o.sides[0].c, o.sides[1].c];
    full = { gid: Date.now(), colors: { [r.uid]: hostFirst ? a : b, [guest.uid]: hostFirst ? b : a }, names: { [hostFirst ? a : b]: r.name, [hostFirst ? b : a]: guest.name }, moves: [], over: null, seq: 0, ...(o.opts ? { opt: optPick(r.meta.settings) } : {}) };
    hg = o.newGame(full.gid, full.opt);
    try { await write(); await r.setStatus('playing'); r.markOver(false); flushEarly(); }
    catch (e) { console.error(e); full = null; hg = null; busy('olStart', false, '▶ 開始對戰'); err('開始失敗：' + (e.code || e.message || e) + '，請再按一次'); }
  }
  function flushEarly() { const q = early; early = []; for (const [u, a] of q) handle(u, a); }
  async function resumeHost() {
    const s = await room.readHostState();
    if (s && s.gid) { full = s; hg = o.replay((s.moves || []).map(([from, to]) => ({ from, to })), s.gid, s.opt); await write(); flushEarly(); }
    else { early = []; await room.setStatus('lobby'); }
  }
  function rematchHost() {
    const c = {}; for (const [u, v] of Object.entries(full.colors)) c[u] = o.other(v);
    const names = {}; for (const [u, v] of Object.entries(c)) names[v] = (room.members[u] && room.members[u].name) || full.names[o.other(v)] || '';
    full = { gid: Date.now(), colors: c, names, moves: [], over: null, seq: full.seq, ...(full.opt ? { opt: full.opt } : {}) };
    hg = o.newGame(full.gid, full.opt); room.markOver(false); return write();
  }
  function handle(uid, a) {
    if (!a) return;
    if (!full || !hg) { early.push([uid, a]); return; }
    if (window.__olDropNext) { window.__olDropNext--; return; }   // 測試用：模擬一步在網路上弄丟
    const c = full.colors[uid];
    if (c == null) return;
    if (a.t === 'move') {
      if (full.over || hg.over || hg.turn !== c || a.n !== full.moves.length || a.gid !== full.gid) { write(); return; }
      try { o.play(hg, a.from, a.to); } catch { write(); return; }
      full.moves.push([a.from, a.to]);
      if (hg.over) { full.over = { winner: hg.winner ?? 0, reason: hg.reason }; room.markOver(true); }
      write();
    } else if (a.t === 'resign') {
      if (full.over || hg.over || a.gid !== full.gid) return;
      full.over = { winner: o.other(c), reason: 'resign' }; room.markOver(true); write();
    } else if (a.t === 'rematch') {
      if ((full.over || hg.over) && a.gid === full.gid) rematchHost();
    }
  }
  function act(a) {
    if (!room) return;
    if (room.isHost) handle(room.uid, a); else room.sendAction(a).catch(e => o.onToast && o.onToast('送出失敗：' + (e.message || e)));
  }
  function move(from, to, n) { const a = { t: 'move', from, to, n, gid: api.st && api.st.gid }; mine = { a, at: Date.now(), tries: 0 }; act(a); }
  // 送出去的那一步 5 秒還沒被房主確認：自動重送（房主會檢查步數，重複的不會算兩次）
  function resend(force) {
    if (!mine || !room) return;
    if (!force && Date.now() - mine.at < 5000) return;
    mine.at = Date.now(); mine.tries++;
    if (mine.tries === 2) o.onToast && o.onToast('網路有點慢，正在重新送出這一步…');
    if (room.isHost) { if (full && hg) handle(room.uid, mine.a); } else room.sendAction(mine.a).catch(() => {});
  }
  setInterval(() => resend(false), 2000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !room || !t) return;
    t.update(`${room.base}/members/${room.uid}`, { online: true, t: Date.now() }).catch(() => {});   // 從背景回來：標回在線
    if (mine) resend(true);
  });
  addEventListener('pageshow', e => { if (e.persisted && room && t) t.update(`${room.base}/members/${room.uid}`, { online: true, t: Date.now() }).catch(() => {}); });
  function resign() { act({ t: 'resign', gid: api.st && api.st.gid }); }
  function rematch() { act({ t: 'rematch', gid: api.st && api.st.gid }); }

  // 關掉頁面時馬上標成離線（Firebase 也會在斷線時自動標記）
  addEventListener('pagehide', () => { if (room && t) t.set(`${room.base}/members/${room.uid}/online`, false).catch(() => {}); });
  return api;
}
function dropRoomParam() {
  const q = new URLSearchParams(location.search); if (!q.has('room')) return;
  q.delete('room'); const s = q.toString();
  history.replaceState(null, '', location.pathname + (s ? '?' + s : ''));
}
