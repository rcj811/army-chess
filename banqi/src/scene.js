// 暗棋 3D 場景：沿用山水象棋的湖心水墨布景，棋盤換成 4×8 的半張棋盤（格子裡下棋）
// 32 顆棋子身體完全一樣（看背面分不出紅黑），翻開才看到字
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { rowOf, colOf, colorOf, pieceName, SQ, K, C, A, B, RED } from './rules.js';
import { pieceFace, bannerText, roundSeal, canvas, rng, paper, mountainLayer, mist, birds, seal, FONT, BRUSH } from '../../xiangqi/src/paint.js';
import { buildDecor } from '../../xiangqi/src/decor.js';

export const TOP = 1.25;                 // 棋盤表面高度
export const CELL = 1.2;                 // 一格的大小
const PR = 0.5, PH = 0.28;               // 棋子半徑、厚度
const BW = CELL * 4, BH = CELL * 8;      // 下棋區域
const TRAY_W = 5.6, TRAY_D = 2.3;        // 收子冊頁
const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
export const toWorld = (sq, h = TOP) => new THREE.Vector3((colOf(sq) - 1.5) * CELL, h, (rowOf(sq) - 3.5) * CELL);
const tex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ===== 畫棋盤：宣紙上一幅淡墨山水，再用濃墨描出 4×8 的格子 =====
function boardTexture(PX = 220) {
  const M = 0.55;                                   // 格線外留白（單位：格）
  const W = Math.round((4 + M * 2) * PX), H = Math.round((8 + M * 2) * PX);
  const [cv, g] = canvas(W, H); const r = rng(311);
  paper(g, W, H, r, '#f1ede3');
  // 淡墨山水：由遠到近三層山、留白的霧、遠方飛鳥
  g.save(); g.globalAlpha = 0.55;
  mountainLayer(g, W, H, r, { y0: H * 0.3, amp: H * 0.09, ink: '160,160,150', sharp: 1.3, base: 2, strokes: false, periodic: false });
  mist(g, W, H * 0.36, H * 0.05, r, 0.7, '241,237,227');
  mountainLayer(g, W, H, r, { y0: H * 0.5, amp: H * 0.1, ink: '120,122,112', sharp: 1.7, base: 3, trees: 14, periodic: false });
  mist(g, W, H * 0.57, H * 0.05, r, 0.8, '241,237,227');
  mountainLayer(g, W, H, r, { y0: H * 0.74, amp: H * 0.08, ink: '80,84,74', sharp: 2, base: 4, trees: 26, periodic: false });
  mist(g, W, H * 0.8, H * 0.06, r, 0.85, '241,237,227');
  birds(g, 4, W * 0.62, H * 0.14, W * 0.25, r);
  g.restore();
  // 遠山上的一輪淡紅日
  g.fillStyle = 'rgba(190,60,40,.22)'; g.beginPath(); g.arc(W * 0.72, H * 0.17, PX * 0.42, 0, 6.29); g.fill();
  const X = c => (M + c) * PX, Y = rr => (M + rr) * PX;
  g.fillStyle = 'rgba(244,241,233,.22)'; g.fillRect(X(0), Y(0), 4 * PX, 8 * PX);
  const lines = [];
  for (let rr = 0; rr <= 8; rr++) lines.push([X(0), Y(rr), X(4), Y(rr)]);
  for (let c = 0; c <= 4; c++) lines.push([X(c), Y(0), X(c), Y(8)]);
  g.lineCap = 'round';
  for (const l of lines) { g.strokeStyle = 'rgba(246,243,235,.75)'; g.lineWidth = PX * 0.06; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }
  for (const l of lines) { g.strokeStyle = 'rgba(28,25,22,.9)'; g.lineWidth = PX * 0.022; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); }
  // 外框：粗細兩道
  const m = PX * 0.16;
  g.strokeStyle = 'rgba(246,243,235,.8)'; g.lineWidth = PX * 0.1; g.strokeRect(X(0) - m, Y(0) - m, 4 * PX + 2 * m, 8 * PX + 2 * m);
  g.strokeStyle = 'rgba(28,25,22,.95)'; g.lineWidth = PX * 0.045; g.strokeRect(X(0) - m, Y(0) - m, 4 * PX + 2 * m, 8 * PX + 2 * m);
  // 每格四角的小花記（像象棋的兵位記號），讓格子更像棋盤
  for (let rr = 0; rr < 8; rr++) for (let c = 0; c < 4; c++) {
    const cx = X(c + 0.5), cy = Y(rr + 0.5), d = PX * 0.36, l = PX * 0.09;
    g.strokeStyle = 'rgba(28,25,22,.32)'; g.lineWidth = PX * 0.012;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = cx + sx * d, y = cy + sy * d; g.beginPath(); g.moveTo(x - sx * l, y); g.lineTo(x, y); g.lineTo(x, y - sy * l); g.stroke(); }
  }
  // 題款＋小印
  g.save(); g.font = `400 ${PX * 0.26}px ${BRUSH}`; g.fillStyle = 'rgba(16,14,12,.85)'; g.textBaseline = 'top'; g.textAlign = 'center';
  [...'山水清音'].forEach((ch, i) => g.fillText(ch, PX * 0.27, PX * 0.7 + i * PX * 0.29)); g.restore();
  seal(g, PX * 0.27, PX * 2.0, PX * 0.2, '弈');
  return cv;
}

