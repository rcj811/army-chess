// 怪獸拆樓：選單、輸入、主迴圈
import { newGame, step, TYPES, DIFF, ACTIVE, clamp } from './logic.js';
import { View, loadModels } from './view.js';
import * as A from './audio.js';
import { joinClub } from '../../shared/club-gate-game.js';

const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev';
const params = new URLSearchParams(location.search), TEST = params.has('test');
const club = TEST ? null : joinClub('rampage', VERSION, { back: '../', top: '24%' });
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('rampage_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('rampage_' + k, JSON.stringify(v)); } catch { /* 無痕模式 */ } },
};
// 暱稱：大廳帶過來的，或大廳存的
let NICK = store.get('nick', '');
try { const c = JSON.parse(localStorage.getItem('club_nick') || 'null'); if (c) NICK = c; } catch { /* 沒有 */ }
{
  const m = location.hash.match(/club=([\w-]+)/);
  if (m) { try { let b = m[1].replace(/-/g, '+').replace(/_/g, '/'); b += '==='.slice((b.length + 3) % 4); const d = JSON.parse(decodeURIComponent(escape(atob(b)))); if (d.n) { NICK = String(d.n).slice(0, 12); store.set('nick', NICK); } } catch { /* 格式不對 */ } history.replaceState(null, '', location.pathname + location.search); }
}
const show = (id, on) => $(id).classList.toggle('show', on);
const isTouch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
const mobile = isTouch || Math.min(innerWidth, innerHeight) < 500;

// ---------- 輸入 ----------
const keys = {}, tapK = {}, TI = { l: 0, r: 0, u: 0, d: 0, p: 0, j: 0 }, TT = {};
const GAMEKEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyJ', 'KeyK', 'KeyL', 'KeyZ', 'KeyX']);
addEventListener('keydown', e => {
  if (GAMEKEYS.has(e.code) && S && !S.demo) e.preventDefault();
  keys[e.code] = true; if (!e.repeat) tapK[e.code] = true;
  if ((e.code === 'KeyP' || e.code === 'Escape') && S && !S.demo && !overShown) togglePause();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (S && !S.demo && !paused && !overShown) togglePause(); });
document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k, on = e => { e.preventDefault(); A.unlock(); TI[k] = 1; TT[k] = 1; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch { /* 舊瀏覽器 */ } }, off = () => { TI[k] = 0; b.classList.remove('on'); };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off);
});
function readInput(slot) {
  const k = new Proxy(keys, { get: (o, c) => o[c] || tapK[c] }), t = {}; for (const q in TI) t[q] = TI[q] || TT[q];
  if (S.np === 1) return { l: k.ArrowLeft || k.KeyA || t.l, r: k.ArrowRight || k.KeyD || t.r, u: k.ArrowUp || k.KeyW || t.u, d: k.ArrowDown || k.KeyS || t.d, p: k.KeyF || k.KeyJ || k.KeyZ || t.p, j: k.KeyG || k.KeyK || k.KeyX || k.Space || t.j };
  if (slot === 0) return { l: k.KeyA || t.l, r: k.KeyD || t.r, u: k.KeyW || t.u, d: k.KeyS || t.d, p: k.KeyF || t.p, j: k.KeyG || k.Space || t.j };
  return { l: k.ArrowLeft, r: k.ArrowRight, u: k.ArrowUp, d: k.ArrowDown, p: k.KeyK || k.Enter, j: k.KeyL || k.ShiftRight };
}

