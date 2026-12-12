// 3D 牌桌：第一人稱坐在桌邊，對面和左右是生肖對手。自己的手牌另外畫一層，永遠清楚、好點。
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Character, EL, Z } from './zodiac.js';
import { Aura } from './aura.js';

export const TILES = {
  classic: { n: '經典象牙', face: '#fcfaf3', back: '#1f8a55', desc: '紅綠藍鮮明，最好認' },
  ink: { n: '古典米黃', face: '#f8f0de', back: '#c07a2c', desc: '竹背骨牌，老牌風味' },
  black: { n: '黑曜金', face: '#1e1e22', back: '#c9a23a', desc: '黑底白金，低調奢華', edge: '#2a2a30' },
  jade: { n: '翡翠描金', face: '#0d5c44', back: '#e9d9a0', desc: '翠玉刻金字', edge: '#0f6b4f' },
  blue: { n: '青花瓷', face: '#f6faff', back: '#1d49b0', desc: '白瓷青花，清雅' },
  sakura: { n: '櫻花粉', face: '#fff0f4', back: '#f06a9b', desc: '粉嫩可愛' },
};
export const tileUrl = k => `tiles/${k}.webp?v=3`; // 牌面圖有改就把數字加一，瀏覽器才會抓新的
export const CLOTH = { green: ['#17694a', '#0d4a35', '翠綠'], blue: ['#1f4a86', '#12305e', '寶藍'], red: ['#8a2430', '#5e1520', '棗紅'], purple: ['#4b2e7a', '#2f1b52', '紫檀'] };
const RS = 1.5, RS2 = 1.64, CZ = 3.15; // 打出的牌放大倍率（四人、兩人）；中央區的半寬
export const HP = 1.085; // 手牌一張佔的寬度：比牌寬多一點，留縫才不會點錯
export const TW = 1, TH = 1.36, TD = 0.74;
const COLS = 8, ROWS = 6, P2 = Math.PI / 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = (x, y, z, o = 'YXZ') => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, o));
const ease = t => 1 - (1 - t) ** 3;

