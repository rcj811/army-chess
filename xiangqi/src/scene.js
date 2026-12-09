// 象棋 3D 場景：宣紙棋盤放在紅木棋桌上，四周是水榭、湖面與遠山
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { rowOf, colOf, side, pieceName, RED, BLACK, N, R, C, K } from './rules.js';
import { boardTexture, pieceFace, bannerText, roundSeal, woodTexture, canvas, FONT } from './paint.js';
import { buildDecor } from './decor.js';

export const TOP = 1.25;                 // 棋盤表面高度
const PR = 0.465, PH = 0.3;              // 棋子半徑、厚度
const ease = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
export const toWorld = (sq, h = TOP) => new THREE.Vector3(colOf(sq) - 4, h, rowOf(sq) - 4.5);
const tex = cv => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export class Scene3D {
  constructor(el, { onProgress } = {}) {
    this.el = el; this.pieces = new Array(90).fill(null); this.tweens = []; this.fx = []; this.onPoint = null;
    this.lite = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, this.lite ? 1.75 : 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02;
    el.appendChild(r.domElement);
    const sc = this.scene = new THREE.Scene();
    sc.background = new THREE.Color(0xefebe2);
    sc.fog = new THREE.Fog(0xefebe2, 48, 175);
    const cam = this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 400);
    cam.position.set(0, 9.4, 14.4);
    const ctl = this.controls = new OrbitControls(cam, r.domElement);
    ctl.target.set(0, TOP, 0.4); ctl.enableDamping = true; ctl.dampingFactor = 0.08;
    ctl.minDistance = 7; ctl.maxDistance = 30; ctl.enablePan = false; ctl.enableRotate = false;
    ctl.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_PAN };
    sc.add(new THREE.HemisphereLight(0xfff6e4, 0x7d7a6a, 1.15));
    const sun = this.sun = new THREE.DirectionalLight(0xfff0d8, 2.0);
    sun.position.set(-9, 20, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(this.lite ? 1024 : 2048, this.lite ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    sc.add(sun);
    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2(); this.view = RED;
    this.trayN = { [RED]: 0, [BLACK]: 0 }; this.trayItems = [];
    if (onProgress) onProgress(0.1);
    // 等書法字型載入後再畫棋盤和棋子
    const fontReady = (document.fonts ? Promise.race([Promise.all([document.fonts.load(`700 64px ${FONT}`, '帥將楚河'), document.fonts.load(`400 64px 'XQBrush'`, '帥將楚河')]), new Promise(res => setTimeout(res, 3500))]) : Promise.resolve()).catch(() => {});
    this.ready = fontReady.then(() => {
      if (onProgress) onProgress(0.4);
      this.decor = buildDecor(sc, { lite: this.lite });
      if (onProgress) onProgress(0.75);
      this.buildTable(); this.buildMarkers(); this.buildMaterials();
      if (onProgress) onProgress(1);
      this.built = true;
      if (this.pendingBoard) this.setBoard(this.pendingBoard);
    });
    this.bindInput();
    this.resize(); addEventListener('resize', () => this.resize());
    if (window.ResizeObserver) { let k0 = ''; new ResizeObserver(() => { const k = el.clientWidth + 'x' + el.clientHeight; if (k !== k0) { k0 = k; this.resize(); } }).observe(el); }
    this.clock = new THREE.Clock();
    r.setAnimationLoop(() => { try { this.frame(); } catch (e) { if (!this.errShown) { this.errShown = true; console.error(e); } } });
    // 手機記憶體不夠時，系統可能收回 3D 繪圖環境；恢復後重新載入畫面
    r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    r.domElement.addEventListener('webglcontextrestored', () => { if (this.lost) location.reload(); });
  }

  // 視角：top＝俯瞰（預設，好點選）；scenic＝斜看山水
  setCamMode(m) { this.camMode = m; this.camK = null; this.resize(); }
  resize() {
    const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight;
    this.renderer.setSize(w, h); this.camera.aspect = w / h;
    const asp = w / h, portrait = asp < 0.9;
    const c = this.controls; const sgn = this.view === BLACK ? -1 : 1;
    let fov, pitch, dist, tz, ty = TOP;
    if (this.camMode !== 'scenic') {
      // 俯瞰：棋盤（含木框）剛好塞滿畫面，上下留給資訊列和按鈕列
      fov = 36; pitch = 1.36;
      const v = Math.tan(fov * Math.PI / 360), hf = Math.atan(v * asp);
      const topPx = portrait ? 120 : 64, botPx = portrait ? 96 : 86;
      const usable = Math.max(0.5, 1 - (topPx + botPx) / h);
      const dv = (11.6 / 2) / (v * usable), dh = (10.5 / 2) / Math.tan(hf);
      dist = Math.max(dv, dh);
      tz = ((botPx - topPx) / h) * dist * v; // 讓棋盤在上下兩列之間置中
    } else {
      fov = portrait ? 46 : 44; pitch = portrait ? 0.86 : 0.5;
      const hf = Math.atan(Math.tan(fov * Math.PI / 360) * asp);
      dist = portrait ? 5.9 / Math.tan(hf) : Math.max(15.5, 6.4 / Math.tan(hf), (asp > 1.55 ? 7.9 : 7.2) / Math.tan(fov * Math.PI / 360) * 0.95);
      tz = portrait ? -2.4 : asp > 1.55 ? 0.6 : -0.6; ty = TOP + (portrait ? 0 : 1.1);
    }
    this.camera.fov = fov; this.camera.updateProjectionMatrix();
    c.target.set(0, ty, tz * sgn);
    this.camera.position.set(0, ty + Math.sin(pitch) * dist, c.target.z + Math.cos(pitch) * dist * sgn);
    c.minDistance = dist * 0.55; c.maxDistance = dist * 1.6;
    this.camTZ = tz;
  }

  // ===== 紅木棋桌 + 宣紙棋盤 + 收子漆盤 =====
  buildTable() {
    const sc = this.scene;
    const rosewood = tex(woodTexture(1024, 512, { base: '#5a2a1c', dark: '25,8,4', seed: 21, rings: 90 }));
    const woodMat = new THREE.MeshStandardMaterial({ map: rosewood, roughness: 0.42, metalness: 0.05 });
    // 桌面
    const top = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.35, 12.6), woodMat); top.position.y = 0.72; top.castShadow = true; top.receiveShadow = true; sc.add(top);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(15.9, 0.14, 13.0), woodMat); lip.position.y = 0.52; sc.add(lip);
    // 桌腳（馬蹄足）
    for (const [x, z] of [[-7.3, -5.8], [7.3, -5.8], [-7.3, 5.8], [7.3, 5.8]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.9, 10), woodMat); leg.position.set(x, 0.1, z); leg.castShadow = true; sc.add(leg);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6), woodMat); foot.position.set(x + Math.sign(x) * 0.08, -0.32, z + Math.sign(z) * 0.08); foot.scale.y = 0.6; sc.add(foot);
    }
    // 棋盤：厚木框 + 宣紙面
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x7a2418, roughness: 0.35 });
    const frame = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.32, 11.4), frameMat); frame.position.y = TOP - 0.17; frame.castShadow = true; frame.receiveShadow = true; sc.add(frame);
    const gold = new THREE.Mesh(new THREE.BoxGeometry(9.86, 0.04, 11.06), new THREE.MeshStandardMaterial({ color: 0xc8a24a, metalness: 0.7, roughness: 0.3 })); gold.position.y = TOP - 0.035; sc.add(gold);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 10.8), new THREE.MeshLambertMaterial({ map: tex(boardTexture(this.lite ? 150 : 210)) }));
    face.rotation.x = -Math.PI / 2; face.position.y = TOP + 0.002; face.receiveShadow = true; sc.add(face);
    // 兩側的漆盤（放吃掉的子）
    const trayMat = new THREE.MeshStandardMaterial({ color: 0x1f1a17, roughness: 0.3 });
    const rim = new THREE.MeshStandardMaterial({ color: 0x8e1f17, roughness: 0.4 });
    this.trays = {};
    for (const [s, x, z] of [[RED, 6.35, 2.6], [BLACK, -6.35, -2.6]]) {
      const tr = new THREE.Group(); tr.position.set(x, 0.9, z); sc.add(tr);
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 4.6), trayMat); b.receiveShadow = true; tr.add(b);
      for (const [w, d, px, pz] of [[2.4, 0.1, 0, 2.35], [2.4, 0.1, 0, -2.35], [0.1, 4.8, 1.15, 0], [0.1, 4.8, -1.15, 0]]) {
        const e = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), rim); e.position.set(px, 0.08, pz); tr.add(e);
      }
      this.trays[s] = tr;
    }
    // 桌上的茶具（裝飾）
    const porcelain = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.25 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x2b4f8a, roughness: 0.3 });
    const pot = new THREE.Group(); pot.position.set(-6.4, 0.9, 4.3); sc.add(pot);
    const potB = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), porcelain); potB.scale.y = 0.8; potB.position.y = 0.38; potB.castShadow = true; pot.add(potB);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 6, 24), blue); band.rotation.x = Math.PI / 2; band.position.y = 0.4; pot.add(band);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 6), blue); lid.position.y = 0.78; lid.scale.y = 0.6; pot.add(lid);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.5, 8), porcelain); spout.position.set(0.55, 0.45, 0); spout.rotation.z = -0.9; pot.add(spout);
    for (let i = 0; i < 2; i++) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.22, 14), porcelain); cup.position.set(-5.6 + i * 0.5, 1.01, 5.2 - i * 0.2); cup.castShadow = true; sc.add(cup); }
    // 香爐冒煙
    const censer = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.4, 3 * 6), new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: 0.7, roughness: 0.35 }));
    censer.position.set(6.6, 1.1, -4.6); censer.castShadow = true; sc.add(censer);
    const [sc2, sg] = canvas(64, 64); const gr = sg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(120,120,115,.5)'); gr.addColorStop(1, 'rgba(120,120,115,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 64, 64);
    const smokeMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(sc2), transparent: true, depthWrite: false });
    this.smoke = Array.from({ length: 10 }, (_, i) => { const s = new THREE.Sprite(smokeMat.clone()); s.userData.t = i / 10; sc.add(s); return s; });
  }

  buildMaterials() {
    // 環境反光：亮漆和金邊才會有光澤
    const pm = new THREE.PMREMGenerator(this.renderer);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture; // 只給漆身、金邊用，字面不反光
    this.env = env;
    // 側面輪廓：底部倒角、頂端一圈微微隆起的邊
    const prof = [], bev = 0.06;
    prof.push(new THREE.Vector2(0, 0));
    for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * Math.PI / 2; prof.push(new THREE.Vector2(PR - bev + Math.cos(a) * bev, bev + Math.sin(a) * bev)); }
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; prof.push(new THREE.Vector2(PR - bev + Math.cos(a) * bev, PH - bev + Math.sin(a) * bev)); }
    prof.push(new THREE.Vector2(PR - 0.07, PH - 0.012));
    prof.push(new THREE.Vector2(0, PH - 0.012));
    this.bodyGeo = new THREE.LatheGeometry(prof, 48);
    this.capGeo = new THREE.CircleGeometry(PR - 0.065, 48);
    // 經典款：紅方象牙白、黑方墨黑石；側面稍深一點的邊
    this.lacquer = {
      [RED]: new THREE.MeshPhysicalMaterial({ color: 0xe9e2d3, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.3 }),
      [BLACK]: new THREE.MeshPhysicalMaterial({ color: 0x2a2826, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25, envMap: env, envMapIntensity: 0.3 }),
    };
    this.rimMat = { [RED]: new THREE.MeshStandardMaterial({ color: 0xb02a20, roughness: 0.5 }), [BLACK]: new THREE.MeshStandardMaterial({ color: 0x8a857c, roughness: 0.5 }) };
    this.rimGeo = new THREE.TorusGeometry(PR - 0.04, 0.016, 8, 56);
    this.bandGeo = new THREE.TorusGeometry(PR + 0.002, 0.008, 6, 56);
    this.faceTex = {};
  }
  faceMat(p) {
    if (!this.faceTex[p]) {
      const king = Math.abs(p) === K;
      const t = tex(pieceFace(pieceName(p), p > 0, this.lite ? 256 : 512, king));
      this.faceTex[p] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0 });
    }
    return this.faceTex[p];
  }
  makePiece(p) {
    const g = new THREE.Group(); const sd = p > 0 ? RED : BLACK;
    const body = new THREE.Mesh(this.bodyGeo, this.lacquer[sd]); body.castShadow = true; body.receiveShadow = true; g.add(body);
    const cap = new THREE.Mesh(this.capGeo, this.faceMat(p)); cap.rotation.x = -Math.PI / 2; cap.position.y = PH - 0.008; g.add(cap);
    const rim = new THREE.Mesh(this.rimGeo, this.rimMat[sd]); rim.rotation.x = Math.PI / 2; rim.position.y = PH - 0.01; g.add(rim);
    const band = new THREE.Mesh(this.bandGeo, this.rimMat[sd]); band.rotation.x = Math.PI / 2; band.position.y = PH * 0.42; g.add(band);
    if (Math.abs(p) === K) g.scale.set(1.05, 1.08, 1.05);
    g.userData = { p, cap, lift: 0 };
    cap.rotation.z = this.view === RED ? 0 : Math.PI;
    return g;
  }

  buildMarkers() {
    const sc = this.scene;
    // 可以走的點：淡墨點；可以吃：朱紅圈
    const [dc, dg] = canvas(128, 128);
    const gr = dg.createRadialGradient(64, 64, 0, 64, 64, 60); gr.addColorStop(0, 'rgba(46,90,70,.95)'); gr.addColorStop(0.6, 'rgba(46,90,70,.75)'); gr.addColorStop(1, 'rgba(46,90,70,0)');
    dg.fillStyle = gr; dg.beginPath(); dg.arc(64, 64, 60, 0, 6.28); dg.fill();
    const dotMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dc), transparent: true, depthWrite: false });
    this.dots = []; this.caps = [];
    for (let i = 0; i < 90; i++) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), dotMat); d.rotation.x = -Math.PI / 2; d.position.copy(toWorld(i, TOP + 0.01)); d.visible = false; sc.add(d); this.dots.push(d);
      const c = new THREE.Mesh(new THREE.RingGeometry(PR + 0.03, PR + 0.11, 40), new THREE.MeshBasicMaterial({ color: 0xc0281e, transparent: true, opacity: 0.85, depthWrite: false })); c.rotation.x = -Math.PI / 2; c.position.copy(toWorld(i, TOP + 0.012)); c.visible = false; sc.add(c); this.caps.push(c);
    }
    const mk = (color, opacity, r0 = PR + 0.02, r1 = PR + 0.1) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; sc.add(m); return m; };
    this.selRing = mk(0xd9a520, 0.95);
    this.lastFrom = mk(0x2fae4e, 0.8, 0.1, 0.17); this.lastTo = mk(0x2fae4e, 0.55);
    // 上一步的綠色箭頭（像一般象棋 App 的標示）
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x35c45a, transparent: true, opacity: 0.78, depthWrite: false });
    this.arrow = new THREE.Group(); this.arrow.visible = false; sc.add(this.arrow);
    this.arrowShaft = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.1), arrowMat); this.arrowShaft.rotation.x = -Math.PI / 2; this.arrow.add(this.arrowShaft);
    const hs = new THREE.Shape(); hs.moveTo(0, 0); hs.lineTo(-0.3, 0.17); hs.lineTo(-0.3, -0.17); hs.closePath();
    this.arrowHead = new THREE.Mesh(new THREE.ShapeGeometry(hs), arrowMat); this.arrowHead.rotation.x = -Math.PI / 2; this.arrow.add(this.arrowHead);
    this.hintFrom = mk(0x1e88c8, 0.9); this.hintTo = mk(0x1e88c8, 0.9);
    this.checkRing = mk(0xff2a1a, 0.9, PR + 0.05, PR + 0.22);
  }

  bindInput() {
    const el = this.renderer.domElement; let down = null;
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) { down = null; return; }
      down = null;
      const rc = el.getBoundingClientRect();
      this.ptr.set((e.clientX - rc.left) / rc.width * 2 - 1, -(e.clientY - rc.top) / rc.height * 2 + 1);
      this.ray.setFromCamera(this.ptr, this.camera);
      // 先看有沒有點到棋子（棋子有厚度，斜看時用平面算會偏）
      const meshes = []; this.pieces.forEach((pc, i) => { if (pc) pc.traverse(o => { if (o.isMesh) { o.userData.sq = i; meshes.push(o); } }); });
      const hit = this.ray.intersectObjects(meshes, false)[0];
      let sq = hit ? hit.object.userData.sq : -1;
      const v = new THREE.Vector3();
      if (this.ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP), v)) {
        const c = Math.round(v.x + 4), r = Math.round(v.z + 4.5);
        if (c >= 0 && c < 9 && r >= 0 && r < 10 && Math.hypot(v.x - (c - 4), v.z - (r - 4.5)) < 0.5) {
          const s2 = r * 9 + c;
          if (sq < 0 || this.dots[s2].visible) sq = s2; // 點到空的可走點優先
        }
      }
      if (sq >= 0 && this.onPoint) this.onPoint(sq);
    });
  }

  setBoard(board) {
    if (!this.built) { this.pendingBoard = Array.from(board); return; }
    for (let i = 0; i < 90; i++) {
      const want = board[i], pc = this.pieces[i];
      if (pc && pc.userData.p !== want) { this.scene.remove(pc); this.pieces[i] = null; }
      if (want && !this.pieces[i]) { const n = this.makePiece(want); n.position.copy(toWorld(i)); this.scene.add(n); this.pieces[i] = n; }
    }
    this.clearTrays();
  }
  clearTrays() { this.trayItems.forEach(o => this.scene.remove(o)); this.trayItems = []; this.trayN = { [RED]: 0, [BLACK]: 0 }; }
  fillTrays(history) {
    if (!this.built) return;
    this.clearTrays();
    for (const h of history) if (h.captured) { const n = this.makePiece(h.captured); n.position.copy(this.traySpot(h.by)); this.scene.add(n); this.trayItems.push(n); }
  }
  traySpot(by) {
    const n = this.trayN[by]++; const tr = this.trays[by].position;
    const col = n % 2, row = Math.floor(n / 2) % 5, layer = Math.floor(n / 10);
    const dz = by === RED ? 1 : -1;
    return new THREE.Vector3(tr.x + (col - 0.5) * 0.92, tr.y + 0.05 + layer * (PH + 0.01), tr.z + dz * (row - 2) * 0.88);
  }

  select(sq) {
    if (!this.built) return;
    this.pieces.forEach((pc, i) => { if (pc) pc.userData.lift = i === sq ? 1 : 0; });
    this.selRing.visible = sq != null; if (sq != null) this.selRing.position.copy(toWorld(sq, TOP + 0.015));
  }
  showTargets(list, board) {
    if (!this.built) return;
    for (let i = 0; i < 90; i++) { const on = list.includes(i); this.dots[i].visible = on && !board[i]; this.caps[i].visible = on && !!board[i]; }
  }
  showLast(m) {
    if (!this.built) return;
    for (const [mk, sq] of [[this.lastFrom, m && m.from], [this.lastTo, m && m.to]]) { mk.visible = !!m; if (m) mk.position.copy(toWorld(sq, TOP + 0.008)); }
    this.arrow.visible = !!m; if (!m) return;
    const a = toWorld(m.from, TOP + 0.02), b = toWorld(m.to, TOP + 0.02);
    const d = b.clone().sub(a), len = d.length(), ang = Math.atan2(-d.z, d.x);
    // 箭頭從起點畫到終點前一點（不要蓋住落點的棋子字）
    const L = Math.max(0.2, len - 0.42);
    this.arrow.position.copy(a); this.arrow.rotation.y = ang;
    this.arrowShaft.scale.x = Math.max(0.05, L - 0.28); this.arrowShaft.position.set((L - 0.28) / 2, 0, 0);
    this.arrowHead.position.set(L, 0, 0);
  }
  showHint(m) {
    if (!this.built) return;
    for (const [mk, s] of [[this.hintFrom, m && m.from], [this.hintTo, m && m.to]]) { mk.visible = !!m; if (m) mk.position.copy(toWorld(s, TOP + 0.02)); }
  }
  showCheck(sq) { if (!this.built) return; this.checkRing.visible = sq != null && sq >= 0; if (this.checkRing.visible) this.checkRing.position.copy(toWorld(sq, TOP + 0.014)); }

  viewFrom(s, instant = false) {
    this.view = s;
    const c = this.controls; const off = this.camera.position.clone().sub(c.target);
    const want = Math.abs(off.z) * (s === RED ? 1 : -1);
    const tz = (this.camTZ ?? 0.5) * (s === RED ? 1 : -1);
    const z0 = off.z, tz0 = c.target.z;
    for (const pc of [...this.pieces, ...this.trayItems]) if (pc) pc.userData.cap.rotation.z = s === RED ? 0 : Math.PI;
    if (instant) { c.target.z = tz; this.camera.position.z = tz + want; return; }
    // 鏡頭繞著棋盤轉半圈
    const R0 = Math.hypot(off.x, off.z), a0 = Math.atan2(off.x, off.z), a1 = s === RED ? 0 : Math.PI;
    let d = a1 - a0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1e-3) return;
    return this.tween(1.1, k => {
      const e = ease(k), a = a0 + d * e;
      c.target.z = tz0 + (tz - tz0) * e;
      this.camera.position.x = c.target.x + Math.sin(a) * R0; this.camera.position.z = c.target.z + Math.cos(a) * R0;
    }).then(() => { void z0; });
  }

  tween(dur, fn) { return new Promise(res => this.tweens.push({ t: 0, dur, fn, res })); }

  // ===== 走棋動畫：拿起 → 依棋子不同的軌跡移動 → 落子（墨暈）→ 吃子 =====
  async animateMove(m, { fast = false, onLand, onCapture } = {}) {
    if (!this.built) return;
    const pc = this.pieces[m.from]; if (!pc) return;
    const victim = this.pieces[m.to];
    this.pieces[m.from] = null; this.pieces[m.to] = pc;
    pc.userData.lift = 0; pc.userData.busy = true;
    const a = toWorld(m.from), b = toWorld(m.to);
    const t = Math.abs(m.piece), dist = a.distanceTo(b);
    const hop = t === N ? 1.1 : t === C && m.captured ? 1.6 : t === R ? 0.35 : 0.6;
    const dur = fast ? 0.32 : Math.min(1.05, 0.42 + dist * 0.07);
    const y0 = pc.position.y;
    await this.tween(dur, k => {
      const e = ease(k);
      pc.position.lerpVectors(a, b, e);
      pc.position.y = Math.max(y0, TOP) + Math.sin(Math.PI * k) * hop + (1 - k) * (y0 - TOP);
      pc.rotation.x = Math.sin(Math.PI * k) * (b.z - a.z) * -0.04; pc.rotation.z = Math.sin(Math.PI * k) * (b.x - a.x) * 0.04;
    });
    pc.position.copy(b); pc.rotation.set(0, 0, 0);
    this.inkRipple(b, m.captured ? 1.6 : 1);
    if (onLand) onLand();
    if (victim) {
      this.inkSplash(b, m.captured > 0 ? 0xb3241c : 0x1c1a17);
      if (onCapture) onCapture();
      await this.flyToTray(victim, m.by, fast);
    }
    pc.userData.busy = false;
    // 落子的小彈跳
    if (!fast) await this.tween(0.16, k => { pc.position.y = TOP + Math.sin(Math.PI * k) * 0.06; });
    pc.position.y = TOP;
  }
  async flyToTray(v, by, fast) {
    const from = v.position.clone(), to = this.traySpot(by);
    const ctrl = from.clone().lerp(to, 0.5); ctrl.y += 3.2;
    const spin = (Math.random() < 0.5 ? -1 : 1) * 8;
    await this.tween(fast ? 0.35 : 0.8, k => {
      const p1 = from.clone().lerp(ctrl, k), p2 = ctrl.clone().lerp(to, k);
      v.position.lerpVectors(p1, p2, k); v.rotation.x = k * spin; v.rotation.z = k * 0.4;
    });
    v.rotation.set(0, 0, 0); v.position.copy(to); this.trayItems.push(v);
  }

  // 墨暈：落子時在宣紙上暈開一圈
  inkRipple(p, s = 1) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 40), new THREE.MeshBasicMaterial({ color: 0x2a2520, transparent: true, opacity: 0.45, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(p.x, TOP + 0.006, p.z); this.scene.add(m);
    this.fx.push({ t: 0, dur: 0.9, fn: k => { m.scale.setScalar(1 + k * 1.4 * s); m.material.opacity = 0.45 * (1 - k); }, end: () => { this.scene.remove(m); m.geometry.dispose(); } });
  }
  // 吃子：墨點四濺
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
    // 落在紙上的墨漬
    const [cv, g] = canvas(128, 128);
    for (let i = 0; i < 40; i++) { const a = Math.random() * 6.28, rr = Math.random() * 50; g.fillStyle = `rgba(${color === 0xb3241c ? '170,35,25' : '30,28,24'},${0.15 + Math.random() * 0.4})`; g.beginPath(); g.arc(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, 2 + Math.random() * 7 * (1 - rr / 60), 0, 6.28); g.fill(); }
    const stain = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, opacity: 0.8 }));
    stain.rotation.x = -Math.PI / 2; stain.position.set(p.x, TOP + 0.004, p.z); this.scene.add(stain);
    this.fx.push({ t: 0, dur: 0.9, fn: (k, dt) => { for (const d of drops) { d.userData.v.y -= 14 * dt; d.position.addScaledVector(d.userData.v, dt); if (d.position.y < TOP) { d.position.y = TOP; d.userData.v.set(0, 0, 0); } } mat.opacity = 1 - k * k; }, end: () => { drops.forEach(d => this.scene.remove(d)); geo.dispose(); mat.dispose(); } });
    this.fx.push({ t: 0, dur: 2.6, fn: k => { stain.material.opacity = 0.8 * (1 - k); }, end: () => this.scene.remove(stain) });
  }
  // 將軍：書法大字從天而降
  banner(text, color = '#b3241c', dur = 1.5) {
    const cv = bannerText(text, { color });
    const mat = new THREE.SpriteMaterial({ map: tex(cv), transparent: true, depthTest: false, depthWrite: false });
    const s = new THREE.Sprite(mat); s.renderOrder = 10;
    const asp = cv.width / cv.height;
    const c = this.controls.target.clone(); const dir = this.camera.position.clone().sub(c).normalize();
    s.position.copy(c).addScaledVector(dir, 3.5); s.position.y += 1.2;
    this.scene.add(s);
    this.fx.push({ t: 0, dur, fn: k => { const pop = k < 0.18 ? 1.6 - (k / 0.18) * 0.6 : 1; const h = 2.6 * pop; s.scale.set(h * asp, h, 1); mat.opacity = k < 0.12 ? k / 0.12 : k > 0.75 ? (1 - k) / 0.25 : 1; }, end: () => { this.scene.remove(s); mat.map.dispose(); mat.dispose(); } });
  }
  // 勝負：蓋上大印
  celebrate(winner) {
    this.stopParty();
    const cv = roundSeal(winner === RED ? '紅勝' : winner === BLACK ? '黑勝' : '和');
    const mat = new THREE.SpriteMaterial({ map: tex(cv), transparent: true, depthTest: false });
    const s = new THREE.Sprite(mat); s.renderOrder = 11;
    const c = this.controls.target.clone(); const dir = this.camera.position.clone().sub(c).normalize();
    s.position.copy(c).addScaledVector(dir, 4); s.position.y += 1.5; this.scene.add(s);
    this.party = { s, t: 0, winner };
    if (this.decor) this.decor.petalBurst(6);
  }
  stopParty() { if (this.party) { this.scene.remove(this.party.s); this.party = null; } }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1), t = this.clock.elapsedTime;
    this.controls.update();
    for (let i = this.tweens.length - 1; i >= 0; i--) { const w = this.tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.dur); w.fn(k, dt); if (k >= 1) { this.tweens.splice(i, 1); w.res(); } }
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t += dt; const k = Math.min(1, f.t / f.dur); f.fn(k, dt); if (k >= 1) { this.fx.splice(i, 1); f.end && f.end(); } }
    // 選中的棋子浮起來、輕輕轉動
    for (const pc of this.pieces) {
      if (!pc || pc.userData.busy) continue;
      const u = pc.userData; const want = u.lift ? 0.32 + Math.sin(t * 4) * 0.04 : 0;
      u.cur = (u.cur || 0) + (want - (u.cur || 0)) * Math.min(1, dt * 12);
      pc.position.y = TOP + u.cur; pc.rotation.z = u.lift ? Math.sin(t * 3) * 0.05 : pc.rotation.z * 0.8;
    }
    const pulse = 0.6 + Math.sin(t * 5) * 0.3;
    for (let i = 0; i < 90; i++) { if (this.dots[i] && this.dots[i].visible) this.dots[i].scale.setScalar(0.9 + Math.sin(t * 5 + i) * 0.12); if (this.caps[i] && this.caps[i].visible) this.caps[i].material.opacity = pulse; }
    if (this.hintFrom && this.hintFrom.visible) this.hintFrom.material.opacity = this.hintTo.material.opacity = pulse;
    if (this.checkRing && this.checkRing.visible) { this.checkRing.material.opacity = 0.5 + Math.sin(t * 9) * 0.4; this.checkRing.scale.setScalar(1 + Math.sin(t * 9) * 0.08); }
    if (this.selRing) this.selRing.rotation.z += dt * 1.5;
    if (this.smoke) for (const s of this.smoke) { s.userData.t = (s.userData.t + dt * 0.12) % 1; const k = s.userData.t; s.position.set(6.6 + Math.sin(k * 9 + t) * 0.25 * k, 1.35 + k * 3.2, -4.6 + Math.cos(k * 7) * 0.15 * k); s.scale.setScalar(0.25 + k * 1.3); s.material.opacity = 0.55 * Math.sin(Math.PI * k); }
    if (this.party) { const p = this.party; p.t += dt; const k = Math.min(1, p.t / 0.5); const sz = 3.4 * (k < 1 ? 2.2 - 1.2 * ease(k) : 1 + Math.sin(p.t * 2) * 0.02); p.s.scale.set(sz, sz, 1); p.s.material.opacity = Math.min(1, k * 2); p.s.material.rotation = -0.12; }
    if (this.decor) this.decor.update(t, dt);
    this.renderer.render(this.scene, this.camera);
  }
  // 測試用：某一格在螢幕上的位置
  screenOf(sq) {
    const P = toWorld(sq, this.pieces[sq] ? TOP + PH : TOP).project(this.camera); const r = this.renderer.domElement.getBoundingClientRect();
    return [r.left + (P.x + 1) / 2 * r.width, r.top + (1 - P.y) / 2 * r.height];
  }
}
export { side, K };
