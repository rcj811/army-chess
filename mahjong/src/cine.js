// 胡牌大特效：蓋在牌桌上的一層 2D 畫布。
// 流程：烏雲雷電 → 依贏家五行來一場天災 → 大字砸下來 → 金光（自摸再加金幣雨、煙火）
//   水：大海嘯淹沒牌桌　火：火山爆發、隕石　土：天崩地裂、整個畫面碎掉　木：龍捲風捲走牌　金：萬劍齊發
// 胡：天雷劈向放槍的人，砸一個大字；自摸：整桌牌炸飛，兩個字連砸
import { EL } from './zodiac.js';
const R = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)), TAU = Math.PI * 2;
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lin = (t, a, b) => cl((t - a) / (b - a)), out = x => 1 - (1 - x) ** 3, inn = x => x * x * x;
function sprite(size, f) { const c = document.createElement('canvas'); c.width = c.height = size; f(c.getContext('2d'), size); return c; }
const glow = (a, b) => sprite(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, a); r.addColorStop(0.4, b); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });

export class Cine {
  /** hooks：shake(力道)、boom(力道) 牌炸飛、sound(名稱, 選項)、frame() 目前牌桌畫面、atlas() 牌面圖、done() */
  constructor(cv, hooks) { this.cv = cv; this.g = cv.getContext('2d'); this.k = hooks; this.on = false; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; this.q = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 0.7 : 1; this.slow = 0; }
  // 這一格要噴幾顆粒子：依經過的時間算（不受螢幕更新率影響），跑不動的裝置自動減量
  m(n) { const x = n * Math.min(3, this.dt * 60) * this.q; return Math.floor(x) + (Math.random() < x % 1 ? 1 : 0); }
  // 跟不上時降低畫布解析度和粒子量；座標用邏輯尺寸，所以中途切換不會跳動
  tune(dt) { this.slow = dt > 0.03 ? this.slow + 1 : Math.max(0, this.slow - 0.5); if (this.slow > 6 && this.q > 0.35) { this.q = Math.max(0.35, this.q * 0.72); this.slow = 0; this.res(); } }
  res() { this.rs = 0.35 + 0.65 * this.q; this.cv.width = Math.round(this.W * this.rs); this.cv.height = Math.round(this.H * this.rs); }
  get len() { return this.o ? this.hit + (this.o.self ? 3.1 : 2.4) + (this.n > 2 ? 0.5 : 0) : 0; }
  /** o = { text, self, el, name, tai, pic, target:{x,y}|null, w, h } */
  play(o) {
    this.o = o; this.on = true; this.t = 0; this.n = o.text.length; this.hit = this.calm ? 0.4 : o.self ? 2.55 : 2.25; this.fired = new Set(); this.size(o.w, o.h); this.cv.hidden = false;
    this.p = []; this.bolts = []; this.flash = 0; this.shards = null; this.E = EL[o.el];
    if (!this.sp) this.sp = { fire: glow('rgba(255,244,190,1)', 'rgba(255,110,20,.6)'), smoke: glow('rgba(90,70,66,.55)', 'rgba(50,36,34,.3)'), cloud: glow('rgba(70,72,96,.9)', 'rgba(34,34,52,.6)'), white: glow('rgba(255,255,255,1)', 'rgba(200,225,255,.35)'), gold: glow('rgba(255,250,210,1)', 'rgba(255,190,50,.5)') };
    this.sky = document.createElement('canvas'); this.sky.width = 512; this.sky.height = 160; { const q = this.sky.getContext('2d'); for (let i = 0; i < 16; i++) { const w = R(130, 270); q.drawImage(this.sp.cloud, R(-40, 552) - w / 2, R(-20, 45) - w * 0.3, w, w * 0.6); } } this.gl = {}; this.seed = R(99);
    if (o.img) this.img = o.img; const im = new Image(); im.src = o.pic; this.pic = im;
    if (document.fonts) document.fonts.load('100px MjBrush', o.text).catch(() => {});
  }
  size(w, h) { const s = Math.min(1, 1100 / w); this.W = Math.round(w * s); this.H = Math.round(h * s); this.s = s; this.res(); }
  stop() { if (!this.on) return; this.on = false; this.cv.hidden = true; this.k.done(); }
  once(id, t, f) { if (this.t >= t && !this.fired.has(id)) { this.fired.add(id); f(); } }
  bolt(x, y, x0 = x + R(-0.25, 0.25) * this.W, gold) {
    const path = (ax, ay, bx, by, n) => { let l = [[ax, ay], [bx, by]]; for (let d = (by - ay) * 0.22, i = 0; i < n; i++, d *= 0.55) { const q = [l[0]]; for (let j = 1; j < l.length; j++) { const [a, b] = [l[j - 1], l[j]]; q.push([(a[0] + b[0]) / 2 + R(-d, d), (a[1] + b[1]) / 2 + R(-d, d) * 0.3], b); } l = q; } return l; };
    const m = path(x0, -20, x, y, 6), br = []; for (let i = 0; i < 6; i++) { const q = m[Math.floor(R(8, 50))]; br.push(path(q[0], q[1], q[0] + R(-0.22, 0.22) * this.W, q[1] + R(0.12, 0.34) * this.H, 4)); }
    this.bolts.push({ m, br, t: this.t, gold }); this.flash = Math.max(this.flash, this.calm ? 0.1 : 0.5); for (let i = 0; i < 26; i++) this.add({ x, y, vx: R(-1, 1) * this.H, vy: R(-1.1, 0.1) * this.H, g: 2 * this.H, l: R(0.3, 0.8), k: 'spark', c: gold ? '#ffe27a' : '#cfe6ff' });
    this.k.sound('thunder', { vol: 0.9, rate: R(0.9, 1.15) }); this.k.shake(0.9);
  }
  add(p) { p.t = 0; this.p.push(p); if (this.p.length > 520) this.p.splice(0, this.p.length - 520); }
  // ---------- 每一格 ----------
  draw(dt) {
    if (!this.on) return; this.t += dt; this.dt = dt; if (this.t > 0.2) this.tune(dt); const { g, W, H, t, o, hit } = this; if (t > this.len) return this.stop();
    if (!this.calm) {
      this.once('b1', 0.12, () => this.bolt(W * R(0.15, 0.35), H * 0.55)); this.once('b2', 0.62, () => this.bolt(W * R(0.65, 0.85), H * 0.5));
      this.once('el', 0.45, () => this.k.sound(o.el, { vol: 1 })); if (o.self) this.once('boom', 0.95, () => { this.k.boom(1); this.k.shake(1.4); });
      if (o.self) this.once('b3', 1.35, () => this.bolt(W * 0.5, H * 0.6, W * 0.5, true));
      if (!o.self && o.target) this.once('b4', 1.75, () => { this.bolt(o.target.x * this.s, Math.max(H * 0.12, o.target.y * this.s + H * 0.08), undefined, true); this.k.zap(); });
    }
    g.setTransform(this.rs, 0, 0, this.rs, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    const end = 1 - lin(t, this.len - 0.35, this.len); g.globalAlpha = 1;
    // 天色變暗、烏雲壓頂
    const dk = lin(t, 0, 0.35) * end; let q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, `rgba(6,6,22,${0.86 * dk})`); q.addColorStop(1, `rgba(10,4,14,${0.42 * dk})`); g.fillStyle = q; g.fillRect(0, 0, W, H);
    g.globalAlpha = dk; g.drawImage(this.sky, (-0.1 + Math.sin(t * 0.5) * 0.04) * W, 0, W * 1.2, H * 0.55); g.drawImage(this.sky, (1.1 + Math.sin(t * 0.8) * 0.04) * W, 0, -W * 1.2, H * 0.42); g.globalAlpha = 1;
    if (!this.calm) { const d = lin(t, 0.4, hit); g.save(); this[o.el](d, dt, end); g.restore(); }
    this.parts(dt); this.drawBolts();
    this.word(dt, end);
    if (this.flash > 0.01) { g.globalAlpha = this.flash; g.fillStyle = '#eef4ff'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; this.flash *= Math.exp(-dt * 9); }
  }
  drawBolts() {
    const { g, H } = this; g.lineCap = g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter'; this.bolts = this.bolts.filter(b => this.t - b.t < 0.42);
    const line = l => { g.beginPath(); l.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
    for (const b of this.bolts) { const a = 1 - (this.t - b.t) / 0.42; for (const [w, c, x] of [[0.05, b.gold ? 'rgba(255,170,30,.28)' : 'rgba(90,130,255,.28)', 1], [0.018, b.gold ? 'rgba(255,220,110,.8)' : 'rgba(160,195,255,.8)', 1], [0.007, '#fff', 1]]) { g.globalAlpha = a * x; g.strokeStyle = c; g.lineWidth = w * H; line(b.m); g.lineWidth = w * H * 0.4; b.br.forEach(line); } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  parts(dt) {
    const { g, H } = this, at = this.k.atlas(); this.p = this.p.filter(p => (p.t += dt) < p.l);
    for (const p of this.p) {
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.y > H * 1.4 || p.x < -0.3 * this.W || p.x > 1.3 * this.W) { p.l = 0; continue; } const a = 1 - p.t / p.l; g.globalAlpha = cl(a * 1.6);
      if (p.k === 'spark') { g.globalCompositeOperation = 'lighter'; g.strokeStyle = p.c; g.lineWidth = H * 0.005 * (p.s || 1); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035); g.stroke(); }
      else if (p.k === 'spr') { g.globalCompositeOperation = p.add ? 'lighter' : 'source-over'; const s = p.s * H * (p.grow ? 1 + p.t / p.l * p.grow : 1); g.drawImage(this.sp[p.i], p.x - s / 2, p.y - s / 2, s, s); }
      else if (p.k === 'drop') { g.globalCompositeOperation = 'source-over'; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.s * H, 0, TAU); g.fill(); }
      else {
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = cl(a * 4); g.save(); g.translate(p.x, p.y); g.rotate(p.r + p.w * p.t); const s = p.s * H;
        if (p.k === 'coin') { const c = Math.cos(p.t * p.w * 1.4); g.scale(Math.max(0.12, Math.abs(c)), 1); g.fillStyle = '#b87408'; g.beginPath(); g.arc(0, s * 0.07, s, 0, TAU); g.fill(); g.fillStyle = c > 0 ? '#ffd84a' : '#f3b521'; g.beginPath(); g.arc(0, 0, s, 0, TAU); g.fill(); g.strokeStyle = '#fff3b0'; g.lineWidth = s * 0.13; g.beginPath(); g.arc(0, 0, s * 0.76, 0, TAU); g.stroke(); g.fillStyle = '#8a5204'; g.fillRect(-s * 0.25, -s * 0.25, s * 0.5, s * 0.5); }
        else if (p.k === 'leaf') { g.scale(1, Math.cos(p.t * 5 + p.r)); g.fillStyle = p.c; g.beginPath(); g.ellipse(0, 0, s, s * 0.42, 0, 0, TAU); g.fill(); }
        else if (p.k === 'rock') { g.fillStyle = p.c; g.beginPath(); for (let i = 0; i < 6; i++) { const b = i / 6 * TAU, d = s * (0.7 + 0.3 * Math.sin(i * 7 + p.r * 9)); g.lineTo(Math.cos(b) * d, Math.sin(b) * d); } g.fill(); }
        else if (p.k === 'tile' && at) { g.scale(Math.cos(p.t * p.w * 0.6) * 0.5 + 0.75, 1); g.fillStyle = '#0008'; g.fillRect(-s * 0.46, -s * 0.62, s, s * 1.36); const cw = at.width / 8, ch = at.height / 6; g.drawImage(at, p.n % 8 * cw, Math.floor(p.n / 8) * ch, cw, ch, -s / 2, -s * 0.68, s, s * 1.36); }
        g.restore();
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  tiles(n, f) { for (let i = 0; i < n; i++) this.add({ k: 'tile', n: Math.floor(R(34)), r: R(TAU), w: R(-9, 9), s: R(0.05, 0.11), ...f(i) }); }

  // ---------- 水：海嘯 ----------
  water(d, dt, end) {
    const { g, W, H, t } = this, lv = lin(d, 0.12, 0.98) ** 1.3 * 1.1 - inn(lin(t, this.hit - 0.1, this.hit + 0.9)) * 1.3; if (lv <= -0.1) return; const front = lin(d, 0, 0.92) * 1.55 - 0.3;
    if (d > 0.04 && d < 0.97) { this.k.shake(0.35); for (let i = this.m(5); i > 0; i--) { const x = (front + R(-0.12, 0.06)) * W; this.add({ k: 'drop', x, y: H * (0.9 - lv) - H * R(0.1, 0.5), vx: R(0.1, 0.9) * W, vy: -R(0.1, 0.8) * H, g: 2.2 * H, l: R(0.5, 1.1), s: R(0.004, 0.016), c: R() < 0.6 ? '#eaf8ff' : '#8fd6ff' }); } if (R() < dt * 9) this.tiles(1, () => ({ x: front * W, y: H * (0.8 - lv * 0.5), vx: R(0.3, 0.9) * W, vy: -R(0.5, 1) * H, g: 1.7 * H, l: 1.5 })); }
    const C = [['#0b2f7e', '#061a4c'], ['#1253b5', '#0a2f78'], ['#1f7fe0', '#0f4a9e'], ['#49b4ff', '#1a66c2']];
    for (let L = 0; L < 4; L++) {
      const off = (3 - L) * 0.075, pts = []; for (let i = 0; i <= 48; i++) { const x = i / 48, f = front - L * 0.06, c = Math.exp(-(((x - f) / (x > f ? 0.08 : 0.3)) ** 2)) * 0.74 * (1 - lin(d, 0.82, 1)); pts.push([x * W, H * (1 - (lv * (x < f + 0.1 || d > 0.9 ? 1 : cl(1 - (x - f - 0.1) * 6)) - off * 0.6) - c) + Math.sin(x * 14 + t * (5 + L) + L * 2) * H * 0.018 + Math.sin(x * 31 - t * 7) * H * 0.008]); }
      const q = g.createLinearGradient(0, H * (0.6 - lv), 0, H); q.addColorStop(0, C[L][0]); q.addColorStop(1, C[L][1]); g.globalAlpha = L < 3 ? 0.9 : 0.72; g.fillStyle = q; g.beginPath(); g.moveTo(0, H + 9); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(W, H + 9); g.fill();
      g.globalAlpha = 0.9; g.strokeStyle = L === 3 ? '#ffffff' : 'rgba(190,230,255,.6)'; g.lineWidth = H * (L === 3 ? 0.02 : 0.008); g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
      if (L === 3) { g.fillStyle = '#fff'; for (let i = 0; i < 48; i += 1) { const p = pts[i], r = H * (0.012 + 0.02 * Math.abs(Math.sin(i * 3.7 + t * 4))); g.globalAlpha = 0.75; g.beginPath(); g.arc(p[0], p[1] + r * 0.3, r, 0, TAU); g.fill(); } }
    }
    // 水裡的漩渦，把牌一起捲走
    const im = this.k.atlas(), vt = lin(d, 0.3, 0.6) * (1 - lin(t, this.hit - 0.05, this.hit + 0.25)); if (vt > 0) { const vx = W * 0.46, vy = H * 0.66; g.save(); g.lineCap = 'round'; for (let i = 0; i < 30; i++) { const rr = (i + 1) / 30, a = t * (9 - rr * 5) + i * 1.3; g.globalAlpha = vt * (0.65 - rr * 0.4); g.strokeStyle = i % 3 ? '#bfe9ff' : '#ffffff'; g.lineWidth = H * 0.009 * (1.2 - rr * 0.6); g.beginPath(); g.ellipse(vx, vy, rr * W * 0.42, rr * H * 0.3, 0, a, a + 1.7); g.stroke(); } if (im) for (let i = 0; i < 22; i++) { const rr = 1 - ((t * 0.35 + i * 0.137) % 1), a = t * (8 - rr * 4) + i * 2.1, q2 = H * 0.1 * (0.35 + rr * 0.7), cw = im.width / 8, ch = im.height / 6, n = (i * 5) % 34; g.save(); g.globalAlpha = vt; g.translate(vx + Math.cos(a) * rr * W * 0.4, vy + Math.sin(a) * rr * H * 0.28); g.rotate(a * 1.3); g.drawImage(im, n % 8 * cw, Math.floor(n / 8) * ch, cw, ch, -q2 / 2, -q2 * 0.68, q2, q2 * 1.36); g.restore(); } g.restore(); }
    g.globalAlpha = 0.5; g.strokeStyle = '#d8f2ff'; g.lineWidth = 2; for (let i = 0; i < 26; i++) { const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * W, y = H - ((t * 0.5 + i * 0.137) % 1) * H * lv; g.beginPath(); g.arc(x + Math.sin(t * 4 + i) * 6, y, H * (0.004 + (i % 5) * 0.003), 0, TAU); g.stroke(); }
  }
  // ---------- 火：火山爆發 ----------
  fire(d, dt, end) {
    const { g, W, H, t } = this, k = lin(d, 0, 0.35) * (1 - lin(t, this.hit + 0.4, this.len)); g.globalCompositeOperation = 'lighter'; let q = g.createLinearGradient(0, H, 0, 0); q.addColorStop(0, `rgba(255,90,10,${0.75 * k})`); q.addColorStop(0.5, `rgba(200,30,0,${0.35 * k})`); q.addColorStop(1, 'rgba(60,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    if (k > 0.05) { this.k.shake(0.3 * k); for (let i = this.m(4); i > 0; i--) this.add({ k: 'spr', i: 'fire', add: 1, x: R(W), y: H * R(1, 1.1), vx: R(-0.05, 0.05) * W, vy: -R(0.35, 1.0) * H * (0.5 + k * 0.6), l: R(0.5, 1), s: R(0.2, 0.42), grow: -0.7 }); }
    // 中央火柱
    if (d > 0.3 && t < this.hit + 0.2) for (let i = this.m(4); i > 0; i--) { this.add({ k: 'spr', i: 'fire', add: 1, x: W / 2 + R(-0.04, 0.04) * W, y: H * 0.85, vx: R(-0.22, 0.22) * W, vy: -R(0.9, 1.7) * H, g: 1.1 * H, l: R(0.6, 1.1), s: R(0.1, 0.26) }); if (R() < 0.35) this.add({ k: 'rock', x: W / 2, y: H * 0.8, vx: R(-0.6, 0.6) * W, vy: -R(0.8, 1.5) * H, g: 1.9 * H, l: 1.6, s: R(0.012, 0.04), r: R(9), w: R(-9, 9), c: '#3a1208' }); if (R() < 0.1) this.tiles(1, () => ({ x: W / 2, y: H * 0.7, vx: R(-0.6, 0.6) * W, vy: -R(0.9, 1.4) * H, g: 1.6 * H, l: 1.7 })); }
    // 隕石
    for (let i = 0; i < 6; i++) { const s = 0.5 + i * 0.27, x = (t - s) / 0.42, tx = W * (0.1 + ((i * 0.37) % 0.85)), ty = H * (0.5 + (i % 3) * 0.13); if (x > 0 && x < 1) { const px = tx + (1 - x) * W * 0.4, py = ty - (1 - x) * H * 1.1; g.globalAlpha = 1; for (let j = 0; j < 9; j++) { const r = H * (0.17 - j * 0.014); g.globalAlpha = 1 - j / 9; g.drawImage(this.sp.fire, px + j * W * 0.013 - r / 2, py - j * H * 0.036 - r / 2, r, r); } } if (x >= 1) this.once('m' + i, 0, () => { this.k.shake(1); for (let j = 0; j < 8 + 10 * this.q; j++) this.add({ k: 'spr', i: 'fire', add: 1, x: tx, y: ty, vx: R(-0.4, 0.4) * W, vy: R(-0.8, 0.2) * H, l: R(0.3, 0.7), s: R(0.08, 0.3), grow: 0.5 }); }); }
  }
  // ---------- 土：天崩地裂，畫面碎掉 ----------
  earth(d, dt, end) {
    const { g, W, H, t } = this, br = 0.62; if (d > 0) this.k.shake(d < br ? 0.3 + d : 0.3 * end);
    if (!this.cr) this.cr = []; this.once('cr', 0, () => { this.cr = []; this.shards = null; for (let i = 0; i < 11; i++) { const l = []; let x = W / 2, y = H * 0.5, a = i / 11 * TAU + R(-0.2, 0.2); for (let j = 0; j < 14; j++) { l.push([x, y]); a += R(-0.5, 0.5); x += Math.cos(a) * W * 0.06; y += Math.sin(a) * W * 0.06; } this.cr.push(l); } });
    if (d < br) { const n = out(lin(d, 0, br * 0.85)) * 13; g.lineJoin = 'round'; for (const [w, c] of [[0.034, 'rgba(255,110,20,.55)'], [0.02, '#120503'], [0.006, '#ffd27a']]) { g.strokeStyle = c; for (const l of this.cr) { g.beginPath(); l.slice(0, Math.ceil(n) + 1).forEach((p, i) => { g.lineWidth = w * H * (1 - i / 22); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.stroke(); } } for (let i = this.m(2); i > 0; i--) this.add({ k: 'rock', x: R(W), y: -H * 0.05, vx: R(-0.05, 0.05) * W, vy: R(0.2, 0.6) * H, g: 1.8 * H, l: 1.2, s: R(0.015, 0.06), r: R(9), w: R(-6, 6), c: R() < 0.5 ? '#5a4130' : '#3a2a20' }); return; }
    this.once('shat', 0, () => {
      const f = document.createElement('canvas'); f.width = W; f.height = H; const q = f.getContext('2d'); q.fillStyle = '#1d0e0b'; q.fillRect(0, 0, W, H); try { q.drawImage(this.k.frame(), 0, 0, W, H); } catch { /* 抓不到畫面就用底色 */ } q.fillStyle = 'rgba(10,4,14,.35)'; q.fillRect(0, 0, W, H); this.snap = f;
      const X = Math.max(5, Math.round(9 * this.q)), Y = Math.max(3, Math.round(5 * this.q)), P = []; for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) P.push([(i + (i > 0 && i < X ? R(-0.36, 0.36) : 0)) * W / X, (j + (j > 0 && j < Y ? R(-0.36, 0.36) : 0)) * H / Y]); this.shards = [];
      for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const a = P[j * (X + 1) + i], b = P[j * (X + 1) + i + 1], c = P[(j + 1) * (X + 1) + i], e = P[(j + 1) * (X + 1) + i + 1]; for (const s of R() < 0.5 ? [[a, b, c], [b, e, c]] : [[a, b, e], [a, e, c]]) { const cx = (s[0][0] + s[1][0] + s[2][0]) / 3, cy = (s[0][1] + s[1][1] + s[2][1]) / 3, dx = (cx - W / 2) / W, dy = (cy - H / 2) / H, r = Math.hypot(dx, dy); this.shards.push({ s, cx, cy, vx: dx * W * R(0.5, 1.5), vy: dy * H * R(0.3, 1) - H * R(0.1, 0.5), w: R(-4, 4), d: r * 0.45 + R(0.12), z: R(-0.3, 0.7) }); } }
      this.sh0 = t; this.flash = 0.45; this.k.shake(1.6); this.k.sound('thunder', { vol: 0.6, rate: 0.7 });
    });
    if (!this.shards) return; const a = end * (1 - lin(t, this.hit + 0.9, this.hit + 1.5));
    g.globalAlpha = a; let q = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.6); q.addColorStop(0, '#ff8a2a'); q.addColorStop(0.25, '#b8300a'); q.addColorStop(0.7, '#2c0806'); q.addColorStop(1, '#090204'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    for (const s of this.shards) { const x = t - this.sh0 - s.d; g.save(); if (x > 0) { const y = s.cy + s.vy * x + 1.5 * H * x * x; if (y > H * 1.4) { g.restore(); continue; } g.translate(s.cx + s.vx * x, y); g.rotate(s.w * x); g.scale(1 + s.z * x, (1 + s.z * x) * Math.cos(x * s.w * 0.8)); g.translate(-s.cx, -s.cy); } g.beginPath(); s.s.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); g.save(); g.clip(); g.drawImage(this.snap, 0, 0); g.restore(); g.strokeStyle = 'rgba(255,214,150,.75)'; g.lineWidth = 1.6; g.stroke(); g.restore(); }
    if (t < this.hit + 0.3) { for (let i = this.m(3); i > 0; i--) this.add({ k: 'rock', x: R(W), y: H * R(0.3, 1), vx: R(-0.3, 0.3) * W, vy: -R(0.3, 1) * H, g: 1.7 * H, l: 1.3, s: R(0.01, 0.05), r: R(9), w: R(-8, 8), c: '#4a3022' }); if (R() < dt * 12) this.tiles(1, () => ({ x: R(W), y: H * 0.9, vx: R(-0.3, 0.3) * W, vy: -R(0.9, 1.5) * H, g: 1.7 * H, l: 1.7 })); }
    g.globalAlpha = 1;
  }
  // ---------- 木：龍捲風 ----------
  wood(d, dt, end) {
    const { g, W, H, t } = this, k = lin(d, 0, 0.3) * (1 - lin(t, this.hit, this.hit + 0.7)); if (k <= 0) return; this.k.shake(0.35 * k); const cx = W * (0.5 + 0.5 * (1 - out(lin(d, 0, 0.7))) + Math.sin(t * 2.2) * 0.05), grow = 1 + inn(lin(d, 0.75, 1)) * 1.6;
    const at = h => [cx + Math.sin(h * 4 + t * 3.4) * W * 0.035, H * (1.02 - h * 1.1), (0.035 + h ** 1.5 * 0.36) * W * grow];
    for (let i = 0; i < 46; i++) { const h = i / 45, [x, y, r] = at(h); g.globalAlpha = k * 0.3; g.fillStyle = i % 2 ? '#5d6b52' : '#39463a'; g.beginPath(); g.ellipse(x, y, r, r * 0.17, 0, 0, TAU); g.fill(); g.globalAlpha = k * 0.75; g.strokeStyle = ['#cfe8c0', '#86a877', '#eef7e4'][i % 3]; g.lineWidth = H * (0.003 + (i % 4) * 0.002); const a = -t * (13 - h * 5) + i * 1.7; g.beginPath(); g.ellipse(x, y, r * (0.75 + (i % 4) * 0.1), r * 0.16, 0, a, a + 1.9); g.stroke(); }
    // 被捲起來的牌和樹葉，繞著風眼轉
    const im = this.k.atlas(); for (let i = 0; i < 64; i++) { const h = ((i * 0.173 + t * (0.42 + (i % 5) * 0.06)) % 1), [x, y, r] = at(h), a = -t * (7.5 - h * 2.5) + i * 2.4, px = x + Math.cos(a) * r * 1.15, py = y + Math.sin(a) * r * 0.22, f = 0.7 + Math.sin(a) * 0.4; g.save(); g.globalAlpha = k * (Math.sin(a) < -0.2 ? 0.45 : 1); g.translate(px, py); g.rotate(a * 1.7 + i); if (i % 3 === 0 && im) { const s = H * 0.085 * f, cw = im.width / 8, ch = im.height / 6, n = i % 34; g.drawImage(im, n % 8 * cw, Math.floor(n / 8) * ch, cw, ch, -s / 2, -s * 0.68, s, s * 1.36); } else { g.fillStyle = ['#7be06a', '#2fa84f', '#c9f08a', '#e8b84a'][i % 4]; g.beginPath(); g.ellipse(0, 0, H * 0.022 * f, H * 0.009 * f, 0, 0, TAU); g.fill(); } g.restore(); }
    for (let i = this.m(3); i > 0; i--) this.add({ k: 'leaf', x: -0.05 * W, y: R(H), vx: R(0.9, 1.7) * W, vy: R(-0.25, 0.25) * H, l: 0.9, s: R(0.01, 0.025), r: R(9), w: R(-12, 12), c: ['#7be06a', '#2fa84f', '#d8ef7a'][Math.floor(R(3))] });
    g.globalAlpha = k * 0.3; g.strokeStyle = '#e9f6e0'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const y = H * ((i * 0.077 + 0.03) % 1), x = ((t * 2.4 + i * 0.31) % 1.5 - 0.25) * W; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + W * 0.1, y - H * 0.03, x + W * 0.22, y); g.stroke(); }
  }
  // ---------- 金：萬劍齊發 ----------
  metal(d, dt, end) {
    const { g, W, H, t } = this, k = lin(d, 0, 0.2) * (1 - lin(t, this.hit + 0.5, this.hit + 1.1)); if (k <= 0) return; if (d < 1) this.k.shake(0.32 * k); let q = g.createRadialGradient(W / 2, -H * 0.1, 0, W / 2, -H * 0.1, H * 1.3); q.addColorStop(0, `rgba(255,232,150,${0.8 * k})`); q.addColorStop(0.5, `rgba(230,160,30,${0.28 * k})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
    const N = Math.round(54 * Math.max(0.5, this.q)); for (let i = 0; i < N; i++) {
      const s = 0.42 + (i / N) * (this.hit - 0.85), x = (t - s) / 0.26; if (x < 0) continue; const z = 0.45 + ((i * 0.7549) % 1) * 0.95, tx = W * ((i * 0.5698 + 0.07) % 1), ty = H * (0.4 + z * 0.42), L = H * 0.34 * z, a = (tx / W - 0.5) * 0.5, e = Math.min(1, x), py = ty - (1 - e) * H * 1.5, px = tx - (1 - e) * H * 1.5 * -Math.sin(a);
      if (x >= 1) this.once('s' + i, 0, () => { for (let j = 0; j < 6; j++) this.add({ k: 'spark', x: tx, y: ty, vx: R(-0.6, 0.6) * H, vy: -R(0.2, 0.9) * H, g: 2 * H, l: R(0.2, 0.5), c: '#ffe9a0' }); if (i % 9 === 0) this.k.shake(0.7); if (i % 12 === 5) this.tiles(2, () => ({ x: tx, y: ty, vx: R(-0.4, 0.4) * W, vy: -R(0.7, 1.2) * H, g: 1.8 * H, l: 1.3 })); });
      g.save(); g.globalAlpha = k; g.translate(px, py); g.rotate(a + (x > 1 ? Math.sin((x - 1) * 9) * 0.06 * Math.exp(-(x - 1) * 1.4) : 0)); if (e < 1) { g.fillStyle = 'rgba(255,226,130,.35)'; g.beginPath(); g.moveTo(-L * 0.05, -L); g.lineTo(0, -L * 3.4); g.lineTo(L * 0.05, -L); g.fill(); }
      const w = L * 0.055; let m = g.createLinearGradient(-w, 0, w, 0); m.addColorStop(0, '#fffbe0'); m.addColorStop(0.5, '#ffe07a'); m.addColorStop(0.52, '#c98a12'); m.addColorStop(1, '#ffd65a'); g.fillStyle = m; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, -L * 0.1); g.lineTo(w, -L * 0.74); g.lineTo(-w, -L * 0.74); g.lineTo(-w, -L * 0.1); g.fill(); g.fillStyle = '#b3201f'; g.fillRect(-w * 0.55, -L, w * 1.1, L * 0.22); g.fillStyle = '#ffcf3a'; g.fillRect(-w * 3, -L * 0.78, w * 6, L * 0.05); g.beginPath(); g.arc(0, -L, w * 0.95, 0, TAU); g.fill(); g.restore();
    }
  }
  // ---------- 大字 ----------
  // 描邊很花時間，每個字只畫一次存起來
  glyph(c, sz) {
    const key = c + Math.round(sz); if (this.gl[key]) return this.gl[key]; const k = Math.min(1, this.rs * 1.1), f = document.createElement('canvas'); f.width = f.height = Math.ceil(sz * 1.4 * k); const g = f.getContext('2d'); g.scale(k, k); g.translate(sz * 0.7, sz * 0.7); g.lineJoin = 'round';
    g.font = `${sz}px MjBrush, "Noto Sans TC", serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; const y = sz * 0.03;
      g.fillStyle = g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = sz * 0.1; g.strokeText(c, sz * 0.035, y + sz * 0.045); g.strokeStyle = '#4a0503'; g.lineWidth = sz * 0.11; g.strokeText(c, 0, y); g.strokeStyle = '#e8231a'; g.lineWidth = sz * 0.075; g.strokeText(c, 0, y); g.strokeStyle = '#fff3b8'; g.lineWidth = sz * 0.028; g.strokeText(c, 0, y);
      const q = g.createLinearGradient(0, -sz / 2, 0, sz / 2); q.addColorStop(0, '#fffde0'); q.addColorStop(0.35, '#ffe36a'); q.addColorStop(0.55, '#ffab1a'); q.addColorStop(0.62, '#fff0a0'); q.addColorStop(1, '#ff7a12'); g.fillStyle = q; g.fillText(c, 0, y);
    return (this.gl[key] = f);
  }
  word(dt, end) {
    const { g, W, H, t, o, hit, n } = this, gap = n === 1 ? 0 : 0.3, u = t - hit; if (u < -0.22) return; const sz = Math.min(H * (n === 1 ? 0.86 : 0.74), W * 0.92 / n / 0.98), cy = H * 0.44, last = (n - 1) * gap;
    // 背後：旋轉金光
    if (u > 0) { const a = lin(u, 0, 0.2) * end; g.save(); g.translate(W / 2, cy); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 18; i++) { const b = i / 18 * TAU + t * 0.35, L = W * 0.85; g.globalAlpha = a * (i % 2 ? 0.3 : 0.17); if (i < 2) { const q = g.createRadialGradient(0, 0, 0, 0, 0, L); q.addColorStop(0, '#fff2b0'); q.addColorStop(0.5, i ? this.E.c : '#ffb52e'); q.addColorStop(1, 'rgba(0,0,0,0)'); (this.ray = this.ray || [])[i] = q; } g.fillStyle = this.ray[i % 2]; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, L, b, b + 0.17); g.fill(); } g.restore(); g.globalAlpha = 1; }
    for (let i = 0; i < n; i++) {
      const v = u - i * gap; if (v < -0.22) continue; const x = W / 2 + (i - (n - 1) / 2) * sz * 0.98, e = cl((v + 0.22) / 0.22), sc = v < 0 ? 6.5 - inn(e) * 5.5 : 1 + 0.16 * Math.exp(-v * 9) * Math.cos(v * 34) + v * 0.018;
      this.once('w' + i, hit + i * gap, () => { this.flash = this.calm ? 0.1 : 0.62; this.k.shake(2.1); this.k.sound('slam', { vol: 1, rate: 1 + i * 0.06 }); if (o.self && i === n - 1) this.k.boom(0.8); for (let j = 0; j < 80; j++) { const b = R(TAU), s = R(0.4, 2) * H; this.add({ k: 'spark', x, y: cy, vx: Math.cos(b) * s, vy: Math.sin(b) * s, g: H * 0.8, l: R(0.3, 0.9), s: R(0.8, 2.2), c: R() < 0.5 ? '#ffe89a' : this.E.c }); } for (let j = 0; j < 14; j++) this.add({ k: 'spr', i: 'smoke', x: x + R(-0.3, 0.3) * sz, y: cy + sz * 0.4, vx: R(-0.5, 0.5) * W, vy: -R(0.02, 0.2) * H, l: R(0.6, 1.2), s: R(0.2, 0.5), grow: 1.2 }); });
      if (v >= 0 && v < 0.6) { g.globalCompositeOperation = 'lighter'; for (const [m, w] of [[1.1, 0.05], [0.75, 0.025]]) { g.globalAlpha = (1 - v / 0.6) * 0.8; g.strokeStyle = m > 1 ? '#fff3c0' : this.E.c; g.lineWidth = H * w * (1 - v); g.beginPath(); g.ellipse(x, cy, out(v / 0.6) * W * m * 0.7, out(v / 0.6) * W * m * 0.5, 0, 0, TAU); g.stroke(); } g.globalCompositeOperation = 'source-over'; }
      g.save(); g.globalAlpha = (v < 0 ? e : 1) * end; g.translate(x + (v > 0 ? R(-1, 1) * H * 0.012 * Math.exp(-v * 4) : 0), cy); g.rotate((n === 1 ? -0.05 : i % 2 ? 0.04 : -0.05) + (v < 0 ? (1 - e) * 0.6 : 0)); g.scale(sc, sc); const im = this.glyph(o.text[i], sz); g.drawImage(im, -sz * 0.7, -sz * 0.7, sz * 1.4, sz * 1.4); g.restore();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (u > last + 0.12) { // 贏家橫幅
      const a = out(lin(u, last + 0.12, last + 0.42)), h = H * 0.15, y = H * 0.8; g.globalAlpha = end; g.save(); g.translate(-(1 - a) * W, 0); const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, 'rgba(120,12,10,0)'); q.addColorStop(0.2, 'rgba(150,18,14,.95)'); q.addColorStop(0.8, 'rgba(150,18,14,.95)'); q.addColorStop(1, 'rgba(120,12,10,0)'); g.fillStyle = q; g.fillRect(0, y, W, h); g.fillStyle = '#ffd45a'; g.fillRect(W * 0.12, y, W * 0.76, H * 0.006); g.fillRect(W * 0.12, y + h - H * 0.006, W * 0.76, H * 0.006); g.restore();
      const s = `${o.name}　${o.tai} 台`; g.font = `900 ${H * 0.085}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const x = W / 2 + (1 - a) * W + H * 0.09, tw = Math.min(W * 0.66, g.measureText(s).width); g.fillStyle = '#3a0604'; g.fillText(s, x + 3, y + h / 2 + 4, W * 0.66); g.fillStyle = '#fff0b4'; g.fillText(s, x, y + h / 2, W * 0.66); if (this.pic.complete && this.pic.naturalWidth) { const p = H * 0.3, b = Math.abs(Math.sin(t * 6)) * H * 0.02; g.drawImage(this.pic, x - tw / 2 - p * 0.98, y + h - p - b, p, p); } g.globalAlpha = 1;
    }
    if (o.self && u > last && t < this.len - 0.3 && !this.calm) { // 自摸：金幣雨＋煙火
      this.once('coin', hit + last + 0.1, () => this.k.sound('coins', { vol: 0.8 })); for (let i = this.m(4); i > 0; i--) this.add({ k: 'coin', x: R(W), y: -H * 0.05, vx: R(-0.05, 0.05) * W, vy: R(0.3, 0.9) * H, g: 1.1 * H, l: 1.5, s: R(0.016, 0.042), r: R(9), w: R(4, 10) });
      for (let i = 0; i < 5; i++) this.once('f' + i, hit + last + 0.25 + i * 0.34, () => { const x = W * (0.12 + ((i * 0.43) % 0.8)), y = H * R(0.12, 0.4), c = ['#ff5a4a', '#ffe06a', '#6ad8ff', '#b98aff', '#7bf08a'][i]; for (let j = 0; j < 54; j++) { const b = j / 54 * TAU, s = H * R(0.35, 0.62); this.add({ k: 'spark', x, y, vx: Math.cos(b) * s, vy: Math.sin(b) * s, g: H * 0.45, l: R(0.6, 1.1), s: 1.4, c }); } this.add({ k: 'spr', i: 'white', add: 1, x, y, vx: 0, vy: 0, l: 0.25, s: 0.5 }); });
    }
  }
}
