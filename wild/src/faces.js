// 六組牌面：全部用程式畫在畫布上，再做成一張大圖給畫面用
// 每個顏色固定配一個形狀（紅圓、黃三角、綠方、藍菱），分不清顏色時看形狀也能玩
import { SKIP, REV, D2, WILD, W4, col, val } from './cards.js';

export const CW = 240, CH = 360, COLS = 14, ROWS = 4; // 大圖：一色一列（13 張），第 14 欄放 變色、加四、牌背
const TAU = Math.PI * 2, X = CW / 2, Y = CH / 2;
const DELA = 'WDela, "Noto Sans TC", sans-serif', LILI = 'WLilita, WDela, sans-serif', BRUSH = 'WBrush, "Noto Serif TC", serif', PIX = 'WPixel, monospace';

// c 主色、l 亮色、d 深色（紅黃綠藍）
export const SETS = {
  pop: { n: '普普彩牌', c: ['#f0353f', '#ffbe0b', '#17b169', '#2176ff'], l: ['#ff7a72', '#ffdf6b', '#5fdc9b', '#6fb0ff'], d: ['#8f0f2b', '#a85b00', '#07603c', '#0b2f94'] },
  fruit: { n: '水果切盤', c: ['#f2495c', '#f7b500', '#5aa832', '#4a6fe0'], l: ['#ffd3d6', '#fff0b3', '#dcf2c4', '#d3defc'], d: ['#a3122a', '#8f5f00', '#2c6412', '#233c99'] },
  neon: { n: '霓虹夜店', c: ['#ff3b6b', '#ffd23b', '#2bf59a', '#36b7ff'], l: ['#ffb3c6', '#fff3c0', '#c4ffe4', '#c8ecff'], d: ['#4a0820', '#4a3300', '#003d26', '#06284d'] },
  ink: { n: '水墨丹青', c: ['#c2372e', '#c98a16', '#3f7f5a', '#2f5f93'], l: ['#e8a79c', '#ecd08c', '#aecfb8', '#a9c3dd'], d: ['#6d1612', '#6b4605', '#1b4430', '#16324f'] },
  pixel: { n: '像素小怪', c: ['#e8384f', '#f5b82e', '#3cb44b', '#3a7bf0'], l: ['#ff9aa5', '#ffe38a', '#9ce8a2', '#9cc3ff'], d: ['#7a1230', '#8a4f0f', '#12602f', '#1c2f8f'] },
  star: { n: '星際行星', c: ['#ff5d4a', '#ffc24a', '#38d39a', '#4b8dff'], l: ['#ffb09a', '#ffe6a8', '#a8f5d6', '#a9ccff'], d: ['#5c1422', '#5e3a08', '#084a41', '#12245f'] },
};

// ---------- 共用圖形 ----------
const circle = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
const oval = (g, x, y, a, b, rot = 0) => { g.beginPath(); g.ellipse(x, y, a, b, rot, 0, TAU); };
const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const lin = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
const rad = (g, x, y, r0, r1, ...s) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
const seeded = s => () => ((s = (s * 16807) % 2147483647) / 2147483647); // 固定亂數，每次畫出來都一樣

