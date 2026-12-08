// 3D 場景：木桌、紙板棋盤、塑膠棋子，以及每一種棋子專屬的攻擊／陣亡特效
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CELLS, COLS, ROWS, CAMP, HQ, ROAD, RAIL_LINES, NAMES, rc, localToCell, LOCAL_CAMP_IDX } from './rules.js';
const CTX2D = { willReadFrequently: true };   // 顯示卡重置時貼圖不會變黑

const CX = 1.55, RZ = 1.0, RIVER = 1.5, TOP = 0.14, LEAN = 0.42;   // LEAN：立著的棋子往後傾的角度
const BW = COLS * CX + 1.2, BD = ROWS * RZ + RIVER + 1.2;
export const COLOR_HEX = ['#c8322b', '#2456a8'];
const COLOR_DARK = ['#7d1712', '#12305f'];
export function cellPos(i) {
  const [r, c] = rc(i);
  return new THREE.Vector3((c - 2) * CX, TOP, (r - 5.5) * RZ + (r >= 6 ? RIVER / 2 : -RIVER / 2));
}
const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';

// ---------- 貼圖 ----------
function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return [cv, cv.getContext('2d', CTX2D)]; }
function tex(cv, aniso = 4) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
function woodTexture() {
  const [cv, g] = canvas(1024, 1024);
  g.fillStyle = '#6e4526'; g.fillRect(0, 0, 1024, 1024);
  for (let y = 0; y < 1024; y += 2) { const v = Math.sin(y * 0.04) * 0.5 + Math.sin(y * 0.011 + 1.3) * 0.5; g.fillStyle = `rgba(${50 + v * 30},${28 + v * 14},12,${0.2 + Math.abs(v) * 0.12})`; g.fillRect(0, y, 1024, 2); }
  for (let k = 0; k < 14; k++) { const x = Math.random() * 1024, y = Math.random() * 1024; g.strokeStyle = 'rgba(40,20,8,.25)'; for (let r = 4; r < 40; r += 5) { g.beginPath(); g.ellipse(x, y, r * 3, r, 0, 0, Math.PI * 2); g.stroke(); } }
  const t = tex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); return t;
}
function boardTexture() {
  const PX = 140; // 每單位幾像素
  const W = Math.round(BW * PX), H = Math.round(BD * PX);
  const [cv, g] = canvas(W, H);
  const P = i => { const v = cellPos(i); return [W / 2 + v.x * PX, H / 2 + v.z * PX]; };
  g.fillStyle = '#efe3c4'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 12000; k++) { g.fillStyle = `rgba(110,80,30,${Math.random() * 0.05})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  // 兩軍底色
  const half = (s, col) => { const a = P(localToCell(s, 1, 0)), b = P(localToCell(s, 6, 4)); g.fillStyle = col; const x0 = Math.min(a[0], b[0]) - 0.6 * PX, x1 = Math.max(a[0], b[0]) + 0.6 * PX, y0 = Math.min(a[1], b[1]) - 0.42 * PX, y1 = Math.max(a[1], b[1]) + 0.42 * PX; g.fillRect(x0, y0, x1 - x0, y1 - y0); };
  half(0, 'rgba(200,60,40,.07)'); half(1, 'rgba(40,90,170,.07)');
  // 外框
  g.strokeStyle = '#8b2a1e'; g.lineWidth = 10; g.strokeRect(18, 18, W - 36, H - 36); g.lineWidth = 3; g.strokeRect(34, 34, W - 68, H - 68);
  // 河界與山
  const ym = H / 2;
  g.fillStyle = 'rgba(90,140,170,.18)'; g.fillRect(40, ym - RIVER * PX * 0.42, W - 80, RIVER * PX * 0.84);
  g.font = `900 ${PX * 0.34}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const c of [1, 3]) {
    const x = W / 2 + (c - 2) * CX * PX;
    g.fillStyle = '#5d7a4a';
    for (const [dx, s] of [[-0.3, 0.8], [0.25, 1], [0, 0.65]]) { g.beginPath(); g.moveTo(x + dx * PX - 0.32 * PX * s, ym + 0.25 * PX); g.lineTo(x + dx * PX, ym - 0.4 * PX * s); g.lineTo(x + dx * PX + 0.32 * PX * s, ym + 0.25 * PX); g.closePath(); g.fill(); }
    g.fillStyle = '#efe3c4'; g.font = `900 ${PX * 0.2}px ${FONT}`; g.fillText('山 界', x, ym + 0.42 * PX);
  }
  // 公路
  g.strokeStyle = '#3b2c1e'; g.lineWidth = 3;
  for (let i = 0; i < CELLS; i++) for (const j of ROAD[i]) if (j > i) { const a = P(i), b = P(j); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  // 鐵路（黑白枕木）
  for (const L of RAIL_LINES) {
    const a = P(L[0]), b = P(L[L.length - 1]);
    g.lineCap = 'butt';
    g.strokeStyle = '#1d1d1d'; g.lineWidth = 16; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke();
    g.strokeStyle = '#f4efe2'; g.lineWidth = 9; g.setLineDash([22, 22]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]);
  }
  // 站點
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  for (let i = 0; i < CELLS; i++) {
    const [x, y] = P(i);
    if (CAMP[i]) {
      g.fillStyle = '#f7efd8'; g.strokeStyle = '#a2261b'; g.lineWidth = 6;
      g.beginPath(); g.arc(x, y, 0.42 * PX, 0, Math.PI * 2); g.fill(); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.arc(x, y, 0.34 * PX, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(162,38,27,.55)'; g.font = `900 ${PX * 0.2}px ${FONT}`; g.fillText('行營', x, y);
    } else if (HQ[i]) {
      g.fillStyle = '#f7efd8'; g.strokeStyle = '#a2261b'; g.lineWidth = 6;
      rr(x - 0.62 * PX, y - 0.38 * PX, 1.24 * PX, 0.76 * PX, 0.18 * PX); g.fill(); g.stroke();
      g.fillStyle = 'rgba(162,38,27,.5)'; g.font = `900 ${PX * 0.2}px ${FONT}`; g.fillText('大本營', x, y);
    } else {
      g.fillStyle = '#f7efd8'; g.strokeStyle = '#3b2c1e'; g.lineWidth = 4;
      rr(x - 0.55 * PX, y - 0.3 * PX, 1.1 * PX, 0.6 * PX, 0.12 * PX); g.fill(); g.stroke();
    }
  }
  g.font = `900 ${PX * 0.3}px ${FONT}`; g.fillStyle = 'rgba(139,42,30,.6)';
  g.fillText('陸 軍 棋', W / 2, H - 0.42 * PX);
  g.save(); g.translate(W / 2, 0.42 * PX); g.rotate(Math.PI); g.fillText('陸 軍 棋', 0, 0); g.restore();
  return tex(cv, 8);
}
// 棋面：type -1 是看不到的背面
const faceCache = new Map();
function faceTexture(color, type, flat) {
  const k = `${color}|${type}|${flat ? 1 : 0}`;
  if (faceCache.has(k)) return faceCache.get(k);
  const [cv, g] = canvas(256, 150);
  const col = color >= 0 ? COLOR_HEX[color] : '#8a7a5c';
  g.fillStyle = '#f6f0e0'; g.fillRect(0, 0, 256, 150);
  g.strokeStyle = col; g.lineWidth = 10; g.strokeRect(9, 9, 238, 132);
  if (type >= 0) {
    g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 92px ${FONT}`; g.fillText(NAMES[type], 128, 80);
  } else {
    // 背面：花紋，看不出是什麼
    g.fillStyle = color >= 0 ? col : '#a89772'; g.globalAlpha = 0.25;
    for (let x = -150; x < 256; x += 22) { g.beginPath(); g.moveTo(x, 150); g.lineTo(x + 150, 0); g.lineWidth = 8; g.strokeStyle = g.fillStyle; g.stroke(); }
    g.globalAlpha = 1; g.font = `900 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color >= 0 ? col : '#7a6a4c'; g.fillText(color >= 0 ? '★' : '軍', 128, 78);
  }
  const t = tex(cv); faceCache.set(k, t); return t;
}
// 粒子用的貼圖
function spriteTexture(kind) {
  const [cv, g] = canvas(64, 64);
  if (kind === 'soft') { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  else if (kind === 'star') { g.fillStyle = '#fff'; g.translate(32, 32); g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 15 : 31, a = k * Math.PI / 5 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); }
  else if (kind === 'chunk') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(10, 18); g.lineTo(40, 6); g.lineTo(58, 30); g.lineTo(44, 56); g.lineTo(14, 50); g.closePath(); g.fill(); }
  else if (kind === 'leaf') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 32, 28, 12, 0.6, 0, Math.PI * 2); g.fill(); }
  else if (kind === 'smoke') { for (let k = 0; k < 6; k++) { const x = 20 + Math.random() * 24, y = 20 + Math.random() * 24; const gr = g.createRadialGradient(x, y, 0, x, y, 22); gr.addColorStop(0, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); } }
  const t = new THREE.CanvasTexture(cv); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
}

