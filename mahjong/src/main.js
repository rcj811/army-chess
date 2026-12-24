// 生肖麻將：畫面與流程
import { Table, TILES, CLOTH, HP, isFl, tileUrl } from './scene.js';
import { ZODIAC, Z, EL, portraits } from './zodiac.js';
import { Host } from './host.js';
import { MjRoom } from './room.js';
import { fbTransport, localTransport } from './transport.js';
import { currentUser, googleSignIn } from '../../src/net.js';
import { TABLE } from './score.js';
import { waitsOf } from './hand.js';
import { NAMES, WIND, inSet } from './tiles.js';
import { LEVELS, aiAct } from './ai.js';
import { yourTurn } from '../../shared/your-turn.js';
import { DEFAULT_CFG } from './game.js';
import * as A from './audio.js';
import { Cine } from './cine.js';
import { joinClub } from '../../shared/club-gate-game.js';

const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev';
// 桌遊俱樂部：來客數限制、對局紀錄、意見回饋、錯誤回報（後台看得到）
const club = joinClub('mahjong', VERSION, { back: '../' });
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = { get(k, d) { try { const v = localStorage.getItem('mj_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem('mj_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } }, del(k) { try { localStorage.removeItem('mj_' + k); } catch { /* 無痕 */ } } };
const params = new URLSearchParams(location.search), LOCAL = params.get('net') === 'local';
function toast(t, ms = 2600) { const e = document.createElement('div'); e.textContent = t; $('toasts').appendChild(e); setTimeout(() => e.remove(), ms); }

// ---------- 大廳帶來的暱稱、邀請連結 ----------
// 登入跟桌遊俱樂部同一個網站，大廳登入過這裡就是登入狀態；網址裡不帶任何憑證
let invite = null, nick = store.get('nick', '');
try { const c = JSON.parse(localStorage.getItem('club_nick') || 'null'); if (c) nick = c; } catch { /* 沒有 */ }
{
  const m = location.hash.match(/club=([\w-]+)/);
  if (m) try { let b = m[1].replace(/-/g, '+').replace(/_/g, '/'); b += '==='.slice((b.length + 3) % 4); const d = JSON.parse(decodeURIComponent(escape(atob(b)))); if (d.n) nick = String(d.n).slice(0, 12); } catch { /* 格式不對 */ }
  const p = location.hash.match(/(?:^#|&)pw=([^&]*)/), code = params.get('room'); if (code) invite = { code, pw: p ? decodeURIComponent(p[1]) : '' };
  if (!invite) try { invite = JSON.parse(sessionStorage.getItem('mj_invite') || 'null'); sessionStorage.removeItem('mj_invite'); } catch { /* 無法存取 */ }
  if (m || p || code) { const q = new URLSearchParams(location.search); q.delete('room'); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); }
}
if (!nick) nick = '玩家' + Math.floor(100 + Math.random() * 900);
store.set('nick', nick);

const pref = { z: ZODIAC[Math.floor(Math.random() * 12)].k, tiles: 'classic', cloth: 'green', solo: { n: 4, rounds: 1, level: 'normal' }, room: { ...DEFAULT_CFG }, snd: { sfx: true, voice: true, names: true, music: true }, one: false, big: true, peek: true, ...store.get('pref', {}) };
const save = () => store.set('pref', pref); Object.assign(A.set, pref.snd); save();

// ---------- 場景 ----------
const PIC = portraits(320), tb = new Table($('cv')), stage = $('stage'); let rot = false, inGame = false;
// 判斷是不是手機：觸控為主、螢幕短邊小於 600
const PHONE = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;
// 手機第一次點畫面就全螢幕並鎖定橫向（Android 可以；iPhone 不支援就維持把畫面轉成橫的）
if (PHONE) addEventListener('pointerdown', () => goFull(), { once: true, capture: true });
const root = document.documentElement.style;
function skin() { tb.skin(pref.tiles).catch(() => toast('牌面載入失敗，請檢查網路')); tb.cloth(pref.cloth); root.setProperty('--atlas', `url("${tileUrl(pref.tiles)}")`); root.setProperty('--back', TILES[pref.tiles].back); }
function layout() {
  const W = innerWidth, H = innerHeight; rot = inGame && H > W * 1.05; /* 牌局中直拿：牌桌轉成橫的（大廳維持直式比較好讀） */ const w = rot ? H : W, h = rot ? W : H;
  stage.style.width = w + 'px'; stage.style.height = h + 'px'; stage.style.transform = rot ? `translateX(${W}px) rotate(90deg)` : '';
  stage.style.setProperty('--s', Math.max(0.8, Math.min(1.65, Math.min(w / 1110, h / 580)))); tb.size(w, h); sizeHand();
  if (view) plates();
}
function sizeHand() { tb.size(tb.w, tb.h); stage.style.setProperty('--hh', Math.round(tb.h - tb.hp(0, 0.95).y) + 'px'); }
const pt = e => (rot ? { x: e.clientY, y: innerWidth - e.clientX } : { x: e.clientX, y: e.clientY });
// ---------- 胡牌大特效 ----------
let afterCine = null;
const cine = new Cine($('fx'), { shake: k => { tb.shake = Math.max(tb.shake, k); }, boom: f => tb.blast(f), sound: (n, o) => A.playBig(n, o), frame: () => { tb.frame(); return $('cv'); }, atlas: () => (tb.tex[pref.tiles] ? tb.tex[pref.tiles].image : null), zap: () => { if (cine.from != null) tb.act(cine.from, 'lose', 6); }, done: () => { const f = afterCine; afterCine = null; if (f) f(); } });
$('fx').addEventListener('pointerdown', e => { e.stopPropagation(); if (cine.t > 0.3) cine.stop(); }); // 點一下跳過
function celebrate(text, self) {
  if (!view || cine.on || !pref.big) return; const r = view.result, w = r && r.wins[0]; if (!w) return; cine.from = w.from >= 0 ? w.from : null;
  const names = r.wins.map(x => view.seats[x.s].name).join('、'), tai = Math.max(...r.wins.flatMap(x => x.pay.map(p => p.tai)));
  cine.play({ text, self, el: Z[z(w.s)].el, name: names, tai, pic: PIC[z(w.s)], target: w.from >= 0 ? (w.from === view.you ? { x: tb.w / 2, y: tb.h * 0.8 } : tb.headPos(w.from)) : null, w: tb.w, h: tb.h }); A.duck(cine.len);
}
addEventListener('resize', () => { layout(); if (cine.on) cine.size(tb.w, tb.h); }); if (window.visualViewport) visualViewport.addEventListener('resize', layout);
const tile = (k, c = '', u = '') => (k < 0 ? `<i class="t bk ${c}"></i>` : `<i class="t ${c}" style="background-position:${(k % 8) / 7 * 100}% ${Math.floor(k / 8) / 5 * 100}%" title="${NAMES[k]}">${u}</i>`);

// ---------- 牌局來源：單機 host 或線上 room ----------
let host = null, room = null, pw = '', view = null, lastEv = 0, sel = null, hov = -1, tingMode = false, predicted = null, deadline = 0, turnEnd = 0, skip = false, shownEnd = '', hints = null;
const send = a => { if (room) room.act(a); else if (host) host.action(0, a); };
const me = () => view.you, z = s => view.seats[s].z;
function fillSeats(hs, cfg) {
  const used = new Set(hs.map(h => h.z)), bag = ZODIAC.filter(x => !used.has(x.k)).sort(() => Math.random() - 0.5), s = hs.map(h => ({ ...h }));
  while (s.length < cfg.n) { const b = bag.pop(); s.push({ ai: true, name: b.nick, z: b.k, level: cfg.level }); }
  if (room) s.sort(() => Math.random() - 0.5); return s;
}
function solo(cfg) {
  stopAll(); host = new Host({ send: (st, vs) => { store.set('solo', st); onView(JSON.parse(JSON.stringify(vs.me))); } }); enter();
  if (cfg) host.start({ ...DEFAULT_CFG, ...cfg, timer: 0 }, fillSeats([{ uid: 'me', name: nick, z: pref.z }], cfg)); else { const st = store.get('solo', null); const s = st.seats.find(x => x.uid === 'me'); s.off = false; if (s.auto !== 1) s.auto = 0; s.z = pref.z; s.name = nick; host.load(st); }
}
function stopAll() { stopPeek(); if (host) { host.stop(); host = null; } view = null; lastEv = 0; shownEnd = ''; predicted = null; sel = null; }
function enter() { inGame = true; tb.live = true; $('menu').hidden = true; $('dlg').hidden = true; $('hud').hidden = false; $('sheet').hidden = true; tb.hideHand = false; layout(); A.init(); goFull(); }
function goFull() { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen && matchMedia('(pointer:coarse)').matches) d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {}); }
function exit() { stopPeek(); afterCine = null; cine.stop(); A.setMood('festive'); inGame = false; tb.live = false; view = null; $('hud').hidden = true; $('sheet').hidden = true; $('shout').innerHTML = ''; layout(); home(); }