// ---------- 狀態 ----------
let S = null, V = null, paused = false, lastCfg = null, overShown = false;
const SFX_OF = { crack: 'crack', hole: 'hole', thud: 'thud', collapse: 'crumble', boom: 'boom', impact: 'punch', whiff: 'whiff', zap: 'zap', chomp: 'chomp', shot: 'shot', cannon: 'cannon', clear: 'tada', gameover: 'over', jump: 'jump', squash: 'chomp', poof: 'roar', grab: 'eat' };
function handleEvents() {
  for (const e of S.ev) {
    if (e.k === 'sfx') A.SFX[e.s] && A.SFX[e.s]();
    else if (SFX_OF[e.k]) A.SFX[SFX_OF[e.k]]();
    if (e.k === 'hurt') A.SFX.hurt();
    if (e.k === 'land' && e.big) A.SFX.land();
    if (e.k === 'pop' && !S.demo) popText(e);
    if (e.k === 'gameover') A.stopMusic();
  }
}
function popText(e) {
  const box = $('pops'); if (box.children.length > 14) box.firstChild.remove();
  const p = V.toScreen(e.x, e.y, 1.6), d = document.createElement('div');
  d.textContent = e.txt; d.style.left = p.x + 'px'; d.style.top = p.y + 'px'; d.style.color = e.c || '#fff';
  box.appendChild(d); setTimeout(() => d.remove(), 1150);
}
function newRun(cfg) {
  lastCfg = cfg; paused = false; overShown = false;
  S = newGame(cfg); if (cfg.demo) S.mons.forEach(m => { m.ctrl = 'ai'; });
  $('pops').innerHTML = ''; buildHud();
}
async function startDemo() { A.setQuiet(true); newRun({ demo: true, np: 0, ai: 0, diff: 0, picks: [0, 1, 2, 3] }); setHud(false); paused = true; await V.prepare(S); paused = false; last = performance.now(); }
function setHud(on) { showKeys(on); $('top').style.display = on ? 'flex' : 'none'; $('touch').classList.toggle('on', on && isTouch); $('hud').classList.toggle('on', on); $('city').classList.toggle('on', on); }
// 鍵盤按鍵提示（電腦上顯示在畫面下方）
function showKeys(on) {
  const el = $('keys'); el.classList.toggle('on', !!on && !isTouch && S && !S.demo); if (!on || !S) return;
  const K = k => `<kbd>${k}</kbd>`, sep = '<span class="sep">｜</span>';
  const row = (lab, c, mv, up, dn, p, j) => `<div class="kg" style="--c:${c}"><b>${lab}</b>${mv} 走${sep}${up} 爬${sep}${dn} 下${sep}${p} 拳${sep}${j} 跳</div>`;
  const hum = S.mons.filter(m => m.ctrl !== 'ai');
  if (S.np === 1) el.innerHTML = row(hum[0]?.t.name || '1P', '#ff9a3c', K('←') + K('→') + ' / ' + K('A') + K('D'), K('↑') + '/' + K('W'), K('↓') + '/' + K('S'), K('F') + '/' + K('J'), K('G') + '/' + K('空白')) + `<div class="kg" style="--c:#9aa3b5">${K('P')} 暫停</div>`;
  else el.innerHTML = row('1P ' + hum[0].t.name, '#ff9a3c', K('A') + K('D'), K('W'), K('S'), K('F'), K('G')) + row('2P ' + hum[1].t.name, '#5aa2ff', K('←') + K('→'), K('↑'), K('↓'), K('K'), K('L')) + `<div class="kg" style="--c:#9aa3b5">${K('P')} 暫停</div>`;
}
function buildHud() {
  $('hud').innerHTML = S.mons.map(m => `<div class="hp" id="hp${m.i}" style="--c:${m.t.color}"><div class="n">${m.t.name}・${m.ctrl === 'ai' ? '電腦' : S.np === 1 || m.slot === 0 ? (NICK || '1P') : '2P'}</div><div class="s">0</div><div class="bar"><i></i></div><div class="l"></div></div>`).join('');
}
let hudT = 0, lastBanner = null;
function updHud(dt) {
  hudT -= dt; if (hudT > 0) return; hudT = .1;
  for (const m of S.mons) {
    const el = $('hp' + m.i); if (!el) continue; const hp = Math.max(0, m.hp) / 100;
    el.querySelector('.s').textContent = m.score; const bar = el.querySelector('.bar i'); bar.style.width = hp * 100 + '%'; bar.style.background = hp > .5 ? '#4ade80' : hp > .25 ? '#facc15' : '#ef4444';
    el.querySelector('.l').textContent = m.out ? '💀 出局' : '❤'.repeat(Math.max(0, m.lives)); el.classList.toggle('out', m.out);
  }
  $('city').textContent = `第 ${S.day} 天・${S.city}・剩 ${S.bs.filter(b => !b.dead).length} 棟`;
  const b = S.banner;
  if (b !== lastBanner) { lastBanner = b; const el = $('banner'); el.classList.remove('on'); if (b && !S.demo) { el.querySelector('b').textContent = b.txt; el.querySelector('span').textContent = b.sub; void el.offsetWidth; el.classList.add('on'); } }
}

