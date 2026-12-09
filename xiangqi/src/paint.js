// 水墨畫筆：用 Canvas 程式畫出宣紙、山水、棋盤、棋子字（不用下載圖片）
// 山水的畫法參考 LingDong-/shan-shui-inf（MIT）的概念：一層層由遠到近的山稜、留白的霧、皴擦的短筆觸
export const FONT = "'XQKai', 'LXGW WenKai TC', 'Kaiti TC', 'BiauKai', 'DFKai-SB', 'STKaiti', 'KaiTi', 'Noto Serif TC', serif";

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

// 宣紙底：米黃色 + 纖維 + 淡淡的水漬
export function paper(g, w, h, r, base = '#efe4c8') {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 900; i++) {
    g.strokeStyle = `rgba(${r() < 0.5 ? '120,95,60' : '255,250,235'},${0.04 + r() * 0.06})`;
    g.lineWidth = 0.6 + r(); const x = r() * w, y = r() * h, a = r() * 6.28, l = 4 + r() * 18;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.5) * l * 0.5, y + Math.sin(a + 0.5) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const x = r() * w, y = r() * h, rr = (0.08 + r() * 0.2) * Math.max(w, h);
    const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(150,115,60,.07)'); gr.addColorStop(1, 'rgba(150,115,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
}

// 週期性的雜訊（左右可以無縫接起來）
function ridgeFn(r, octaves = 5, base = 3) {
  const terms = [];
  for (let o = 0; o < octaves; o++) { const f = base * (1 << o) + Math.floor(r() * 3); terms.push([f, r() * 6.28, 1 / Math.pow(1.85, o)]); }
  return u => { let v = 0; for (const [f, p, a] of terms) v += Math.sin(u * 6.2832 * f + p) * a; return v; };
}