// ---------- 收到新畫面 ----------
function onView(v) {
  const first = !view || view.gid !== v.gid, newHand = first || view.handNo !== v.handNo;
  const evs = v.ev.filter(e => e.i > (first ? 0 : lastEv)), gap = first || (evs.length && v.ev[0].i > lastEv + 1 && !newHand) || document.hidden;
  const fresh = newHand && evs.some(e => e.t === 'deal') && !v.river.some(r => r.length);
  view = v; lastEv = v.evn ?? (v.ev.length ? v.ev.at(-1).i : lastEv); tingMode = false; hints = null;
  if (newHand) { afterCine = null; cine.stop(); sel = null; predicted = null; $('sheet').hidden = true; A.keepVoices(v.seats.map(s => s.z)); v.seats.forEach(s => A.loadVoice(s.z)); }
  if (predicted && v.step > predicted.step) predicted = { ...predicted, done: true };
  const now = performance.now(); deadline = v.ms ? now + v.ms : 0; turnEnd = v.tms ? now + v.tms : 0;
  tb.hiK = null; tb.show(v, gap && !fresh, { deal: fresh });
  if (peek && peek.key !== v.gid + v.step) stopPeek();
  startPeek(v, !gap && !fresh && evs.some(e => e.t === 'draw' && e.s === v.you));
  hand(fresh ? 'deal' : gap ? 'snap' : evs.some(e => e.t === 'draw' && e.s === v.you) ? 'draw' : '');
  if (!gap || fresh) playEvents(evs, fresh); if (predicted && predicted.done) predicted = null;
  if (passed && canPlay()) { passed = false; guard = performance.now() + 600; } // 剛用打牌代替「過」：連點時不會把下一張也打出去
  plates(); acts(); waitBox(); if (v.phase === 'play') tb.look(v.turn);
  tb.ch.forEach((c, i) => { if (c && c.mood === 'think' && !(v.phase === 'play' && v.turn === i)) c.play('idle'); else if (c && v.phase === 'play' && v.turn === i && c.mood === 'idle' && !v.seats[i].ai) c.play('think', 99); });
  if (v.phase === 'end') { const key = v.gid + v.handNo; if (shownEnd !== key) { shownEnd = key; const open = () => { if (view && view.gid + view.handNo === key && view.phase === 'end') result(); };
    const w = v.result.wins[0]; if (!gap && w && isFl(w)) celebrate(w.list[0][0], w.from < 0); // 八仙過海、七搶一
    if (gap) setTimeout(open, 100); else if (v.result.flow) setTimeout(open, 1300); else if (!pref.big) setTimeout(open, 3000); else { afterCine = open; setTimeout(() => { if (!cine.on && afterCine === open) { afterCine = null; open(); } }, 1500); } } else if (!$('sheet').hidden) result(); }
  if (v.phase === 'over') finalSheet();
}
const pan = s => [0, 0.45, 0, -0.45][tb.rel(s)];
function shout(s, text, cls = '') { const el = EL[Z[z(s)].el], r = tb.rel(s), d = document.createElement('div'), P = [[50, 60], [77, 42], [50, 24], [23, 42]][r]; d.className = 'sh ' + cls; d.textContent = text; d.style.cssText = `left:${cls.includes('big') ? 50 : P[0]}%;top:${cls.includes('big') ? 42 : P[1]}%;--e1:${el.c};--e2:${el.c2}`; $('shout').appendChild(d); setTimeout(() => d.remove(), cls.includes('big') ? 1900 : 950); }
function playEvents(evs, fresh) {
  let t = 0; const at = (ms, f) => (ms ? setTimeout(() => view && f(), ms) : f());
  for (const e of evs) {
    const zz = e.s != null ? z(e.s) : null, el = zz && Z[zz].el, p = e.s != null ? pan(e.s) : 0;
    if (e.t === 'deal') { tb.roll(e.dice); A.play('shuffle-1', { vol: 0.9 }); A.play('shuffle-2', { delay: 0.6 }); for (let i = 0; i < 8; i++) A.play('pair-' + (1 + i % 2), { delay: 1.0 + i * 0.16, vol: 0.5 }); t = 2000; if (view.handNo === 1) view.seats.forEach((s, i) => { if (i !== view.you) setTimeout(() => A.say(s.z, 'hi', { pan: pan(i), vol: 0.9 }), 300 + i * 1500); }); continue; }
    if (e.t === 'hua') { at(t, () => { A.play('flower', { vol: 0.5, pan: p }); if (!fresh) { A.say(zz, 'hua', { pan: p }); tb.burst(e.s, el, false); } shout(e.s, '補花', 'sm'); tb.act(e.s, 'reach', 0.5); }); t += fresh ? 260 : 450; }
    else if (e.t === 'draw') at(t, () => A.play('pick-1', { vol: e.s === view.you ? 0.8 : 0.35, pan: p }));
    else if (e.t === 'discard') { const mine = predicted && e.s === view.you; if (!mine) at(t, () => { A.play('clack', { pan: p, rate: 0.94 + Math.random() * 0.12, delay: 0.15 }); tb.act(e.s, 'reach', 0.5); }); if (!mine) A.say(zz, 't' + e.k, { pan: p, delay: 0.1 + t / 1000 }); }
    else if (e.t === 'ting') at(t, () => { A.play('ting'); A.say(zz, 'ting', { pan: p }); shout(e.s, '聽牌', ''); tb.burst(e.s, el, true); A.play('E_' + el, { vol: 0.8, pan: p }); tb.act(e.s, 'act', 0.7); });
    else if (['chi', 'pon', 'kan'].includes(e.t)) at(t, () => { A.say(zz, e.t, { pan: p }); A.play('slam', { pan: p, delay: 0.16 }); A.play('e_' + el, { pan: p, delay: 0.1, vol: e.t === 'chi' ? 0.45 : 0.8 }); if (e.t === 'kan') { A.play(zz, { pan: p, delay: 0.55, vol: 0.6 }); A.play('E_' + el, { vol: 0.6, delay: 0.1 }); } shout(e.s, { chi: '吃', pon: '碰', kan: '槓' }[e.t]); tb.burst(e.s, el, e.t === 'kan'); tb.act(e.s, 'act', 0.7); });
    else if (e.t === 'hu') {
      at(t, () => {
        const show = pref.big; A.say(zz, e.self ? 'zimo' : 'hu', { pan: p, delay: 0.05 }); tb.act(e.s, 'win', 7); if (e.from == null) view.seats.forEach((_, i) => i !== e.s && tb.act(i, 'lose', 7));
        if (show) { celebrate(e.self ? '自摸' : '胡', !!e.self); A.play(zz, { delay: cine.hit + 0.5, vol: 0.9 }); A.play('win', { delay: cine.hit + 0.35, vol: 0.6 }); }
        else { A.play('E_' + el, { vol: 1 }); A.play(zz, { delay: 1.5, vol: 0.85 }); A.play(e.s === view.you || e.from !== view.you ? 'win' : 'lose', { delay: 0.7, vol: 0.7 }); shout(e.s, e.self ? '自摸' : '胡', 'big'); tb.burst(e.s, el, true); if (e.from != null) tb.act(e.from, 'lose', 5); }
        if (e.from != null) setTimeout(() => view && view.phase === 'end' && A.say(z(e.from), 'lose', { pan: pan(e.from), vol: 0.9 }), show ? 3300 : 2100);
      });
    }
    else if (e.t === 'flow') { A.play('lose', { vol: 0.5 }); shout(view.you, '流局', 'big'); }
  }
  if (view.phase === 'play' && view.turn === view.you && !view.ting[view.you]) A.play('turn', { vol: 0.35, delay: t / 1000 + 0.1 });
  // 輪到你：畫面中間大大的提醒（託管、聽牌自動打的時候不跳）
  const v0 = view, me = v0.seats[v0.you];
  if (me && !me.auto) {
    const o = v0.opt || {};
    if (v0.phase === 'play' && v0.turn === v0.you && !v0.ting[v0.you]) setTimeout(() => { if (view && view.gid + view.step === v0.gid + v0.step) yourTurn({ title: o.zimo ? '可以自摸！' : '該你打牌！', sub: o.zimo ? '要胡就按「自摸」' : '選一張牌打出去', color: o.zimo ? '#c0392b' : '#1f8a55', key: 'mj:' + v0.gid + ':' + v0.step }); }, t + 150);
    else if (v0.phase === 'claim' && (o.hu || o.pon || o.chi || o.kan)) yourTurn({ title: o.hu ? '可以胡！' : '要不要？', sub: o.hu ? '要胡就按「胡」，不要就按「過」' : `可以${[o.chi && '吃', o.pon && '碰', o.kan && '槓'].filter(Boolean).join('、')}，不要就按「過」`, color: o.hu ? '#c0392b' : '#d9480f', key: 'mjc:' + v0.gid + ':' + v0.step });
  }
}