// 一群牌只用兩次繪圖呼叫（牌身、牌面），手機也順
const BP = new THREE.Vector3(), BQ = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color(), EU = new THREE.Euler();
class Pool {
  constructor(scene, max, sets) {
    this.max = max; this.m = new Map(); this.sets = sets;
    const g = new RoundedBoxGeometry(TW, TH, TD, 3, 0.09); const p = g.attributes.position, c = new Float32Array(p.count); for (let i = 0; i < p.count; i++) c[i] = p.getZ(i) > -0.1 ? 1 : 0; g.setAttribute('isFace', new THREE.BufferAttribute(c, 1));
    this.u = { cf: { value: new THREE.Color() }, cb: { value: new THREE.Color() } };
    this.body = new THREE.InstancedMesh(g, new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.25, envMapIntensity: 0.55 }), max);
    this.body.material.onBeforeCompile = s => { Object.assign(s.uniforms, this.u); s.vertexShader = 'attribute float isFace; varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = isFace;'); s.fragmentShader = 'uniform vec3 cf; uniform vec3 cb; varying float vF;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = mix(cb, cf, step(0.5, vF));\n#include <color_fragment>'); };
    const f = new THREE.PlaneGeometry(TW * 0.86, TH * 0.9); this.uv = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); f.setAttribute('cell', this.uv); f.translate(0, 0, TD / 2 + 0.004);
    this.face = new THREE.InstancedMesh(f, new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.4, clearcoatRoughness: 0.25, envMapIntensity: 0.45, map: null, polygonOffset: true, polygonOffsetFactor: -2 }), max);
    this.face.material.onBeforeCompile = s => { s.vertexShader = 'attribute vec2 cell;\n' + s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = (vec2(0.07,0.05) + uv * vec2(0.86,0.90) + cell) / vec2(${COLS}.0, ${ROWS}.0);\n#endif`); };
    this.body.castShadow = this.body.receiveShadow = true; this.face.receiveShadow = true; this.body.frustumCulled = this.face.frustumCulled = false;
    const w = new THREE.Color(1, 1, 1); for (let i = 0; i < max; i++) { this.body.setColorAt(i, w); this.face.setColorAt(i, w); }
    this.body.count = this.face.count = 0; scene.add(this.body, this.face);
  }
  skin(tex, t) { this.face.material.map = tex; this.face.material.needsUpdate = true; this.u.cf.value.set(t.edge || t.face); this.u.cb.value.set(t.back); this.dirty = true; }
  // want：{ key: { p, q, s, k(牌面，-1=蓋著), from, delay, dur, hop, tint } }
  sync(want, now, snap) {
    for (const key of [...this.m.keys()]) if (!want[key]) this.m.delete(key);
    for (const [key, w] of Object.entries(want)) {
      let t = this.m.get(key);
      if (!t) { const f = !snap && w.from; t = { p: (f ? f.p : w.p).clone(), q: (f ? f.q : w.q).clone(), s: f && f.s ? f.s : w.s || 1 }; this.m.set(key, t); if (f) { this.move(t, w, now); t.mv.wait = true; } else { // 還沒輪到發的牌先不顯示
        t.k = w.k; t.mv = null; t.tp = w.p.clone(); t.tq = w.q.clone(); t.ts = w.s || 1; } }
      else if (snap) { t.p.copy(w.p); t.q.copy(w.q); t.s = w.s || 1; t.mv = null; t.tp = w.p.clone(); t.tq = w.q.clone(); t.ts = t.s; }
      else if (!t.tp || t.tp.distanceToSquared(w.p) > 1e-5 || Math.abs(t.tq.dot(w.q)) < 0.9999 || t.ts !== (w.s || 1)) this.move(t, w, now);
      t.k = w.k; t.tint = w.tint || 0;
    }
    this.dirty = true;
  }
  move(t, w, now) { const hid = t.mv && t.mv.wait && now < t.mv.t0 ? t.mv.t0 : 0; t.tp = w.p.clone(); t.tq = w.q.clone(); t.ts = w.s || 1; t.mv = { p: t.p.clone(), q: t.q.clone(), s: t.s, t0: now + (w.delay || 0), d: w.dur || 0.26, hop: w.hop || 0 }; if (hid) { t.mv.t0 = Math.max(hid, t.mv.t0); t.mv.wait = true; } }
  // 整桌牌炸飛再落回原位
  blast(now, f) { for (const t of this.m.values()) t.bm = { t0: now + Math.hypot(t.p.x, t.p.z) * 0.012, d: 1.15 + Math.random() * 0.5, y: (5 + Math.random() * 9) * f, x: t.p.x * (0.2 + Math.random() * 0.5) * f, z: t.p.z * (0.2 + Math.random() * 0.5) * f, a: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), n: 1 + Math.floor(Math.random() * 3) }; }
  update(now) {
    let act = this.dirty;
    for (const t of this.m.values()) if (t.mv || t.bm) { act = true; break; }
    if (!act) return false; this.dirty = false; let i = 0, j = 0;
    for (const t of this.m.values()) {
      let hide = false;
      if (t.mv) { const v = t.mv, x = (now - v.t0) / v.d; hide = x < 0 && v.wait; if (x >= 1) { t.p.copy(t.tp); t.q.copy(t.tq); t.s = t.ts; t.mv = null; } else if (x > 0) { const e = ease(x); t.p.lerpVectors(v.p, t.tp, e); t.p.y += Math.sin(Math.PI * e) * v.hop; t.q.slerpQuaternions(v.q, t.tq, e); t.s = v.s + (t.ts - v.s) * e; } }
      if (hide || i >= this.max) continue;
      let P = t.p, K = t.q; if (t.bm) { const b = t.bm, x = (now - b.t0) / b.d; if (x >= 1) t.bm = null; else if (x > 0) { const s = Math.sin(Math.PI * x); P = BP.set(t.p.x + b.x * s, t.p.y + b.y * 4 * x * (1 - x), t.p.z + b.z * s); K = BQ.setFromAxisAngle(b.a, x * b.n * Math.PI * 2).multiply(t.q); } }
      M.compose(P, K, S.setScalar(t.s)); this.body.setMatrixAt(i, M); C.copy(TINTC[t.tint] || TINTC[0]); this.body.setColorAt(i++, C);
      if (t.k >= 0) { this.face.setMatrixAt(j, M); this.uv.setXY(j, t.k % COLS, ROWS - 1 - Math.floor(t.k / COLS)); this.face.setColorAt(j++, C); }
    }
    this.body.count = i; this.face.count = j; this.body.instanceMatrix.needsUpdate = this.face.instanceMatrix.needsUpdate = this.uv.needsUpdate = true; this.body.instanceColor.needsUpdate = this.face.instanceColor.needsUpdate = true;
    return true;
  }
}
// 花胡（八仙過海、七搶一）沒有胡牌張
export const isFl = w => !!w.list[0] && ['八仙過海', '七搶一'].includes(w.list[0][0]);
const TINT = ['#ffffff', '#ffe27a', '#8c8c94', '#9fe8ff', '#b8b8bd']; // 0 一般 1 同張提示 2 不能打 3 最後一張 4 摸打
const TINTC = TINT.map(c => new THREE.Color(c));