// ===== 棋子背面：同一款，紅黑分不出來。淡木色漆面＋圓窗小山水＋朱印 =====
function backFace(size = 512) {
  const [cv, g] = canvas(size, size); const r = rng(2024); const c = size / 2;
  const base = g.createRadialGradient(c * 0.85, c * 0.75, size * 0.05, c, c, c);
  base.addColorStop(0, '#f3e6c9'); base.addColorStop(0.7, '#e2cfa6'); base.addColorStop(1, '#c9b083');
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 46; i++) { g.strokeStyle = `rgba(130,95,50,${0.04 + r() * 0.07})`; g.lineWidth = 1 + r() * 2.4; const y = r() * size; g.beginPath(); for (let x = 0; x <= size; x += 16) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 8); g.stroke(); }
  // 圓窗
  g.save(); g.beginPath(); g.arc(c, c, size * 0.36, 0, 6.29); g.clip();
  g.fillStyle = 'rgba(246,240,226,.9)'; g.fillRect(0, 0, size, size);
  const rr = rng(77);
  mountainLayer(g, size, size, rr, { y0: size * 0.48, amp: size * 0.1, ink: '140,140,130', sharp: 1.4, base: 2, strokes: false, periodic: false });
  mountainLayer(g, size, size, rr, { y0: size * 0.62, amp: size * 0.12, ink: '60,62,55', sharp: 2, base: 3, trees: 6, periodic: false });
  mist(g, size, size * 0.72, size * 0.06, rr, 0.9, '246,240,226');
  g.fillStyle = 'rgba(185,45,30,.75)'; g.beginPath(); g.arc(c + size * 0.15, c - size * 0.16, size * 0.055, 0, 6.29); g.fill();
  g.restore();
  // 刻線圈
  for (const [rad, w] of [[size * 0.36, size * 0.014], [size * 0.42, size * 0.02]]) { g.lineWidth = w; g.strokeStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(c + 1.5, c + 2, rad, 0, 6.29); g.stroke(); g.strokeStyle = 'rgba(90,60,30,.85)'; g.beginPath(); g.arc(c, c, rad, 0, 6.29); g.stroke(); }
  const hl = g.createRadialGradient(c * 0.7, c * 0.55, 0, c * 0.7, c * 0.55, size * 0.45);
  hl.addColorStop(0, 'rgba(255,255,255,.3)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hl; g.fillRect(0, 0, size, size);
  return cv;
}