// ---------- 自己的手牌 ----------
function myTiles() {
  const v = view, m = v.you, h = v.hands[m]; if (!Array.isArray(h)) return []; const n = {}, out = []; const key = k => { n[k] = (n[k] || 0) + 1; return `h${k}_${n[k]}`; };
  const dr = v.drawn != null && v.drawn >= 0 && v.turn === m && v.phase === 'play' ? v.drawn : null, end = v.phase === 'end' || v.phase === 'over', win = end && v.result && !v.result.flow && v.result.wins.some(w => w.s === m && !isFl(w)) ? v.result.k : null, ex = dr ?? win;
  const W = h.length * HP + (ex != null ? HP + 0.2 : 0); let x = -W / 2 + HP / 2;
  for (const k of h) { out.push({ key: key(k), k, x }); x += HP; }
  if (ex != null && !peek) out.push({ key: key(ex), k: ex, x: x + 0.2, drawn: true, gold: win != null });
  return out;
}
function hand(mode = '') {
  if (!view) return; if (tb.fitHand(17)) sizeHand(); /* 固定照 17 張的大小，吃碰槓後牌不會變大 */ const l = myTiles(), can = canPlay(), o = view.opt, decl = view.ting[view.you]; if (sel && !l.some(t => t.key === sel)) sel = null;
  l.forEach((t, i) => { t.up = t.key === sel; t.hov = i === hov && can; t.dim = can && ((tingMode && !o.ting.includes(t.k)) || (decl && !t.drawn)); if (hints && hints.a === 'discard' && can && t.k === hints.k && !l.slice(0, i).some(q => q.k === t.k)) t.gold = true; if (mode === 'deal') { t.from = 'deal'; t.delay = t.drawn ? 1.5 : Math.floor(i / 4) * 0.22 + 0.3; } else if (mode === 'draw' && t.drawn) t.from = 'draw'; if (view.claim && view.opt && !view.claim.mine && chiUse && chiUse.includes(t.k)) t.gold = true; });
  tb.showHand(l, mode === 'snap'); const s = l.find(t => t.key === sel), hk = s ? s.k : null; if (tb.hiK !== hk) tb.hilite(hk); tip(s);
}
let chiUse = null;
// ---------- 咪牌：聽牌後每次摸牌先蓋著，慢慢推開 ----------
// 不動手會自己開；用手指（滑鼠）往下推可以自己控制；點一下直接開
let peek = null; const PEEK = 1 / 3, HOLD = 0.5;
// 咪牌方向隨機：由上往下、由下往上、由左往右、由右往左
const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0]], DNAME = ['d', 'u', 'r', 'l'];
const coverAt = (q, p, sh = 0) => { const [dx, dy] = DIRS[q.dir]; return `translate(${dx ? p * 100 * dx : sh}%,${dy ? p * 100 * dy : sh}%)`; };
function startPeek(v, drew) {
  if (peek || !drew || v.phase !== 'play' || v.turn !== v.you || v.drawn == null || v.drawn < 0 || v.seats[v.you].auto) return;
  if (!v.ting[v.you]) return; // 只有報聽之後才咪牌
  const ws = waitsOf(v.hands[v.you], v.melds[v.you].length); if (!ws.length) return;
  if (!pref.peek) { if (v.ting[v.you] && !v.opt.zimo) autoThrow(v, 800); return; }
  const el = $('squeeze'), k = v.drawn; peek = { key: v.gid + v.step, v, k, p: 0, t: 0, drag: null, done: 0, win: !!v.opt.zimo, beat: 0, dir: Math.random() * 4 | 0 }; el.dataset.dir = DNAME[peek.dir];
  el.className = ''; el.hidden = false; el.style.setProperty('--ph', Math.round(tb.h * 0.5) + 'px'); el.querySelector('.face').style.backgroundPosition = `${(k % 8) / 7 * 100}% ${Math.floor(k / 8) / 5 * 100}%`; el.querySelector('.cover').style.transform = '';
  el.querySelector('p').innerHTML = `<small>往下推自己咪，點一下直接開</small>要這張 ${ws.filter(x => inSet(v.n, x)).slice(0, 9).map(x => tile(x)).join('')}`;
}
function stopPeek() { if (!peek) return; peek = null; $('squeeze').hidden = true; }
// 報聽後沒中：自動打出剛摸的牌
function autoThrow(v, ms) { const key = v.gid + v.step; setTimeout(() => { if (view && view.gid + view.step === key && canPlay() && !managed()) { const t = myTiles().find(q => q.drawn); if (t) discard(t); } }, ms); }
// 每一格更新；p 是推開的比例
function peekFrame(dt) {
  const q = peek; if (!q) return; q.t += dt;
  if (q.done) { if (q.t > q.done) { const { v, win } = q; stopPeek(); hand('snap'); acts(); waitBox(); if (!win && v.ting[v.you]) autoThrow(v, 30); } return; }
  // 慢慢開到三分之一停一下，再一口氣全開看牌
  if (q.rush) q.p += dt * 4.5; else if (q.hold == null && !q.drag) q.p += dt * 0.2;
  if (!q.rush && q.hold == null && q.p >= PEEK) { q.hold = q.t; q.p = PEEK; q.drag = null; }
  if (!q.rush && q.hold != null && q.t - q.hold > HOLD) q.rush = true;
  if (!q.rush && q.t - q.beat > 0.42) { q.beat = q.t; A.play('tick', { vol: 0.9, rate: 0.55 }); }
  const sh = q.drag ? 0 : Math.sin(q.t * 31) * 0.25; $('squeeze').querySelector('.cover').style.transform = coverAt(q, Math.min(1.05, q.p), sh);
  if (q.p >= 0.97) openPeek();
}
function openPeek() {
  const q = peek; if (!q || q.done) return; q.drag = null; q.done = q.t + (q.win ? 0.9 : 0.6); $('squeeze').querySelector('.cover').style.transform = coverAt(q, 1.06); $('squeeze').className = q.win ? 'hit' : 'miss';
  $('squeeze').querySelector('p').innerHTML = q.win ? `中了！${NAMES[q.k]}，自摸！` : '不是！'; if (q.win) { A.playBig('slam', { vol: 0.8 }); A.play('win', { vol: 0.6 }); tb.shake = 1; } else A.play('place-2', { vol: 0.8 });
}
$('squeeze').addEventListener('pointerdown', e => { const q = peek; if (!q || q.done) return; const p = pt(e); q.drag = { x: p.x, y: p.y, p: q.p, t: performance.now() }; $('squeeze').setPointerCapture(e.pointerId); });
$('squeeze').addEventListener('pointermove', e => { const q = peek; if (!q || !q.drag || q.done || q.rush || q.hold != null) return; const P = pt(e), [dx, dy] = DIRS[q.dir], d = dx ? (P.x - q.drag.x) * dx : (P.y - q.drag.y) * dy; q.p = Math.max(0, Math.min(1, q.drag.p + d / (tb.h * 0.5))); });
const peekUp = e => { const q = peek; if (!q || !q.drag) return; const d = q.drag; q.drag = null; if (!q.done && !q.rush && Math.hypot(pt(e).x - d.x, pt(e).y - d.y) < 8 && performance.now() - d.t < 350) q.rush = true; };
$('squeeze').addEventListener('pointerup', peekUp); $('squeeze').addEventListener('pointercancel', () => { if (peek) peek.drag = null; });
// 自己按了託管：電腦一直幫你打，直到再按一次
const managed = () => !!view && view.seats[view.you].auto === 1;
// 提示：打開後每一手都會建議（只在自己對電腦練習時有，線上對真人不提供）
function suggest() {
  const v = view, key = v.gid + v.step; if (peek || !pref.hint || room || managed() || !v.opt || predicted || v.ting[v.you] || (v.phase === 'claim' && sent === key)) { if (hints) { hints = null; hand(); } return; }
  if (hints && hints.key === key) { markHint(); return; }
  setTimeout(() => { if (view !== v || !pref.hint || managed()) return; const a = aiAct(v, 'hard'); hints = { ...a, key }; hand(); markHint(); }, 30);
}
function markHint() { if (!hints || !view || view.phase !== 'claim') return; document.querySelectorAll('#acts button').forEach(b => { const a = JSON.parse(b.dataset.a); b.classList.toggle('sug', a.a === hints.a && (a.a !== 'chi' || a.k === hints.k)); }); }
const canPlay = () => !peek && view && view.phase === 'play' && view.turn === view.you && view.opt && !predicted;
const rest = k => { let c = 4; const v = view; for (const x of v.hands[v.you]) if (x === k) c--; if (v.drawn === k) c--; for (const r of v.river) for (const x of r) if (!x.c && x.k === k) c--; for (const ms of v.melds) for (const m of ms) for (const t of m.tiles) if (t === k) c--; return Math.max(0, c); };
const waitHTML = ws => ws.filter(k => inSet(view.n, k)).map(k => { const r = rest(k); return tile(k, r ? '' : 'zero', `<u>${r}</u>`); }).join('');
function tip(s) {
  const el = $('tip'), o = view.opt; let h = '';
  $('wait').querySelectorAll('.rw').forEach(x => x.classList.toggle('on', !!s && +x.dataset.k === s.k));
    if (view.phase === 'claim' && view.opt && !view.opt.hu && !skip && sent !== claimKey()) h = `<div class="msg">要就點${view.opt.chi ? '牌組' : '按鈕'}，不要就按「過」或直接打手牌${hints && hints.key === claimKey() ? `　｜　提示：建議<b style="color:#ffe14a">${{ pass: '過', chi: '吃', pon: '碰', kan: '槓' }[hints.a] || ''}</b>` : ''}</div>`;
  else if (canPlay() && hints) h = hints.a === 'discard' ? `<div>提示：建議打 ${tile(hints.k)}${hints.ting ? ' 並報聽' : ''}</div>` : `<div class="msg">提示：建議${{ ankan: '暗槓', kakan: '加槓', zimo: '自摸' }[hints.a]}</div>`;
  el.innerHTML = h;
}
// 聽牌提示：還沒聽時列出「打哪張→聽哪幾張（各剩幾張）」；聽了之後一直顯示在聽什麼
function waitBox() {
  // 有人報聽、或自己聽牌了：配樂換成緊張的
  { const v = view, h = v.hands[v.you], on = v.phase === 'play' || v.phase === 'claim'; const full = Array.isArray(h) && h.length + v.melds[v.you].length * 3 === 16, me = on && full && waitsOf(h, v.melds[v.you].length).length > 0; tb.myAura(on && v.ting[v.you] ? 1 : me ? 0.6 : 0); if (!on) A.setMood('festive'); else if (v.ting.some(Boolean)) A.setMood('tense'); else if (full) A.setMood(me ? 'tense' : 'festive'); }
  const v = view, m = v.you, h = v.hands[m], el = $('wait'), op = v.melds[m].length, live = v.phase !== 'end' && v.phase !== 'over' && Array.isArray(h); el.className = '';
  const sum = ws => ws.reduce((t, k) => t + (inSet(v.n, k) ? rest(k) : 0), 0);
  if (live && canPlay() && !managed() && !v.ting[m] && v.opt.ting.length && !v.opt.zimo) {
    const all = [...h, ...(v.drawn != null ? [v.drawn] : [])], rows = v.opt.ting.map(k => { const l = all.slice(); l.splice(l.indexOf(k), 1); const ws = waitsOf(l, op); return { k, ws, n: sum(ws) }; }).sort((x, y) => y.n - x.n);
    el.className = 'list'; el.innerHTML = '<div class="hd">可以聽牌了<small style="color:#ffd36b">一定要按「報聽」才能胡牌！報聽後只能打剛摸的牌</small></div>' + rows.map(x => `<div class="rw" data-k="${x.k}">打 ${tile(x.k)}<span>聽</span><span class="ws">${waitHTML(x.ws)}</span><small>剩 ${x.n} 張</small><button type="button" data-k="${x.k}">報聽</button></div>`).join('');
    el.querySelectorAll('button').forEach(b => { b.onclick = () => { if (!canPlay()) return; const k = +b.dataset.k, l = myTiles(), t = l.find(q => q.k === k && q.drawn) || l.find(q => q.k === k); tingMode = true; if (t) discard(t); tingMode = false; }; }); return;
  }
  const ws = live && h.length + op * 3 === 16 && !(canPlay() && !v.ting[m]) ? waitsOf(h, op) : [];
  el.innerHTML = ws.length ? `${v.ting[m] ? '已報聽' : '聽牌<small style="color:#ff9c7a;display:inline">（沒報聽，不能胡）</small>'} <span class="ws">${waitHTML(ws)}</span><small>剩 ${sum(ws)} 張</small>${v.pass && v.phase !== 'end' ? '<small style="color:#ffb08a">過水中：自己再摸一張牌後，才能胡別人的牌</small>' : ''}` : '';
}
function discard(t) {
  if (!canPlay()) return; const v = view, m = v.you, o = v.opt;
  if (v.ting[m] && !t.drawn) return toast('已經報聽，只能打剛摸進來的牌'); if (tingMode && !o.ting.includes(t.k)) return toast('打這張不會聽牌，請選亮著的牌');
  const a = { a: 'discard', k: t.k, step: v.step, ...(t.drawn ? {} : { hand: 1 }), ...(tingMode ? { ting: true } : {}) }; predicted = { step: v.step };
  // 先在自己畫面上打出去，不用等網路
  const p = JSON.parse(JSON.stringify(v)), h = p.hands[m]; if (t.drawn) p.drawn = null; else { h.splice(h.indexOf(t.k), 1); if (p.drawn != null) { h.push(p.drawn); h.sort((x, y) => x - y); p.drawn = null; } }
  p.river[m].push({ k: t.k, t: tingMode ? 1 : 0 }); p.lastDiscard = { s: m, k: t.k }; p.opt = null; sel = null; hov = -1; hints = null; tingMode = false; view = p; tb.hiK = null; tb.show(p); hand(); acts(); waitBox(); A.play('clack', { delay: 0.12 }); A.say(z(m), 't' + t.k, { delay: 0.1, vol: 0.9 });
  const step = v.step; send(a); setTimeout(() => { if (predicted && predicted.step === step && !room && view === p) { predicted = null; } }, 400);
}
let down = null; const cv = $('cv');
cv.addEventListener('pointerdown', e => { if (!view) return; A.init(); $('sayBox').hidden = true; const p = pt(e), i = tb.pick(p.x, p.y); down = { i, ...p, t: e.pointerType, sel }; if (i >= 0) { const t = tb.hl[i]; if (e.pointerType !== 'mouse' && sel !== t.key) { sel = t.key; A.play('tick', { vol: 0.5 }); hand(); } cv.setPointerCapture(e.pointerId); } else if (sel) { sel = null; hand(); } });
cv.addEventListener('pointermove', e => {
  if (!view) return; const p = pt(e), i = tb.pick(p.x, p.y);
  if (!down) { if (e.pointerType === 'mouse' && i !== hov) { hov = i; sel = i >= 0 && tb.hl[i] ? tb.hl[i].key : null; cv.style.cursor = i >= 0 && canPlay() ? 'pointer' : ''; hand(); } return; }
  if (down.t !== 'mouse' && i >= 0 && i !== down.i && Math.abs(p.y - down.y) < 30) { down.i = i; down.sel = null; sel = tb.hl[i].key; hand(); }
});
addEventListener('pointerup', e => {
  if (!down || !view) { down = null; return; } const p = pt(e), d = down; down = null; const t = tb.hl && tb.hl[d.i]; if (!t) return;
  const up = d.y - p.y > 42; // 往上滑＝打出去
  if (d.t === 'mouse' ? tb.pick(p.x, p.y) === d.i || up : up || d.sel === t.key || (pref.one && Math.abs(p.x - d.x) < 12)) { if (managed()) toast('託管中，想自己打請先按「託管」關閉'); else if (canPlay()) { if (e.timeStamp > guard) discard(t); } else passByHand(); }
});
// 可以吃碰時直接打手牌＝不要（過）。能胡的時候不這樣做，免得手滑把胡牌放掉
let sent = '', guard = 0, passed = false;
const claimKey = () => view.gid + view.step;
function passByHand() {
  if (!view || view.phase !== 'claim' || !view.opt || sent === claimKey()) return;
  if (view.opt.hu) return toast('這張可以胡！不想胡請按「過」');
  sent = claimKey(); passed = true; $('acts').innerHTML = ''; $('tip').innerHTML = ''; A.play('tick', { vol: 0.6 }); send({ a: 'pass', step: view.step });
}
cv.addEventListener('contextmenu', e => e.preventDefault());