function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function feltTex([a, b]) {
  return canvas(1024, 1024, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 60, w / 2, w / 2, w * 0.72); r.addColorStop(0, a); r.addColorStop(1, b); g.fillStyle = r; g.fillRect(0, 0, w, w);
    const d = g.getImageData(0, 0, w, w); for (let i = 0; i < d.data.length; i += 4) { const n = (Math.random() - 0.5) * 15; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0);
    g.strokeStyle = 'rgba(255,224,150,.30)'; g.lineWidth = 3; g.strokeRect(64, 64, w - 128, w - 128); g.lineWidth = 1.5; g.strokeRect(74, 74, w - 148, w - 148);
    // 四角回紋
    g.lineWidth = 4; for (let k = 0; k < 4; k++) { g.save(); g.translate(w / 2, w / 2); g.rotate(k * P2); g.translate(-w / 2 + 92, -w / 2 + 92); g.beginPath(); g.moveTo(0, 84); g.lineTo(0, 0); g.lineTo(84, 0); g.lineTo(84, 50); g.lineTo(28, 50); g.lineTo(28, 26); g.lineTo(58, 26); g.stroke(); g.restore(); }
  });
}
// 背景：夜色中的茶樓，花格窗、燈籠、遠山明月
function roomTex() {
  return canvas(2048, 1024, (g, w, h) => {
    let r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#241013'); r.addColorStop(0.45, '#4b1d1a'); r.addColorStop(0.75, '#5d271c'); r.addColorStop(1, '#2a1210'); g.fillStyle = r; g.fillRect(0, 0, w, h);
    const win = (x, y, s) => {
      g.save(); g.beginPath(); g.arc(x, y, s, 0, 7); g.clip(); r = g.createLinearGradient(0, y - s, 0, y + s); r.addColorStop(0, '#152a52'); r.addColorStop(0.6, '#3d4d7e'); r.addColorStop(1, '#8d6a7c'); g.fillStyle = r; g.fillRect(x - s, y - s, s * 2, s * 2);
      g.fillStyle = '#fff3c9'; g.shadowColor = '#fff0b8'; g.shadowBlur = 40; g.beginPath(); g.arc(x + s * 0.35, y - s * 0.4, s * 0.16, 0, 7); g.fill(); g.shadowBlur = 0;
      ['#2c3d63', '#1d2a48', '#121b31'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - s, y + s); for (let k = 0; k <= 20; k++) g.lineTo(x - s + k * s / 10, y + s * (0.25 + i * 0.22) - Math.abs(Math.sin(k * 0.9 + i * 2 + x)) * s * 0.32); g.lineTo(x + s, y + s); g.fill(); });
      g.restore(); g.strokeStyle = '#1d0b08'; g.lineWidth = 20; g.beginPath(); g.arc(x, y, s, 0, 7); g.stroke(); g.strokeStyle = '#b5752d'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, s + 9, 0, 7); g.stroke();
      g.strokeStyle = 'rgba(29,11,8,.95)'; g.lineWidth = 7; g.beginPath(); for (const k of [-0.5, 0.5]) { const q = Math.sqrt(1 - k * k) * s; g.moveTo(x + k * s, y - q); g.lineTo(x + k * s, y + q); g.moveTo(x - q, y + k * s); g.lineTo(x + q, y + k * s); } g.stroke();
    };
    for (let i = 0; i < 4; i++) { win(256 + i * 512, 470, 150); g.fillStyle = '#1b0a08'; g.fillRect(i * 512 - 22, 0, 44, h); g.fillStyle = '#6b2d1b'; g.fillRect(i * 512 - 14, 0, 8, h); }
    g.fillStyle = '#1b0a08'; g.fillRect(0, 150, w, 34); g.fillStyle = '#b5752d'; g.fillRect(0, 184, w, 5); g.fillRect(0, 148, w, 3);
    g.strokeStyle = '#8a4f22'; g.lineWidth = 4; for (let x = 0; x < w; x += 64) { g.strokeRect(x + 8, 84, 48, 50); g.strokeRect(x + 20, 96, 24, 26); }
    for (let i = 0; i < 8; i++) { const x = 80 + Math.floor(i / 2) * 512 + (i % 2) * 352, y = 350; g.strokeStyle = '#2a0f0a'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 186); g.lineTo(x, y - 46); g.stroke(); g.shadowColor = '#ff7a2c'; g.shadowBlur = 60; const q = g.createRadialGradient(x, y, 6, x, y, 60); q.addColorStop(0, '#ffe19a'); q.addColorStop(0.55, '#f4552a'); q.addColorStop(1, '#a5160f'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, 54, 44, 0, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = '#e2b04a'; g.fillRect(x - 22, y - 50, 44, 9); g.fillRect(x - 22, y + 41, 44, 9); g.strokeStyle = '#e2b04a'; g.lineWidth = 2; for (let k = -2; k < 3; k++) { g.beginPath(); g.moveTo(x + k * 4, y + 50); g.lineTo(x + k * 5, y + 92); g.stroke(); } }
  });
}