// ---------- 選單 ----------
let sel = { np: 1, ai: store.get('ai', 1), diff: store.get('diff', 1), p: [store.get('p1', 0), store.get('p2', 1)] };
if (sel.p[0] === sel.p[1]) sel.p[1] = (sel.p[0] + 1) % TYPES.length;
const snaps = {};
function buildCards() {
  for (const k of [1, 2]) {
    const box = $('mons' + k); box.innerHTML = '';
    TYPES.forEach((T, i) => {
      const d = document.createElement('div'); d.className = 'mon'; d.style.setProperty('--c', T.color);
      const bar = v => `<u style="width:${Math.round(clamp(v, .5, 1.5) * 60)}%"></u>`;
      if (!snaps[i]) snaps[i] = V.snapshot(i);
      d.innerHTML = `<img src="${snaps[i]}" alt=""><b>${T.name}</b><i>${T.kind}</i><p>${T.desc}</p><div class="st"><span>速度</span>${bar(T.spd)}<span>爬樓</span>${bar(T.clb)}<span>拳力</span>${bar(T.pow)}<span>耐打</span>${bar(1 / T.arm)}<span>跳躍</span>${bar(T.jmp)}</div>`;
      d.onclick = () => { sel.p[k - 1] = i; refreshSel(); }; d.dataset.i = i; box.appendChild(d);
    });
  }
}
function refreshSel() {
  document.querySelectorAll('.npseg').forEach(b => b.classList.toggle('on', +b.dataset.n === sel.np));
  const maxAi = 4 - sel.np; if (sel.ai > maxAi) sel.ai = maxAi;
  document.querySelectorAll('.aiseg').forEach(b => { b.classList.toggle('on', +b.dataset.a === sel.ai); b.disabled = +b.dataset.a > maxAi; });
  document.querySelectorAll('.dseg').forEach(b => b.classList.toggle('on', +b.dataset.d === sel.diff));
  $('p2box').style.display = sel.np === 2 ? 'block' : 'none'; $('pl1').textContent = sel.np === 2 ? '1P 選怪獸（W A S D、F 拳、G 跳）' : '選一隻怪獸';
  if (sel.np === 2 && sel.p[0] === sel.p[1]) sel.p[1] = (sel.p[0] + 1) % TYPES.length;
  for (const k of [1, 2]) $('mons' + k).querySelectorAll('.mon').forEach(d => {
    const i = +d.dataset.i; d.classList.toggle('on', sel.p[k - 1] === i); d.classList.toggle('taken', sel.np === 2 && sel.p[2 - k] === i);
    d.querySelector('.tag')?.remove(); if (sel.p[k - 1] === i) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = k + 'P'; d.appendChild(t); }
  });
}
$('bStart').onclick = () => { A.unlock(); show('menu', false); buildCards(); refreshSel(); show('select', true); };
$('bHelp').onclick = () => { show('menu', false); show('help', true); };
$('bHelpOk').onclick = () => { show('help', false); show('menu', true); };
$('bBack').onclick = () => { show('select', false); show('menu', true); };
document.querySelectorAll('.npseg').forEach(b => { b.onclick = () => { sel.np = +b.dataset.n; refreshSel(); }; });
document.querySelectorAll('.aiseg').forEach(b => { b.onclick = () => { sel.ai = +b.dataset.a; refreshSel(); }; });
document.querySelectorAll('.dseg').forEach(b => { b.onclick = () => { sel.diff = +b.dataset.d; refreshSel(); }; });
if (isTouch) { $('np2').disabled = true; $('np2').title = '同一台鍵盤才能兩人玩'; }
$('bGo').onclick = () => {
  store.set('ai', sel.ai); store.set('diff', sel.diff); store.set('p1', sel.p[0]); store.set('p2', sel.p[1]);
  begin({ np: sel.np, ai: sel.ai, diff: sel.diff, picks: sel.np === 2 ? [sel.p[0], sel.p[1]] : [sel.p[0]] });
};
async function begin(cfg) {
  A.unlock(); A.setQuiet(false); show('select', false); show('over', false); show('pause', false);
  newRun(cfg); paused = true; await V.prepare(S); paused = false; last = performance.now(); setHud(true); A.startMusic(); A.SFX.roar();
  try { club && club.start({ mode: cfg.np + 'P', level: DIFF[cfg.diff].name }); } catch { /* 紀錄失敗不影響遊戲 */ }
}
function togglePause() {
  if (!S || S.demo) return; paused = !paused; show('pause', paused); if (paused) A.stopMusic(); else { A.startMusic(); last = performance.now(); }
}
$('bPause').onclick = togglePause; $('bResume').onclick = togglePause;
$('bRestart').onclick = () => { paused = false; begin(lastCfg); };
$('bQuit').onclick = () => { paused = false; show('pause', false); toMenu(); };
$('bAgain').onclick = () => begin(lastCfg);
$('bMenu').onclick = () => { show('over', false); toMenu(); };
let muted = store.get('muted', false); A.setMuted(muted);
$('bMute').textContent = muted ? '🔇' : '🔊';
$('bMute').onclick = () => { muted = !muted; store.set('muted', muted); A.setMuted(muted); $('bMute').textContent = muted ? '🔇' : '🔊'; };
function toMenu() { A.stopMusic(); show('menu', true); startDemo(); }
function showOver() {
  overShown = true; setHud(false);
  const hs = S.mons.filter(m => m.ctrl !== 'ai'), best = Math.max(...hs.map(m => m.score));
  const rec = store.get('best', 0), nb = best > rec; if (nb) store.set('best', best);
  $('overT').textContent = nb ? '🏆 新紀錄！' : '遊戲結束';
  $('overSub').textContent = `撐到第 ${S.day} 天（${S.city}）・${DIFF[S.diff].name}・最高紀錄 ${Math.max(best, rec)}`;
  $('overS').innerHTML = S.mons.slice().sort((a, b) => b.score - a.score).map(m => `<div><span style="color:${m.t.color}">●</span> ${m.t.name}（${m.ctrl === 'ai' ? '電腦' : m.slot === 1 ? '2P' : (NICK || '1P')}）　<b>${m.score}</b> 分</div>`).join('');
  show('over', true);
  try { club && club.end({ mode: S.np + 'P', level: DIFF[S.diff].name, won: false, reason: `第${S.day}天`, secs: Math.round(S.t), score: best, day: S.day }); } catch { /* 略過 */ }
}
$('who').textContent = NICK ? `歡迎，${NICK}！` : '';
$('ver').textContent = VERSION;

