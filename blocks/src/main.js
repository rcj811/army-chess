// 方塊領地：畫面流程（選單、棋盤、托盤、拖曳放置、電腦、悔棋、提示、線上房間、結算）
import { PIECES, ORIENTS, TMAP, NP, SETUPS, SIZES, SIZE_NAMES, newGame, play, replay, isLegal, explain, genMoves, anchors, enc, dec, cellsOf, score, ranking, leftSquares } from './rules.js';
import { LEVELS } from './ai.js';
import { drawBlock } from './draw.js';
import { startBackground } from './bg.js';
import { sfx, sound, startMusic } from './audio.js';
import { createOnline } from '../../shared/online.js';
import { yourTurn as bigTurn } from '../../shared/your-turn.js';
import { joinClub } from '../../shared/club-gate-game.js';

const $ = id => document.getElementById(id);
const VERSION = typeof __VERSION__ !== 'undefined' ? __VERSION__ : 'dev';
// 桌遊俱樂部：來客數限制、對局紀錄、意見回饋、錯誤回報（後台看得到）
const club = joinClub('blocks', VERSION, { back: '../', getNick: () => store.get('nick', '') });
const store = {
  get(k, d) { try { const v = localStorage.getItem('bk_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('bk_' + k, JSON.stringify(v)); } catch { /* 無痕 */ } },
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
startBackground($('bg'));
$('ver').textContent = VERSION;

// ===== 設定 =====
const cfg = Object.assign({ mode: 'ai', np: 2, human: 1, level: 'normal', watchLv: 'hard', fast: false, size: 0 }, store.get('cfg', {}));
const boardN = () => SIZES[cfg.np][cfg.size] || SIZES[cfg.np][0];
if (cfg.mode === 'online') cfg.mode = 'ai';
const saveCfg = () => store.set('cfg', { ...cfg, mode: cfg.mode === 'online' ? 'ai' : cfg.mode });
let nick = store.get('nick', '');
try {
  const m = location.hash.match(/club=([\w-]+)/);
  if (m) {
    const d = JSON.parse(decodeURIComponent(escape(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')))));
    if (d.n) { nick = String(d.n).slice(0, 12); store.set('nick', nick); }
    history.replaceState(null, '', location.pathname + location.search);
  }
} catch { /* 格式不對就算了 */ }
const stats = store.get('stats', {});

// ===== 電腦（背景執行緒） =====
let worker = null, reqId = 0;
const pending = new Map();
function aiMove(gg, level, time = 1200) {
  if (!worker) {
    worker = new Worker(typeof __AIWORKER__ !== 'undefined' ? __AIWORKER__ : 'aiworker.js', { type: 'module' });
    worker.onmessage = e => { const r = pending.get(e.data.id); if (r) { pending.delete(e.data.id); r(e.data.move); } };
  }
  const id = ++reqId;
  return new Promise(res => { pending.set(id, res); worker.postMessage({ id, np: gg.np, n: gg.n, moves: gg.history.map(h => [h.from, h.to]), level, time }); });
}

// ===== 對局狀態 =====
let g = newGame(cfg.np, boardN()), gen = 0, busy = false;
// sel：手上拿著的方塊 { p, t, x, y }（x,y = 方塊「中心格」在棋盤上的位置）
let sel = null, fx = null, lastCells = null, lastAt = 0, particles = [], stuck = new Set(), anchorSet = [];
const ON = () => cfg.mode === 'online';
const meColor = () => (cfg.mode === 'ai' ? (g.np === 4 ? 1 : cfg.human) : ON() ? online.myColor : null);
const isAI = c => cfg.mode === 'watch' || (cfg.mode === 'ai' && c !== meColor());
const myTurn = () => !g.over && !busy && meColor() != null && g.turn === meColor();
const colorOf = c => SETUPS[g.np].colors[c - 1];
const levelOf = () => (cfg.mode === 'watch' ? cfg.watchLv : cfg.level);
function who(c) {
  if (ON()) return (online.nameOf(c) || SETUPS[2].names[c - 1]) + (c === online.myColor ? '（你）' : '');
  if (cfg.mode === 'watch') return SETUPS[g.np].names[c - 1];
  return c === meColor() ? (nick || '你') : '電腦' + (g.np === 4 ? SETUPS[4].names[c - 1].slice(0, 1) : '');
}

// ===== 版面：直式（棋盤在上、托盤在下）或橫式（左右） =====
const boardCv = $('board'), bctx = boardCv.getContext('2d');
let cell = 20, bpx = 280, dpr = 1;
function layout() {
  const top = $('players').closest('.top').getBoundingClientRect();
  const topH = top.bottom + 6, barH = innerHeight - document.querySelector('.bar').getBoundingClientRect().top + 6;
  document.documentElement.style.setProperty('--playTop', topH + 'px');
  document.documentElement.style.setProperty('--playBot', barH + 'px');
  document.documentElement.style.setProperty('--topH', (top.height) + 'px');
  const W = innerWidth - 16, H = innerHeight - topH - barH - 6;
  const wide = W > H * 1.15;
  $('play').classList.toggle('wide', wide);
  let size;
  if (wide) {
    const sideW = Math.min(300, Math.max(200, W * 0.3));
    size = Math.min(H - 12, W - sideW - 30);
    $('side').style.width = sideW + 'px';
  } else {
    // 托盤 7 欄 3 列＋按鈕列
    size = Math.min(W - 12, 620);
    const trayH = (size / 7) * 3 + 8 + 46 + 18;
    if (size + 12 + trayH + 8 > H) size = Math.max(180, (H - 12 - 8 - 46 - 18 - 8) / (1 + 3 / 7));
    $('side').style.width = (size + 12) + 'px';
  }
  dpr = Math.min(2.5, devicePixelRatio || 1);
  cell = Math.floor(size / g.n); bpx = cell * g.n;
  boardCv.style.width = boardCv.style.height = bpx + 'px';
  boardCv.width = boardCv.height = Math.round(bpx * dpr);
  bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawTray();
  // 訊息泡泡：直式蓋在標題那一行；橫式放在托盤下面的空位，都不擋到棋盤
  const R = document.documentElement.style;
  if (wide) { const sr = $('side').getBoundingClientRect(); R.setProperty('--bubL', (sr.left + sr.width / 2) + 'px'); R.setProperty('--bubT', Math.min(sr.bottom + 10, innerHeight - barH - 44) + 'px'); }
  else { const lr = document.querySelector('.logo').getBoundingClientRect(); R.setProperty('--bubL', '50%'); R.setProperty('--bubT', Math.max(2, lr.top - 2) + 'px'); }
}
addEventListener('resize', () => { layout(); });

// ===== 棋盤繪製 =====
let t0 = performance.now(), lastWhy = '', e2HintTimer = null;
function render(now) {
  requestAnimationFrame(render);
  const t = (now - t0) / 1000, n = g.n, b = g.board;
  const c = bctx;
  c.clearRect(0, 0, bpx, bpx);
  c.fillStyle = '#0d1440'; c.fillRect(0, 0, bpx, bpx);
  // 格子
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    c.fillStyle = (x + y) % 2 ? '#141c52' : '#111848';
    c.fillRect(x * cell, y * cell, cell, cell);
  }
  c.strokeStyle = 'rgba(140,170,255,.12)'; c.lineWidth = 1; c.beginPath();
  for (let i = 0; i <= n; i++) { c.moveTo(i * cell + 0.5, 0); c.lineTo(i * cell + 0.5, bpx); c.moveTo(0, i * cell + 0.5); c.lineTo(bpx, i * cell + 0.5); }
  c.stroke();
  // 起點
  g.starts.forEach(([x, y], i) => {
    if (b[y * n + x]) return;
    const col = colorOf(i + 1), pulse = 0.5 + 0.5 * Math.sin(t * 3 + i);
    c.save(); c.shadowColor = col; c.shadowBlur = 8 + pulse * 10;
    c.strokeStyle = col; c.lineWidth = 2; c.strokeRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6);
    c.fillStyle = col; c.font = `900 ${cell * 0.62}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('★', x * cell + cell / 2, y * cell + cell / 2 + 1);
    c.restore();
  });
  // 已放的方塊（正在掉落的那塊先不畫）
  const hidden = fx ? new Set(fx.cells) : null;
  for (let i = 0; i < n * n; i++) if (b[i] && !(hidden && hidden.has(i))) drawBlock(c, (i % n) * cell, ((i / n) | 0) * cell, cell, colorOf(b[i]));
  // 最後一步：發光外框
  if (lastCells && !fx) {
    const a = Math.max(0.25, 1 - (now - lastAt) / 1500);
    outline(c, lastCells, `rgba(255,255,255,${a})`, 2, colorOf(b[lastCells[0]] || 1));
  }
  // 能長出去的角
  if (myTurn() && anchorSet.length) {
    const col = colorOf(g.turn), pulse = 0.55 + 0.45 * Math.sin(t * 4);
    c.save(); c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 8;
    c.globalAlpha = 0.45 + pulse * 0.4;
    for (const i of anchorSet) { c.beginPath(); c.arc((i % n) * cell + cell / 2, ((i / n) | 0) * cell + cell / 2, Math.max(2, cell * 0.14), 0, 7); c.fill(); }
    c.restore();
  }
  // 手上的方塊（虛影）
  if (sel && myTurn()) {
    const pl = placement(sel);
    if (pl) {
      const ok = pl.ok, col = colorOf(g.turn);
      c.save(); c.globalAlpha = ok ? 0.55 + 0.15 * Math.sin(t * 6) : 0.35;
      for (const [x, y] of pl.cells) drawBlock(c, x * cell, y * cell, cell, ok ? col : '#ff4d5e');
      c.restore();
      outline(c, pl.cells.map(([x, y]) => y * n + x), ok ? '#fff' : '#ff4d5e', 2, ok ? col : '#ff4d5e', !ok);
      // 放不下的原因：把卡住的那幾格用紅框閃給你看
      if (!ok) {
        const why = explain(g, g.turn, pl.from, pl.to), a = 0.8 + 0.2 * Math.sin(t * 8);
        for (const i of why.bad) {
          const X = (i % n) * cell, Y = ((i / n) | 0) * cell;
          c.save(); c.strokeStyle = `rgba(255,60,80,${a})`; c.lineWidth = 3; c.shadowColor = '#ff3c50'; c.shadowBlur = 12;
          c.strokeRect(X + 2, Y + 2, cell - 4, cell - 4);
          c.lineWidth = 2.5; c.beginPath(); c.moveTo(X + cell * 0.3, Y + cell * 0.3); c.lineTo(X + cell * 0.7, Y + cell * 0.7); c.moveTo(X + cell * 0.7, Y + cell * 0.3); c.lineTo(X + cell * 0.3, Y + cell * 0.7); c.stroke();
          c.restore();
        }
        // 原因直接寫在方塊旁邊
        const short = { occupied: '已經有方塊', edge: '同色不能邊碰邊', start: '要蓋住 ★ 起點', corner: '要角碰角接上', off: '超出棋盤', used: '已用過' }[why.reason] || '';
        if (short) {
          const xs = pl.cells.map(q => q[0]), ys = pl.cells.map(q => q[1]);
          const fs = Math.max(12, Math.min(16, cell * 0.42));
          c.save(); c.font = `900 ${fs}px "Noto Sans TC", system-ui`;
          const label = '✋ ' + short, w = c.measureText(label).width + 14, h = fs + 10;
          let lx = ((Math.min(...xs) + Math.max(...xs) + 1) / 2) * cell - w / 2, ly = Math.min(...ys) * cell - h - 4;
          if (ly < 2) ly = (Math.max(...ys) + 1) * cell + 4;
          lx = Math.max(2, Math.min(bpx - w - 2, lx));
          c.fillStyle = 'rgba(120,10,30,.92)'; c.strokeStyle = '#ff6b7d'; c.lineWidth = 1.5;
          c.beginPath(); c.roundRect ? c.roundRect(lx, ly, w, h, 6) : c.rect(lx, ly, w, h); c.fill(); c.stroke();
          c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(label, lx + 7, ly + h / 2 + 1);
          c.restore();
        }
        if (why.text !== lastWhy) { lastWhy = why.text; if (e2HintTimer) clearTimeout(e2HintTimer); e2HintTimer = setTimeout(() => { if (sel && myTurn() && !placement(sel).ok && lastWhy) say('✋ ' + lastWhy, 'warn', 2600); }, 700); }
      } else lastWhy = '';
    }
  }
  // 掉落動畫
  if (fx) {
    const k = Math.min(1, (now - fx.t0) / fx.dur), e = k * k;
    const dy = (1 - e) * -fx.drop * cell;
    c.save(); c.shadowColor = fx.col; c.shadowBlur = 14;
    for (const i of fx.cells) drawBlock(c, (i % n) * cell, ((i / n) | 0) * cell + dy, cell, fx.col);
    c.restore();
    if (k >= 1) { const done = fx.done; fx = null; done(); }
  }
  // 火花
  if (particles.length) {
    c.save();
    for (const p of particles) {
      p.vy += 600 * 0.016; p.x += p.vx * 0.016; p.y += p.vy * 0.016; p.life -= 0.016;
      c.globalAlpha = Math.max(0, p.life / p.max); c.fillStyle = p.col;
      c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    c.restore();
    particles = particles.filter(p => p.life > 0);
  }
}
function outline(c, idx, stroke, w, glow, dash) {
  const n = g.n, set = new Set(idx);
  c.save(); c.strokeStyle = stroke; c.lineWidth = w; c.shadowColor = glow; c.shadowBlur = 10; if (dash) c.setLineDash([4, 3]);
  c.beginPath();
  for (const i of idx) {
    const x = i % n, y = (i / n) | 0, X = x * cell, Y = y * cell;
    if (!set.has(i - n) || y === 0) { c.moveTo(X, Y); c.lineTo(X + cell, Y); }
    if (!set.has(i + n) || y === n - 1) { c.moveTo(X, Y + cell); c.lineTo(X + cell, Y + cell); }
    if (x === 0 || !set.has(i - 1)) { c.moveTo(X, Y); c.lineTo(X, Y + cell); }
    if (x === n - 1 || !set.has(i + 1)) { c.moveTo(X + cell, Y); c.lineTo(X + cell, Y + cell); }
  }
  c.stroke(); c.restore();
}
requestAnimationFrame(render);

// ===== 手上方塊的位置計算 =====
const orientOf = s => ORIENTS[s.p][TMAP[s.p][s.t]];
function pivotOf(o) {
  const cx = o.cells.reduce((a, q) => a + q[0], 0) / o.cells.length, cy = o.cells.reduce((a, q) => a + q[1], 0) / o.cells.length;
  let best = o.cells[0], bd = 1e9;
  for (const q of o.cells) { const d = (q[0] - cx) ** 2 + (q[1] - cy) ** 2; if (d < bd) { bd = d; best = q; } }
  return best;
}
// 依 sel 算出左上角、格子、是否合法
function placement(s) {
  const o = orientOf(s), pv = pivotOf(o), n = g.n;
  const x0 = Math.max(0, Math.min(n - o.w, s.x - pv[0])), y0 = Math.max(0, Math.min(n - o.h, s.y - pv[1]));
  const from = enc(s.p, TMAP[s.p][s.t]), to = y0 * n + x0;
  return { from, to, x0, y0, cells: o.cells.map(([x, y]) => [x + x0, y + y0]), ok: isLegal(g, g.turn, from, to) };
}
// 找附近（半徑 r 內）能放的位置；找到就移過去
function snap(r = 1) {
  if (!sel) return false;
  if (placement(sel).ok) return true;
  let best = null;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const s = { ...sel, x: sel.x + dx, y: sel.y + dy };
    if (s.x < 0 || s.y < 0 || s.x >= g.n || s.y >= g.n) continue;
    if (placement(s).ok) { const d = dx * dx + dy * dy; if (!best || d < best.d) best = { s, d }; }
  }
  if (best) { sel = best.s; return true; }
  return false;
}
// 拿起方塊：自動擺到一個能放的地方（靠近 near，沒有就挑最好的角）
function autoPlace(p, near) {
  const c = g.turn, moves = genMoves(g, c, Infinity, p);
  if (!moves.length) return false;
  const n = g.n;
  const want = sel && sel.p === p ? TMAP[p][sel.t] : null;
  const ctr = near || centerOfAnchors();
  let best = null;
  for (const [from, to] of moves) {
    const [, k] = dec(from), o = ORIENTS[p][k], pv = pivotOf(o);
    const x = to % n + pv[0], y = ((to / n) | 0) + pv[1];
    const d = (x - ctr[0]) ** 2 + (y - ctr[1]) ** 2 + (want != null && k !== want ? 40 : 0);
    if (!best || d < best.d) best = { d, k, x, y };
  }
  const t = TMAP[p].indexOf(best.k);
  sel = { p, t, x: best.x, y: best.y };
  return true;
}
function centerOfAnchors() {
  if (!anchorSet.length) return [g.n / 2, g.n / 2];
  const n = g.n, cx = g.n / 2;
  // 挑最靠中央的角
  let best = anchorSet[0], bd = 1e9;
  for (const i of anchorSet) { const d = (i % n - cx) ** 2 + (((i / n) | 0) - cx) ** 2; if (d < bd) { bd = d; best = i; } }
  return [best % n, (best / n) | 0];
}

// ===== 托盤 =====
const trayEl = $('tray');
function drawTray() {
  const c = meColor() ?? g.turn, col = colorOf(c);
  trayEl.style.setProperty('--c', col);
  if (!trayEl.children.length) {
    for (const p of PIECES) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'tile'; b.dataset.p = p.id; b.title = p.name;
      b.appendChild(document.createElement('canvas'));
      trayEl.appendChild(b);
    }
  }
  const tw = trayEl.firstChild.getBoundingClientRect().width || 44;
  const d = Math.min(2.5, devicePixelRatio || 1);
  for (const el of trayEl.children) {
    const p = +el.dataset.p, cv = el.firstChild, S = Math.round(tw * d);
    if (cv.width !== S) { cv.width = cv.height = S; }
    const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, S, S);
    const t = sel && sel.p === p ? sel.t : 0, o = ORIENTS[p][TMAP[p][t]];
    const cs = Math.floor((S * 0.84) / 5);
    const ox = (S - o.w * cs) / 2, oy = (S - o.h * cs) / 2;
    for (const [qx, qy] of o.cells) drawBlock(x, ox + qx * cs, oy + qy * cs, cs, col);
    el.classList.toggle('used', !g.left[c][p]);
    el.classList.toggle('sel', !!sel && sel.p === p);
    el.classList.toggle('stuck', g.left[c][p] && stuck.has(p));
  }
  trayEl.classList.toggle('off', !myTurn());
  const left = g.left[c].filter(Boolean).length;
  $('trayHead').innerHTML = `<span>${meColor() != null ? '你的方塊' : SETUPS[g.np].names[c - 1] + '的方塊'}</span><span>剩 ${left} 塊・${leftSquares(g, c)} 格</span>`;
  const can = myTurn() && !!sel;
  $('rot').disabled = $('flip').disabled = $('cancel').disabled = !can;
  $('place').disabled = !can; $('place').classList.toggle('no', can && !placement(sel).ok);
}
function refreshStuck() {
  stuck = new Set(); anchorSet = [];
  if (!myTurn()) return;
  const c = g.turn;
  anchorSet = anchors(g, c);
  for (let p = 0; p < NP; p++) if (g.left[c][p] && !genMoves(g, c, 1, p).length) stuck.add(p);
}
function pick(p) {
  if (!myTurn() || !g.left[g.turn][p]) return;
  if (sel && sel.p === p) { rotate(1); return; }
  if (stuck.has(p)) { sfx.bad(); say('這塊現在放不下了，換一塊吧', 'warn'); }
  const keepPos = sel ? [sel.x, sel.y] : null;
  sel = { p, t: 0, x: 0, y: 0 };
  if (!autoPlace(p, keepPos)) { sel = { p, t: 0, x: keepPos ? keepPos[0] : g.n >> 1, y: keepPos ? keepPos[1] : g.n >> 1 }; }
  sfx.select(); drawTray();
}
function rotate(dir) {
  if (!sel) return;
  const r = sel.t & 3, f = sel.t & 4;
  sel = { ...sel, t: f | ((r + (dir > 0 ? 1 : 3)) & 3) };
  snap(2); sfx.rotate(); drawTray();
}
function flip() {
  if (!sel) return;
  sel = { ...sel, t: sel.t ^ 4 }; snap(2); sfx.rotate(); drawTray();
}
function cancel() { sel = null; drawTray(); }
function confirmPlace() {
  if (!myTurn() || !sel) return;
  const pl = placement(sel);
  if (!pl.ok) {
    const why = explain(g, g.turn, pl.from, pl.to);
    sfx.bad(); shake();
    // 旁邊一格就能放的話，幫你移過去（不會自己放下）
    const before = { ...sel };
    if (snap(1) && (sel.x !== before.x || sel.y !== before.y)) { say(`✋ ${why.text} → 已移到旁邊能放的位置，再按一次放下`, 'warn', 3600); drawTray(); }
    else say('✋ ' + why.text, 'warn', 3600);
    return;
  }
  sel = null;
  doMove(pl.from, pl.to);
}

// ===== 棋盤操作：滑鼠移動＋點擊；手指拖曳（相對移動）＋點一下放下 =====
let drag = null;
function cellAt(e, lift = 0) {
  const r = boardCv.getBoundingClientRect();
  return [Math.floor((e.clientX - r.left) / cell), Math.floor((e.clientY - r.top) / cell - lift)];
}
function inBoard(e) { const r = boardCv.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom; }
function setPos(x, y, doSnap) {
  if (!sel) return;
  x = Math.max(0, Math.min(g.n - 1, x)); y = Math.max(0, Math.min(g.n - 1, y));
  if (x === sel.x && y === sel.y) return;
  sel = { ...sel, x, y };
  if (doSnap) snap(1);
  sfx.move(); drawTray();
}
boardCv.addEventListener('contextmenu', e => { e.preventDefault(); if (sel) rotate(1); });
boardCv.addEventListener('wheel', e => { if (!sel) return; e.preventDefault(); rotate(e.deltaY > 0 ? 1 : -1); }, { passive: false });
boardCv.addEventListener('pointermove', e => {
  if (!sel || !myTurn()) return;
  if (e.pointerType === 'mouse' && !drag) { const [x, y] = cellAt(e); setPos(x, y, false); return; }
  if (drag && drag.id === e.pointerId) {
    const dx = Math.round((e.clientX - drag.sx) / cell), dy = Math.round((e.clientY - drag.sy) / cell);
    if (Math.abs(e.clientX - drag.sx) + Math.abs(e.clientY - drag.sy) > 8) drag.moved = true;
    if (drag.moved) setPos(drag.x + dx, drag.y + dy, true);
  }
});
boardCv.addEventListener('pointerdown', e => {
  startMusic();
  if (!sel || !myTurn()) { if (myTurn() && !sel) say('先從下面挑一塊方塊 👇'); return; }
  if (e.button === 2) return;
  if (e.pointerType === 'mouse') { const [x, y] = cellAt(e); setPos(x, y, false); confirmPlace(); return; }
  boardCv.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: sel.x, y: sel.y, moved: false };
});
boardCv.addEventListener('pointerup', e => {
  if (!drag || drag.id !== e.pointerId) return;
  const d = drag; drag = null;
  if (d.moved || !sel) return;
  // 點一下：點在方塊上＝放下；點在別處＝把方塊移過去
  const [x, y] = cellAt(e), pl = placement(sel);
  if (pl.cells.some(([cx, cy]) => cx === x && cy === y)) confirmPlace();
  else setPos(x, y, true);
});
boardCv.addEventListener('pointercancel', () => { drag = null; });

// 從托盤直接拖到棋盤上（手指的話方塊會浮在手指上方，不會被擋住）
let trayDrag = null;
trayEl.addEventListener('pointerdown', e => {
  startMusic();
  const t = e.target.closest('.tile'); if (!t) return;
  const p = +t.dataset.p;
  const already = sel && sel.p === p;
  pick(p);
  if (!sel || sel.p !== p) return;
  trayDrag = { id: e.pointerId, p, touch: e.pointerType !== 'mouse', entered: false, already };
});
addEventListener('pointermove', e => {
  if (!trayDrag || trayDrag.id !== e.pointerId || !sel) return;
  if (!inBoard(e)) return;
  trayDrag.entered = true;
  const [x, y] = cellAt(e, trayDrag.touch ? 2 : 0);
  setPos(x, y, true);
});
addEventListener('pointerup', e => {
  if (!trayDrag || trayDrag.id !== e.pointerId) return;
  const d = trayDrag; trayDrag = null;
  if (d.entered && !d.touch && inBoard(e)) confirmPlace();
});

$('rot').onclick = () => rotate(1);
$('flip').onclick = flip;
$('cancel').onclick = cancel;
$('place').onclick = confirmPlace;
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || !$('menu').hidden) return;
  const k = e.key.toLowerCase();
  if (k === 'r' || k === ' ') { e.preventDefault(); rotate(e.shiftKey ? -1 : 1); }
  else if (k === 'f') flip();
  else if (k === 'escape') cancel();
  else if (k === 'enter') confirmPlace();
  else if (sel && k.startsWith('arrow')) { e.preventDefault(); const d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; setPos(sel.x + d[0], sel.y + d[1], false); }
});

// ===== 提示、訊息、特效 =====
let sayTimer = null;
function say(text, tone = '', ms = 2600) {
  const b = $('bubble');
  b.textContent = text; b.className = 'bubble show ' + tone;
  if (tone === 'me') b.style.setProperty('--c', colorOf(g.turn));
  void b.offsetWidth; b.classList.add('pop');
  clearTimeout(sayTimer); if (ms) sayTimer = setTimeout(() => b.classList.remove('show'), ms);
}
function shake() { const w = $('boardWrap'); w.classList.remove('shake'); void w.offsetWidth; w.classList.add('shake'); }
function burst(cells, col, k = 1) {
  const n = g.n;
  for (const i of cells) for (let j = 0; j < 6 * k; j++) {
    particles.push({ x: (i % n + 0.5) * cell, y: (((i / n) | 0) + 0.5) * cell, vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 260 - 40, s: Math.max(2, cell * 0.18 * Math.random() + 2), col: Math.random() < 0.3 ? '#fff' : col, life: 0.6 + Math.random() * 0.4, max: 1 });
  }
}

// ===== 玩家列 =====
function hud() {
  const el = $('players');
  let html = '';
  for (let c = 1; c <= g.np; c++) {
    const out = g.done[c] && !g.over;
    html += `<div class="pc ${!g.over && g.turn === c ? 'turn' : ''} ${out ? 'out' : ''}" style="--c:${colorOf(c)}">
      <span class="sq" style="background:${colorOf(c)}"></span>
      <div><div class="nm">${esc(who(c))} <span class="think">${isAI(c) ? '🤔' : '✋'}</span></div><div class="sc"><b>${score(g, c)}</b> 分・剩 ${g.left[c].filter(Boolean).length} 塊${out ? '・結束' : ''}</div></div></div>`;
  }
  const relayout = el.childElementCount !== g.np;
  el.innerHTML = html; el.classList.toggle('four', g.np === 4);
  if (relayout) layout();
  $('undo').disabled = cfg.mode !== 'ai' || !g.history.some(h => h.c === meColor());
  $('hint').disabled = !myTurn();
  $('restart').innerHTML = ON() ? (g.over ? '🔄<span>再來</span>' : '🏳️<span>認輸</span>') : '🔄<span>重來</span>';
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// ===== 下一步、輪流 =====
function doMove(from, to, fromNet = false) {
  const my = gen;
  const c = g.turn, cells = cellsOf(g, from, to), size = PIECES[dec(from)[0]].size;
  if (ON() && !fromNet) online.move(from, to, g.history.length);
  busy = true; sel = null; drawTray(); hud();
  return new Promise(res => {
    const fast = cfg.mode === 'watch' && cfg.fast;
    fx = { cells, col: colorOf(c), t0: performance.now(), dur: fast ? 90 : 230, drop: fast ? 1 : 2.4, done: () => {
      if (my !== gen) { res(); return; }
      let info;
      try { info = play(g, from, to); } catch (e) { console.error(e); busy = false; res(); return; }
      lastCells = cells; lastAt = performance.now();
      sfx.place(size); if (size === 5) sfx.big();
      burst(cells, colorOf(c), size === 5 ? 1.5 : 1); shake();
      if (info.passed.length) {
        sfx.pass();
        say(info.passed.map(p => `${who(p)}`).join('、') + ' 放不下了，跳過', 'warn', 2400);
      }
      busy = false; refreshStuck(); hud(); drawTray();
      res(); next();
    } };
  });
}
async function next() {
  hud(); drawTray();
  if (g.over) { finish(); return; }
  const c = g.turn, my = gen;
  if (ON()) {
    if (c === online.myColor) yourTurn(); else say(`等 ${online.nameOf(c) || '對手'} 下…${online.oppOnline() ? '' : '（對方斷線中）'}`, '', 0);
    return;
  }
  if (isAI(c)) {
    busy = true; hud(); drawTray();
    const lv = levelOf();
    const [mv] = await Promise.all([aiMove(g, lv, lv === 'master' ? 1500 : 800), sleep(cfg.mode === 'watch' && cfg.fast ? 0 : 380)]);
    if (my !== gen) return;
    busy = false;
    if (!mv) return;
    await doMove(mv[0], mv[1]);
  } else yourTurn();
}
function yourTurn() {
  refreshStuck(); drawTray(); hud();
  sfx.turn();
  say(g.placed[g.turn] === 0 ? '輪到你！第一塊要蓋住 ★ 起點' : '輪到你了！挑一塊方塊 👇', 'me', 2200);
  if (cfg.mode !== 'watch') bigTurn({ sub: g.placed[g.turn] === 0 ? '第一塊要蓋住 ★ 起點' : '挑一塊方塊放上去', color: '#2f6fe0', key: `bk:${gen}:${ON() ? netGid : 0}:${g.history.length}` });
}
function finish() {
  sel = null; busy = false; drawTray(); hud();
  const r = ranking(g), me = meColor();
  try { club.end({ mode: cfg.mode, level: ON() ? undefined : levelOf(), np: g.np, size: g.n, won: cfg.mode === 'watch' ? undefined : g.winner === me, draw: g.winner === 0, reason: g.reason, moves: g.history.length, result: r.map(x => x.score).join('：') }, ON() ? 'net' + netGid : 'g' + gen); } catch (e) { console.warn(e); }
  let title, win = false;
  if (cfg.mode === 'watch') title = g.winner ? `🏆 ${SETUPS[g.np].names[g.winner - 1]} 贏了！` : '🤝 平手！';
  else if (g.winner === 0) title = '🤝 平手！';
  else if (g.winner === me) { title = '🎉 你贏了！'; win = true; }
  else title = `😵 ${who(g.winner)} 贏了`;
  if (g.reason === 'resign') title += '（對手認輸）';
  if (cfg.mode === 'ai') {
    const k = `${g.np}_${g.n}_${cfg.level}`; const s = stats[k] || { w: 0, l: 0, d: 0 };
    if (g.winner === 0) s.d++; else if (win) s.w++; else s.l++;
    stats[k] = s; store.set('stats', stats);
  }
  const medals = ['🥇', '🥈', '🥉', '4'];
  $('resTitle').textContent = title;
  $('resList').innerHTML = r.map((x, i) => `<div class="r ${i === 0 && g.winner ? 'top1' : ''}"><span class="rk">${medals[i]}</span><span class="sq" style="background:${colorOf(x.c)}"></span><span class="nm">${esc(who(x.c))}<small>剩 ${x.left} 格${g.placed[x.c] === NP ? '・全部放完！' : ''}</small></span><span class="pt">${x.score}</span></div>`).join('');
  (win || cfg.mode === 'watch' ? sfx.win : g.winner === 0 ? sfx.start : sfx.lose)();
  if (win || cfg.mode === 'watch') { for (let i = 0; i < 4; i++) setTimeout(() => burst(Array.from({ length: 8 }, () => (Math.random() * g.n * g.n) | 0), ['#3d8bff', '#ffd02a', '#ff4d5e', '#2fd36b'][i], 2), i * 200); }
  setTimeout(() => { $('result').hidden = false; }, 900);
  say(title, win ? 'win' : '', 0);
}

// ===== 開局、悔棋、提示 =====
function startGame() {
  gen++; busy = false; sel = null; fx = null; lastCells = null; particles = [];
  g = cfg.mode === 'online' ? newGame(2) : newGame(cfg.np, boardN());
  try { if (cfg.mode !== 'online') club.start({ mode: cfg.mode, level: levelOf(), np: g.np, size: g.n }); } catch (e) { console.warn(e); }
  $('result').hidden = true; $('menu').hidden = true;
  layout(); refreshStuck(); hud(); drawTray();
  sfx.start(); startMusic();
  say(g.n !== SETUPS[g.np].n && cfg.mode !== 'online' ? `${SIZE_NAMES[cfg.size]}棋盤 ${g.n}×${g.n}，地盤更大了！` : cfg.mode === 'watch' ? '🍿 電腦對打開始！' : g.np === 4 ? '四人大混戰！你是藍方，先下' : (cfg.human === 1 ? '你是藍方，先下' : '你是橘方，電腦先下'), 'me', 1800);
  setTimeout(() => next(), 500);
}
$('undo').onclick = () => {
  if (cfg.mode !== 'ai' || !g.history.length) return;
  const me = meColor();
  let i = g.history.length - 1;
  while (i >= 0 && g.history[i].c !== me) i--;
  if (i < 0) return;
  gen++; busy = false; fx = null; sel = null;
  g = replay(g.np, g.history.slice(0, i), g.n);
  lastCells = g.history.length ? g.history[g.history.length - 1].cells : null; lastAt = performance.now();
  $('result').hidden = true; sfx.rotate(); say('↩️ 悔棋了', '', 1200);
  refreshStuck(); hud(); drawTray(); next();
};
$('hint').onclick = async () => {
  if (!myTurn()) return;
  const my = gen; $('hint').disabled = true;
  say('💡 想一下…', 'hint', 0);
  const mv = await aiMove(g, 'hard');
  if (my !== gen || !myTurn() || !mv) return;
  const [p, k] = dec(mv[0]), o = ORIENTS[p][k], pv = pivotOf(o);
  sel = { p, t: TMAP[p].indexOf(k), x: mv[1] % g.n + pv[0], y: ((mv[1] / g.n) | 0) + pv[1] };
  sfx.select(); drawTray(); hud();
  say('💡 試試這一塊，放這裡！', 'hint');
};
$('restart').onclick = () => {
  if (ON()) { if (g.over) online.rematch(); else if (confirm('要認輸嗎？（認輸後可以再來一局）')) online.resign(); return; }
  if (g.history.length && !g.over && !confirm('要重新開始嗎？')) return;
  startGame();
};
$('again').onclick = () => { if (ON()) { $('result').hidden = true; online.rematch(); say('等房主開新的一局…'); return; } startGame(); };
$('toMenu').onclick = () => { $('result').hidden = true; openMenu(); };
$('snd').onclick = () => {
  const l = sound.cycle();
  $('snd').innerHTML = ['🔇<span>靜音</span>', '🔈<span>音效</span>', '🎵<span>音樂</span>'][l];
  say(['已靜音', '只有音效', '音樂＋音效'][l], '', 1200);
};
$('snd').innerHTML = ['🔇<span>靜音</span>', '🔈<span>音效</span>', '🎵<span>音樂</span>'][sound.level];
$('rulesBtn').onclick = () => { $('rules').hidden = false; };
$('rulesClose').onclick = () => { $('rules').hidden = true; };
$('rules').onclick = e => { if (e.target.id === 'rules') $('rules').hidden = true; };

// ===== 選單 =====
const lvBtns = attr => Object.entries(LEVELS).map(([k, v]) => `<button type="button" data-${attr}="${k}">${v.name}</button>`).join('');
$('lvA').innerHTML = lvBtns('level'); $('lvW').innerHTML = lvBtns('wl');
function drawMenu() {
  const m = $('menu');
  m.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('on', b.dataset.mode === cfg.mode));
  m.querySelectorAll('.only').forEach(el => el.classList.toggle('show', [...el.classList].some(k => k === 'for-' + cfg.mode)));
  m.querySelectorAll('[data-np]').forEach(b => b.classList.toggle('on', +b.dataset.np === cfg.np));
  m.querySelector('.np2').style.display = cfg.np === 2 ? '' : 'none';
  m.querySelector('.np4').style.display = cfg.np === 4 ? '' : 'none';
  $('sizeSeg').innerHTML = SIZES[cfg.np].map((n, i) => `<button type="button" data-size="${i}" class="${i === cfg.size ? 'on' : ''}">${SIZE_NAMES[i]} ${n}×${n}</button>`).join('');
  m.querySelectorAll('[data-human]').forEach(b => b.classList.toggle('on', +b.dataset.human === cfg.human));
  m.querySelectorAll('[data-level]').forEach(b => b.classList.toggle('on', b.dataset.level === cfg.level));
  m.querySelectorAll('[data-wl]').forEach(b => b.classList.toggle('on', b.dataset.wl === cfg.watchLv));
  $('fast').checked = cfg.fast;
  const s = stats[`${cfg.np}_${boardN()}_${cfg.level}`];
  $('rec').textContent = s ? `戰績（${cfg.np} 人・${boardN()}×${boardN()}・${LEVELS[cfg.level].name}）：${s.w} 勝 ${s.l} 敗 ${s.d} 和` : '';
  $('go').textContent = cfg.mode === 'online' ? (online.inRoom ? '回到房間' : '建立／加入房間') : '開始！';
}
function openMenu() { drawMenu(); $('menu').hidden = false; }
$('menu').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mode) cfg.mode = b.dataset.mode;
  if (b.dataset.np) cfg.np = +b.dataset.np;
  if (b.dataset.size) cfg.size = +b.dataset.size;
  if (b.dataset.human) cfg.human = +b.dataset.human;
  if (b.dataset.level) cfg.level = b.dataset.level;
  if (b.dataset.wl) cfg.watchLv = b.dataset.wl;
  if (b.dataset.mode || b.dataset.np || b.dataset.size || b.dataset.human || b.dataset.level || b.dataset.wl) { sfx.select(); drawMenu(); }
});
$('fast').onchange = () => { cfg.fast = $('fast').checked; };
$('go').onclick = () => {
  startMusic();
  if (cfg.mode === 'online') { $('menu').hidden = true; online.open(); return; }
  if (online.inRoom) { if (!confirm('這樣會離開線上房間，確定嗎？')) return; quietLeave = true; online.leave(); }
  saveCfg(); startGame();
};
$('menuBtn').onclick = openMenu;
$('menuClose').onclick = () => { $('menu').hidden = true; if (cfg.mode === 'online' && !online.inRoom) { cfg.mode = 'ai'; } };

// ===== 線上房間 =====
let quietLeave = false, netQ = null, netBusy = false, netGid = null;
const online = createOnline({
  game: 'blocks', title: '方塊領地', version: VERSION,
  sides: [{ c: 1, name: '藍方' }, { c: 2, name: '橘方' }],
  newGame: () => newGame(2), play: (gg, f, t) => play(gg, f, t), replay: mv => replay(2, mv), other: c => 3 - c,
  getNick: () => nick, setNick: n => { nick = n; store.set('nick', n); },
  onState: st => { netQ = st; pumpNet(); },
  onLeave: back => {
    if (quietLeave) { quietLeave = false; return; }
    if (cfg.mode === 'online') { cfg.mode = 'ai'; gen++; netGid = null; busy = false; g = newGame(cfg.np, boardN()); sel = null; lastCells = null; layout(); refreshStuck(); hud(); drawTray(); $('result').hidden = true; say(back ? '' : '已離開房間'); }
    openMenu();
  },
  onToast: t => say(t, 'warn'),
});
const same = (h, mv) => h.length <= mv.length && h.every((r, i) => r.from === +mv[i][0] && r.to === +mv[i][1]);
document.addEventListener('visibilitychange', () => { if (!document.hidden && ON() && online.st) { netQ = online.st; pumpNet(); } });
async function pumpNet() {
  if (netBusy) return; netBusy = true;
  try {
    while (netQ) {
      const st = netQ; netQ = null; const mv = st.moves || [];
      if (cfg.mode !== 'online' || st.gid !== netGid || !same(g.history, mv) || document.hidden || mv.length - g.history.length > 2) {
        cfg.mode = 'online'; $('menu').hidden = true; $('rules').hidden = true;
        const fresh = st.gid !== netGid; netGid = st.gid;
        gen++; busy = false; sel = null; fx = null;
        g = replay(2, mv.map(([from, to]) => ({ from: +from, to: +to })));
        lastCells = g.history.length ? g.history[g.history.length - 1].cells : null;
        $('result').hidden = true; layout(); refreshStuck(); hud(); drawTray();
        if (fresh && !mv.length) { sfx.start(); startMusic(); say(online.myColor === 1 ? '你是藍方，先下' : '你是橘方，對手先下', 'me'); await sleep(700); }
        if (g.over) { finish(); continue; }
        if (!st.over) next();
      }
      while (g.history.length < mv.length) {
        while (busy) await sleep(50);
        if (netQ || g.history.length >= mv.length) break;
        if (!same(g.history, mv)) { netQ = st; break; }
        const [f, t] = mv[g.history.length];
        await doMove(+f, +t, true);
      }
      if (st.over && st.over.reason === 'resign' && !g.over) { gen++; busy = false; g.over = true; g.winner = st.over.winner; g.reason = 'resign'; finish(); }
      hud(); drawTray();
    }
  } finally { netBusy = false; }
}

// ===== 開始 =====
layout(); refreshStuck(); hud(); drawTray();
say('用方塊搶地盤！同色只能角碰角', '', 2400);
openMenu();
online.autoResume().then(ok => { if (ok) $('menu').hidden = true; });
if (location.hash === '#auto') { cfg.mode = 'watch'; cfg.fast = true; $('menu').hidden = true; startGame(); }
window.__bk = { get g() { return g; }, get sel() { return sel; }, cfg, online, get busy() { return busy; }, pick, rotate, flip, confirmPlace, setPos, placement: () => sel && placement(sel), genMoves: () => genMoves(g), doMove };