export class Table {
  constructor(cv) {
    this.cv = cv; this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    this.low = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent); this.maxPR = this.low ? 1.75 : 2;
    const r = this.r; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.0; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.autoClear = false;
    const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
    const s = this.s = new THREE.Scene(); s.environment = env; s.environmentIntensity = 0.42; this.cam = new THREE.PerspectiveCamera(40, 1, 1, 160);
    s.add(new THREE.HemisphereLight('#fff1dc', '#3a1c14', 0.75)); const d = new THREE.DirectionalLight('#ffe9c8', 2.35); d.position.set(-7, 26, 9); d.castShadow = true; d.shadow.mapSize.set(this.low ? 1024 : 2048, this.low ? 1024 : 2048); Object.assign(d.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 5, far: 60 }); d.shadow.bias = -0.0006; d.shadow.normalBias = 0.03; s.add(d); this.sun = d;
    const rim = new THREE.PointLight('#ff8a4a', 260, 60); rim.position.set(0, 14, -24); s.add(rim);
    const room = new THREE.Mesh(new THREE.CylinderGeometry(62, 62, 62, 48, 1, true), new THREE.MeshBasicMaterial({ map: roomTex(), side: THREE.BackSide, toneMapped: false })); room.position.y = -4.5; room.rotation.y = Math.PI * 0.25; room.material.color.set('#d8cbc6'); s.add(room);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(62, 40), new THREE.MeshStandardMaterial({ color: '#2a1210', roughness: 0.8 })); floor.rotation.x = -P2; floor.position.y = -14; s.add(floor);
    // 桌子
    this.felt = new THREE.Mesh(new THREE.PlaneGeometry(28.4, 28.4), new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.2 })); this.felt.rotation.x = -P2; this.felt.receiveShadow = true; s.add(this.felt);
    const wood = new THREE.MeshPhysicalMaterial({ color: '#6a2d16', roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 }), gold = new THREE.MeshStandardMaterial({ color: '#d9a441', roughness: 0.3, metalness: 0.9 });
    for (let i = 0; i < 4; i++) { const a = i * P2, b = new THREE.Mesh(new RoundedBoxGeometry(31.4, 1.1, 1.5, 3, 0.3), wood); b.position.set(Math.sin(a) * 14.95, 0.02, Math.cos(a) * 14.95); b.rotation.y = a; b.castShadow = b.receiveShadow = true; const t = new THREE.Mesh(new THREE.BoxGeometry(28.4, 0.06, 0.12), gold); t.position.set(Math.sin(a) * 14.18, 0.06, Math.cos(a) * 14.18); t.rotation.y = a; s.add(b, t); }
    const base = new THREE.Mesh(new THREE.BoxGeometry(30, 3, 30), wood); base.position.y = -1.75; s.add(base);
    // 中央指示盤
    this.dc = document.createElement('canvas'); this.dc.width = this.dc.height = 512; this.dt = new THREE.CanvasTexture(this.dc); this.dt.colorSpace = THREE.SRGBColorSpace; this.dt.anisotropy = 8;
    const box = new THREE.Mesh(new RoundedBoxGeometry(4.5, 0.5, 4.5, 3, 0.2), new THREE.MeshPhysicalMaterial({ color: '#15171c', roughness: 0.3, clearcoat: 1 })); box.position.y = 0.2; box.receiveShadow = true; box.castShadow = true; s.add(box);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(4.35, 4.35), new THREE.MeshBasicMaterial({ map: this.dt, transparent: true, toneMapped: false })); top.rotation.x = -P2; top.position.y = 0.46; s.add(top);
    this.dice = [0, 1, 2].map(i => { const o = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.62, 3, 0.1), diceMats()); o.visible = false; o.castShadow = true; s.add(o); return o; });
    this.pool = new Pool(s, 190);
    // 指向最後一張打出的牌
    this.mark = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.65, 4), new THREE.MeshBasicMaterial({ color: '#ffd23e' })); this.mark.rotation.x = Math.PI; this.mark.visible = false; s.add(this.mark);
    // 自己的手牌（獨立一層）
    const h = this.hs = new THREE.Scene(); h.environment = env; h.environmentIntensity = 0.55; h.add(new THREE.HemisphereLight('#ffffff', '#b98', 1.3)); const hd = new THREE.DirectionalLight('#fff4e0', 1.9); hd.position.set(-3, 8, 12); h.add(hd); this.hcam = new THREE.PerspectiveCamera(20, 1, 1, 200); this.hand = new Pool(h, 24); this.hand.body.castShadow = false;
    // 粒子
    const N = this.pn = 420, g = new THREE.BufferGeometry(); this.pp = new Float32Array(N * 3).fill(-99); this.pc = new Float32Array(N * 3); this.ps = []; g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pc, 3));
    this.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.85, map: canvas(64, 64, q => { const r2 = q.createRadialGradient(32, 32, 0, 32, 32, 32); r2.addColorStop(0, '#fff'); r2.addColorStop(0.35, 'rgba(255,255,255,.8)'); r2.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = r2; q.fillRect(0, 0, 64, 64); }), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.pts.frustumCulled = false; s.add(this.pts);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); this.ring.rotation.x = -P2; this.ring.visible = false; s.add(this.ring);
    this.aura = [1, 2, 3].map(() => new Aura(s, 5.2)); this.mine = new Aura(h, 1.6); this.mine.o.position.set(0, 0.12, -1.1);
    this.ch = []; this.now = 0; this.shake = 0; this.tex = {}; this.sel = null; this.v = null; this.clock = new THREE.Clock(); this.slow = 0;
  }
  async skin(name) {
    this.want = name; for (const k in this.tex) if (k !== name && k !== this.cur) { this.tex[k].dispose(); delete this.tex[k]; } if (!this.tex[name]) { const t = await new THREE.TextureLoader().loadAsync(tileUrl(name)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.tex[name] = t; }
    if (this.want !== name) return; const old = this.cur; this.cur = name; if (old && old !== name && this.tex[old]) { this.tex[old].dispose(); delete this.tex[old]; } this.pool.skin(this.tex[name], TILES[name]); this.hand.skin(this.tex[name], TILES[name]);
  }
  cloth(name) { if (this.clothN === name) return; this.clothN = name; const m = this.felt.material; if (m.map) m.map.dispose(); m.map = feltTex(CLOTH[name]); m.needsUpdate = true; }
  size(w, h) {
    const pr = Math.min(window.devicePixelRatio || 1, this.maxPR, this.prCap || 9); if (w !== this.w || h !== this.h || pr !== this.pr) { this.r.setPixelRatio(pr); this.r.setSize(w, h, false); } this.w = w; this.h = h; this.pr = pr;
    const a = w / h; this.cam.aspect = a; this.hcam.aspect = a;
    // 坐在桌邊的視角：看得到對面的臉，也看得到自己面前的牌；螢幕較方時加大視野，左右牌才不會被切掉
    this.base = V(0, 15.6, 27); this.cam.fov = 2 * Math.atan(Math.max(Math.tan(20 * Math.PI / 180), 0.64 / a)) * 180 / Math.PI; this.cam.updateProjectionMatrix();
    // 手牌層：17 張＋間距剛好放滿寬度，但高度不超過畫面 25%
    const unitsW = (this.handN || 17) * HP + 0.36, needH = Math.max(unitsW / a, TH / 0.235); const dist = 40, cy = needH / 2 - TH * 0.62; this.hcam.fov = 2 * Math.atan(needH / 2 / dist) * 180 / Math.PI; this.hcam.position.set(0, cy + 6, dist); this.hcam.lookAt(0, cy, 0); this.hcam.updateProjectionMatrix(); this.hcam.updateMatrixWorld();
    // 鏡頭往下看到自己面前的牌剛好不被手牌擋住為止
    const top = this.hp(0, 0.78).y; this.cam.position.copy(this.base);
    for (let z = -1.2; z <= 5; z += 0.2) { this.at = V(0, 0, z); this.cam.lookAt(this.at); this.cam.updateMatrixWorld(); if (this.screen(V(0, 0, 11.15)).y <= top) break; }
    this.slow = 0; this.pool.dirty = true;
  }
  // 吃碰之後手牌變少，剩下的牌就放大
  fitHand(n) { if (n === this.handN) return false; this.handN = n; return true; }
  // 相對位置：0 自己、1 右（下家）、2 對面、3 左
  rel(s) { const d = (s - this.v.you + this.v.n) % this.v.n; return this.v.n === 2 ? d * 2 : d; }
  place(r, x, z, y = 0) { const a = r * P2; return V(x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)); }
  flat(r, turn = 0) { return new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r * P2, 0)).multiply(Q(-P2, 0, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), turn * P2)); }
  stand(r) { return Q(-0.12, r * P2, 0); }
  // 打出的牌：四人像風車一樣錯開排，每排 8 張，牌才放得大；兩人置中每排 10 張
  riverPos(r, i) { const two = this.v.n === 2, n = two ? 10 : 8, k = two ? RS2 : RS, row = Math.min(2, Math.floor(i / n)), c = i - row * n; return this.place(r, two ? (c - (n - 1) / 2) * k * 1.03 : -CZ + (c + 0.5) * k * 1.03, CZ + k * 0.7 + row * k * 1.375, TD / 2 * k); }
  seatChars(v) {
    v.seats.forEach((s, i) => { const r = this.rel(i); if (r === 0) return; const c = this.ch[i]; if (c && c.k === s.z && c.r === r) return; if (c) this.s.remove(c.o); const n = new Character(s.z); n.r = r; const p = this.place(r, 0, 18.2, r === 2 ? -2.7 : -0.9); n.o.position.copy(p); n.o.rotation.y = r * P2 + Math.PI; n.o.scale.setScalar(r === 2 ? 1.08 : 1.18); this.s.add(n.o); this.ch[i] = n; });
    this.ch.forEach((c, i) => { if (c && (i >= v.n || this.rel(i) === 0)) { this.s.remove(c.o); this.ch[i] = null; } });
    this.r.shadowMap.needsUpdate = true;
  }
  // 只改河裡同張牌的顏色，不重排整桌
  hilite(k) { this.hiK = k; for (const [key, t] of this.pool.m) if (key[0] === 'r') t.tint = k != null && t.k === k ? 1 : 0; this.pool.dirty = true; }
  show(v, snap = false, opt = {}) {
    this.v = v; this.seatChars(v); const want = {}, now = this.now, end = v.phase === 'end' || v.phase === 'over', ev = opt.ev || {};
    const hi = this.hiK;
    for (let s = 0; s < v.n; s++) {
      const r = this.rel(s), handFrom = { p: this.place(r, 0, 12.2, 1.6), q: this.stand(r), s: r === 0 ? 1.2 : 1 };
      v.river[s].forEach((x, i, arr) => { if (x.c) return; const vis = arr.slice(0, i).filter(y => !y.c).length; want[`r${s}_${i}`] = { p: this.riverPos(r, vis), q: this.flat(r, x.t ? 1 : 0), s: v.n === 2 ? RS2 : RS, k: x.k, from: handFrom, hop: 2.2, dur: 0.24, tint: hi === x.k ? 1 : 0 }; });
      // 吃碰槓：右邊開始往左排；花牌在左邊
      let x = r === 3 ? 8.9 : 13.1; const zz = 10.25, sc = v.melds[s].length > 3 ? 1.22 : 1.4;
      v.melds[s].forEach((m, i) => {
        const n4 = m.tiles.length === 4, n = 3; x -= n * sc * 1.02; const bx = x + sc * 0.51;
        m.tiles.forEach((k, j) => { const p4 = n4 && j === 3, down = m.t === 'ankan' && !p4; const p = this.place(r, bx + (p4 ? 1 : j) * sc * 1.02, zz, TD / 2 * sc + (p4 ? TD * sc : 0)); const src = v.lastDiscard ? this.place(this.rel(m.from ?? s), 0, 5.5, 1) : this.place(r, 0, 12, 1); want[`m${s}_${i}_${j}`] = { p, q: down ? new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r * P2, 0)).multiply(Q(P2, 0, 0)) : this.flat(r), s: sc, k: down ? -1 : k, from: { p: m.got === k && j === (m.t === 'chi' ? 1 : 2) ? src : this.place(r, (j - 1) * 1.2, 12, 1.4), q: this.stand(r), s: 1 }, dur: 0.36, hop: 0.8, tint: hi === k ? 1 : 0 }; });
        x -= 0.28;
      });
      v.flowers[s].forEach((k, i) => { const fx = [-8.6, -8.2, -12.9, -12.9][r], fit = (x - fx - 0.2) / (v.flowers[s].length * 1.03), row2 = fit < 0.6, fs = row2 ? 0.8 : Math.min(1.2, fit), p = this.place(r, fx + i * fs * 1.03, row2 ? zz - 1.7 : zz + 0.1, TD / 2 * fs); want[`f${s}_${i}`] = { p, q: this.flat(r), s: fs, k, from: handFrom, hop: 1.5, dur: 0.4, delay: snap ? 0 : i * 0.05 }; });
      if (r !== 0) {
        const h = v.hands[s], n = Array.isArray(h) ? h.length : h, w = n * 1.02, off = (v.melds[s].length ? -0.2 : 0);
        for (let i = 0; i < n; i++) { const px = (i - (n - 1) / 2) * 1.02 + off; want[`h${s}_${i}`] = end && Array.isArray(h) ? { p: this.place(r, px, 12.35, TD / 2), q: this.flat(r), k: h[i], dur: 0.4, delay: i * 0.015 } : { p: this.place(r, px, 12.5, TH / 2), q: this.stand(r), k: -1, from: { p: this.place(r, px, 12.5, 4.2), q: this.stand(r) }, delay: (opt.deal ? Math.floor(i / 4) * 0.22 + r * 0.05 : 0), dur: 0.3 }; }
        if (v.phase === 'play' && v.turn === s && v.drawn != null) want[`d${s}`] = { p: this.place(r, w / 2 + off + 1.0, 12.5, TH / 2), q: this.stand(r), k: -1, from: { p: this.place(r, w / 2 + off + 1.0, 12.5, 3.2), q: this.stand(r) }, dur: 0.26, delay: opt.deal ? 1.2 : 0 };
      }
      if (end && v.result && !v.result.flow) for (const w of v.result.wins) if (w.s === s && r !== 0 && !isFl(w)) { const n = v.hands[s].length; want[`w${s}`] = { p: this.place(r, (n / 2) * 1.02 + 1.0, 12.35, TD / 2), q: this.flat(r), k: v.result.k, from: { p: V(0, 3, 0), q: this.flat(r) }, dur: 0.4, hop: 2, tint: 1 }; }
    }
    // 剩下的牌牆：縮小圍在中央，摸一張少一張
    const total = v.left + (v.n === 4 ? 16 : 8), per = Math.ceil(total / 2), sc = 0.43; let c = 0;
    for (let side = 0; side < 4; side++) for (let i = 0; i < 11 && c < per; i++, c++) for (let l = 0; l < 2; l++) { if (c * 2 + l >= total) break; const p = this.place(side, (i - 5) * sc * 1.04 + 0.28, 2.72, sc * TD * (l + 0.5)); want[`w_${c}_${l}`] = { p, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, side * P2, 0)).multiply(Q(P2, 0, 0)), s: sc, k: -1 }; }
    if (opt.deal) this.pool.m.clear(); // 新的一局：上一局的牌全部收掉
    this.pool.sync(want, now, snap);
    // 報聽的人：整排手牌發出五行光環（默聽不會顯示給別人看）
    for (let r = 1; r < 4; r++) { const s = v.seats.findIndex((_, i) => this.rel(i) === r), on = s >= 0 && !end && v.ting[s] ? 1 : 0, n = s >= 0 && typeof v.hands[s] === 'number' ? v.hands[s] : 16, A = this.aura[r - 1]; A.set(on, on ? v.seats[s].z : null, n * 1.02 + 3.4); if (on) { A.o.position.copy(this.place(r, 0, 12.75, 0.05)); A.o.rotation.y = r * P2 + Math.PI; } }
    const L = v.lastDiscard; this.mark.visible = !!(L && v.river[L.s].length && !v.river[L.s].at(-1).c && !end); if (this.mark.visible) { const i = v.river[L.s].filter(y => !y.c).length - 1; this.markP = this.riverPos(this.rel(L.s), i); }
    this.disc(v); this.r.shadowMap.needsUpdate = true; this.shadowUntil = now + 1.6;
  }
  // 自己的手牌：list = [{key,k,x,up,dim}]
  showHand(list, snap) {
    const want = {}; this.hl = list;
    for (const t of list) { const y = (t.up ? 0.34 : 0) + (t.hov ? 0.16 : 0); want[t.key] = { p: V(t.x, y, 0), q: t.flat ? Q(-0.5, 0, 0) : Q(0, 0, 0), k: t.k, from: t.from === 'draw' ? { p: V(t.x, 2.2, 1), q: Q(0.4, 0, 0) } : t.from === 'deal' ? { p: V(t.x, -2.4, 0), q: Q(-0.5, 0, 0) } : null, delay: t.delay || 0, dur: t.from === 'deal' ? 0.34 : 0.17, tint: t.dim ? 2 : t.gold ? 1 : 0 }; }
    if (list.some(t => t.from === 'deal')) this.hand.m.clear();
    this.hand.sync(want, this.now, snap);
  }
  // 螢幕座標 → 第幾張手牌
  pick(x, y) { if (!this.hl) return -1; let b = -1, bd = 1e9; for (let i = 0; i < this.hl.length; i++) { const a = this.hp(this.hl[i].x, 0), e = this.hp(this.hl[i].x + 0.5, 0), hw = Math.abs(e.x - a.x), hh = hw * TH / TW * 1.35; const dx = Math.abs(x - a.x); if (dx <= hw * 1.01 && y > a.y - hh * 1.35 && dx < bd) { bd = dx; b = i; } } return b; }
  hp(x, y) { const p = V(x, y, 0.4).project(this.hcam); return { x: (p.x + 1) / 2 * this.w, y: (1 - p.y) / 2 * this.h }; }
  screen(p) { const q = p.clone().project(this.cam); return { x: (q.x + 1) / 2 * this.w, y: (1 - q.y) / 2 * this.h }; }
  headPos(s) { const c = this.ch[s]; if (!c) return { x: this.w / 2, y: this.h * 0.62 }; return this.screen(c.o.localToWorld(V(0, 7.4, 0))); }
  disc(v) {
    const g = this.dc.getContext('2d'), S = 512; g.clearRect(0, 0, S, S); const F = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < v.n; i++) {
      const r = this.rel(i), on = v.phase === 'play' ? v.turn === i : v.phase === 'claim' && v.claim.from === i; g.save(); g.translate(256, 256); g.rotate(-r * P2);
      g.fillStyle = on ? '#f0a51e' : '#262a33'; g.beginPath(); g.moveTo(-232, 240); g.lineTo(232, 240); g.lineTo(132, 140); g.lineTo(-132, 140); g.fill();
      g.fillStyle = on ? '#2a1400' : i === v.dealer ? '#ff6a4d' : '#c9cfda'; g.font = `900 92px ${F}`; g.fillText('東南西北'[v.winds[i]], 0, 192); g.restore();
    }
    g.fillStyle = '#0d1015'; g.beginPath(); g.roundRect(128, 128, 256, 256, 26); g.fill(); g.fillStyle = '#8fa0b8'; g.font = `900 52px ${F}`; g.fillText(`${'東南西北'[v.round % 4]}風圈`, 256, 178); g.fillStyle = '#ffe9a8'; g.font = `900 164px ${F}`; g.fillText(v.left, 256, 302);
    this.dt.needsUpdate = true;
  }
  roll(d) { this.dr = { t: this.now, d }; this.dice.forEach(o => { o.visible = true; }); }
  // 自己聽牌：k=1 報聽、0.6 默聽（只有自己看得到）
  myAura(k) { const v = this.v; if (v) { const n = v.melds[v.you].length; this.mine.u.cut.value = n ? 0.95 - n * 0.145 : 2; } if (v) this.mine.set(k * 0.7, v.seats[v.you].z, (this.handN || 17) * HP + 1.4); }
  blast(f) { this.pool.blast(this.now, f); }
  act(s, mood, d) { const c = this.ch[s]; if (c) c.play(mood, d); }
  look(s) { this.ch.forEach((c, i) => { if (!c) return; if (i === s || s == null) { c.look = 0; return; } const d = (this.rel(s) - c.r + 4) % 4; c.look = d === 1 ? -0.5 : d === 3 ? 0.5 : 0; }); }
  burst(s, el, big) {
    const r = this.rel(s), p = big ? this.place(r, 0, 8, 1.5) : this.place(r, r === 0 ? 6 : 5, 10, 1), c = new THREE.Color(EL[el].c), c2 = new THREE.Color(EL[el].c2), n = big ? 260 : 90;
    for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = (big ? 9 : 6) * (0.3 + Math.random()), q = Math.random() < 0.5 ? c : c2; const up = { water: 11, fire: 9, wood: 5, earth: 8, metal: 10 }[el] * (0.4 + Math.random() * 0.8); this.ps.push({ p: p.clone(), v: V(Math.cos(a) * v, up, Math.sin(a) * v), g: { water: 26, fire: -3, wood: 7, earth: 30, metal: 18 }[el], c: q, t: 0, l: (big ? 1.5 : 0.9) * (0.6 + Math.random() * 0.6), w: el === 'wood' ? 5 : 0 }); }
    if (this.ps.length > this.pn) this.ps.splice(0, this.ps.length - this.pn);
    this.ring.position.copy(p); this.ring.position.y = 0.15; this.ring.material.color.copy(c); this.rt = { t: this.now, b: big ? 13 : 6 }; this.ring.visible = true; this.shake = Math.max(this.shake, big ? 0.7 : 0.28);
  }
  frame() {
    const dt = Math.min(0.05, this.clock.getDelta()), raw = dt; this.now += dt; const now = this.now;
    // 太慢就自動降解析度，維持順暢
    if (this.live) { this.slow += raw > 0.029 ? 1 : -0.6; if (this.slow < 0) this.slow = 0; this.fast = raw < 0.02 ? (this.fast || 0) + 1 : 0; const top = Math.min(window.devicePixelRatio || 1, this.maxPR); if (this.slow > 50 && this.pr > 0.9) { this.prCap = Math.max(0.85, this.pr * 0.82); this.slow = 0; this.fast = 0; this.size(this.w, this.h); } else if (this.fast > 900 && this.pr < top) { this.prCap = Math.min(top, this.pr * 1.12); this.fast = 0; this.size(this.w, this.h); } }
    if (this.pool.update(now)) this.r.shadowMap.needsUpdate = true; this.hand.update(now);
    this.fc = (this.fc || 0) + 1; if (now < (this.shadowUntil || 0) || this.fc % 12 === 0) this.r.shadowMap.needsUpdate = true;
    for (const a of this.aura) a.update(dt); this.mine.update(dt);
    for (const c of this.ch) if (c) c.update(dt);
    if (this.mark.visible && this.markP) { this.mark.position.set(this.markP.x, 2 + Math.sin(now * 5) * 0.18, this.markP.z); this.mark.rotation.y = now * 2; }
    if (this.dr) { const t = now - this.dr.t; this.dice.forEach((o, i) => { const q = Math.min(1, t / 0.9), e = ease(q); o.position.set((i - 1) * 1.1 * e, 0.8 + Math.abs(Math.sin(q * 9)) * 2.6 * (1 - q), 0.2 * (i - 1) * e); const f = FACE[this.dr.d[i]]; o.quaternion.setFromEuler(EU.set(f[0] + (1 - e) * 14, (1 - e) * 9 + i, f[2] + (1 - e) * 11)); if (q >= 1) o.quaternion.copy(Q(0, i * 0.7, 0)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...f))); if (t > 2.4) o.visible = false; }); if (t > 2.4) this.dr = null; }
    if (this.ps.length || this.pAlive) { this.pAlive = this.ps.length > 0; this.ps = this.ps.filter(p => (p.t += dt) < p.l); for (let i = 0; i < this.pn; i++) { const p = this.ps[i]; if (!p) { this.pp[i * 3 + 1] = -99; continue; } p.v.y -= p.g * dt; p.p.addScaledVector(p.v, dt); if (p.w) p.p.x += Math.sin(p.t * 9 + i) * dt * p.w; if (p.p.y < 0.1) { p.p.y = 0.1; p.v.y *= -0.3; } const f = 1 - p.t / p.l; const pp = this.pp; pp[i * 3] = p.p.x; pp[i * 3 + 1] = p.p.y; pp[i * 3 + 2] = p.p.z; const pc = this.pc; pc[i * 3] = p.c.r * f; pc[i * 3 + 1] = p.c.g * f; pc[i * 3 + 2] = p.c.b * f; } this.pts.geometry.attributes.position.needsUpdate = this.pts.geometry.attributes.color.needsUpdate = true; }
    if (this.rt) { const t = (now - this.rt.t) / 0.7; if (t >= 1) { this.ring.visible = false; this.rt = null; } else { this.ring.scale.setScalar(1 + ease(t) * this.rt.b); this.ring.material.opacity = (1 - t) * 0.5; } }
    this.shake *= Math.exp(-dt * 7); const k = this.shake; if (this.base) { this.cam.position.set(this.base.x + Math.sin(now * 0.25) * 0.25 + Math.sin(now * 61) * k * 0.5, this.base.y + Math.sin(now * 53) * k * 0.5, this.base.z); this.cam.lookAt(this.at); }
    this.r.clear(); this.r.render(this.s, this.cam); this.r.clearDepth(); if (!this.hideHand) this.r.render(this.hs, this.hcam);
  }
}
// 骰子六面：+x -x +y -y +z -z = 3 4 1 6 2 5
const FACE = { 1: [0, 0, 0], 6: [Math.PI, 0, 0], 2: [-P2, 0, 0], 5: [P2, 0, 0], 3: [0, 0, P2], 4: [0, 0, -P2] };
let dm = null;
function diceMats() {
  if (dm) return dm; const D = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] };
  const one = n => new THREE.MeshStandardMaterial({ roughness: 0.25, map: canvas(128, 128, g => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 128, 128); g.fillStyle = n === 1 || n === 4 ? '#d21f1f' : '#1c2a55'; for (const [x, y] of D[n]) { g.beginPath(); g.arc(32 + x * 32, 32 + y * 32, n === 1 ? 21 : 13, 0, 7); g.fill(); } }) });
  const m = [3, 4, 1, 6, 2, 5].map(one); return (dm = m);
}
