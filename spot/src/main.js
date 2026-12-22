// 找不同：畫面與流程（單人闖關）
import { hitTest, levelTime, rng } from './gen.js';
import { pickLevel, PW as W, PH as H } from './photo.js';
import { makeRef } from './ref.js';
import { joinClub } from '../../shared/club-gate-game.js';

const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : 'dev';
const club = joinClub('spot', VERSION, { back: '../', top: '40%' });
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('spot_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('spot_' + k, JSON.stringify(v)); } catch { /* 無痕模式 */ } },
};
const TOOL_START = 3, WRONG_PENALTY = 5;
const TOOL_NAMES = { mag: '放大鏡', hint: '小提示', ans: '告訴答案' };

// ---------- Lucide 線條圖示 ----------
const IC = {
  zoom: '<circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  aim: '<circle cx="12" cy="12" r="10"/><line x1="22" x2="18" y1="12" y2="12"/><line x1="6" x2="2" y1="12" y2="12"/><line x1="12" x2="12" y1="6" y2="2"/><line x1="12" x2="12" y1="22" y2="18"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  vol: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  home: '<path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v8"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  redo: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
};
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
const ti = k => `<span class="ti">${icon(k)}</span>`;
const paintIcons = (root = document) => root.querySelectorAll('.ti[data-i]').forEach(e => { e.innerHTML = icon(e.dataset.i); e.removeAttribute('data-i'); });
paintIcons();
$('ver').textContent = VERSION;

// ---------- 音效（可關） ----------
let ac = null, sndOn = store.get('snd', true);
function tone(f, d = 0.12, type = 'sine', v = 0.08, at = 0) {
  if (!sndOn) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
  } catch { /* 不支援音效 */ }
}
const sfx = {
  ok: () => { tone(880, 0.12, 'triangle', 0.09); tone(1320, 0.18, 'triangle', 0.08, 0.08); },
  bad: () => { tone(180, 0.22, 'square', 0.05); tone(140, 0.22, 'square', 0.05, 0.05); },
  clear: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.16, 'square', 0.045, i * 0.08)),
  tool: () => { tone(660, 0.1, 'sine', 0.08); tone(990, 0.14, 'sine', 0.07, 0.07); },
  tick: () => tone(1000, 0.04, 'square', 0.025),
  over: () => [392, 330, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.07, i * 0.18)),
};
const drawSnd = () => { $('bSnd').innerHTML = ti(sndOn ? 'vol' : 'mute'); $('bSnd').setAttribute('aria-pressed', String(sndOn)); };
$('bSnd').onclick = () => { sndOn = !sndOn; store.set('snd', sndOn); drawSnd(); tone(880, 0.06); };
drawSnd();

function toast(t, ms = 2600) { const e = document.createElement('div'); e.textContent = t; $('toasts').append(e); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => e.remove(), ms); }
let nudgeT = 0;
// 畫面上方的大提醒（還剩幾個）
function nudge(html, ms) { const e = $('nudge'); e.innerHTML = html; e.hidden = false; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); clearTimeout(nudgeT); nudgeT = setTimeout(() => { e.hidden = true; }, ms); }
function popAt(x, y, text, bad) { const e = document.createElement('div'); e.className = 'pop' + (bad ? ' bad' : ''); e.textContent = text; e.style.left = x - 20 + 'px'; e.style.top = y - 30 + 'px'; document.body.append(e); setTimeout(() => e.remove(), 950); }

// ---------- 圖庫（Twemoji sprites）----------
// ---------- 照片關卡清單（photos/index.json）----------
const V = encodeURIComponent(VERSION.slice(-7));
let PHOTOS = [];
const photosReady = fetch('photos/index.json?v=' + V).then(r => r.json()).then(j => { PHOTOS = j; }).catch(e => { console.error('照片清單載入失敗', e); toast('照片載入失敗，請重新整理'); });
const purl = (id, part = '') => `photos/${id}${part}.webp?v=${V}`;
// 先把圖片載好再開始計時（並預先載下一關）
const preload = src => new Promise(res => { const im = new Image(); im.onload = im.onerror = () => res(); im.src = src; });