// 一層山：上緣是墨色的山稜，往下漸漸淡成霧
export function mountainLayer(g, w, h, r, { y0, amp, ink, fade = 0.55, sharp = 1.6, base = 3, strokes = true, trees = 0, x0 = 0, x1 = w, periodic = true }) {
  const f = ridgeFn(r, 5, base);
  const top = x => { const u = periodic ? x / w : x / w; let v = f(u); v = Math.sign(v) * Math.pow(Math.abs(v), sharp); return y0 - v * amp; };
  const pts = []; for (let x = x0; x <= x1; x += 4) pts.push([x, top(x)]);
  const bottom = Math.min(h, y0 + amp * 2.2);
  const gr = g.createLinearGradient(0, y0 - amp * 1.3, 0, bottom);
  gr.addColorStop(0, `rgba(${ink},0.95)`); gr.addColorStop(0.35, `rgba(${ink},0.6)`); gr.addColorStop(fade, `rgba(${ink},0.12)`); gr.addColorStop(1, `rgba(${ink},0)`);
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(x0, bottom); for (const [x, y] of pts) g.lineTo(x, y); g.lineTo(x1, bottom); g.closePath(); g.fill();
  // 山稜的濃墨線
  g.strokeStyle = `rgba(${ink},0.9)`; g.lineWidth = 2.2; g.lineJoin = 'round';
  g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y + (r() - 0.5)) : g.moveTo(x, y)); g.stroke();
  // 皴法：順著山坡的短筆觸
  if (strokes) for (let i = 0; i < (x1 - x0) / 3; i++) {
    const x = x0 + r() * (x1 - x0), ty = top(x), y = ty + r() * amp * 0.9;
    const slope = (top(x + 6) - top(x - 6)) / 12;
    g.strokeStyle = `rgba(${ink},${0.12 + r() * 0.25})`; g.lineWidth = 0.8 + r() * 1.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + r() * 10, y + (slope * 10) + 4 + r() * 8); g.stroke();
  }
  // 山頂的小松樹（點苔）
  for (let i = 0; i < trees; i++) {
    const x = x0 + r() * (x1 - x0), y = top(x) + 2;
    pine2d(g, x, y, 6 + r() * 10, ink, r);
  }
  return top;
}
export function pine2d(g, x, y, s, ink, r) {
  g.strokeStyle = `rgba(${ink},.85)`; g.lineWidth = Math.max(1, s * 0.12);
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * s * 0.3, y - s * 1.6); g.stroke();
  for (let k = 0; k < 4; k++) {
    const yy = y - s * (0.5 + k * 0.32), ww = s * (0.9 - k * 0.18);
    g.fillStyle = `rgba(${ink},${0.55 + r() * 0.3})`;
    g.beginPath(); g.ellipse(x, yy, ww, s * 0.16, (r() - 0.5) * 0.3, 0, 6.28); g.fill();
  }
}
export function sun(g, x, y, rad) {
  const gr = g.createRadialGradient(x, y, 0, x, y, rad * 2.6); gr.addColorStop(0, 'rgba(214,70,50,.25)'); gr.addColorStop(1, 'rgba(214,70,50,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad * 2.6, 0, 6.28); g.fill();
  g.fillStyle = 'rgba(200,58,40,.82)'; g.beginPath(); g.arc(x, y, rad, 0, 6.28); g.fill();
}
export function mist(g, w, y, hh, r, alpha = 0.7, col = '244,236,216') {
  for (let i = 0; i < 26; i++) {
    const x = r() * w, ww = w * (0.08 + r() * 0.18), yy = y + (r() - 0.5) * hh;
    const gr = g.createRadialGradient(x, yy, 0, x, yy, ww);
    gr.addColorStop(0, `rgba(${col},${alpha})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.save(); g.translate(x, yy); g.scale(1, 0.16); g.translate(-x, -yy);
    g.fillStyle = gr; g.beginPath(); g.arc(x, yy, ww, 0, 6.28); g.fill(); g.restore();
  }
}
export function birds(g, n, x0, y0, spread, r, ink = '40,35,30') {
  g.strokeStyle = `rgba(${ink},.8)`; g.lineWidth = 1.6;
  for (let i = 0; i < n; i++) {
    const x = x0 + (r() - 0.5) * spread, y = y0 + (r() - 0.5) * spread * 0.35, s = 4 + r() * 5;
    g.beginPath(); g.moveTo(x - s, y - s * 0.3); g.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y); g.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.3); g.stroke();
  }
}

// 360 度遠景山水長卷（貼在大圓筒內側）
export function panorama(w = 4096, h = 1024) {
  const [cv, g] = canvas(w, h); const r = rng(20261209);
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#d9ccab'); sky.addColorStop(0.45, '#eee4ca'); sky.addColorStop(0.62, '#f4ecd8'); sky.addColorStop(1, '#e9e0c8');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  paper(g, w, h, r, 'rgba(0,0,0,0)');
  sun(g, w * 0.62, h * 0.24, h * 0.045);
  mist(g, w, h * 0.3, h * 0.1, r, 0.5);
  mountainLayer(g, w, h, r, { y0: h * 0.44, amp: h * 0.16, ink: '150,150,140', sharp: 1.3, base: 3, strokes: false });
  mist(g, w, h * 0.5, h * 0.08, r, 0.75);
  mountainLayer(g, w, h, r, { y0: h * 0.52, amp: h * 0.14, ink: '110,112,104', sharp: 1.8, base: 4, trees: 30 });
  mist(g, w, h * 0.57, h * 0.06, r, 0.85);
  mountainLayer(g, w, h, r, { y0: h * 0.6, amp: h * 0.1, ink: '62,66,58', sharp: 2.1, base: 5, trees: 90 });
  mist(g, w, h * 0.64, h * 0.05, r, 0.9);
  for (let i = 0; i < 5; i++) birds(g, 5, r() * w, h * (0.18 + r() * 0.15), 140, r);
  // 下半部：水面（淡淡的倒影）
  const water = g.createLinearGradient(0, h * 0.64, 0, h);
  water.addColorStop(0, 'rgba(232,226,206,.95)'); water.addColorStop(1, 'rgba(206,210,196,1)');
  g.fillStyle = water; g.fillRect(0, h * 0.64, w, h * 0.36);
  for (let i = 0; i < 300; i++) { g.strokeStyle = `rgba(90,95,85,${0.05 + r() * 0.1})`; g.lineWidth = 1; const x = r() * w, y = h * (0.66 + r() * 0.34); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + r() * 60, y); g.stroke(); }
  return cv;
}

// 單座奇峰（桂林式石峰），背景透明，做成立在遠處的看板
export function peakCard(seed, w = 512, h = 768) {
  const [cv, g] = canvas(w, h); const r = rng(seed);
  const n = 1 + Math.floor(r() * 3);
  for (let k = 0; k < n; k++) {
    const cx = w * (0.3 + r() * 0.4), top = h * (0.08 + r() * 0.25 + k * 0.12), bw = w * (0.22 + r() * 0.16);
    const ink = k === n - 1 ? '58,60,52' : k ? '90,92,84' : '120,122,112';
    const L = [], R = [];
    for (let y = top; y <= h; y += 6) {
      const t = (y - top) / (h - top);
      const half = bw * (0.25 + Math.pow(t, 0.6) * 0.95) + Math.sin(y * 0.03 + k) * 6;
      L.push([cx - half + Math.sin(y * 0.05 + seed) * 8 * t, y]); R.push([cx + half + Math.cos(y * 0.04 + seed) * 8 * t, y]);
    }
    const gr = g.createLinearGradient(0, top, 0, h);
    gr.addColorStop(0, `rgba(${ink},.95)`); gr.addColorStop(0.45, `rgba(${ink},.5)`); gr.addColorStop(0.85, `rgba(${ink},.06)`); gr.addColorStop(1, `rgba(${ink},0)`);
    g.fillStyle = gr; g.beginPath();
    g.moveTo(L[0][0], top); g.quadraticCurveTo(cx, top - bw * 0.55, R[0][0], top);
    for (const p of R) g.lineTo(p[0], p[1]); for (let i = L.length - 1; i >= 0; i--) g.lineTo(L[i][0], L[i][1]);
    g.closePath(); g.fill();
    // 邊線與皴擦
    g.strokeStyle = `rgba(${ink},.85)`; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(L[0][0], top); g.quadraticCurveTo(cx, top - bw * 0.55, R[0][0], top); g.stroke();
    g.lineWidth = 1.8;
    for (const side of [L, R]) { g.beginPath(); side.slice(0, Math.floor(side.length * 0.55)).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
    for (let i = 0; i < 160; i++) {
      const t = r() * 0.6, y = top + t * (h - top), half = bw * (0.25 + Math.pow(t, 0.6) * 0.95);
      const x = cx + (r() - 0.5) * half * 1.8;
      g.strokeStyle = `rgba(${ink},${0.1 + r() * 0.3})`; g.lineWidth = 1 + r() * 2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + 10 + r() * 16); g.stroke();
    }
    for (let i = 0; i < 6 + r() * 8; i++) pine2d(g, cx + (r() - 0.5) * bw * 0.9, top + r() * (h - top) * 0.25, 5 + r() * 7, ink, r);
  }
  return cv;
}

// ===== 純水墨山水（大寫意：濕墨大筆刷崖面、濃墨壓頂、乾筆飛白、留白雲水、樓閣小橋蘆葦） =====
// 一筆：沿著方向拉出一條有寬度的筆觸，兩頭收細；dry 越大，尾端越多飛白
function stroke(g, r, x, y, len, ang, w, tone, dry = 0.2) {
  const n = Math.max(3, Math.min(16, Math.round(w / 3)));
  const ca = Math.cos(ang), sa = Math.sin(ang), nx = -sa, ny = ca;
  const lw = (w / n) * 1.9, steps = Math.max(4, Math.round(len / 6));
  for (let k = 0; k < n; k++) {
    const off = (k / (n - 1) - 0.5) * w, edge = Math.abs(off) / (w / 2);
    g.strokeStyle = `rgba(12,12,11,${tone * (0.7 + r() * 0.3) * (1 - edge * 0.35)})`; g.lineWidth = lw;
    g.lineCap = 'round'; let on = false; g.beginPath();
    const kEnd = 1 - r() * 0.25 * edge;                 // 外側的毛比較短
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; if (t > kEnd) break;
      const taper = Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.05)), 0.5);
      const wob = Math.sin(t * 5 + k * 0.7) * w * 0.06;
      const px = x + ca * len * t + nx * (off * taper + wob), py = y + sa * len * t + ny * (off * taper + wob);
      const gap = r() < dry * t * t * (0.4 + edge);       // 飛白：越到筆尾、越外側越乾
      if (gap) { if (on) { g.stroke(); g.beginPath(); on = false; } continue; }
      if (!on) { g.moveTo(px, py); on = true; } else g.lineTo(px, py);
    }
    if (on) g.stroke();
  }
}
function inkPainting(g0, W, H, PX, X, Y, seed = 610) {
  const r = rng(seed);
  // 濕墨先畫在另一層，再稍微模糊疊上去（濕紙暈開）；乾筆直接畫在主畫面
  const [lc, wet] = canvas(W, H);
  const dab = (gg, x, y, rad, a) => { const gr = gg.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(12,12,11,${a})`); gr.addColorStop(0.6, `rgba(12,12,11,${a * 0.75})`); gr.addColorStop(1, 'rgba(12,12,11,0)'); gg.fillStyle = gr; gg.beginPath(); gg.arc(x, y, rad, 0, 6.29); gg.fill(); };
  // 樹叢：一團濃墨點葉
  const foliage = (gg, x, y, s, tone = 0.95) => {
    for (let i = 0; i < 26; i++) { const a = r() * 6.29, d = Math.pow(r(), 0.7) * s; dab(gg, x + Math.cos(a) * d * 1.2, y - Math.abs(Math.sin(a)) * d * 0.8, s * (0.18 + r() * 0.22), tone * (0.5 + r() * 0.5)); }
    for (let i = 0; i < 40; i++) { const a = r() * 6.29, d = s * (0.6 + r() * 0.5); g0.fillStyle = `rgba(10,10,9,${0.6 + r() * 0.35})`; g0.beginPath(); g0.ellipse(x + Math.cos(a) * d * 1.2, y - Math.abs(Math.sin(a)) * d * 0.8, s * (0.03 + r() * 0.06), s * (0.02 + r() * 0.04), r() * 3, 0, 6.29); g0.fill(); }
  };
  // 一座崖：寬筆淡墨刷面 → 中墨直皴 → 濃墨壓頂 → 樹叢
  const cliff = (x0, x1, top, bot, { dark = 1, lean = 0, trees = 1, cap = 1 } = {}) => {
    const f = ridgeFn(r, 4, 2), w = x1 - x0;
    const topAt = x => { const u = Math.max(0, Math.min(1, (x - x0) / w)); return top + (bot - top) * (1 - Math.sin(Math.PI * Math.pow(u, 0.9))) * 0.45 + f(u * 0.5) * (bot - top) * 0.07; };
    const path = new Path2D(); path.moveTo(x0, bot); for (let i = 0; i <= 50; i++) { const x = x0 + w * i / 50; path.lineTo(x, topAt(x)); } path.lineTo(x1, bot); path.closePath();
    // ① 寬筆淡墨：一筆一筆由上往下刷，留下筆跟筆之間的白
    wet.save(); wet.clip(path);
    for (let i = 0; i < w / (PX * 0.24); i++) {
      const x = x0 + r() * w, ty = topAt(x);
      stroke(wet, r, x, ty - PX * 0.05, (bot - ty) * (0.3 + r() * 0.7), Math.PI / 2 + lean + (r() - 0.5) * 0.35, PX * (0.3 + r() * 0.55), (0.1 + r() * 0.25) * dark, 0.8);
    }
    // 大片淡墨渲染（沒有筆觸的灰面）
    for (let i = 0; i < w / (PX * 0.3); i++) { const x = x0 + r() * w, ty = topAt(x); dab(wet, x, ty + (bot - ty) * r() * 0.6, PX * (0.4 + r() * 0.8), (0.05 + r() * 0.12) * dark); }
    // 崖邊：左右兩側壓一道濃墨
    for (let i = 0; i < 14; i++) { const side = r() < 0.5 ? x0 + w * r() * 0.12 : x1 - w * r() * 0.12; const ty = topAt(side); dab(wet, side, ty + (bot - ty) * r() * 0.55, PX * (0.1 + r() * 0.22), (0.3 + r() * 0.5) * dark); }
    // ② 濃墨壓頂：山頂一帶一大片濕的濃墨
    for (let i = 0; i < w / (PX * 0.06) * cap; i++) { const x = x0 + r() * w, ty = topAt(x); dab(wet, x, ty + PX * (0.02 + Math.pow(r(), 2) * 0.5), PX * (0.14 + r() * 0.38), (0.45 + r() * 0.5) * dark); }
    wet.restore();
    // ③ 中墨直皴（乾筆，有飛白）
    g0.save(); g0.clip(path);
    for (let i = 0; i < w / (PX * 0.18) * dark; i++) {
      const x = x0 + r() * w, ty = topAt(x), y = ty + Math.pow(r(), 1.8) * (bot - ty) * 0.75;
      const fade = 1 - (y - ty) / (bot - ty);
      stroke(g0, r, x, y, (bot - ty) * (0.08 + r() * 0.4) * (0.4 + fade * 0.6), Math.PI / 2 + lean + (r() - 0.5) * 0.5, PX * (0.05 + r() * 0.18), (0.2 + r() * 0.5) * dark * (0.3 + fade * 0.7), 0.85);
    }
    g0.restore();
    // ④ 輪廓勾一兩筆、山頂樹叢
    for (let i = 0; i < 50; i += 3 + Math.floor(r() * 4)) { const xa = x0 + w * i / 50, xb = x0 + w * Math.min(50, i + 3) / 50; stroke(g0, r, xa, topAt(xa), Math.hypot(xb - xa, topAt(xb) - topAt(xa)), Math.atan2(topAt(xb) - topAt(xa), xb - xa), PX * 0.05, 0.75 * dark, 0.4); }
    for (let i = 0; i < 9 * trees; i++) { const x = x0 + w * (0.05 + r() * 0.9); foliage(wet, x, topAt(x) + PX * 0.08, PX * (0.22 + r() * 0.4) * Math.sqrt(trees), 1); }
    return topAt;
  };
  // ── 構圖（參考大寫意立軸：右上主峰、左側高崖、中間瀑布、下方水口小橋）
  cliff(W * 0.3, W * 1.08, -H * 0.04, H * 0.44, { dark: 1.1, lean: 0.06, trees: 1.4 });
  cliff(-W * 0.08, W * 0.33, H * 0.2, H * 1.0, { dark: 1.0, lean: -0.04, trees: 1 });
  cliff(W * 0.37, W * 0.76, H * 0.5, H * 0.88, { dark: 0.7, lean: 0.05, trees: 0.6, cap: 0.6 });
  cliff(W * 0.7, W * 1.06, H * 0.52, H * 0.76, { dark: 0.9, trees: 0.8 });
  // 濕墨層疊回來（稍微模糊，像濕紙暈開）
  if ('filter' in g0 && typeof g0.filter === 'string') { g0.save(); g0.filter = `blur(${Math.max(1, PX * 0.012)}px)`; g0.drawImage(lc, 0, 0); g0.restore(); }
  else g0.drawImage(lc, 0, 0);
  const g = g0;
  // 松樹（右邊岩頭上）
  for (let i = 0; i < 3; i++) { const x = W * (0.47 + i * 0.06), y = H * 0.5; stroke(g, r, x, y, PX * 0.5, -Math.PI / 2 + (r() - 0.5) * 0.4, PX * 0.05, 0.9, 0.2); foliage(g, x, y - PX * 0.4, PX * 0.2, 1); }
  // 瀑布：兩崖之間留白，幾道淡水線
  const fallG = g.createLinearGradient(0, H * 0.46, 0, H * 0.9); fallG.addColorStop(0, 'rgba(246,244,238,.97)'); fallG.addColorStop(1, 'rgba(246,244,238,.3)');
  g.fillStyle = fallG; g.fillRect(W * 0.3, H * 0.46, W * 0.075, H * 0.44);
  g.strokeStyle = 'rgba(30,30,28,.18)'; g.lineWidth = Math.max(1, PX * 0.008);
  for (let i = 0; i < 12; i++) { const x = W * (0.305 + r() * 0.065); g.beginPath(); g.moveTo(x, H * 0.47); g.lineTo(x + (r() - 0.5) * 3, H * (0.7 + r() * 0.15)); g.stroke(); }
  // 樓閣、屋舍、欄杆（細線）
  const pav = (x, y, s) => {
    g.fillStyle = 'rgba(14,13,12,.92)'; g.strokeStyle = 'rgba(14,13,12,.9)'; g.lineWidth = Math.max(1, s * 0.07);
    g.beginPath(); g.moveTo(x - s * 1.15, y - s * 0.55); g.quadraticCurveTo(x, y - s * 1.05, x + s * 1.15, y - s * 0.55); g.lineTo(x + s * 0.8, y - s * 0.62); g.quadraticCurveTo(x, y - s * 0.85, x - s * 0.8, y - s * 0.62); g.closePath(); g.fill();
    g.fillStyle = 'rgba(246,243,235,.9)'; g.fillRect(x - s * 0.78, y - s * 0.55, s * 1.56, s * 0.55);
    g.beginPath(); g.moveTo(x - s * 0.8, y - s * 0.55); g.lineTo(x - s * 0.8, y); g.moveTo(x + s * 0.8, y - s * 0.55); g.lineTo(x + s * 0.8, y);
    g.moveTo(x - s * 1.05, y); g.lineTo(x + s * 1.05, y); g.moveTo(x - s * 1.05, y - s * 0.2); g.lineTo(x + s * 1.05, y - s * 0.2);
    for (let i = -4; i <= 4; i++) { g.moveTo(x + i * s * 0.23, y - s * 0.2); g.lineTo(x + i * s * 0.23, y); }
    g.stroke();
  };
  pav(W * 0.3, H * 0.27, PX * 0.32); pav(W * 0.43, H * 0.245, PX * 0.26); pav(W * 0.72, H * 0.47, PX * 0.26);
  // 水口：小橋、蘆葦、水紋
  const by = H * 0.935, bx0 = W * 0.56, bx1 = W * 0.98, bs = PX * 0.55;
  g.strokeStyle = 'rgba(14,13,12,.85)'; g.lineWidth = Math.max(1.5, PX * 0.02);
  g.beginPath(); g.moveTo(bx0, by); g.quadraticCurveTo((bx0 + bx1) / 2, by - bs * 0.7, bx1, by); g.stroke();
  g.beginPath(); g.moveTo(bx0, by - bs * 0.3); g.quadraticCurveTo((bx0 + bx1) / 2, by - bs, bx1, by - bs * 0.3); g.stroke();
  for (let i = 1; i < 9; i++) { const t = i / 9, x = bx0 + (bx1 - bx0) * t, yy = by - Math.sin(Math.PI * t) * bs * 0.35; g.beginPath(); g.moveTo(x, yy); g.lineTo(x, yy - bs * 0.3); g.stroke(); }
  const reeds = (x, y, n, h) => { for (let i = 0; i < n; i++) { const px = x + (r() - 0.5) * h * 1.6, bend = (r() - 0.5) * h * 0.4; g.strokeStyle = `rgba(14,13,12,${0.55 + r() * 0.4})`; g.lineWidth = Math.max(1, PX * (0.008 + r() * 0.01)); g.beginPath(); g.moveTo(px, y); g.quadraticCurveTo(px + bend * 0.3, y - h * 0.5, px + bend, y - h * (0.6 + r() * 0.5)); g.stroke(); } };
  reeds(W * 0.12, H * 0.97, 18, PX * 0.55); reeds(W * 0.48, H * 0.98, 12, PX * 0.45); reeds(W * 0.88, H * 0.96, 10, PX * 0.4);
  for (let i = 0; i < 26; i++) { const x = r() * W, y = H * (0.9 + r() * 0.1); stroke(g, r, x, y, PX * (0.3 + r() * 0.6), (r() - 0.5) * 0.05, PX * 0.03, 0.35, 0.6); }
  // 雲氣：留白把山腰斷開
  const cloud = (y, hh, alpha) => { for (let i = 0; i < 26; i++) { const x = r() * W, ww = W * (0.12 + r() * 0.25), yy = y + (r() - 0.5) * hh; const gr = g.createRadialGradient(x, yy, 0, x, yy, ww); gr.addColorStop(0, `rgba(246,244,238,${alpha})`); gr.addColorStop(1, 'rgba(246,244,238,0)'); g.save(); g.translate(x, yy); g.scale(1, 0.25); g.translate(-x, -yy); g.fillStyle = gr; g.beginPath(); g.arc(x, yy, ww, 0, 6.29); g.fill(); g.restore(); } };
  cloud(H * 0.2, H * 0.04, 0.6); cloud(Y(4.5), PX * 0.6, 0.92); cloud(H * 0.87, H * 0.04, 0.6);
  // 飛鳥
  g.strokeStyle = 'rgba(30,30,28,.7)'; g.lineWidth = Math.max(1, PX * 0.01);
  for (let i = 0; i < 4; i++) { const x = W * (0.1 + r() * 0.15), y = H * (0.1 + r() * 0.05), s = PX * 0.06; g.beginPath(); g.moveTo(x - s, y - s * 0.3); g.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y); g.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.3); g.stroke(); }
}

