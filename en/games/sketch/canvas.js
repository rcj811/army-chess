// 畫布：每台裝置都用同樣 960×720 的座標，筆跡用「動作」同步，所以大家看到的一樣
export const CW = 960, CH = 720;
export const COLORS = ['#22201d', '#ffffff', '#8b8580', '#d6362a', '#f28a1f', '#ffcf33', '#3f9d3b', '#1c8f86', '#3b86d8', '#2b3f9e', '#e77fb0', '#8a5530'];
export const SIZES = [5, 14, 34];
export class Board {
  constructor(cv) { this.cv = cv; cv.width = CW; cv.height = CH; this.g = cv.getContext('2d', { willReadFrequently: true }); this.g.lineCap = this.g.lineJoin = 'round'; this.ops = []; this.wipe(); }
  wipe() { this.g.fillStyle = '#fff'; this.g.fillRect(0, 0, CW, CH); }
  reset() { this.ops = []; this.wipe(); }
  add(op) { if (!op || typeof op !== 'object') return; if (op.u) { this.ops = this.ops.filter(o => o.k !== op.u); this.redraw(); return; } this.ops.push(op); this.paint(op); }
  redraw() { this.wipe(); let i = this.ops.map(o => !!o.x).lastIndexOf(true); for (i = Math.max(0, i); i < this.ops.length; i++) this.paint(this.ops[i]); }
  paint(op) {
    const g = this.g, c = COLORS[op.c] || COLORS[0]; if (op.x) { this.wipe(); return; } if (op.f) { this.fill(op.f[0], op.f[1], c); return; }
    const p = op.p; if (!Array.isArray(p) || p.length < 2) return; g.strokeStyle = g.fillStyle = c; g.lineWidth = SIZES[op.w] || 5; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 2) g.lineTo(p[0] + 0.1, p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke();
  }
  fill(x, y, hex) {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= CW || y >= CH) return; const im = this.g.getImageData(0, 0, CW, CH), d = new Uint32Array(im.data.buffer), n = parseInt(hex.slice(1), 16), to = ((255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16)) >>> 0, s = d[y * CW + x]; if (s === to) return;
    const ok = v => Math.abs((v & 255) - (s & 255)) + Math.abs((v >> 8 & 255) - (s >> 8 & 255)) + Math.abs((v >> 16 & 255) - (s >> 16 & 255)) < 120, seen = new Uint8Array(CW * CH), st = [y * CW + x]; seen[st[0]] = 1;
    while (st.length) { const i = st.pop(), cx = i % CW; d[i] = to; for (const j of [cx ? i - 1 : -1, cx < CW - 1 ? i + 1 : -1, i - CW, i + CW]) if (j >= 0 && j < d.length && !seen[j]) { seen[j] = 1; if (ok(d[j])) st.push(j); } }
    this.g.putImageData(im, 0, 0);
  }
}