// ---------- 吃碰槓胡按鈕 ----------
// 提醒：沒報聽，能胡的牌也不能胡
let noTingKey = '';
function noTingTip(v) {
  if (!v || v.phase === 'end' || v.phase === 'over' || v.ting[v.you] || managed()) return; const m = v.you, h = v.hands[m]; if (!Array.isArray(h)) return;
  let k = null; if (v.turn === m && v.opt && v.opt.noTing) k = v.drawn; else if (v.lastDiscard && v.lastDiscard.s !== m && h.length + v.melds[m].length * 3 === 16 && waitsOf(h, v.melds[m].length).includes(v.lastDiscard.k)) k = v.lastDiscard.k;
  if (k == null) return; const key = v.turn === m && v.opt && v.opt.noTing ? v.gid + 'z' + v.step : v.gid + 'd' + v.lastDiscard.s + ':' + v.river[v.lastDiscard.s].length; if (noTingKey === key) return; noTingKey = key; toast(`${NAMES[k]} 可以胡，但你沒按「報聽」不能胡！下次聽牌記得按報聽`);
}
function acts() { if (view) noTingTip(view);
  const el = $('acts'), v = view, o = managed() || peek ? null : v.opt; let h = ''; chiUse = null; const b = (c, t, d) => `<button type="button" class="act a-${c} ${t.length > 1 ? 'two' : ''}" data-a='${JSON.stringify(d)}' aria-label="${t}"><span>${t}</span></button>`;
  if (o && v.phase === 'claim' && !predicted && sent !== v.gid + v.step) {
    if (skip && !o.hu) { send({ a: 'pass', step: v.step }); el.innerHTML = ''; return; }
    if (o.chi) { for (const l of o.chi) h += `<button type="button" class="chi" style="--tw:3em" data-a='${JSON.stringify({ a: 'chi', k: l })}' aria-label="吃 ${[l, l + 1, l + 2].map(k => NAMES[k]).join('、')}"><b>吃</b>${[l, l + 1, l + 2].map(k => tile(k, k === v.claim.k ? 'hi' : '')).join('')}</button>`; }
    if (o.pon) h += b('pon', '碰', { a: 'pon' }); if (o.kan) h += b('kan', '槓', { a: 'kan' }); if (o.hu) h += b('hu', '胡', { a: 'hu' }); h += b('pass', '過', { a: 'pass' });
    if (el.dataset.k !== v.gid + v.step) A.play('turn', { vol: 0.5 });
  } else if (o && v.phase === 'play' && !predicted) {
    if (!v.ting[v.you]) { for (const k of o.ankan) h += `<button type="button" class="chi" style="--tw:2.2em" data-a='${JSON.stringify({ a: 'ankan', k })}' aria-label="暗槓">${tile(k)}</button>` + b('kan', '暗槓', { a: 'ankan', k }); for (const k of o.kakan) h += b('kan', '加槓', { a: 'kakan', k }); }
    if (o.zimo) h += b('hu', '自摸', { a: 'zimo' }); if (o.zimo && v.ting[v.you]) h += b('pass', '過', { x: 'throw' });
  }
  el.dataset.k = v.gid + v.step; el.innerHTML = h; suggest();
  el.querySelectorAll('button').forEach(x => { x.onclick = () => { if (!view || view.step !== v.step) return; A.init(); const a = JSON.parse(x.dataset.a); if (a.x === 'throw') return discard(myTiles().find(t => t.drawn)); el.innerHTML = ''; if (v.phase === 'claim') { sent = v.gid + v.step; $('tip').innerHTML = ''; } send({ ...a, step: v.step }); }; });
}
// 名牌
const fmt = n => (n > 0 ? '+' : '') + n.toLocaleString();
function plates() {
  const v = view; $('plates').innerHTML = v.seats.map((s, i) => { const r = tb.rel(i), on = v.phase === 'play' && v.turn === i; const e = EL[Z[s.z].el], tg = v.ting[i] && v.phase !== 'end' && v.phase !== 'over'; return `<div class="plate p${r} ${on ? 'on' : ''} ${tg ? 'ting' : ''}" style="--e1:${e.c};--e2:${e.c2}"><span class="w ${i === v.dealer ? 'd' : ''}">${i === v.dealer ? '莊' : WIND[v.winds[i]]}</span><img src="${PIC[s.z]}" alt="${Z[s.z].n}"><div><b>${esc(s.name)}</b><i>${fmt(v.score[i])}</i>${v.ting[i] ? '<em class="tg">聽</em>' : ''}${s.off ? '<em class="off">離線・電腦代打</em>' : s.auto ? '<em class="au">託管中</em>' : ''}</div></div>`; }).join('');
  $('label').innerHTML = `${v.label}<small>第 ${v.handNo} 局・${v.cfg.base} 底 ${v.cfg.tai} 台</small>`; const au = v.seats[v.you].auto; $('tAuto').classList.toggle('on', !!au); $('tAuto').textContent = au ? '託管：開' : '託管'; $('tHint').hidden = !!room; $('tHint').classList.toggle('on', !!pref.hint); $('tHint').textContent = pref.hint ? '提示：開' : '提示'; $('tSkip').textContent = skip ? '不吃碰：開' : '不吃碰'; $('tSkip').classList.toggle('on', skip);
}
function bubble(s, t) { const p = tb.headPos(s), d = document.createElement('div'); d.className = 'bub'; d.textContent = t; d.style.left = Math.max(90, Math.min(tb.w - 90, p.x)) + 'px'; d.style.top = Math.max(60, p.y) + 'px'; $('hud').appendChild(d); setTimeout(() => d.remove(), 2600); }
const SAY = { hi: '大家好！', nice: '打得好！', hurry: '快一點嘛～', sorry: '不好意思啦！' };
$('sayBox').innerHTML = Object.entries(SAY).map(([k, t]) => `<button type="button" data-k="${k}">${t}</button>`).join('');
$('bSay').onclick = () => { $('sayBox').hidden = !$('sayBox').hidden; };
$('sayBox').onclick = e => { const k = e.target.dataset.k; if (!k || !view) return; $('sayBox').hidden = true; if (room) room.say('@' + k); else said(view.you, k); };
function said(s, k) { if (s < 0 || !SAY[k]) return; bubble(s, SAY[k]); A.say(z(s), k, { pan: pan(s) }); A.play(z(s), { delay: 1.2, vol: 0.45, pan: pan(s) }); tb.act(s, 'act', 0.7); }
$('tSkip').onclick = () => { skip = !skip; plates(); acts(); toast(skip ? '不吃碰：別人打的牌自動跳過（能胡還是會問你）' : '恢復吃碰'); };
$('tAuto').onclick = () => { const on = !view.seats[view.you].auto; send({ a: 'auto', on }); toast(on ? '託管開啟：電腦會一直幫你打，每一局都是，再按一次才關閉' : '託管關閉，換你自己打'); };
$('tHint').onclick = () => { pref.hint = !pref.hint; save(); hints = null; plates(); acts(); hand(); toast(pref.hint ? '提示開啟：每一手都會建議，再按一次關閉' : '提示關閉'); };
$('bFull').onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); else toast('iPhone 請用「分享 → 加入主畫面」開啟，就會是全螢幕'); };
$('bSet').onclick = () => settings(); $('bMenu').onclick = () => gameMenu();

