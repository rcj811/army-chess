// 手搖賓果機：黃銅鐵線籠、胡桃木底座。球有真的碰撞、摩擦、自轉；籠子轉動靠葉片把球帶上去再落下。
// 開號流程：搖 → 慢慢停、籠門剛好轉到正下方 → 門打開，球掉進漏斗 → 沿銅軌滾到前面 → 拿到眼前看號碼 → 放回球槽
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { letter } from './game.js';
export const COL = { B: '#1f6fd6', I: '#d8342b', N: '#e58a00', G: '#178a4c', O: '#7b3fb5' };
const r = 0.132, R = 0.985 - r, GRAV = 30, VANES = 6, H = 1 / 180, DROP = 0.3, ROLL = 0.45, FLY = 0.45, BACK = 0.45;
export const REVEAL = DROP + ROLL + FLY, TAIL = BACK;

// 球面：色底、白圓、細圈、字母和號碼；6 和 9 這類號碼加底線
export function skin(n, W = 512, z = 1) {
  const c = document.createElement('canvas'); c.width = W; c.height = W / 2; const g = c.getContext('2d'), L = letter(n), k = W / 512; g.scale(k, k); g.fillStyle = COL[L]; g.fillRect(0, 0, 512, 256);
  for (const cx of [128, 384]) {
    const x = 0; g.save(); g.translate(cx, 0); g.translate(0, 128); g.scale(z, z); g.translate(0, -128);
    g.fillStyle = '#fffcf2'; g.beginPath(); g.arc(x, 128, 60, 0, 7); g.fill(); g.strokeStyle = COL[L]; g.lineWidth = 2; g.beginPath(); g.arc(x, 128, 54, 0, 7); g.stroke();
    g.fillStyle = '#17122e'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const mid = (t, px, cy) => { g.font = `${px}px Bowlby, sans-serif`; const q = g.measureText(t), w = q.actualBoundingBoxRight + q.actualBoundingBoxLeft, h = q.actualBoundingBoxAscent - q.actualBoundingBoxDescent; g.fillText(t, x - w / 2 + q.actualBoundingBoxLeft, cy + h / 2); };
    mid(String(n), 49, 128); mid(L, 17, 93); if ([6, 9, 66, 68, 61, 16, 19].includes(n)) g.fillRect(x - 15, 155, 30, 4); g.restore();
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function wood() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#6b3a1e'; g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 420; i++) { const y = Math.random() * 512, a = 3 + Math.random() * 14, f = 0.002 + Math.random() * 0.004, p = Math.random() * 6; g.strokeStyle = Math.random() < 0.55 ? `rgba(38,16,6,${0.08 + Math.random() * 0.25})` : `rgba(190,112,60,${0.05 + Math.random() * 0.14})`; g.lineWidth = 0.6 + Math.random() * 2.6; g.beginPath(); for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin(x * f + p) * a); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, V = new T.Vector3(), V2 = new T.Vector3(), N = new T.Vector3(), Q = new T.Quaternion(), M0 = new T.Matrix4(), UP = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), Z = new T.Vector3(0, 0, 1);
const slot = i => new T.Vector3(0.69 - i * 0.276, -1.315, 1.04);

export class Globe {
  constructor(cv) {
    this.cv = cv; this.low = 0; this.quiet = 0; this.slow = 0; const g = this.gl = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' }); g.toneMapping = T.ACESFilmicToneMapping; g.toneMappingExposure = 1.0; g.shadowMap.enabled = true; g.shadowMap.type = T.PCFSoftShadowMap;
    const s = this.sc = new T.Scene(), pm = new T.PMREMGenerator(g); s.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; s.environmentIntensity = 0.62;
    this.cam = new T.PerspectiveCamera(30, 1, 0.1, 30); this.cam.position.set(0, 0.95, 6.15); this.cam.lookAt(0, -0.42, 0.1); s.add(this.cam);
    const key = new T.DirectionalLight('#fff0d2', 2.6); key.position.set(2.4, 5, 3.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2, near: 1, far: 12 }); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; key.shadow.radius = 5; s.add(key);
    const warm = new T.PointLight('#ffb35a', 7, 8); warm.position.set(-2.4, 1.2, 1.8); s.add(warm);
    const brass = new T.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.24 }), old = new T.MeshStandardMaterial({ color: '#a97a2c', metalness: 1, roughness: 0.38 }), w = wood(), walnut = new T.MeshPhysicalMaterial({ map: w, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 }), felt = new T.MeshStandardMaterial({ color: '#7a1420', roughness: 0.95 });
    const add = (geo, m, x = 0, y = 0, z = 0, p = s) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; }, tube = (pts, rad, m = brass, p = s) => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q => new T.Vector3(...q))), 48, rad, 10), m, 0, 0, 0, p);
    // 籠子：繞 X 軸轉。經線是鐵線，緯線是箍，裡面有葉片
    const cage = this.cage = new T.Group(); s.add(cage); const wires = new T.InstancedMesh(new T.TorusGeometry(1, 0.0085, 5, 56, Math.PI), brass, 28), M4 = new T.Matrix4(); wires.castShadow = wires.receiveShadow = true; wires.frustumCulled = false; cage.add(wires);
    for (let i = 0; i < 28; i++) wires.setMatrixAt(i, M4.makeRotationX(i / 28 * Math.PI * 2));
    for (const x of [-0.93, -0.72, -0.4, 0, 0.4, 0.72, 0.93]) { const o = add(new T.TorusGeometry(Math.sqrt(1 - x * x), x ? 0.011 : 0.016, 6, 64), x ? brass : old, x, 0, 0, cage); o.rotation.y = Math.PI / 2; }
    for (let i = 0; i < VANES; i++) { const h = new T.Group(); h.rotation.x = (i + 0.5) / VANES * Math.PI * 2; cage.add(h); const v = add(new T.RingGeometry(0.89, 0.985, 40, 1, Math.PI * 0.17, Math.PI * 0.66), new T.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.3, side: 2 }), 0, 0, 0, h); v.receiveShadow = false; }
    this.doors = [0, Math.PI].map(a => { const h = new T.Group(); h.rotation.x = a; cage.add(h); const hinge = new T.Group(); hinge.position.set(-0.19, -0.99, 0); h.add(hinge); const d = add(new T.BoxGeometry(0.38, 0.018, 0.36), old, 0.19, 0, 0, hinge); d.castShadow = false; add(new T.SphereGeometry(0.028, 12, 8), brass, 0.34, -0.02, 0, hinge); return hinge; });
    for (const x of [-1, 1]) { const c = add(new T.CylinderGeometry(0.3, 0.2, 0.05, 32), brass, x * 0.98, 0, 0, cage); c.rotation.z = -x * Math.PI / 2; const a = add(new T.CylinderGeometry(0.045, 0.045, 0.3, 20), old, x * 1.12, 0, 0, cage); a.rotation.z = Math.PI / 2; }
    // 支架、把手
    for (const x of [-1.16, 1.16]) { for (const z of [-0.5, 0.5]) tube([[x, 0, 0], [x, -0.7, z * 0.55], [x, -1.46, z]], 0.032); const b = add(new T.CylinderGeometry(0.1, 0.1, 0.09, 28), brass, x, 0, 0); b.rotation.z = Math.PI / 2; add(new T.BoxGeometry(0.16, 0.05, 1.22), old, x, -1.46, 0); }
    const crank = this.crank = new T.Group(); crank.position.x = 1.28; s.add(crank); const arm = add(new T.BoxGeometry(0.035, 0.46, 0.06), brass, 0, 0.2, 0, crank); arm.castShadow = true; const gp = add(new T.CapsuleGeometry(0.055, 0.2, 8, 18), new T.MeshPhysicalMaterial({ color: '#a51f1a', roughness: 0.3, clearcoat: 1 }), 0.16, 0.4, 0, crank); gp.rotation.z = Math.PI / 2;
    // 底座、漏斗、軌道、球槽
    add(new T.BoxGeometry(2.75, 0.17, 2.1), walnut, 0, -1.57, 0.26); add(new T.BoxGeometry(2.9, 0.06, 2.24), walnut, 0, -1.68, 0.26); for (const [x, z] of [[-1.3, -0.7], [1.3, -0.7], [-1.3, 1.22], [1.3, 1.22]]) add(new T.SphereGeometry(0.06, 16, 10), brass, x, -1.72, z);
    const fm = new T.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.28, side: 2 }); add(new T.CylinderGeometry(0.3, 0.17, 0.17, 40, 1, true), fm, 0, -1.12, 0); add(new T.TorusGeometry(0.3, 0.014, 10, 40), brass, 0, -1.035, 0).rotation.x = Math.PI / 2; add(new T.CylinderGeometry(0.17, 0.17, 0.29, 36, 1, true, 0.75, Math.PI * 2 - 1.5), fm, 0, -1.345, 0);
    for (const x of [-0.085, 0.085]) tube([[x, -1.3, -0.08], [x, -1.315, 0.25], [x, -1.39, 0.7], [x, -1.425, 0.93]], 0.014); 
    add(new T.BoxGeometry(2.0, 0.035, 0.3), felt, 0, -1.47, 1.04); for (const z of [0.885, 1.195]) { const o = add(new T.CapsuleGeometry(0.016, 1.96, 6, 12), brass, 0, z > 1 ? -1.37 : -1.43, z); o.rotation.z = Math.PI / 2; } for (const x of [-1.01, 1.01]) add(new T.BoxGeometry(0.045, 0.15, 0.34), walnut, x, -1.42, 1.04); for (const x of [-0.9, 0, 0.9]) add(new T.CylinderGeometry(0.01, 0.01, 0.12, 8), brass, x, -1.42, 1.195);
    const fl = add(new T.PlaneGeometry(9, 7), new T.ShadowMaterial({ opacity: 0.38 }), 0, -1.76, 0); fl.rotation.x = -Math.PI / 2; fl.castShadow = false;
    const geo = this.geo = new T.SphereGeometry(r, 24, 16); this.fine = new T.SphereGeometry(r, 72, 48);
    this.b = Array.from({ length: 75 }, (_, i) => { const m = add(geo, new T.MeshPhysicalMaterial({ map: skin(i + 1), roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06 })); const b = { n: i + 1, m, p: new T.Vector3(), v: new T.Vector3(), w: new T.Vector3(), in: true }; this.put(b); m.quaternion.random(); return b; });
    this.om = 0; this.ang = 0; this.spin = null; this.idle = 0; this.acc = 0; this.hero = null; this.rack = []; this.hit = 0; this.onHit = this.onCue = () => {}; for (let i = 0; i < 260; i++) this.step(H); this.sync(1);
    this.eye(); this.path = new T.CatmullRomCurve3([[0, -1.2, 0], [0, -1.2, 0.12], [0, -1.205, 0.3], [0, -1.25, 0.6], [0, -1.282, 0.77]].map(q => new T.Vector3(...q)));
  }
  put(b) { b.p.randomDirection().multiplyScalar(R * 0.9 * Math.cbrt(Math.random())); b.v.set(0, 0, 0); b.w.set(0, 0, 0); }
  eye() { this.near = new T.Vector3(0, 0, -0.98).applyQuaternion(this.cam.quaternion).add(this.cam.position); }
  reskin() { this.quiet = 0; for (const b of this.b) { b.m.material.map.dispose(); b.m.material.map = skin(b.n); } }
  size(w, h) { if (!w || !h) return; this.quiet = 0; this.wh = [w, h]; const dpr = Math.min([2, 1.5, 1.2, 1][this.low], devicePixelRatio || 1); this.gl.setPixelRatio(dpr); this.gl.setSize(w, h, false); const a = w / h, k = Math.tan(15.2 * Math.PI / 180), need = 1.16; this.cam.aspect = a; this.cam.fov = 2 * Math.atan(a < need ? k * need / a : k) * 180 / Math.PI; this.cam.updateProjectionMatrix(); }
  // out：已經開出的球（依順序）；最後幾顆排在球槽裡
  reset(out = []) { this.quiet = 0; this.stopHero(); this.spin = null; this.om = 0; const o = new Set(out); for (const b of this.b) { const i = !o.has(b.n); if (i && !b.in) this.put(b); b.in = b.m.visible = i; } this.rack = out.slice(-6).reverse().map(n => this.b[n - 1]); this.rack.forEach((b, i) => { b.m.visible = true; b.m.position.copy(slot(i)); b.m.quaternion.copy(this.cam.quaternion); }); }
  turn(sec) { const D = Math.PI, want = Math.max(1, Math.round(sec * 0.75 * 4.9 / D)) * D, off = ((this.ang % D) + D) % D; this.spin = { t: 0, sec, d: want - off + (want - off < D * 0.6 ? D : 0) }; }
  draw(n, shake, hold, cb) { this.stopHero(); const b = this.b[n - 1]; b.in = true; b.m.visible = true; this.turn(shake); this.hero = { b, t: 0, shake, hold, cb, at: 0 }; }
  land(b) { b.in = false; this.rack = [b, ...this.rack.filter(x => x && x !== b)]; const o = this.rack.splice(6); o.forEach(x => { x.m.visible = false; }); }
  stopHero() { const h = this.hero; if (!h) return; this.hero = null; if (h.hi) { h.b.m.material.map = h.lo; h.hi.dispose(); h.b.m.geometry = this.geo; } this.land(h.b); if (h.cb) h.cb(); }
  step(dt) {
    const h = this.hero, bs = this.b.filter(b => b.in && !(h && h.at && h.b === b)), n = bs.length, om = this.om, calm = Math.abs(om) < 0.05 && !this.spin ? 5 : 0.12, lure = h && !h.at ? h.b : null;
    for (const b of bs) { b.v.y -= GRAV * dt; if (b === lure && h.t > h.shake * 0.6) { const k = (h.t / h.shake - 0.6) * 2.5; b.v.x -= b.p.x * 60 * k * dt; b.v.z -= b.p.z * 60 * k * dt; b.v.y -= 50 * k * dt; } b.v.multiplyScalar(1 - calm * dt); b.w.multiplyScalar(1 - (calm + 0.4) * dt); b.p.addScaledVector(b.v, dt); }
    for (let i = 0; i < n; i++) { const a = bs[i], ap = a.p, av = a.v, aw = a.w; for (let j = i + 1; j < n; j++) {
      const b = bs[j], bp = b.p, dx = bp.x - ap.x; if (dx > 2 * r || dx < -2 * r) continue; const dy = bp.y - ap.y, dz = bp.z - ap.z, q = dx * dx + dy * dy + dz * dz; if (q >= 4 * r * r || q < 1e-9) continue;
      // 指定的球比較「重」，會把別顆擠開往下沉
      const l = Math.sqrt(q), nx = dx / l, ny = dy / l, nz = dz / l, heavy = lure && h.t > h.shake * 0.6, wa = heavy ? (a === lure ? 0.15 : b === lure ? 0.85 : 0.5) : 0.5, wb = 1 - wa, pen = (2 * r - l) * 0.8; ap.x -= nx * pen * wa; ap.y -= ny * pen * wa; ap.z -= nz * pen * wa; bp.x += nx * pen * wb; bp.y += ny * pen * wb; bp.z += nz * pen * wb;
      let rx = b.v.x - av.x, ry = b.v.y - av.y, rz = b.v.z - av.z; const u = rx * nx + ry * ny + rz * nz; if (u >= 0) continue; const J = -(1 + (u < -0.8 ? 0.62 : 0)) * u; if (-u > this.hit) this.hit = -u;
      // 接觸點的切線速度（含自轉）→ 摩擦力讓球互相帶著轉
      const sx = aw.x + b.w.x, sy = aw.y + b.w.y, sz = aw.z + b.w.z; rx -= u * nx + r * (sy * nz - sz * ny); ry -= u * ny + r * (sz * nx - sx * nz); rz -= u * nz + r * (sx * ny - sy * nx); const tl = Math.sqrt(rx * rx + ry * ry + rz * rz), f = tl > 1e-6 ? Math.min(0.16 * J, tl * 2 / 7) / tl : 0, fx = rx * f, fy = ry * f, fz = rz * f;
      av.x -= nx * J * wa - fx / 2; av.y -= ny * J * wa - fy / 2; av.z -= nz * J * wa - fz / 2; b.v.x += nx * J * wb - fx / 2; b.v.y += ny * J * wb - fy / 2; b.v.z += nz * J * wb - fz / 2;
      const c = 1.25 / r; const tx = (ny * fz - nz * fy) * c, ty = (nz * fx - nx * fz) * c, tz = (nx * fy - ny * fx) * c; aw.x += tx; aw.y += ty; aw.z += tz; b.w.x += tx; b.w.y += ty; b.w.z += tz;
    } }
    for (const b of bs) {
      const { p, v, w } = b, l = p.length();
      // 葉片：跟著籠子轉，把靠邊的球鏟起來
      const rho = Math.hypot(p.y, p.z); if (l > R - 0.1 && rho > 0.45) { const th = Math.atan2(p.z, p.y) - this.ang, st = Math.PI * 2 / VANES; let d = ((th - st / 2) % st + st) % st; if (d > st / 2) d -= st; const s = d * rho; if (Math.abs(s) < r * 0.75) { const sg = Math.sign(s) || 1, ty = -p.z / rho, tz = p.y / rho, push = (r * 0.75 - Math.abs(s)) * 0.35 * sg; p.y += ty * push; p.z += tz * push; const rel = v.y * ty + v.z * tz - om * rho; if (rel * sg < 0) { v.y -= ty * rel * 1.1; v.z -= tz * rel * 1.1; } } }
      if (l > R) {
        N.copy(p).divideScalar(l); p.addScaledVector(N, (R - l) * 0.9); const u = v.dot(N); if (u > 0) { const J = (1 + (u > 0.8 ? 0.5 : 0)) * u; if (u > this.hit) this.hit = u; v.addScaledVector(N, -J); V.crossVectors(w, N).multiplyScalar(r); const rx = v.x + V.x, ry = v.y + V.y + om * p.z, rz = v.z + V.z - om * p.y, d = rx * N.x + ry * N.y + rz * N.z; V.set(rx - d * N.x, ry - d * N.y, rz - d * N.z); const tl = V.length(), f = tl > 1e-6 ? Math.min(0.42 * J + 0.02, tl * 2 / 7) / tl : 0; V.multiplyScalar(-f); v.add(V); w.add(V2.crossVectors(N, V).multiplyScalar(2.5 / r)); }
      }
      if (v.lengthSq() > 64) v.setLength(8);
    }
  }
  sync(dt) { for (const b of this.b) if (b.in && !(this.hero && this.hero.at && this.hero.b === b)) { b.m.position.copy(b.p); const w = b.w.length(); if (w > 0.05 && dt < 1) b.m.quaternion.premultiply(Q.setFromAxisAngle(V.copy(b.w).divideScalar(w), w * dt)); } }
  frame(real) {
    real = Math.min(real, 0.25); const dt = Math.min(real, 0.05), sp = this.spin, h = this.hero;
    // 沒在動就不算也不畫，省電；連續跑不順就降解析度，最後關掉影子
    if (sp || h || this.idle || Math.abs(this.om) > 0.05) this.quiet = 0; else if ((this.quiet += real) > 1.8) return;
    this.slow = real > 0.034 ? this.slow + real : Math.max(0, this.slow - real * 2); if (this.slow > 1.5 && this.low < 3 && this.wh) { this.slow = 0; this.low++; if (this.low === 3) { this.gl.shadowMap.enabled = false; this.sc.traverse(o => { if (o.material) o.material.needsUpdate = true; }); } this.size(...this.wh); }
    if (sp) { const u = sp.t / sp.sec, v = ease(u / 0.15) * ease((1 - u) / 0.35); this.om = sp.d / (sp.sec * 0.75) * v; sp.t += real; if (sp.t >= sp.sec) { this.spin = null; this.om = 0; this.ang = Math.round(this.ang / Math.PI) * Math.PI; } } else if (this.idle) this.om += (this.idle - this.om) * Math.min(1, dt * 2); else this.om *= 1 - Math.min(1, dt * 6);
    this.ang += this.om * real; this.cage.rotation.x = this.crank.rotation.x = this.ang; this.hit = 0; this.acc = Math.min(this.acc + dt, 0.05); while (this.acc >= H) { this.step(H); this.acc -= H; } this.sync(dt); if (this.hit > 1.6) this.onHit(Math.min(1, this.hit / 7));
    let open = 0;
    if (h) {
      h.t += real; const t = h.t - h.shake, m = h.b.m;
      if (t >= 0) {
        if (!h.at) { h.at = 1; h.p0 = m.position.clone(); this.onCue('drop'); }
        open = Math.min(1, t / 0.08) * (1 - ease((t - DROP - 0.1) / 0.3));
        if (t < DROP) { const u = t / DROP; V.set(0, -0.86, 0); if (u < 0.45) m.position.lerpVectors(h.p0, V, ease(u / 0.45)); else m.position.set(0, -0.86 - 0.34 * ((u - 0.45) / 0.55) ** 2, 0); m.quaternion.premultiply(Q.setFromAxisAngle(X, real * 7)); }
        else if (t < DROP + ROLL) { if (h.at < 2) { h.at = 2; this.onCue('roll'); } const u = (t - DROP) / ROLL, s = u * (0.55 + 0.45 * u), o = m.position.clone(); this.path.getPointAt(Math.min(1, s), m.position); m.quaternion.premultiply(Q.setFromAxisAngle(X, o.distanceTo(m.position) / r)); }
        else {
          if (h.at < 3) { h.at = 3; h.q0 = m.quaternion.clone(); h.p1 = m.position.clone(); h.lo = m.material.map; h.hi = m.material.map = skin(h.b.n, 2048); m.geometry = this.fine; }
          const u = ease((t - DROP - ROLL) / FLY), held = t - REVEAL, back = ease((held - h.hold) / BACK); V.copy(this.near); V.y += Math.sin(Math.max(0, held) * 2.2) * 0.004;
          m.position.lerpVectors(h.p1, V, u); m.position.y += Math.sin(u * Math.PI) * 0.16; m.quaternion.slerpQuaternions(h.q0, this.cam.quaternion, u); 
          if (held >= 0 && h.cb) { const f = h.cb; h.cb = null; f(); }
          if (back > 0) { if (h.at < 4) { h.at = 4; this.rack.unshift(null); } m.position.lerp(slot(0), back); m.position.y += Math.sin(back * Math.PI) * 0.1; if (back >= 1) { this.stopHero(); this.onCue('rest'); } }
        }
      }
    }
    for (const d of this.doors) d.rotation.z = 0; if (open) this.doors[Math.abs(Math.round(this.ang / Math.PI)) % 2].rotation.z = -open * 1.9;
    this.rack.forEach((b, i) => { if (!b || (h && h.b === b && this.hero)) return; if (i > 5) { b.m.visible = false; return; } const p = b.m.position, q = slot(i), dx = q.x - p.x; if (Math.abs(dx) > 0.002) { const s = dx * Math.min(1, real * 9); p.x += s; b.m.quaternion.premultiply(Q.setFromAxisAngle(Z, -s / r)); } else { p.copy(q); V.copy(this.cam.position); M0.lookAt(V, p, UP); Q.setFromRotationMatrix(M0); if (b.m.quaternion.angleTo(Q) > 0.01) { b.m.quaternion.slerp(Q, Math.min(1, real * 7)); this.quiet = 0; } } });
    this.gl.render(this.sc, this.cam);
  }
}