// ---------- 道具券 ----------
let coupons = 0;
const ref = makeRef(s => {
  const before = coupons; coupons = s.coupons;
  $('mCoupons').textContent = coupons; $('gCoupons').textContent = coupons;
  if (s.ready && coupons > before && ref.__seen) toast(`🎁 有朋友幫你拿到道具券！現在有 ${coupons} 張`, 4000);
  ref.__seen = s.ready; drawTools();
});

// ---------- 畫場景 ----------
// A 圖 = 原圖；B 圖 = 原圖 + 這關挑中的改動貼片（從拼圖裡用 viewBox 裁出來）
function sceneHTML(pz, withEdits, marks) {
  let s = `<image href="${purl(pz.photo)}" x="0" y="0" width="${W}" height="${H}"/>`;
  if (withEdits) for (const e of pz.edits) s += `<svg x="${e.x}" y="${e.y}" width="${e.w}" height="${e.hgt}" viewBox="${e.ax} ${e.ay} ${e.w} ${e.hgt}"><image href="${purl(pz.photo, '-p')}" width="${pz.aw}" height="${pz.ah}"/></svg>`;
  return s + `<g class="marks">${marks}</g>`;
}
function marksHTML() {
  if (!run) return '';
  const pz = run.pz; let s = '';
  pz.diffs.forEach((d, i) => {
    const f = run.found[i];
    if (!f && !run.reveal) return;
    const len = (2 * Math.PI * d.r).toFixed(0), isNew = run.fresh === i ? ` new" style="--len:${len}` : '';
    if (!f) { s += `<circle class="mk miss" cx="${d.x}" cy="${d.y}" r="${d.r}"/>`; return; }
    s += `<circle class="mk found2" cx="${d.x}" cy="${d.y}" r="${d.r}"/><circle class="mk ${f === 2 ? 'tool' : 'found'}${isNew}" cx="${d.x}" cy="${d.y}" r="${d.r}"/>`;
  });
  if (run.hint) s += `<circle class="hintc" cx="${run.hint.x}" cy="${run.hint.y}" r="${run.hint.r}"/>`;
  for (const x of run.xs) s += `<g class="xm" transform="translate(${x.x} ${x.y})"><path d="M-26 -26 L26 26 M26 -26 L-26 26"/></g>`;
  return s;
}
function render() {
  if (!run) return;
  const mk = marksHTML();
  const draw = (svg, b, vb) => { svg.setAttribute('viewBox', vb || `0 0 ${W} ${H}`); svg.innerHTML = sceneHTML(run.pz, b, mk); };
  draw($('pA').querySelector('svg'), false); draw($('pB').querySelector('svg'), true);
  if (run.zoom) { draw($('zA'), false, run.zoom); draw($('zB'), true, run.zoom); }
  run.fresh = -1;
  const got = run.found.filter(Boolean).length, all = run.pz.diffs.length;
  $('dots').innerHTML = run.pz.diffs.map((_, i) => `<i class="${run.found[i] === 1 ? 'on' : run.found[i] === 2 ? 'by' : ''}"></i>`).join('') + `<b class="cnt">剩 <em>${all - got}</em> 處</b>`;
  $('dots').setAttribute('aria-label', `找到 ${run.found.filter(Boolean).length} / ${run.pz.diffs.length}`);
  $('lvNum').textContent = `第 ${run.level} 關`; $('theme').textContent = run.pz.name;
  $('score').textContent = run.score;
  drawTools(); drawTime();
}
function drawTools() {
  document.querySelectorAll('.tool[data-t]').forEach(b => {
    const k = b.dataset.t, n = run ? run.tools[k] : TOOL_START, em = b.querySelector('em');
    em.textContent = n > 0 ? n : coupons > 0 ? '券' : '0';
    b.classList.toggle('empty', n <= 0 && coupons <= 0); b.classList.toggle('swap', n <= 0 && coupons > 0);
    b.setAttribute('aria-label', `${TOOL_NAMES[k]}，剩 ${n} 個${n <= 0 && coupons > 0 ? '，可用道具券換' : ''}`);
  });
}
function drawTime() {
  if (!run) return;
  const t = Math.max(0, run.time), s = Math.ceil(t);
  $('tsec').textContent = s; $('tbar').firstElementChild.style.width = (100 * t / run.total).toFixed(1) + '%';
  $('timeBox').classList.toggle('low', t <= 15);
}

