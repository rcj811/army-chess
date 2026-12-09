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

// ===== 潑墨潑彩（張大千晚年那種：大片墨暈＋石青石綠滲開＋留白雲霧＋細筆點景） =====
// 一團顏料潑在濕紙上：在山形輪廓裡疊很多半透明的暈點，邊緣再加一圈較深的水漬
function pour(g, pts, r, { col, n = 260, a0 = 0.05, a1 = 0.14, rad = [0.04, 0.2], edge = 0.5, size }) {
  const path = new Path2D(); pts.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); path.closePath();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const S = size || Math.max(x1 - x0, y1 - y0);
  g.save(); g.clip(path);
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + Math.pow(r(), 0.8) * (y1 - y0);
    const rr = S * (rad[0] + r() * (rad[1] - rad[0]));
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    const a = a0 + r() * (a1 - a0);
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.7, `rgba(${col},${a * 0.6})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 6.29); g.fill();
  }
  // 水漬邊：顏料往外流到乾的地方，邊緣比較深
  if (edge) for (let i = 0; i < n * 0.4; i++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), rr = S * (0.02 + r() * 0.07);
    const gr = g.createRadialGradient(x, y, rr * 0.55, x, y, rr);
    gr.addColorStop(0, `rgba(${col},0)`); gr.addColorStop(0.85, `rgba(${col},${0.1 * edge})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 6.29); g.fill();
  }
  g.restore();
  // 輪廓外也滲一點
  for (let i = 0; i < n * 0.25; i++) {
    const [px, py] = pts[Math.floor(r() * pts.length)]; const rr = S * (0.01 + r() * 0.05);
    const gr = g.createRadialGradient(px, py, 0, px, py, rr); gr.addColorStop(0, `rgba(${col},${a0})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(px, py, rr, 0, 6.29); g.fill();
  }
}
// 山形：x0~x1 之間，山頂高度由雜訊決定，往下一直延伸到 yb
function peakShape(r, x0, x1, ytop, yb, { sharp = 1.6, freq = 3, jag = 0.06 } = {}) {
  const f = ridgeFn(r, 4, freq); const w = x1 - x0; const pts = [];
  for (let i = 0; i <= 80; i++) {
    const u = i / 80, x = x0 + u * w;
    const env = Math.sin(Math.PI * u);              // 兩端低、中間高
    let v = (f(u * 0.5) + 1.2) / 2.4; v = Math.pow(Math.max(0, v), sharp);
    const y = yb - (yb - ytop) * env * (0.35 + 0.65 * v) + (r() - 0.5) * w * jag * 0.1;
    pts.push([x, y]);
  }
  pts.push([x1, yb], [x0, yb]);
  return pts;
}
// 細筆：松、屋、瀑布、小舟、人
function tinyPine(g, x, y, s, r) {
  g.strokeStyle = 'rgba(25,22,18,.9)'; g.lineWidth = s * 0.08;
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s * 0.2, y - s * 0.6, x - s * 0.05, y - s * 1.3); g.stroke();
  for (let k = 0; k < 5; k++) { const yy = y - s * (0.35 + k * 0.22), ww = s * (0.55 - k * 0.08); g.fillStyle = `rgba(${r() < 0.5 ? '20,40,34' : '24,30,26'},.85)`; g.beginPath(); g.ellipse(x + (r() - 0.5) * s * 0.2, yy, ww, s * 0.09, (r() - 0.5) * 0.4, 0, 6.29); g.fill(); }
}
function hut(g, x, y, s) {
  g.fillStyle = 'rgba(246,238,218,.95)'; g.fillRect(x - s * 0.5, y - s * 0.45, s, s * 0.45);
  g.strokeStyle = 'rgba(25,20,15,.85)'; g.lineWidth = s * 0.06; g.strokeRect(x - s * 0.5, y - s * 0.45, s, s * 0.45);
  g.fillStyle = 'rgba(30,26,22,.9)'; g.beginPath(); g.moveTo(x - s * 0.75, y - s * 0.42); g.quadraticCurveTo(x, y - s * 0.95, x + s * 0.75, y - s * 0.42); g.closePath(); g.fill();
}
function falls(g, x, y0, y1, w, r) {
  const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, 'rgba(250,246,234,.95)'); gr.addColorStop(1, 'rgba(250,246,234,.2)');
  g.fillStyle = gr; g.fillRect(x - w / 2, y0, w, y1 - y0);
  g.strokeStyle = 'rgba(150,170,175,.5)'; g.lineWidth = 1;
  for (let i = 0; i < 14; i++) { const xx = x - w / 2 + r() * w; g.beginPath(); g.moveTo(xx, y0 + r() * 20); g.lineTo(xx + (r() - 0.5) * 3, y1 - r() * 20); g.stroke(); }
}
function boat(g, x, y, s) {
  g.fillStyle = 'rgba(30,26,22,.9)'; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x, y + s * 0.35, x + s, y - s * 0.05); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x + s * 0.1, y - s * 0.02); g.lineTo(x + s * 0.25, y - s * 0.45); g.lineTo(x + s * 0.4, y - s * 0.02); g.fill();
  g.strokeStyle = 'rgba(30,26,22,.8)'; g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(x + s * 0.3, y - s * 0.3); g.lineTo(x + s * 1.5, y - s * 0.8); g.stroke();
}

// 整張棋盤的潑彩山水（W×H 畫布，X/Y 把格線座標轉成像素）
function splashPainting(g0, W, H, PX, X, Y, seed = 2026) {
  const r = rng(seed);
  let g = g0;
  const INK = '16,18,20', DEEP = '10,38,62', AZURE = '18,96,168', AZ2 = '40,130,196', MAL = '16,138,108', MAL2 = '70,172,136', OCHRE = '170,120,60';
  // 天光：紙上淡淡的暖色
  const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, 'rgba(210,190,150,.25)'); sky.addColorStop(0.5, 'rgba(255,250,235,0)'); sky.addColorStop(1, 'rgba(200,180,140,.2)');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // 顏料先潑在另一層，最後模糊疊上去，邊緣才會像濕紙上暈開
  const [lc, lg] = canvas(W, H); g = lg;
  // 不規則的潑墨塊（不照山形，像整碗墨潑上去）
  const blob = (cx, cy, R, k = 10) => { const f = ridgeFn(r, 4, 2); const pts = []; for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; const rr = R * (0.7 + f(i / 90) * 0.28 + (r() - 0.5) * 0.05); pts.push([cx + Math.cos(a) * rr * 1.25, cy + Math.sin(a) * rr]); } void k; return pts; };
  // ─ 遠山（上方，黑方那頭）：濃墨主峰，石青從山腰滲開
  const far = peakShape(r, -PX * 0.6, W * 0.7, -PX * 0.2, Y(3.8), { sharp: 1.2, freq: 2 });
  pour(g, far, r, { col: INK, n: 700, a0: 0.08, a1: 0.26, rad: [0.03, 0.2] });
  pour(g, far, r, { col: AZURE, n: 420, a0: 0.1, a1: 0.32, rad: [0.03, 0.16], edge: 1 });
  pour(g, blob(X(1.2), Y(0.6), PX * 1.9), r, { col: INK, n: 380, a0: 0.1, a1: 0.3, rad: [0.04, 0.22] });
  pour(g, blob(X(2.6), Y(1.6), PX * 1.3), r, { col: DEEP, n: 260, a0: 0.1, a1: 0.28, rad: [0.04, 0.2] });
  const far2 = peakShape(r, W * 0.42, W + PX * 0.6, PX * 0.6, Y(3.6), { sharp: 1.5, freq: 3 });
  pour(g, far2, r, { col: INK, n: 520, a0: 0.07, a1: 0.22, rad: [0.03, 0.18] });
  pour(g, far2, r, { col: MAL, n: 380, a0: 0.1, a1: 0.32, rad: [0.03, 0.15], edge: 1 });
  pour(g, blob(X(6.8), Y(1.0), PX * 1.4), r, { col: MAL2, n: 200, a0: 0.08, a1: 0.24, rad: [0.04, 0.18] });
  pour(g, peakShape(r, W * 0.6, W * 0.98, PX * 1.2, Y(3.0), { sharp: 2.2 }), r, { col: AZ2, n: 200, a0: 0.08, a1: 0.24, rad: [0.03, 0.12] });
  // ─ 近山（下方，紅方那頭）：右下潑墨崖壁＋石綠、左下石青
  const nearL = peakShape(r, -PX * 0.8, W * 0.52, Y(5.3), H + PX * 0.3, { sharp: 1.2, freq: 2 });
  pour(g, nearL, r, { col: INK, n: 640, a0: 0.08, a1: 0.25, rad: [0.03, 0.2] });
  pour(g, nearL, r, { col: AZ2, n: 420, a0: 0.1, a1: 0.32, rad: [0.03, 0.16], edge: 1 });
  const nearR = peakShape(r, W * 0.38, W + PX * 0.8, Y(5.0), H + PX * 0.3, { sharp: 1.4, freq: 3 });
  pour(g, nearR, r, { col: INK, n: 720, a0: 0.09, a1: 0.28, rad: [0.03, 0.18] });
  pour(g, nearR, r, { col: MAL, n: 420, a0: 0.11, a1: 0.34, rad: [0.03, 0.15], edge: 1 });
  pour(g, blob(X(7.4), Y(8.4), PX * 1.9), r, { col: INK, n: 380, a0: 0.1, a1: 0.32, rad: [0.04, 0.22] });
  pour(g, blob(X(6.2), Y(7.2), PX * 1.2), r, { col: DEEP, n: 240, a0: 0.1, a1: 0.3, rad: [0.04, 0.2] });
  pour(g, blob(X(0.8), Y(8.6), PX * 1.4), r, { col: DEEP, n: 220, a0: 0.08, a1: 0.26, rad: [0.04, 0.2] });
  pour(g, peakShape(r, W * 0.0, W * 0.32, Y(7.2), H, { sharp: 1.5 }), r, { col: OCHRE, n: 120, a0: 0.05, a1: 0.14, rad: [0.03, 0.1], edge: 0.3 });
  // 潑出去的墨點
  for (let i = 0; i < 90; i++) { const x = r() * W, y = r() < 0.5 ? r() * Y(3.4) : Y(5.6) + r() * (H - Y(5.6)); const rr = PX * (0.01 + Math.pow(r(), 3) * 0.08); g.fillStyle = `rgba(${r() < 0.6 ? INK : r() < 0.5 ? AZURE : MAL},${0.25 + r() * 0.5})`; g.beginPath(); g.arc(x, y, rr, 0, 6.29); g.fill(); }
  g = g0;
  const soft = Math.max(2, PX * 0.05);
  if ('filter' in g && typeof g.filter === 'string') {
    g.save(); g.filter = `blur(${soft}px)`; g.globalAlpha = 0.85; g.drawImage(lc, 0, 0); g.restore();
    g.save(); g.filter = 'none'; g.globalAlpha = 0.4; g.drawImage(lc, 0, 0); g.restore();
  } else { // 不支援 filter（Safari）：縮小再放大，一樣有柔邊
    const k = Math.max(1, Math.round(soft / 1.5)); const [sc, sg] = canvas(Math.ceil(W / k), Math.ceil(H / k));
    sg.imageSmoothingEnabled = true; sg.drawImage(lc, 0, 0, sc.width, sc.height);
    g.save(); g.imageSmoothingEnabled = true; g.globalAlpha = 0.85; g.drawImage(sc, 0, 0, W, H); g.globalAlpha = 0.4; g.drawImage(lc, 0, 0); g.restore();
  }
  // 礦物顏料的顆粒
  for (let i = 0; i < W * H / 260; i++) { const x = r() * W, y = r() * H; g.fillStyle = `rgba(${r() < 0.5 ? AZURE : MAL},${r() * 0.18})`; g.fillRect(x, y, 1.5, 1.5); }
  // ─ 留白：雲霧帶，把山攔腰斷開
  const cloud = (y, hh, alpha) => { for (let i = 0; i < 30; i++) { const x = r() * W, ww = W * (0.1 + r() * 0.25), yy = y + (r() - 0.5) * hh; const gr = g.createRadialGradient(x, yy, 0, x, yy, ww); gr.addColorStop(0, `rgba(244,236,214,${alpha})`); gr.addColorStop(1, 'rgba(244,236,214,0)'); g.save(); g.translate(x, yy); g.scale(1, 0.22); g.translate(-x, -yy); g.fillStyle = gr; g.beginPath(); g.arc(x, yy, ww, 0, 6.29); g.fill(); g.restore(); } };
  cloud(Y(2.4), PX * 0.5, 0.42); cloud(Y(4.5), PX * 0.9, 0.85); cloud(Y(7.4), PX * 0.4, 0.35);
  // ─ 河：淡淡的水紋，一葉扁舟
  g.strokeStyle = 'rgba(60,90,100,.35)'; g.lineWidth = 1.4;
  for (let i = 0; i < 40; i++) { const x = r() * W, y = Y(4) + r() * PX; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y - 3, x + 40 + r() * 50, y); g.stroke(); }
  boat(g, X(3.7), Y(4.7), PX * 0.22);
  // ─ 點景：瀑布、松樹、茅屋
  falls(g, X(6.6), Y(5.9), Y(7.6), PX * 0.12, r);
  falls(g, X(1.3), Y(1.4), Y(2.8), PX * 0.09, r);
  for (const [cx, cy, n] of [[X(0.6), Y(5.8), 4], [X(7.3), Y(5.5), 5], [X(2.2), Y(0.9), 4], [X(5.8), Y(1.3), 3], [X(4.6), Y(8.2), 3]]) for (let k = 0; k < n; k++) tinyPine(g, cx + (r() - 0.5) * PX * 0.6, cy + r() * PX * 0.2, PX * (0.22 + r() * 0.12), r);
  hut(g, X(6.2), Y(1.6), PX * 0.18); hut(g, X(1.9), Y(6.4), PX * 0.16);
  // 金粉（張大千常在青綠上撒一點泥金）
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(222,180,80,${0.3 + r() * 0.5})`; g.beginPath(); g.arc(r() * W, r() * H, 0.6 + r() * 1.6, 0, 6.29); g.fill(); }
}