export class Scene3D {
  constructor(el, { onProgress } = {}) {
    this.el = el; this.pieces = new Array(SQ).fill(null); this.tweens = []; this.fx = []; this.onPoint = null;
    this.lite = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]shot\b/.test(location.search) });
    r.setPixelRatio(Math.min(devicePixelRatio, this.lite ? 1.75 : 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
    el.appendChild(r.domElement);
    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color(0xeeeae0);
    sc.fog = new THREE.Fog(0xeeeae0, 40, 160);
    const cam = this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
    cam.position.set(0, 12, 10);
    const ctl = this.controls = new OrbitControls(cam, r.domElement);
    ctl.target.set(0, TOP, 0); ctl.enableDamping = true; ctl.dampingFactor = 0.08;
    ctl.enablePan = false; ctl.enableRotate = false; ctl.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_PAN };
    sc.add(new THREE.HemisphereLight(0xfff6e4, 0x7d7a6a, 1.15));
    const sun = this.sun = new THREE.DirectionalLight(0xfff0d8, 2.0);
    sun.position.set(-9, 20, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(this.lite ? 1024 : 2048, this.lite ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 60 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    sc.add(sun);
    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2();
    this.me = A; this.trayItems = []; this.trayN = { [A]: 0, [B]: 0 }; this.landscape = false;
    if (onProgress) onProgress(0.1);
    const fontReady = (document.fonts ? Promise.race([Promise.all([document.fonts.load(`700 64px ${FONT}`, '帥將暗棋'), document.fonts.load(`400 64px 'XQBrush'`, '帥將山水')]), new Promise(res => setTimeout(res, 3500))]) : Promise.resolve()).catch(() => {});
    this.ready = fontReady.then(() => {
      if (onProgress) onProgress(0.4);
      this.decor = buildDecor(sc, { lite: this.lite });
      if (onProgress) onProgress(0.75);
      this.buildTable(); this.buildMarkers(); this.buildMaterials();
      if (onProgress) onProgress(1);
      this.built = true; this.layout();
      if (this.pendingBoard) this.setBoard(...this.pendingBoard);
    });
    this.bindInput();
    this.resize(); addEventListener('resize', () => this.resize());
    if (window.ResizeObserver) { let k0 = ''; new ResizeObserver(() => { const k = el.clientWidth + 'x' + el.clientHeight; if (k !== k0) { k0 = k; this.resize(); } }).observe(el); }
    this.clock = new THREE.Clock();
    r.setAnimationLoop(() => { if (this.paused) return; try { this.frame(); } catch (e) { if (!this.errShown) { this.errShown = true; console.error(e); } } });
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    r.domElement.addEventListener('webglcontextrestored', () => { if (this.lost) location.reload(); });
  }

  // 視角：top＝俯瞰（預設）；scenic＝斜看山水
  setCamMode(m) { this.camMode = m; this.resize(); }
  // 直向畫面：棋盤直放，收子盤在左右；橫向畫面：棋盤橫放（鏡頭轉 90 度），收子盤在左右兩端
  resize() {
    const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight;
    this.renderer.setSize(w, h); this.camera.aspect = w / h;
    const asp = w / h, land = asp > 1.05;
    if (land !== this.landscape) { this.landscape = land; this.layout(); }
    const yaw = land ? Math.PI / 2 : 0; this.yaw = yaw;
    // 要塞進畫面的範圍（螢幕橫向、縱向的一半）
    const longH = BH / 2 + 0.85 + TRAY_D + 0.15, shortH = Math.max(BW / 2 + 0.85, TRAY_W / 2) + 0.1;
    const hw = land ? longH : shortH, hh = land ? shortH : longH;
    let fov, pitch, dist, ty = TOP, off = 0;
    if (this.camMode !== 'scenic') {
      fov = 34; pitch = 1.33;
      const v = Math.tan(fov * Math.PI / 360);
      const topPx = asp < 0.9 ? 118 : 116, botPx = asp < 0.9 ? 92 : 84;
      const usable = Math.max(0.45, 1 - (topPx + botPx) / h);
      dist = Math.max(hh / (v * usable), hw / (v * asp)) * 1.02;
      off = ((botPx - topPx) / h) * dist * v;   // 讓棋盤在上下兩列之間置中
    } else {
      fov = 44; pitch = land ? 0.72 : 0.92;
      const v = Math.tan(fov * Math.PI / 360);
      dist = Math.max(hw / (v * asp) * 1.08, hh / v * 1.5, 11);
      ty = TOP; off = land ? 0.7 : -1.2;
    }
    this.camera.fov = fov; this.camera.updateProjectionMatrix();
    const c = this.controls;
    // 鏡頭方向：直向從 +z 看，橫向從 +x 看
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    c.target.set(dx * off, ty, dz * off);
    this.camera.position.set(c.target.x + dx * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, c.target.z + dz * Math.cos(pitch) * dist);
    c.minDistance = dist * 0.55; c.maxDistance = dist * 1.6;
    this.faceAll();
  }
  // 棋子上的字永遠朝向自己
  faceAll() { for (const pc of [...this.pieces, ...this.trayItems]) if (pc) this.facePiece(pc); }
  facePiece(pc) { const u = pc.userData; if (u.face) u.face.rotation.z = this.yaw || 0; if (u.back) u.back.rotation.z = this.yaw || 0; }

  buildTable() {
    const sc = this.scene;
    const silk = new THREE.MeshStandardMaterial({ color: 0xd8d1c0, roughness: 0.9 });
    this.silk = silk;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(BW + 1.7, 0.22, BH + 1.7), silk); frame.position.y = TOP - 0.12; frame.castShadow = true; frame.receiveShadow = true; sc.add(frame);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(BW + 1.42, 0.04, BH + 1.42), new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.8 })); edge.position.y = TOP - 0.035; sc.add(edge);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(BW + 1.32, BH + 1.32), new THREE.MeshLambertMaterial({ map: tex(boardTexture(this.lite ? 150 : 220)) }));
    face.rotation.x = -Math.PI / 2; face.position.y = TOP + 0.002; face.receiveShadow = true; sc.add(face);
    // 收子用的宣紙冊頁（兩位玩家各一）
    const [pc, pg] = canvas(624, 256);
    pg.fillStyle = '#f1ede3'; pg.fillRect(0, 0, 624, 256);
    for (let i = 0; i < 300; i++) { pg.fillStyle = `rgba(120,100,70,${Math.random() * 0.06})`; pg.fillRect(Math.random() * 624, Math.random() * 256, 2, 2); }
    pg.strokeStyle = 'rgba(30,28,25,.85)'; pg.lineWidth = 5; pg.strokeRect(10, 10, 604, 236); pg.lineWidth = 1.5; pg.strokeRect(20, 20, 584, 216);
    const matMat = new THREE.MeshLambertMaterial({ map: tex(pc) });
    this.trays = {};
    for (const s of [A, B]) {
      const tr = new THREE.Group(); sc.add(tr);
      const m = new THREE.Mesh(new THREE.BoxGeometry(TRAY_W, 0.06, TRAY_D), [silk, silk, matMat, silk, silk, silk]); m.castShadow = true; m.receiveShadow = true; tr.add(m);
      this.trays[s] = tr;
    }
  }
  // 收子盤放在棋盤長邊的兩端：直向畫面在上下（自己的在下面），橫向畫面在左右（自己的在右邊）
  trayDir(by) { const mine = by === this.me; return this.landscape ? (mine ? -1 : 1) : (mine ? 1 : -1); }
  layout() {
    if (!this.trays) return;
    for (const s of [A, B]) { this.trays[s].position.set(0, TOP - 0.16, this.trayDir(s) * (BH / 2 + 0.85 + TRAY_D / 2)); }
    const items = this.trayItems; this.trayN = { [A]: 0, [B]: 0 };
    for (const it of items) it.position.copy(this.traySpot(it.userData.by));
  }
  // 冊頁上一排 5 顆、兩排（先排靠近棋盤的那一排），滿 10 顆就往上疊
  traySpot(by) {
    const n = this.trayN[by]++; const tr = this.trays[by].position;
    const col = n % 5, row = Math.floor(n / 5) % 2, layer = Math.floor(n / 10);
    const d = this.trayDir(by);
    return new THREE.Vector3(tr.x + (col - 2) * 1.04, tr.y + 0.05 + PH / 2 + layer * (PH + 0.01), tr.z - d * (0.5 - row) * 1.04);
  }
  setMe(pl) { this.me = pl; this.layout(); }

  buildMaterials() {
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    // 上下對稱的圓餅（正反兩面都有倒角），中心在厚度的一半
    const prof = [], bev = 0.07, h = PH / 2;
    prof.push(new THREE.Vector2(0, -h));
    for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; prof.push(new THREE.Vector2(PR - bev + Math.cos(a) * bev, -h + bev + Math.sin(a) * bev)); }
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; prof.push(new THREE.Vector2(PR - bev + Math.cos(a) * bev, h - bev + Math.sin(a) * bev)); }
    prof.push(new THREE.Vector2(0, h));
    this.bodyGeo = new THREE.LatheGeometry(prof, 48);
    this.capGeo = new THREE.CircleGeometry(PR - 0.06, 48);
    this.body = new THREE.MeshPhysicalMaterial({ color: 0xe6d6b4, roughness: 0.45, clearcoat: 0.55, clearcoatRoughness: 0.3, envMap: this.env, envMapIntensity: 0.3 });
    this.bandMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.5 });
    this.bandGeo = new THREE.TorusGeometry(PR + 0.003, 0.009, 6, 56);
    this.backMat = new THREE.MeshStandardMaterial({ map: tex(backFace(this.lite ? 256 : 512)), roughness: 0.6 });
    this.faceTex = {};
  }
  faceMat(p) {
    if (!this.faceTex[p]) {
      const t = tex(pieceFace(pieceName(p), p > 0, this.lite ? 256 : 512, Math.abs(p) === K));
      this.faceTex[p] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
    }
    return this.faceTex[p];
  }
  // 棋子：inner 轉 180 度就是蓋著；字面只在翻開時才貼上去（蓋著的時候看不出是什麼）
  makePiece(p, up) {
    const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner);
    const body = new THREE.Mesh(this.bodyGeo, this.body); body.castShadow = true; body.receiveShadow = true; inner.add(body);
    const back = new THREE.Mesh(this.capGeo, this.backMat); back.rotation.x = Math.PI / 2; back.position.y = -PH / 2 - 0.002; inner.add(back);
    const band = new THREE.Mesh(this.bandGeo, this.bandMat); band.rotation.x = Math.PI / 2; inner.add(band);
    g.userData = { p, up: !!up, inner, back, face: null, lift: 0, cur: 0 };
    if (up) this.addFace(g); else inner.rotation.x = Math.PI;
    this.facePiece(g);
    return g;
  }
  addFace(g, p = g.userData.p) {
    const u = g.userData; u.p = p;
    if (u.face) u.inner.remove(u.face);
    const face = new THREE.Mesh(this.capGeo, this.faceMat(p)); face.rotation.x = -Math.PI / 2; face.position.y = PH / 2 + 0.002; u.inner.add(face);
    u.face = face; this.facePiece(g);
  }

  buildMarkers() {
    const sc = this.scene;
    const [dc, dg] = canvas(128, 128);
    const gr = dg.createRadialGradient(64, 64, 0, 64, 64, 60); gr.addColorStop(0, 'rgba(46,90,70,.95)'); gr.addColorStop(0.6, 'rgba(46,90,70,.75)'); gr.addColorStop(1, 'rgba(46,90,70,0)');
    dg.fillStyle = gr; dg.beginPath(); dg.arc(64, 64, 60, 0, 6.28); dg.fill();
    const dotMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dc), transparent: true, depthWrite: false });
    this.dots = []; this.caps = [];
    for (let i = 0; i < SQ; i++) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), dotMat); d.rotation.x = -Math.PI / 2; d.position.copy(toWorld(i, TOP + 0.01)); d.visible = false; sc.add(d); this.dots.push(d);
      const c = new THREE.Mesh(new THREE.RingGeometry(PR + 0.03, PR + 0.11, 40), new THREE.MeshBasicMaterial({ color: 0xc0281e, transparent: true, opacity: 0.85, depthWrite: false })); c.rotation.x = -Math.PI / 2; c.position.copy(toWorld(i, TOP + 0.012)); c.visible = false; sc.add(c); this.caps.push(c);
    }
    const mk = (color, opacity, r0 = PR + 0.02, r1 = PR + 0.1) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; sc.add(m); return m; };
    this.selRing = mk(0xd9a520, 0.95);
    this.lastFrom = mk(0x2fae4e, 0.8, 0.1, 0.17); this.lastTo = mk(0x2fae4e, 0.6);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x35c45a, transparent: true, opacity: 0.78, depthWrite: false });
    this.arrow = new THREE.Group(); this.arrow.visible = false; sc.add(this.arrow);
    this.arrowShaft = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.1), arrowMat); this.arrowShaft.rotation.x = -Math.PI / 2; this.arrow.add(this.arrowShaft);
    const hs = new THREE.Shape(); hs.moveTo(0, 0); hs.lineTo(-0.3, 0.17); hs.lineTo(-0.3, -0.17); hs.closePath();
    this.arrowHead = new THREE.Mesh(new THREE.ShapeGeometry(hs), arrowMat); this.arrowHead.rotation.x = -Math.PI / 2; this.arrow.add(this.arrowHead);
    this.hintFrom = mk(0x1e88c8, 0.9); this.hintTo = mk(0x1e88c8, 0.9);
    this.dragRing = mk(0xd9a520, 0.7, 0.05, PR + 0.12);
  }

  // 點一下＝選取／翻棋；按住自己的棋子拖到目標格放開＝走棋（canDrag、onDrop 由主程式提供）
  bindInput() {
    const el = this.renderer.domElement; let down = null, drag = null;
    const ground = (x, y) => {
      const rc = el.getBoundingClientRect();
      this.ptr.set((x - rc.left) / rc.width * 2 - 1, -(y - rc.top) / rc.height * 2 + 1);
      this.ray.setFromCamera(this.ptr, this.camera);
      const v = new THREE.Vector3();
      return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -(TOP + PH / 2)), v) ? v : null;
    };
    el.addEventListener('pointerdown', e => {
      down = { x: e.clientX, y: e.clientY, id: e.pointerId, sq: this.pick(e.clientX, e.clientY) };
    });
    el.addEventListener('pointermove', e => {
      if (!down || e.pointerId !== down.id) return;
      if (!drag) {
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10) return;
        const sq = down.sq, pc = sq >= 0 ? this.pieces[sq] : null;
        if (!pc || pc.userData.busy || !this.canDrag || !this.canDrag(sq)) return;
        drag = { sq, pc }; pc.userData.busy = true; pc.userData.lift = 0;
        try { el.setPointerCapture(e.pointerId); } catch { /* 不支援 */ }
        if (this.onDragStart) this.onDragStart(sq);
      }
      const v = ground(e.clientX, e.clientY);
      if (v) { drag.pc.position.set(v.x, TOP + PH / 2 + 0.55, v.z); drag.over = this.cellAt(v); this.showDragOver(drag.over); }
    });
    const end = e => {
      if (!down || (e && e.pointerId !== down.id)) return;
      const d = down; down = null;
      if (drag) {
        const { sq, pc, over } = drag; drag = null; this.showDragOver(-1);
        const ok = this.onDrop && over >= 0 && over !== sq ? this.onDrop(sq, over) : false;
        if (!ok) this.snapBack(sq, pc);
        return;
      }
      if (!e || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
      const sq = this.pick(e.clientX, e.clientY);
      if (sq >= 0 && this.onPoint) this.onPoint(sq);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', () => end(null));
  }
  cellAt(v) {
    const c = Math.floor(v.x / CELL + 2), r = Math.floor(v.z / CELL + 4);
    return c >= 0 && c < 4 && r >= 0 && r < 8 ? r * 4 + c : -1;
  }
  showDragOver(sq) {
    if (!this.dragRing) return;
    this.dragRing.visible = sq >= 0; if (sq >= 0) this.dragRing.position.copy(toWorld(sq, TOP + 0.02));
  }
  // 拖到不能走的地方：飛回原位
  async snapBack(sq, pc) {
    if (this.pieces[sq] !== pc) { pc.userData.busy = false; return; }
    const from = pc.position.clone(), to = toWorld(sq, TOP + PH / 2);
    await this.tween(0.22, k => { pc.position.lerpVectors(from, to, ease(k)); });
    pc.position.copy(to); pc.userData.busy = false; pc.userData.cur = 0;
  }
  pick(x, y) {
    const el = this.renderer.domElement, rc = el.getBoundingClientRect();
    this.ptr.set((x - rc.left) / rc.width * 2 - 1, -(y - rc.top) / rc.height * 2 + 1);
    this.ray.setFromCamera(this.ptr, this.camera);
    const meshes = []; this.pieces.forEach((pc, i) => { if (pc) pc.traverse(o => { if (o.isMesh) { o.userData.sq = i; meshes.push(o); } }); });
    const hit = this.ray.intersectObjects(meshes, false)[0];
    if (hit) return hit.object.userData.sq;
    const v = new THREE.Vector3();
    if (this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP), v)) {
      const c = Math.floor(v.x / CELL + 2), r = Math.floor(v.z / CELL + 4);
      if (c >= 0 && c < 4 && r >= 0 && r < 8) return r * 4 + c;
    }
    return -1;
  }

  // board：棋子數值；up：是否翻開
  setBoard(board, up) {
    if (!this.built) { this.pendingBoard = [Array.from(board), Array.from(up)]; return; }
    for (let i = 0; i < SQ; i++) {
      const want = board[i], wu = !!up[i], pc = this.pieces[i];
      if (pc && (!want || pc.userData.up !== wu || (wu && pc.userData.p !== want))) { this.scene.remove(pc); this.pieces[i] = null; }
      if (want && !this.pieces[i]) { const n = this.makePiece(want, wu); n.position.copy(toWorld(i, TOP + PH / 2)); this.scene.add(n); this.pieces[i] = n; }
      else if (this.pieces[i] && !wu) this.pieces[i].userData.p = want;
    }
    this.clearTrays();
  }
  clearTrays() { this.trayItems.forEach(o => this.scene.remove(o)); this.trayItems = []; this.trayN = { [A]: 0, [B]: 0 }; }
  fillTrays(history) {
    if (!this.built) return;
    this.clearTrays();
    for (const h of history) if (h.captured) { const n = this.makePiece(h.captured, true); n.userData.by = h.by; n.position.copy(this.traySpot(h.by)); this.scene.add(n); this.trayItems.push(n); }
  }

  select(sq) {
    if (!this.built) return;
    this.pieces.forEach((pc, i) => { if (pc) pc.userData.lift = i === sq ? 1 : 0; });
    this.selRing.visible = sq != null; if (sq != null) this.selRing.position.copy(toWorld(sq, TOP + 0.015));
  }
  showTargets(list, board) {
    if (!this.built) return;
    for (let i = 0; i < SQ; i++) { const on = list.includes(i); this.dots[i].visible = on && !board[i]; this.caps[i].visible = on && !!board[i]; }
  }
  showLast(m) {
    if (!this.built) return;
    const flip = m && m.from === m.to;
    this.lastFrom.visible = !!m && !flip; this.lastTo.visible = !!m;
    if (m) { this.lastFrom.position.copy(toWorld(m.from, TOP + 0.008)); this.lastTo.position.copy(toWorld(m.to, TOP + 0.008)); }
    this.arrow.visible = !!m && !flip; if (!m || flip) return;
    const a = toWorld(m.from, TOP + 0.02), b = toWorld(m.to, TOP + 0.02);
    const d = b.clone().sub(a), len = d.length(), ang = Math.atan2(-d.z, d.x);
    const L = Math.max(0.2, len - 0.45);
    this.arrow.position.copy(a); this.arrow.rotation.y = ang;
    this.arrowShaft.scale.x = Math.max(0.05, L - 0.28); this.arrowShaft.position.set((L - 0.28) / 2, 0, 0);
    this.arrowHead.position.set(L, 0, 0);
  }
  showHint(m) {
    if (!this.built) return;
    const flip = m && m.from === m.to;
    this.hintFrom.visible = !!m; this.hintTo.visible = !!m && !flip;
    if (m) { this.hintFrom.position.copy(toWorld(m.from, TOP + 0.02)); this.hintTo.position.copy(toWorld(m.to, TOP + 0.02)); }
  }

  tween(dur, fn) { return new Promise(res => this.tweens.push({ t: 0, dur, fn, res })); }

  // ===== 翻棋：拿起來、空中翻一圈、落下時字面朝上 =====
  async animateFlip(sq, p, { fast = false, onLand } = {}) {
    if (!this.built) return;
    const pc = this.pieces[sq]; if (!pc) return;
    const u = pc.userData; u.busy = true; u.lift = 0;
    this.addFace(pc, p);
    const y0 = TOP + PH / 2, dur = fast ? 0.35 : 0.7;
    const axis = Math.random() < 0.5 ? 'x' : 'z';
    if (axis === 'z') { u.inner.rotation.x = 0; u.inner.rotation.z = Math.PI; }
    await this.tween(dur, k => {
      const e = ease(k);
      pc.position.y = y0 + Math.sin(Math.PI * k) * 1.1;
      if (axis === 'x') u.inner.rotation.x = Math.PI * (1 - e) - Math.PI * 2 * e * 0; else u.inner.rotation.z = Math.PI * (1 - e);
      pc.rotation.y = Math.sin(Math.PI * k) * 0.5;
    });
    u.inner.rotation.set(0, 0, 0); pc.rotation.set(0, 0, 0); pc.position.y = y0; u.up = true; u.busy = false;
    this.inkRipple(pc.position, 1.2);
    if (onLand) onLand();
    if (!fast) await this.tween(0.14, k => { pc.position.y = y0 + Math.sin(Math.PI * k) * 0.05; });
    pc.position.y = y0;
  }

  // ===== 走子／吃子 =====
  async animateMove(m, { fast = false, onLand, onCapture } = {}) {
    if (!this.built) return;
    const pc = this.pieces[m.from]; if (!pc) return;
    const victim = this.pieces[m.to];
    this.pieces[m.from] = null; this.pieces[m.to] = pc;
    pc.userData.lift = 0; pc.userData.busy = true;
    const y0 = TOP + PH / 2;
    const a = pc.position.clone(), b = toWorld(m.to, y0); a.y = y0;
    const cannon = (Math.abs(m.piece) === C || Math.abs(m.piece) === 4) && m.captured && a.distanceTo(toWorld(m.to, y0)) > CELL * 1.5;
    const dist = a.distanceTo(b) / CELL;
    const hop = cannon ? 1.9 : m.captured ? 0.7 : 0.35;   // 炮、車隔空吃子會飛過去
    const dur = fast ? 0.3 : cannon ? 0.95 : Math.min(0.95, 0.42 + dist * 0.09);
    const yStart = pc.position.y;
    await this.tween(dur, k => {
      const e = ease(k);
      pc.position.lerpVectors(a, b, e);
      pc.position.y = y0 + Math.sin(Math.PI * k) * hop + (1 - k) * (yStart - y0);
      pc.rotation.x = Math.sin(Math.PI * k) * (b.z - a.z) * -0.05; pc.rotation.z = Math.sin(Math.PI * k) * (b.x - a.x) * 0.05;
    });
    pc.position.copy(b); pc.rotation.set(0, 0, 0);
    this.inkRipple(b, m.captured ? 1.6 : 1);
    if (onLand) onLand();
    if (victim) {
      this.inkSplash(b, m.captured > 0 ? 0xb3241c : 0x1c1a17);
      if (onCapture) onCapture();
      victim.userData.by = m.by;
      await this.flyToTray(victim, m.by, fast);
    }
    pc.userData.busy = false;
    if (!fast) await this.tween(0.16, k => { pc.position.y = y0 + Math.sin(Math.PI * k) * 0.06; });
    pc.position.y = y0;
  }
  async flyToTray(v, by, fast) {
    const from = v.position.clone(), to = this.traySpot(by);
    const ctrl = from.clone().lerp(to, 0.5); ctrl.y += 3.2;
    const spin = (Math.random() < 0.5 ? -1 : 1) * Math.PI * 2;
    await this.tween(fast ? 0.35 : 0.8, k => {
      const p1 = from.clone().lerp(ctrl, k), p2 = ctrl.clone().lerp(to, k);
      v.position.lerpVectors(p1, p2, k); v.rotation.x = k * spin; v.rotation.z = k * 0.4 * (1 - k);
    });
    v.rotation.set(0, 0, 0); v.position.copy(to); this.trayItems.push(v);
  }

  inkRipple(p, s = 1) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 40), new THREE.MeshBasicMaterial({ color: 0x2a2520, transparent: true, opacity: 0.45, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(p.x, TOP + 0.006, p.z); this.scene.add(m);
    this.fx.push({ t: 0, dur: 0.9, fn: k => { m.scale.setScalar(1 + k * 1.4 * s); m.material.opacity = 0.45 * (1 - k); }, end: () => { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } });
  }
  inkSplash(p, color) {
    const n = this.lite ? 16 : 28;
    const geo = new THREE.SphereGeometry(0.06, 6, 4);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true });
    const drops = [];
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(geo, mat); d.position.set(p.x, TOP + 0.3, p.z);
      const a = Math.random() * 6.28, sp = 2 + Math.random() * 3.5;
      d.userData.v = new THREE.Vector3(Math.cos(a) * sp, 2.5 + Math.random() * 3, Math.sin(a) * sp);
      d.scale.setScalar(0.6 + Math.random() * 1.4);
      this.scene.add(d); drops.push(d);
    }
    const [cv, g] = canvas(128, 128);
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, rr = Math.random() * 50; g.fillStyle = `rgba(${color === 0xb3241c ? '170,35,25' : '30,28,24'},${0.15 + Math.random() * 0.4})`; g.beginPath(); g.arc(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, 2 + Math.random() * 7 * (1 - rr / 60), 0, 6.28); g.fill(); }
    const stain = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.8 }));
    stain.rotation.x = -Math.PI / 2; stain.position.set(p.x, TOP + 0.004, p.z); this.scene.add(stain);
    this.fx.push({ t: 0, dur: 0.9, fn: (k, dt) => { for (const d of drops) { d.userData.v.y -= 14 * dt; d.position.addScaledVector(d.userData.v, dt); if (d.position.y < TOP) { d.position.y = TOP; d.userData.v.set(0, 0, 0); } } mat.opacity = 1 - k * k; }, end: () => { drops.forEach(d => this.scene.remove(d)); geo.dispose(); mat.dispose(); } });
    this.fx.push({ t: 0, dur: 2.6, fn: k => { stain.material.opacity = 0.8 * (1 - k); }, end: () => { this.scene.remove(stain); stain.material.map.dispose(); stain.material.dispose(); } });
  }
  banner(text, color = '#b3241c', dur = 1.5) {
    const cv = bannerText(text, { color });
    const mat = new THREE.SpriteMaterial({ map: tex(cv), transparent: true, depthTest: false, depthWrite: false });
    const s = new THREE.Sprite(mat); s.renderOrder = 10;
    const asp = cv.width / cv.height;
    const c = this.controls.target.clone(); const dir = this.camera.position.clone().sub(c).normalize();
    s.position.copy(c).addScaledVector(dir, 3.5); s.position.y += 1;
    this.scene.add(s);
    this.fx.push({ t: 0, dur, fn: k => { const pop = k < 0.18 ? 1.6 - (k / 0.18) * 0.6 : 1; const h = 2.4 * pop; s.scale.set(h * asp, h, 1); mat.opacity = k < 0.12 ? k / 0.12 : k > 0.75 ? (1 - k) / 0.25 : 1; }, end: () => { this.scene.remove(s); mat.map.dispose(); mat.dispose(); } });
  }
  // 勝負：蓋上大印（winCol＝獲勝的顏色，0＝和局）
  celebrate(winCol) {
    this.stopParty();
    const cv = roundSeal(winCol === RED ? '紅勝' : winCol ? '黑勝' : '和');
    const mat = new THREE.SpriteMaterial({ map: tex(cv), transparent: true, depthTest: false });
    const s = new THREE.Sprite(mat); s.renderOrder = 11;
    const c = this.controls.target.clone(); const dir = this.camera.position.clone().sub(c).normalize();
    s.position.copy(c).addScaledVector(dir, 4); s.position.y += 1.2; this.scene.add(s);
    this.party = { s, t: 0 };
    if (this.decor) this.decor.petalBurst(6);
  }
  stopParty() { if (this.party) { this.scene.remove(this.party.s); this.party.s.material.map.dispose(); this.party.s.material.dispose(); this.party = null; } }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1), t = this.clock.elapsedTime;
    this.controls.update();
    for (let i = this.tweens.length - 1; i >= 0; i--) { const w = this.tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(k, dt); if (k >= 1) { this.tweens.splice(i, 1); w.res(); } }
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; const k = Math.min(1, f.t / f.dur); f.fn(k, dt); if (k >= 1) { this.fx.splice(i, 1); f.end && f.end(); } }
    const y0 = TOP + PH / 2;
    for (const pc of this.pieces) {
      if (!pc || pc.userData.busy) continue;
      const u = pc.userData; const want = u.lift ? 0.32 + Math.sin(t * 4) * 0.04 : 0;
      u.cur += (want - u.cur) * Math.min(1, dt * 12);
      pc.position.y = y0 + u.cur; pc.rotation.y = u.lift ? Math.sin(t * 3) * 0.06 : pc.rotation.y * 0.8;
    }
    const pulse = 0.6 + Math.sin(t * 5) * 0.3;
    for (let i = 0; i < SQ; i++) { if (this.dots[i] && this.dots[i].visible) this.dots[i].scale.setScalar(0.9 + Math.sin(t * 5 + i) * 0.12); if (this.caps[i] && this.caps[i].visible) this.caps[i].material.opacity = pulse; }
    if (this.hintFrom && this.hintFrom.visible) this.hintFrom.material.opacity = this.hintTo.material.opacity = pulse;
    if (this.selRing) this.selRing.rotation.z += dt * 1.5;
    if (this.party) { const p = this.party; p.t += dt; const k = Math.min(1, p.t / 0.5); const sz = 3.2 * (k < 1 ? 2.2 - 1.2 * ease(k) : 1 + Math.sin(p.t * 2) * 0.02); p.s.scale.set(sz, sz, 1); p.s.material.opacity = Math.min(1, k * 2); p.s.material.rotation = -0.12; }
    if (this.decor) this.decor.update(t, dt);
    this.renderer.render(this.scene, this.camera);
  }
  screenOf(sq) {
    const P = toWorld(sq, TOP + PH).project(this.camera); const r = this.renderer.domElement.getBoundingClientRect();
    return [r.left + (P.x + 1) / 2 * r.width, r.top + (1 - P.y) / 2 * r.height];
  }
}
export { colorOf };
