// 五子棋 3D 場景：厚榧木棋盤、蛤碁石與那智黑石、棋罐。只有畫面有變化時才重畫，手機不發燙
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { N, BLACK, WHITE, rowOf, colOf } from './rules.js';
import { SIZE, boardCanvas, grain, shellCanvas, clothCanvas } from './wood.js';

const R = 0.468, H = 0.33, THICK = 2.3, HALF = (N - 1) / 2;
const X = s => colOf(s) - HALF, Z = s => rowOf(s) - HALF;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const tex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// 兩面凸的棋子
function stoneGeo(seg) {
  const p = [], n = 12;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n, c = Math.cos(a), s = Math.sin(a); p.push(new THREE.Vector2(R * Math.pow(Math.max(0, c), 0.62), H / 2 * Math.sign(s) * Math.pow(Math.abs(s), 1.12))); }
  p[0].x = p[n].x = 0;
  const g = new THREE.LatheGeometry(p, seg), pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / R / 2 + 0.5, pos.getZ(i) / R / 2 + 0.5);   // 貼圖改成從正上方投影
  return g;
}

export class Scene3D {
  constructor(stage, area) {
    this.stage = stage; this.area = area; this.onPoint = null; this.onHover = null; this.tweens = new Set(); this.dirty = true;
    this.lite = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.16; stage.appendChild(r.domElement);
    const sc = this.sc = new THREE.Scene(); sc.background = new THREE.Color('#18201c');
    const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.42; pm.dispose();
    this.cam = new THREE.PerspectiveCamera(20, 1, 1, 300); this.mode = 'top';
    const sun = new THREE.DirectionalLight('#fff1d9', 2.5); sun.position.set(-11, 22, -9); sun.castShadow = true;
    const ms = this.lite ? 1536 : 2048; sun.shadow.mapSize.set(ms, ms); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 5, far: 50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 3;
    sc.add(sun, new THREE.HemisphereLight('#fff6e6', '#4a5a4e', 0.55));
    this.build(); this.input();
    const fit = () => this.resize(); addEventListener('resize', fit); new ResizeObserver(fit).observe(area); this.resize();
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    r.domElement.addEventListener('webglcontextrestored', () => { this.lost = false; this.dirty = true; });
    r.setAnimationLoop(t => this.frame(t));
  }
  build() {
    const { sc } = this, std = o => new THREE.MeshStandardMaterial(o);
    // 桌面
    const cl = tex(clothCanvas()); cl.wrapS = cl.wrapT = THREE.RepeatWrapping; cl.repeat.set(30, 30);
    const table = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), std({ map: cl, roughness: 1, envMapIntensity: 0.3 })); table.rotation.x = -Math.PI / 2; table.position.y = -THICK; table.receiveShadow = true; sc.add(table);
    // 棋盤
    const px = Math.min(this.r.capabilities.maxTextureSize, this.lite ? 1536 : 2048);
    const top = std({ map: tex(boardCanvas(px)), roughness: 0.5 });
    const sideA = std({ map: tex(grain(1024, 160, { seed: 9, rings: 70 })), roughness: 0.62 }), sideB = std({ map: tex(grain(1024, 160, { seed: 15, rings: 9, dark: [186, 130, 64] })), roughness: 0.62 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(SIZE, THICK, SIZE), [sideB, sideB, top, sideA, sideA, sideA]); board.position.y = -THICK / 2; board.castShadow = board.receiveShadow = true; sc.add(board); this.board = board;
    // 棋子
    this.geo = stoneGeo(this.lite ? 32 : 48);
    this.mat = {
      [BLACK]: new THREE.MeshPhysicalMaterial({ color: '#141518', roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
      [WHITE]: new THREE.MeshPhysicalMaterial({ map: tex(shellCanvas()), roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.22 }),
    };
    this.inst = {};
    for (const c of [BLACK, WHITE]) { const m = new THREE.InstancedMesh(this.geo, this.mat[c], N * N); m.count = 0; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; sc.add(m); this.inst[c] = m; }
    this.fly = { [BLACK]: new THREE.Mesh(this.geo, this.mat[BLACK]), [WHITE]: new THREE.Mesh(this.geo, this.mat[WHITE]) };
    this.ghost = {};
    for (const c of [BLACK, WHITE]) {
      this.fly[c].castShadow = true; this.fly[c].visible = false; sc.add(this.fly[c]);
      const gm = this.mat[c].clone(); gm.transparent = true; gm.opacity = 0.62; gm.depthWrite = false;
      const g = this.ghost[c] = new THREE.Mesh(this.geo, gm); g.visible = false; sc.add(g);
    }
    // 標記層：盤面一層（禁手、準星），棋子上方一層（手數、最後一手、連線）
    const layer = (y, order) => { const cv = document.createElement('canvas'); cv.width = cv.height = this.lite ? 1536 : 2048; const t = tex(cv); const m = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = order; sc.add(m); return { cv, g: cv.getContext('2d'), t, m }; };
    this.low = layer(0.012, 1); this.high = layer(H + 0.02, 5);
    // 棋罐（桑木），裡面裝滿棋子
    const prof = [[0, 0], [1.5, 0], [2.0, 0.35], [2.35, 1.1], [2.3, 1.75], [2.05, 2.15], [1.9, 2.15], [2.0, 1.7], [1.7, 1.5], [0, 1.5]].map(p => new THREE.Vector2(...p));
    const bg = new THREE.LatheGeometry(new THREE.SplineCurve(prof.slice(1, 7)).getPoints(28).concat(prof.slice(7)), 56), wood = std({ map: tex(grain(512, 256, { seed: 31, rings: 14, light: [146, 84, 44], dark: [92, 46, 22] })), roughness: 0.36, side: THREE.DoubleSide });
    this.bowls = [BLACK, WHITE].map(c => {
      const o = new THREE.Group(), b = new THREE.Mesh(bg, wood); b.castShadow = b.receiveShadow = true; o.add(b);
      const n = 46, im = new THREE.InstancedMesh(this.geo, this.mat[c], n), q = new THREE.Object3D(); im.castShadow = im.receiveShadow = true;
      for (let i = 0; i < n; i++) { const a = i * 2.39996, d = 1.62 * Math.sqrt((i + 0.5) / n); q.position.set(Math.cos(a) * d, 1.72 + (1.62 - d) * 0.16 + (i % 3) * 0.09, Math.sin(a) * d); q.rotation.set(Math.sin(i * 5) * 0.45, i, Math.cos(i * 3) * 0.45); q.updateMatrix(); im.setMatrixAt(i, q.matrix); }
      o.add(im); o.position.y = -THICK; sc.add(o); return o;
    });
  }

  // ---------- 鏡頭：讓棋盤剛好放進 #area 那一塊 ----------
  setMode(m) { this.mode = m; this.resize(); }
  resize() {
    const w = this.stage.clientWidth, h = this.stage.clientHeight; if (!w || !h) return;
    const a = this.area.getBoundingClientRect(), cam = this.cam, el = (this.mode === 'top' ? 86 : 52) * Math.PI / 180;
    if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.r.setSize(w, h); }
    cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix();
    const dir = new THREE.Vector3(0, Math.sin(el), Math.cos(el)), e = SIZE / 2, v = new THREE.Vector3(); let lo = 10, hi = 260, box;
    const measure = d => {
      cam.position.copy(dir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); box = [9, -9, 9, -9];
      for (const x of [-e, e]) for (const z of [-e, e]) for (const y of this.mode === 'top' ? [0] : [0, -THICK]) { v.set(x, y, z).project(cam); box[0] = Math.min(box[0], v.x); box[1] = Math.max(box[1], v.x); box[2] = Math.min(box[2], v.y); box[3] = Math.max(box[3], v.y); }
      return (box[1] - box[0]) * w / 2 <= a.width && (box[3] - box[2]) * h / 2 <= a.height;
    };
    for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; measure(m) ? (hi = m) : (lo = m); }
    measure(hi);
    const cx = (box[0] + box[1] + 2) / 4 * w, cy = (2 - box[2] - box[3]) / 4 * h;   // 棋盤目前在畫面上的中心
    cam.setViewOffset(w, h, cx - (a.left + a.width / 2), cy - (a.top + a.height / 2), w, h);
    // 棋罐放在名牌下方的空位；手機橫放位置小，只留黑子那一罐
    const [bb, bw] = this.bowls; bb.position.set(-SIZE / 2 - 3, -THICK, 6); bw.position.set(-SIZE / 2 - 3, -THICK, 0.9); bw.visible = h > 560; bb.visible = w > h;
    cam.updateMatrixWorld(true); this.dirty = true;
  }

  // ---------- 棋子 ----------
  setStones(history) {
    for (const t of this.tweens) t.res(false); this.tweens.clear();
    this.fly[BLACK].visible = this.fly[WHITE].visible = false; this.map = {}; this.inst[BLACK].count = this.inst[WHITE].count = 0;
    for (const h of history) this.fix(h);
    this.dirty = true;
  }
  matrix(s, y = H / 2) { const o = this.o3 || (this.o3 = new THREE.Object3D()); const j = k => ((Math.sin(s * k) * 9999) % 1) * 0.022; o.position.set(X(s) + j(12.9), y, Z(s) + j(78.2)); o.rotation.set(0, s * 2.4, 0); o.updateMatrix(); return o; }
  fix({ sq, by }) { const m = this.inst[by]; this.map[sq] = [m, m.count]; m.setMatrixAt(m.count++, this.matrix(sq).matrix); m.instanceMatrix.needsUpdate = true; }
  drop(rec, { fast, onLand } = {}) {
    this.setGhost(null); const f = this.fly[rec.by], to = this.matrix(rec.sq); f.position.copy(to.position); f.rotation.copy(to.rotation); f.visible = true;
    return this.tween(calm() ? 1 : fast ? 110 : 210, k => { const e = 1 - k * k; f.position.y = H / 2 + 2.6 * e; f.rotation.x = 0.35 * e; }).then(ok => { if (!ok) return false; f.visible = false; this.fix(rec); this.dirty = true; onLand && onLand(); return true; });
  }
  tween(ms, fn) { return new Promise(res => { const t = { t0: null, ms, fn, res }; this.tweens.add(t); }); }
  // 五子連珠：由頭到尾一顆一顆亮起來，再拉出一條線
  async winLine(line, onLink) {
    const me = this.winId = {}; this.line = [];
    for (let i = 0; i < line.length; i++) {
      this.line.push(line[i]); this.paint(this.last || {}); onLink && onLink(i); const at = this.map[line[i]];
      if (!await this.tween(calm() ? 1 : 170, k => { if (at) { at[0].setMatrixAt(at[1], this.matrix(line[i], H / 2 + Math.sin(k * Math.PI) * 0.5).matrix); at[0].instanceMatrix.needsUpdate = true; } })) return;
      if (me !== this.winId) return;
    }
    await this.tween(calm() ? 1 : 420, k => { this.lineK = k; this.paint(this.last || {}); });
  }
  clearWin() { this.winId = null; this.line = null; this.lineK = 0; }

  // ---------- 標記 ----------
  setGhost(s, c, firm) {
    this.ghost[BLACK].visible = this.ghost[WHITE].visible = false; this.gs = s == null ? null : { s, c, firm };
    if (s != null) { const g = this.ghost[c]; g.position.set(X(s), H / 2, Z(s)); g.visible = true; }
    this.paint(this.last || {});
  }
  paint(o) {
    this.last = o; const u = this.high.cv.width / SIZE, P = s => [(X(s) + SIZE / 2) * u, (Z(s) + SIZE / 2) * u];
    const L = this.low.g, G = this.high.g; for (const y of [this.low, this.high]) y.g.clearRect(0, 0, y.cv.width, y.cv.width);
    L.lineCap = G.lineCap = 'round';
    if (o.mine) { const w = this.low.cv.width; L.strokeStyle = '#f0a500'; L.lineWidth = 0.22 * u; L.strokeRect(0.11 * u, 0.11 * u, w - 0.22 * u, w - 0.22 * u); }   // 輪到你：棋盤最外圈亮金邊
    for (const f of o.forbid || []) { const [x, y] = P(f), k = 0.17 * u; L.strokeStyle = '#c22a1b'; L.lineWidth = 0.085 * u; L.beginPath(); L.moveTo(x - k, y - k); L.lineTo(x + k, y + k); L.moveTo(x + k, y - k); L.lineTo(x - k, y + k); L.stroke(); }
    if (o.hint != null) { const [x, y] = P(o.hint); L.fillStyle = 'rgba(28,110,140,.28)'; L.strokeStyle = '#12617f'; L.lineWidth = 0.07 * u; L.beginPath(); L.arc(x, y, 0.4 * u, 0, 7); L.fill(); L.stroke(); }
    if (this.gs && this.gs.firm) {   // 手機預覽：十字準星，手指擋住也知道對準哪一點
      const [x, y] = P(this.gs.s), a = 1.3 * u, b = (SIZE - 1.3) * u; L.strokeStyle = 'rgba(194,42,27,.75)'; L.lineWidth = 0.055 * u; L.beginPath(); L.moveTo(a, y); L.lineTo(b, y); L.moveTo(x, a); L.lineTo(x, b); L.stroke();
    }
    const hs = o.history || [], last = hs[hs.length - 1];
    if (o.numbers) {
      G.textAlign = 'center'; G.textBaseline = 'middle';
      for (const h of hs) { const [x, y] = P(h.sq); G.font = `700 ${(h.n > 99 ? 0.34 : 0.42) * u}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; G.fillStyle = h === last ? '#e0402c' : h.by === BLACK ? '#f3eee0' : '#17181b'; G.fillText(h.n, x, y + 0.02 * u); }
    } else if (last && !this.line) { const [x, y] = P(last.sq); G.fillStyle = '#d8361f'; G.beginPath(); G.arc(x, y, 0.125 * u, 0, 7); G.fill(); }
    if (this.line) {
      G.strokeStyle = '#ffc83d'; G.lineWidth = 0.085 * u; for (const s of this.line) { const [x, y] = P(s); G.beginPath(); G.arc(x, y, 0.37 * u, 0, 7); G.stroke(); }
      if (this.lineK) { const a = P(this.line[0]), b = P(this.line[this.line.length - 1]); G.strokeStyle = 'rgba(224,64,44,.92)'; G.lineWidth = 0.11 * u; G.beginPath(); G.moveTo(...a); G.lineTo(a[0] + (b[0] - a[0]) * this.lineK, a[1] + (b[1] - a[1]) * this.lineK); G.stroke(); }
    }
    this.low.t.needsUpdate = this.high.t.needsUpdate = true; this.dirty = true;
  }

  // ---------- 點棋盤 ----------
  pick(e) {
    const b = this.stage.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    const ray = this.ray || (this.ray = new THREE.Raycaster()); ray.setFromCamera(v, this.cam); const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3()); if (!p) return null;
    const c = Math.round(p.x + HALF), r = Math.round(p.z + HALF); return Math.abs(p.x) > HALF + 0.6 || Math.abs(p.z) > HALF + 0.6 ? null : Math.min(N - 1, Math.max(0, r)) * N + Math.min(N - 1, Math.max(0, c));
  }
  input() {
    const el = this.r.domElement; let down = null; el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { if (e.button || !e.isPrimary) return; down = { s: this.pick(e) }; if (e.pointerType !== 'mouse' && this.onHover) this.onHover(down.s, 'press', down); });
    el.addEventListener('pointermove', e => { if (!e.isPrimary || !this.onHover) return; if (e.pointerType === 'mouse') this.onHover(this.pick(e), 'hover'); else if (down) { const s = this.pick(e); if (s !== down.s) { down.s = s; down.moved = true; this.onHover(s, 'press', down); } } });
    el.addEventListener('pointerup', e => { if (!down || !e.isPrimary) return; down = null; const s = this.pick(e); if (s != null && this.onPoint) this.onPoint(s); else if (this.onHover) this.onHover(null, 'hover'); });
    el.addEventListener('pointercancel', () => { down = null; if (this.onHover) this.onHover(null, 'hover'); });
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && this.onHover) this.onHover(null, 'hover'); });
  }
  frame(t) {
    for (const w of [...this.tweens]) {
      if (w.t0 == null) w.t0 = t; const k = Math.min(1, (t - w.t0) / w.ms); w.fn(k); this.dirty = true; if (k >= 1) { this.tweens.delete(w); w.res(true); }
    }
    if (this.dirty && !this.lost) { this.dirty = false; this.r.render(this.sc, this.cam); }
  }
}
