// 特效畫布：噴色塊、衝擊波、閃電、彩帶。沒有東西在動時不會重畫
import { sym } from './faces.js';
export class Fx {
  constructor(cv) { this.cv = cv; this.g = cv.getContext('2d'); this.p = []; this.on = false; this.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; }
  size(w, h) { const d = Math.min(1.5, devicePixelRatio || 1); this.w = w; this.h = h; this.cv.width = w * d; this.cv.height = h * d; this.g.setTransform(d, 0, 0, d, 0, 0); }
  add(o) { if (this.calm && this.p.length > 20) return; if (this.p.length < 500) this.p.push({ t: 0, ...o }); if (!this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame(() => this.tick()); } }
  burst(x, y, colors, n = 24, v = 420) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = v * (0.3 + Math.random() * 0.8), c = Math.floor(Math.random() * colors.length); this.add({ k: 'bit', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, g: 620, life: 0.5 + Math.random() * 0.4, r: 5 + Math.random() * 10, c: colors[c], s: Math.floor(Math.random() * 4), rot: a, vr: (Math.random() - 0.5) * 12 }); } }
  ring(x, y, color, r = 190, w = 22) { this.add({ k: 'ring', x, y, r, w, c: color, life: 0.45 }); }
  bolt(x0, y0, x1, y1, color) { for (let j = 0; j < 3; j++) { const pts = []; for (let i = 0; i <= 12; i++) { const q = i / 12, m = Math.sin(q * Math.PI) * 46; pts.push([x0 + (x1 - x0) * q + (Math.random() - 0.5) * m, y0 + (y1 - y0) * q + (Math.random() - 0.5) * m]); } this.add({ k: 'bolt', pts, c: color, life: 0.3 + j * 0.1, r: 9 - j * 2.5 }); } }
  confetti(colors, n = 170) { for (let i = 0; i < n; i++) this.add({ k: 'bit', x: Math.random() * this.w, y: -20 - Math.random() * this.h * 0.8, vx: (Math.random() - 0.5) * 90, vy: 130 + Math.random() * 170, g: 40, life: 4.6, r: 6 + Math.random() * 8, c: colors[i % colors.length], s: i % 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9 }); }
  clear() { this.p = []; }
  tick() {
    const now = performance.now(), dt = Math.min(0.05, (now - this.last) / 1000), g = this.g; this.last = now; g.clearRect(0, 0, this.w, this.h);
    this.p = this.p.filter(p => (p.t += dt) < p.life);
    for (const p of this.p) {
      const q = p.t / p.life;
      if (p.k === 'bit') { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.min(1, (1 - q) * 3); g.fillStyle = p.c; sym(g, p.s, 0, 0, p.r); g.fill(); g.restore(); }
      else if (p.k === 'ring') { const e = 1 - (1 - q) ** 3; g.globalAlpha = 1 - q; g.strokeStyle = p.c; g.lineWidth = p.w * (1 - q) + 1; g.beginPath(); g.arc(p.x, p.y, p.r * e, 0, 6.283); g.stroke(); g.globalAlpha = 1; }
      else { g.globalAlpha = 1 - q * q; for (const [w, c] of [[p.r * 2.4, p.c], [p.r, '#fff']]) { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); p.pts.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a))); g.stroke(); } g.globalAlpha = 1; }
    }
    if (this.p.length) requestAnimationFrame(() => this.tick()); else { this.on = false; g.clearRect(0, 0, this.w, this.h); }
  }
}