// ===== 棋盤：整張是一幅水墨山水，格線用墨線描在上面 =====
// 棋盤外框 9.6 × 10.8，格線從 (0.8, 0.9) 開始，每格 1
export function boardTexture(PX = 200) {
  const W = Math.round(9.6 * PX), H = Math.round(10.8 * PX);
  const [cv, g] = canvas(W, H); const r = rng(77);
  paper(g, W, H, r, '#f1ede3');
  const X = c => (0.8 + c) * PX, Y = rr => (0.9 + rr) * PX;
  inkPainting(g, W, H, PX, X, Y);
  // 下棋的範圍蓋一層薄薄的紙色，畫還看得到，但格線和棋子更清楚
  g.fillStyle = 'rgba(244,241,233,.18)'; g.fillRect(X(-0.45), Y(-0.45), 8.9 * PX, 9.9 * PX);
  const all = [];
  for (let rr = 0; rr < 10; rr++) all.push([X(0), Y(rr), X(8), Y(rr)]);
  for (let c = 0; c < 9; c++) { if (c === 0 || c === 8) all.push([X(c), Y(0), X(c), Y(9)]); else { all.push([X(c), Y(0), X(c), Y(4)]); all.push([X(c), Y(5), X(c), Y(9)]); } }
  all.push([X(3), Y(0), X(5), Y(2)], [X(5), Y(0), X(3), Y(2)], [X(3), Y(7), X(5), Y(9)], [X(5), Y(7), X(3), Y(9)]);
  // 先描一圈紙色光暈（壓在濃墨上也看得到），再畫墨線
  g.lineCap = 'round';
  for (const l of all) { g.strokeStyle = 'rgba(246,243,235,.75)'; g.lineWidth = PX * 0.07; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }
  for (const l of all) { g.strokeStyle = 'rgba(28,25,22,.92)'; g.lineWidth = PX * 0.026; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }
  const m = PX * 0.2;
  g.strokeStyle = 'rgba(246,243,235,.8)'; g.lineWidth = PX * 0.11; g.strokeRect(X(0) - m, Y(0) - m, 8 * PX + 2 * m, 9 * PX + 2 * m);
  g.strokeStyle = 'rgba(28,25,22,.95)'; g.lineWidth = PX * 0.05; g.strokeRect(X(0) - m, Y(0) - m, 8 * PX + 2 * m, 9 * PX + 2 * m);
  // 炮位、兵位花記
  const mark = (c, rr) => {
    const d = PX * 0.09, l = PX * 0.18;
    for (const pass of [0, 1]) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if ((c === 0 && sx < 0) || (c === 8 && sx > 0)) continue;
      const x = X(c) + sx * d, y = Y(rr) + sy * d;
      g.strokeStyle = pass ? 'rgba(28,25,22,.92)' : 'rgba(246,243,235,.75)'; g.lineWidth = pass ? PX * 0.022 : PX * 0.06;
      g.beginPath(); g.moveTo(x + sx * l, y); g.lineTo(x, y); g.lineTo(x, y + sy * l); g.stroke();
    }
  };
  for (const c of [1, 7]) { mark(c, 2); mark(c, 7); }
  for (const c of [0, 2, 4, 6, 8]) { mark(c, 3); mark(c, 6); }
  // 楚河　漢界
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${PX * 0.7}px ${BRUSH}`;
  const txt = (s, x, flip) => {
    g.save(); g.translate(x, Y(4.5)); if (flip) g.rotate(Math.PI);
    g.lineWidth = PX * 0.1; g.strokeStyle = 'rgba(246,243,235,.9)'; g.lineJoin = 'round'; g.strokeText(s, 0, 0);
    g.fillStyle = 'rgba(16,14,12,.95)'; g.fillText(s, 0, 0); g.restore();
  };
  txt('楚', X(1.5)); txt('河', X(2.6)); txt('漢', X(6.5), true); txt('界', X(5.4), true);
  // 左上角題款（直書兩行）＋兩方小印
  g.save(); g.font = `400 ${PX * 0.28}px ${BRUSH}`; g.fillStyle = 'rgba(16,14,12,.9)'; g.textBaseline = 'top'; g.textAlign = 'center';
  [...'山水清音'].forEach((ch, i) => g.fillText(ch, PX * 0.42, PX * 0.12 + i * PX * 0.3));
  [...'弈局'].forEach((ch, i) => g.fillText(ch, PX * 0.12 + PX * 0.0, PX * 0.12 + i * PX * 0.3)); g.restore();
  seal(g, PX * 0.42, PX * 1.45, PX * 0.2, '弈'); seal(g, PX * 0.42, PX * 1.7, PX * 0.2, '局', 'rgba(178,34,28,.85)');
  return cv;
}
export function seal(g, x, y, s, ch, col = 'rgba(178,34,28,.9)') {
  g.save(); g.translate(x, y); g.rotate(-0.04);
  g.fillStyle = col; g.beginPath(); g.roundRect ? g.roundRect(-s / 2, -s / 2, s, s, s * 0.12) : g.rect(-s / 2, -s / 2, s, s); g.fill();
  g.fillStyle = '#f6ecd6'; g.font = `700 ${s * 0.72}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 0, s * 0.04);
  g.restore();
}
// ===== 棋子正面（經典款）：紅方象牙白底紅字、黑方墨黑底白字，外圈一道刻線 =====
export const BRUSH = "'XQBrush', 'XQKai', " + FONT;
export function pieceFace(ch, red, size = 512, king = false) {
  const [cv, g] = canvas(size, size); const r = rng(ch.charCodeAt(0) * 7 + (red ? 1 : 2));
  const c = size / 2;
  const base = g.createRadialGradient(c * 0.85, c * 0.75, size * 0.05, c, c, c);
  if (red) { base.addColorStop(0, '#fffdf8'); base.addColorStop(0.7, '#f1ebdf'); base.addColorStop(1, '#d9cfbd'); }
  else { base.addColorStop(0, '#4a4844'); base.addColorStop(0.7, '#2a2927'); base.addColorStop(1, '#151413'); }
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  // 玉石／墨石的細紋
  for (let i = 0; i < 40; i++) { g.strokeStyle = red ? `rgba(150,130,100,${0.03 + r() * 0.05})` : `rgba(255,255,255,${0.02 + r() * 0.04})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(r() * size, r() * size); g.bezierCurveTo(r() * size, r() * size, r() * size, r() * size, r() * size, r() * size); g.stroke(); }
  const ink = red ? '#c0201a' : '#f3efe6';
  // 刻線圓圈（帥將雙圈）
  const ring = (rad, w) => { g.lineWidth = w; g.strokeStyle = red ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(c + 1.5, c + 2, rad, 0, 6.29); g.stroke(); g.strokeStyle = ink; g.beginPath(); g.arc(c, c, rad, 0, 6.29); g.stroke(); };
  ring(size * 0.41, size * 0.018); if (king) ring(size * 0.375, size * 0.008);
  // 字：刻進去的感覺（下緣亮邊、上緣陰影）
  const fs = size * (king ? 0.56 : 0.54);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${fs}px ${BRUSH}`;
  const cy = c + size * 0.025;
  const draw = (fill, dx, dy) => {
    g.fillStyle = fill;
    if (ch === '傌') { // 字型裡沒有「傌」：用「俥」的單人旁＋「馬」拼起來
      g.save(); g.beginPath(); g.rect(0, 0, c - fs * 0.2 + dx, size); g.clip(); g.fillText('俥', c + dx, cy + dy); g.restore();
      g.save(); g.translate(c + fs * 0.13 + dx, cy + dy); g.scale(0.7, 1); g.fillText('馬', 0, 0); g.restore();
    } else g.fillText(ch, c + dx, cy + dy);
  };
  draw(red ? 'rgba(255,255,255,.9)' : 'rgba(0,0,0,.7)', size * 0.008, size * 0.012);
  draw(ink, 0, 0);
  // 表面柔和的光澤
  const hl = g.createRadialGradient(c * 0.7, c * 0.55, 0, c * 0.7, c * 0.55, size * 0.45);
  hl.addColorStop(0, red ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.14)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.fillRect(0, 0, size, size);
  return cv;
}

// 大字橫幅（將軍、勝負）
export function bannerText(text, { color = '#b3241c', size = 220, stroke = '#f6ecd6' } = {}) {
  const w = size * (text.length + 0.6), h = size * 1.4;
  const [cv, g] = canvas(Math.ceil(w), Math.ceil(h)); const r = rng(text.charCodeAt(0));
  // 墨暈底
  for (let i = 0; i < 18; i++) {
    const x = w * (0.1 + r() * 0.8), y = h * (0.35 + r() * 0.3), rr = size * (0.4 + r() * 0.5);
    const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(246,236,214,.55)'); gr.addColorStop(1, 'rgba(246,236,214,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  // 邊緣淡出，不要看到方形的邊
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.5);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.translate(w / 2, h / 2); g.scale(1, h / w); g.translate(-w / 2, -h / 2); g.fillStyle = fade; g.fillRect(-w, -w, w * 3, w * 3); g.restore();
  g.globalCompositeOperation = 'source-over';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${size}px ${BRUSH}`;
  g.lineWidth = size * 0.1; g.strokeStyle = stroke; g.lineJoin = 'round'; g.strokeText(text, w / 2, h / 2);
  g.fillStyle = color; g.fillText(text, w / 2, h / 2);
  return cv;
}
// 圓形印章（勝負用）
export function roundSeal(text, size = 512) {
  const [cv, g] = canvas(size, size); const c = size / 2; const r = rng(9);
  g.fillStyle = 'rgba(184,32,26,.95)'; g.beginPath(); g.arc(c, c, c * 0.94, 0, 6.28); g.fill();
  g.strokeStyle = '#f6ecd6'; g.lineWidth = size * 0.03; g.beginPath(); g.arc(c, c, c * 0.8, 0, 6.28); g.stroke();
  g.fillStyle = '#f6ecd6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (text.length <= 1) { g.font = `400 ${size * 0.58}px ${BRUSH}`; g.fillText(text, c, c + size * 0.03); }
  else { g.font = `400 ${size * 0.36}px ${BRUSH}`; g.fillText(text[0], c, c - size * 0.17); g.fillText(text[1], c, c + size * 0.21); }
  // 印泥斑駁
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.5})`; g.beginPath(); g.arc(r() * size, r() * size, 1 + r() * 4, 0, 6.28); g.fill(); }
  g.globalCompositeOperation = 'source-over';
  return cv;
}
// 木紋（棋子側面、桌子）
export function woodTexture(w, h, { base = '#e2c189', dark = '150,100,45', seed = 3, rings = 40 } = {}) {
  const [cv, g] = canvas(w, h); const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < rings; i++) {
    const y = r() * h; g.strokeStyle = `rgba(${dark},${0.08 + r() * 0.18})`; g.lineWidth = 1 + r() * 3;
    g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 6 + Math.sin(x * 0.005 + i * 2) * 10); g.stroke();
  }
  return cv;
}
