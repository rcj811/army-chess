// 桌遊俱樂部首頁：依 games.js 自動排出遊戲架
import { GAMES, COMING, CATS } from './games.js';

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

// ===== 招牌燈泡 =====
function bulbs() {
  const el = $('bulbs'); el.innerHTML = '';
  const w = el.clientWidth, h = el.clientHeight, gap = 26;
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
function props() {
  const el = $('props'); el.innerHTML = '';
  const W = innerWidth, H = Math.max(innerHeight, document.body.scrollHeight);
  const kinds = [['chip', '#c8322b'], ['chip', '#2456a8'], ['chip', '#2f8a57'], ['meeple', '#e0a21e'], ['meeple', '#c8322b'], ['card', '#c8322b', '♥'], ['card', '#222', '♠'], ['coin'], ['coin'], ['pawn', '#8a3ab8'], ['tank'], ['house'], ['chip', '#222'], ['meeple', '#2456a8']];
  const n = W < 700 ? 9 : 18;
  for (let i = 0; i < n; i++) {
    const [k, a, b] = kinds[i % kinds.length];
    const d = document.createElement('div'); d.className = 'prop'; d.innerHTML = SVG[k](a, b);
    // 放在左右兩側，避開中間的遊戲架
    const side = i % 2 ? 1 : 0;
    const x = side ? W - 20 - Math.random() * Math.max(60, (W - 1180) / 2 + 40) : Math.random() * Math.max(60, (W - 1180) / 2 + 40) - 20;
    d.style.left = x + 'px'; d.style.top = (60 + Math.random() * (H - 140)) + 'px';
    d.style.transform = `rotate(${Math.round(Math.random() * 60 - 30)}deg)`;
    d.style.setProperty('--r2', Math.round(Math.random() * 20 - 10) + 'deg');
    d.style.animationDelay = (-Math.random() * 7) + 's'; d.style.animationDuration = (5 + Math.random() * 5) + 's';
    d.style.opacity = W < 700 ? 0.5 : 0.9;
    el.appendChild(d);
  }
}

// ===== 統計與分類 =====
$('stats').innerHTML = [`<b>${GAMES.length}</b> 款遊戲`, '🤖 可跟電腦玩', '🌐 線上開房', '💯 完全免費'].map(t => `<div class="stat">${t}</div>`).join('');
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
  bindBoxes();
}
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
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) { remember(el.dataset.id); return; }
      e.preventDefault(); remember(el.dataset.id); fanfare(); confetti(e.clientX, e.clientY);
      el.style.transform = 'perspective(900px) scale(.96)';
      setTimeout(() => { location.href = el.href; }, 550);
    });
  });
}

// ===== 最近玩過 =====
function remember(id) { const r = store.get('recent', []).filter(x => x !== id); r.unshift(id); store.set('recent', r.slice(0, 6)); }
function drawRecent() {
  const r = store.get('recent', []).map(id => GAMES.find(g => g.id === id)).filter(Boolean);
  $('recentWrap').hidden = !r.length;
  $('recent').innerHTML = r.map(g => `<a class="rcard" href="${esc(g.url)}" style="--c:${esc(g.color)}">${g.img ? `<img src="${esc(g.img)}" alt="">` : `<span style="font-size:30px">${esc(g.icon)}</span>`}<div><b>${esc(g.name)}</b><small>再玩一次 ▶</small></div></a>`).join('');
  $('recent').querySelectorAll('a').forEach(a => a.addEventListener('click', () => blip(880)));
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

// ===== 開始 =====
drawCats(); drawGrid(); drawRecent();
requestAnimationFrame(() => { bulbs(); props(); });
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { bulbs(); props(); drawGrid(); }, 200); });
// 從遊戲按上一頁回來時，重新整理「最近玩過」
addEventListener('pageshow', () => { drawRecent(); document.querySelectorAll('.box').forEach(b => { b.style.transform = ''; }); });