// ---------- 結算 ----------
function scoreRow(v, d, sort) { const ids = v.seats.map((_, i) => i); if (sort) ids.sort((a, b) => v.score[b] - v.score[a]); return `<div class="sc">${ids.map((i, r) => `<div class="${sort && r === 0 ? 'rank1' : ''}"><img src="${PIC[v.seats[i].z]}" alt=""><span><b>${sort ? ['🥇', '🥈', '🥉', ''][r] + ' ' : ''}${esc(v.seats[i].name)}${i === v.you ? '（你）' : ''}</b>${d ? `<span class="${d[i] < 0 ? 'dn' : 'up'}">${d[i] ? fmt(d[i]) : '0'}</span> <small>共 ${fmt(v.score[i])}</small>` : `<span class="${v.score[i] < 0 ? 'dn' : 'up'}">${fmt(v.score[i])}</span> <small>胡 ${v.stat[i].hu}・自摸 ${v.stat[i].zimo}・放槍 ${v.stat[i].gun}</small>`}</span></div>`).join('')}</div>`; }
function result() {
  const v = view, r = v.result; let h = '';
  try { club.round({ mode: room ? 'online' : 'ai', np: v.seats.length, humans: v.seats.filter(s => !s.ai).length, won: r.wins.some(w => w.s === v.you), flow: !!r.flow, tai: r.wins.length ? Math.max(...r.wins.flatMap(w => w.pay.map(p => p.tai))) : 0, hand: v.handNo }, `${v.gid}:${v.handNo}`); } catch (e) { console.warn(e); }
  if (r.flow) { h = `<h2>流局</h2><p>牌摸完了沒有人胡，莊家連莊。</p>${v.seats.map((s, i) => (r.wait[i].length ? `<p><b>${esc(s.name)}</b> 聽 <span style="--tw:1.7em">${r.wait[i].slice(0, 9).map(k => tile(k)).join(' ')}</span></p>` : '')).join('')}`; }
  for (const w of r.wins) {
    const s = v.seats[w.s], fl = isFl(w), mt = Math.max(...w.pay.map(p => p.tai)), dl = w.pay.find(p => p.dealer);
    h += `<div class="rh"><img src="${PIC[s.z]}" alt=""><div><h2>${fl ? w.list[0][0] : w.from < 0 ? '自摸' : '胡'}</h2><b>${esc(s.name)}</b>${w.from >= 0 ? `　<span style="color:#8fd0ff">${esc(v.seats[w.from].name)} ${r.k >= 34 ? '被搶花' : '放槍'}</span>` : ''}</div><div class="ta"><b>${mt}</b> 台${w.pay.length > 1 && w.pay.some(p => p.tai !== mt) ? `<br><small>閒家 ${Math.min(...w.pay.map(p => p.tai))} 台</small>` : ''}</div></div>
    <div class="rt">${v.melds[w.s].map(m => `<span class="g">${m.tiles.map(k => tile(k)).join('')}</span>`).join('')}<span class="g">${v.hands[w.s].map(k => tile(k)).join('')}</span>${fl ? '' : tile(r.k, 'hi')}${v.flowers[w.s].length ? `<span class="g" style="--tw:1.7em">${v.flowers[w.s].map(k => tile(k)).join('')}</span>` : ''}</div>
    <div class="tl2">${w.list.map(([n, t]) => `<span>${n}<b>${t}</b></span>`).join('')}${dl ? `<span>莊家${r.streak ? `・連${r.streak}拉${r.streak}` : ''}<b>${dl.dealer}</b></span>` : ''}${!w.list.length && !dl ? '<span>屁胡，只收底</span>' : ''}</div>`;
  }
  const rd = v.ready[v.you], wait = v.seats.filter((s, i) => !v.ready[i] && !s.ai && i !== v.you).map(s => esc(s.name));
  h += scoreRow(v, r.delta) + `<div class="bts"><button class="btn" id="next" type="button" ${rd ? 'disabled' : ''}>${rd ? (wait.length ? '等 ' + wait.join('、') + '…' : '準備中…') : r.over ? '看總成績' : '下一局'}</button><button class="btn alt" id="bLook" type="button">看牌桌</button></div>${managed() && !rd ? '<p style="text-align:center;margin:.6em 0 0;color:#f0dcb8">託管中，幾秒後自動繼續</p>' : ''}`;
  $('sheet').innerHTML = `<div class="res">${h}</div>`; $('sheet').hidden = false;
  $('next').onclick = () => { $('next').disabled = true; $('next').textContent = '準備中…'; send({ a: 'ready', step: v.step }); };
  $('bLook').onclick = () => { $('sheet').hidden = true; toast('點畫面任何地方回到結算'); setTimeout(() => cv.addEventListener('pointerup', () => { if (view && view.phase === 'end') result(); }, { once: true }), 50); };
}
function finalSheet() {
  const v = view; if (!room) store.del('solo'); const best = v.score.indexOf(Math.max(...v.score)); if (shownEnd !== 'over' + v.gid) { shownEnd = 'over' + v.gid; A.play('win'); A.say(z(best), 'zimo'); tb.act(best, 'win', 6); }
  $('sheet').innerHTML = `<div class="res"><div class="rh"><img src="${PIC[z(best)]}" alt=""><div><h2>大贏家</h2><b>${esc(v.seats[best].name)}</b>　打了 ${v.handNo} 局</div></div>${scoreRow(v, null, true)}<div class="bts">${room && !room.isHost ? '<span>等房主決定要不要再來一場…</span>' : '<button class="btn" id="again" type="button">再來一場</button>'}<button class="btn alt" id="quit" type="button">離開</button></div></div>`; $('sheet').hidden = false;
  if ($('again')) $('again').onclick = () => { if (room) room.start(fillSeats); else { const au = managed(); solo(pref.solo); if (au) send({ a: 'auto', on: true }); } }; $('quit').onclick = () => quit();
}
async function quit() { if (room) { const r = room; room = null; store.del('last'); await r.leave().catch(() => {}); } stopAll(); exit(); }

