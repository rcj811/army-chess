// 大老二、鬥地主共用的牌桌畫面與流程：首頁、單機、線上房間、選牌出牌、結算、分享
// 每款遊戲在自己的 main.js 呼叫 startClimb({...})，傳入規則、電腦、主持人、房間和文字
import { RANKS, R, S, red, joker, cardName, short } from './cards.js';
import * as A from './audio.js';
import { fbTransport, localTransport } from '../../mahjong/src/transport.js';
import { currentUser, googleSignIn } from '../../src/net.js';
import { joinClub } from '../club-gate-game.js';

export function startClimb(GM) {
  const { id, title, G, AI, Host, Room, n: NP } = GM, BT = id === 'bigtwo', DD = id === 'doudizhu';
  const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev';
  const club = joinClub(id, VERSION, { back: '../', top: '58%' });
  const $ = q => document.getElementById(q), all = (q, el = document) => [...el.querySelectorAll(q)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(id + '_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(id + '_' + k, JSON.stringify(v)); } catch { /* 無痕模式 */ } },
    del(k) { try { localStorage.removeItem(id + '_' + k); } catch { /* 無痕模式 */ } },
  };
  const params = new URLSearchParams(location.search), LOCAL = params.get('net') === 'local';
  const toast = (t, ms = 2600) => { const e = document.createElement('div'); e.textContent = t; $('toasts').append(e); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => e.remove(), ms); };
  // 角色：跟排7接龍、變色大戰同一批原創人物（圖片共用，瀏覽器快取過就不用再下載）
  const ZOD = [['phd', '博士', '林博士'], ['master', '碩士', '陳碩士'], ['bachelor', '學士', '小米學士'], ['prof', '教授', '方教授'], ['acad', '院士', '白院士'], ['zhuang', '狀元', '文狀元'], ['doctor', '醫師', '許醫師'], ['lawyer', '律師', '高律師'], ['sci', '科學家', '阿電博士'], ['astro', '天文學家', '星野老師'], ['scholar', '夫子', '青衫夫子'], ['math', '數學家', '派老師']];
  const pic = (z, win) => `../sevens/img/${ZOD.some(x => x[0] === z) ? z : 'phd'}${win ? '-win' : ''}.webp`;
  const LEVELS = AI.LEVELS, LV = Object.entries(LEVELS), TIMERS = [[15, '15 秒'], [20, '20 秒'], [30, '30 秒'], [45, '45 秒']];

  // ---------- 暱稱與邀請連結 ----------
  let invite = null, nick = store.get('nick', '');
  try { const c = JSON.parse(localStorage.getItem('club_nick') || 'null'); if (c) nick = c; } catch { /* 沒有 */ }
  {
    const m = location.hash.match(/club=([\w-]+)/), p = location.hash.match(/(?:^#|&)pw=([^&]*)/), code = params.get('room');
    if (m) try { let b = m[1].replace(/-/g, '+').replace(/_/g, '/'); b += '==='.slice((b.length + 3) % 4); const d = JSON.parse(decodeURIComponent(escape(atob(b)))); if (d.n) nick = String(d.n).slice(0, 12); } catch { /* 格式不對 */ }
    if (code) invite = { code, pw: p ? decodeURIComponent(p[1]) : '' };
    if (!invite) try { invite = JSON.parse(sessionStorage.getItem(id + '_invite') || 'null'); sessionStorage.removeItem(id + '_invite'); } catch { /* 無法存取 */ }
    if (m || p || code) { const q = new URLSearchParams(location.search); q.delete('room'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); }
  }
  nick = String(nick || '玩家' + Math.floor(100 + Math.random() * 900)).slice(0, 12); store.set('nick', nick);
  const pref = { z: ZOD[Math.floor(Math.random() * 12)][0], solo: { ...G.DEFAULT_CFG }, room: { ...G.DEFAULT_CFG }, snd: { sfx: true, music: true }, sort: 'rank', ...store.get('pref', {}) };
  pref.solo = { ...G.DEFAULT_CFG, ...pref.solo }; pref.room = { ...G.DEFAULT_CFG, ...pref.room };
  if (!ZOD.some(x => x[0] === pref.z)) pref.z = 'phd'; const save = () => store.set('pref', pref); Object.assign(A.set, pref.snd); save();

  // ---------- 牌 ----------
  // 牌面：白底、大數字、向量花色（不靠系統字型，各種手機看起來都一樣）。做法參考 21ar/open-ui 的撲克牌遊戲範例，圖形自己畫
  document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${[
    'M12 2a4.8 4.8 0 0 1 4.2 7.1 4.8 4.8 0 1 1-2.9 7.7c.2 2.2.8 3.8 2.2 5.2h-7c1.4-1.4 2-3 2.2-5.2a4.8 4.8 0 1 1-2.9-7.7A4.8 4.8 0 0 1 12 2z',
    'M12 1.5 20.5 12 12 22.5 3.5 12z',
    'M12 21.5C5 16 2 12.3 2 8.2a5.2 5.2 0 0 1 10-2 5.2 5.2 0 0 1 10 2c0 4.1-3 7.8-10 13.3z',
    'M12 2C6 7.5 2.5 10.5 2.5 14.2a4.7 4.7 0 0 0 8.3 2.7c-.2 2.1-.8 3.7-2.3 5.1h7c-1.5-1.4-2.1-3-2.3-5.1a4.7 4.7 0 0 0 8.3-2.7C21.5 10.5 18 7.5 12 2z',
  ].map((d, i) => `<symbol id="su${i}" viewBox="0 0 24 24"><path d="${d}" fill="currentColor"/></symbol>`).join('')}</svg>`);
  const suit = (k, c) => `<svg class="${c}" aria-hidden="true"><use href="#su${S(k)}"/></svg>`;
  const cardHTML = (k, cls = '', attr = '') => {
    if (joker(k)) return `<div class="cd jk ${k === 53 ? 'big' : 'sm'} ${cls}" ${attr}><span class="jl">JOKER</span><u>${k === 53 ? '大' : '小'}<br>王</u></div>`;
    const rk = RANKS[R(k)];
    return `<div class="cd ${red(k) ? 'r' : 'b'} ${cls}" ${attr}><span class="ix"><b${rk === '10' ? ' class="t"' : ''}>${rk}</b>${suit(k, 'ss')}</span>${suit(k, 'bs')}</div>`;
  };
  const backHTML = (cls = '') => `<div class="cd bk ${cls}"></div>`;
  const comboText = c => (c ? G.comboName(c) : '');

  // ---------- 畫面尺寸 ----------
  const stage = $('stage'); let W = 0, H = 0, inGame = false, view = null;
  stage.dataset.np = NP;
  const tipHome = $('tip').nextElementSibling;   // 直拿時提示放在按鈕上方（#mid 裡），橫拿時放上面
  function layout() {
    W = innerWidth; H = innerHeight; const ls = W > H * 1.15; stage.classList.toggle('ls', ls); stage.classList.toggle('pt', !ls);
    if (ls) stage.insertBefore($('tip'), tipHome); else $('mid').prepend($('tip'));
    const short = ls && H < 460; stage.classList.toggle('short', short);
    const nH = (view && view.hand.length) || (DD ? 20 : 13);
    // 手牌：寬度塞得下全部（疊著排），高度最多佔畫面兩成多
    // 牌的大小跟著螢幕：手機小、平板和電腦大（最大 150px 寬）
    const hw = Math.max(34, Math.min(short ? 64 : 150, ls ? H * (short ? 0.135 : 0.15) : W * 0.15, (H * (short ? 0.3 : 0.2)) / 1.4, (W - 24) / (1 + (nH - 1) * (ls ? 0.42 : 0.36))));
    stage.style.setProperty('--hw', hw.toFixed(1) + 'px');
    stage.style.setProperty('--pw', Math.max(30, Math.min(120, hw * (short ? 0.66 : 0.78))).toFixed(1) + 'px'); // 桌上出的牌
    if (view) { seats(); piles(); hand(); }
  }
  addEventListener('resize', () => { if (inGame) layout(); });
  const rel = s => (s - view.you + NP) % NP;
  const pos = s => { const r = rel(s); return NP === 4 ? ['me', 'right', 'top', 'left'][r] : ['me', 'right', 'left'][r]; };
  const seatEl = s => document.querySelector(`.seat[data-s="${s}"]`);

  // ---------- 開局 ----------
  let trick = [];   // 出過的牌，亂亂地疊在桌子中間。鬥地主：大家都 Pass 就掃掉；大老二（畫面資料有 pile）：整局都留在桌上
  let host = null, room = null, pw = '', lastEv = 0, sel = new Set(), sent = '', deadline = 0, total = 1, shownEnd = '', ticked = -1, hintI = -1, hintKey = '';
  const timers = new Set();
  const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); if (view) f(); }, ms); timers.add(t); };
  function fillSeats(hs, cfg) {
    const used = new Set(hs.map(h => h.z)), bag = ZOD.filter(x => !used.has(x[0])).sort(() => Math.random() - 0.5), s = hs.map(h => ({ ...h }));
    while (s.length < NP) { const b = bag.pop(); s.push({ ai: true, name: b[2], z: b[0], level: cfg.level }); }
    if (room) s.sort(() => Math.random() - 0.5); return s;
  }
  function validSolo(st) {
    try { return !!st && st.game === id && ['play', 'bid', 'over'].includes(st.phase) && Array.isArray(st.seats) && st.seats.length === NP && st.seats.some(x => x && x.uid === 'me') && Array.isArray(st.hands) && st.hands.length === NP && Number.isInteger(st.step) && Number.isInteger(st.turn) && Array.isArray(st.ev); } catch { return false; }
  }
  function solo(cfg) {
    stopAll(); host = new Host({ send: (st, vs) => { store.set('solo', st); if (vs.me) onView(JSON.parse(JSON.stringify(vs.me))); } }); enter();
    if (cfg) { const c = { ...G.DEFAULT_CFG, ...cfg }; host.start(c, fillSeats([{ uid: 'me', name: nick, z: pref.z }], c)); try { club.start({ mode: 'ai', level: c.level, np: NP }); } catch { /* 紀錄失敗不影響 */ } return; }
    const st = store.get('solo', null);
    try { if (!validSolo(st)) throw new Error('存檔格式不對'); const s = st.seats.find(x => x.uid === 'me'); Object.assign(s, { off: false, z: pref.z, name: nick }); if (s.auto !== 1) s.auto = 0; host.load(st); }
    catch (e) { console.warn(e); store.del('solo'); toast('上次的存檔讀不出來，已經清掉'); exit(); }
  }
  function stopAll() { if (host) { host.stop(); host = null; } timers.forEach(clearTimeout); timers.clear(); view = null; lastEv = 0; shownEnd = ''; sent = ''; sel = new Set(); $('fly').innerHTML = ''; $('result').hidden = true; $('result').innerHTML = ''; $('hand').innerHTML = ''; $('piles').innerHTML = ''; $('seats').innerHTML = ''; tip(); }
  function enter() { inGame = true; $('menu').hidden = true; closeDlg(); stage.hidden = false; $('conn').hidden = true; A.init(); layout(); if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); }
  function exit() { stopAll(); A.mood(false); inGame = false; stage.hidden = true; home(); }
  function quit() { const r = room; room = null; store.del('last'); exit(); if (r) r.leave(); }
  const send = a => { if (room) room.act(a); else if (host) host.action(0, a); };
  const stepKey = () => view.gid + ':' + view.step;

  // ---------- 收到新畫面 ----------
  function onView(v) {
    const first = !view || view.gid !== v.gid, evs = v.ev.filter(e => e.i > (first ? 0 : lastEv));
    const gap = first ? evs.length > 3 : evs.length > 4 && evs[0].i > lastEv + 1;   // 中途接回牌局：舊的動作不重播
    const was = view; view = v; lastEv = v.evn;
    if (v.pile) trick = v.pile.map((x, j) => toss(x.s, x.ks, x.c, j + 1 + parseInt(v.gid.slice(0, 5), 36) % 9973, j < v.from || !v.last));
    else if (first || gap) rebuildTrick(v);
    else for (const e of evs) { if (e.t === 'play') trick.push(toss(e.s, e.ks, e.c, e.i)); if (e.t === 'clear' || e.t === 'deal' || e.t === 'redeal' || e.t === 'lord') sweep(); }
    if (first) { $('result').hidden = true; shownEnd = ''; sel = new Set(); $('label').textContent = room ? `房間 ${room.code}` : `電腦：${LEVELS[v.cfg.level] || ''}`; layout(); }
    for (const k of [...sel]) if (!v.hand.includes(k)) sel.delete(k);
    if (was && was.turn !== v.turn) hintI = -1;
    deadline = v.ms ? performance.now() + v.ms : 0; total = Math.max(v.ms || 1, (v.cfg.timer || 1) * 1000); ticked = -1;
    const dealt = evs.find(e => e.t === 'deal' || e.t === 'redeal');
    seats(); piles(gap ? null : evs); hand(dealt && !gap ? 'deal' : ''); info();
    if (!gap) events(evs);
    status(); A.mood((v.phase === 'play') && v.cnt.some(c => c > 0 && c <= 2));
    const myTurn = (v.phase === 'play' || v.phase === 'bid') && v.turn === v.you;
    if (myTurn && (!was || was.turn !== v.you || first || was.phase !== v.phase)) { A.play('turn', dealt ? 1.2 : 0.25); later(dealt ? 1200 : !gap && evs.some(e => e.la) ? 2000 : 250, () => { if (view.gid === v.gid && view.step === v.step) yourTurn(v.phase === 'bid' ? '換你叫分！' : '換你了！'); }); if (navigator.vibrate && document.hasFocus()) navigator.vibrate(30); }
    if (v.phase === 'over' && shownEnd !== v.gid) { shownEnd = v.gid; later(gap ? 100 : 1300, result); }
  }
  function events(evs) {
    let d = 0;
    for (const e of evs) {
      if (e.t === 'deal' || e.t === 'redeal') { A.play('deal', 0.05); if (e.t === 'redeal') later(200, () => toast('三家都不叫，重新發牌')); else if (BT) later(500, () => { if (view.first !== view.you) toast(`${view.seats[view.first].name} 拿到梅花 3，先出`); else toast('你拿到梅花 3，先出（第一手要含梅花 3）'); }); }
      if (e.t === 'bid') { A.play(e.v ? 'sel' : 'pass', d); later(d * 1000, () => bubble(e.s, e.v ? `${e.v} 分` : '不叫', e.v ? 'bid' : 'pass')); d += 0.1; }
      if (e.t === 'lord') { A.play('lord', 0.1); later(200, () => { bubble(e.s, '我當地主！', 'lord'); toast(`${view.seats[e.s].name} 當地主（${e.bid} 分），拿走底牌先出`); }); }
      if (e.t === 'play') {
        const bomb = e.c.t === 'bomb' || e.c.t === 'rocket' || e.c.t === 'four' || e.c.t === 'sf';
        A.play(bomb ? 'bomb' : e.c.n >= 5 || e.ks.some(k => R(k) >= 12) ? 'big' : 'play', d);
        if (bomb) later(d * 1000, () => boom(e.s, comboText(e.c)));
        if (e.la) { const w = d + (bomb ? 1.3 : 0.15); A.play('last', w); later(w * 1000, () => lastCall(e.s)); }
        else if (e.left > 0 && e.left <= 2) later(d * 1000 + 300, () => bubble(e.s, `剩 ${e.left} 張！`, 'warn'));
        d += 0.12;
      }
      if (e.t === 'pass') { A.play('pass', d); d += 0.08; }
      if (e.t === 'clear') later(d * 1000 + 300, () => { if (view.turn === view.you && view.phase === 'play') tip('大家都 Pass，換你自由出牌'); });
    }
  }
  // 有人喊「拉」：每一家都看到大大的 Last！
  function lastCall(s) { all('.lastc,.yt', $('fly')).forEach(x => x.remove()); const d = document.createElement('div'); d.className = 'lastc'; d.innerHTML = `<b>Last！</b><small>${esc(view.seats[s].name)}${s === view.you ? '（你）' : ''} 拉！只剩最後一手（${view.cnt[s]} 張）</small>`; $('fly').append(d); setTimeout(() => d.remove(), 1900); }
  function yourTurn(t) { const d = document.createElement('div'); d.className = 'yt'; d.textContent = t; $('fly').append(d); setTimeout(() => d.remove(), 1300); }
  function bubble(s, t, cls = '') {
    const se = seatEl(s); if (!se) return; const r = se.getBoundingClientRect(), d = document.createElement('div'); d.className = 'bub ' + cls; d.textContent = t;
    d.style.left = Math.max(60, Math.min(W - 60, r.left + r.width / 2)) + 'px'; d.style.top = (s === view.you ? r.top - 30 : r.bottom + 8) + 'px';
    $('fly').append(d); setTimeout(() => d.remove(), 1600);
  }
  function boom(s, name) {
    const d = document.createElement('div'); d.className = 'boom'; d.innerHTML = `<b>${esc(name)}！</b><small>${esc(view.seats[s].name)}</small>`;
    $('fly').append(d); stage.classList.remove('shake'); void stage.offsetWidth; stage.classList.add('shake'); setTimeout(() => d.remove(), 1500);
  }

  // ---------- 座位 ----------
  let cntWas = [];
  function seats() {
    const v = view, pop = v.cnt.map((c, i) => cntWas[i] != null && cntWas[i] !== c); cntWas = [...v.cnt];
    $('seats').innerHTML = v.seats.map((s, i) => {
      const turn = (v.phase === 'play' || v.phase === 'bid') && v.turn === i, c = v.cnt[i], p = pos(i);
      const st = s.off ? '離線，電腦代打' : s.auto ? '託管中' : s.ai ? `電腦・${LEVELS[s.level] || LEVELS[v.cfg.level] || ''}` : '';
      const role = DD && v.lord != null ? (v.lord === i ? '<span class="role lord">地主</span>' : '<span class="role farm">農民</span>') : '';
      return `<div class="seat ${p} ${turn ? 'turn' : ''} ${c <= 2 && v.phase === 'play' ? 'low' : ''}" data-s="${i}"><div class="av"><img src="${pic(s.z)}" alt=""><svg class="tm" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"></circle></svg>${role}${v.la && v.la[i] && v.phase === 'play' ? '<span class="role lastb">Last</span>' : ''}</div><div class="nm"><b>${esc(s.name)}${i === v.you ? '（你）' : ''}</b>${st ? `<small>${st}</small>` : ''}</div>${i !== v.you ? `<div class="cnt">${backHTML('mini')}<span class="${pop[i] ? 'pop' : ''}">${+c | 0}</span></div>` : ''}</div>`;
    }).join('');
  }
  // 丟到桌子中間的牌：從出牌的人那個方向丟過來，位置和角度亂一點（同一手每次畫都一樣，不會跳）
  function toss(s, ks, c, i, past = false) {
    const wide = !!(view && view.pile);   // 整局的牌都留著，左右丟開一點才看得到
    let x = (i * 2654435761) >>> 0; const r = () => { x ^= x << 13; x >>>= 0; x ^= x >> 17; x ^= x << 5; x >>>= 0; return x / 4294967296 - 0.5; };
    const p = pos(s), dir = { me: [0, 1], top: [0, -1], left: [-1, 0], right: [1, 0] }[p];
    return { s, ks, c, i, past, x: dir[0] * (wide ? 0.1 : 0.07) + r() * (wide ? 0.24 : 0.12), y: dir[1] * 0.06 + r() * 0.08, rot: r() * 44 };
  }
  function rebuildTrick(v) { trick = []; if (!v.last) return; for (let k = 1; k <= v.n; k++) { const s = (v.last.s + k) % v.n, x = v.tr[s]; if (Array.isArray(x)) trick.push(toss(s, x, s === v.last.s ? v.last.c : null, v.step * 7 + s)); } }
  function sweep() { if (!trick.length) return; const old = $('piles').querySelector('.heap'); if (old) { old.classList.add('gone'); old.classList.remove('heap'); setTimeout(() => old.remove(), 500); } trick = []; }
  // 每家這一輪的「Pass」（鬥地主叫分時是「幾分／不叫」）擺在自己座位前面；出的牌丟在桌子中間
  function piles(evs) {
    const v = view, fresh = new Set((evs || []).filter(e => e.t === 'play').map(e => e.s));
    const tags = v.seats.map((s, i) => {
      const x = v.tr[i], p = pos(i); let inner = '';
      if (x === 'pass') inner = '<span class="ps">Pass</span>';
      else if (DD && v.phase === 'bid' && v.bids[i] != null) inner = `<span class="ps bid">${v.bids[i] ? v.bids[i] + ' 分' : '不叫'}</span>`;
      return inner ? `<div class="pile ${p}" data-s="${i}">${inner}</div>` : '';
    }).join('');
    const n = trick.length, heap = trick.map((t, j) => `<div class="toss ${t.past ? 'past' : j === n - 1 ? 'lead' : 'old'} ${fresh.has(t.s) && j === n - 1 ? 'fresh' : ''}" style="--x:${(t.x * 100).toFixed(1)}vw;--y:${(t.y * 100).toFixed(1)}vh;--r:${t.rot.toFixed(1)}deg;z-index:${j + 1}"><div class="cards">${t.ks.map((k, m) => cardHTML(k, '', `style="--j:${m}"`)).join('')}</div>${j === n - 1 && t.c && !t.past ? `<span class="cn">${esc(t.s === v.you ? '你' : v.seats[t.s].name)}・${esc(comboText(t.c))}</span>` : ''}</div>`).join('');
    const gone = [...$('piles').querySelectorAll('.gone')];
    $('piles').innerHTML = tags + `<div class="heap">${heap}</div>`; gone.forEach(g => $('piles').append(g));
  }
  // 鬥地主：底牌和倍數；大老二：第一手提示
  function info() {
    const v = view, el = $('info');
    if (DD) { el.innerHTML = v.bottom ? `<div class="bot"><span>底牌</span>${v.bottom.map(k => cardHTML(k, 'mini')).join('')}</div><div class="mul"><span>倍數</span><b>×${v.mult}</b>${v.bombs ? `<small>炸彈 ${v.bombs} 個</small>` : ''}</div>` : `<div class="bot wait"><span>底牌</span>${backHTML('mini')}${backHTML('mini')}${backHTML('mini')}</div><div class="mul"><span>叫分</span><b>${v.bid || '—'}</b></div>`; }
    else el.innerHTML = v.cfg.flush ? '<div class="rule">同花算牌型</div>' : '';
  }

  // ---------- 手牌：點選、滑過多選 ----------
  function sorted(h) { const a = [...h]; return BT && pref.sort === 'suit' ? a.sort((x, y) => S(x) - S(y) || x - y) : a.sort((x, y) => x - y); }
  function hand(mode = '') {
    const v = view, el = $('hand'), h = sorted(v.hand), n = h.length, hw = parseFloat(stage.style.getPropertyValue('--hw')) || 60;
    // 傘形（扇形）排列：每張牌的底邊中點排在一個大圓弧上，中間高、兩邊低，角度跟著圓弧轉
    const short = stage.classList.contains('short'), rad = Math.PI / 180;
    const th = n > 1 ? Math.min(short ? 11 : stage.classList.contains('ls') ? 16 : 20, (n - 1) * (short ? 1.2 : 2.2)) * rad : 0;   // 最邊邊那張的角度
    const edge = hw * 0.5 * Math.cos(th) + hw * 1.64 * Math.sin(th);                          // 邊邊的牌轉了以後（含選起來彈高）往外凸多少
    const half = Math.min((W - 16) / 2 - edge, (n - 1) * hw * 0.31), rr = th ? half / Math.sin(th) : 0;
    const base = hw * 0.5 * Math.sin(th), sag = rr * (1 - Math.cos(th)) + base;               // 中間比兩邊高多少；按鈕跟著往上讓
    stage.style.setProperty('--sag', sag.toFixed(1) + 'px');
    const my = v.phase === 'play' && v.turn === v.you;
    const fan = i => { const t = n > 1 ? th * (2 * i / (n - 1) - 1) : 0; return `left:${(W / 2 + rr * Math.sin(t) - hw / 2).toFixed(1)}px;bottom:${(sag - rr * (1 - Math.cos(t))).toFixed(1)}px;--a:${(t / rad).toFixed(2)}deg`; };
    el.innerHTML = h.map((k, i) => cardHTML(k, `${sel.has(k) ? 'sel' : ''} ${mode === 'deal' ? 'deal' : ''} ${my ? '' : 'idle'}`, `data-k="${k}" style="${fan(i)};z-index:${i + 1};animation-delay:${mode === 'deal' ? i * 40 : 0}ms" role="button" tabindex="0" aria-pressed="${sel.has(k)}" aria-label="${cardName(k)}"`)).join('');
  }
  const sw = { on: false, add: true, seen: new Set() };
  $('hand').addEventListener('pointerdown', e => {
    const c = e.target.closest('.cd'); if (!c || !view || e.button > 0) return; const k = +c.dataset.k;
    sw.on = true; sw.add = !sel.has(k); sw.seen = new Set([k]); toggle(k, sw.add); try { $('hand').setPointerCapture(e.pointerId); } catch { /* 不支援 */ }
  });
  $('hand').addEventListener('pointermove', e => {
    if (!sw.on) return; const el = document.elementFromPoint(e.clientX, e.clientY), c = el && el.closest('#hand .cd'); if (!c) return; const k = +c.dataset.k;
    if (!sw.seen.has(k)) { sw.seen.add(k); toggle(k, sw.add); }
  });
  const swEnd = () => { sw.on = false; }; $('hand').addEventListener('pointerup', swEnd); $('hand').addEventListener('pointercancel', swEnd);
  $('hand').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { const c = e.target.closest('.cd'); if (c) { e.preventDefault(); toggle(+c.dataset.k, !sel.has(+c.dataset.k)); } } };
  function toggle(k, on) { if (on) sel.add(k); else sel.delete(k); A.play('sel'); const c = document.querySelector(`#hand .cd[data-k="${k}"]`); if (c) { c.classList.toggle('sel', on); c.setAttribute('aria-pressed', on); } status(); }
  function setSel(ks) { sel = new Set(ks); hand(); status(); }
  function hint() {
    const v = view; if (!v || v.phase !== 'play' || v.turn !== v.you) return;
    const ms = BT ? G.moves(v.hand, v.last && v.last.c, v.opening, v.cfg.flush) : G.moves(v.hand, v.last && v.last.c);
    if (!ms.length) { tip('沒有壓得過的牌，按「Pass」'); A.play('no'); return; }
    // 由小到大：張數多的自由出牌型排前面，跟牌則照大小
    const key = stepKey(); if (hintKey !== key) { hintKey = key; hintI = -1; }
    const list = ms.sort((a, b) => (v.last ? (G.isBomb(a.c) - G.isBomb(b.c)) || a.c.key - b.c.key : (G.isBomb(a.c) - G.isBomb(b.c)) || a.c.key - b.c.key || b.ks.length - a.ks.length));
    hintI = (hintI + 1) % list.length; setSel(list[hintI].ks); tip();
  }
  function playSel() {
    const v = view; if (!v || v.phase !== 'play') return;
    if (v.turn !== v.you) { tip(`還沒輪到你，現在是 ${v.seats[v.turn].name}`); A.play('no'); return; }
    const ks = [...sel], why = G.whyNot(v, v.you, ks);
    if (why) { tip(why); A.play('no'); shake(); return; }
    if (sent === stepKey()) return; sent = stepKey(); sel = new Set(); tip(); send({ a: 'play', ks, step: v.step });
  }
  function pass() { const v = view; if (!v || !v.opt || !v.opt.pass || sent === stepKey()) return; sent = stepKey(); sel = new Set(); tip(); hand(); send({ a: 'pass', step: v.step }); }
  function bid(x) { const v = view; if (!v || !v.opt || !v.opt.bid || sent === stepKey()) return; sent = stepKey(); send({ a: 'bid', v: x, step: v.step }); }
  function shake() { const h = $('hand'); h.classList.remove('shk'); void h.offsetWidth; h.classList.add('shk'); }
  let tipT = 0; function tip(t) { clearTimeout(tipT); const e = $('tip'); if (!t) { e.hidden = true; return; } e.textContent = t; e.hidden = false; tipT = setTimeout(() => { e.hidden = true; }, 3400); }

  // ---------- 狀態列、按鈕、計時 ----------
  function status() {
    const v = view, s = $('say'), b = $('acts'), my = v.turn === v.you;
    const role = DD && v.lord != null ? (v.lord === v.you ? '<span class="role lord">你是地主</span>' : '<span class="role farm">你是農民</span>') : '';
    if (v.phase === 'over') { s.textContent = '牌局結束'; b.innerHTML = ''; return; }
    if (v.phase === 'bid') {
      if (my) { s.innerHTML = `<b>輪到你叫分</b>${v.bid ? `（目前 ${v.bid} 分）` : ''}：手上有大小王、2、炸彈就叫高一點`; b.innerHTML = v.opt.bid.map(x => `<button class="btn ${x ? 'pri' : ''}" data-bid="${x}" type="button">${x ? x + ' 分' : '不叫'}</button>`).join(''); all('[data-bid]', b).forEach(e => { e.onclick = () => bid(+e.dataset.bid); }); }
      else { s.textContent = `${v.seats[v.turn].name} 想要叫幾分…`; b.innerHTML = ''; }
    } else {
      // 按鈕固定四顆、位置不變；還沒輪到時變淡（可以先選好牌）。選牌時狀態列馬上說是什麼牌型、能不能出
      const ks = [...sel], c = ks.length ? G.combo(ks, v.cfg.flush) : null, why = my && ks.length ? G.whyNot(v, v.you, ks) : '';
      // 大老二：出完這手只剩最後一手（一張或一組），「出牌」就換成「拉」，一定要按「拉」才出得去
      const rest = v.hand.filter(k => !sel.has(k)), pull = !!G.isLast && my && !!c && !why && rest.length > 0 && G.isLast(rest, v.cfg.flush);
      let txt;
      if (pull) txt = `<b>剩最後一手（${rest.length} 張）</b>：要按「拉」`;
      else if (ks.length && my) txt = why ? `<em class="no">${esc(why)}</em>` : `<em class="ok">${esc(comboText(c))}</em>可以出`;
      else if (ks.length) txt = `${c ? `<em>${esc(comboText(c))}</em>` : ''}等 ${esc(v.seats[v.turn].name)} 出牌`;
      else if (my) txt = v.last ? `<b>輪到你</b>：壓過${esc(v.seats[v.last.s].name)}的${esc(comboText(v.last.c))}` : BT && v.opening ? '<b>你先出</b>：要含梅花 3' : '<b>自由出牌</b>';
      else txt = `${esc(v.seats[v.turn].name)} 想牌中…`;
      s.innerHTML = role + txt;
      if (!$('bPlay')) {
        b.innerHTML = `<button class="btn ton pass" id="bPass" type="button">Pass</button><button class="btn ton" id="bHint" type="button">提示</button><button class="btn ton rnd" id="bClr" type="button" aria-label="重選" title="重選"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg></button><button class="btn pri big" id="bPlay" type="button"></button>`;
        $('bPass').onclick = pass; $('bHint').onclick = hint; $('bPlay').onclick = playSel; $('bClr').onclick = () => setSel([]);
      }
      b.classList.toggle('wait', !my);
      $('bPass').disabled = !my || !v.opt || !v.opt.pass; $('bHint').disabled = !my; $('bClr').disabled = !ks.length;
      const pb = $('bPlay'), lab = pull ? '拉！' : ks.length ? `出牌 ${ks.length} 張` : '出牌'; pb.disabled = !my || !ks.length; pb.classList.toggle('pull', pull); pb.classList.toggle('bad', !!why); if (pb.textContent !== lab) pb.textContent = lab;
    }
    const me = v.seats[v.you]; $('bAuto').textContent = me && me.auto ? '取消託管' : '託管'; $('bAuto').classList.toggle('on', !!(me && me.auto));
    $('bSort').hidden = !BT;
  }
  function frame() {
    requestAnimationFrame(frame); if (!view || (view.phase !== 'play' && view.phase !== 'bid')) { $('timebar').style.transform = 'scaleX(0)'; return; }
    const left = deadline ? Math.max(0, deadline - performance.now()) : 0, f = deadline ? left / total : 0;
    $('timebar').style.transform = `scaleX(${f})`; $('timebar').classList.toggle('low', left < 5000);
    const se = seatEl(view.turn), c = se && se.querySelector('.tm circle'); if (c) c.style.strokeDashoffset = (113 * (1 - (deadline ? f : 1))).toFixed(1);
    if (view.turn === view.you && deadline) { const sec = Math.ceil(left / 1000); if (sec <= 5 && sec > 0 && sec !== ticked) { ticked = sec; A.play('tick'); } }
  }
  requestAnimationFrame(frame);
  $('bMenu').onclick = gameMenu;
  $('bAuto').onclick = () => { const me = view && view.seats[view.you]; if (me) send({ a: 'auto', on: !me.auto }); };
  $('bSnd').onclick = () => { pref.snd.music = !pref.snd.music; Object.assign(A.set, pref.snd); A.init(); A.music(); save(); sndBtn(); };
  $('bSort').onclick = () => { pref.sort = pref.sort === 'suit' ? 'rank' : 'suit'; save(); sortBtn(); if (view) hand(); };
  const sndBtn = () => { $('bSnd').textContent = pref.snd.music ? '♪ 音樂開' : '♪ 音樂關'; }; sndBtn();
  const sortBtn = () => { $('bSort').textContent = pref.sort === 'suit' ? '依花色' : '依點數'; }; sortBtn();
  addEventListener('keydown', e => { if (!inGame || !view || !$('dlg').hidden || e.target.matches('input')) return; if (e.key === 'Enter' && sel.size) playSel(); else if (e.key === 'h') hint(); else if (e.key === 'p' || e.key === 'Escape') pass(); });

  // ---------- 結算 ----------
  function result() {
    const v = view; if (!v || v.phase !== 'over') return; const el = $('result'), w = v.winner, isHost = !room || room.isHost;
    let won, head, sub;
    if (DD) { const lordWin = w === v.lord; won = (v.you === v.lord) === lordWin; head = lordWin ? '地主勝利' : '農民勝利'; sub = `${v.spring === 1 ? '春天！' : v.spring === 2 ? '反春！' : ''}底分 ${v.bid}${v.bombs ? ` × 炸彈 ${2 ** v.bombs}` : ''}${v.spring ? ' × 2' : ''} ＝ <b>${v.total} 倍</b>`; }
    else { won = w === v.you; head = won ? '你先出完了！' : `${esc(v.seats[w].name)} 先出完`; sub = '沒出完的人照剩下張數扣分；剩 10 張以上 ×2、一張沒出 ×3'; }
    try { club.end({ mode: room ? 'online' : 'ai', np: NP, humans: v.seats.filter(s => !s.ai).length, won, level: v.cfg.level, result: won ? 'win' : 'lose', pts: v.pts[v.you] }, v.gid); } catch (e) { console.warn(e); }
    const rows = v.order.map(i => `<div class="${(DD ? (i === v.lord) === (w === v.lord) : i === w) ? 'w' : ''}"><img src="${pic(v.seats[i].z, (DD ? (i === v.lord) === (w === v.lord) : i === w))}" alt=""><span class="nm">${esc(v.seats[i].name)}${i === v.you ? '（你）' : ''}${DD ? `<small>${i === v.lord ? '地主' : '農民'}</small>` : ''}</span><span class="cs">${v.hands[i].length ? v.hands[i].map(k => cardHTML(k, 'mini')).join('') : '<b>出完了！</b>'}</span><span class="sc ${v.pts[i] > 0 ? 'up' : v.pts[i] < 0 ? 'dn' : ''}">${v.pts[i] > 0 ? '+' : ''}${v.pts[i]}</span></div>`).join('');
    el.innerHTML = `<canvas id="conf"></canvas><div class="rc ${won ? 'win' : 'lose'}"><div class="tag">${won ? '贏了' : '輸了'}</div><h2>${head}</h2><p class="sub">${sub}</p><div class="rk">${rows}</div><div class="bts">${isHost ? '<button class="btn pri" id="rA" type="button">再來一局</button>' : '<b class="wait">等房主開下一局…</b>'}${room && isHost ? '<button class="btn" id="rL" type="button">回房間改設定</button>' : ''}<button class="btn" id="rQ" type="button">${room ? '離開房間' : '回首頁'}</button></div></div>`;
    el.hidden = false; A.play(won ? 'win' : 'lose'); if (won) confetti($('conf'));
    bindResult(v);
  }
  function resultButtons() {
    const b = $('result').querySelector('.bts'); if (!b || !view) return; const isHost = !room || room.isHost; if (isHost === !!$('rA')) return;
    b.innerHTML = `${isHost ? '<button class="btn pri" id="rA" type="button">再來一局</button>' : '<b class="wait">等房主開下一局…</b>'}${room && isHost ? '<button class="btn" id="rL" type="button">回房間改設定</button>' : ''}<button class="btn" id="rQ" type="button">${room ? '離開房間' : '回首頁'}</button>`;
    bindResult(view);
  }
  function bindResult(v) {
    if ($('rA')) $('rA').onclick = () => { if (room) { $('rA').disabled = true; room.start(fillSeats).catch(e => toast(errMsg(e))); } else solo(v.cfg); };
    if ($('rL')) $('rL').onclick = () => room.backToLobby(); $('rQ').onclick = () => { if (!room) store.del('solo'); quit(); };
  }
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)');
  function confetti(cv) {
    if (REDUCE.matches) return; const ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
    const C = ['#ffcf4a', '#c8322b', '#4dc3ff', '#7dff8a', '#fbf4e2'], ps = [];
    for (let i = 0; i < 180; i++) { const a = Math.random() * Math.PI * 2, sp = 4 + Math.random() * 9; ps.push({ x: W / 2, y: H * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 6, r: 4 + Math.random() * 6, c: C[i % C.length], rot: Math.random() * 6, vr: Math.random() * 0.3 - 0.15 }); }
    let t0 = performance.now();
    const step = now => { if (!cv.isConnected || !ps.length) return; const dt = Math.min(2, (now - t0) / 16.7); t0 = now; ctx.clearRect(0, 0, W, H);
      for (const p of ps) { p.vy += 0.22 * dt; p.vx *= 0.99; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore(); }
      for (let i = ps.length - 1; i >= 0; i--) if (ps[i].y > H + 40) ps.splice(i, 1); requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // ---------- 首頁 ----------
  const seg = (k, opts, cur) => `<div class="seg" data-seg="${k}">${opts.map(([val, l]) => `<button type="button" data-v='${JSON.stringify(val)}' class="${val === cur ? 'on' : ''}" aria-pressed="${val === cur}">${l}</button>`).join('')}</div>`;
  function bindSeg(el, f) { all('[data-seg]', el).forEach(s => all('button', s).forEach(b => { b.onclick = () => { all('button', s).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); f(s.dataset.seg, JSON.parse(b.dataset.v)); }; })); }
  const extra = c => (BT ? `<div class="row"><label>同花</label>${seg('flush', [[false, '不算（台灣）'], [true, '算牌型']], !!c.flush)}</div>` : '');
  const zodHTML = () => `<div class="zs">${ZOD.map(([k, nm]) => `<button type="button" data-z="${k}" class="${k === pref.z ? 'on' : ''}" aria-pressed="${k === pref.z}"><img src="${pic(k)}" alt="" loading="lazy">${nm}</button>`).join('')}</div>`;
  function bindZod(el) { all('[data-z]', el).forEach(b => { b.onclick = () => { pref.z = b.dataset.z; save(); all('[data-z]', el).forEach(x => x.classList.toggle('on', x === b)); if (room) room.setMe({ z: pref.z }); }; }); }
  function home() {
    inGame = false; const m = $('menu'), s = store.get('solo', null), old = validSolo(s) && s.phase !== 'over', last = store.get('last', null), c = pref.solo; m.hidden = false;
    m.innerHTML = `<div class="home"><a class="homeback" href="../" aria-label="回桌遊俱樂部">←<span> 回桌遊俱樂部</span></a>
    <header class="sign"><h1>${esc(title)}</h1><p>${GM.summary}</p></header>
    <section class="play">${last ? `<button class="btn online" id="gBack" type="button">回到房間 ${esc(last.code)}</button>` : ''}
    <div class="panel"><h3>跟 ${NP - 1} 位電腦玩</h3><div class="row"><label>電腦</label>${seg('level', LV, c.level)}</div><div class="row"><label>出牌秒數</label>${seg('timer', [[0, '不限'], ...TIMERS], c.timer)}</div>${extra(c)}<button class="btn pri go" id="gSolo" type="button">開始玩</button>${old ? '<button class="btn cont" id="gCont" type="button">繼續上次</button>' : ''}</div>
    <button class="btn room online" id="gOn" type="button">建立房間<small>跟朋友線上玩，${NP} 人一桌，不夠的由電腦補上</small></button></section>
    <section class="play"><div class="panel"><h3>你的角色</h3>${zodHTML()}<span class="fl">暱稱</span><input type="text" id="hNick" maxlength="12" value="${esc(nick)}"></div>
    <div class="links"><button id="gRule" type="button">怎麼玩</button><button id="gSet" type="button">設定</button></div></section><div class="ver">${esc(VERSION)}</div></div>`;
    bindZod(m); bindSeg(m, (k, val) => { c[k] = val; save(); });
    $('hNick').onchange = () => { const val = $('hNick').value.trim().slice(0, 12); if (val) { nick = val; store.set('nick', val); } };
    $('gSolo').onclick = () => solo(c); if ($('gCont')) $('gCont').onclick = () => solo(null); $('gOn').onclick = () => online(); if ($('gBack')) $('gBack').onclick = () => doJoin(last.code, last.pw);
    $('gRule').onclick = rules; $('gSet').onclick = settings;
  }

  // ---------- 對話框 ----------
  let screenNow = '';
  function dlg(html, wide) { $('dlg').innerHTML = `<div class="card ${wide ? 'wide' : ''}" role="dialog">${html}</div>`; $('dlg').hidden = false; const c = $('dlg').querySelector('[data-close]'); if (c) c.onclick = closeDlg; }
  function closeDlg() { $('dlg').hidden = true; $('dlg').innerHTML = ''; screenNow = ''; lobby.html = ''; if (room && room.meta && room.meta.status === 'lobby' && !inGame) lobby(); }
  const OK = '<div class="bts"><button class="btn pri" data-close type="button">好</button></div>';
  function settings() {
    const c = (k, t, on) => `<label class="chk"><input type="checkbox" data-c="${k}" ${on ? 'checked' : ''}><span>${t}</span></label>`;
    dlg(`<h2>設定</h2>${c('sfx', '音效', pref.snd.sfx)}${c('music', '背景音樂', pref.snd.music)}<p class="small">電腦鍵盤：Enter 出牌、H 提示、P 是 Pass。</p>${OK}`);
    all('[data-c]', $('dlg')).forEach(i => { i.onchange = () => { pref.snd[i.dataset.c] = i.checked; Object.assign(A.set, pref.snd); A.init(); A.music(); sndBtn(); save(); }; });
  }
  const rules = () => dlg(`<h2>怎麼玩</h2>${GM.rulesHTML}<p><b>操作：</b>點牌選起來（再點一次放下），手指<b>在牌上滑過</b>可以一次選好幾張。按「提示」會幫你挑能出的牌，連按換下一組。選好按「出牌」，壓不過就按「Pass」。</p>${OK}`);
  function gameMenu() {
    dlg(`<h2>${room ? `房間 ${esc(room.code)}` : '選單'}</h2>${room ? `<p>密碼：<b>${esc(pw)}</b></p>` : ''}<div style="display:grid;gap:12px">${room ? '<button class="btn" id="mI" type="button">複製邀請連結</button>' : ''}<button class="btn" id="mR" type="button">怎麼玩</button><button class="btn" id="mS" type="button">設定</button><button class="btn" id="mQ" type="button">${room ? '離開房間' : '回首頁（自動存檔）'}</button><button class="btn pri" data-close type="button">繼續玩</button></div>`);
    if ($('mI')) $('mI').onclick = () => copyInvite(); $('mR').onclick = rules; $('mS').onclick = settings;
    $('mQ').onclick = () => { if (room && view && view.phase !== 'over') { dlg('<h2>離開房間？</h2><p>電腦會接手你的位子。用同一個帳號再進房，可以接回來繼續打。</p><div class="bts"><button class="btn pri" id="lvY" type="button">離開房間</button><button class="btn" data-close type="button">繼續玩</button></div>'); $('lvY').onclick = () => { closeDlg(); quit(); }; } else { closeDlg(); quit(); } };
  }

  // ---------- 線上 ----------
  let T = null;
  async function login(ask) {
    if (LOCAL) return true; const u = await currentUser(); if (u && !u.isAnonymous) return true; if (!ask) return false;
    if (invite) try { sessionStorage.setItem(id + '_invite', JSON.stringify(invite)); } catch { /* 無法存取 */ } return !!(await googleSignIn());
  }
  const trans = async () => T || (T = LOCAL ? await localTransport() : await fbTransport());
  const errMsg = e => ({ 'auth/popup-closed-by-user': '登入視窗被關掉了，請再試一次', 'auth/network-request-failed': '網路連線失敗，請再試一次' }[e && e.code] || (/permission/i.test((e && e.message) || '') ? '沒有權限：房間可能已經關閉' : (e && e.message) || String(e)));
  async function online(code = '', pass = '') {
    const c = pref.room; if (!TIMERS.some(t => t[0] === c.timer)) c.timer = 20;
    dlg(`<h2>跟朋友線上玩</h2><div id="lg"></div><span class="fl">你的暱稱</span><input type="text" id="nk" maxlength="12" value="${esc(nick)}"><div class="two"><section><h3>開新房間</h3><div class="row"><label>出牌秒數</label>${seg('timer', TIMERS, c.timer)}</div><div class="row"><label>補位電腦</label>${seg('level', LV, c.level)}</div>${extra(c)}<span class="fl">房間密碼（4 到 12 字）</span><input type="text" id="pw" maxlength="12" value="${esc(store.get('pw', String(Math.floor(100000 + Math.random() * 900000))))}"><div class="bts"><button class="btn pri" id="mk" type="button">建立房間</button></div></section><section><h3>加入朋友的房間</h3><span class="fl">房號</span><input type="text" id="cd" inputmode="numeric" maxlength="6" placeholder="6 位數字" value="${esc(code)}"><span class="fl">密碼</span><input type="text" id="jp" maxlength="12" value="${esc(pass)}"><div class="bts"><button class="btn pri" id="jn" type="button">加入房間</button></div></section></div><div class="err" id="err"></div><button class="btn" data-close type="button">返回</button>`, true);
    screenNow = 'online'; const err = t => { if ($('err')) $('err').textContent = t; };
    bindSeg($('dlg'), (k, val) => { c[k] = val; save(); });
    const nk = () => { const val = $('nk').value.trim(); if (!val) { err('請先輸入暱稱'); return false; } nick = val; store.set('nick', val); return true; };
    $('mk').onclick = async () => {
      if (!nk()) return; const p = $('pw').value.trim(); if (p.length < 4) return err('密碼至少 4 個字'); $('mk').disabled = true; err('建立中…'); A.init();
      try { if (!(await login(true))) throw new Error('需要先登入 Google'); const t = await trans(); pw = p; store.set('pw', p); bindRoom(await Room.create(t, { name: nick, z: pref.z }, p, { ...c, n: NP })); } catch (e) { console.error(e); err(errMsg(e)); if ($('mk')) $('mk').disabled = false; }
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
    r.on(w => {
      if (room !== r) return;
      if (w === 'closed') { toast('房間已經關閉'); room = null; store.del('last'); closeDlg(); exit(); return; }
      if (w === 'view' && r.view && ((r.meta && r.meta.status === 'playing') || (r.isHost && r.host))) show();
      if (w === 'meta' && r.meta) { if (r.meta.status === 'lobby') { if (inGame) { stopAll(); inGame = false; stage.hidden = true; } lobby(); } else if (r.view && !inGame) show(); if (inGame && view && view.phase === 'over' && !$('result').hidden) resultButtons(); }
      if (w === 'members') { for (const [u, m] of Object.entries(r.members)) { if (u !== r.uid && inGame) { if (prevOn[u] === true && !m.online) toast(`${m.name} 斷線了，電腦先幫他打`); if (prevOn[u] === false && m.online) toast(`${m.name} 回來了`); } prevOn[u] = !!m.online; } if (r.meta && r.meta.status === 'lobby') lobby(); }
      if (w === 'host') toast('原房主離線，已自動接手，牌局繼續'); if (w === 'conn') conn();
    });
    if (r.view && r.meta && r.meta.status === 'playing') show(); else lobby();
  }
  let connT = 0;
  function conn() { clearTimeout(connT); if (!room || room.connected) { if (!$('conn').hidden) toast('已重新連上'); $('conn').hidden = true; return; } connT = setTimeout(() => { if (room && !room.connected) { $('conn').innerHTML = '網路不穩，重新連線中…<br>電腦會先幫你打，連上就還給你'; $('conn').hidden = false; } }, 1500); }
  const link = () => `${location.origin}${location.pathname}${LOCAL ? '?net=local&' : '?'}room=${room.code}#pw=${encodeURIComponent(pw)}`;
  async function copyInvite(share) { const t = `來玩${title}！點連結直接進房：\n${link()}\n（房號 ${room.code}，密碼 ${pw}）`; if (share && navigator.share) { try { await navigator.share({ title, text: t }); } catch { /* 取消 */ } return; } try { await navigator.clipboard.writeText(t); toast('邀請已複製，貼給朋友就能進來'); } catch { toast(`房號 ${room.code}，密碼 ${pw}`, 6000); } }
  function lobby() {
    if (!room || !room.meta || room.meta.status !== 'lobby' || inGame) return; const c = { ...G.DEFAULT_CFG, ...room.meta.cfg }, ms = room.roster(), h = room.isHost; let s = '';
    for (let i = 0; i < NP; i++) { const m = ms[i]; s += m ? `<div><img src="${pic(m.z)}" alt=""><span>${esc(m.name)}${m.uid === room.uid ? '（你）' : ''}<small>${m.uid === room.meta.hostUid ? '房主' : '已入座'}${m.on ? '' : '，暫時離線'}</small></span></div>` : '<div class="no">空位・電腦補上</div>'; }
    const html = `<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-end"><div>房號<div class="code">${esc(room.code)}</div>密碼 <b>${esc(pw)}</b></div><div class="bts" style="margin:0"><button class="btn" id="lC" type="button">複製邀請連結</button>${navigator.share ? '<button class="btn" id="lS" type="button">分享</button>' : ''}</div></div><div class="lob">${s}</div>${h ? `<div class="row"><label>出牌秒數</label>${seg('timer', TIMERS, c.timer)}</div><div class="row"><label>補位電腦</label>${seg('level', LV, c.level)}</div>${extra(c)}` : `<p>每手 ${+c.timer | 0} 秒，補位電腦${esc(LEVELS[c.level] || '')}${BT ? `，同花${c.flush ? '算' : '不算'}牌型` : ''}。</p>`}<details><summary>換角色</summary>${zodHTML()}</details><div class="bts">${h ? `<button class="btn pri" id="lG" type="button">開始玩${ms.length < NP ? `（${NP - ms.length} 位電腦）` : ''}</button>` : '<b style="align-self:center">等房主開始…</b>'}<button class="btn" id="lL" type="button">離開房間</button></div>`;
    if (lobby.html === html && screenNow === 'lobby') return; const open = screenNow === 'lobby' && $('dlg').querySelector('details[open]'), top = $('dlg').scrollTop; dlg(html, true); lobby.html = html; screenNow = 'lobby'; if (open) $('dlg').querySelector('details').open = true; $('dlg').scrollTop = top;
    bindZod($('dlg')); $('lC').onclick = () => copyInvite(); if ($('lS')) $('lS').onclick = () => copyInvite(true); $('lL').onclick = () => quit();
    bindSeg($('dlg'), (k, val) => { room.setCfg({ ...c, [k]: val }); });
    if ($('lG')) $('lG').onclick = () => { $('lG').disabled = true; A.init(); room.start(fillSeats).catch(e => { toast(errMsg(e)); lobby.html = ''; lobby(); }); };
  }
  addEventListener('pagehide', () => { if (room) room.bye(); });

  home();
  (async () => {
    if (invite) { const i = invite; if (i.pw && await doJoin(i.code, i.pw, true)) return; if (screenNow !== 'online') online(i.code, i.pw); return; }
    const last = store.get('last', null); if (last) try { if (await login(false)) { if (await Room.alive(await trans(), last.code)) { if (!(await doJoin(last.code, last.pw, true))) { closeDlg(); home(); } } else { store.del('last'); home(); } } } catch { /* 之後再手動進房 */ }
  })();
  window['__' + id] = { get view() { return view; }, get room() { return room; }, get host() { return host; }, pref, solo, layout, hint, playSel, pass, bid, setSel };
}