// ===== 棋盤：整張是潑墨潑彩山水，格線用象牙色描在上面 =====
// 棋盤外框 9.6 × 10.8，格線從 (0.8, 0.9) 開始，每格 1
export function boardTexture(PX = 200) {
  const W = Math.round(9.6 * PX), H = Math.round(10.8 * PX);
  const [cv, g] = canvas(W, H); const r = rng(77);
  paper(g, W, H, r, '#ece0c2');
  const X = c => (0.8 + c) * PX, Y = rr => (0.9 + rr) * PX;
  splashPainting(g, W, H, PX, X, Y);
  // 下棋的地方蓋一層很薄的紙色，格線和棋子才清楚，但山水還透得出來
  g.fillStyle = 'rgba(238,228,200,.08)'; g.fillRect(X(-0.5), Y(-0.5), 9 * PX, 10 * PX);
  // 格線：深色底線＋象牙色主線（淺處、深處都看得清楚）
  g.lineCap = 'square';
  const line = (x0, y0, x1, y1, lw = PX * 0.022) => {
    g.strokeStyle = 'rgba(18,14,10,.72)'; g.lineWidth = lw * 2.4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    g.strokeStyle = 'rgba(250,240,214,.95)'; g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  };
  const all = [];
  for (let rr = 0; rr < 10; rr++) all.push([X(0), Y(rr), X(8), Y(rr)]);
  for (let c = 0; c < 9; c++) { if (c === 0 || c === 8) all.push([X(c), Y(0), X(c), Y(9)]); else { all.push([X(c), Y(0), X(c), Y(4)]); all.push([X(c), Y(5), X(c), Y(9)]); } }
  all.push([X(3), Y(0), X(5), Y(2)], [X(5), Y(0), X(3), Y(2)], [X(3), Y(7), X(5), Y(9)], [X(5), Y(7), X(3), Y(9)]);
  // 先畫全部深色底線，再畫全部亮線，交叉點才乾淨
  g.lineCap = 'round';
  for (const l of all) { g.strokeStyle = 'rgba(12,10,8,.75)'; g.lineWidth = PX * 0.062; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }
  for (const l of all) { g.strokeStyle = 'rgba(252,244,220,.97)'; g.lineWidth = PX * 0.028; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }
  // 外框：金線
  const m = PX * 0.2; g.strokeStyle = 'rgba(18,14,10,.6)'; g.lineWidth = PX * 0.09; g.strokeRect(X(0) - m, Y(0) - m, 8 * PX + 2 * m, 9 * PX + 2 * m);
  g.strokeStyle = '#d9b25a'; g.lineWidth = PX * 0.035; g.strokeRect(X(0) - m, Y(0) - m, 8 * PX + 2 * m, 9 * PX + 2 * m);
  void line;
  // 炮位、兵位花記
  const mark = (c, rr) => {
    const d = PX * 0.09, l = PX * 0.18;
    for (const pass of [0, 1]) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if ((c === 0 && sx < 0) || (c === 8 && sx > 0)) continue;
      const x = X(c) + sx * d, y = Y(rr) + sy * d;
      g.strokeStyle = pass ? 'rgba(250,240,214,.95)' : 'rgba(18,14,10,.7)'; g.lineWidth = pass ? PX * 0.02 : PX * 0.045;
      g.beginPath(); g.moveTo(x + sx * l, y); g.lineTo(x, y); g.lineTo(x, y + sy * l); g.stroke();
    }
  };
  for (const c of [1, 7]) { mark(c, 2); mark(c, 7); }
  for (const c of [0, 2, 4, 6, 8]) { mark(c, 3); mark(c, 6); }
  // 楚河　漢界：毛筆大字，跟真的棋盤一樣「楚河」朝紅方、「漢界」朝黑方
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${PX * 0.7}px ${BRUSH}`;
  const txt = (s, x, flip) => {
    g.save(); g.translate(x, Y(4.5)); if (flip) g.rotate(Math.PI);
    g.lineWidth = PX * 0.08; g.strokeStyle = 'rgba(246,238,216,.85)'; g.lineJoin = 'round'; g.strokeText(s, 0, 0);
    g.fillStyle = 'rgba(16,14,12,.95)'; g.fillText(s, 0, 0); g.restore();
  };
  txt('楚', X(1.5)); txt('河', X(2.6)); txt('漢', X(6.5), true); txt('界', X(5.4), true);
  // 題款與印章（右上角直書）
  g.save(); g.font = `400 ${PX * 0.3}px ${BRUSH}`; g.fillStyle = 'rgba(20,18,15,.85)'; g.textBaseline = 'top';
  [...'山水清音'].forEach((ch, i) => g.fillText(ch, W - PX * 0.3, PX * 0.14 + i * PX * 0.31)); g.restore();
  seal(g, W - PX * 0.3, PX * 1.55, PX * 0.26, '弈');
  seal(g, PX * 0.32, H - PX * 0.32, PX * 0.3, '局', 'rgba(178,34,28,.85)');
  return cv;
}
export function seal(g, x, y, s, ch, col = 'rgba(178,34,28,.9)') {
  g.save(); g.translate(x, y); g.rotate(-0.04);
  g.fillStyle = col; g.beginPath(); g.roundRect ? g.roundRect(-s / 2, -s / 2, s, s, s * 0.12) : g.rect(-s / 2, -s / 2, s, s); g.fill();
  g.fillStyle = '#f6ecd6'; g.font = `700 ${s * 0.72}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 0, s * 0.04);
  g.restore();
}

