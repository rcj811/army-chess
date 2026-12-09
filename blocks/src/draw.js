// 俄羅斯方塊風格的方塊（亮面斜邊）；同顏色同大小會快取起來
const cache = new Map();
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (k > 0) { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; } else { r *= 1 + k; g *= 1 + k; b *= 1 + k; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function sprite(color, s) {
  const key = color + s;
  let c = cache.get(key);
  if (c) return c;
  const d = Math.min(2, devicePixelRatio || 1), S = Math.max(2, Math.round(s * d));
  c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : Object.assign(document.createElement('canvas'), { width: S, height: S });
  const x = c.getContext('2d'), b = Math.max(1, S * 0.16);
  x.fillStyle = color; x.fillRect(0, 0, S, S);
  const tri = (pts, f) => { x.fillStyle = f; x.beginPath(); x.moveTo(...pts[0]); for (const p of pts.slice(1)) x.lineTo(...p); x.closePath(); x.fill(); };
  tri([[0, 0], [S, 0], [S - b, b], [b, b]], shade(color, 0.5));
  tri([[0, 0], [b, b], [b, S - b], [0, S]], shade(color, 0.28));
  tri([[S, 0], [S, S], [S - b, S - b], [S - b, b]], shade(color, -0.3));
  tri([[0, S], [b, S - b], [S - b, S - b], [S, S]], shade(color, -0.45));
  const gr = x.createLinearGradient(b, b, S - b, S - b);
  gr.addColorStop(0, shade(color, 0.18)); gr.addColorStop(1, shade(color, -0.08));
  x.fillStyle = gr; x.fillRect(b, b, S - 2 * b, S - 2 * b);
  x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(b + 1, b + 1, Math.max(1, S * 0.18), Math.max(1, S * 0.08));
  if (cache.size > 400) cache.clear();
  cache.set(key, c);
  return c;
}
export function drawBlock(ctx, x, y, s, color) {
  ctx.drawImage(sprite(color, Math.round(s)), x, y, s, s);
}
