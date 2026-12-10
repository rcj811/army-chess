// 逼真的賓果紙：纖維、雜點、摺線、輕微揉皺的光影，全部用程式算出來（四種顏色各一張）
const INK = ['#fbcdd3', '#fbe795', '#bfe3c9', '#c1d8ef'];
export function papers() {
  const W = 440, H = 480;
  return Promise.all(INK.map((hex, n) => new Promise(done => {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data, rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const R = Math.random, ridges = Array.from({ length: 15 }, () => { const a = R() * Math.PI; return { x: Math.cos(a), y: Math.sin(a), px: R() * W, py: R() * H, s: 70 + R() * 130, k: (R() < 0.5 ? -1 : 1) * (2 + R() * 5) }; });
    const G = 24, gw = Math.ceil(W / G) + 2, cloud = Float32Array.from({ length: gw * (Math.ceil(H / G) + 2) }, () => R() - 0.5), sm = t => t * t * (3 - 2 * t), fold = [W * (0.49 + R() * 0.02), H * (0.5 + R() * 0.02)];
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
      const gx = x / G | 0, gy = y / G | 0, fx = sm(x / G - gx), fy = sm(y / G - gy), q = gy * gw + gx; let s = ((cloud[q] * (1 - fx) + cloud[q + 1] * fx) * (1 - fy) + (cloud[q + gw] * (1 - fx) + cloud[q + gw + 1] * fx) * fy) * 9;
      for (const r of ridges) { const u = x - r.px, v = y - r.py, along = (u * -r.y + v * r.x) / r.s, off = u * r.x + v * r.y, w = Math.max(0, 1 - along * along) * Math.max(0, 1 - Math.abs(off) / 80); if (w) s += (off < 0 ? -1 : 1) * r.k * w * (0.4 + 0.6 * Math.exp(-Math.abs(off) / 9)); }
      for (const [p, f] of [[x, fold[0]], [y, fold[1]]]) { const o = p - f; s += o < 0 ? -9 * Math.exp(o / 5) : 11 * Math.exp(-o / 4); if (Math.abs(o) < 0.8) s += 12; } // 對摺過的痕跡
      const e = Math.min(x, y, W - x, H - y); if (e < 14) s -= (14 - e) * 0.9; s += (R() - 0.5) * 13; for (let k = 0; k < 3; k++) d[i + k] = rgb[k] + s * (k === 2 ? 1.15 : 1); d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 620; i++) { const x = R() * W, y = R() * H, a = R() * 7, l = 5 + R() * 16; g.strokeStyle = R() < 0.55 ? `rgba(255,255,255,${0.1 + R() * 0.25})` : `rgba(80,52,34,${0.05 + R() * 0.15})`; g.lineWidth = 0.4 + R() * 0.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + R() * 5, y + Math.sin(a) * l * 0.5 + R() * 5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(60,40,30,${0.12 + R() * 0.25})`; g.fillRect(R() * W, R() * H, 0.6 + R(), 0.6 + R()); }
    document.documentElement.style.setProperty('--paper' + n, `url(${c.toDataURL('image/jpeg', 0.88)})`); done();
  })));
}