// ---------- 版面：兩張照片左右並排或上下疊，挑能放最大的 ----------
function layout() {
  const b = $('board'); if (!b.clientHeight && $('game').hidden) return;
  const cs = getComputedStyle(b), padX = parseFloat(cs.paddingLeft) * 2, padY = parseFloat(cs.paddingTop) * 2;
  const aw = b.clientWidth - padX, ah = b.clientHeight - padY, fr = 12;   // 白框
  const side = Math.min((aw - 16) / 2, (ah - fr) * 4 / 3 + fr);
  const stack = Math.min(aw, ((ah - 12) / 2 - fr) * 4 / 3 + fr);
  const isStack = stack > side;
  b.classList.toggle('stack', isStack);
  document.documentElement.style.setProperty('--pw', Math.max(120, Math.floor(isStack ? stack : side)) + 'px');
  // 放大鏡視窗：一樣挑左右或上下，整個視窗要塞得進螢幕
  const zp = document.querySelector('.zpics');
  if (zp) {
    const zw = Math.min(980, innerWidth - 32) - 30, zh = innerHeight - 32 - 30 - 56;
    const zs = Math.min((zw - 16) / 2, zh * 4 / 3), zt = Math.min(zw, (zh - 16) / 2 * 4 / 3), st = zt > zs;
    zp.classList.toggle('stack', st);
    document.documentElement.style.setProperty('--zw', Math.max(120, Math.floor(st ? zt : zs)) + 'px');
  }
}
addEventListener('resize', () => { layout(); });

// ---------- 遊戲流程 ----------
let run = null, timer = 0, lastT = 0, busy = false;
function newRun() {
  run = { level: 1, score: 0, found: [], tools: { mag: TOOL_START, hint: TOOL_START, ans: TOOL_START }, recent: store.get('recent', []), xs: [], hint: null, zoom: null, reveal: false, fresh: -1, total: 1, time: 1, paused: true, foundAll: 0, used: 0, t0: Date.now() };
  club.start({ mode: 'solo' });
}
async function startLevel() {
  await photosReady;
  if (!PHOTOS.length) { toast('照片載入失敗，請重新整理'); return; }
  const seed = (crypto.getRandomValues(new Uint32Array(1))[0] ^ Date.now()) >>> 0;
  run.pz = pickLevel(PHOTOS, run.level, seed, run.recent);
  run.recent = [run.pz.photo, ...run.recent.filter(x => x !== run.pz.photo)].slice(0, Math.min(60, Math.floor(PHOTOS.length * 0.7))); store.set('recent', run.recent);
  busy = true; await Promise.all([preload(purl(run.pz.photo)), preload(purl(run.pz.photo, '-p'))]);
  run.found = run.pz.diffs.map(() => 0); run.total = run.time = levelTime(run.level);
  run.xs = []; run.hint = null; run.zoom = null; run.reveal = false; run.paused = true; busy = true;
  $('menu').hidden = true; $('game').hidden = false; $('zoom').hidden = true; layout(); render();
  banner(`第 ${run.level} 關`, `${run.pz.name}・找出 ${run.pz.diffs.length} 個不同`, 1500).then(() => { busy = false; resume(); });
}
function banner(big, small, ms, cls = '') {
  const b = $('banner'); b.className = cls; b.innerHTML = `<b>${esc(big)}</b><span>${esc(small)}</span>`; b.hidden = false;
  return new Promise(r => setTimeout(() => { b.hidden = true; r(); }, ms));
}
function resume() { if (!run || busy) return; run.paused = false; lastT = performance.now(); clearInterval(timer); timer = setInterval(tick, 100); }
function pause() { if (run) run.paused = true; clearInterval(timer); }
let lastSec = 0;
function tick() {
  if (!run || run.paused) return;
  const now = performance.now(); run.time -= (now - lastT) / 1000; lastT = now;
  const s = Math.ceil(run.time); if (s !== lastSec) { lastSec = s; if (s <= 10 && s > 0) sfx.tick(); }
  drawTime();
  if (run.time <= 0) timeUp();
}
function found(i, how, cx, cy) {
  run.found[i] = how; run.fresh = i;
  if (how === 1) { run.score += 100; run.foundAll++; sfx.ok(); if (cx != null) popAt(cx, cy, '+100'); }
  else sfx.tool();
  if (run.hint && Math.hypot(run.hint.dx - run.pz.diffs[i].x, run.hint.dy - run.pz.diffs[i].y) < 1) run.hint = null;
  render();
  const left = run.found.filter(f => !f).length;
  if (!left) { $('nudge').hidden = true; levelClear(); }
  else if (left === 1) nudge('還差最後 <em>1</em> 個！', 2200);
  else nudge(`還有 <em>${left}</em> 個`, 1500);
}
async function levelClear() {
  pause(); busy = true;
  const bonus = Math.ceil(Math.max(0, run.time)) * 10; run.score += bonus; render();
  sfx.clear(); closeZoom(false);
  await banner('過關！', `剩 ${Math.ceil(Math.max(0, run.time))} 秒・時間獎勵 +${bonus}`, 1900, 'clear');
  run.level++; startLevel();
}
async function timeUp() {
  pause(); busy = true; run.time = 0; closeZoom(false); run.reveal = true; run.hint = null; render(); sfx.over();
  await banner('時間到！', '紅圈是還沒找到的地方', 2600);
  showResult();
}
function wrong(cx, cy, x, y) {
  run.time -= WRONG_PENALTY; run.xs.push({ x, y }); const xs = run.xs; setTimeout(() => { const k = xs.findIndex(p => p.x === x && p.y === y); if (k >= 0) xs.splice(k, 1); }, 1000);
  sfx.bad(); popAt(cx, cy, `-${WRONG_PENALTY} 秒`, true); try { navigator.vibrate && navigator.vibrate(40); } catch { /* 不支援 */ }
  $('timeBox').classList.remove('hit'); void $('timeBox').offsetWidth; $('timeBox').classList.add('hit');
  render(); if (run.time <= 0) timeUp();
}