// ---------- 首頁 ----------
const seg = (id, opts, cur) => `<div class="seg" data-seg="${id}">${opts.map(([v, l]) => `<button type="button" data-v='${JSON.stringify(v)}' class="${v === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
function bindSeg(el, f) { el.querySelectorAll('[data-seg]').forEach(s => { s.querySelectorAll('button').forEach(b => { b.onclick = () => { s.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); f(s.dataset.seg, JSON.parse(b.dataset.v)); }; }); }); }
const R = [[1, '一圈'], [2, '兩圈'], [4, '一將（四圈）']], LV = Object.entries(LEVELS);
const picker = () => `<div class="zs">${ZODIAC.map(x => `<button type="button" data-z="${x.k}" class="${x.k === pref.z ? 'on' : ''}" style="--e:${EL[x.el].c}" aria-label="${x.n}"><img src="${PIC[x.k]}" alt=""><span>${x.n}</span></button>`).join('')}</div><div class="who" id="who"></div>`;
function who() { const x = Z[pref.z], e = EL[x.el]; $('who').style.cssText = `--e:${e.c};--e2:${e.c2}`; $('who').innerHTML = `<div class="el">${e.n}</div><div><b>${x.n}・${x.nick}</b><small>屬${e.n}｜${x.tag}</small></div><div class="hear">${[['pon', '碰'], ['kan', '槓'], ['hu', '胡']].map(([k, t]) => `<button type="button" data-h="${k}">🔊 ${t}</button>`).join('')}</div>`; $('who').querySelectorAll('[data-h]').forEach(b => { b.onclick = async () => { await A.init(); demo(b.dataset.h); }; }); }
function demo(k) { const x = Z[pref.z]; A.say(x.k, k); A.play((k === 'hu' || k === 'kan' ? 'E_' : 'e_') + x.el, { vol: 0.8, delay: 0.1 }); A.play(x.k, { delay: k === 'hu' ? 1.4 : 0.8, vol: 0.7 }); }
function bindPick(el) { who(); el.querySelectorAll('[data-z]').forEach(b => { b.onclick = async () => { pref.z = b.dataset.z; save(); el.querySelectorAll('[data-z]').forEach(x => x.classList.toggle('on', x === b)); who(); if (room) room.setMe({ z: pref.z }); await A.init(); A.say(pref.z, 'hi'); A.play(pref.z, { delay: 1.8, vol: 0.6 }); }; }); }
function setsHTML() { return `<div class="sets">${Object.entries(TILES).map(([k, t]) => `<button type="button" data-t="${k}" class="${k === pref.tiles ? 'on' : ''}" style="--atlas:url('${tileUrl(k)}');--back:${t.back}"><div class="pv">${[0, 9, 18, 31].map(q => tile(q)).join('')}</div>${t.n}</button>`).join('')}</div>`; }
function bindSets(el) { el.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { pref.tiles = b.dataset.t; save(); skin(); el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('on', x === b)); }; }); }
function home() {
  const m = $('menu'), s = store.get('solo', null), old = s && s.phase !== 'over', last = store.get('last', null); m.hidden = false; tb.hideHand = true;
  m.innerHTML = `<div class="home"><header><h1>台灣麻將</h1><p>十六張・第一人稱 3D 牌桌<br>選一個生肖上桌，喊聲、特效都跟著牠的屬性</p><a class="back" href="../">回桌遊俱樂部</a></header>
  <div class="cols"><section class="box"><h3>選你的生肖</h3>${picker()}</section>
  <section class="go"><button class="btn" id="gOn" type="button">開房／加入房間<small>2 人或 4 人，空位電腦補</small></button>${last ? `<button class="btn alt" id="gBack" type="button">回到房間 ${esc(last.code)}</button>` : ''}
  <div class="box"><h3>自己練習（對電腦）</h3><div class="row"><label>人數</label>${seg('n', [[4, '4 人'], [2, '2 人']], pref.solo.n)}</div><div class="row"><label>長度</label>${seg('rounds', R, pref.solo.rounds)}</div><div class="row"><label>電腦</label>${seg('level', LV, pref.solo.level)}</div><div class="bts" style="margin-top:12px"><button class="btn" id="gSolo" type="button">開始打牌</button>${old ? '<button class="btn alt" id="gCont" type="button">繼續上次</button>' : ''}</div></div></section></div>
  <div class="cols"><section class="box"><h3>選麻將牌</h3>${setsHTML()}</section><section class="box"><h3>桌布</h3>${seg('cloth', Object.entries(CLOTH).map(([k, c]) => [k, c[2]]), pref.cloth)}<div class="bts" style="justify-content:flex-start;margin-top:14px"><button class="mini" id="gRule" type="button">規則與台數表</button><button class="mini" id="gSet" type="button">聲音與操作設定</button><button class="mini" id="gCred" type="button">素材來源</button></div></section></div><div class="ver">${esc(VERSION)}　分數只是遊戲積分，沒有金錢價值</div></div>`;
  bindPick(m); bindSets(m); bindSeg(m, (k, v) => { if (k === 'cloth') { pref.cloth = v; skin(); } else pref.solo[k] = v; save(); });
  $('gSolo').onclick = () => solo(pref.solo); if ($('gCont')) $('gCont').onclick = () => solo(null); $('gOn').onclick = () => online(); if ($('gBack')) $('gBack').onclick = () => doJoin(last.code, last.pw);
  $('gRule').onclick = rules; $('gSet').onclick = settings; $('gCred').onclick = credits;
}
// ---------- 對話框 ----------
function dlg(html, wide) { $('dlg').innerHTML = `<div class="card ${wide ? 'wide' : ''}">${html}</div>`; $('dlg').hidden = false; const c = $('dlg').querySelector('[data-close]'); if (c) c.onclick = closeDlg; }
const closeDlg = () => { $('dlg').hidden = true; $('dlg').innerHTML = ''; screenNow = ''; };
let screenNow = '';
const CL = '<div class="bts"><button class="btn" data-close type="button">好</button></div>';
function settings() {
  const c = (k, t) => `<label class="chk"><input type="checkbox" data-c="${k}" ${['one', 'big', 'peek'].includes(k) ? (pref[k] ? 'checked' : '') : pref.snd[k] ? 'checked' : ''}>${t}</label>`;
  dlg(`<h2>設定</h2>${c('voice', '生肖語音（喊吃碰槓胡）')}${c('names', '打牌時報牌名')}${c('sfx', '牌聲與五行音效')}${c('music', '背景音樂（聽牌時會變緊張）')}${c('big', '胡牌大特效（天災＋大字，點畫面可跳過）')}${c('peek', '咪牌（聽牌後摸牌慢慢開）')}${c('one', '手機點一下就出牌（不用點兩下）')}<span class="fl">麻將牌</span>${setsHTML()}<span class="fl">桌布</span>${seg('cloth', Object.entries(CLOTH).map(([k, v]) => [k, v[2]]), pref.cloth)}${CL}`, true);
  $('dlg').querySelectorAll('[data-c]').forEach(i => { i.onchange = () => { if (['one', 'big', 'peek'].includes(i.dataset.c)) pref[i.dataset.c] = i.checked; else { pref.snd[i.dataset.c] = i.checked; Object.assign(A.set, pref.snd); A.applyMusic(); } save(); }; }); bindSets($('dlg')); bindSeg($('dlg'), (k, v) => { pref.cloth = v; save(); skin(); });
}
function rules() {
  dlg(`<h2>規則與台數表</h2><p><b>胡牌：</b>手上 16 張，湊成 5 組（順子或刻子）加 1 對將就胡。摸到花牌自動亮出來補一張。</p><p><b>聽牌：</b>可以聽的時候，左下會列出打哪張、聽哪幾張、各剩幾張。一定要按「報聽」才能胡牌（開局第一輪的天胡、地胡、人胡除外）；報聽多 1 台，之後只能打剛摸的牌。</p><p><b>吃碰槓：</b>只能吃上家的牌，碰、槓、胡不限。胡 &gt; 碰槓 &gt; 吃。要吃就點牌組，不要就按「過」或直接打手牌；能胡的時候要按「過」才會放掉。放過可以胡的牌，要等自己下次摸牌後才能再胡別人（過水）。</p><p><b>莊家：</b>莊家胡牌或流局就連莊；每連一次，跟莊家之間的輸贏多 2 台。</p><p><b>算分：</b>底＋台數×每台。放槍一家付，自摸每家都付。</p><p><b>四人：</b>144 張全用，剩 16 張不摸，摸完流局。</p><p><b>兩人：</b>只用萬子、字牌、花牌共 72 張，雙方互為上下家、都能吃；莊家坐東、對家坐西，剩 8 張流局。</p><table class="tai">${TABLE.map(([n, t, d]) => `<tr><td>${n}</td><td>${t} 台</td><td>${d}</td></tr>`).join('')}</table><p><b>操作：</b>電腦用滑鼠點牌就打出去；手機點一下抬起、再點一下（或往上滑）打出去。</p>${CL}`, true);
}
function credits() { dlg(`<h2>素材來源</h2><div class="credit"><p><b>牌面：</b>FluffyStuff/riichi-mahjong-tiles（CC0）、lietxia/mahjong_graphic 與 zddd312/mahjong-tiles（M+ 字型授權，含 I.Mahjong 字型），配色與刻痕另外處理。</p><p><b>玩法參考：</b>datamllab/rlcard、EndlessCheng/mahjong-helper、yuanfengyun/q_algorithm、Equim-chan/Mortal、lonng/nanoserver 的做法與架構；規則、算台、電腦、連線程式都是自行撰寫。</p><p><b>語音：</b>Kokoro-82M 語音模型（Apache 2.0）合成，經 k2-fsa/sherpa-onnx 產生，再調整音高。</p><p><b>音效：</b>牌聲 Kenney Casino Audio（CC0）；狗 felix.blume、雞 cocoricosound、牛 felix.blume、豬 tompallant（Freesound，CC0，取自 ESC-50）；其他叫聲與五行音效為程式合成。</p><p><b>字型：</b>Yuji Boku（SIL OFL 1.1）。生肖角色、牌桌、胡牌特效、過年與緊張兩首配樂為原創。</p></div>${CL}`); }
function gameMenu() {
  dlg(`<h2>${room ? `房間 ${esc(room.code)}` : '選單'}</h2>${room ? `<p>密碼：<b>${esc(pw)}</b></p>` : ''}<div class="go">${room ? '<button class="btn alt" id="mInv" type="button">複製邀請連結</button>' : ''}<button class="btn alt" id="mRule" type="button">規則與台數表</button><button class="btn alt" id="mQuit" type="button">${room ? '離開房間' : '回首頁（會自動存檔）'}</button><button class="btn" data-close type="button">繼續打牌</button></div>`);
  if ($('mInv')) $('mInv').onclick = () => copyInvite(); $('mRule').onclick = rules; $('mQuit').onclick = () => { if (room && view && view.phase !== 'over' && !confirm('離開後由電腦接手你的位子。用同一個帳號再進房可以接回來。確定離開？')) return; closeDlg(); quit(); };
}

