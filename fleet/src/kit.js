// 海戰棋、4子球共用的外框（中文站版，改自 en/games/kit/kit.js）：首頁、開房、等人、連線狀態、結束畫面
// 和英文站不同：要從大廳登入進來、暱稱用大廳設定的、房間有密碼、每次輪到你都提醒、每局結束可分享戰績
import { makeRoom, makeHost } from '../../en/games/kit/host.js';
import { MjRoom } from '../../mahjong/src/room.js';
import { fbTransport, localTransport } from '../../mahjong/src/transport.js';
import { currentUser, retry } from '../../src/net.js';
import { joinClub } from '../../shared/club-gate-game.js';
import { yourTurn, hideYourTurn } from '../../shared/your-turn.js';
import { toLobby } from '../../portal/club-entry.js';
import { GAME_NAMES } from '../../portal/club-track.js';
import * as A from '../../en/games/kit/audio.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = id => document.getElementById(id);
const I = { copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13"/>', on: '<path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>', off: '<path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', heart: '<path d="M19 14c1.5-1.500 3-3.200 3-5.500A5.500 5.500 0 0 0 16.500 3c-1.800 0-3 .5-4.500 2-1.500-1.500-2.700-2-4.500-2A5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7z"/>', back: '<path d="M19 12H5M12 19l-7-7 7-7"/>' };
export const icon = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;

export function mount(G) {
  const VERSION = __VERSION__, P = new URLSearchParams(location.search), LOCAL = P.get('net') === 'local', Room = makeRoom(G), Host = makeHost(G);
  const store = { get(k, d) { try { const v = localStorage.getItem(`${G.id}_${k}`); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(`${G.id}_${k}`, JSON.stringify(v)); } catch { /* 無痕 */ } }, del(k) { try { localStorage.removeItem(`${G.id}_${k}`); } catch { /* 無痕 */ } } };
  let nick = '玩家'; try { nick = String(JSON.parse(localStorage.getItem('club_nick') || 'null') || '').trim().slice(0, 12) || nick; } catch { /* 無痕 */ }
  const pm = location.hash.match(/(?:^#|&)pw=([^&]*)/); let invite = P.get('room') && { code: P.get('room'), pw: pm ? decodeURIComponent(pm[1]) : '' }, pw = store.get('pw', '') || String(Math.floor(1000 + Math.random() * 9000)); if (P.has('room') || pm || /club=/.test(location.hash)) history.replaceState(null, '', location.pathname + (LOCAL ? '?net=local' : ''));
  const cfg = { ...G.defaults, ...store.get('cfg', {}) }, solo = { ...(G.soloDefaults || {}), ...store.get('solo', {}) }; A.set.on = store.get('snd', true);
  let room = null, host = null, view = null, prev = null, T = null, busy = false, due = 0, inGame = false, lobbyKey = '', connT = 0, down = false;
  document.documentElement.style.setProperty('--g', G.color);
  document.body.innerHTML = `<div id="app"></div><div id="over" hidden></div><div id="dlg" hidden></div><div id="conn" role="status" hidden>網路不穩，重新連線中…</div><div id="toasts" role="status"></div>`;
  GAME_NAMES[G.id] = GAME_NAMES[G.id] || G.name;   // 意見回報、分享卡用的名稱
  const club = joinClub(G.id, VERSION, { back: '../', getNick: () => nick });   // 要在換掉 body 之後，意見標籤才不會被清掉
  addEventListener('pointerdown', A.init, { passive: true });
  const toast = (t, ms = 3200) => { const e = document.createElement('div'); e.textContent = t; $('toasts').append(e); setTimeout(() => e.remove(), ms); return e; };
  const err = e => (/permission/i.test((e && e.message) || '') ? '進不去，房間可能已經關閉' : (e && e.message) || String(e));
  const trans = async () => { if (!T) { if (!LOCAL) { const u = await currentUser(); if (!u || u.isAnonymous) { toLobby(); throw new Error('請先到大廳登入'); } } T = LOCAL ? await localTransport() : await fbTransport(); } return T; };
  async function go(f) { if (busy) return; busy = true; document.body.classList.add('busy'); A.init(); try { await f(); } catch (e) { console.warn(e); toast(err(e), 5000); } busy = false; document.body.classList.remove('busy'); }
  const seg = (k, opts, cur, label) => `<div class="row"><span>${label}</span><div class="seg">${opts.map(([v, l]) => `<button type="button" data-k="${k}" data-v='${JSON.stringify(v)}' aria-pressed="${JSON.stringify(v) === JSON.stringify(cur)}">${l}</button>`).join('')}</div></div>`;
  const bind = (el, f) => el.querySelectorAll('[data-k]').forEach(b => { b.onclick = () => f(b.dataset.k, JSON.parse(b.dataset.v)); });

  // ---------- 首頁 ----------
  function home() {
    stopGame(); document.body.className = 'home'; const last = store.get('last', null);
    $('app').innerHTML = `<main class="hm"><header><a class="lnk" href="../">${icon('back')}回桌遊俱樂部</a><h1>${G.title}</h1><p>${G.tag}</p>${G.art || ''}</header>
      <div class="col"><section class="box"><h2>${G.solo.title}</h2><p>${G.hi ? G.hi(esc(nick)) : `${esc(nick)}艦長，選好對手就能出海。`}</p><div id="so"></div><button class="btn" id="sg" type="button">${G.solo.go}</button></section>${G.extra ? G.extra() : ''}
      <section class="box"><h2>${G.friendTitle || '跟朋友對戰'}</h2><p>${G.friends}</p><label class="f">房間密碼（4～12 字）<input id="pw" maxlength="12" value="${esc(pw)}" autocomplete="off" spellcheck="false"></label><button class="btn alt" id="mk" type="button">開一間房</button>${last ? `<button class="btn alt" id="bk" type="button">回到房間 ${esc(last.code)}</button>` : ''}
        <form id="jf" class="join"><input id="cd" inputmode="numeric" maxlength="6" placeholder="6 位數房號" aria-label="房號"><input id="cp2" maxlength="12" placeholder="密碼" aria-label="密碼" autocomplete="off"><button class="btn alt" type="submit">加入</button></form></section>
      <section class="box"><h2>怎麼玩</h2><ol class="how">${G.how.map(x => `<li>${x}</li>`).join('')}</ol></section></div></main><p class="ver"><a class="lnk" href="https://portaly.cc/rcj811/support" target="_blank" rel="noopener">${icon('heart')}贊助支持</a><br>${esc(VERSION)}</p>`;
    $('mk').onclick = () => go(async () => { const p = $('pw').value.trim(); if (p.length < 4) throw new Error('密碼至少要 4 個字'); const r = await Room.create(await trans(), { name: nick, z: '' }, p, { ...cfg, n: G.max, kicked: [] }); pw = p; store.set('pw', p); bindRoom(r); });
    $('jf').onsubmit = e => { e.preventDefault(); join($('cd').value.trim(), $('cp2').value.trim()); }; if ($('bk')) $('bk').onclick = () => join(last.code, last.pw);
    if (G.solo) { const draw = () => { $('so').innerHTML = G.solo.options.map(o => seg(o.k, o.opts, solo[o.k], o.label)).join(''); bind($('so'), (k, v) => { solo[k] = v; store.set('solo', solo); draw(); }); }; draw(); $('sg').onclick = () => { A.init(); startSolo(); }; }
  }
  const join = (code, p) => go(async () => {
    if (!/^\d{6}$/.test(code)) throw Object.assign(new Error('房號是 6 位數字'), { fatal: true });
    try { const r = await Room.join(await trans(), code, p, { name: nick, z: '' }); pw = p; bindRoom(r); } catch (e) { if (e.fatal && (store.get('last', null) || {}).code === code) { store.del('last'); if (!inGame) home(); } if ($('cd')) { $('cd').value = code; $('cp2').value = p; } throw /密碼/.test(e.message) ? new Error('密碼不對，或這個房號是別款遊戲的房間') : e; }
  });
  function startSolo() { stopGame(); $('toasts').innerHTML = ''; host = new Host({ send: (st, vs) => onView(JSON.parse(JSON.stringify(vs.me))) }); host.start({ ...G.defaults, ...solo, solo: true }, G.solo.seats(nick, solo)); }
  function stopGame() { if (host) { host.stop(); host = null; } if (inGame && G.close) G.close(); inGame = false; view = prev = null; $('over').hidden = true; hideYourTurn(); clearTimeout(connT); $('conn').hidden = true; }

  // ---------- 房間 ----------
  const link = () => `${location.origin}${location.pathname}?${LOCAL ? 'net=local&' : ''}room=${room.code}#pw=${encodeURIComponent(pw)}`;
  async function shareLink(native) {
    const text = `來跟我${G.verb || '下'}${G.name}！點連結直接進房（房號 ${room.code}，密碼 ${pw}）：`; if (native && navigator.share) { try { await navigator.share({ title: G.name, text, url: link() }); } catch { /* 取消 */ } return; }
    try { await navigator.clipboard.writeText(`${text}\n${link()}`); toast('邀請已複製，貼給朋友就能進來'); } catch { toast(link(), 9000); }
  }
  function bindRoom(r) {
    stopGame(); closeDlg(); room = r; lobbyKey = ''; store.set('last', { code: r.code, pw }); const on = {};
    r.on((w, x) => {
      if (room !== r) return;
      if (w === 'closed') { room = null; store.del('last'); home(); toast('房間已經關閉'); return; }
      if (w === 'meta' && r.kicked.includes(r.uid)) { leave(); toast('房主請你離開了這間房', 6000); return; }
      if (w === 'view' && r.view && r.meta && (r.meta.status === 'playing' || r.host)) onView(r.view);
      if (w === 'meta' && r.meta) { if (r.meta.status === 'lobby') { if (inGame) stopGame(); lobby(); } else if (r.view && !inGame) onView(r.view); else if (!r.view) lobby(); else if (inGame) paintOver(); }
      if (w === 'members') { for (const [u, m] of Object.entries(r.members)) { if (u !== r.uid && inGame) { if (on[u] === true && !m.online) toast(`${m.name} 斷線了`); if (on[u] === false && m.online) toast(`${m.name} 回來了`); } on[u] = !!m.online; } if (!inGame) lobby(); }
      if (w === 'host') { toast('房主離開了，現在換你當房主'); if (!inGame) { lobbyKey = ''; lobby(); } else paintOver(); }
      if (w === 'conn') { clearTimeout(connT); if (r.connected) $('conn').hidden = true; else connT = setTimeout(() => { if (room === r && !r.connected) { $('conn').hidden = false; down = true; } }, 1500); if (r.connected && down) { down = false; toast('網路恢復了'); } }
    });
    if (r.view && r.meta && r.meta.status === 'playing') onView(r.view); else lobby();
  }
  async function leave() { const r = room; room = null; store.del('last'); home(); if (r) await r.leave().catch(() => {}); }
  function lobby() {
    const r = room; if (!r || inGame) return; document.body.className = 'lob'; if (!r.meta) { $('app').innerHTML = '<main class="lb"><p class="wait">進房中…</p></main>'; return; }
    const c = r.meta.cfg, ms = r.roster().filter(m => m.on || m.uid === r.meta.hostUid), h = r.isHost, wait = r.meta.status !== 'lobby', need = G.min - ms.length, why = need > 0 ? `還差 ${need} 個人` : (G.ready && G.ready(ms, c)) || '';
    const html = `<main class="lb"><section class="box code"><div><span>房號</span><b class="cd">${esc(r.code)}</b><span>密碼 ${esc(pw)}</span></div><div class="bts"><button class="btn" id="cp" type="button">${icon('copy')}複製邀請連結</button>${navigator.share ? `<button class="btn alt" id="sh" type="button">${icon('share')}傳給朋友</button>` : ''}</div></section>
      <section class="box"><h2>房裡有 ${ms.length} 人</h2><ul class="ppl">${ms.map(m => `<li><i style="--h:${hue(m.uid)}">${esc([...m.name][0] || '?')}</i><b>${esc(m.name)}${m.uid === r.uid ? '（你）' : ''}</b>${G.badge ? G.badge(m, c) : ''}<small>${m.uid === r.meta.hostUid ? '房主' : ''}</small>${h && m.uid !== r.uid ? `<button class="kick" data-kick="${esc(m.uid)}" type="button" aria-label="請 ${esc(m.name)} 離開">${icon('x')}</button>` : ''}</li>`).join('')}</ul>${G.lobby ? G.lobby(ms.find(m => m.uid === r.uid) || {}, ms, c) : ''}</section>
      <section class="box"><h2>${h ? '這局怎麼打' : '這局的設定'}</h2>${G.options.map(o => (h ? seg(o.k, o.opts, c[o.k], o.label) : `<div class="row"><span>${o.label}</span><b>${(o.opts.find(x => x[0] === c[o.k]) || ['', '—'])[1]}</b></div>`)).join('')}
        ${wait ? '<p class="wait">對戰進行中，馬上帶你進去…</p>' : h ? `<button class="btn big" id="st" type="button" ${why ? 'disabled' : ''}>${why || (ms.length < 2 ? '先跟電腦開打' : G.goText || '開戰')}</button>` : `<p class="wait">等房主按「${G.goText || '開戰'}」…</p>`}<button class="btn alt" id="lv" type="button">離開房間</button></section></main>`;
    if (html === lobbyKey && $('lv')) return; lobbyKey = html; $('app').innerHTML = html;
    $('cp').onclick = () => shareLink(false); if ($('sh')) $('sh').onclick = () => shareLink(true); $('lv').onclick = leave;
    if (h) bind($('app'), (k, v) => { if (!G.options.some(o => o.k === k)) return; cfg[k] = v; store.set('cfg', cfg); r.setCfg({ ...r.meta.cfg, [k]: v }).catch(e => toast(err(e))); });
    $('app').querySelectorAll('[data-me]').forEach(b => { b.onclick = () => { A.play('tap'); r.setMe({ z: b.dataset.me }).catch(e => toast(err(e))); }; });
    $('app').querySelectorAll('[data-kick]').forEach(b => { b.onclick = () => r.kick(b.dataset.kick).catch(e => toast(err(e))); });
    if ($('st')) $('st').onclick = () => go(() => r.start((hs, cf) => (G.fill ? G.fill(hs, cf) : hs)));
  }

  // ---------- 遊戲中 ----------
  const ctx = {
    get v() { return view; }, get room() { return room; }, get due() { return due; }, toast, play: A.play, esc, icon, nick: () => nick, turn: o => yourTurn({ color: G.color, ...o }), hush: hideYourTurn, dlg, closeDlg, club,
    act(a) { A.init(); if (room) room.act(a); else if (host) host.action(0, a); }, root: () => $('stage'),
  };
  function onView(v) {
    const r = room; if (!v) return; const fresh = !inGame || !view || view.gid !== v.gid; prev = fresh ? null : view; view = v; due = v.ms != null ? performance.now() + v.ms : 0;
    if (!inGame) {
      inGame = true; closeDlg(); document.body.className = 'game g-' + G.id;
      $('app').innerHTML = `<header id="bar"><button class="ic" id="mn" type="button" aria-label="選單">${icon('menu')}</button><div id="info"></div><div id="clock" hidden></div><button class="ic" id="sd" type="button" aria-label="音效"></button></header><div id="away" role="status" hidden></div><div id="stage"></div>`;
      const s = () => { $('sd').innerHTML = icon(A.set.on ? 'on' : 'off'); $('sd').setAttribute('aria-pressed', A.set.on); }; s(); $('sd').onclick = () => { A.set.on = !A.set.on; store.set('snd', A.set.on); A.init(); s(); }; $('mn').onclick = menu; G.open(ctx);
    }
    if (fresh) { if (G.began ? G.began(v) : v.phase === 'place' || (v.phase === 'play' && v.moves && v.moves.length < 2)) club.start({ mode: r ? 'online' : 'ai', level: r ? undefined : v.cfg.level, np: v.seats.length }); $('over').hidden = true; $('over').innerHTML = ''; }
    const aw = v.phase === 'over' ? [] : v.seats.filter((s, i) => s.off && !s.kicked && !s.ai && i !== v.you), nm = L => L.map(s => esc(s.name)).join('、'), gn = aw.filter(s => s.gone), wt = aw.filter(s => !s.gone); $('away').hidden = !aw.length;
    $('away').innerHTML = [wt.length ? `${nm(wt)} 斷線了，先幫他留著位子。` : '', gn.length ? `${nm(gn)} 還沒回來，先由電腦代打。` : ''].filter(Boolean).join('');
    $('info').innerHTML = G.info(v, ctx); G.paint(v, prev, ctx);
    if (v.phase === 'over') { if (!prev || prev.phase !== 'over') { const o = G.result(v); try { club.end({ mode: r ? 'online' : 'ai', level: r ? undefined : v.cfg.level, np: v.seats.length, won: o.won, result: o.brief }, `${G.id}${v.gid}`); } catch (e) { console.warn(e); } setTimeout(() => { if (view && view.gid === v.gid && inGame) { if (o.snd) A.play(o.snd); paintOver(true); } }, o.wait || 900); } else paintOver(); }
  }
  function paintOver(open) {
    const v = view, el = $('over'); if (!v || v.phase !== 'over' || (el.hidden && !open)) return; const o = G.result(v), hs = v.seats.map((s, i) => [s, i]).filter(([s]) => !s.ai && !s.off && !s.kicked), left = hs.filter(([, i]) => !v.again[i]), mine = v.again[v.you];
    el.innerHTML = `<div class="card" role="dialog" aria-label="對戰結果"><h2>${o.title}</h2>${o.html || ''}<div class="bts"><button class="btn" id="ag" type="button" ${mine ? 'disabled' : ''}>${mine ? `等 ${esc(left.map(([s]) => s.name).join('、'))} 按再來一局` : '再來一局'}</button>${room ? (room.isHost ? '<button class="btn alt" id="tl" type="button">回房間改設定</button>' : '') + '<button class="btn alt" id="qt" type="button">離開房間</button>' : '<button class="btn alt" id="qt" type="button">回首頁</button>'}<button class="btn alt" id="pk" type="button">${o.peek}</button></div></div>`; el.hidden = false;
    $('ag').onclick = () => ctx.act({ a: 'again' }); $('qt').onclick = () => (room ? leave() : home()); if ($('tl')) $('tl').onclick = () => go(() => room.backToLobby()); $('pk').onclick = () => { el.hidden = true; const b = document.createElement('button'); b.className = 'btn reopen'; b.textContent = '看結果'; b.onclick = () => { b.remove(); paintOver(true); }; $('stage').append(b); };
  }
  function dlg(html) { $('dlg').innerHTML = `<div class="card" role="dialog">${html}</div>`; $('dlg').hidden = false; $('dlg').onclick = e => { if (e.target === $('dlg') || e.target.closest('[data-close]')) closeDlg(); }; }
  function closeDlg() { $('dlg').hidden = true; $('dlg').innerHTML = ''; }
  function menu() {
    const r = room, others = r && r.isHost ? view.seats.filter(s => !s.ai && !s.kicked && s.uid !== r.uid) : [];
    dlg(`<h2>${r ? `房號 ${esc(r.code)}・密碼 ${esc(pw)}` : G.name}</h2><ol class="how">${G.how.map(x => `<li>${x}</li>`).join('')}</ol>${others.length ? `<div class="kicks">${others.map(s => `<button class="btn alt" data-out="${esc(s.uid)}" type="button">請 ${esc(s.name)} 離開</button>`).join('')}</div>` : ''}<div class="bts">${r ? `<button class="btn" id="dc" type="button">${icon('copy')}複製邀請連結</button>` : ''}<button class="btn alt" id="dq" type="button">${r ? '離開房間' : '結束這局'}</button><button class="btn alt" id="fb" type="button">意見回報</button><button class="btn alt go" data-close type="button">繼續玩</button></div>`);
    if ($('dc')) $('dc').onclick = () => shareLink(false); $('fb').onclick = () => { closeDlg(); const t = $('clubFbTab'); if (t) t.click(); }; $('dq').onclick = () => { closeDlg(); if (r) leave(); else home(); }; $('dlg').querySelectorAll('[data-out]').forEach(b => { b.onclick = () => { r.kick(b.dataset.out).catch(e => toast(err(e))); closeDlg(); }; });
  }
  let tk = -1; setInterval(() => { const c = $('clock'); if (!c) return; const on = due && view && !G.ownClock && view.phase !== 'over'; c.hidden = !on; if (!on) return; const s = Math.max(0, Math.ceil((due - performance.now()) / 1000)); if (s !== tk) { tk = s; c.textContent = s; c.classList.toggle('hot', s <= 10); if (s <= 5 && s > 0) A.play('tick'); } }, 200);
  addEventListener('pagehide', () => { if (room) room.bye(); });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeDlg(); });
  home();
  // 重新整理、關掉分頁再打開：自動回到原來的房間，位子和進度都還在。網路還沒好就留著房號，恢復後自動再試
  let back = false; async function comeBack() {
    const l = store.get('last', null); if (!l || room || inGame || back) return; back = true;
    $('app').insertAdjacentHTML('beforeend', `<div id="bkw" role="status"><p>正在帶你回房間 ${esc(l.code)}…</p><button class="btn alt" type="button">先不要</button></div>`); let stop = false; $('bkw').querySelector('button').onclick = () => { stop = true; const b = $('bkw'); if (b) b.remove(); };
    const free = () => !stop && !room && !inGame;
    for (let n = 0; free(); n++) {
      try {
        const T0 = await retry(trans); if (!(await Room.alive(T0, l.code))) { store.del('last'); if (free()) { home(); toast('上次的房間已經關閉'); } break; }
        if (!free()) break; const r = await Room.join(T0, l.code, l.pw, { name: nick, z: '' }); if (!free()) { r.leave(); break; } pw = l.pw; bindRoom(r); toast('已經回到房間'); break;
      } catch (e) { console.warn(e); if (e.fatal || /permission/i.test(e.message || '')) { store.del('last'); if (free()) { home(); toast(err(e)); } break; } const q = $('bkw'); if (q) q.querySelector('p').textContent = `網路還沒通，繼續試著回房間 ${l.code}…`; await new Promise(z => setTimeout(z, 2500)); }
    }
    back = false; const b = $('bkw'); if (b) b.remove();
  }
  addEventListener("online", () => setTimeout(comeBack, 800));
  if (invite) { const c = invite; invite = null; if (c.pw) join(c.code, c.pw); else { $('cd').value = c.code; $('cp2').focus(); toast('請輸入房間密碼'); } } else comeBack();
  window.__fleet = { G, Room, MjRoom, get view() { return view; }, get room() { return room; }, get host() { return host || (room && room.host); }, ctx };
}
export const hue = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 360; };