// ---------- 主迴圈 ----------
const STEP = 1 / 60;
let last = performance.now(), acc = 0, fps = 60;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(.1, (now - last) / 1000); last = now; fps = fps * .95 + (1 / Math.max(dt, .001)) * .05;
  if (S && !paused) {
    if (S.hitstop > 0) { S.hitstop -= dt; dt *= .15; }   // 打中東西的一瞬間停頓，拳頭比較有份量
    acc += dt; let n = 0;
    while (acc >= STEP && n < 5) { step(S, STEP, readInput); for (const c in tapK) delete tapK[c]; for (const c in TT) delete TT[c]; n++; acc -= STEP; }
    if (n >= 5) acc = 0;
    handleEvents(); V.render(S, dt); S.ev.length = 0;
    if (!S.demo) updHud(dt);
    if (S.over && !overShown) showOver();
  }
  A.musicTick();
}
window.addEventListener('resize', () => V && V.resize());

(async () => {
  const models = await loadModels('models/', p => { $('lbar').style.width = Math.round(p * 100) + '%'; });
  V = new View($('stage'), models, { mobile });
  V.onSfx = s => A.SFX[s] && A.SFX[s]();
  $('loading').style.display = 'none';
  await startDemo(); show('menu', true);
  requestAnimationFrame(frame);
  window.RP = { get S() { return S; }, get V() { return V; }, step: (n = 1) => { for (let i = 0; i < n; i++) step(S, STEP, readInput); }, begin, newRun, TYPES, get fps() { return fps; }, keys };
})();
