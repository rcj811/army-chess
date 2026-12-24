// 榧木棋盤的木紋、格線、座標（全部用程式畫在 canvas 上）
import { N } from './rules.js';
export const SIZE = 16.6;   // 棋盤邊長（一格 = 1）
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function noise1(seed) {   // 平滑的一維亂數
  const h = i => { const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
  return x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
}
// 柾目（直紋）木頭：細而直的年輪，帶一點點彎曲
export function grain(w, h, { seed = 1, rings = 46, light = [222, 168, 88], dark = [180, 116, 46] } = {}) {
  const cv = canvas(w, h), g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  const a = noise1(seed), b = noise1(seed + 7), f = noise1(seed + 13), t = noise1(seed + 21), s = noise1(seed + 29);
  for (let y = 0; y < h; y++) {
    const v = y / h, bend = (a(v * 2.2) - 0.5) * 0.02 + (b(v * 5) - 0.5) * 0.005;
    for (let x = 0; x < w; x++) {
      const u = x / w + bend * (0.4 + x / w);
      const r = u * rings + b(u * 9) * 2.4, p = r - Math.floor(r);
      const ring = p < 0.78 ? p / 0.78 * 0.5 : 0.5 + (1 - Math.abs((p - 0.89) / 0.11)) * 0.5;      // 早材慢慢變深，晚材一條細線
      const fibre = f(x * 0.9 + a(y * 0.004) * 30) * 0.16 + t(x * 0.31 + y * 0.012) * 0.1;
      const k = Math.min(1, Math.max(0, ring * 0.5 + fibre + (s(u * 5 + 3) - 0.5) * 0.28)), i = (y * w + x) * 4;
      d[i] = light[0] + (dark[0] - light[0]) * k; d[i + 1] = light[1] + (dark[1] - light[1]) * k; d[i + 2] = light[2] + (dark[2] - light[2]) * k; d[i + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0); return cv;
}
export function boardCanvas(px, coords = true) {
  const cv = grain(px, px, { seed: 4 }), g = cv.getContext('2d'), u = px / SIZE, o = (SIZE - (N - 1)) / 2 * u;
  g.strokeStyle = '#22160c'; g.lineCap = 'square';
  for (let i = 0; i < N; i++) {
    const p = o + i * u, edge = i === 0 || i === N - 1; g.lineWidth = (edge ? 0.058 : 0.036) * u;
    g.beginPath(); g.moveTo(p, o); g.lineTo(p, o + (N - 1) * u); g.moveTo(o, p); g.lineTo(o + (N - 1) * u, p); g.stroke();
  }
  g.fillStyle = '#1c1209';
  for (const [r, c] of [[7, 7], [3, 3], [3, 11], [11, 3], [11, 11]]) { g.beginPath(); g.arc(o + c * u, o + r * u, 0.095 * u, 0, 7); g.fill(); }
  if (coords) {
    g.fillStyle = 'rgba(58,34,14,.86)'; g.font = `600 ${0.37 * u}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const e = 0.86 * u;
    for (let i = 0; i < N; i++) { const L = String.fromCharCode(65 + i), y = String(N - i), p = o + i * u; g.fillText(L, p, o - e); g.fillText(L, p, o + (N - 1) * u + e); g.fillText(y, o - e, p); g.fillText(y, o + (N - 1) * u + e, p); }
  }
  return cv;
}
// 蛤碁石（白子）的貝殼細紋
export function shellCanvas(px = 256) {
  const cv = canvas(px, px), g = cv.getContext('2d'); g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, px, px);
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(176,160,126,${0.22 + 0.2 * ((i * 7) % 5) / 5})`; g.lineWidth = px * (0.005 + 0.004 * ((i * 3) % 4)); g.beginPath(); g.arc(px * 0.5, -px * 1.5, px * (1.5 + i / 25), 0, 7); g.stroke(); }
  return cv;
}
export function clothCanvas(px = 256) {
  const cv = canvas(px, px), g = cv.getContext('2d'), im = g.createImageData(px, px);
  for (let i = 0; i < im.data.length; i += 4) { const n = Math.random() * 14 - 7; im.data[i] = 47 + n; im.data[i + 1] = 62 + n; im.data[i + 2] = 53 + n; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return cv;
}
