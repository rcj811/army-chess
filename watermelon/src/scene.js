// 西瓜棋 3D 場景：切半的大西瓜當棋盤、Q 版瓜子棋子、農田布景
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { POINTS, EDGES, R_SMALL, R_CENTER, N, pointId } from './rules.js';
import { makeSeed, makeShell, animateSeed, walkPose, restPose, setMine, isEnemy, setFace } from './seeds.js';
import { loadFarmModels, buildFarm } from './farm.js';

export const S = 4.2;      // 棋盤座標 → 世界座標
export const TOP = 2.4;    // 西瓜切面的高度
const RB = 5.25;           // 西瓜半徑
const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;

export const toWorld = (x, y, h = TOP) => new THREE.Vector3(x * S, h, -y * S);

// 兩點之間沿線的路徑（大圓、小圓弧、中央小圓是弧線，十字是直線）
function edgeBetween(a, b) { return EDGES.find(e => (e.a === a && e.b === b) || (e.a === b && e.b === a)); }
function arcCenter(e) {
  if (e.kind === 'big' || e.kind === 'ring') return { cx: 0, cy: 0 };
  if (e.kind === 'small') {
    const pa = POINTS[e.a], pb = POINTS[e.b];
    const inner = pa.name[0] === 'I' ? pa : pb; // 小圓的圓心是同方向的外點
    const o = POINTS[pointId('O' + inner.name[1])];
    return { cx: o.x, cy: o.y };
  }
  return null;
}
export function pathPoints(a, b, n = 16) {
  const e = edgeBetween(a, b); const pa = POINTS[a], pb = POINTS[b];
  const c = e && arcCenter(e);
  const out = [];
  if (!c) { for (let i = 0; i <= n; i++) { const k = i / n; out.push([pa.x + (pb.x - pa.x) * k, pa.y + (pb.y - pa.y) * k]); } return out; }
  const r = Math.hypot(pa.x - c.cx, pa.y - c.cy);
  const a0 = Math.atan2(pa.y - c.cy, pa.x - c.cx); let a1 = Math.atan2(pb.y - c.cy, pb.x - c.cx);
  let d = a1 - a0; d = Math.atan2(Math.sin(d), Math.cos(d));
  for (let i = 0; i <= n; i++) { const t = a0 + d * i / n; out.push([c.cx + Math.cos(t) * r, c.cy + Math.sin(t) * r]); }
  return out;
}