// ---------- 點照片 ----------
let lastTap = 0;
function onTap(e) {
  if (!run || run.paused || busy) return;
  const svg = e.currentTarget, now = performance.now();
  if (now - lastTap < 220) return; lastTap = now;
  const m = svg.getScreenCTM(); if (!m) return;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  const vbW = svg.viewBox.baseVal.width || W, scale = svg.getBoundingClientRect().width / vbW;   // 1 個畫面單位 = 幾個螢幕像素
  const slack = 12 / Math.max(0.03, scale);   // 手指誤差：多給 12 個螢幕像素
  const i = hitTest(run.pz.diffs, run.found, p.x, p.y, slack);
  if (i >= 0) found(i, 1, e.clientX, e.clientY); else wrong(e.clientX, e.clientY, p.x, p.y);
}
for (const svg of [$('pA').querySelector('svg'), $('pB').querySelector('svg'), $('zA'), $('zB')]) svg.addEventListener('pointerdown', onTap);

// ---------- 道具 ----------
const unfound = () => run.pz.diffs.map((d, i) => i).filter(i => !run.found[i]);
async function useTool(k) {
  if (!run || run.paused || busy) return;
  const left = unfound(); if (!left.length) return;
  if (run.tools[k] > 0) run.tools[k]--;
  else if (coupons > 0) { if (!(await ref.spend())) { toast('道具券使用失敗，請再試一次'); return; } toast(`用 1 張道具券換了「${TOOL_NAMES[k]}」`); }
  else { shareDlg(`「${TOOL_NAMES[k]}」用完了！`); return; }
  run.used++;
  const r = rng(Date.now() ^ (Math.random() * 1e9)), i = left[Math.floor(r() * left.length)], d = run.pz.diffs[i];
  if (k === 'ans') { found(i, 2); return; }
  sfx.tool();
  if (k === 'hint') {
    const R = 190, a = r() * Math.PI * 2, off = r() * 70;
    run.hint = { x: clamp(d.x + Math.cos(a) * off, R * 0.5, W - R * 0.5), y: clamp(d.y + Math.sin(a) * off, R * 0.5, H - R * 0.5), r: R, dx: d.x, dy: d.y };
    render(); const h = run.hint; setTimeout(() => { if (run && run.hint === h) { run.hint = null; render(); } }, 4500);
    return;
  }
  if (k === 'mag') openZoom(d, r);
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function openZoom(d, r) {
  const zw = 520, zh = zw * 3 / 4;
  const cx = clamp(d.x + (r() - 0.5) * 190, zw / 2, W - zw / 2), cy = clamp(d.y + (r() - 0.5) * 140, zh / 2, H - zh / 2);
  run.zoom = `${(cx - zw / 2).toFixed(1)} ${(cy - zh / 2).toFixed(1)} ${zw} ${zh}`;
  $('zoom').hidden = false; layout(); render(); $('zClose').focus();
}
function closeZoom(draw = true) { if (!run) return; run.zoom = null; $('zoom').hidden = true; if (draw) render(); }
$('zClose').onclick = () => closeZoom();
$('zoom').addEventListener('pointerdown', e => { if (e.target === $('zoom')) closeZoom(); });
document.querySelectorAll('.tool[data-t]').forEach(b => { b.onclick = () => useTool(b.dataset.t); });
$('bCoupon').onclick = () => shareDlg();

// ---------- 視窗 ----------
let onDlgClose = null;
function dlg(html, { tag = '', onClose } = {}) {
  $('dlgCard').innerHTML = (tag ? `<span class="tag">${esc(tag)}</span>` : '') + html; paintIcons($('dlgCard'));
  $('dlg').hidden = false; onDlgClose = onClose || null;
  const f = $('dlgCard').querySelector('button'); if (f) f.focus();
}
function closeDlg() { $('dlg').hidden = true; const f = onDlgClose; onDlgClose = null; if (f) f(); }
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('dlg').hidden) closeDlg(); else if (!$('zoom').hidden) closeZoom(); else if (run && !$('game').hidden && !busy) pauseDlg();
});