// ---------- 每種棋子的特效設定 ----------
// atk：攻擊時（攻方），die：陣亡時（那顆棋），由 Scene3D.fx 播放
export const FX = {
  11: { name: '司令', atk: ['nova', '#f5a300', '#ffd34d'], die: ['shatter', '#f0a000', '#ffcf3a'] },
  10: { name: '軍長', atk: ['lightning', '#8a3dff', '#c9a6ff'], die: ['implode', '#7a2cff', '#b98cff'] },
  9: { name: '師長', atk: ['spears', '#1d7ae8', '#6ab8ff'], die: ['shatter', '#1d6fd0', '#6ab0ff'] },
  8: { name: '旅長', atk: ['fire', '#ff7a1a', '#ffd28a'], die: ['flames', '#ff6a14', '#ffcf7a'] },
  7: { name: '團長', atk: ['whirl', '#45c46a', '#d6ffd9'], die: ['leaves', '#3fae5c', '#b6f0a8'] },
  6: { name: '營長', atk: ['ice', '#0fb6e6', '#7fe6ff'], die: ['shatter', '#16b4e0', '#8fe8ff'] },
  5: { name: '連長', atk: ['sparks', '#ff9a00', '#ffd000'], die: ['sparks', '#ff8a00', '#ffc400'] },
  4: { name: '排長', atk: ['slash', '#4a5563', '#8b97a6'], die: ['dust', '#8a7550', '#b39a6a'] },
  3: { name: '工兵', atk: ['dig', '#8a5a2b', '#d2a56b'], die: ['rocks', '#7a5a3a', '#bfa27a'] },
  2: { name: '炸彈', atk: ['boom', '#ff5a1a', '#ffe08a'], die: ['boom', '#ff5a1a', '#ffe08a'] },
  1: { name: '地雷', atk: ['mine', '#ff4a1a', '#ffd06a'], die: ['mine', '#ff4a1a', '#ffd06a'] },
  0: { name: '軍旗', atk: ['fireworks', '#ff9d00', '#ff3b3b'], die: ['fireworks', '#ff9d00', '#ff3b3b'] },
  '-1': { name: '?', atk: ['puff', '#6a6a6a', '#9a9a9a'], die: ['puff', '#555555', '#8a8a8a'] },
};