// ===== 西瓜切面貼圖（紅果肉、白瓜皮、綠外皮、棋盤線） =====
function boardTexture() {
  const W = 2048, cv = document.createElement('canvas'); cv.width = cv.height = W;
  const g = cv.getContext('2d'); const k = W / 2 / RB; const C = W / 2;
  const P = (x, y) => [C + x * S * k, C - y * S * k];
  // 外皮 → 白皮 → 果肉
  g.fillStyle = '#2f7d32'; g.beginPath(); g.arc(C, C, RB * k, 0, 7); g.fill();
  const rind = g.createRadialGradient(C, C, 4.55 * k, C, C, 5.1 * k); rind.addColorStop(0, '#f6f3c8'); rind.addColorStop(0.6, '#d8ecb0'); rind.addColorStop(1, '#8cc56a');
  g.fillStyle = rind; g.beginPath(); g.arc(C, C, 5.08 * k, 0, 7); g.fill();
  const flesh = g.createRadialGradient(C, C, 0, C, C, 4.75 * k); flesh.addColorStop(0, '#ff5a66'); flesh.addColorStop(0.75, '#f03c4d'); flesh.addColorStop(0.93, '#ff6f7c'); flesh.addColorStop(1, '#ffc2b5');
  g.fillStyle = flesh; g.beginPath(); g.arc(C, C, 4.75 * k, 0, 7); g.fill();
  // 果肉纖維與小亮點
  for (let i = 0; i < 2600; i++) {
    const a = Math.random() * 7, r = Math.sqrt(Math.random()) * 4.6 * k;
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.10)' : 'rgba(170,10,30,.10)';
    g.beginPath(); g.ellipse(C + Math.cos(a) * r, C + Math.sin(a) * r, 2 + Math.random() * 6, 1 + Math.random() * 2, a, 0, 7); g.fill();
  }
  for (let i = 0; i < 40; i++) { // 放射狀纖維
    const a = i / 40 * Math.PI * 2; g.strokeStyle = 'rgba(255,220,220,.10)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(C + Math.cos(a) * 0.5 * k, C + Math.sin(a) * 0.5 * k); g.lineTo(C + Math.cos(a) * 4.5 * k, C + Math.sin(a) * 4.5 * k); g.stroke();
  }
  // 棋盤線：先畫深色陰影再畫奶油色的線
  const drawLines = (color, width, off) => {
    g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
    for (const e of EDGES) {
      const pts = pathPoints(e.a, e.b, 24);
      g.beginPath(); pts.forEach(([x, y], i) => { const [px, py] = P(x, y); i ? g.lineTo(px + off, py + off) : g.moveTo(px + off, py + off); }); g.stroke();
    }
  };
  drawLines('rgba(120,0,20,.45)', 22, 5);
  drawLines('#fff6e0', 16, 0);
  // 點位：凹下去的小圓
  for (const p of POINTS) {
    const [px, py] = P(p.x, p.y);
    g.fillStyle = 'rgba(120,0,20,.45)'; g.beginPath(); g.arc(px + 4, py + 4, 44, 0, 7); g.fill();
    const gr = g.createRadialGradient(px - 10, py - 10, 4, px, py, 42); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(1, '#ffd9c6');
    g.fillStyle = gr; g.beginPath(); g.arc(px, py, 40, 0, 7); g.fill();
    g.strokeStyle = '#e8a08f'; g.lineWidth = 4; g.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// 西瓜外皮的條紋
function rindTexture() {
  const w = 1024, h = 256, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#5fae4a'; g.fillRect(0, 0, w, h);
  const n = 16;
  for (let i = 0; i < n; i++) {
    const x0 = i / n * w;
    g.fillStyle = '#1f5f26'; g.beginPath();
    g.moveTo(x0, 0);
    for (let y = 0; y <= h; y += 8) g.lineTo(x0 + Math.sin(y * 0.09 + i) * 7 + Math.sin(y * 0.031 + i * 2) * 5, y);
    for (let y = h; y >= 0; y -= 8) g.lineTo(x0 + 26 + Math.sin(y * 0.07 + i * 3) * 8, y);
    g.fill();
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.07})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}