// ---------- 線上 ----------
let T = null;
async function login(interactive) {
  if (LOCAL) return true; let u = await currentUser(); if (u && !u.isAnonymous) return true;
  if (!interactive) return false; if (invite) try { sessionStorage.setItem('mj_invite', JSON.stringify(invite)); } catch { /* 無法存取 */ }
  return !!(await googleSignIn());
}
const trans = async () => T || (T = LOCAL ? await localTransport() : await fbTransport());
const errMsg = e => { const c = e && (e.code || ''); return { 'auth/popup-closed-by-user': '登入視窗被關掉了，請再試一次', 'auth/network-request-failed': '網路連線失敗，請再試一次' }[c] || (/permission/i.test(e.message || '') ? '沒有權限：房間可能已經關閉' : e.message || String(e)); };
async function online(code = '', pass = '') {
  screenNow = 'online'; const c = pref.room;
  dlg(`<h2>線上房間</h2><div id="lg"></div><span class="fl">你的暱稱</span><input type="text" id="nk" maxlength="12" value="${esc(nick)}">
  <div class="cols" style="margin-top:14px"><section class="box"><h3>開新房間</h3><div class="row"><label>人數</label>${seg('n', [[4, '4 人'], [2, '2 人']], c.n)}</div><div class="row"><label>長度</label>${seg('rounds', R, c.rounds)}</div><div class="row"><label>底／台</label>${seg('bt', [['30/10', '30／10'], ['100/20', '100／20'], ['300/100', '300／100']], `${c.base}/${c.tai}`)}</div><div class="row"><label>思考時間</label>${seg('timer', [[10, '10 秒'], [20, '20 秒'], [40, '40 秒']], c.timer)}</div><div class="row"><label>同時胡</label>${seg('multi', [[true, '都算（一炮多響）'], [false, '攔胡（近的先）']], c.multi)}</div><div class="row"><label>補位電腦</label>${seg('level', LV, c.level)}</div><span class="fl">房間密碼（4～12 字）</span><input type="text" id="pw" maxlength="12" value="${esc(store.get('pw', String(Math.floor(1000 + Math.random() * 9000))))}"><div class="bts"><button class="btn" id="mk" type="button">建立房間</button></div></section>
  <section class="box"><h3>加入朋友的房間</h3><span class="fl">房號</span><input type="text" id="cd" inputmode="numeric" maxlength="6" placeholder="6 位數字" value="${esc(code)}"><span class="fl">密碼</span><input type="text" id="jp" maxlength="12" value="${esc(pass)}"><div class="bts"><button class="btn" id="jn" type="button">加入</button></div></section></div><div class="err" id="err"></div><div class="bts"><button class="btn alt" data-close type="button">返回</button></div>`, true);
  bindSeg($('dlg'), (k, v) => { if (k === 'bt') [c.base, c.tai] = v.split('/').map(Number); else c[k] = v; save(); });
  const nk = () => { const v = $('nk').value.trim(); if (!v) { $('err').textContent = '請先輸入暱稱'; return false; } nick = v; store.set('nick', v); return true; };
  $('mk').onclick = async () => {
    if (!nk()) return; const p = $('pw').value.trim(); if (p.length < 4) { $('err').textContent = '密碼至少 4 個字'; return; } $('mk').disabled = true; $('err').textContent = '建立中…'; A.init();
    try { if (!(await login(true))) throw new Error('需要先登入 Google'); const t = await trans(); pw = p; store.set('pw', p); bindRoom(await MjRoom.create(t, { name: nick, z: pref.z }, p, { ...c })); } catch (e) { console.error(e); if ($('err')) { $('err').textContent = errMsg(e); $('mk').disabled = false; } }
  };
  $('jn').onclick = () => { if (nk()) doJoin($('cd').value, $('jp').value.trim()); };
  try { if (!(await login(false)) && $('lg')) { $('lg').innerHTML = '<p>線上對戰要先登入 Google，斷線後才認得出你、把位子還給你。</p><button class="btn" id="gl" type="button">用 Google 登入</button>'; $('gl').onclick = async () => { try { if (await login(true)) { $('lg').innerHTML = ''; toast('登入成功'); } } catch (e) { $('err').textContent = errMsg(e); } }; } } catch (e) { if ($('err')) $('err').textContent = '連不上伺服器：' + errMsg(e); }
}
async function doJoin(code, pass, quiet) {
  const say = t => { if ($('err')) $('err').textContent = t; else if (!quiet) toast(t); }; say('連線中…');
  try { if (!(await login(!quiet))) { online(code, pass); return false; } const r = await MjRoom.join(await trans(), code, pass, { name: nick, z: pref.z }); pw = pass; invite = null; bindRoom(r); return true; }
  catch (e) { console.error(e); const l = store.get('last', null); if (e.fatal && l && l.code === String(code)) store.del('last'); if (!$('err')) online(code, pass).then(() => {}); say(errMsg(e)); return false; }
}
function bindRoom(r) {
  stopAll(); room = r; store.set('last', { code: r.code, pw }); let prev = {};
  r.on((w, x) => {
    if (room !== r) return;
    if (w === 'closed') { toast('房間已經關閉'); room = null; store.del('last'); stopAll(); exit(); return; }
    if (w === 'view' && r.view) { if ((r.meta && r.meta.status === 'playing') || (r.isHost && r.host)) { if (!inGame) enter(); screenNow = ''; onView(r.view); } }
    if (w === 'meta' && r.meta) { if (r.meta.status === 'lobby') { if (inGame) { stopAll(); exit(); } lobby(); } else if (r.view && !inGame) { enter(); screenNow = ''; onView(r.view); } else if (screenNow === 'lobby') closeDlg(); }
    if (w === 'members') { for (const [u, m] of Object.entries(r.members)) { if (u !== r.uid && inGame) { if (prev[u] === true && !m.online) toast(`${m.name} 斷線了，電腦先幫他打`); if (prev[u] === false && m.online) toast(`${m.name} 回來了`); } prev[u] = !!m.online; } if (r.meta && r.meta.status === 'lobby') lobby(); }
    if (w === 'host') toast('原房主離線，已自動接手主持，牌局繼續'); if (w === 'conn') conn(); if (w === 'chat' && view && x.text[0] === '@') said(view.seats.findIndex(s => s.uid === x.uid), x.text.slice(1));
  });
  // 進房時牌局資料可能已經先到了（重新整理回到牌局）：要先進牌桌畫面再畫，不能只畫牌
  if (r.view && r.meta && r.meta.status === 'playing') { enter(); screenNow = ''; onView(r.view); } else lobby();
}
let connT = 0;
function conn() { clearTimeout(connT); if (!room || room.connected) { if (!$('conn').hidden) toast('已重新連上'); $('conn').hidden = true; return; } connT = setTimeout(() => { if (room && !room.connected) { $('conn').innerHTML = '網路不穩，重新連線中…<br><small>電腦會先幫你打，連上就還給你</small>'; $('conn').hidden = false; } }, 1500); }
const link = () => `${location.origin}${location.pathname}${LOCAL ? '?net=local&' : '?'}room=${room.code}#pw=${encodeURIComponent(pw)}`;
async function copyInvite(share) { const t = `來打台灣麻將！點連結直接進房：\n${link()}\n（房號 ${room.code}・密碼 ${pw}）`; if (share && navigator.share) { try { await navigator.share({ title: '台灣麻將', text: t }); return; } catch { return; } } try { await navigator.clipboard.writeText(t); toast('邀請已複製，貼給朋友就能進來'); } catch { toast(`房號 ${room.code}，密碼 ${pw}`); } }
function lobby() {
  if (!room || !room.meta || room.meta.status !== 'lobby' || inGame) return; const c = room.meta.cfg, ms = room.roster(), h = room.isHost; if (screenNow === 'lobby-edit') return; screenNow = 'lobby';
  const seats = []; for (let i = 0; i < c.n; i++) { const m = ms[i]; seats.push(m ? `<div><img src="${PIC[m.z] || ''}" alt=""><span>${esc(m.name)}${m.uid === room.uid ? '（你）' : ''}<small>${m.uid === room.meta.hostUid ? '房主' : '已入座'}${m.on ? '' : '・暫時離線'}</small></span></div>` : `<div class="no">空位<small>　開始時由電腦（${LEVELS[c.level]}）補上</small></div>`); }
  const html = `<div class="row" style="justify-content:space-between;margin:0"><div><small>房號</small><div class="code">${esc(room.code)}</div><small>密碼 <b>${esc(pw)}</b></small></div><div class="bts"><button class="mini" id="lC" type="button">複製邀請</button>${navigator.share ? '<button class="mini" id="lS" type="button">分享</button>' : ''}</div></div><div class="seats">${seats.join('')}</div><p>${c.n} 人・${R.find(x => x[0] === c.rounds)[1]}・${c.base} 底 ${c.tai} 台・每手 ${c.timer} 秒・${c.multi ? '一炮多響' : '攔胡'}</p>${h ? `<div class="row"><label>人數</label>${seg('n', [[4, '4 人'], [2, '2 人']], c.n)}</div>` : ''}<span class="fl">換生肖</span>${picker()}<div class="bts" style="margin-top:14px">${h ? `<button class="btn" id="lG" type="button">開始打牌${ms.length < c.n ? `（${c.n - ms.length} 位電腦）` : ''}</button>` : '<b>等房主開始…</b>'}<button class="btn alt" id="lL" type="button">離開房間</button></div>`;
  if (lobby.html === html && !$('dlg').hidden && $('lL')) return; lobby.html = html; const top = $('dlg').scrollTop; dlg(html, true); $('dlg').scrollTop = top; // 內容有變才重畫
  bindPick($('dlg')); $('lC').onclick = () => copyInvite(); if ($('lS')) $('lS').onclick = () => copyInvite(true); $('lL').onclick = () => { closeDlg(); quit(); };
  bindSeg($('dlg'), (k, v) => { if (v === 2 && ms.length > 2) { toast('房間裡超過兩個人，不能改成 2 人'); lobby(); return; } room.setCfg({ ...c, [k]: v }); }); if ($('lG')) $('lG').onclick = () => { $('lG').disabled = true; A.init(); room.start(fillSeats).catch(e => { toast(errMsg(e)); lobby(); }); };
}
addEventListener('pagehide', () => { if (room) room.bye(); });

