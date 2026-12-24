// 投彈動畫：炸彈從高處落下（越落越小、影子靠攏），命中＝爆炸火光濃煙，落空＝水柱和漣漪。全部是時間的函式，可以停在任何一格
export const FALL = 620, LIFE = 1900;
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647, cl = x => Math.max(0, Math.min(1, x)), out = x => 1 - (1 - x) ** 3;
const blob = (g, x, y, r, c, a) => { if (a <= 0.004 || r <= 0) return; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(0.45, `rgba(${c},${a * 0.6})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
/** e＝{x,y,hit,big,seed}，s＝一格多大，t＝丟下後幾毫秒；回傳還有沒有東西要畫 */
export function draw(g, e, s, t, img) {
  const { x, y } = e; if (t < 0) return true; if (t > FALL + LIFE) return false;
  if (t < FALL) { const k = t / FALL, z = (1 - k) ** 1.15, r = s * (0.62 + z * 2.1), dx = s * 2.6 * z, dy = -s * 3.4 * z;
    g.save(); g.globalAlpha = 0.16 + 0.34 * k; g.fillStyle = '#021018'; g.beginPath(); g.ellipse(x - s * 0.9 * z, y + s * 0.7 * z, s * (0.12 + 0.2 * z), s * (0.09 + 0.12 * z), 0.6, 0, 7); g.fill(); g.restore();
    g.save(); g.strokeStyle = `rgba(255,255,255,${0.9 - k * 0.5})`; g.lineWidth = Math.max(1.5, s * 0.05); g.beginPath(); g.arc(x, y, s * (0.42 + z * 0.5), 0, 7); g.stroke(); g.restore();
    if (img) { g.save(); g.globalAlpha = cl(k * 6); g.drawImage(img, x + dx - r * 0.3, y + dy - r * 0.75, r, r); g.restore(); } return true; }
  const u = t - FALL, R = rng(e.seed * 7919 + 13), B = e.big ? 1.35 : 1; for (let i = 0; i < 4; i++) R();
  if (e.hit) {
    const k = u / LIFE; g.save();
    for (let i = 0; i < 16; i++) { const a = R() * 6.28, d = R() * 0.75 * B, dl = R() * 260, q = cl((u - dl) / 1500), w = s * (0.3 + 0.95 * out(q)) * B * (0.6 + R() * 0.5), v = 38 + R() * 46 | 0; blob(g, x + Math.cos(a) * d * s * out(q) + s * 0.55 * q, y + Math.sin(a) * d * s * out(q) - s * 0.85 * q, w, `${v},${v},${v + 4}`, 0.5 * cl(q * 7) * (1 - q)); }
    g.globalCompositeOperation = 'lighter'; const f = cl(1 - u / 620); blob(g, x, y, s * 2.4 * B * out(cl(u / 120)), '255,150,60', 0.75 * f * f); blob(g, x, y, s * 0.9 * B, '255,246,214', cl(1 - u / 230));
    for (let i = 0; i < 18; i++) { const a = R() * 6.28, d = (0.2 + R() * 0.85) * B, q = cl(u / (420 + R() * 420)), w = s * (0.44 - 0.26 * q) * B; blob(g, x + Math.cos(a) * d * s * out(q), y + Math.sin(a) * d * s * out(q) - s * 0.25 * q, w, q < 0.35 ? '255,206,110' : q < 0.7 ? '255,120,36' : '190,48,14', 0.85 * (1 - q)); }
    for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = (0.8 + R() * 1.9) * B, q = cl(u / (480 + R() * 520)), px = x + Math.cos(a) * d * s * out(q), py = y + Math.sin(a) * d * s * out(q) + s * 0.5 * q * q; g.fillStyle = `rgba(255,${200 - 120 * q | 0},90,${1 - q})`; g.beginPath(); g.arc(px, py, s * 0.035 * (1.3 - q), 0, 7); g.fill(); }
    g.restore(); if (u < 420) { g.save(); g.strokeStyle = `rgba(255,240,214,${0.8 * (1 - u / 420)})`; g.lineWidth = s * 0.09 * (1 - u / 420); g.beginPath(); g.arc(x, y, s * 1.9 * B * out(u / 420), 0, 7); g.stroke(); g.restore(); } return k < 1;
  }
  for (let i = 0; i < 3; i++) { const q = cl((u - i * 190) / 1250); if (q > 0 && q < 1) { g.strokeStyle = `rgba(232,248,250,${0.75 * (1 - q)})`; g.lineWidth = s * 0.075 * (1 - q) + 0.5; g.beginPath(); g.arc(x, y, s * (0.15 + 1.15 * out(q)), 0, 7); g.stroke(); } }
  for (let i = 0; i < 12; i++) { const a = R() * 6.28, q = cl(u / (620 + R() * 500)), d = R() * 0.42; blob(g, x + Math.cos(a) * d * s * out(q), y + Math.sin(a) * d * s * out(q) - s * 0.8 * Math.sin(q * 3.14) * R(), s * (0.2 + 0.28 * out(q)), '240,250,252', 0.7 * (1 - q)); }
  for (let i = 0; i < 26; i++) { const a = R() * 6.28, d = 0.25 + R() * 0.95, q = cl(u / (520 + R() * 420)), up = (0.5 + R() * 1.1) * Math.sin(q * 3.14); g.fillStyle = `rgba(244,252,253,${0.95 * (1 - q)})`; g.beginPath(); g.arc(x + Math.cos(a) * d * s * q, y + Math.sin(a) * d * s * 0.8 * q - up * s, s * (0.025 + R() * 0.045), 0, 7); g.fill(); } return true;
}