/** 顏色的形狀 */
export function sym(g, c, x, y, r) {
  g.beginPath();
  if (c === 0) g.arc(x, y, r * 0.95, 0, TAU);
  else if (c === 1) { g.moveTo(x, y - r * 1.05); g.lineTo(x + r * 1.05, y + r * 0.85); g.lineTo(x - r * 1.05, y + r * 0.85); g.closePath(); }
  else if (c === 2) g.rect(x - r * 0.88, y - r * 0.88, r * 1.76, r * 1.76);
  else { g.moveTo(x, y - r * 1.2); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.2); g.lineTo(x - r, y); g.closePath(); }
}
// 功能牌圖示：跳過＝箭頭跳過一個點；迴轉＝兩支相反的箭頭
function icon(g, v, x, y, r, fill, w = 0.3) {
  g.save(); g.translate(x, y); g.scale(r, r);
  g.strokeStyle = g.fillStyle = fill; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
  const head = (hx, hy, a, s = 0.42) => { g.save(); g.translate(hx, hy); g.rotate(a); g.beginPath(); g.moveTo(s * 0.95, 0); g.lineTo(-s * 0.55, -s); g.lineTo(-s * 0.55, s); g.closePath(); g.fill(); g.restore(); };
  if (v === SKIP) {
    g.beginPath(); g.arc(0, 0.3, 0.72, Math.PI, Math.PI * 1.86); g.stroke(); head(0.72, 0.28, Math.PI / 2);
    circle(g, 0, 0.5, 0.27); g.fill();
  } else for (const s of [1, -1]) {
    g.save(); g.scale(s, s); g.beginPath(); g.moveTo(-0.72, -0.08); g.quadraticCurveTo(-0.72, -0.5, -0.3, -0.5); g.lineTo(0.32, -0.5); g.stroke(); head(0.55, -0.5, 0); g.restore();
  }
  g.restore();
}
// 變色牌的風車：四片葉子四個顏色
function wheel(g, S, x, y, r, draw) {
  for (let i = 0; i < 4; i++) {
    g.save(); g.translate(x, y); g.rotate(0.3 + i * Math.PI / 2);
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(r * 0.15, -r * 0.9, r * 0.75, -r * 1.12, r * 0.98, -r * 0.5); g.bezierCurveTo(r * 0.8, -r * 0.42, r * 0.62, -r * 0.12, 0, 0); g.closePath();
    if (draw) draw(i); else { g.fillStyle = S.c[i]; g.fill(); }
    g.restore();
  }
}
const label = k => (k === W4 ? '+4' : val(k) === D2 ? '+2' : String(val(k)));
/** 文字正中央對齊 (x, y)；line 有給就先描邊 */
function text(g, t, x, y, size, font, fill, line, width) {
  g.font = `${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const m = g.measureText(t), yy = y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  if (line) { g.lineJoin = 'round'; g.lineWidth = width; g.strokeStyle = line; g.strokeText(t, x, yy); }
  if (fill) { g.fillStyle = fill; g.fillText(t, x, yy); }
}
// 正反兩個角落都畫
function bothEnds(g, draw) { draw(); g.save(); g.translate(CW, CH); g.rotate(Math.PI); draw(); g.restore(); }
// 角落小標：數字或圖示＋顏色形狀
function corners(g, k, S, font, fill, { x = 40, y = 42, line = null, shape = fill, scale = 1 } = {}) {
  const c = col(k), v = val(k);
  bothEnds(g, () => {
    if (k === WILD) wheel(g, S, x, y, 24);
    else if (v === SKIP || v === REV) icon(g, v, x, y, 25, fill, 0.36);
    else {
      const t = label(k); text(g, t, x, y, (t.length > 1 ? 40 : 56) * scale, font, fill, line, 8);
      if (v === 6 || v === 9) { g.fillStyle = fill; g.fillRect(x - 14, y + 25, 28, 5); } // 6 和 9 加底線
    }
    if (c < 4) { sym(g, c, x, y + 47, 11); g.fillStyle = shape; g.fill(); }
  });
}
function frame(g, color, w, inset, r) { g.lineWidth = w; g.strokeStyle = color; box(g, inset, inset, CW - inset * 2, CH - inset * 2, r); g.stroke(); }

// ---------- 普普彩牌：滿版色塊、形狀網點、超大數字 ----------
const NIGHT = '#17142b';
function halftone(g, c, color, dir = 1) {
  g.fillStyle = color;
  for (let j = 0; j < 17; j++) for (let i = 0; i < 12; i++) {
    const x = i * 23 + (j % 2) * 11.5 - 6, y = j * 23, t = (x / CW + y / CH) / 2, r = (dir > 0 ? t : 1 - t) * 9.5 - 1;
    if (r > 0.6) { sym(g, c, x, y, r); g.fill(); }
  }
}
const pop = {
  face(g, k, S) {
    const c = col(k), v = val(k);
    if (c === 4) {
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI * 0.75 + i * Math.PI / 2, b = a + Math.PI / 2;
        g.save(); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.cos(a) * 400, Y + Math.sin(a) * 400); g.lineTo(X + Math.cos(b) * 400, Y + Math.sin(b) * 400); g.closePath(); g.clip();
        g.fillStyle = S.c[i]; g.fillRect(0, 0, CW, CH); halftone(g, i, S.d[i] + '55', i > 1 ? 1 : -1); g.restore();
      }
      g.beginPath(); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = i % 2 ? 66 : 98; g.lineTo(X + Math.cos(a) * r, Y + Math.sin(a) * r); } g.closePath(); g.fillStyle = NIGHT; g.fill();
      if (k === W4) { text(g, '+4', X + 4, Y + 5, 80, DELA, S.c[0]); text(g, '+4', X, Y, 80, DELA, '#fff'); } else wheel(g, S, X, Y, 62);
    } else {
      g.fillStyle = S.c[c]; g.fillRect(0, 0, CW, CH); halftone(g, c, S.l[c] + 'aa');
      g.beginPath(); g.moveTo(0, 250); g.lineTo(CW, 92); g.lineTo(CW, 112); g.lineTo(0, 270); g.closePath(); g.fillStyle = S.d[c] + '40'; g.fill();
      if (v === SKIP || v === REV) { icon(g, v, X + 7, Y + 8, 88, S.d[c], 0.33); icon(g, v, X, Y, 88, '#fff', 0.33); }
      else { const s = v === D2 ? 110 : 190; text(g, label(k), X + 8, Y + 9, s, DELA, S.d[c]); text(g, label(k), X, Y, s, DELA, '#fff'); }
    }
    corners(g, k, S, DELA, '#fff', { line: c === 4 ? NIGHT : S.d[c] });
  },
  back(g, S) {
    g.fillStyle = NIGHT; g.fillRect(0, 0, CW, CH);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 5; i++) { const c = (i + j) % 4; sym(g, c, i * 48 + 24, j * 48 + 12, 15); g.fillStyle = S.c[c]; g.fill(); }
    frame(g, '#fff', 12, 6, 18);
  },
};

// ---------- 水果切盤：幾號就有幾顆水果（草莓、檸檬、奇異果、藍莓） ----------
const FRUIT = [
  (g, r) => {
    g.fillStyle = rad(g, -r * 0.3, -r * 0.3, 0, r * 1.6, '#ff7d82', '#e9263f', '#b90f2c');
    g.beginPath(); g.moveTo(0, r * 1.05); g.bezierCurveTo(-r * 0.75, r * 0.6, -r * 1.15, -r * 0.2, -r * 0.8, -r * 0.6); g.bezierCurveTo(-r * 0.5, -r * 0.9, r * 0.5, -r * 0.9, r * 0.8, -r * 0.6); g.bezierCurveTo(r * 1.15, -r * 0.2, r * 0.75, r * 0.6, 0, r * 1.05); g.fill();
    g.fillStyle = '#ffe08a'; for (const [x, y] of [[-0.45, -0.2], [0, -0.3], [0.45, -0.2], [-0.25, 0.15], [0.25, 0.15], [0, 0.5]]) { oval(g, x * r, y * r, r * 0.06, r * 0.1); g.fill(); }
    g.fillStyle = '#3f9a3a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, q = i % 2 ? 0.2 : 0.62; g.lineTo(Math.cos(a) * r * q * 1.15, -r * 0.72 + Math.sin(a) * r * q * 0.5); } g.closePath(); g.fill();
  },
  (g, r) => {
    g.fillStyle = '#f2ab00'; circle(g, 0, 0, r * 0.95); g.fill(); g.fillStyle = '#fff6cf'; circle(g, 0, 0, r * 0.84); g.fill();
    for (let i = 0; i < 8; i++) { g.save(); g.rotate(i / 8 * TAU - 0.5); g.beginPath(); g.moveTo(0, -r * 0.08); g.lineTo(r * 0.24, -r * 0.64); g.quadraticCurveTo(0, -r * 0.86, -r * 0.24, -r * 0.64); g.closePath(); g.fillStyle = lin(g, 0, -r * 0.8, 0, 0, '#ffcf1f', '#ffe36b'); g.fill(); g.restore(); }
  },
  (g, r) => {
    g.fillStyle = '#7a5a2c'; oval(g, 0, 0, r * 0.98, r * 0.92); g.fill();
    g.fillStyle = rad(g, 0, 0, r * 0.1, r * 0.88, '#f3f8c9', '#a4d64a', '#63ad25', '#8fcb3a'); oval(g, 0, 0, r * 0.87, r * 0.81); g.fill();
    g.fillStyle = '#fbfbe0'; oval(g, 0, 0, r * 0.24, r * 0.2); g.fill();
    g.fillStyle = '#27230f'; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; oval(g, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.39, r * 0.09, r * 0.045, a); g.fill(); }
  },
  (g, r) => {
    g.fillStyle = rad(g, -r * 0.3, -r * 0.3, 0, r * 1.2, '#9db5ff', '#4a64d0', '#25347f'); circle(g, 0, 0, r * 0.92); g.fill();
    g.fillStyle = '#1c2763'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, q = i % 2 ? 0.2 : 0.44; g.lineTo(Math.cos(a) * r * q, -r * 0.2 + Math.sin(a) * r * q * 0.85); } g.closePath(); g.fill();
    g.fillStyle = '#5c73d8'; oval(g, 0, -r * 0.2, r * 0.13, r * 0.11); g.fill(); g.fillStyle = '#ffffff66'; oval(g, -r * 0.5, -r * 0.42, r * 0.2, r * 0.1, -0.7); g.fill();
  },
];
const PIPS = [[], [[0, 0]], [[0, -1], [0, 1]], [[0, -1.5], [0, 0], [0, 1.5]], [[-1, -0.9], [1, -0.9], [-1, 0.9], [1, 0.9]], [[-1, -1.3], [1, -1.3], [0, 0], [-1, 1.3], [1, 1.3]], [[-1, -1.5], [1, -1.5], [-1, 0], [1, 0], [-1, 1.5], [1, 1.5]], [[-1, -1.5], [1, -1.5], [-1, 0], [1, 0], [-1, 1.5], [1, 1.5], [0, -0.75]], [[-1, -1.5], [1, -1.5], [-1, 0], [1, 0], [-1, 1.5], [1, 1.5], [0, -0.75], [0, 0.75]], [[-1.15, -1.3], [0, -1.3], [1.15, -1.3], [-1.15, 0], [0, 0], [1.15, 0], [-1.15, 1.3], [0, 1.3], [1.15, 1.3]]];
const PIP_R = [0, 78, 50, 38, 38, 34, 31, 29, 29, 25];
function putFruit(g, c, x, y, r) { g.save(); g.translate(x, y); g.fillStyle = 'rgba(60,30,0,.18)'; oval(g, r * 0.08, r * 0.98, r * 0.75, r * 0.2); g.fill(); FRUIT[c](g, r); g.restore(); }
const fruit = {
  face(g, k, S) {
    const c = col(k), v = val(k), brown = '#3a2413';
    if (c === 4) {
      g.fillStyle = '#fffaf0'; g.fillRect(0, 0, CW, CH);
      for (let i = 0; i < 4; i++) { g.fillStyle = S.c[i]; g.fillRect(i * 60, 0, 60, 16); g.fillRect(180 - i * 60, CH - 16, 60, 16); }
      g.fillStyle = '#e6d3b3'; circle(g, X, Y, 98); g.fill(); g.fillStyle = '#fff'; circle(g, X, Y, 90); g.fill();
      [[-38, -38], [38, -38], [38, 38], [-38, 38]].forEach(([x, y], i) => putFruit(g, i, X + x, Y + y, 40));
      if (k === W4) { g.fillStyle = brown; circle(g, X, Y, 43); g.fill(); text(g, '+4', X, Y, 54, LILI, '#fff'); }
      corners(g, k, S, LILI, brown, { y: 50 }); return;
    }
    g.fillStyle = S.c[c]; g.fillRect(0, 0, CW, CH);
    g.save(); box(g, 12, 12, CW - 24, CH - 24, 16); g.clip(); g.fillStyle = S.l[c]; g.fillRect(0, 0, CW, CH);
    g.strokeStyle = '#ffffff88'; g.lineWidth = 7; for (let i = -4; i < 12; i++) { g.beginPath(); g.moveTo(i * 44, 0); g.lineTo(i * 44 + 160, CH); g.stroke(); } g.restore();
    if (v >= 1 && v <= 9) PIPS[v].forEach(([x, y]) => putFruit(g, c, X + x * (v === 9 ? 46 : 42), Y + y * 62, PIP_R[v]));
    else if (v === 0) { g.fillStyle = '#fff'; circle(g, X, Y, 82); g.fill(); g.strokeStyle = S.c[c]; g.lineWidth = 8; g.stroke(); g.lineWidth = 3; circle(g, X, Y, 54); g.stroke(); } // 0 是空盤子
    else {
      putFruit(g, c, X, Y, 92);
      if (v === D2) text(g, '+2', X, Y, 100, LILI, '#fff', S.d[c], 18); else { g.fillStyle = S.d[c]; circle(g, X, Y, 60); g.fill(); icon(g, v, X, Y, 46, '#fff', 0.32); }
    }
    corners(g, k, S, LILI, S.d[c], { x: 36, y: 42 });
  },
  back(g) {
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, CW, CH);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 5; i++) { g.save(); g.translate(i * 56 + (j % 2 ? 28 : 0) - 4, j * 56 + 12); g.rotate(((i * 7 + j * 3) % 5) * 0.25 - 0.5); FRUIT[(i + j * 2) % 4](g, 21); g.restore(); }
    frame(g, '#d98b3a', 12, 6, 18);
  },
};

// ---------- 霓虹夜店：磚牆上的燈管 ----------
function glow(g, color, draw) { g.save(); g.shadowColor = color; for (const b of [34, 14]) { g.shadowBlur = b; draw(); } g.restore(); }
function bricks(g, tint) {
  g.fillStyle = '#120b22'; g.fillRect(0, 0, CW, CH);
  for (let j = 0; j < 18; j++) for (let i = -1; i < 6; i++) { g.fillStyle = (i * 5 + j * 3) % 4 ? '#1a1030' : '#20143a'; box(g, i * 48 + (j % 2) * 24 + 1.5, j * 20 + 1.5, 45, 17, 2); g.fill(); }
  g.fillStyle = rad(g, X, Y, 10, 230, tint + '66', tint + '11', '#00000088'); g.fillRect(0, 0, CW, CH);
}
function tube(g, t, x, y, s, c, l) { glow(g, c, () => text(g, t, x, y, s, LILI, null, c, s / 17)); text(g, t, x, y, s, LILI, null, l, s / 40); }
const neon = {
  face(g, k, S) {
    const c = col(k), v = val(k), C = c < 4 ? S.c[c] : '#c86bff', L = c < 4 ? S.l[c] : '#fff'; bricks(g, C);
    if (c === 4) {
      for (let i = 0; i < 4; i++) { g.lineWidth = 7; g.strokeStyle = S.c[i]; g.beginPath(); g.arc(X, Y, 92, i * Math.PI / 2 + 0.1, (i + 1) * Math.PI / 2 - 0.1); glow(g, S.c[i], () => g.stroke()); }
      if (k === W4) tube(g, '+4', X, Y, 104, '#ff5be0', '#fff');
      else wheel(g, S, X, Y, 66, i => { g.lineWidth = 6; g.strokeStyle = S.c[i]; glow(g, S.c[i], () => g.stroke()); g.lineWidth = 2; g.strokeStyle = S.l[i]; g.stroke(); });
    } else {
      g.lineWidth = 5; g.strokeStyle = C; sym(g, c, X, Y, 100); g.globalAlpha = 0.5; glow(g, C, () => g.stroke()); g.globalAlpha = 1;
      if (v === SKIP || v === REV) { glow(g, C, () => icon(g, v, X, Y, 68, C, 0.26)); icon(g, v, X, Y, 68, L, 0.07); } else tube(g, label(k), X, Y, v === D2 ? 104 : 170, C, L);
    }
    glow(g, C, () => frame(g, C, 5, 9, 18)); corners(g, k, S, LILI, L, { shape: C, x: 40, y: 44 });
  },
  back(g, S) {
    bricks(g, '#9b4dff');
    for (let i = 0; i < 4; i++) { g.lineWidth = 6; g.strokeStyle = S.c[i]; sym(g, i, X + [-36, 36, 36, -36][i], Y + [-42, -42, 42, 42][i], 26); glow(g, S.c[i], () => g.stroke()); }
    glow(g, '#c86bff', () => frame(g, '#c86bff', 5, 9, 18));
  },
};

// ---------- 水墨丹青：宣紙、墨暈、毛筆國字 ----------
const INK = '#1d1a17';
function ricePaper(g, seed) {
  g.fillStyle = '#f3ead6'; g.fillRect(0, 0, CW, CH); const r = seeded(seed * 977 + 11);
  for (let i = 0; i < 140; i++) { g.strokeStyle = `rgba(120,90,40,${0.04 + r() * 0.06})`; g.lineWidth = 0.6 + r(); const x = r() * CW, y = r() * CH, a = r() * TAU; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9, x + Math.cos(a + 0.7) * 20, y + Math.sin(a + 0.7) * 20); g.stroke(); }
}
function wash(g, color, x, y, R, seed, alpha) {
  const r = seeded(seed * 131 + 7), n = 18; g.fillStyle = color; g.globalAlpha = alpha;
  for (let l = 0; l < 7; l++) { // 一層一層疊出暈開的邊
    const q = []; for (let i = 0; i < n; i++) { const t = i / n * TAU, w = R * (0.72 + l * 0.05 + r() * 0.2); q.push([x + Math.cos(t) * w * 0.92, y + Math.sin(t) * w * 1.12]); }
    g.beginPath(); g.moveTo((q[n - 1][0] + q[0][0]) / 2, (q[n - 1][1] + q[0][1]) / 2);
    q.forEach((p, i) => { const m = q[(i + 1) % n]; g.quadraticCurveTo(p[0], p[1], (p[0] + m[0]) / 2, (p[1] + m[1]) / 2); }); g.fill();
  }
  g.globalAlpha = 0.75; for (let i = 0; i < 14; i++) { const t = r() * TAU, d = R * (1.05 + r() * 0.35); circle(g, x + Math.cos(t) * d, y + Math.sin(t) * d, 0.8 + r() * 3.4); g.fill(); } // 墨點
  g.globalAlpha = 1;
}
const ink = {
  face(g, k, S) {
    const c = col(k), v = val(k), two = (a, b) => { text(g, a, X, Y - 52, 104, BRUSH, INK); text(g, b, X, Y + 54, 104, BRUSH, INK); }; ricePaper(g, k + 1);
    if (c === 4) { [[-42, -52], [44, -46], [46, 52], [-44, 48]].forEach(([x, y], i) => wash(g, S.c[i], X + x, Y + y, 60, k + i * 9, 0.14)); if (k === W4) two('加', '四'); else two('變', '色'); }
    else { wash(g, S.c[c], X, Y, 92, k + 3, 0.2); if (v === D2) two('加', '二'); else text(g, v === SKIP ? '止' : v === REV ? '回' : '零一二三四五六七八九'[v], X, Y, 154, BRUSH, INK); }
    const C = c < 4 ? S.c[c] : INK; frame(g, C, 7, 8, 14); frame(g, C, 1.5, 16, 9);
    corners(g, k, S, DELA, c < 4 ? S.d[c] : INK, { shape: C, x: 43, y: 45, scale: 0.86 });
  },
  back(g) {
    g.fillStyle = '#2d3b4a'; g.fillRect(0, 0, CW, CH); g.strokeStyle = '#c9b27a'; g.lineWidth = 2;
    for (let j = 0; j < 12; j++) for (let i = 0; i < 6; i++) for (const r of [22, 15, 8]) { g.beginPath(); g.arc(i * 46 + (j % 2) * 23, j * 34 + 14, r, Math.PI, TAU); g.stroke(); } // 青海波
    frame(g, '#c9b27a', 10, 6, 16);
  },
};

// ---------- 像素小怪：每色一隻（小惡魔、小雞、青蛙、鯨魚） ----------
// 只存左半邊，右半邊鏡射；1 主色 2 亮色 3 深色 4 白 5 黑
const MONSTER = [
  ['300000', '330000', '031111', '011122', '111122', '114411', '114511', '111111', '111335', '111354', '011111', '011001', '033003'],
  ['000001', '000012', '001111', '011122', '011122', '114511', '114511', '111133', '311133', '331111', '031111', '001111', '000330'],
  ['001100', '014410', '014511', '011111', '111122', '111122', '135555', '113355', '111111', '311222', '331222', '301111', '333003'],
  ['000000', '000040', '000404', '000004', '001111', '011122', '111122', '114511', '114411', '311111', '331444', '011444', '001111'],
];
const DARK = '#15131f';
function monster(g, c, S, x, y, u) {
  const C = [null, S.c[c], S.l[c], S.d[c], '#ffffff', DARK];
  MONSTER[c].forEach((row, j) => { for (let i = 0; i < 12; i++) { const q = +row[i < 6 ? i : 11 - i]; if (q) { g.fillStyle = C[q]; g.fillRect(x + (i - 6) * u, y + (j - 6.5) * u, u + 0.4, u + 0.4); } } });
}
const ARROWS = {
  [SKIP]: ['001111000', '011001100', '110000110', '100000110', '000011111', '000001110', '001100100', '001100000'],
  [REV]: ['000000100', '001111110', '011111111', '011000110', '000000100', '001000000', '011000110', '111111110', '011111100', '001000000'],
};
const arrow = (g, v, x, y, u, f) => { g.fillStyle = f; ARROWS[v].forEach((r, j) => [...r].forEach((q, i) => { if (+q) g.fillRect(x + (i - 4.5) * u, y + (j - ARROWS[v].length / 2) * u, u + 0.3, u + 0.3); })); };
const notched = (g, x, y, w, h, u, f) => { g.fillStyle = f; g.fillRect(x + u, y, w - 2 * u, h); g.fillRect(x, y + u, w, h - 2 * u); };
function pixelText(g, t, x, y, s, f, edge) { for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2], [1, 2]]) text(g, t, x + a * s / 8, y + b * s / 8, s, PIX, edge); text(g, t, x, y, s, PIX, f); }
const pixel = {
  face(g, k, S) {
    const c = col(k), v = val(k), num = v < 10 || v === D2;
    if (c === 4) {
      g.fillStyle = DARK; g.fillRect(0, 0, CW, CH);
      for (let j = 0; j < 36; j++) for (let i = 0; i < 24; i++) if ((i + j) % 2 === 0 && (i < 2 || i > 21 || j < 2 || j > 33)) { g.fillStyle = S.c[((i + j) >> 2) % 4]; g.fillRect(i * 10, j * 10, 10, 10); }
      [[-44, -62], [44, -62], [-44, 62], [44, 62]].forEach(([x, y], i) => monster(g, i, S, X + x, Y + y, 6));
      if (k === W4) pixelText(g, '+4', X + 3, Y, 52, '#fff', S.c[0]); else for (let i = 0; i < 4; i++) { g.fillStyle = S.c[i]; g.fillRect(X - 20 + (i % 2) * 20, Y - 20 + (i >> 1) * 20, 20, 20); }
    } else {
      g.fillStyle = S.d[c]; g.fillRect(0, 0, CW, CH); notched(g, 10, 10, CW - 20, CH - 20, 10, S.c[c]); notched(g, 30, 80, CW - 60, CH - 160, 10, S.l[c]);
      g.fillStyle = S.c[c] + '55'; for (let j = 0; j < 18; j++) for (let i = 0; i < 16; i++) if ((i + j) % 2) g.fillRect(40 + i * 10, 90 + j * 10, 10, 10);
      monster(g, c, S, X, Y - (num ? 22 : 34), 10);
      if (num) pixelText(g, label(k), X + 3, Y + 66, v === D2 ? 48 : 60, '#fff', DARK); else { g.fillStyle = DARK; g.fillRect(X - 56, Y + 28, 112, 76); arrow(g, v, X, Y + 66, 7, '#fff'); }
    }
    bothEnds(g, () => {
      if (k === W4) pixelText(g, '+4', 50, 44, 26, '#fff', DARK);
      else if (k === WILD) for (let i = 0; i < 4; i++) { g.fillStyle = S.c[i]; g.fillRect(28 + (i % 2) * 13, 28 + (i >> 1) * 13, 13, 13); }
      else { if (num) pixelText(g, label(k), v === D2 ? 52 : 43, 46, v === D2 ? 26 : 36, '#fff', DARK); else arrow(g, v, 46, 46, 4.4, '#fff'); sym(g, c, num && v !== D2 ? 82 : 92, 47, 9); g.fillStyle = '#fff'; g.fill(); }
    });
  },
  back(g, S) { g.fillStyle = DARK; g.fillRect(0, 0, CW, CH); notched(g, 10, 10, CW - 20, CH - 20, 10, '#3a3f58'); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) monster(g, (i + j) % 4, S, 48 + i * 72, 56 + j * 83, 4.6); },
};

// ---------- 星際行星：幾號就有幾顆衛星 ----------
const SPACE = '#0a0d28';
function sky(g, seed, tint) {
  g.fillStyle = lin(g, 0, 0, CW, CH, SPACE, tint, SPACE); g.fillRect(0, 0, CW, CH); const r = seeded(seed * 71 + 5);
  for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.8})`; circle(g, r() * CW, r() * CH, 0.5 + r() * r() * 2); g.fill(); }
}
function planet(g, c, S, x, y, r) {
  const R = seeded(c * 37 + 9), ring = front => {
    g.save(); g.translate(x, y); g.rotate(-0.35); g.scale(1, 0.28); const a = front ? 0 : Math.PI;
    g.lineWidth = r * 0.2; g.strokeStyle = '#ffe9b8'; g.beginPath(); g.arc(0, 0, r * 1.5, a, a + Math.PI); g.stroke();
    g.lineWidth = r * 0.07; g.strokeStyle = '#d99a3c'; g.beginPath(); g.arc(0, 0, r * 1.68, a, a + Math.PI); g.stroke(); g.restore();
  };
  if (c === 1) ring(false);
  g.save(); g.shadowColor = S.c[c]; g.shadowBlur = 40; g.fillStyle = S.c[c]; circle(g, x, y, r); g.fill(); g.restore();
  g.save(); circle(g, x, y, r); g.clip();
  if (c === 0) for (let i = 0; i < 12; i++) { // 隕石坑
    const a = x + (R() - 0.5) * r * 1.9, b = y + (R() - 0.5) * r * 1.9, q = r * (0.07 + R() * 0.2); g.fillStyle = '#b8322c'; circle(g, a, b, q); g.fill(); g.fillStyle = '#ff8a70'; circle(g, a + q * 0.2, b + q * 0.22, q * 0.75); g.fill();
  } else if (c === 1) { g.save(); g.translate(x, y); g.rotate(-0.35); ['#e89a2a', '#ffdc8a', '#d98420', '#ffcf62', '#e8a23a', '#ffe3a0'].forEach((q, i) => { g.fillStyle = q; g.fillRect(-r, -r + i * r * 0.35, r * 2, r * 0.17); }); g.restore(); }
  else if (c === 2) { // 陸地和雲
    g.fillStyle = '#1a8f70'; for (let i = 0; i < 7; i++) { oval(g, x + (R() - 0.5) * r * 1.7, y + (R() - 0.5) * r * 1.7, r * (0.2 + R() * 0.3), r * (0.12 + R() * 0.16), R() * 3); g.fill(); }
    g.fillStyle = '#c9ffe9aa'; for (let i = 0; i < 4; i++) { oval(g, x + (R() - 0.5) * r * 1.4, y + (R() - 0.5) * r * 1.6, r * 0.4, r * 0.06, -0.2); g.fill(); }
  } else { g.strokeStyle = '#8fbcff'; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { g.lineWidth = r * (0.05 + R() * 0.09); const b = y - r * 0.8 + i * r * 0.26; g.beginPath(); g.moveTo(x - r, b); g.bezierCurveTo(x - r * 0.4, b - r * 0.16, x + r * 0.3, b + r * 0.18, x + r, b - r * 0.05); g.stroke(); } }
  g.fillStyle = rad(g, x - r * 0.45, y - r * 0.5, r * 0.2, r * 1.7, 'rgba(255,255,255,.4)', 'rgba(255,255,255,0)', 'rgba(5,6,30,.55)', 'rgba(5,6,30,.9)'); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  if (c === 1) ring(true);
}
const star = {
  face(g, k, S) {
    const c = col(k), v = val(k), big = (t, s) => text(g, t, X, Y, s, LILI, '#fff', SPACE, s / 7); sky(g, k + 2, c < 4 ? S.d[c] : '#3a1b6b');
    if (c === 4) { // 四色漩渦星系
      for (let i = 0; i < 4; i++) for (let j = 0; j < 46; j++) { const t = j / 46, a = i * Math.PI / 2 + t * 2.6, q = 14 + t * 90; g.globalAlpha = 1 - t * 0.75; g.fillStyle = S.c[i]; circle(g, X + Math.cos(a) * q, Y + Math.sin(a) * q, 15 * (1 - t) + 4); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = rad(g, X, Y, 0, 44, '#fff', '#ffffff99', '#ffffff00'); circle(g, X, Y, 44); g.fill(); if (k === W4) big('+4', 104);
    } else {
      g.strokeStyle = '#ffffff55'; g.lineWidth = 1.5; circle(g, X, Y, 98); g.stroke(); planet(g, c, S, X, Y, c === 1 ? 60 : 72);
      for (let i = 0; i < (v < 10 ? v : 0); i++) { const a = -Math.PI / 2 + i / v * TAU; g.fillStyle = S.l[c]; circle(g, X + Math.cos(a) * 98, Y + Math.sin(a) * 98, 8.5); g.fill(); }
      if (v === SKIP || v === REV) { icon(g, v, X, Y, 60, SPACE, 0.5); icon(g, v, X, Y, 60, '#fff', 0.28); } else big(label(k), v === D2 ? 98 : 118);
    }
    frame(g, c < 4 ? S.c[c] : '#b98bff', 8, 7, 17); corners(g, k, S, LILI, '#fff', { shape: c < 4 ? S.l[c] : '#fff', x: 39, y: 43 });
  },
  back(g, S) { sky(g, 400, '#2a1b5e'); [[70, 90, 34], [172, 130, 26], [80, 238, 28], [168, 270, 38]].forEach(([x, y, r], i) => planet(g, i, S, x, y, r)); frame(g, '#b98bff', 8, 7, 17); },
};

// ---------- 對外 ----------
const ART = { pop, fruit, neon, ink, pixel, star };
/** 這張牌在大圖的第幾欄第幾列（-1 是牌背） */
export const at = k => (k < 0 ? [13, 2] : k === WILD ? [13, 0] : k === W4 ? [13, 1] : [k % 13, col(k)]);
let fonts = null;
export const loadFonts = () => fonts || (fonts = Promise.all([['WDela', '0變'], ['WLilita', '0'], ['WBrush', '零加變'], ['WPixel', '0']].map(([f, t]) => document.fonts.load(`40px ${f}`, t).catch(() => {}))));
export function paint(g, set, k, w) {
  g.save(); g.scale(w / CW, w / CW); box(g, 0, 0, CW, CH, 24); g.clip();
  if (k < 0) ART[set].back(g, SETS[set]); else ART[set].face(g, k, SETS[set]);
  g.restore();
}
const cache = {};
/** 整組牌做成一張大圖，回傳網址（第一次用到才畫） */
export function atlas(set) {
  return cache[set] || (cache[set] = (async () => {
    await loadFonts(); const c = document.createElement('canvas'); c.width = CW * COLS; c.height = CH * ROWS; const g = c.getContext('2d');
    for (let k = -1; k < 54; k++) { const [x, y] = at(k); g.save(); g.translate(x * CW, y * CH); paint(g, set, k, CW); g.restore(); if (k % 13 === 12) await new Promise(r => setTimeout(r)); }
    return URL.createObjectURL(await new Promise(r => c.toBlob(r, 'image/webp', 0.93)));
  })());
}
/** 選牌面時的小預覽：幾張牌疊成一排 */
export async function preview(cv, set, ks = [5, 25, 36, WILD, -1]) {
  await loadFonts(); const w = cv.height / 1.5, g = cv.getContext('2d'), gap = (cv.width - w) / (ks.length - 1); g.clearRect(0, 0, cv.width, cv.height);
  ks.forEach((k, i) => { g.save(); g.translate(i * gap, 0); g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6; box(g, 1, 1, w - 2, cv.height - 2, w / 10); g.fill(); g.restore(); paint(g, set, k, w); g.restore(); });
}
