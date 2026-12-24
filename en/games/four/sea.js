// 活的海底：魚群、鯊魚、海龜、水母、海草、氣泡、光束和水面，全畫在一張畫布上。底圖是 sea-wide / sea-tall.webp
// 每隻動物是 12 格的小圖（4×3），圖和模型怎麼來的見 scripts/plankade/four-art.mjs
const SZ = { mackerel: [150, 64], tuna: [250, 126], snapper: [230, 132], tang: [190, 110], azure: [190, 110], shark: [600, 250], hammer: [560, 240], turtle: [320, 200], jelly: [170, 300] };
const rnd = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2, HAZE = '#2391ae', still = matchMedia('(prefers-reduced-motion: reduce)'), pic = {};
const load = n => pic[n] || (pic[n] = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = n + '.webp'; }));
/** 越遠的越被海水染藍，先染好存起來，畫的時候就不用每格算 */
const tint = (img, a) => { if (!a) return img; const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = a; g.fillStyle = HAZE; g.fillRect(0, 0, c.width, c.height); return c; };
export function sea(cv) {
  const g = cv.getContext('2d', { alpha: true }); let W = 0, H = 0, D = 1, raf = 0, last = 0, dead = false, all = [], bub = [], dust = [], kelp = [], seen = 0, u = 1;
  const size = () => { const b = cv.getBoundingClientRect(); if (!b.width || !b.height) return false; D = Math.min(1.5, devicePixelRatio || 1); const w = Math.round(b.width * D), h = Math.round(b.height * D); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } W = b.width; H = b.height; u = Math.max(0.5, Math.min(1.15, Math.sqrt(W * H) / 1250)); return true; };
  // 一群魚：領頭的走一條緩慢起伏的線，其他人各自偏一點
  const add = (kind, n, { far, k, y, v, dir = Math.random() < 0.5 ? -1 : 1, spread = 0, at = Math.random() }) => load(kind).then(im => { if (dead) return; const t = tint(im, far); for (let i = 0; i < n; i++) all.push({ kind, im: t, far, k: k * rnd(0.88, 1.12), y, v, dir, at, ox: i ? rnd(-spread, spread) * 1.7 : 0, oy: i ? rnd(-spread, spread) * 0.55 : 0, ph: rnd(0, TAU), f: rnd(0, 12) }); all.sort((a, b) => b.far - a.far); }).catch(() => { /* 少一種魚沒關係 */ });
  function stock() {
    const big = W > 760; add('mackerel', big ? 16 : 9, { far: 0.5, k: 0.42, y: 0.24, v: 26, spread: 105, dir: 1 }); add('mackerel', big ? 13 : 6, { far: 0.2, k: 0.62, y: 0.6, v: 38, spread: 120, dir: -1 });
    add('hammer', 1, { far: 0.62, k: 0.5, y: 0.3, v: 20, dir: -1, at: 0.72 }); add('shark', 1, { far: 0.22, k: big ? 0.66 : 0.56, y: 0.47, v: 30, dir: 1, at: 0.06 }); add('turtle', 1, { far: 0.08, k: 0.72, y: 0.2, v: 17, dir: -1, at: 0.14 }); if (big) add('turtle', 1, { far: 0.42, k: 0.4, y: 0.42, v: 11, dir: -1, at: 0.9 });
    add('tuna', big ? 4 : 2, { far: 0.3, k: 0.6, y: 0.37, v: 44, spread: 130, dir: 1, at: 0.55 }); add('tang', big ? 6 : 3, { far: 0.06, k: 0.46, y: 0.74, v: 15, spread: 85, dir: 1, at: 0.12 }); add('azure', big ? 6 : 3, { far: 0.1, k: 0.44, y: 0.68, v: 17, spread: 90, dir: -1, at: 0.86 }); add('snapper', big ? 3 : 2, { far: 0.04, k: 0.62, y: 0.8, v: 20, spread: 105, dir: -1, at: 0.3 });
    load('jelly').then(im => { if (dead) return; const n = big ? 6 : 3; for (let i = 0; i < n; i++) { const far = [0, 0.3, 0.45][i % 3]; all.push({ kind: 'jelly', im: tint(im, far), far, k: [0.62, 0.42, 0.3][i % 3] * rnd(0.9, 1.1), jx: big ? [0.1, 0.9, 0.24, 0.79, 0.03, 0.97][i] : [0.08, 0.9, 0.55][i], jy: rnd(0.12, 0.5), ph: rnd(0, TAU), f: rnd(0, 12) }); } all.sort((a, b) => b.far - a.far); });
    Promise.all([load('kelp1'), load('kelp2')]).then(K => { if (dead) return; const X = big ? [[0.012, 1, 0], [0.045, 0.78, 1], [0.075, 0.9, 0], [0.925, 0.82, 0], [0.955, 1.02, 1], [0.985, 0.94, 0]] : [[0.02, 0.8, 0], [0.09, 0.6, 1], [0.97, 0.76, 0]]; kelp = X.map(([x, k, t]) => ({ im: K[t], x, k: k * (big ? 0.95 : 0.6), ph: rnd(0, TAU) })); });
    dust = Array.from({ length: big ? 70 : 34 }, () => ({ x: Math.random(), y: Math.random(), r: rnd(0.5, 1.7), v: rnd(3, 11), p: rnd(0, TAU) })); bub = [];
  }
  const puff = (x, y, n) => { for (let i = 0; i < n; i++) bub.push({ x: x + rnd(-16, 16), y: y + rnd(-6, 30), r: rnd(1.6, 6) * u, v: rnd(46, 100), p: rnd(0, TAU) }); };
  function frame(now) {
    const t = now / 1000, dt = Math.min(0.1, (now - last) / 1000 || 0.03); last = now; g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H);
    // 光束：從水面斜斜照下來，慢慢變亮變暗
    g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 8; i++) { const x = ((i * 0.137 + 0.04 + Math.sin(t * 0.05 + i) * 0.02) % 1) * W * 1.12, w = W * (0.018 + (i * 7 % 5) * 0.011) + 14, L = H * (0.62 + (i * 3 % 4) * 0.1), a = (0.5 + 0.5 * Math.sin(t * 0.32 + i * 2.1)) * 0.15 + 0.03, q = g.createLinearGradient(0, 0, 0, L); q.addColorStop(0, `rgba(210,252,255,${a})`); q.addColorStop(1, 'rgba(120,230,240,0)'); g.fillStyle = q; for (const s of [1, 0.55]) { g.beginPath(); g.moveTo(x - w * 0.4 * s, 0); g.lineTo(x + w * 0.4 * s, 0); g.lineTo(x - L * 0.3 + w * 1.5 * s, L); g.lineTo(x - L * 0.3 - w * 1.5 * s, L); g.fill(); } } g.restore();
    for (const a of all) {
      const [w, h] = SZ[a.kind], f = ((a.f + t * (a.kind === 'shark' || a.kind === 'hammer' ? 8 : a.kind === 'turtle' ? 5 : a.kind === 'jelly' ? 6.5 : 13)) % 12) | 0, k = a.k * u, sx = f % 4 * w, sy = (f / 4 | 0) * h; let x, y, tilt = 0, m = 1;
      if (a.kind === 'jelly') { x = a.jx * W + Math.sin(t * 0.13 + a.ph) * 24; y = (a.jy + Math.sin(t * 0.09 + a.ph) * 0.07) * H + Math.sin(t * 3.4 + a.f) * 3; tilt = Math.sin(t * 0.17 + a.ph) * 0.16; }
      else { const span = W + w * k + 520 * u, p = ((a.at + a.v * u * t / span) % 1) * span - w * k / 2 - 260 * u; x = (a.dir > 0 ? p : W - p) + a.ox * u + Math.sin(t * 0.5 + a.ph) * 10 * u; const s = Math.sin(t * 0.21 + a.at * 9); y = a.y * H + s * 18 * u + a.oy * u + Math.sin(t * 0.8 + a.ph) * 5 * u; tilt = Math.cos(t * 0.21 + a.at * 9) * 0.045 * a.dir; m = a.dir; }
      if (x < -w * k || x > W + w * k) continue; g.save(); g.translate(x, y); g.rotate(tilt); g.scale(m * k, k); if (a.kind === 'jelly') g.globalAlpha = 0.86; g.drawImage(a.im, sx, sy, w, h, -w / 2, -h / 2, w, h); g.restore();
    }
    for (const q of kelp) { const n = 22, hh = q.im.height * q.k * u * 0.9, ww = q.im.width * q.k * u * 0.9, s = q.im.height / n, base = H + 6; for (let i = 0; i < n; i++) { const e = 1 - i / n, b = Math.sin(t * 0.8 + q.ph - e * 2.6) * e * e * 24 * u; g.drawImage(q.im, 0, i * s, q.im.width, s, q.x * W - ww / 2 + b, base - hh + i * hh / n, ww, hh / n + 1); } }
    g.fillStyle = 'rgba(226,250,250,.5)'; for (const d of dust) { d.y = (d.y + d.v * dt / H) % 1; g.globalAlpha = 0.25 + 0.25 * Math.sin(t + d.p); g.beginPath(); g.arc(d.x * W + Math.sin(t * 0.3 + d.p) * 14, d.y * H, d.r, 0, TAU); g.fill(); } g.globalAlpha = 1;
    if (Math.random() < dt * 0.45) puff(rnd(0.03, 0.97) * W, H * rnd(0.82, 0.97), 5 + Math.random() * 5 | 0);
    bub = bub.filter(b => { b.y -= b.v * dt; b.x += Math.sin(t * 5 + b.p) * 12 * dt; if (b.y < 6) return false; const q = g.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.4, 0, b.x, b.y, b.r); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(0.35, 'rgba(210,248,255,.14)'); q.addColorStop(0.85, 'rgba(200,244,255,.24)'); q.addColorStop(1, 'rgba(255,255,255,.8)'); g.fillStyle = q; g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); return true; });
  }
  const tick = now => { raf = 0; if (dead) return; raf = requestAnimationFrame(tick); if (now - seen < 30) return; seen = now; if (size()) frame(now); };
  if (size()) stock(); else requestAnimationFrame(() => { if (size()) stock(); });
  if (still.matches) { const once = () => { if (!dead && size()) frame(26000); }; setTimeout(once, 900); setTimeout(once, 3000); addEventListener('resize', once); } else raf = requestAnimationFrame(tick);
  return { puff(x, y, n = 12) { if (still.matches) return; const b = cv.getBoundingClientRect(); puff(x - b.left, y - b.top, n); }, stop() { dead = true; cancelAnimationFrame(raf); } };
}