// 照片來源（CC 授權要標作者）
const creditHTML = c => c ? `<a href="${esc(c.url)}" target="_blank" rel="noopener">${esc((c.title || '').replace(/^File:/, '').replace(/\.jpe?g$/i, ''))}</a>・${esc(c.artist || '佚名')}・${esc(c.license)}` : '';
function creditsDlg() {
  const wasPlaying = run && !run.paused && !busy; if (wasPlaying) pause();
  dlg(`<h2>照片來源</h2><p class="sub">遊戲照片都來自 Wikimedia Commons，依各作者的授權使用（B 圖是遊戲改過的版本）。點標題可以看原圖和授權。</p>
   <ol class="credits">${PHOTOS.map(p => `<li>${creditHTML(p.credit)}</li>`).join('')}</ol>
   <div class="btns"><button class="btn ghost" id="cClose" type="button">關閉</button></div>`, { tag: 'CREDITS', onClose: () => { if (wasPlaying) resume(); } });
  $('cClose').onclick = closeDlg;
}
$('bCredits').onclick = e => { e.preventDefault(); photosReady.then(creditsDlg); };

function pauseDlg() {
  if (!run || busy) return; pause();
  dlg(`<h2>暫停中</h2><p class="sub">第 ${run.level} 關・${esc(run.pz.name)}・分數 ${run.score}</p><p class="sub photo-credit">這張照片：${creditHTML(run.pz.credit)}</p>
   <div class="btns"><button class="btn pri" id="dGo" type="button">繼續找</button>
   <div class="row"><button class="btn ghost" id="dNew" type="button">${ti('redo')}重新開一局</button><button class="btn ghost" id="dEnd" type="button">結束這局</button></div>
   <a class="btn ghost" href="../">${ti('home')}回桌遊俱樂部</a></div>`, { tag: 'PAUSE', onClose: () => resume() });
  $('dGo').onclick = closeDlg;
  $('dNew').onclick = () => { onDlgClose = null; $('dlg').hidden = true; club.end({ mode: 'solo', score: run.score, result: `過關：${run.level - 1} 關`, quit: true }); newRun(); startLevel(); };
  $('dEnd').onclick = () => { onDlgClose = null; $('dlg').hidden = true; showResult(); };
}
$('bPause').onclick = pauseDlg;
document.addEventListener('visibilitychange', () => { if (document.hidden && run && !run.paused && !busy) pauseDlg(); });