// ---------- 主迴圈 ----------
let lastSec = -1;
function loop() {
  requestAnimationFrame(loop); if (document.hidden) return; if (!inGame) { if (loop.n = (loop.n || 0) + 1, loop.n % 3) return; }
  const t0 = performance.now(), dt = Math.min(0.3, (t0 - (loop.t || t0)) / 1000); loop.t = t0;
  tb.frame(); if (cine.on) cine.draw(dt); if (!view) return; peekFrame(dt); const now = performance.now(), d = deadline || (view.phase === 'play' ? turnEnd : 0), c = $('clock');
  if (d && view.phase !== 'end') { const s = Math.max(0, Math.ceil((d - now) / 1000)), mine = !!deadline; if (s !== lastSec) { lastSec = s; c.textContent = mine || s <= 10 ? s : ''; c.className = mine ? (s <= 5 ? 'mine hot' : 'mine') : ''; if (mine && s <= 5 && s > 0) A.play('tick'); } } else if (c.textContent) { c.textContent = ''; c.className = ''; lastSec = -1; }
}
// 首頁背景：一張擺好的牌桌
function showcase() { const sh = { n: 4, you: 0, seats: [pref.z, 'tiger', 'dragon', 'rabbit'].map(k => ({ z: k })), river: [[], [], [], []], melds: [[], [], [], []], flowers: [[], [], [], []], hands: [[], 16, 16, 16], drawn: null, left: 64, phase: 'play', turn: 1, winds: [0, 1, 2, 3], dealer: 0, round: 0, ting: [] }; tb.show(sh, true); }
skin(); layout(); showcase(); home(); loop();
(async () => {
  if (invite) { if (nick && invite.pw && await doJoin(invite.code, invite.pw, true)) return; if (screenNow !== 'online') online(invite.code, invite.pw); return; }
  const last = store.get('last', null); if (last) { try { if (await login(false)) { const t = await trans(); if (await MjRoom.alive(t, last.code)) await doJoin(last.code, last.pw, true).then(ok => { if (!ok) closeDlg(); }); else { store.del('last'); home(); } } } catch { /* 之後再手動進房 */ } }
})();
window.__mj = { tb, skin, get view() { return view; }, get room() { return room; }, get host() { return host; }, A, cine, celebrate, onView, MjRoom, solo, pref };

