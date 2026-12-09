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

// ===== 棋盤（宣紙＋墨線＋楚河漢界） =====
// 棋盤外框 9.6 × 10.8，格線從 (0.8, 0.9) 開始，每格 1
export function boardTexture(PX = 200) {
  const W = Math.round(9.6 * PX), H = Math.round(10.8 * PX);
  const [cv, g] = canvas(W, H); const r = rng(77);
  paper(g, W, H, r, '#eadbb4');
  const X = c => (0.8 + c) * PX, Y = rr => (0.9 + rr) * PX;
  // 河道裡淡淡的山水
  g.save(); g.beginPath(); g.rect(X(0), Y(4), 8 * PX, PX); g.clip();
  const rr2 = rng(5);
  mist(g, W, Y(4.3), PX * 0.3, rr2, 0.5, '250,244,226');
  mountainLayer(g, W, H, rr2, { y0: Y(4.55), amp: PX * 0.28, ink: '120,120,110', sharp: 1.6, base: 3, x0: X(0), x1: X(8), periodic: false, strokes: false });
  mountainLayer(g, W, H, rr2, { y0: Y(4.78), amp: PX * 0.18, ink: '85,88,80', sharp: 2, base: 5, x0: X(0), x1: X(8), periodic: false, trees: 14 });
  g.fillStyle = 'rgba(234,219,180,.35)'; g.fillRect(X(0), Y(4), 8 * PX, PX);
  g.restore();
  // 墨線
  const ink = '#2a2018';
  g.strokeStyle = ink; g.lineCap = 'square';
  const line = (x0, y0, x1, y1, lw = PX * 0.03) => { g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  for (let rr = 0; rr < 10; rr++) line(X(0), Y(rr), X(8), Y(rr));
  for (let c = 0; c < 9; c++) {
    if (c === 0 || c === 8) line(X(c), Y(0), X(c), Y(9));
    else { line(X(c), Y(0), X(c), Y(4)); line(X(c), Y(5), X(c), Y(9)); }
  }
  // 九宮斜線
  line(X(3), Y(0), X(5), Y(2)); line(X(5), Y(0), X(3), Y(2));
  line(X(3), Y(7), X(5), Y(9)); line(X(5), Y(7), X(3), Y(9));
  // 外框雙線
  const m = PX * 0.18; g.lineWidth = PX * 0.06; g.strokeRect(X(0) - m, Y(0) - m, 8 * PX + 2 * m, 9 * PX + 2 * m);
  // 炮位、兵位的花記
  const mark = (c, rr) => {
    const d = PX * 0.08, l = PX * 0.18; g.lineWidth = PX * 0.025;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if ((c === 0 && sx < 0) || (c === 8 && sx > 0)) continue;
      const x = X(c) + sx * d, y = Y(rr) + sy * d;
      g.beginPath(); g.moveTo(x + sx * l, y); g.lineTo(x, y); g.lineTo(x, y + sy * l); g.stroke();
    }
  };
  for (const c of [1, 7]) { mark(c, 2); mark(c, 7); }
  for (const c of [0, 2, 4, 6, 8]) { mark(c, 3); mark(c, 6); }
  // 楚河　漢界（毛筆字）
  g.fillStyle = 'rgba(30,24,18,.88)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${PX * 0.62}px ${FONT}`;
  // 跟真的棋盤一樣：「楚河」朝紅方、「漢界」轉過來朝黑方
  const txt = (s, x, flip) => { g.save(); g.translate(x, Y(4.5)); if (flip) g.rotate(Math.PI); g.fillText(s, 0, 0); g.restore(); };
  txt('楚', X(1.5)); txt('河', X(2.6)); txt('漢', X(6.5), true); txt('界', X(5.4), true);
  // 角落的小印章
  seal(g, W - PX * 0.62, H - PX * 0.5, PX * 0.34, '弈');
  return cv;
}
export function seal(g, x, y, s, ch, col = 'rgba(178,34,28,.9)') {
  g.save(); g.translate(x, y); g.rotate(-0.04);
  g.fillStyle = col; g.beginPath(); g.roundRect ? g.roundRect(-s / 2, -s / 2, s, s, s * 0.12) : g.rect(-s / 2, -s / 2, s, s); g.fill();
  g.fillStyle = '#f6ecd6'; g.font = `700 ${s * 0.72}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 0, s * 0.04);
  g.restore();
}

// ===== 棋子正面：木頭 + 刻字 =====
export function pieceFace(ch, red, size = 256) {
  const [cv, g] = canvas(size, size); const r = rng(ch.charCodeAt(0));
  const c = size / 2;
  const wood = g.createRadialGradient(c * 0.8, c * 0.7, 0, c, c, c);
  wood.addColorStop(0, '#f7e2b5'); wood.addColorStop(0.75, '#ebcd92'); wood.addColorStop(1, '#d6b072');
  g.fillStyle = wood; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(150,100,40,${0.05 + r() * 0.08})`; g.lineWidth = 1 + r() * 2; g.beginPath(); g.ellipse(c + 30, c - 40, 20 + i * 9, 14 + i * 7, 0.4, 0, 6.28); g.stroke(); }
  const col = red ? '#b3241c' : '#1c1a17';
  // 刻線圓圈
  g.lineWidth = size * 0.025; g.strokeStyle = col; g.globalAlpha = 0.85;
  g.beginPath(); g.arc(c, c, size * 0.42, 0, 6.28); g.stroke(); g.globalAlpha = 1;
  // 字：先畫一點亮邊做出刻痕感
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${size * 0.64}px ${FONT}`;
  g.fillStyle = 'rgba(255,245,220,.8)'; g.fillText(ch, c + 2, c + size * 0.03 + 2);
  g.fillStyle = col; g.fillText(ch, c, c + size * 0.03);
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
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${size}px ${FONT}`;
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
  if (text.length <= 1) { g.font = `700 ${size * 0.58}px ${FONT}`; g.fillText(text, c, c + size * 0.03); }
  else { g.font = `700 ${size * 0.36}px ${FONT}`; g.fillText(text[0], c, c - size * 0.17); g.fillText(text[1], c, c + size * 0.21); }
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