function showResult() {
  pause(); busy = false;
  const cleared = run.level - 1, best = store.get('best', 0), rec = run.score > best;
  if (rec) store.set('best', run.score); store.set('bestLv', Math.max(store.get('bestLv', 0), cleared));
  club.end({ mode: 'solo', score: run.score, result: `過關：${cleared} 關`, secs: Math.round((Date.now() - run.t0) / 1000), won: cleared > 0 ? true : undefined });
  dlg(`<h2>這局結束</h2>${rec && run.score > 0 ? '<span class="newrec">新紀錄！</span>' : ''}
   <div class="stats"><div><small>過了</small><b>${cleared}</b><small>關</small></div><div><small>自己找到</small><b>${run.foundAll}</b><small>個</small></div><div><small>分數</small><b>${run.score}</b><small>最高 ${Math.max(best, run.score)}</small></div></div>
   <p class="sub">每一局的關卡都是新的隨機題目，再來一局看看能不能過更多關！</p><p class="sub photo-credit">最後一張照片：${creditHTML(run.pz.credit)}</p>
   <div class="btns"><button class="btn pri" id="rAgain" type="button">再來一局</button>
   <div class="row"><button class="btn ghost" id="rShare" type="button">${ti('gift')}拿道具券</button><button class="btn ghost" id="rMenu" type="button">回首頁</button></div></div>`, { tag: 'RESULT' });
  $('rAgain').onclick = () => { onDlgClose = null; $('dlg').hidden = true; newRun(); startLevel(); };
  $('rMenu').onclick = () => { onDlgClose = null; $('dlg').hidden = true; toMenu(); };
  $('rShare').onclick = () => { onDlgClose = null; $('dlg').hidden = true; shareDlg('', toMenu); };
}
function toMenu() { pause(); run = null; $('game').hidden = true; $('zoom').hidden = true; $('menu').hidden = false; drawBest(); }

// 分享大廳拿道具券
function shareDlg(why = '', after) {
  const wasPlaying = run && !run.paused && !busy; if (wasPlaying) pause();
  const s = ref.state, url = ref.link();
  const text = '桌遊俱樂部有找不同、大富翁、麻將、象棋…免費線上玩！點這個連結登入就能幫我拿道具 🙏';
  const enc = encodeURIComponent;
  dlg(`<h2>${why ? esc(why) : '邀朋友拿道具'}</h2>
   <p>把<b>桌遊俱樂部大廳</b>的連結傳給朋友。朋友點開登入後，你就得到 <b>1 張道具券</b>，一張可以換任一種道具 1 個。</p>
   <p class="sub">每按一次分享最多算 <b>3 位</b>朋友（每位朋友只算一次）。</p>
   <p class="sub">目前道具券 <b>${s.coupons}</b> 張・已經有 <b>${s.friends}</b> 位朋友幫過你</p>
   <div class="linkbox"><span id="sUrl">${esc(url)}</span><button class="ib" id="sCopy" type="button" aria-label="複製連結">${ti('copy')}</button></div>
   <div class="btns">${navigator.share ? `<button class="btn pri" id="sNative" type="button">${ti('share')}傳給朋友</button>` : ''}
   <div class="row"><a class="btn line" target="_blank" rel="noopener" href="https://line.me/R/share?text=${enc(text + '\n' + url)}">LINE</a><a class="btn fb" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${enc(url)}">Facebook</a></div>
   <button class="btn ghost" id="sClose" type="button">${wasPlaying ? '回去繼續找' : '關閉'}</button></div>
   ${s.uid ? '' : '<p class="sub">（要先在桌遊俱樂部登入，朋友才算得到你頭上）</p>'}`, { tag: '邀朋友', onClose: () => { if (wasPlaying) resume(); if (after) after(); } });
  const copy = async () => { try { await navigator.clipboard.writeText(url); toast('連結已複製，貼給朋友吧'); } catch { toast('請長按連結複製'); } };
  $('sCopy').onclick = copy;
  if ($('sNative')) $('sNative').onclick = async () => { try { await navigator.share({ title: '桌遊俱樂部', text, url }); } catch (e) { if (e && e.name !== 'AbortError') copy(); } };
  $('sClose').onclick = closeDlg;
}

// ---------- 首頁 ----------
function drawBest() { const b = store.get('best', 0), l = store.get('bestLv', 0); $('best').textContent = b ? `最高分 ${b}・最多過 ${l} 關` : ''; }
drawBest();
$('bStart').onclick = () => { newRun(); startLevel(); tone(660, 0.05); };
$('bShareM').onclick = () => shareDlg();

// 自動測試用：window.__spot
window.__spot = { get run() { return run; }, found: i => found(i, 1), timeUp: () => timeUp(), useTool, setTime: t => { run.time = t; drawTime(); }, render, layout };