export class Scene3D {
  constructor(container) {
    this.container = container;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    container.appendChild(r.domElement);
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    r.domElement.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { for (const k of ['map', 'alphaMap']) if (m[k]) m[k].needsUpdate = true; m.needsUpdate = true; } });
      this.dirty = true;
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.flushTweens(); else this.dirty = true; });

    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color('#1d140e');
    sc.fog = new THREE.Fog('#1d140e', 28, 60);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    sc.add(new THREE.HemisphereLight('#fff4e0', '#3b2a1c', 0.85));
    const sun = this.sun = new THREE.DirectionalLight('#ffe9c9', 2.1);
    sun.position.set(6, 16, 9); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 11, bottom: -11, near: 1, far: 45 }); sun.shadow.bias = -0.0008;
    sc.add(sun);
    const lamp = new THREE.PointLight('#ffcf8a', 30, 30, 2); lamp.position.set(-8, 7, -4); sc.add(lamp);
    this.flash = new THREE.PointLight('#ffaa55', 0, 14, 2); this.flash.position.set(0, 2, 0); sc.add(this.flash);

    const table = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.75 }));
    table.rotation.x = -Math.PI / 2; table.receiveShadow = true; sc.add(table);
    const side = new THREE.MeshStandardMaterial({ color: '#3b2a1c', roughness: 0.8 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(BW, TOP, BD), [side, side, new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.88 }), side, side, side]);
    board.position.y = TOP / 2; board.receiveShadow = true; sc.add(board);
    this.addProps(sc);

    this.pieceGeo = { stand: new THREE.BoxGeometry(1.05, 0.62, 0.3), flat: new THREE.BoxGeometry(1.08, 0.2, 0.66) };
    this.plastic = [0, 1].map(c => new THREE.MeshStandardMaterial({ color: COLOR_HEX[c], roughness: 0.35, metalness: 0.05 }));
    this.neutral = new THREE.MeshStandardMaterial({ color: '#c9b892', roughness: 0.45 });
    this.pieces = new Map(); this.tweens = []; this.parts = []; this.dirty = true;
    this.marks = {}; this.viewer = 0;

    // 選取、可走位置、上一步的標示
    this.markGroup = new THREE.Group(); sc.add(this.markGroup);
    this.disc = new THREE.CircleGeometry(0.26, 32);
    this.ringGeo = new THREE.RingGeometry(0.5, 0.62, 40);
    this.matTarget = new THREE.MeshBasicMaterial({ color: '#46e07a', transparent: true, opacity: 0.75, depthWrite: false });
    this.matAttack = new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: 0.85, depthWrite: false });
    this.matSel = new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    this.matLast = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false });
    this.sprites = { soft: spriteTexture('soft'), star: spriteTexture('star'), chunk: spriteTexture('chunk'), leaf: spriteTexture('leaf'), smoke: spriteTexture('smoke') };

    const ctl = this.controls = new OrbitControls(this.camera, r.domElement);
    ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.minDistance = 7; ctl.maxDistance = 30; ctl.maxPolarAngle = 1.3; ctl.minPolarAngle = 0.05;
    ctl.addEventListener('change', () => { this.dirty = true; });
    this.setViewer(0, true);
    this.resize(); window.addEventListener('resize', () => this.resize());

    // 點選格子
    this.onCellClick = null; this.onCellHold = null;
    const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP);
    const cellFromEvent = e => {
      const rect = r.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1), this.camera);
      // 先看有沒有點到棋子（棋子立起來，點上半部也算）
      const hits = ray.intersectObjects([...this.pieces.values()].map(p => p.mesh), false);
      if (hits.length) { const p = hits[0].object.userData.piece; if (p && p.cell >= 0) return p.cell; }
      const pt = new THREE.Vector3(); if (!ray.ray.intersectPlane(plane, pt)) return -1;
      let best = -1, bd = 0.55;
      for (let i = 0; i < CELLS; i++) { const c = cellPos(i); const d = Math.hypot((c.x - pt.x) / CX * 1.25, c.z - pt.z); if (d < bd) { bd = d; best = i; } }
      return best;
    };
    let down = null, holdT = null;
    r.domElement.addEventListener('pointerdown', e => {
      down = { x: e.clientX, y: e.clientY, t: Date.now() };
      clearTimeout(holdT);
      holdT = setTimeout(() => { if (down && this.onCellHold) { const c = cellFromEvent(e); if (c >= 0) { down.held = true; this.onCellHold(c, e); } } }, 550);
    });
    r.domElement.addEventListener('pointermove', e => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) clearTimeout(holdT); });
    r.domElement.addEventListener('pointerup', e => {
      clearTimeout(holdT);
      if (!down || down.held) { down = null; return; }
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
      if (moved > 8 || e.button === 2) return;
      const c = cellFromEvent(e); if (c >= 0 && this.onCellClick) this.onCellClick(c);
    });
    r.domElement.addEventListener('contextmenu', e => { e.preventDefault(); const c = cellFromEvent(e); if (c >= 0 && this.onCellHold) this.onCellHold(c, e); });

    this.clock = new THREE.Clock();
    const loop = () => { requestAnimationFrame(loop); this.frame(); };
    loop();
  }
  addProps(sc) {
    // 桌上的小道具：茶杯、筆記本（純裝飾）
    const cup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.9, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#eae4d6', roughness: 0.3, side: THREE.DoubleSide }));
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), new THREE.MeshStandardMaterial({ color: '#7a4b1c', roughness: 0.15 }));
    tea.rotation.x = -Math.PI / 2; tea.position.y = 0.3; body.position.y = 0.45; tea.position.y = 0.75;
    cup.add(body, tea); cup.position.set(BW / 2 + 2.2, 0, 3.5); cup.traverse(o => { o.castShadow = true; }); sc.add(cup);
    const book = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 3.2), new THREE.MeshStandardMaterial({ color: '#2d4a3e', roughness: 0.7 }));
    book.position.set(-BW / 2 - 2.6, 0.09, -2.5); book.rotation.y = 0.3; book.castShadow = true; sc.add(book);
  }
  setViewer(seat, instant) {
    this.viewer = seat;
    const { pos, tgt } = this.fitCamera(seat);
    if (instant) { this.camera.position.copy(pos); this.controls.target.copy(tgt); this.controls.update(); }
    else {
      const t0 = this.controls.target.clone();
      const a = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(t0)), b = new THREE.Spherical().setFromVector3(pos.clone().sub(tgt));
      let dth = b.theta - a.theta; while (dth > Math.PI) dth -= 2 * Math.PI; while (dth < -Math.PI) dth += 2 * Math.PI;
      // 沿著球面繞過去（換邊時繞到對面），不會穿過棋盤
      this.tween(1000, k => { const e = easeInOut(k); const t = t0.clone().lerp(tgt, e); const sp = new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + dth * e); this.camera.position.setFromSpherical(sp).add(t); this.controls.target.copy(t); this.controls.update(); });
    }
    this.dirty = true;
  }
  // 找出剛好能把整個棋盤放進畫面（上面留給玩家名牌）的距離
  fitCamera(seat) {
    const s = seat === 1 ? -1 : 1;
    const w = this.container.clientWidth || innerWidth, h = this.container.clientHeight || innerHeight;
    const tall = w / h < 0.8;
    const short = !tall && h < 520;
    const el = tall ? 1.05 : short ? 0.72 : 0.92;    // 仰角（弧度）：矮的橫向螢幕放低一點，棋盤才放得大
    const tgt = new THREE.Vector3(0, 0, (tall ? 0.5 : 0.35) * s);
    const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el) * s);
    const cam = this.camera.clone(); cam.aspect = w / h; cam.fov = this.camera.fov; cam.updateProjectionMatrix();
    const yTop = 1 - 2 * (tall ? 70 : short ? 58 : 84) / h, yBot = -1 + 2 * (tall ? Math.min(190, h * 0.22) : 14) / h, xMax = 1 - 2 * (w < 600 ? 56 : 64) / w;
    const corners = [];
    for (const x of [-BW / 2, BW / 2]) for (const z of [-BD / 2, BD / 2]) for (const y of [0, 0.7]) corners.push(new THREE.Vector3(x, y, z));
    let dist = 10;
    for (; dist < 60; dist += 0.25) {
      cam.position.copy(tgt).addScaledVector(dir, dist); cam.lookAt(tgt); cam.updateMatrixWorld();
      if (corners.every(c => { const v = c.clone().project(cam); return v.x > -xMax && v.x < xMax && v.y < yTop && v.y > yBot; })) break;
    }
    return { pos: tgt.clone().addScaledVector(dir, dist), tgt };
  }
  resetCamera() { this.setViewer(this.viewer); }
  resize() {
    const w = this.container.clientWidth || innerWidth, h = this.container.clientHeight || innerHeight;
    this.renderer.setSize(w, h); this.camera.aspect = w / h;
    // 直立手機：拉遠一點，整個棋盤才放得下
    this.camera.fov = w / h < 0.8 ? 50 : 40;
    this.camera.updateProjectionMatrix(); this.dirty = true;
    // 視窗大小變了就重新對準（使用者自己轉過視角就不動）
    if (this.controls && !this.tweens.length) { const { pos, tgt } = this.fitCamera(this.viewer); this.camera.position.copy(pos); this.controls.target.copy(tgt); this.controls.update(); }
  }
  setLowPower(on) { this.renderer.setPixelRatio(on ? 1 : Math.min(window.devicePixelRatio, 2)); this.renderer.shadowMap.enabled = !on; this.lowPower = on; this.resize(); }

  // ---------- 棋子 ----------
  makePiece(key, color, type, flat) {
    const geo = flat ? this.pieceGeo.flat : this.pieceGeo.stand;
    const mesh = new THREE.Mesh(geo, this.pieceMats(color, type, flat));
    mesh.castShadow = true; mesh.receiveShadow = true;
    const p = { key, mesh, color, type, flat, cell: -1 };
    mesh.userData.piece = p;
    this.scene.add(mesh);
    if (type === 0) this.addFlag(p);
    return p;
  }
  pieceMats(color, type, flat) {
    const body = color >= 0 ? this.plastic[color] : this.neutral;
    const face = new THREE.MeshStandardMaterial({ map: faceTexture(color, type, flat), roughness: 0.4 });
    // BoxGeometry 面的順序：+x -x +y -y +z -z
    return flat ? [body, body, face, body, body, body] : [body, body, body, body, face, face];
  }
  addFlag(p) {
    if (p.flagObj) return;
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 8), new THREE.MeshStandardMaterial({ color: '#d8d0bf', metalness: 0.4, roughness: 0.4 }));
    pole.position.y = 0.27;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.2, 8, 1), new THREE.MeshStandardMaterial({ color: p.color >= 0 ? COLOR_HEX[p.color] : '#888', side: THREE.DoubleSide, roughness: 0.6 }));
    cloth.position.set(0.16, 0.44, 0);
    g.add(pole, cloth); g.position.set(0.42, p.flat ? 0.1 : 0.31, 0); p.mesh.add(g); p.flagObj = g; p.cloth = cloth;
  }
  setPieceLook(p, color, type, flat) {
    if (p.color === color && p.type === type && p.flat === flat) return;
    p.color = color; p.type = type; p.flat = flat;
    p.mesh.geometry = flat ? this.pieceGeo.flat : this.pieceGeo.stand;
    p.mesh.material = this.pieceMats(color, type, flat);
    if (type === 0 && !p.flagObj) this.addFlag(p);
    if (type !== 0 && p.flagObj) { p.mesh.remove(p.flagObj); p.flagObj = null; p.cloth = null; }
    if (p.flagObj) { p.flagObj.position.y = flat ? 0.1 : 0.31; p.cloth.material.color.set(color >= 0 ? COLOR_HEX[color] : '#888'); }
  }
  placeMesh(p, cell) {
    const v = cellPos(cell); const h = p.flat ? 0.1 : 0.31;
    p.mesh.position.set(v.x, TOP + h, v.z);
    // 立著的棋子面向擁有者（紅方朝 +z，藍方朝 -z）；翻棋平放，字朝觀看的人
    p.mesh.rotation.order = 'YXZ';
    p.mesh.rotation.set(p.flat ? 0 : -LEAN, p.flat ? (this.viewer === 1 ? Math.PI : 0) : (p.color === 1 ? Math.PI : 0), 0);
    if (!p.flat) p.mesh.position.y = TOP + 0.27;
    p.cell = cell;
  }
  // 把畫面對齊到某個狀態（不播動畫）
  sync(v, viewer) {
    if (viewer != null && viewer !== this.viewer) this.setViewer(viewer, false);
    const want = new Map();
    if (v.phase === 'setup') {
      for (const s of [0, 1]) {
        const l = v.setups[s];
        if (Array.isArray(l)) l.forEach((t, idx) => { if (t >= 0) want.set(`S${s}-${idx}`, { cell: localToCell(s, Math.floor(idx / 5) + 1, idx % 5), color: s, type: t, flat: false }); });
        else if (l === true || (this.preview && this.preview[s])) {
          const pl = this.preview && this.preview[s];
          for (let idx = 0; idx < 30; idx++) if (!LOCAL_CAMP_IDX.has(idx)) want.set(`S${s}-${idx}`, { cell: localToCell(s, Math.floor(idx / 5) + 1, idx % 5), color: s, type: pl ? pl[idx] : -1, flat: false });
        }
      }
    } else {
      v.pieces.forEach((p, id) => { if (p.at >= 0) want.set('P' + id, { cell: p.at, color: v.mode === 'flip' && !p.up ? -1 : p.c, type: p.t, flat: v.mode === 'flip' }); });
    }
    for (const [k, p] of this.pieces) if (!want.has(k)) { this.scene.remove(p.mesh); this.pieces.delete(k); }
    for (const [k, w] of want) {
      let p = this.pieces.get(k);
      if (!p) { p = this.makePiece(k, w.color, w.type, w.flat); this.pieces.set(k, p); }
      else this.setPieceLook(p, w.color, w.type, w.flat);
      p.mesh.visible = true; p.mesh.scale.setScalar(1);
      this.placeMesh(p, w.cell);
      const mats = Array.isArray(p.mesh.material) ? p.mesh.material : [p.mesh.material];
      mats.forEach(m => { m.transparent = !!w.ghost; m.opacity = w.ghost ? 0.55 : 1; });
    }
    this.v = v; this.drawMarks(); this.dirty = true;
  }
  // 某格在螢幕上的位置（測試用）
  screenOf(cell, lift = 0) { const v = cellPos(cell); v.y += lift; v.project(this.camera); const r = this.renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }
  pieceAtCell(cell) { for (const p of this.pieces.values()) if (p.cell === cell && p.mesh.visible) return p; return null; }

  // ---------- 標示 ----------
  setHighlights({ sel = -1, targets = [], last = null, swap = -1 } = {}) { this.hl = { sel, targets, last, swap }; this.drawMarks(); }
  setMarks(m) { this.marks = m || {}; this.drawMarks(); }
  drawMarks() {
    const g = this.markGroup; while (g.children.length) g.remove(g.children[0]);
    const hl = this.hl || {};
    const flatAt = (cell, geo, mat, y = 0.006) => { const v = cellPos(cell); const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(v.x, TOP + y, v.z); g.add(m); return m; };
    if (hl.last) for (const c of [hl.last.from, hl.last.to]) if (c >= 0) flatAt(c, new THREE.PlaneGeometry(1.18, 0.7), this.matLast, 0.004);
    if (hl.sel >= 0) { const m = flatAt(hl.sel, this.ringGeo, this.matSel, 0.01); m.scale.set(1.15, 0.75, 1); this.selRing = m; } else this.selRing = null;
    if (hl.swap >= 0) { const m = flatAt(hl.swap, this.ringGeo, this.matSel, 0.01); m.scale.set(1.15, 0.75, 1); }
    for (const t of hl.targets || []) {
      const m = flatAt(t.to, t.atk ? this.ringGeo : this.disc, t.atk ? this.matAttack : this.matTarget, t.atk ? 0.012 : 0.4);
      if (t.atk) m.scale.set(1.1, 0.7, 1); else m.position.y = TOP + 0.012;
    }
    // 自己對敵棋的猜測標記
    for (const [id, label] of Object.entries(this.marks)) {
      const p = this.pieces.get('P' + id); if (!p || !label) continue;
      const sp = this.labelSprite(label); const v = p.mesh.position; sp.position.set(v.x, v.y + (p.flat ? 0.45 : 0.75), v.z); g.add(sp);
    }
    this.dirty = true;
  }
  labelSprite(text) {
    this.labelCache = this.labelCache || new Map();
    let t = this.labelCache.get(text);
    if (!t) {
      const [cv, g] = canvas(128, 72);
      g.fillStyle = 'rgba(255,248,220,.95)'; g.strokeStyle = '#333'; g.lineWidth = 5;
      g.beginPath(); g.roundRect(4, 4, 120, 56, 14); g.fill(); g.stroke();
      g.fillStyle = '#222'; g.font = `900 40px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 34);
      t = tex(cv); this.labelCache.set(text, t);
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    sp.scale.set(0.62, 0.35, 1); sp.renderOrder = 10; return sp;
  }

  // ---------- 動畫 ----------
  tween(ms, fn, done) {
    return new Promise(res => { this.tweens.push({ t0: performance.now(), ms, fn, done: () => { if (done) done(); res(); } }); this.dirty = true; });
  }
  flushTweens() { const ts = this.tweens; this.tweens = []; for (const t of ts) { try { t.fn(1); } catch { /* 略過 */ } t.done(); } this.clearParticles(); }
  // 播放一個事件；from 是舊狀態（畫面目前的樣子），to 是新狀態。fast：直接跳到結果
  async play(ev, from, to, fast) {
    if (!ev || fast || document.hidden) { this.sync(to); return; }
    if (ev.kind === 'move' || ev.kind === 'attack') {
      const p = this.pieces.get('P' + ev.id);
      if (!p) { this.sync(to); return; }
      const path = (ev.path && ev.path.length ? ev.path : [ev.from, ev.to]);
      const walk = ev.kind === 'attack' ? path.slice(0, -1) : path;
      // 沿路移動（鐵路一路滑過去）
      for (let k = 1; k < walk.length; k++) await this.hop(p, walk[k - 1], walk[k], walk.length > 2 ? 140 : 260);
      if (ev.kind === 'attack') {
        const aT = to.pieces[ev.id].t, dT = to.pieces[ev.did].t;   // 新狀態裡看得到的棋種（看不到就是 -1）
        const tgt = cellPos(ev.to);
        const d = this.pieces.get('P' + ev.did);
        // 攻方衝過去
        const startPos = p.mesh.position.clone();
        await this.tween(260, k => { p.mesh.position.lerpVectors(startPos, new THREE.Vector3(tgt.x, startPos.y, tgt.z), easeIn(k) * 0.62); p.mesh.position.y = startPos.y + Math.sin(k * Math.PI) * 0.4; });
        this.fx(aT, 'atk', tgt, to.pieces[ev.id].c);
        const r = ev.res;
        await sleep(r === 'T' || aT === 2 || dT === 2 ? 450 : 320);
        const losers = r === 'A' || r === 'F' ? [d] : r === 'D' ? [p] : [p, d];
        const loserT = r === 'A' || r === 'F' ? [dT] : r === 'D' ? [aT] : [aT, dT];
        losers.forEach((x, i) => { if (!x) return; const pos = x.mesh.position.clone(); this.fx(loserT[i], 'die', pos, x.color); this.vanish(x); });
        if (r === 'A' || r === 'F') { const s0 = p.mesh.position.clone(); await this.tween(240, k => { p.mesh.position.lerpVectors(s0, new THREE.Vector3(tgt.x, startPos.y, tgt.z), easeOut(k)); }); }
        await sleep(r === 'F' ? 1400 : 380);
      }
    } else if (ev.kind === 'flip') {
      const p = this.pieces.get('P' + ev.id); const np = to.pieces[ev.id];
      if (p && np) {
        const y0 = p.mesh.position.y;
        await this.tween(220, k => { p.mesh.position.y = y0 + Math.sin(k * Math.PI / 2) * 0.6; p.mesh.rotation.z = k * Math.PI / 2; });
        this.setPieceLook(p, np.c, np.t, true);
        await this.tween(240, k => { p.mesh.position.y = y0 + Math.cos(k * Math.PI / 2) * 0.6; p.mesh.rotation.z = (1 - k) * -Math.PI / 2; });
        p.mesh.rotation.z = 0; this.puff(p.mesh.position, COLOR_HEX[np.c] || '#fff', 14);
      }
    }
    this.sync(to);
  }
  hop(p, a, b, ms) {
    const A = cellPos(a), B = cellPos(b), y0 = TOP + (p.flat ? 0.1 : 0.27);
    return this.tween(ms, k => { const e = easeInOut(k); p.mesh.position.set(A.x + (B.x - A.x) * e, y0 + Math.sin(k * Math.PI) * 0.35, A.z + (B.z - A.z) * e); });
  }
  vanish(x) {
    const s0 = x.mesh.position.clone(); const spin = (Math.random() - 0.5) * 6;
    this.tween(700, k => { x.mesh.position.set(s0.x, s0.y + k * 1.6, s0.z); x.mesh.rotation.x = k * spin; x.mesh.scale.setScalar(Math.max(0.001, 1 - k)); }, () => { x.mesh.visible = false; });
  }

  // ---------- 特效 ----------
  fx(type, when, pos, color) {
    const def = FX[type] || FX[-1];
    const [kind, c1, c2] = def[when];
    const P = pos.clone(); P.y = TOP + 0.5;
    const L = this.lowPower ? 0.5 : 1;
    const n = k => Math.round(k * L);
    switch (kind) {
      case 'nova':
        this.flashLight(P, c1, 60, 500); this.ring(P, c1, 2.6, 600); this.ring(P, c2, 1.6, 450, 120);
        this.burst(P, { n: n(70), color: [c1, c2], speed: 5, life: 900, size: 0.28, sprite: 'star', up: 2, gravity: -2 });
        this.beam(P, c1, 900); break;
      case 'lightning':
        this.flashLight(P, c1, 45, 350);
        for (let k = 0; k < 5; k++) setTimeout(() => this.bolt(new THREE.Vector3(P.x + (Math.random() - 0.5) * 0.6, P.y + 5, P.z + (Math.random() - 0.5) * 0.6), P, c2, 260), k * 70);
        this.burst(P, { n: n(40), color: [c1, c2], speed: 4, life: 500, size: 0.16, gravity: -4 }); break;
      case 'spears':
        this.flashLight(P, c1, 30, 300);
        for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; this.streak(P, new THREE.Vector3(Math.cos(a), 0.25, Math.sin(a)), c1, 1.6, 360); }
        this.ring(P, c2, 1.8, 400); break;
      case 'fire':
        this.flashLight(P, c1, 35, 450);
        this.burst(P, { n: n(60), color: [c1, c2, '#ff3b0a'], speed: 2.2, life: 800, size: 0.38, up: 3, gravity: 2.5, sprite: 'soft', additive: true }); break;
      case 'whirl':
        this.burst(P, { n: n(70), color: [c1, c2, '#1f8a3a'], speed: 1.6, life: 1000, size: 0.3, swirl: 8, up: 2, sprite: 'leaf' }); this.ring(P, c1, 1.8, 600); this.flashLight(P, c1, 25, 300); break;
      case 'ice':
        this.flashLight(P, c1, 25, 300);
        for (let k = 0; k < 7; k++) this.spike(P, c1, k / 7 * Math.PI * 2, 500);
        this.burst(P, { n: n(30), color: [c2, c1], speed: 2.5, life: 600, size: 0.12, gravity: -3, sprite: 'star' }); break;
      case 'sparks':
        this.burst(P, { n: n(80), color: [c1, c2, '#ff5a00'], speed: 5.5, life: 600, size: 0.16, up: 2, gravity: -9, sprite: 'star' }); this.ring(P, c1, 1.4, 350); this.flashLight(P, c1, 25, 250); break;
      case 'slash':
        this.streak(P.clone().add(new THREE.Vector3(-0.9, 0.6, -0.4)), new THREE.Vector3(1, -0.45, 0.5).normalize(), '#2b3440', 2, 300);
        this.streak(P.clone().add(new THREE.Vector3(0.9, 0.6, -0.4)), new THREE.Vector3(-1, -0.45, 0.5).normalize(), '#2b3440', 2, 300);
        this.burst(P, { n: n(35), color: [c1, c2], speed: 2.5, life: 500, size: 0.14, up: 1, gravity: -6, sprite: 'star' }); break;
      case 'dig':
        this.burst(P, { n: n(50), color: [c1, c2, '#5a3a1a'], speed: 3, life: 900, size: 0.14, up: 4, gravity: -9, sprite: 'chunk' }); break;
      case 'boom':
        this.flashLight(P, '#ffb347', 120, 700); this.shake(0.35, 600);
        this.ring(P, c2, 3.4, 700); this.ring(P, c1, 2.2, 520, 80);
        this.burst(P, { n: n(90), color: [c1, c2, '#ff2a00'], speed: 3.2, life: 900, size: 0.55, up: 1.5, gravity: 1.5, sprite: 'soft', additive: true });
        this.burst(P, { n: n(40), color: ['#3a3a3a', '#555', '#222'], speed: 1.3, life: 1800, size: 0.9, up: 1.2, gravity: 0.8, sprite: 'smoke', delay: 150 });
        this.burst(P, { n: n(30), color: ['#2a2a2a', '#4b3a2a'], speed: 5, life: 1100, size: 0.13, up: 3, gravity: -10, sprite: 'chunk' }); break;
      case 'mine':
        this.flashLight(P, '#ff7a2a', 90, 600); this.shake(0.25, 500);
        this.column(P, c1, c2);
        this.burst(P, { n: n(50), color: ['#6b4a2a', '#3b2a1a', '#8a6a4a'], speed: 3.5, life: 1300, size: 0.16, up: 6, gravity: -10, sprite: 'chunk' });
        this.burst(P, { n: n(30), color: ['#444', '#666'], speed: 0.9, life: 1700, size: 0.8, up: 1.5, gravity: 0.6, sprite: 'smoke', delay: 200 }); break;
      case 'fireworks':
        this.flashLight(P, c1, 70, 900); this.beam(P, c1, 1400);
        for (let k = 0; k < 6; k++) setTimeout(() => { const Q = P.clone().add(new THREE.Vector3((Math.random() - 0.5) * 4, 3 + Math.random() * 2, (Math.random() - 0.5) * 3)); this.burst(Q, { n: n(45), color: [['#ffd34d', '#ff6a6a', '#6ad1ff', '#8cff8c', '#ff8cf0'][k % 5], '#ffffff'], speed: 3.5, life: 1100, size: 0.16, gravity: -2, sprite: 'star', additive: true }); this.flashLight(Q, '#ffffff', 25, 250); }, k * 260); break;
      case 'shatter':
        this.burst(P, { n: n(45), color: [c1, c2], speed: 3.5, life: 1000, size: 0.17, up: 2.5, gravity: -9, sprite: 'chunk' }); this.ring(P, c2, 1.3, 400); break;
      case 'implode':
        this.burst(P, { n: n(50), color: [c1, c2], speed: -2.4, start: 1.4, life: 600, size: 0.2, gravity: 0, additive: true }); setTimeout(() => this.flashLight(P, c1, 40, 300), 500); break;
      case 'flames':
        this.burst(P, { n: n(45), color: [c1, c2, '#ff3b0a'], speed: 0.8, life: 1100, size: 0.34, up: 2.6, gravity: 2.2, sprite: 'soft', additive: true });
        this.burst(P, { n: n(20), color: ['#444'], speed: 0.5, life: 1500, size: 0.6, up: 1.4, gravity: 0.8, sprite: 'smoke', delay: 300 }); break;
      case 'leaves':
        this.burst(P, { n: n(40), color: [c1, c2, '#8bd16a'], speed: 1.8, life: 1500, size: 0.2, up: 2.2, gravity: -1.2, swirl: 3, sprite: 'leaf' }); break;
      case 'dust':
        this.burst(P, { n: n(26), color: [c1, c2], speed: 1, life: 1100, size: 0.6, up: 0.8, gravity: 0.3, sprite: 'smoke' }); break;
      case 'rocks':
        this.burst(P, { n: n(35), color: [c1, c2, '#5a4a3a'], speed: 2.6, life: 1000, size: 0.16, up: 3, gravity: -10, sprite: 'chunk' });
        this.burst(P, { n: n(14), color: [c2], speed: 0.7, life: 1000, size: 0.5, up: 0.6, gravity: 0.3, sprite: 'smoke' }); break;
      default:
        this.puff(P, c1, 24);
    }
    this.dirty = true;
  }
  puff(P, color, n) { this.burst(P, { n, color: [color, '#ffffff'], speed: 1.2, life: 700, size: 0.4, up: 0.8, gravity: 0.3, sprite: 'smoke' }); }
  // 粒子群
  burst(P, o) {
    const go = () => {
      const N = Math.max(1, o.n | 0);
      const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = [];
      // 棋盤是米黃色，太淺的顏色會看不見：調深、調飽和（煙霧除外）
      const cols = (o.color || ['#fff']).map(c => { const col = new THREE.Color(c); if (o.sprite !== 'smoke') { const hsl = {}; col.getHSL(hsl); col.setHSL(hsl.h, Math.min(1, hsl.s * 1.25 + 0.1), Math.min(hsl.l, 0.56)); } return col; });
      for (let k = 0; k < N; k++) {
        const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + (o.up ? 0.2 : -0.1), Math.random() - 0.5).normalize();
        const sp = (o.speed || 2) * (0.5 + Math.random() * 0.7);
        const st = o.start ? dir.clone().multiplyScalar(o.start) : new THREE.Vector3();
        pos.set([P.x + st.x, P.y + Math.max(0, st.y), P.z + st.z], k * 3);
        const v = dir.multiplyScalar(sp); if (o.up) v.y += o.up * Math.random();
        vel.push(v);
        const c = cols[k % cols.length]; col.set([c.r, c.g, c.b], k * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const mat = new THREE.PointsMaterial({ size: (o.size || 0.2) * (o.sprite === 'smoke' ? 2 : 3), map: this.sprites[o.sprite || 'soft'], vertexColors: true, transparent: true, depthWrite: false, depthTest: false, alphaTest: 0.02, sizeAttenuation: true, toneMapped: false });
      const pts = new THREE.Points(geo, mat); pts.renderOrder = 20; pts.frustumCulled = false; this.scene.add(pts);
      this.parts.push({ obj: pts, vel, t0: performance.now(), life: o.life || 800, gravity: o.gravity ?? -5, swirl: o.swirl || 0, center: P.clone(), size0: (o.size || 0.2) * (o.sprite === 'smoke' ? 2 : 3), grow: o.sprite === 'smoke' });
      this.dirty = true;
    };
    if (o.delay) setTimeout(go, o.delay); else go();
  }
  ring(P, color, radius, ms, delay = 0) {
    setTimeout(() => {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, depthTest: false, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(P.x, TOP + 0.05, P.z); m.renderOrder = 19; this.scene.add(m);
      this.tween(ms, k => { const s = 0.1 + radius * easeOut(k); m.scale.set(s, s, s); m.material.opacity = 0.9 * (1 - k); }, () => this.scene.remove(m));
    }, delay);
  }
  beam(P, color, ms) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.4, 8, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(P.x, TOP + 4, P.z); this.scene.add(m);
    this.tween(ms, k => { m.material.opacity = 0.6 * Math.sin(Math.PI * Math.min(1, k * 1.2)); m.scale.set(1 + k, 1, 1 + k); }, () => this.scene.remove(m));
  }
  column(P, c1, c2) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: c1, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    m.rotation.x = Math.PI; m.position.set(P.x, TOP + 1.6, P.z); this.scene.add(m);
    this.tween(700, k => { m.scale.set(1 + k * 0.6, 0.3 + easeOut(k) * 1.0, 1 + k * 0.6); m.position.y = TOP + 1.6 * m.scale.y; m.material.opacity = 0.85 * (1 - k); m.material.color.lerpColors(new THREE.Color(c2), new THREE.Color(c1), k); }, () => this.scene.remove(m));
  }
  rod(a, b, r, mat) {
    const d = b.clone().sub(a); const len = Math.max(0.001, d.length());
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
  }
  bolt(A, B, color, ms) {
    const g = new THREE.Group(); const mat = new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthTest: false });
    const core = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, toneMapped: false, depthTest: false }); g.renderOrder = 21;
    let prev = A.clone(); const seg = 9;
    for (let k = 1; k <= seg; k++) { const v = A.clone().lerp(B, k / seg); if (k < seg) { v.x += (Math.random() - 0.5) * 0.8; v.z += (Math.random() - 0.5) * 0.8; } g.add(this.rod(prev, v, 0.07, mat), this.rod(prev, v, 0.03, core)); prev = v; }
    this.scene.add(g); this.tween(ms, k => { mat.opacity = core.opacity = 1 - k; }, () => this.scene.remove(g));
  }
  streak(P, dir, color, len, ms) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthTest: false });
    let m = null;
    this.tween(ms, k => { if (m) this.scene.remove(m); const a = P.clone().add(dir.clone().multiplyScalar(len * Math.max(0, k - 0.35))), b = P.clone().add(dir.clone().multiplyScalar(len * k + 0.01)); m = this.rod(a, b, 0.06, mat); m.renderOrder = 21; this.scene.add(m); mat.opacity = 1 - k * 0.7; }, () => { if (m) this.scene.remove(m); });
  }
  spike(P, color, ang, ms) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.7, 6), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, transparent: true, roughness: 0.1, depthTest: false })); m.renderOrder = 21;
    const dir = new THREE.Vector3(Math.cos(ang), 0.9, Math.sin(ang)).normalize();
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); m.position.set(P.x, TOP, P.z); this.scene.add(m);
    this.tween(ms, k => { const s = Math.sin(Math.min(1, k * 1.5) * Math.PI / 2); m.scale.set(1, 0.1 + s, 1); m.position.set(P.x + dir.x * 0.3 * s, TOP + dir.y * 0.3 * s, P.z + dir.z * 0.3 * s); m.material.opacity = k < 0.7 ? 1 : (1 - k) / 0.3; }, () => this.scene.remove(m));
  }
  flashLight(P, color, power, ms) {
    const f = this.flash; f.color.set(color); f.position.set(P.x, P.y + 1.2, P.z);
    this.tween(ms, k => { f.intensity = power * (1 - k) * (1 - k); }, () => { f.intensity = 0; });
  }
  shake(amp, ms) {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.shakeUntil = performance.now() + ms; this.shakeAmp = amp; this.shakeMs = ms;
  }
  clearParticles() { for (const p of this.parts) this.scene.remove(p.obj); this.parts = []; }

  frame() {
    const now = performance.now();
    const dt = Math.min(0.05, this.clock.getDelta());
    let active = this.tweens.length > 0 || this.parts.length > 0 || (this.shakeUntil && now < this.shakeUntil);
    if (this.tweens.length) {
      const run = this.tweens; this.tweens = [];
      for (const t of run) { const k = Math.min(1, (now - t.t0) / t.ms); try { t.fn(k); } catch (e) { console.warn(e); } if (k >= 1) t.done(); else this.tweens.push(t); }
    }
    if (this.parts.length) {
      const keep = [];
      for (const p of this.parts) {
        const age = now - p.t0; const k = age / p.life;
        if (k >= 1) { this.scene.remove(p.obj); p.obj.geometry.dispose(); p.obj.material.dispose(); continue; }
        const a = p.obj.geometry.attributes.position;
        for (let i = 0; i < p.vel.length; i++) {
          const v = p.vel[i];
          if (p.swirl) { const dx = a.getX(i) - p.center.x, dz = a.getZ(i) - p.center.z; v.x += -dz * p.swirl * dt; v.z += dx * p.swirl * dt; }
          v.y += p.gravity * dt; v.multiplyScalar(0.985);
          a.setXYZ(i, a.getX(i) + v.x * dt, Math.max(TOP + 0.02, a.getY(i) + v.y * dt), a.getZ(i) + v.z * dt);
        }
        a.needsUpdate = true;
        p.obj.material.opacity = k < 0.6 ? 1 : (1 - k) / 0.4;
        if (p.grow) p.obj.material.size = p.size0 * (1 + k * 1.5);
        keep.push(p);
      }
      this.parts = keep;
    }
    // 軍旗飄動
    let flags = false;
    for (const p of this.pieces.values()) if (p.cloth && p.mesh.visible) {
      flags = true;
      const g = p.cloth.geometry.attributes.position;
      if (!p.cloth.userData.base) p.cloth.userData.base = Float32Array.from(g.array);
      const base = p.cloth.userData.base;
      for (let i = 0; i < g.count; i++) { const x = base[i * 3] + 0.16; g.setZ(i, Math.sin(now * 0.004 + x * 14) * 0.05 * x * 3); }
      g.needsUpdate = true;
    }
    if (this.selRing) { this.selRing.material.opacity = 0.65 + Math.sin(now * 0.008) * 0.3; active = true; }
    const ctlMoved = this.controls.update();
    if (!active && !this.dirty && !ctlMoved && !flags) return;
    if (this.lost) return;
    let off = null;
    if (this.shakeUntil && now < this.shakeUntil) {
      const k = (this.shakeUntil - now) / this.shakeMs;
      off = new THREE.Vector3((Math.random() - 0.5) * this.shakeAmp * k, (Math.random() - 0.5) * this.shakeAmp * k, 0);
      this.camera.position.add(off);
    }
    this.renderer.render(this.scene, this.camera);
    if (off) this.camera.position.sub(off);
    this.dirty = false;
  }
}
const easeIn = k => k * k, easeOut = k => 1 - (1 - k) * (1 - k), easeInOut = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const sleep = ms => new Promise(r => setTimeout(r, document.hidden ? 0 : ms));
