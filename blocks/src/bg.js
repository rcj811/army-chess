// 背景：整面俄羅斯方塊——方塊一格一格往下掉、轉動、堆疊，排滿就閃光消除
import { drawBlock } from './draw.js';

const TETRO = [
  { c: '#3ee6ff', s: [[0, 1], [1, 1], [2, 1], [3, 1]] },   // I
  { c: '#ffd02a', s: [[0, 0], [1, 0], [0, 1], [1, 1]] },   // O
  { c: '#b05cff', s: [[1, 0], [0, 1], [1, 1], [2, 1]] },   // T
  { c: '#2fd36b', s: [[1, 0], [2, 0], [0, 1], [1, 1]] },   // S
  { c: '#ff4d5e', s: [[0, 0], [1, 0], [1, 1], [2, 1]] },   // Z
  { c: '#3d8bff', s: [[0, 0], [0, 1], [1, 1], [2, 1]] },   // J
  { c: '#ff9a1f', s: [[2, 0], [0, 1], [1, 1], [2, 1]] },   // L
];
const rot = (s, r) => { let o = s; for (let i = 0; i < r; i++) o = o.map(([x, y]) => [2 - y, x]); const mx = Math.min(...o.map(p => p[0])), my = Math.min(...o.map(p => p[1])); return o.map(([x, y]) => [x - mx, y - my]); };

export function startBackground(cv) {
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W, H, cs, cols, rows, grid, falling = [], flashes = [], lastT = 0, acc = 0, paused = false, dpr = 1;
  let shine = 0;
  function resize() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cs = Math.max(22, Math.round(Math.min(W, H) / 22));
    cols = Math.ceil(W / cs); rows = Math.ceil(H / cs) + 1;
    grid = Array.from({ length: rows }, () => new Array(cols).fill(null));
    // 一開始就有點堆疊，比較好看
    for (let y = rows - 1; y > rows - 1 - Math.floor(rows * 0.22); y--) for (let x = 0; x < cols; x++) if (Math.random() < 0.72) grid[y][x] = TETRO[(Math.random() * 7) | 0].c;
    falling = [];
  }
  const fits = (p, gx, gy) => p.s.every(([x, y]) => { const X = gx + x, Y = gy + y; return X >= 0 && X < cols && Y < rows && (Y < 0 || !grid[Y][X]); });
  function spawn() {
    const t = TETRO[(Math.random() * 7) | 0], r = (Math.random() * 4) | 0, s = rot(t.s, r);
    const w = Math.max(...s.map(p => p[0])) + 1;
    // 挑幾個位置裡落點最低的，比較容易排滿一行
    let best = null;
    for (let k = 0; k < 4; k++) {
      const gx = (Math.random() * (cols - w + 1)) | 0; let gy = -2;
      while (fits({ s }, gx, gy + 1)) gy++;
      if (!best || gy > best.land) best = { gx, land: gy };
    }
    const target = best.gx;
    falling.push({ c: t.c, s, base: t.s, r, gx: Math.max(0, Math.min(cols - w, target + ((Math.random() * 5) | 0) - 2)), tx: target, gy: -3, speed: 0.6 + Math.random() * 0.8, t: 0 });
  }
  function lock(p) {
    for (const [x, y] of p.s) { const Y = p.gy + y; if (Y >= 0) grid[Y][p.gx + x] = p.c; }
    const full = [];
    for (let y = 0; y < rows; y++) if (grid[y].every(v => v)) full.push(y);
    if (full.length) clearRows(full);
    // 堆太高就從底部消幾行（Tetris！）
    const top = grid.findIndex(r => r.some(v => v));
    if (top >= 0 && top < rows * 0.5) clearRows([rows - 1, rows - 2, rows - 3, rows - 4]);
  }
  function clearRows(ys) {
    flashes.push({ ys: ys.slice(), t: 0 });
    shine = 1;
    setTimeout(() => {
      ys.sort((a, b) => a - b);
      for (const y of ys) { grid.splice(y, 1); grid.unshift(new Array(cols).fill(null)); }
    }, 260);
  }
  function step(dt) {
    if (falling.length < Math.max(3, Math.round(cols / 7)) && Math.random() < dt * 1.6) spawn();
    for (const p of falling) {
      p.t += dt * p.speed * 4;
      while (p.t >= 1) {
        p.t -= 1;
        // 偶爾往目標左右移、轉一下
        if (p.gx !== p.tx && Math.random() < 0.5) { const nx = p.gx + Math.sign(p.tx - p.gx); if (fits(p, nx, p.gy)) p.gx = nx; }
        else if (Math.random() < 0.12) { const s2 = rot(p.base, (p.r + 1) & 3); if (fits({ s: s2 }, p.gx, p.gy)) { p.r = (p.r + 1) & 3; p.s = s2; } }
        if (fits(p, p.gx, p.gy + 1)) p.gy++;
        else { lock(p); p.dead = true; break; }
      }
    }
    falling = falling.filter(p => !p.dead);
    for (const f of flashes) f.t += dt;
    flashes = flashes.filter(f => f.t < 0.5);
    shine = Math.max(0, shine - dt * 2);
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a0f30'); g.addColorStop(1, '#170a33');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // 格線
    ctx.strokeStyle = 'rgba(120,150,255,.07)'; ctx.lineWidth = 1; ctx.beginPath();
    for (let x = 0; x <= cols; x++) { ctx.moveTo(x * cs + 0.5, 0); ctx.lineTo(x * cs + 0.5, H); }
    for (let y = 0; y <= rows; y++) { ctx.moveTo(0, H - y * cs + 0.5); ctx.lineTo(W, H - y * cs + 0.5); }
    ctx.stroke();
    const oy = H - rows * cs;
    ctx.globalAlpha = 0.55;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (grid[y][x]) drawBlock(ctx, x * cs, oy + y * cs, cs, grid[y][x]);
    ctx.globalAlpha = 0.75;
    for (const p of falling) for (const [x, y] of p.s) drawBlock(ctx, (p.gx + x) * cs, oy + (p.gy + y) * cs, cs, p.c);
    ctx.globalAlpha = 1;
    for (const f of flashes) {
      const a = Math.max(0, 1 - f.t / 0.5);
      ctx.fillStyle = `rgba(255,255,255,${a * 0.75})`;
      for (const y of f.ys) ctx.fillRect(0, oy + y * cs, W, cs);
    }
    if (shine > 0) { ctx.fillStyle = `rgba(120,200,255,${shine * 0.08})`; ctx.fillRect(0, 0, W, H); }
  }
  function frame(t) {
    requestAnimationFrame(frame);
    if (paused) { lastT = t; return; }
    const dt = Math.min(0.1, (t - lastT) / 1000 || 0);
    acc += dt;
    if (acc < 1 / 30) return;   // 背景 30 fps 就夠了
    step(acc); acc = 0; lastT = t; draw();
  }
  resize(); addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { paused = document.hidden; });
  if (reduce) { draw(); return; }
  requestAnimationFrame(t => { lastT = t; frame(t); });
}