// ===== 棋子正面：亮漆底＋金色雙環＋回紋＋毛筆金字 =====
// 配色參考 GitHub gbtami/pychess-variants 裡 PlayOK 的象棋棋子（CC0）：朱紅漆與烏木黑漆、淺色大字
export const BRUSH = "'XQBrush', 'XQKai', " + FONT;
export function pieceFace(ch, red, size = 512, king = false) {
  const [cv, g] = canvas(size, size); const r = rng(ch.charCodeAt(0) * 7 + (red ? 1 : 2));
  const c = size / 2;
  const lac = g.createRadialGradient(c * 0.82, c * 0.72, size * 0.05, c, c, c);
  if (red) { lac.addColorStop(0, '#ef3a2a'); lac.addColorStop(0.55, '#c2160f'); lac.addColorStop(1, '#6e0805'); }
  else { lac.addColorStop(0, '#5a4330'); lac.addColorStop(0.55, '#2e1f14'); lac.addColorStop(1, '#100904'); }
  g.fillStyle = lac; g.fillRect(0, 0, size, size);
  // 漆面的細紋
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${red ? '90,0,0' : '0,0,0'},${0.04 + r() * 0.06})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.arc(c + (r() - 0.5) * 40, c + (r() - 0.5) * 40, size * (0.1 + r() * 0.4), r() * 6, r() * 6 + 1.5); g.stroke(); }
  const gold = (y0, y1) => { const gg = g.createLinearGradient(0, y0, 0, y1); gg.addColorStop(0, '#fff1b8'); gg.addColorStop(0.35, '#e2b34a'); gg.addColorStop(0.6, '#9c6b17'); gg.addColorStop(1, '#f3d27a'); return gg; };
  const G = gold(0, size);
  // 外圈金環（粗）＋內圈金環（細），中間一圈回紋
  g.strokeStyle = G; g.lineWidth = size * (king ? 0.04 : 0.03); g.beginPath(); g.arc(c, c, size * 0.455, 0, 6.29); g.stroke();
  g.lineWidth = size * 0.012; g.beginPath(); g.arc(c, c, size * 0.37, 0, 6.29); g.stroke();
  const n = king ? 16 : 12;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, rr = size * 0.41;
    g.save(); g.translate(c + Math.cos(a) * rr, c + Math.sin(a) * rr); g.rotate(a + Math.PI / 4);
    const s = size * (king ? 0.026 : 0.022);
    if (king) { // 帥將：龍鱗＋火焰紋
      g.fillStyle = G; g.beginPath(); g.moveTo(-s, s); g.quadraticCurveTo(0, -s * 1.8, s, s); g.quadraticCurveTo(0, 0, -s, s); g.fill();
    } else { // 回紋方塊
      g.strokeStyle = G; g.lineWidth = s * 0.35; g.strokeRect(-s, -s, s * 2, s * 2); g.fillStyle = G; g.fillRect(-s * 0.35, -s * 0.35, s * 0.7, s * 0.7);
    }
    g.restore();
  }
  // 字：先刻一道深色陰影，再填象牙金
  const fs = size * (king ? 0.58 : 0.54);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${fs}px ${BRUSH}`;
  const cy = c + size * 0.02;
  const ivory = g.createLinearGradient(0, c - fs / 2, 0, c + fs / 2);
  ivory.addColorStop(0, '#fffaea'); ivory.addColorStop(0.5, red ? '#ffe6a6' : '#f6dc93'); ivory.addColorStop(1, '#d9a944');
  const draw = (fill, dx, dy) => {
    g.fillStyle = fill;
    if (ch === '傌') { // 字型裡沒有「傌」：用「俥」的單人旁＋「馬」拼起來
      g.save(); g.beginPath(); g.rect(0, 0, c - fs * 0.2 + dx, size); g.clip(); g.fillText('俥', c + dx, cy + dy); g.restore();
      g.save(); g.translate(c + fs * 0.13 + dx, cy + dy); g.scale(0.7, 1); g.fillText('馬', 0, 0); g.restore();
    } else g.fillText(ch, c + dx, cy + dy);
  };
  draw('rgba(0,0,0,.55)', size * 0.012, size * 0.016);
  draw(ivory, 0, 0);
  g.lineWidth = size * 0.004; g.strokeStyle = 'rgba(120,70,10,.6)';
  // 漆面高光（左上一抹）
  const hl = g.createRadialGradient(c * 0.7, c * 0.55, 0, c * 0.7, c * 0.55, size * 0.42);
  hl.addColorStop(0, 'rgba(255,255,255,.28)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.beginPath(); g.ellipse(c * 0.75, c * 0.6, size * 0.36, size * 0.22, -0.5, 0, 6.29); g.fill();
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