export class Scene3D {
  constructor(el, { base = 'models/', onProgress } = {}) {
    this.el = el;
    this.seeds = new Array(N).fill(null);
    this.tweens = [];
    this.onPoint = null;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    el.appendChild(r.domElement);
    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color(0x9fd8ff);
    sc.fog = new THREE.Fog(0x9fd8ff, 60, 130);
    const cam = this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
    cam.position.set(0, 17.5, 7.5);
    const ctl = this.controls = new OrbitControls(cam, r.domElement);
    ctl.target.set(0, TOP, 0.5); ctl.enableDamping = true; ctl.dampingFactor = 0.08;
    ctl.minDistance = 8; ctl.maxDistance = 42; ctl.maxPolarAngle = Math.PI * 0.44; ctl.minPolarAngle = 0.12;
    ctl.enablePan = false; ctl.enableRotate = false; // 畫面固定不能轉、不能拖，只能用滾輪／雙指縮放遠近
    ctl.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_PAN };
    // 光
    sc.add(new THREE.HemisphereLight(0xdff3ff, 0x6a8f4a, 1.1));
    const sun = this.sun = new THREE.DirectionalLight(0xfff3d6, 2.2);
    sun.position.set(-14, 26, 12); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 80 });
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    sc.add(sun);
    this.buildMelon();
    this.buildMarkers();
    this.buildBowls();
    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2();
    this.bindInput();
    this.resize(); addEventListener('resize', () => this.resize());
    // 畫面容器尺寸一變就調整（Safari 有時樣式還沒套用就先建立畫面，只靠視窗 resize 會卡在 150 像素高）
    if (window.ResizeObserver) { let k0 = ''; new ResizeObserver(() => { const k = this.el.clientWidth + 'x' + this.el.clientHeight; if (k !== k0) { k0 = k; this.resize(); } }).observe(this.el); }
    this.clock = new THREE.Clock();
    this.ready = loadFarmModels(base, onProgress).then(m => { this.farm = buildFarm(sc, m); }).catch(e => console.warn(e));
    r.setAnimationLoop(() => this.frame());
  }

  resize() {
    const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight;
    this.renderer.setSize(w, h); this.camera.aspect = w / h;
    // 直立手機：拉遠一點才看得到整顆西瓜
    const portrait = w < h * 0.9;
    this.camera.fov = portrait ? 50 : 42;
    this.camera.updateProjectionMatrix();
    const k = portrait ? Math.min(1.7, 0.92 / Math.max(0.45, w / h)) : 1;
    if (k !== this.camK) {
      // 直立手機：鏡頭拉遠，整顆西瓜才放得下
      const c = this.controls; const off = this.camera.position.clone().sub(c.target);
      off.multiplyScalar(k / (this.camK || 1)); this.camera.position.copy(c.target).add(off);
      this.camK = k; c.maxDistance = 42 * k;
    }
  }

  buildMelon() {
    const g = this.melon = new THREE.Group(); this.scene.add(g);
    // 下半顆（外皮）
    const sph = new THREE.SphereGeometry(RB, 72, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    const shell = new THREE.Mesh(sph, new THREE.MeshStandardMaterial({ map: rindTexture(), roughness: 0.35 }));
    shell.scale.y = TOP / RB; shell.position.y = TOP; shell.castShadow = true; shell.receiveShadow = true; g.add(shell);
    // 切面
    const face = new THREE.Mesh(new THREE.CircleGeometry(RB, 96), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.42, metalness: 0 }));
    face.rotation.x = -Math.PI / 2; face.position.y = TOP + 0.002; face.receiveShadow = true; g.add(face);
    this.face = face;
    // 西瓜蒂（Q 版小捲鬚），放在後面當裝飾
    const vine = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.07, 8, 24, Math.PI * 1.6), new THREE.MeshStandardMaterial({ color: 0x3f7f2a }));
    vine.position.set(-RB * 0.68, 0.6, -RB * 0.75); vine.rotation.set(0.3, 0.6, 0); g.add(vine);
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), new THREE.MeshStandardMaterial({ color: 0x4caf50 }));
    leaf.scale.set(1, 0.18, 0.6); leaf.position.set(-RB * 0.6, 0.35, -RB * 0.88); leaf.rotation.y = 0.7; leaf.castShadow = true; g.add(leaf);
  }

  buildMarkers() {
    // 每個點：可點的隱形圓盤 + 可走位置的提示圈
    this.hits = []; this.rings = [];
    const hitGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.2, 16);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const ringGeo = new THREE.RingGeometry(0.34, 0.54, 32);
    for (const p of POINTS) {
      const h = new THREE.Mesh(hitGeo, hitMat); h.position.copy(toWorld(p.x, p.y, TOP + 0.1)); h.userData.pt = p.id; this.scene.add(h); this.hits.push(h);
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x7dff6a, transparent: true, opacity: 0.9, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.copy(toWorld(p.x, p.y, TOP + 0.02)); ring.visible = false; this.scene.add(ring); this.rings.push(ring);
    }
    const mk = (color) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; this.scene.add(m); return m; };
    this.selRing = mk(0xffe14d);
    this.lastFrom = mk(0xffffff); this.lastTo = mk(0xffffff); this.lastFrom.material.opacity = 0.35; this.lastTo.material.opacity = 0.6;
    this.hintFrom = mk(0x3ec5ff); this.hintTo = mk(0x3ec5ff);
    this.dropRing = mk(0xffe14d); this.dropRing.scale.setScalar(1.25);
  }

  // 兩個西瓜皮碗，裝被吃掉的瓜子
  buildBowls() {
    this.bowls = {};
    const mkBowl = (x, z) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); this.scene.add(g);
      const outer = new THREE.Mesh(new THREE.SphereGeometry(1.25, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ map: rindTexture(), side: THREE.DoubleSide, roughness: 0.4 }));
      outer.scale.y = 0.55; outer.position.y = 0.69; outer.castShadow = true; g.add(outer);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.08, 8, 40), new THREE.MeshStandardMaterial({ color: 0xf2f0c0 }));
      rim.rotation.x = -Math.PI / 2; rim.position.y = 0.69; g.add(rim);
      const inner = new THREE.Mesh(new THREE.CircleGeometry(1.15, 32), new THREE.MeshStandardMaterial({ color: 0xff6b78 }));
      inner.rotation.x = -Math.PI / 2; inner.position.y = 0.45; g.add(inner);
      return { g, n: 0 };
    };
    // 黑方吃到的放右下、白方吃到的放左上（靠近吃子的人）
    this.bowls[1] = mkBowl(6.7, 3.4);
    this.bowls[2] = mkBowl(-6.7, -3.0);
  }
  bowlSpot(color, n) {
    const b = this.bowls[color];
    const a = n * 2.1, r = n === 0 ? 0 : 0.55;
    return new THREE.Vector3(b.g.position.x + Math.cos(a) * r, 0.5 + Math.floor(n / 4) * 0.15, b.g.position.z + Math.sin(a) * r);
  }

  // 滑鼠／手指 → 棋盤平面上的位置
  boardHit(e) {
    const rc = this.renderer.domElement.getBoundingClientRect();
    this.ptr.set((e.clientX - rc.left) / rc.width * 2 - 1, -(e.clientY - rc.top) / rc.height * 2 + 1);
    this.ray.setFromCamera(this.ptr, this.camera);
    const v = new THREE.Vector3();
    return this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP), v) ? v : null;
  }
  nearestPoint(v, max = 1.0) {
    let near = -1, bd = max;
    if (v) POINTS.forEach(p => { const d = Math.hypot(p.x * S - v.x, -p.y * S - v.z); if (d < bd) { bd = d; near = p.id; } });
    return near;
  }
  seedUnder() {
    const seedMeshes = []; this.seeds.forEach((sd, i) => { if (sd) sd.traverse(o => { if (o.isMesh) { o.userData.pt = i; seedMeshes.push(o); } }); });
    const hit = this.ray.intersectObjects(seedMeshes, false)[0];
    return hit ? hit.object.userData.pt : -1;
  }

  // 點一下選子、再點目的地；或直接按住瓜子拖到綠圈放開
  bindInput() {
    const el = this.renderer.domElement;
    let down = null, drag = null;
    const pointers = new Set();
    el.addEventListener('pointerdown', e => {
      pointers.add(e.pointerId);
      if (pointers.size > 1) { down = null; this.cancelDrag(drag); drag = null; return; } // 兩指縮放
      down = { x: e.clientX, y: e.clientY, id: e.pointerId };
      const v = this.boardHit(e);
      const near = this.nearestPoint(v, 0.7);
      let pt = this.seedUnder();
      if (pt < 0 && near >= 0 && this.seeds[near]) pt = near;
      down.pt = pt;
    });
    el.addEventListener('pointermove', e => {
      if (!down || e.pointerId !== down.id) return;
      if (!drag) {
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10 || down.pt < 0) return;
        // 開始拖：問遊戲這顆能不能拖
        if (!this.onDragStart || !this.onDragStart(down.pt)) { down.pt = -1; return; }
        const s = this.seeds[down.pt]; if (!s) return;
        drag = { from: down.pt, s, home: s.position.clone(), over: -1 };
        s.userData.busy = true; s.userData.dragging = true; s.userData.selected = false;
        try { el.setPointerCapture(e.pointerId); } catch { /* 不支援 */ }
      }
      const v = this.boardHit(e); if (!v) return;
      // 限制在西瓜上
      const r = Math.hypot(v.x, v.z); if (r > RB - 0.2) v.multiplyScalar((RB - 0.2) / r);
      drag.s.position.set(v.x, TOP, v.z);
      const over = this.nearestPoint(v, 1.0);
      drag.over = over >= 0 && this.rings[over].visible ? over : -1;
      this.dropRing.visible = drag.over >= 0;
      if (drag.over >= 0) this.dropRing.position.copy(toWorld(POINTS[drag.over].x, POINTS[drag.over].y, TOP + 0.03));
    });
    const end = e => {
      pointers.delete(e.pointerId);
      if (!down || e.pointerId !== down.id) return;
      const d0 = down; down = null;
      if (drag) {
        const dg = drag; drag = null; this.dropRing.visible = false;
        const s = dg.s; s.userData.dragging = false;
        if (dg.over >= 0 && this.onDrop && this.onDrop(dg.from, dg.over, s.position.clone())) return;
        // 放到不能走的地方：走回原位
        this.cancelDrag(dg);
        if (this.onDragCancel) this.onDragCancel(dg.from);
        return;
      }
      if (e.type === 'pointercancel' || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 10) return;
      // 一般點擊：1) 綠圈優先 2) 瓜子 3) 最近的點
      const v = this.boardHit(e);
      const near = this.nearestPoint(v, 1.0);
      if (near >= 0 && this.rings[near].visible) { if (this.onPoint) this.onPoint(near); return; }
      const sp = this.seedUnder();
      const pt = sp >= 0 ? sp : near;
      if (pt >= 0 && this.onPoint) this.onPoint(pt);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
  cancelDrag(dg) {
    if (!dg) return;
    const s = dg.s, from = s.position.clone();
    this.tween(0.25, k => { s.position.lerpVectors(from, dg.home, k); }).then(() => { s.position.copy(dg.home); s.userData.busy = false; restPose(s); });
  }

  // ===== 棋子 =====
  setBoard(board) {
    setMine(this.mineOf ? this.mineOf() : 1); // 分敵我：我方笑咪咪、敵方壞壞臉
    for (let i = 0; i < N; i++) {
      const want = board[i];
      const s = this.seeds[i];
      if (s && (!want || s.userData.color !== want || s.userData.enemy !== isEnemy(want))) { this.scene.remove(s); this.seeds[i] = null; }
      if (want && !this.seeds[i]) {
        const n = makeSeed(want); n.position.copy(toWorld(POINTS[i].x, POINTS[i].y)); this.scene.add(n); this.seeds[i] = n;
      }
    }
    this.clearBowls();
  }
  clearBowls() {
    for (const c of [1, 2]) { const b = this.bowls[c]; (b.items || []).forEach(o => this.scene.remove(o)); b.items = []; b.n = 0; }
  }
  // 悔棋後重放：碗裡放回被吃掉的子
  fillBowls(history) {
    this.clearBowls();
    for (const m of history) for (const _ of m.captured) this.dropInBowl(m.by, 3 - m.by);
  }
  dropInBowl(captor, color) {
    const b = this.bowls[captor]; const s = makeShell(color);
    s.position.copy(this.bowlSpot(captor, b.n++)); s.scale.setScalar(0.75);
    const [L, R] = s.userData.halves; L.rotation.z = 1.1; R.rotation.z = -1.1; L.position.x = 0.12; R.position.x = -0.12;
    s.rotation.y = Math.random() * 6; this.scene.add(s); b.items.push(s);
    return s;
  }

  select(pt) {
    this.seeds.forEach((s, i) => { if (s) s.userData.selected = i === pt; });
    if (pt == null) { this.selRing.visible = false; return; }
    this.selRing.visible = true; this.selRing.position.copy(toWorld(POINTS[pt].x, POINTS[pt].y, TOP + 0.025));
  }
  showTargets(list) { this.rings.forEach((r, i) => { r.visible = list.includes(i); }); }
  showLast(m) {
    for (const [mk, p] of [[this.lastFrom, m && m.from], [this.lastTo, m && m.to]]) {
      mk.visible = m != null; if (m) mk.position.copy(toWorld(POINTS[p].x, POINTS[p].y, TOP + 0.022));
    }
  }
  showHint(m) {
    for (const [mk, p] of [[this.hintFrom, m && m.from], [this.hintTo, m && m.to]]) {
      mk.visible = m != null; if (m) mk.position.copy(toWorld(POINTS[p].x, POINTS[p].y, TOP + 0.03));
    }
    this.hintT = m ? 0 : -1;
  }

  tween(dur, fn) {
    return new Promise(res => this.tweens.push({ t: 0, dur, fn, res }));
  }

  // 走一步：沿線跳兩下過去；被圍的瓜子暈頭轉向、被吐進對方的碗裡
  // 走一步：轉身面向前進方向，一步一步沿著線走過去（不用跳的）
  async animateMove(m, { fast = false, onStep, onCapture, onCrack, dropAt = null } = {}) {
    const s = this.seeds[m.from]; if (!s) return;
    this.seeds[m.from] = null; this.seeds[m.to] = s;
    const u = s.userData;
    u.selected = false; u.busy = true; u.walking = true;
    restPose(s);
    // 拖曳放開的：從放開的位置直接走到目的地
    const path = dropAt ? [dropAt.clone(), dropAt.clone().lerp(toWorld(POINTS[m.to].x, POINTS[m.to].y), 0.5), toWorld(POINTS[m.to].x, POINTS[m.to].y)]
      : pathPoints(m.from, m.to, 40).map(([x, y]) => toWorld(x, y));
    if (dropAt && path[0].distanceTo(path[2]) < 0.05) path[0].add(new THREE.Vector3(0.001, 0, 0.001));
    let len = 0; for (let i = 1; i < path.length; i++) len += path[i].distanceTo(path[i - 1]);
    const dur = fast ? Math.max(0.35, len / 6) : dropAt ? Math.max(0.3, len / 2.2) : Math.max(0.9, len / 1.7); // 慢慢走
    const steps = Math.max(2, Math.round(len / 0.32));                       // 步數跟距離成正比
    const headingAt = f => { const i = Math.min(path.length - 2, Math.floor(f)); const d = path[i + 1].clone().sub(path[i]); return Math.atan2(d.x, d.z); };
    const turn = (want, k) => { let d = want - u.face.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); u.face.rotation.y += d * k; };
    // 先轉身
    const h0 = headingAt(0);
    await this.tween(fast ? 0.1 : 0.22, (k, dt) => { turn(h0, Math.min(1, dt * 14)); u.face.rotation.x += (-0.05 - u.face.rotation.x) * Math.min(1, dt * 10); });
    let lastStep = 0;
    await this.tween(dur, (k, dt) => {
      // 起步和停下時慢一點，中間等速
      const e = k < 0.12 ? (k / 0.12) ** 2 * 0.06 : k > 0.88 ? 1 - ((1 - k) / 0.12) ** 2 * 0.06 : 0.06 + (k - 0.12) / 0.76 * 0.88;
      const f = e * (path.length - 1); const i = Math.min(path.length - 2, Math.floor(f));
      s.position.lerpVectors(path[i], path[i + 1], f - i);
      turn(headingAt(f), Math.min(1, dt * 12));
      const amt = Math.min(1, k * 8, (1 - k) * 8);
      const p = k * steps * Math.PI;
      walkPose(s, p, amt);
      const st = Math.floor(k * steps);
      if (st > lastStep) { lastStep = st; if (onStep) onStep(); }
    });
    s.position.copy(path[path.length - 1]);
    restPose(s);
    u.walking = false; u.busy = false;
    if (m.captured.length) await this.animateCapture(m, { fast, onCapture, onCrack });
  }

  // 被圍吃：暈頭轉向 → 殼「啪」裂成兩半飛進對方的碗 → 裡面的瓜仁嚇到跑出來，逃下西瓜
  async animateCapture(m, { fast, onCapture, onCrack } = {}) {
    const victims = m.captured.map(p => { const v = this.seeds[p]; this.seeds[p] = null; return v; }).filter(Boolean);
    for (const v of victims) { v.userData.busy = true; v.userData.dizzy.visible = true; v.userData.balls.visible = false; }
    if (onCapture) onCapture(victims.length);
    // 暈頭轉向
    if (!fast) await this.tween(0.75, k => { for (const v of victims) { v.userData.body.rotation.y = k * 12; v.userData.body.rotation.z = Math.sin(k * 20) * 0.25; v.userData.body.position.y = Math.abs(Math.sin(k * 9)) * 0.15; } });
    if (onCrack) onCrack();
    const b = this.bowls[m.by];
    await Promise.all(victims.map((v, i) => new Promise(r => setTimeout(r, i * 120)).then(() => this.crack(v, m.by, b, fast))));
  }

  async crack(v, captor, b, fast) {
    const at = v.position.clone();
    const yaw = v.userData.face.rotation.y;
    this.scene.remove(v);
    this.splash(at);
    // 殼裂開
    const shell = makeShell(v.userData.color); shell.position.copy(at); shell.position.y += 0.9; shell.rotation.y = yaw; this.scene.add(shell);
    const [L, R] = shell.userData.halves;
    // 瓜仁
    const kern = makeSeed(v.userData.color, { kernel: true }); kern.position.copy(at); kern.userData.busy = true; kern.userData.walking = true;
    kern.userData.face.rotation.y = yaw; kern.userData.face.rotation.x = -0.2; this.scene.add(kern);
    await this.tween(fast ? 0.15 : 0.35, k => {
      const e = Math.sin(k * Math.PI / 2);
      L.rotation.z = e * 1.1; R.rotation.z = -e * 1.1; L.position.x = e * 0.12; R.position.x = -e * 0.12;
      kern.userData.body.position.y = Math.sin(k * Math.PI) * 0.6; // 瓜仁從殼裡彈出來
    });
    // 殼飛進碗裡；瓜仁逃跑
    const to = this.bowlSpot(captor, b.n++); const from = at.clone();
    const ctrl = from.clone().lerp(to, 0.5); ctrl.y += 3.5;
    const shellFly = this.tween(fast ? 0.35 : 0.75, k => {
      const a1 = from.clone().lerp(ctrl, k), c1 = ctrl.clone().lerp(to, k); shell.position.lerpVectors(a1, c1, k);
      shell.rotation.x = k * 6; shell.scale.setScalar(1.15 * (1 - k * 0.35));
    }).then(() => { shell.rotation.set(0, Math.random() * 6, 0); (b.items = b.items || []).push(shell); });
    const run = this.runAway(kern, fast);
    await Promise.all([shellFly, run]);
  }

  // 瓜仁往最近的西瓜邊緣跑、跳下去、在草地上跑遠消失
  async runAway(kern, fast) {
    const u = kern.userData;
    const p0 = kern.position.clone();
    let dir = new THREE.Vector3(p0.x, 0, p0.z);
    if (dir.lengthSq() < 0.01) dir.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    dir.normalize();
    // 嚇一跳：左右看一下
    if (!fast) await this.tween(0.45, k => { u.face.rotation.y += Math.sin(k * 18) * 0.08; u.body.position.y = 0; });
    const head = Math.atan2(dir.x, dir.z);
    const edge = dir.clone().multiplyScalar(RB + 0.3); edge.y = TOP;
    const far = dir.clone().multiplyScalar(RB + 5); far.y = 0;
    let turnK = 0;
    const d1 = p0.distanceTo(edge);
    await this.tween(fast ? 0.3 : Math.max(0.5, d1 / 4.5), (k, dt) => {
      let d = head - u.face.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); u.face.rotation.y += d * Math.min(1, dt * 14);
      kern.position.lerpVectors(p0, edge, k);
      walkPose(kern, k * d1 * 9, 1);
    });
    // 跳下去
    const e0 = kern.position.clone();
    await this.tween(fast ? 0.25 : 0.5, k => {
      kern.position.lerpVectors(e0, far.clone().lerp(e0, 0.75), k);
      kern.position.y = TOP + Math.sin(k * Math.PI) * 0.9 - (TOP - 0.02) * k * k;
      u.body.rotation.x = k * 0.6;
    });
    u.body.rotation.x = 0;
    const g0 = kern.position.clone();
    await this.tween(fast ? 0.4 : 1.1, k => {
      kern.position.lerpVectors(g0, far, k); kern.position.y = 0;
      walkPose(kern, k * 30, 1);
      kern.scale.setScalar(Math.max(0.01, 1 - Math.max(0, k - 0.6) / 0.4));
    });
    this.scene.remove(kern);
  }

  // 西瓜汁四濺
  splash(at) {
    const geo = new THREE.SphereGeometry(0.07, 6, 5);
    const mat = new THREE.MeshStandardMaterial({ color: 0xff3348, roughness: 0.2, transparent: true });
    const ps = Array.from({ length: 22 }, () => {
      const m = new THREE.Mesh(geo, mat); m.position.copy(at); m.position.y += 0.4; this.scene.add(m);
      return { m, v: new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 4) };
    });
    this.tween(0.9, (k, dt) => {
      for (const p of ps) { p.v.y -= 12 * dt; p.m.position.addScaledVector(p.v, dt); if (p.m.position.y < TOP + 0.02) { p.m.position.y = TOP + 0.02; p.v.set(0, 0, 0); p.m.scale.set(1.6, 0.3, 1.6); } }
      mat.opacity = 1 - k * k;
    }).then(() => ps.forEach(p => this.scene.remove(p.m)));
  }

  // 獲勝：贏的瓜子一起跳、農夫歡呼、西瓜片彩帶
  celebrate(winner) {
    this.party = { winner, t: 0 };
    if (this.farm) this.farm.cheer();
    const geo = new THREE.ConeGeometry(0.16, 0.26, 3);
    const mats = [0xff4d5e, 0x5fae4a, 0xffe14d, 0xffffff].map(c => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide }));
    const bits = Array.from({ length: 90 }, (_, i) => {
      const m = new THREE.Mesh(geo, mats[i % 4]); m.position.set((Math.random() - 0.5) * 12, 12 + Math.random() * 6, (Math.random() - 0.5) * 10); this.scene.add(m);
      return { m, v: new THREE.Vector3((Math.random() - 0.5) * 1.5, -2 - Math.random() * 2, (Math.random() - 0.5) * 1.5), r: Math.random() * 6 };
    });
    this.tween(6, (k, dt) => { for (const b of bits) { b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * b.r; b.m.rotation.y += dt * b.r * 0.7; } })
      .then(() => bits.forEach(b => this.scene.remove(b.m)));
  }
  stopParty() { this.party = null; }
  nod() { if (this.farm) this.farm.nod(); }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05), t = this.clock.elapsedTime;
    this.controls.update();
    // 補間動畫
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const w = this.tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur);
      w.fn(k, dt);
      if (k >= 1) { this.tweens.splice(i, 1); w.res(); }
    }
    const cp = this.camera.position;
    for (const s of this.seeds) if (s) animateSeed(s, t, dt, cp);
    if (this.party) {
      this.party.t += dt;
      // 贏的瓜子手舉高高、原地踏步跳舞
      this.seeds.forEach((s, i) => {
        if (!s || s.userData.color !== this.party.winner || s.userData.busy) return;
        const u = s.userData; walkPose(s, t * 9 + i, 0.6);
        u.arms[0].piv.rotation.set(0, 0, -2.5 + Math.sin(t * 9 + i) * 0.35); u.arms[1].piv.rotation.set(0, 0, 2.5 - Math.sin(t * 9 + i) * 0.35);
        u.body.rotation.y = Math.sin(t * 3 + i) * 0.4; setFace(s, 'cheer');
      });
    }
    // 提示圈、可走圈閃爍
    const pulse = 0.55 + Math.sin(t * 6) * 0.35;
    this.rings.forEach(r => { if (r.visible) { r.material.opacity = pulse; r.scale.setScalar(1 + Math.sin(t * 6) * 0.08); } });
    if (this.hintFrom.visible) { this.hintFrom.material.opacity = this.hintTo.material.opacity = pulse; }
    this.selRing.rotation.z += dt * 2;
    if (this.farm) this.farm.update(t, dt);
    this.renderer.render(this.scene, this.camera);
  }

  // 視角：從黑方或白方那一側看
  viewFrom(color, animate = true) {
    const kk = this.camK || 1;
    const want = (color === 2 ? new THREE.Vector3(0, 17.5, -7.5) : new THREE.Vector3(0, 17.5, 7.5)).multiplyScalar(kk);
    const zOff = (this.camK || 1) > 1 ? -0.6 : 0.5; // 直立手機：西瓜往畫面中間移
    const tgt = new THREE.Vector3(0, TOP, color === 2 ? -zOff : zOff);
    if (!animate) { this.camera.position.copy(want); this.controls.target.copy(tgt); return; }
    const p0 = this.camera.position.clone(), t0 = this.controls.target.clone();
    // 繞著西瓜轉過去，不要穿過去
    const a0 = Math.atan2(p0.x, p0.z), a1 = Math.atan2(want.x, want.z);
    let d = a1 - a0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(Math.abs(d) - Math.PI) < 0.01) d = Math.PI;
    const r0 = Math.hypot(p0.x, p0.z), r1 = Math.hypot(want.x, want.z);
    if (r0 < 0.01) { this.camera.position.copy(want); this.controls.target.copy(tgt); return Promise.resolve(); }
    return this.tween(1.1, k => {
      const e = ease(k), a = a0 + d * e, r = r0 + (r1 - r0) * e;
      this.camera.position.set(Math.sin(a) * r, p0.y + (want.y - p0.y) * e, Math.cos(a) * r);
      this.controls.target.lerpVectors(t0, tgt, e);
    });
  }
}
