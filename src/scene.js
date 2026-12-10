// 3D 場景：Q 版士兵棋子在戰場上走動、攻擊、歡呼、倒下，以及每一種棋子專屬的特效
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CELLS, CAMP, HQ, NAMES, localToCell, LOCAL_CAMP_IDX } from './rules.js';
import { CX, TOP, BW, BD, COLOR_HEX, FONT, cellPos, canvas, tex, easeIn, easeOut, easeInOut } from './geom.js';
import { Battlefield } from './battlefield.js';
import { Unit, loadModels, kindOf, bubbleTexture, ghostTexture } from './units.js';
export { COLOR_HEX, cellPos };
void NAMES; void CAMP; void HQ; void BD;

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
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    container.appendChild(r.domElement);
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    r.domElement.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.scene.traverse(o => { const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; for (const m of ms) { for (const k of ['map', 'alphaMap']) if (m[k]) m[k].needsUpdate = true; m.needsUpdate = true; } });
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.flushTweens(); });

    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color('#9ccbe8');
    sc.fog = new THREE.Fog('#9ccbe8', 32, 75);
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
    sc.add(new THREE.HemisphereLight('#e8f4ff', '#4a6a2a', 1.1));
    const sun = this.sun = new THREE.DirectionalLight('#fff1d6', 2.4);
    sun.position.set(7, 18, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 }); sun.shadow.bias = -0.0006;
    sc.add(sun);
    this.flash = new THREE.PointLight('#ffaa55', 0, 14, 2); this.flash.position.set(0, 2, 0); sc.add(this.flash);

    this.pieces = new Map(); this.tweens = []; this.parts = []; this.fxObjs = [];
    this.marks = {}; this.viewer = 0; this.models = null;

    // 選取、可走位置、上一步的標示
    this.markGroup = new THREE.Group(); sc.add(this.markGroup);
    this.disc = new THREE.CircleGeometry(0.22, 32);
    this.ringGeo = new THREE.RingGeometry(0.42, 0.52, 40);
    this.matTarget = new THREE.MeshBasicMaterial({ color: '#46e07a', transparent: true, opacity: 0.85, depthWrite: false });
    this.matAttack = new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: 0.9, depthWrite: false });
    this.matSel = new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
    this.matLast = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false });
    this.sprites = { soft: spriteTexture('soft'), star: spriteTexture('star'), chunk: spriteTexture('chunk'), leaf: spriteTexture('leaf'), smoke: spriteTexture('smoke') };

    const ctl = this.controls = new OrbitControls(this.camera, r.domElement);
    ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.minDistance = 6; ctl.maxDistance = 34; ctl.maxPolarAngle = 1.35; ctl.minPolarAngle = 0.05;
    this.setViewer(0, true);
    this.resize(); window.addEventListener('resize', () => this.resize());
    // 畫面容器尺寸一變就調整（Safari 有時樣式還沒套用就先建立畫面，只靠視窗 resize 會卡在 150 像素高）
    if (window.ResizeObserver) { let k0 = ''; new ResizeObserver(() => { const k = this.container.clientWidth + 'x' + this.container.clientHeight; if (k !== k0) { k0 = k; this.resize(); } }).observe(this.container); }

    // 載入模型、搭戰場
    this.ready = loadModels('models/', p => { if (this.onProgress) this.onProgress(p); }).then(m => {
      this.models = m;
      this.field = new Battlefield(sc, m); this.field.fx = this; this.field.onSound = s => { if (this.onAmbient) this.onAmbient(s); };
      if (this.v) { const keep = this.preview; this.preview = this.pendingPreview; this.sync(this.v); this.preview = keep; }
    });

    // 點選格子
    this.onCellClick = null; this.onCellHold = null;
    // 點到哪一格：比較「每個人物身體中心」和「每一格地面中心」在螢幕上的位置，取最接近的
    // （人物站著會互相遮住，單純射線容易點到前面那個）
    const cellFromEvent = e => {
      const rect = r.domElement.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const scr = v => { v.project(this.camera); return [(v.x + 1) / 2 * rect.width, (1 - v.y) / 2 * rect.height, v.z]; };
      let best = -1, bd = Infinity;
      const unitAt = new Map(); for (const u of this.pieces.values()) if (u.root.visible && u.cell >= 0) unitAt.set(u.cell, u);
      for (let i = 0; i < CELLS; i++) {
        const g = cellPos(i); const [gx, gy] = scr(g.clone());
        let d = Math.hypot(gx - mx, gy - my);
        const u = unitAt.get(i);
        if (u) { const b = cellPos(i); b.y += u.height * 0.5; const [bx, by] = scr(b); d = Math.min(d, Math.hypot(bx - mx, by - my) * 0.9); }
        if (d < bd) { bd = d; best = i; }
      }
      // 太遠（點到棋盤外）就不算
      const a = scr(cellPos(0).clone()), b2 = scr(cellPos(1).clone());
      const cellPx = Math.max(24, Math.hypot(a[0] - b2[0], a[1] - b2[1]));
      return bd < cellPx * 0.75 ? best : -1;
    };
    let down = null, holdT = null, drag = null;
    const ptrs = new Set();
    // 拖曳用：滑鼠位置投到棋盤平面
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP);
    const groundAt = e => {
      const rect = r.domElement.getBoundingClientRect();
      ndc.set((e.clientX - rect.left) / rect.width * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, this.camera); const v = new THREE.Vector3();
      return ray.ray.intersectPlane(plane, v) ? v : null;
    };
    const nearCell = v => { let best = -1, bd = Math.min(CX, 1.3) * 0.62; for (let i = 0; i < CELLS; i++) { const p = cellPos(i); const d = Math.hypot(p.x - v.x, p.z - v.z); if (d < bd) { bd = d; best = i; } } return best; };
    const dropRing = this.dropRing = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.58, 40), new THREE.MeshBasicMaterial({ color: '#4cff7a', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    dropRing.rotation.x = -Math.PI / 2; dropRing.visible = false; dropRing.renderOrder = 9; this.scene.add(dropRing);
    const endDrag = ok => {
      const dg = drag; drag = null; dropRing.visible = false;
      if (!this.inBattle) this.controls.enabled = true;
      if (!dg) return;
      const u = dg.u;
      if (ok && dg.over >= 0 && this.onDrop) {
        u.setState('idle');
        if (this.onDrop(dg.from, dg.over)) { this.dragged = { u, from: dg.from, to: dg.over }; return; }
      }
      // 放到不能走的地方：走回原位
      const P0 = u.root.position.clone();
      this.tween(220, k => { u.root.position.lerpVectors(P0, dg.home, easeOut(k)); }, () => { u.root.position.copy(dg.home); u.setState(this.selUnit === u ? 'wave' : 'idle'); });
      if (this.onDragCancel) this.onDragCancel(dg.from);
    };
    r.domElement.addEventListener('pointerdown', e => {
      ptrs.add(e.pointerId);
      if (ptrs.size > 1) { clearTimeout(holdT); down = null; if (drag) endDrag(false); else if (!this.inBattle) this.controls.enabled = true; return; }   // 兩指縮放
      down = { x: e.clientX, y: e.clientY, t: Date.now(), id: e.pointerId, dragCell: -1 };
      // 按在自己可以走的棋上：先關掉轉視角，準備拖
      if (!this.inBattle && this.onDragCheck) { const c = cellFromEvent(e); if (c >= 0 && this.onDragCheck(c)) { down.dragCell = c; this.controls.enabled = false; } }
      clearTimeout(holdT);
      holdT = setTimeout(() => { if (down && !drag && this.onCellHold) { const c = cellFromEvent(e); if (c >= 0) { down.held = true; this.onCellHold(c, e); } } }, 550);
    });
    r.domElement.addEventListener('pointermove', e => {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) clearTimeout(holdT);
      if (!down || e.pointerId !== down.id || down.dragCell < 0) return;
      if (!drag) {
        if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 9) return;
        const targets = this.onDragStart ? this.onDragStart(down.dragCell) : null;
        const u = this.pieceAtCell(down.dragCell);   // 布陣時選起來會重畫棋子，要在之後才拿
        if (!targets || !u) { down.dragCell = -1; this.controls.enabled = true; return; }
        drag = { u, from: down.dragCell, home: u.root.position.clone(), targets: new Set(targets), over: -1, last: u.root.position.clone() };
        u.setState('run', { speed: 1.3 });
        try { r.domElement.setPointerCapture(e.pointerId); } catch { /* 不支援 */ }
      }
      const v = groundAt(e); if (!v) return;
      v.x = Math.max(-BW / 2, Math.min(BW / 2, v.x)); v.z = Math.max(-BD / 2, Math.min(BD / 2, v.z));
      const u = drag.u;
      const dx = v.x - drag.last.x, dz = v.z - drag.last.z;
      if (dx * dx + dz * dz > 0.0004) { u.face(Math.atan2(dx, dz)); drag.last.copy(v); }
      u.root.position.set(v.x, TOP + 0.22, v.z);
      const c = nearCell(v);
      drag.over = c >= 0 && drag.targets.has(c) ? c : -1;
      dropRing.visible = drag.over >= 0;
      if (drag.over >= 0) { const p = cellPos(drag.over); dropRing.position.set(p.x, TOP + 0.04, p.z); }
    });
    const up = e => {
      ptrs.delete(e.pointerId);
      clearTimeout(holdT);
      if (drag) { if (down && e.pointerId === down.id) { down = null; endDrag(e.type === 'pointerup'); } return; }
      if (down && down.dragCell >= 0 && !this.inBattle) this.controls.enabled = true;
      if (e.type === 'pointercancel') { down = null; return; }
      if (!down || down.held) { down = null; return; }
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
      if (moved > 8 || e.button === 2) return;
      if (this.inBattle) { this.skipBattle(); return; }
      const c = cellFromEvent(e); if (c >= 0 && this.onCellClick) this.onCellClick(c);
    };
    r.domElement.addEventListener('pointerup', up);
    r.domElement.addEventListener('pointercancel', up);
    r.domElement.addEventListener('contextmenu', e => { e.preventDefault(); const c = cellFromEvent(e); if (c >= 0 && this.onCellHold) this.onCellHold(c, e); });

    this.clock = new THREE.Clock(); this.lastFrame = 0;
    // 畫面順暢度：自動偵測，太卡就一級一級降低畫質（2 高、1 中、0 省電），並記住這台裝置的等級
    this.tier = 2; this.fpsN = 0; this.fpsT = 0; this.warm = performance.now() + 4000; this.frameNo = 0;
    try { const t = +localStorage.getItem('ac_tier'); if (t === 0 || t === 1) this.setTier(t, false); } catch { /* 無法存取 */ }
    const loop = t => {
      requestAnimationFrame(loop);
      if (this.tier === 0 && t - this.lastFrame < 31) return;   // 省電：每秒最多 30 張
      const gap = t - this.lastFrame; this.lastFrame = t; this.frame();
      // 每 3 秒看一次平均幀率（背景分頁、剛開始載入時不算）
      if (document.hidden || t < this.warm || gap > 500) { this.fpsN = 0; this.fpsT = 0; return; }
      this.fpsN++; this.fpsT += gap;
      if (this.fpsT > 3000) { const fps = this.fpsN * 1000 / this.fpsT; this.fpsN = 0; this.fpsT = 0; this.lastFps = fps; if (fps < (this.tier === 0 ? 0 : 40) && this.tier > 0) this.setTier(this.tier - 1, true); }
    };
    requestAnimationFrame(loop);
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
    this.camera.updateProjectionMatrix(); 
    // 視窗大小變了就重新對準（使用者自己轉過視角就不動）
    if (this.controls && !this.tweens.length) { const { pos, tgt } = this.fitCamera(this.viewer); this.camera.position.copy(pos); this.controls.target.copy(tgt); this.controls.update(); }
  }
  setLowPower(on) { this.setTier(on ? 0 : 2, false); try { localStorage.removeItem('ac_tier'); } catch { /* 無法存取 */ } }
  // 畫質等級：2 高（陰影、高解析）、1 中（關陰影、解析度 1 倍）、0 省電（再降解析度、每秒 30 張、待機動作放慢更新）
  setTier(t, auto) {
    this.tier = t; this.lowPower = t === 0;
    const dpr = Math.min(window.devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(t === 2 ? dpr : t === 1 ? Math.min(dpr, 1) : Math.min(dpr, 0.8));
    this.renderer.shadowMap.enabled = t === 2;
    this.scene && this.scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => { m.needsUpdate = true; }); } });
    if (auto) { try { localStorage.setItem('ac_tier', String(t)); } catch { /* 無法存取 */ } console.info('畫面較慢，自動降低畫質到等級', t); }
    this.warm = performance.now() + 3000;
    this.resize();
  }

  // ---------- 棋子 ----------
  faceViewer() { return this.viewer === 1 ? Math.PI : 0; }
  makeUnit(key, w) {
    const u = new Unit(this.models || {}, { key, color: w.color, type: w.type, kind: w.kind });
    this.scene.add(u.root); return u;
  }
  removeUnit(u) { this.scene.remove(u.root); if (this.selUnit === u) this.selUnit = null; }
  placeUnit(u, cell) { const v = cellPos(cell); u.root.position.set(v.x, TOP, v.z); u.root.scale.setScalar(1); u.root.visible = true; u.face(this.faceViewer()); u.cell = cell; }
  // 把畫面對齊到某個狀態（不播動畫）
  sync(v, viewer) {
    this.v = v;
    if (viewer != null && viewer !== this.viewer) this.setViewer(viewer, false);
    if (!this.models) { this.pendingPreview = this.preview; return; }
    const want = new Map();
    if (v.phase === 'setup') {
      for (const s of [0, 1]) {
        const l = v.setups[s];
        const pl = Array.isArray(l) ? l : this.preview && this.preview[s] ? this.preview[s] : l === true ? new Array(30).fill(-1) : null;
        if (pl) pl.forEach((t, idx) => { if (LOCAL_CAMP_IDX.has(idx)) return; if (t == null || (t < 0 && Array.isArray(l))) return; want.set(`S${s}-${idx}`, { cell: localToCell(s, Math.floor(idx / 5) + 1, idx % 5), color: s, type: t, kind: kindOf(t, false) }); });
      }
    } else {
      v.pieces.forEach((p, id) => { if (p.at >= 0) { const down = v.mode === 'flip' && !p.up; want.set('P' + id, { cell: p.at, color: down ? -1 : p.c, type: down ? -1 : p.t, kind: kindOf(p.t, down) }); } });
    }
    for (const [k, u] of this.pieces) { const w = want.get(k); if (!w || w.color !== u.color || w.type !== u.type || w.kind !== u.kind) { this.removeUnit(u); this.pieces.delete(k); } }
    for (const [k, w] of want) {
      let u = this.pieces.get(k);
      if (!u) { u = this.makeUnit(k, w); this.pieces.set(k, u); }
      if (u.state !== 'idle' && u.state !== 'wave') u.setState('idle');
      this.placeUnit(u, w.cell);
    }
    this.drawMarks();
  }
  pieceAtCell(cell) { for (const u of this.pieces.values()) if (u.cell === cell && u.root.visible) return u; return null; }
  // 某格在螢幕上的位置（測試用）
  screenOf(cell, lift = 0) { const v = cellPos(cell); v.y += lift; v.project(this.camera); const r = this.renderer.domElement.getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }

  // ---------- 標示 ----------
  setHighlights({ sel = -1, targets = [], last = null, swap = -1 } = {}) { this.hl = { sel, targets, last, swap }; this.drawMarks(); }
  setMarks(m) { this.marks = m || {}; this.drawMarks(); }
  drawMarks() {
    const g = this.markGroup; while (g.children.length) g.remove(g.children[0]);
    const hl = this.hl || {};
    const flatAt = (cell, geo, mat, y = 0.006) => { const v = cellPos(cell); const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(v.x, TOP + y, v.z); g.add(m); return m; };
    if (hl.last) for (const c of [hl.last.from, hl.last.to]) if (c >= 0) flatAt(c, this.disc, this.matLast, 0.02).scale.setScalar(2.2);
    if (hl.sel >= 0) { const m = flatAt(hl.sel, this.ringGeo, this.matSel, 0.03); this.selRing = m; } else this.selRing = null;
    // 選到的士兵揮手
    const su = hl.sel >= 0 ? this.pieceAtCell(hl.sel) : null;
    if (this.selUnit && this.selUnit !== su && this.selUnit.state === 'wave') this.selUnit.setState('idle');
    if (su && su.state === 'idle') su.setState('wave');
    this.selUnit = su;
    if (hl.swap >= 0) { flatAt(hl.swap, this.ringGeo, this.matSel, 0.03); }
    for (const t of hl.targets || []) {
      flatAt(t.to, t.atk ? this.ringGeo : this.disc, t.atk ? this.matAttack : this.matTarget, 0.035);
    }
    // 自己對敵棋的猜測標記
    for (const [id, label] of Object.entries(this.marks)) {
      const u = this.pieces.get('P' + id); if (!u || !label) continue;
      const sp = this.labelSprite(label); const v = u.root.position; sp.position.set(v.x, v.y + u.height + 0.25, v.z); g.add(sp);
    }
    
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
    if (this.skipping) { try { fn(1); } catch { /* 略過 */ } if (done) done(); return Promise.resolve(); }
    return new Promise(res => { this.tweens.push({ t0: performance.now(), ms, fn, done: () => { if (done) done(); res(); } });  });
  }
  flushTweens() { const ts = this.tweens; this.tweens = []; for (const t of ts) { try { t.fn(1); } catch { /* 略過 */ } t.done(); } this.clearParticles(); }
  wait(ms) {
    if (document.hidden || this.skipping) return Promise.resolve();
    const W = this.waits || (this.waits = new Set());
    return new Promise(r => { const o = { r }; o.t = setTimeout(() => { W.delete(o); r(); }, ms); W.add(o); });
  }
  // 頭上冒出對話泡泡
  bubble(u, text, ms = 900, bg = '#ffffff', fg = '#222') {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(text, bg, fg), depthTest: false, transparent: true }));
    sp.renderOrder = 12; const p = u.root.position;
    sp.position.set(p.x, p.y + u.height + 0.55, p.z); this.scene.add(sp);
    this.tween(ms, k => { const s = k < 0.15 ? easeOut(k / 0.15) : k > 0.85 ? 1 - (k - 0.85) / 0.15 : 1; sp.scale.set(0.62 * s, 0.54 * s, 1); sp.position.y = p.y + u.height + 0.55 + k * 0.1; }, () => this.scene.remove(sp));
  }
  // 沿著路線走（公路慢慢走、鐵路小跑步）
  async walkPath(u, cells, rail) {
    const speed = rail ? 3.0 : 1.35;   // 每秒幾單位
    u.setState(rail ? 'run' : 'walk');
    for (let k = 1; k < cells.length; k++) {
      const A = cellPos(cells[k - 1]), B = cellPos(cells[k]);
      u.face(Math.atan2(B.x - A.x, B.z - A.z));
      if (this.onStep) this.onStep(rail, k === 1);
      const ms = A.distanceTo(B) / speed * 1000;
      await this.tween(ms, e => { u.root.position.set(A.x + (B.x - A.x) * e, TOP, A.z + (B.z - A.z) * e); });
      u.cell = cells[k];
    }
  }
  moveTo(u, B, ms, state = 'walk') {
    const A = u.root.position.clone(); u.setState(state); u.face(Math.atan2(B.x - A.x, B.z - A.z));
    return this.tween(ms, e => { u.root.position.lerpVectors(A, B, easeInOut(e)); u.root.position.y = TOP; });
  }
  // 倒下：播死亡動作、被打飛、冒出小幽靈飄走
  async ko(u, from, { blast = false, charred = false } = {}) {
    if (!u) return;
    if (charred) u.root.traverse(o => { if (o.isMesh && o !== u.hit) { const ch = m => { const n = m.clone(); n.color = new THREE.Color('#2a2420'); n.emissive = new THREE.Color('#000'); n.map = null; return n; }; o.material = Array.isArray(o.material) ? o.material.map(ch) : ch(o.material); } });
    u.setState('die');
    const P0 = u.root.position.clone();
    const away = P0.clone().sub(from).setY(0); if (away.lengthSq() < 1e-4) away.set(0, 0, 1); away.normalize();
    const spin = (Math.random() < 0.5 ? -1 : 1) * (blast ? 9 : 2.5);
    this.dizzy(u);
    await this.tween(blast ? 950 : 700, k => {
      const h = blast ? Math.sin(k * Math.PI) * 2.4 : Math.sin(k * Math.PI) * 0.35;
      u.root.position.set(P0.x + away.x * k * (blast ? 1.6 : 0.45), TOP + h, P0.z + away.z * k * (blast ? 1.6 : 0.45));
      if (blast) { u.root.rotation.x = k * spin; u.root.rotation.z = k * spin * 0.5; }
      if (u.kind !== 'soldier' && u.kind !== 'engineer') { u.root.rotation.z = k * 1.4; }
    });
    // 小幽靈
    const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: ghostTexture(), transparent: true, depthTest: false })); g.renderOrder = 11;
    const gp = u.root.position.clone(); g.position.set(gp.x, TOP + 0.5, gp.z); this.scene.add(g);
    this.tween(1500, k => { g.position.y = TOP + 0.5 + k * 1.8; g.position.x = gp.x + Math.sin(k * 9) * 0.15; g.scale.set(0.5, 0.62, 1); g.material.opacity = k < 0.7 ? 1 : (1 - k) / 0.3; }, () => this.scene.remove(g));
    await this.tween(450, k => { u.root.scale.setScalar(Math.max(0.001, 1 - k)); });
    u.root.visible = false;
  }
  dizzy(u) {
    const grp = new THREE.Group(); const mat = new THREE.SpriteMaterial({ map: this.sprites.star, color: '#ffd23a', depthTest: false, transparent: true });
    for (let k = 0; k < 3; k++) { const s = new THREE.Sprite(mat); s.scale.setScalar(0.16); s.renderOrder = 11; grp.add(s); }
    this.scene.add(grp);
    this.tween(1300, k => { const p = u.root.position; grp.position.set(p.x, p.y + u.height * 0.9 + 0.1, p.z); grp.children.forEach((s, i) => { const a = k * 14 + i * 2.1; s.position.set(Math.cos(a) * 0.25, Math.sin(k * 20 + i) * 0.03, Math.sin(a) * 0.25); }); mat.opacity = k > 0.8 ? (1 - k) / 0.2 : 1; }, () => this.scene.remove(grp));
  }
  async cheer(u, text = '耶！') {
    if (!u) return;
    this.bubble(u, text, 1300, '#fff6c2', '#c25a00');
    u.face(this.faceViewer()); u.setState('cheer');
    this.burst(u.root.position.clone().setY(TOP + u.height + 0.2), { n: 18, color: ['#ffd23a', '#ff7ab0', '#7ad0ff'], speed: 1.6, life: 800, size: 0.12, up: 1.5, gravity: -3, sprite: 'star' });
    await this.wait(1150);
    u.setState('idle');
  }
  // 播放一個事件；from 是舊狀態（畫面目前的樣子），to 是新狀態。fast：直接跳到結果
  async play(ev, from, to, fast, hooks = {}) {
    if (!ev || fast || document.hidden || !this.models || window.__fastAnim) { this.dragged = null; this.sync(to); return; }
    if (ev.kind === 'move' || ev.kind === 'attack') {
      const u = this.pieces.get('P' + ev.id);
      if (!u) { this.sync(to); return; }
      if (this.selUnit === u) this.selUnit = null;
      const path = ev.path && ev.path.length ? ev.path : [ev.from, ev.to];
      const rail = path.length > 2;
      const walk = ev.kind === 'attack' ? path.slice(0, -1) : path;
      const dg = this.dragged; this.dragged = null;
      if (dg && dg.u === u && dg.to === ev.to) {
        // 玩家拖著走的：棋子已經在目的地附近，不用再走一遍
        if (ev.kind === 'move') { await this.moveTo(u, cellPos(ev.to), 200, 'walk'); u.cell = ev.to; u.setState('idle'); this.sync(to); return; }
        const pre = walk[walk.length - 1]; await this.moveTo(u, cellPos(pre), 240, 'run'); u.cell = pre;
      } else if (walk.length > 1) await this.walkPath(u, walk, rail);
      if (ev.kind === 'move') { u.setState('idle'); await this.tween(160, k => u.face(u.root.rotation.y * (1 - k) + this.faceViewer() * k)); this.sync(to); return; }
      await this.fight(ev, u, from, to, hooks);
    } else if (ev.kind === 'flip') {
      const u = this.pieces.get('P' + ev.id); const np = to.pieces[ev.id];
      if (u && np) {
        u.setState('attack'); if (hooks.onFlip) hooks.onFlip();
        await this.wait(380);
        // 木箱飛走，棋子跳出來
        const P = u.root.position.clone(); const spin = Math.random() < 0.5 ? -1 : 1;
        this.burst(P.clone().setY(TOP + 0.4), { n: 22, color: ['#c79a5a', '#8a5a2e', '#ffe9a8'], speed: 2.4, life: 700, size: 0.14, up: 2, gravity: -8, sprite: 'chunk' });
        this.tween(500, k => { u.root.position.set(P.x + spin * k * 0.8, TOP + Math.sin(k * Math.PI) * 1.2, P.z); u.root.rotation.z = spin * k * 3; u.root.scale.setScalar(1 - k * 0.8); }, () => { u.root.visible = false; });
        const nu = this.makeUnit('tmp', { color: np.c, type: np.t, kind: kindOf(np.t, false) });
        this.placeUnit(nu, ev.at); nu.root.scale.setScalar(0.01);
        await this.tween(420, k => { nu.root.scale.setScalar(Math.max(0.01, easeOut(k) * (1 + Math.sin(k * Math.PI) * 0.25))); nu.root.position.y = TOP + Math.sin(k * Math.PI) * 0.5; nu.root.rotation.y = this.faceViewer() + (1 - k) * Math.PI * 2; });
        this.burst(P.clone().setY(TOP + 0.6), { n: 16, color: [COLOR_HEX[np.c], '#ffffff', '#ffd23a'], speed: 1.8, life: 700, size: 0.13, up: 1.2, gravity: -3, sprite: 'star' });
        this.bubble(nu, np.t >= 0 ? NAMES[np.t] : '?', 900, COLOR_HEX[np.c], '#fff');
        await this.wait(650);
        this.removeUnit(nu);
      }
    }
    this.sync(to);
  }
  // 交戰（簡短版）：走近、驚嘆號、出手、特效、勝者歡呼、敗者倒下
  async fightShort(ev, u, from, to, hooks) {
    const d = this.pieces.get('P' + ev.did);
    const aT = to.pieces[ev.id].t, dT = to.pieces[ev.did].t, r = ev.res;
    const A = u.root.position.clone(), B = cellPos(ev.to);
    const meet = A.clone().lerp(B, 0.42);
    if (d) d.face(Math.atan2(A.x - B.x, A.z - B.z));
    if (hooks.onCharge) hooks.onCharge();
    await this.moveTo(u, meet, 420, 'run');
    u.setState('idle'); u.face(Math.atan2(B.x - A.x, B.z - A.z));
    this.bubble(u, '！', 700, '#ffef6a'); if (d) this.bubble(d, d.kind === 'mine' || d.kind === 'flag' ? '？' : '！', 700, '#ffef6a');
    if (d && d.kind === 'mine') d.setState('alert');
    await this.wait(520);
    const bomb = aT === 2 || dT === 2, mineBoom = dT === 1 && r === 'D', dig = dT === 1 && r === 'A';
    // 出手
    if (u.kind === 'bomb') {
      u.setState('attack'); const P0 = u.root.position.clone();
      await this.tween(380, k => { u.root.position.set(P0.x + (B.x - P0.x) * k * 0.9, TOP + Math.sin(k * Math.PI) * 0.8, P0.z + (B.z - P0.z) * k * 0.9); });
    } else if (dig) {
      for (let k = 0; k < 2; k++) { u.setState('attack'); await this.wait(330); this.fx(3, 'atk', B); if (hooks.onDig) hooks.onDig(); await this.wait(250); }
    } else {
      const dur = u.setState('attack');
      await this.wait(Math.min(450, dur * 450));
    }
    const mid = A.clone().lerp(B, 0.7);
    if (!dig) this.fx(aT, 'atk', bomb || mineBoom ? B : mid);
    if (hooks.onImpact) hooks.onImpact();
    if (d && r === 'A' && !bomb && !dig) d.setState('hit');
    if (d && r === 'D' && !mineBoom && !bomb) { u.setState('hit'); if (d.kind === 'soldier' || d.kind === 'engineer') d.setState('attack'); }
    await this.wait(bomb || mineBoom ? 380 : 260);
    if (hooks.onResult) hooks.onResult();
    // 結果
    const jobs = [];
    if (r === 'T') {
      if (dT >= 0 || bomb) this.fx(dT, 'die', B);
      jobs.push(this.ko(u, B, { blast: bomb, charred: bomb }), this.ko(d, A, { blast: bomb, charred: bomb }));
      if (!bomb) { this.bubble(u, '嗚～', 1000, '#dfe8ff'); if (d) this.bubble(d, '嗚～', 1000, '#dfe8ff'); }
    } else if (r === 'A' || r === 'F') {
      this.fx(dT, 'die', B);
      if (d) this.bubble(d, dig ? '被挖了' : '嗚～', 900, '#dfe8ff');
      jobs.push(this.ko(d, A, { blast: false }).then(async () => { await this.moveTo(u, B, 420, 'walk'); u.setState('idle'); await this.cheer(u, r === 'F' ? '奪旗！' : dig ? '挖到了！' : '耶！'); }));
      if (r === 'F') this.fx(0, 'die', B);
    } else {
      this.fx(aT, 'die', mid);
      this.bubble(u, mineBoom ? '哇啊！' : '嗚～', 900, '#dfe8ff');
      jobs.push(this.ko(u, B, { blast: mineBoom, charred: mineBoom }));
      if (d) jobs.push((async () => { await this.wait(350); await this.cheer(d, d.kind === 'mine' ? '嘿嘿' : '擋下！'); })());
    }
    await Promise.all(jobs);
    await this.wait(r === 'F' ? 900 : 150);
  }

  // ===================== 戰爭演出（完整版） =====================
  // 交戰的長短、血量的起伏只用亂數決定，不看階級：暗棋時看不出雙方差多少
  async fight(ev, u, from, to, hooks) {
    if (this.battleStyle === 'short') return this.fightShort(ev, u, from, to, hooks);
    const d = this.pieces.get('P' + ev.did);
    this.inBattle = true; this.skipping = false;
    const cam = this.cinemaIn(u.root.position.clone().lerp(cellPos(ev.to), 0.5), cellPos(ev.to).sub(u.root.position));
    try { await this.battle(ev, u, d, from, to, hooks); }
    finally {
      this.skipping = false; this.inBattle = false;
      this.hideTitle(); this.clearBars();
      await this.cinemaOut(cam);
    }
  }
  skipBattle() {
    if (!this.inBattle || this.skipping) return;
    this.skipping = true; this.flushTweens();
    // 正在等的計時也一起提前結束
    if (this.waits) { for (const o of this.waits) { clearTimeout(o.t); o.r(); } this.waits.clear(); }
  }
  // 鏡頭拉近到戰場（保留原本的方向，只拉近、壓低一點）
  cinemaIn(M, line) {
    if (this.cinematic === false || this.skipping) return null;
    const saved = { pos: this.camera.position.clone(), tgt: this.controls.target.clone() };
    this.controls.enabled = false;
    const tgt = new THREE.Vector3(M.x, TOP + 0.35, M.z);
    const sp = new THREE.Spherical().setFromVector3(saved.pos.clone().sub(saved.tgt));
    const tall = this.camera.aspect < 0.8;
    // 從側面拍：雙方一左一右（取離目前視角較近的那一側，再往原本的方向偏一點，不會太平）
    let th = sp.theta;
    if (line && line.lengthSq() > 1e-4) {
      const base = Math.atan2(line.x, line.z), wrap = x => Math.atan2(Math.sin(x), Math.cos(x));
      const p1 = base + Math.PI / 2, p2 = base - Math.PI / 2;
      const side = Math.abs(wrap(p1 - th)) < Math.abs(wrap(p2 - th)) ? p1 : p2;
      th = th + wrap(side - th) * 0.72;
    }
    const end = new THREE.Spherical(Math.min(sp.radius, tall ? 7.5 : 6.2), Math.min(1.12, sp.phi + 0.22), th);
    const P1 = new THREE.Vector3().setFromSpherical(end).add(tgt);
    const P0 = saved.pos.clone(), T0 = saved.tgt.clone();
    this.tween(650, k => { const e = easeInOut(k); this.camera.position.lerpVectors(P0, P1, e); this.controls.target.lerpVectors(T0, tgt, e); this.camera.lookAt(this.controls.target); });
    return saved;
  }
  async cinemaOut(saved) {
    if (!saved) { this.controls.enabled = true; return; }
    const P0 = this.camera.position.clone(), T0 = this.controls.target.clone();
    await this.tween(550, k => { const e = easeInOut(k); this.camera.position.lerpVectors(P0, saved.pos, e); this.controls.target.lerpVectors(T0, saved.tgt, e); this.camera.lookAt(this.controls.target); });
    this.controls.enabled = true; this.controls.update();
  }
  // 畫面中央的大字（交戰！、同歸於盡！）
  showTitle(text, color = '#c8322b', sub = '') {
    this.hideTitle();
    if (this.skipping) return;
    const el = document.createElement('div'); el.className = 'battle-title'; el.style.setProperty('--c', color);
    el.innerHTML = `<b></b>${sub ? '<small></small>' : ''}`;
    el.querySelector('b').textContent = text; if (sub) el.querySelector('small').textContent = sub;
    document.body.appendChild(el); this.titleEl = el;
    clearTimeout(this.titleT); this.titleT = setTimeout(() => this.hideTitle(), 1500);
  }
  hideTitle() { if (this.titleEl) { const el = this.titleEl; this.titleEl = null; el.classList.add('out'); setTimeout(() => el.remove(), 300); } }
  // 頭上的血條
  makeBar(u) {
    const [cv, ctx] = canvas(128, 22); const t = tex(cv);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); sp.renderOrder = 13; sp.scale.set(0.6, 0.105, 1);
    const bar = { u, sp, cv, ctx, t, hp: 100, shown: 100, col: COLOR_HEX[u.color] || '#888' };
    this.scene.add(sp); (this.bars = this.bars || []).push(bar); this.drawBar(bar);
    return bar;
  }
  drawBar(b) {
    const { ctx } = b; ctx.clearRect(0, 0, 128, 22);
    ctx.fillStyle = 'rgba(20,14,8,.85)'; if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(0, 0, 128, 22, 8); ctx.fill(); } else ctx.fillRect(0, 0, 128, 22);
    const w = 120 * Math.max(0, b.shown) / 100;
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(4, 4, 120 * Math.max(0, b.ghost ?? b.shown) / 100, 14);
    ctx.fillStyle = b.shown > 50 ? '#3ccf5a' : b.shown > 25 ? '#ffc21a' : '#ff3b2f'; ctx.fillRect(4, 4, w, 14);
    ctx.fillStyle = b.col; ctx.fillRect(4, 4, 6, 14);
    b.t.needsUpdate = true;
  }
  barFollow() {
    for (const b of this.bars || []) { const p = b.u.root.position; b.sp.position.set(p.x, p.y + b.u.height + 0.62, p.z); }
  }
  setHp(b, hp) {
    if (!b) return;
    const from = b.shown; b.hp = Math.max(0, hp); b.ghost = from;
    this.tween(260, k => { b.shown = from + (b.hp - from) * easeOut(k); this.drawBar(b); }, () => { setTimeout(() => { b.ghost = undefined; this.drawBar(b); }, 250); });
  }
  clearBars() { for (const b of this.bars || []) { this.scene.remove(b.sp); b.t.dispose(); b.sp.material.dispose(); } this.bars = []; }
  // 飄出來的傷害數字
  floatText(P, text, color = '#ff3b2f') {
    if (this.skipping) return;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTexture(text, color, '#fff'), depthTest: false, transparent: true })); sp.renderOrder = 14;
    sp.position.set(P.x, P.y, P.z); this.scene.add(sp);
    const dx = (Math.random() - 0.5) * 0.4;
    this.tween(800, k => { sp.position.set(P.x + dx * k, P.y + k * 0.7, P.z); const s = k < 0.15 ? easeOut(k / 0.15) * 1.2 : 1.2 - (k - 0.15) * 0.3; sp.scale.set(0.42 * s, 0.36 * s, 1); sp.material.opacity = k > 0.7 ? (1 - k) / 0.3 : 1; }, () => this.scene.remove(sp));
  }
  // 槍口位置（臉朝的方向前方、胸口高度）
  muzzle(u) { const p = u.root.position, a = u.root.rotation.y; return new THREE.Vector3(p.x + Math.sin(a) * 0.32, p.y + 0.5, p.z + Math.cos(a) * 0.32); }
  chest(u) { const p = u.root.position; return new THREE.Vector3(p.x, p.y + 0.45, p.z); }
  facePair(a, b) {
    const A = a.root.position, B = b.root.position;
    a.face(Math.atan2(B.x - A.x, B.z - A.z)); b.face(Math.atan2(A.x - B.x, A.z - B.z));
  }
  // 開火：槍口火光、子彈曳光、打中冒火花或被閃開
  async shoot(sh, tg, { hit = true, dodge = false, bar, dmg = 0, hooks, heavy = false }) {
    sh.setState('attack');
    await this.wait(80);
    const M = this.muzzle(sh), C = this.chest(tg);
    if (dodge) C.y += 0.55;
    const dir = C.clone().sub(M); const len = dir.length(); dir.normalize();
    const shots = heavy ? 3 : 2;
    for (let k = 0; k < shots; k++) {
      setTimeout(() => {
        if (this.skipping) return;
        this.burst(M, { n: 8, color: ['#fff6b0', '#ffb020'], speed: 1.4, life: 160, size: 0.12, gravity: 0, sprite: 'soft', additive: true });
        this.streak(M, dir, '#ffe066', len, 170);
      }, k * 110);
    }
    if (hooks.onShot) hooks.onShot(heavy);
    if (dodge) { tg.setState('duck'); this.bubble(tg, '閃！', 600, '#e8f6ff', '#1a5a8a'); }
    await this.wait(140 + shots * 50);
    if (hit) {
      this.burst(C, { n: 18, color: ['#ffd23a', '#ff7a1a', '#ffffff'], speed: 2.4, life: 380, size: 0.12, up: 1, gravity: -6, sprite: 'star' });
      tg.setState('hit'); if (hooks.onHit) hooks.onHit();
      if (bar && dmg) { this.setHp(bar, bar.hp - dmg); this.floatText(C.clone().setY(C.y + 0.5), '-' + dmg); }
    }
    await this.wait(230);
    if (sh.state === 'attack') sh.setState('idle');
    if (tg.state === 'hit' || tg.state === 'duck') tg.setState('idle');
  }
  // 近身肉搏：兩人衝到中間互毆，火花四濺
  async melee(u, d, mid, hooks) {
    const A = u.root.position.clone(), B = d.root.position.clone();
    const dir = B.clone().sub(A).setY(0).normalize();
    const pu = mid.clone().addScaledVector(dir, -0.24), pd = mid.clone().addScaledVector(dir, 0.24);
    await Promise.all([this.moveTo(u, pu, 260, 'run'), this.moveTo(d, pd, 260, 'run')]);
    this.facePair(u, d);
    if (hooks.onCharge) hooks.onCharge();
    for (let k = 0; k < 2; k++) {
      u.setState('attack'); d.setState('attack');
      await this.wait(200);
      const P = mid.clone().setY(TOP + 0.55);
      this.burst(P, { n: 30, color: ['#ffffff', '#ffd23a', '#ff8a1a'], speed: 3.6, life: 450, size: 0.13, up: 1.2, gravity: -8, sprite: 'star' });
      this.ring(P, '#ffd23a', 1.2, 320); this.flashLight(P, '#ffe9a0', 20, 220); this.shake(0.08, 220);
      if (hooks.onClash) hooks.onClash();
      if (k === 0) this.bubble(Math.random() < 0.5 ? u : d, '鏘！', 520, '#fff6c2', '#7a4a00');
      await this.wait(260);
    }
    // 互相彈開
    await Promise.all([this.moveTo(u, A.clone().lerp(pu, 0.35), 260, 'walk'), this.moveTo(d, B.clone().lerp(pd, 0.35), 260, 'walk')]);
    this.facePair(u, d); u.setState('idle'); d.setState('idle');
  }
  async battle(ev, u, d, from, to, hooks) {
    const aT = to.pieces[ev.id].t, dT = to.pieces[ev.did].t, r = ev.res;
    // 只用事件序號當亂數種子：同一步在每台電腦演出一樣，而且和階級無關
    let sd = ((ev.n || 1) * 2654435761 + (ev.id + 7) * 40503 + (ev.did + 3) * 9973) >>> 0;
    const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const A0 = u.root.position.clone(), B = cellPos(ev.to);
    const fighter = x => x && (x.kind === 'soldier' || x.kind === 'engineer');
    const bomb = aT === 2 || dT === 2, mineBoom = dT === 1 && r === 'D', dig = dT === 1 && r === 'A';
    const fallback = () => this.fightShort(ev, u, from, to, hooks);
    if (!d) return fallback();

    // ---- 炸彈：衝過去、倒數、轟！ ----
    if (bomb && r === 'T') return this.bombBattle(u, d, aT === 2, A0, B, hooks, rnd);
    // ---- 踩到地雷 ----
    if (mineBoom) return this.mineBattle(u, d, A0, B, hooks);
    // ---- 工兵排雷 ----
    if (dig) return this.digBattle(u, d, A0, B, hooks);
    // ---- 奪旗 ----
    if (r === 'F' || d.kind === 'flag') return this.flagBattle(u, d, A0, B, hooks, r);
    if (!fighter(u) || !fighter(d)) return fallback();

    // ---- 一般兩軍交戰 ----
    this.showTitle('⚔️ 交戰！', '#c8322b', this.skipping ? '' : '點畫面可以跳過');
    if (hooks.onCharge) hooks.onCharge();
    const ua = A0.clone().lerp(B, 0.16), db = A0.clone().lerp(B, 0.86);
    this.bubble(u, '衝啊！', 700, '#fff6c2', '#c25a00');
    await Promise.all([this.moveTo(u, ua, 480, 'run'), (async () => { await this.wait(150); this.bubble(d, '迎戰！', 650, '#fff6c2', '#c25a00'); await this.moveTo(d, db, 330, 'run'); })()]);
    this.facePair(u, d); u.setState('idle'); d.setState('idle');
    const bu = this.makeBar(u), bd = this.makeBar(d); this.barFollow();
    const follow = setInterval(() => this.barFollow(), 30);
    try {
      // 誰輸誰贏決定血量的終點；贏的人最後剩多少血是亂數
      const lose = r === 'A' ? bd : r === 'D' ? bu : null;
      const floorOf = b => (r === 'T' ? 14 : b === lose ? 14 : 22 + Math.round(rnd() * 30));
      const fu = floorOf(bu), fd = floorOf(bd);
      const hitFor = (b, f) => { const room = b.hp - f; if (room <= 0) return 0; return Math.max(4, Math.min(room, Math.round(8 + rnd() * 22))); };
      // 互相開火 2～3 輪
      const volleys = 1 + (rnd() < 0.55 ? 1 : 0);
      let atkFirst = true;
      for (let k = 0; k < volleys; k++) {
        const [sh, tg, tb, tf] = atkFirst ? [u, d, bd, fd] : [d, u, bu, fu];
        const dodge = rnd() < 0.3; const dmg = dodge ? 0 : hitFor(tb, tf);
        await this.shoot(sh, tg, { hit: !dodge && dmg > 0, dodge, bar: tb, dmg, hooks, heavy: k === volleys - 1 });
        // 回擊
        const dodge2 = rnd() < 0.3; const dmg2 = dodge2 ? 0 : hitFor(atkFirst ? bu : bd, atkFirst ? fu : fd);
        await this.shoot(tg, sh, { hit: !dodge2 && dmg2 > 0, dodge: dodge2, bar: atkFirst ? bu : bd, dmg: dmg2, hooks });
        atkFirst = rnd() < 0.6;
      }
      // 近身肉搏
      const mid = u.root.position.clone().lerp(d.root.position, 0.5);
      await this.melee(u, d, mid, hooks);
      this.setHp(bu, Math.max(fu, bu.hp - hitFor(bu, fu))); this.setHp(bd, Math.max(fd, bd.hp - hitFor(bd, fd)));
      await this.wait(150);
      // 決勝的一擊
      const P = mid.clone();
      if (r === 'T') {
        this.bubble(u, '拚了！', 700, '#ffe0e0', '#a01010'); this.bubble(d, '拚了！', 700, '#ffe0e0', '#a01010');
        await Promise.all([this.moveTo(u, P.clone().lerp(u.root.position, 0.4), 200, 'run'), this.moveTo(d, P.clone().lerp(d.root.position, 0.4), 200, 'run')]);
        u.setState('attack'); d.setState('attack'); await this.wait(220);
        this.fx(aT, 'atk', P); this.fx(dT, 'atk', P);
        if (hooks.onImpact) hooks.onImpact();
        this.flashLight(P, '#ffffff', 90, 600); this.shake(0.3, 600); this.ring(P, '#ff5a2a', 3, 700);
        this.setHp(bu, 0); this.setHp(bd, 0);
        await this.wait(250);
        this.showTitle('💥 同歸於盡！', '#7a1a1a');
        if (hooks.onResult) hooks.onResult();
        this.bubble(u, '嗚～', 1000, '#dfe8ff'); this.bubble(d, '嗚～', 1000, '#dfe8ff');
        await Promise.all([this.ko(u, P, { blast: true }), this.ko(d, P, { blast: true })]);
        await this.wait(250);
        return;
      }
      const [win, los, winT, losB] = r === 'A' ? [u, d, aT, bd] : [d, u, dT, bu];
      // 勝者衝上去給最後一擊（帶自己階級的特效）
      this.bubble(win, '看招！', 650, '#fff6c2', '#c25a00');
      const L = los.root.position.clone();
      const strike = L.clone().lerp(win.root.position, 0.45);
      await this.moveTo(win, strike, 260, 'run'); win.face(Math.atan2(L.x - strike.x, L.z - strike.z));
      win.setState('attack'); await this.wait(250);
      this.fx(winT, 'atk', L);
      if (hooks.onImpact) hooks.onImpact();
      los.setState('hit'); this.setHp(losB, 0); this.floatText(this.chest(los).setY(TOP + 1.2), '擊倒！', '#a01010');
      await this.wait(220);
      if (hooks.onResult) hooks.onResult();
      this.fx(los === d ? dT : aT, 'die', L);
      this.bubble(los, '嗚～', 900, '#dfe8ff');
      const down = this.ko(los, strike, { blast: false });
      await this.wait(450); clearInterval(follow); this.clearBars();
      await this.moveTo(win, B, 380, 'walk');
      this.cheer(win, win === u ? '勝利！' : '擋下了！');
      await down; await this.wait(450);
    } finally { clearInterval(follow); }
  }
  // 炸彈：一路衝過去，對方開槍打不倒，倒數後一起炸飛
  async bombBattle(u, d, atkIsBomb, A0, B, hooks, rnd) {
    this.showTitle('💣 炸彈來了！', '#b5420e', this.skipping ? '' : '點畫面可以跳過');
    const bombU = atkIsBomb ? u : d, other = atkIsBomb ? d : u;
    if (hooks.onCharge) hooks.onCharge();
    if (atkIsBomb) {
      await this.moveTo(u, A0.clone().lerp(B, 0.35), 500, 'run');
      this.facePair(u, d);
      if (d.kind === 'soldier' || d.kind === 'engineer') {
        this.bubble(d, '開火！', 600, '#ffe0e0', '#a01010');
        for (let k = 0; k < 2; k++) { await this.shoot(d, u, { hit: true, hooks }); this.bubble(u, '鏗！', 420, '#eeeeee', '#333'); }
        this.bubble(d, '打不倒？！', 800, '#dfe8ff');
      }
    } else {
      await this.moveTo(u, A0.clone().lerp(B, 0.4), 480, 'run'); this.facePair(u, d);
      if (u.kind === 'soldier' || u.kind === 'engineer') { await this.shoot(u, d, { hit: true, hooks }); this.bubble(d, '嘿嘿…', 700, '#fff6c2', '#7a4a00'); }
    }
    bombU.setState('attack');
    for (const t of ['3', '2', '1']) { this.bubble(bombU, t, 420, '#ff3b2f', '#fff'); if (hooks.onTick) hooks.onTick(); await this.wait(430); }
    if (other.kind === 'soldier' || other.kind === 'engineer') { this.bubble(other, '快跑啊！', 700, '#ffe0e0', '#a01010'); other.setState('run'); }
    const O = other.root.position.clone();
    const P0 = bombU.root.position.clone();
    await this.tween(320, k => { bombU.root.position.set(P0.x + (O.x - P0.x) * k, TOP + Math.sin(k * Math.PI) * 0.9, P0.z + (O.z - P0.z) * k); });
    this.fx(2, 'atk', O);
    if (hooks.onImpact) hooks.onImpact();
    this.flashLight(O, '#ffb347', 140, 900); this.shake(0.5, 900);
    this.showTitle('💥 同歸於盡！', '#7a1a1a');
    await this.wait(200);
    if (hooks.onResult) hooks.onResult();
    await Promise.all([this.ko(u, O, { blast: true, charred: true }), this.ko(d, O, { blast: true, charred: true })]);
    this.burst(O.clone().setY(TOP + 0.3), { n: 30, color: ['#333', '#555', '#222'], speed: 0.8, life: 2000, size: 0.8, up: 0.8, gravity: 0.6, sprite: 'smoke' });
    await this.wait(300);
  }
  // 地雷：小心前進、喀一聲、轟
  async mineBattle(u, d, A0, B, hooks) {
    this.showTitle('⚠️ 雷區！', '#8a5a00');
    u.setState('walk', { speed: 0.6 }); this.bubble(u, '這裡怪怪的…', 900, '#ffffff');
    const P0 = u.root.position.clone(), P1 = A0.clone().lerp(B, 0.82);
    u.face(Math.atan2(B.x - P0.x, B.z - P0.z));
    await this.tween(1000, k => { u.root.position.lerpVectors(P0, P1, k); u.root.position.y = TOP; });
    u.setState('idle'); d.setState('attack');
    this.bubble(u, '喀！', 500, '#ffef6a'); if (hooks.onTick) hooks.onTick();
    await this.wait(520);
    this.bubble(u, '糟了…', 600, '#dfe8ff');
    await this.wait(420);
    this.fx(1, 'atk', B);
    if (hooks.onImpact) hooks.onImpact();
    this.flashLight(B, '#ffb347', 120, 800); this.shake(0.45, 800);
    this.showTitle('💥 踩到地雷！', '#7a1a1a');
    await this.wait(200);
    if (hooks.onResult) hooks.onResult();
    await this.ko(u, B, { blast: true, charred: true });
    await this.cheer(d, '嘿嘿');
  }
  // 工兵排雷：蹲下、挖三下、拆除成功
  async digBattle(u, d, A0, B, hooks) {
    this.showTitle('⛏️ 排雷中…', '#2d6a4e');
    await this.moveTo(u, A0.clone().lerp(B, 0.6), 600, 'walk');
    u.face(Math.atan2(B.x - A0.x, B.z - A0.z));
    this.bubble(u, '小心…', 700, '#ffffff');
    d.setState('attack');
    for (let k = 0; k < 3; k++) {
      u.setState(k % 2 ? 'attack' : 'duck'); await this.wait(330);
      this.fx(3, 'atk', B); if (hooks.onDig) hooks.onDig();
      await this.wait(300);
    }
    if (hooks.onImpact) hooks.onImpact();
    this.bubble(d, '被拆了', 800, '#dfe8ff');
    this.showTitle('✅ 排雷成功！', '#2d6a4e');
    if (hooks.onResult) hooks.onResult();
    await this.ko(d, A0, { blast: false });
    await this.moveTo(u, B, 380, 'walk');
    await this.cheer(u, '拆掉了！');
  }
  // 奪旗：衝進大本營、拔旗、歡呼
  async flagBattle(u, d, A0, B, hooks, r) {
    this.showTitle('🚩 攻進大本營！', '#c8322b');
    if (hooks.onCharge) hooks.onCharge();
    await this.moveTo(u, A0.clone().lerp(B, 0.55), 520, 'run');
    u.face(Math.atan2(B.x - A0.x, B.z - A0.z));
    if (u.kind === 'soldier' || u.kind === 'engineer') await this.shoot(u, d, { hit: true, hooks, heavy: true });
    else { u.setState('attack'); await this.wait(400); }
    this.fx(0, 'die', B);
    if (hooks.onImpact) hooks.onImpact();
    if (hooks.onResult) hooks.onResult();
    await this.ko(d, A0, { blast: false });
    await this.moveTo(u, B, 400, 'run');
    if (r === 'F') this.showTitle('🚩 奪旗！', '#c8322b');
    await this.cheer(u, r === 'F' ? '奪旗！' : '耶！');
    await this.wait(600);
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
    // 棋子動作：正在走、打、歡呼的每張都更新；站著待機的輪流更新（省一半以上的計算，看起來一樣）
    this.frameNo++;
    const skip = this.tier === 2 ? 2 : 3;
    let k = 0;
    for (const u of this.pieces.values()) {
      if (!u.root.visible) continue;
      u.pend = (u.pend || 0) + dt;
      const busy = u.state !== 'idle';
      if (busy || (k++ + this.frameNo) % skip === 0) { u.update(u.pend); u.pend = 0; }
    }
    if (this.field) this.field.update(dt);
    if (this.selRing) this.selRing.material.opacity = 0.65 + Math.sin(now * 0.008) * 0.3;
    this.controls.update();
    if (this.lost) return;
    let off = null;
    if (this.shakeUntil && now < this.shakeUntil) {
      const k = (this.shakeUntil - now) / this.shakeMs;
      off = new THREE.Vector3((Math.random() - 0.5) * this.shakeAmp * k, (Math.random() - 0.5) * this.shakeAmp * k, 0);
      this.camera.position.add(off);
    }
    this.renderer.render(this.scene, this.camera);
    if (off) this.camera.position.sub(off);
  }
}
