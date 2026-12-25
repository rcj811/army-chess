// 吹牛骰子 3D 牌桌：紅漆骰盅、圓角骰子。骰盅蓋著搖、自己的盅掀開給自己看、開牌時全部掀起來一顆一顆數
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Stage, THREE, canvas, tex, cloth, ease } from '../../shared/parlor/stage.js';
import { snd, rattle } from '../../shared/parlor/sfx.js';
const PIP = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
export function side(n, px = 192) {
  const cv = canvas(px), g = cv.getContext('2d'); g.fillStyle = '#fbf6ea'; g.fillRect(0, 0, px, px); const r = (n === 1 ? 0.17 : 0.092) * px, c = n === 1 || n === 4 ? '#cf2a22' : '#1b1d24';
  for (const [x, y] of PIP[n]) { const cx = px / 2 + x * px * 0.235, cy = px / 2 + y * px * 0.235, q = g.createRadialGradient(cx - r * 0.2, cy - r * 0.35, r * 0.1, cx, cy, r); q.addColorStop(0, n === 1 || n === 4 ? '#8f1510' : '#000'); q.addColorStop(1, c); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(cx, cy + r * 0.12, r * 1.07, 0, 7); g.fill(); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); } return cv;
}
const UP = { 1: [0, 0], 6: [Math.PI, 0], 2: [0, Math.PI / 2], 5: [0, -Math.PI / 2], 3: [-Math.PI / 2, 0], 4: [Math.PI / 2, 0] };   // 讓這一面朝上要怎麼轉（x, z）
const quat = (f, yaw) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(UP[f][0], 0, UP[f][1])));
const SPOT = [[-0.62, -0.42], [0.55, -0.6], [0, 0.12], [-0.6, 0.66], [0.66, 0.5]];
export class Table {
  constructor(el) {
    const s = this.s = new Stage(el, { elev: 50, fov: 28, sun: [-6, 15, 7], reach: 12, env: 0.4, exposure: 0.88 }), phys = o => new THREE.MeshPhysicalMaterial(o); this.seats = []; this.n = 0;
    // BoxGeometry 六面順序 +x -x +y -y +z -z → 對應點數 2 5 1 6 3 4
    this.dm = [2, 5, 1, 6, 3, 4].map(n => phys({ map: tex(side(n)), roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.2 })); this.dg = new RoundedBoxGeometry(0.86, 0.86, 0.86, 4, 0.13);
    const top = canvas(1024), g = top.getContext('2d'); g.fillStyle = g.createPattern(cloth('#14575a', 256, 12), 'repeat'); g.fillRect(0, 0, 1024, 1024); g.strokeStyle = '#e8b64c'; g.lineWidth = 5; for (const r of [470, 456]) { g.beginPath(); g.arc(512, 512, r, 0, 7); g.stroke(); }
    g.lineWidth = 3; g.globalAlpha = 0.5; for (let i = 0; i < 48; i++) { const a = i * Math.PI / 24; g.beginPath(); g.arc(512 + Math.cos(a) * 428, 512 + Math.sin(a) * 428, 26, a + 2.2, a + 5.6); g.stroke(); }
    this.felt = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshStandardMaterial({ map: tex(top), roughness: 0.94 })); this.felt.rotation.x = -Math.PI / 2; this.felt.receiveShadow = true;
    this.rim = new THREE.Mesh(new THREE.LatheGeometry([[0.985, -0.01], [1, 0.16], [1.03, 0.22], [1.065, 0.16], [1.075, -0.1], [1.05, -0.5]].map(p => new THREE.Vector2(...p)).reverse(), 96), phys({ color: '#5b2c17', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15, side: THREE.DoubleSide })); this.rim.castShadow = true; this.rim.receiveShadow = true; s.sc.add(this.felt, this.rim);
    const cup = [[0, 2.0], [0.95, 2.0], [1.08, 1.92], [1.14, 1.75], [1.3, 0.3], [1.42, 0.24], [1.46, 0.1], [1.42, 0], [1.28, 0], [1.2, 0.2], [1.02, 1.8], [0, 1.86]]; this.cg = new THREE.LatheGeometry(cup.map(p => new THREE.Vector2(...p)).reverse(), 56); this.cm = phys({ color: '#a01712', roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide });
    this.gold = phys({ color: '#e7b549', metalness: 1, roughness: 0.25 }); this.bg = [new THREE.TorusGeometry(1.31, 0.045, 10, 56), new THREE.TorusGeometry(1.15, 0.035, 10, 56), new THREE.CylinderGeometry(0.42, 0.46, 0.12, 40)]; this.glow = new THREE.MeshBasicMaterial({ color: '#ffd45e', transparent: true, opacity: 0.95, toneMapped: false }); this.gg = new THREE.RingGeometry(0.62, 0.74, 32);
    s.onSize = () => this.place();
  }
  setup(n, me) {
    for (const p of this.seats) this.s.sc.remove(p.cup, ...p.dice, ...p.rings); this.n = n; this.me = me;
    this.seats = Array.from({ length: n }, () => {
      const cup = new THREE.Group(), b = new THREE.Mesh(this.cg, this.cm); b.castShadow = b.receiveShadow = true; cup.add(b); [[0, 0.24], [1, 1.72], [2, 2.02]].forEach(([k, y]) => { const m = new THREE.Mesh(this.bg[k], this.gold); if (k < 2) m.rotation.x = Math.PI / 2; m.position.y = y; m.castShadow = true; cup.add(m); });
      const dice = SPOT.map(() => { const d = new THREE.Mesh(this.dg, this.dm); d.castShadow = d.receiveShadow = true; d.visible = false; return d; }), rings = SPOT.map(() => { const r = new THREE.Mesh(this.gg, this.glow); r.rotation.x = -Math.PI / 2; r.visible = false; return r; }); this.s.sc.add(cup, ...dice, ...rings); return { cup, dice, rings, yaw: SPOT.map(() => 0), jit: SPOT.map(() => [0, 0]), v: [] };
    }); this.s.w = 0; this.s.resize();
  }
  place() {
    if (!this.n) return; const s = this.s, tall = s.w < s.h * 1.05, rx = tall ? 5.1 : 8.2, rz = tall ? 6.2 : 5; this.felt.scale.set(rx, rz, 1); this.rim.scale.set(rx, 3, rz);
    this.seats.forEach((p, i) => { const k = (i - this.me + this.n) % this.n, a = Math.PI / 2 + k * 2 * Math.PI / this.n; p.x = k ? Math.cos(a) * (rx - 1.9) : 0; p.z = k ? Math.sin(a) * (rz - 1.75) : rz - 1.55; if (k && this.n > 4 && !tall) p.x *= 1.04; }); s.finish(); this.lay(); if (this.stage === 'show' && this.last) this.count(this.last, 0);
    s.pts = Array.from({ length: 20 }, (_, i) => new THREE.Vector3(Math.cos(i * Math.PI / 10) * rx * 1.04, i > 10 ? 1.9 * (tall ? 0.6 : 1) : 0, Math.sin(i * Math.PI / 10) * rz * 1.04)); s.pad = [this.s.h < 420 ? 40 : 60, 4, 4, 4]; s.elev = tall ? 54 : 48;
  }
  /** 依目前狀態直接擺好（不含動畫） */
  lay() {
    this.seats.forEach((p, i) => { const mine = i === this.me, out = p.out, open = this.stage === 'show', shake = this.stage === 'shake'; p.cup.visible = !out; p.cup.rotation.set(0, 0, 0); p.cup.position.set(p.x, 0, p.z);
      p.cup.scale.setScalar(1); if ((mine && !shake) || open) p.cup.visible = false;
      p.dice.forEach((d, k) => { const f = p.v[k]; d.visible = !out && !!f && (open || (mine && !shake)); if (f) this.die(p, k, 0); p.rings[k].visible = false; }); }); this.s.dirty = true;
  }
  die(p, k, y) { const mine = this.seats[this.me] === p, d = p.dice[k], sc = mine ? 1.12 : 0.92; if (mine) d.position.set(p.x + (k - 2) * 1.12, 0.43 * sc + y, p.z); else d.position.set(p.x + SPOT[k][0] * 1.05 + p.jit[k][0], 0.43 * sc + y, p.z + SPOT[k][1] * 1.05 + p.jit[k][1]); d.scale.setScalar(sc); d.quaternion.copy(quat(p.v[k], mine ? p.yaw[k] * 0.12 : p.yaw[k])); }
  update(v, anim) {
    const s = this.s, was = this.stage; s.finish(); this.stage = v.stage; this.last = v; this.seats.forEach((p, i) => { p.out = !v.dice[i].length; p.v = v.dice[i]; if (v.stage === 'shake') { p.yaw = SPOT.map(() => (Math.random() - 0.5) * 2.2); p.jit = SPOT.map(() => [(Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.14]); } });
    if (!anim) { this.lay(); if (v.stage === 'show') this.count(v, 0); return; }
    if (v.stage === 'shake') { this.lay(); rattle('dice', 1500, 26); this.seats.forEach((p, i) => { if (p.out) return; const a = i * 1.7; s.tween(1700, k => { const e = Math.sin(Math.min(1, k * 1.15) * Math.PI), t = k * 34 + a; p.cup.position.set(p.x + Math.sin(t) * 0.34 * e, Math.abs(Math.sin(t * 0.5)) * 0.3 * e, p.z + Math.cos(t * 0.8) * 0.18 * e); p.cup.rotation.set(Math.cos(t) * 0.12 * e, 0, Math.sin(t) * 0.16 * e); }, { e: ease.lin, done: () => { p.cup.position.set(p.x, 0, p.z); p.cup.rotation.set(0, 0, 0); if (i === this.me) snd('cup'); } }); }); return; }
    if (v.stage === 'bid' && was === 'shake') { this.lay(); const p = this.seats[this.me]; if (p.out) return; p.cup.visible = true; s.tween(620, k => { p.cup.position.set(p.x + 2.6 * k, 3.4 * k, p.z + 1.2 * k); p.cup.rotation.set(-0.8 * k, 0, -0.7 * k); p.cup.scale.setScalar(1 - k * k * 0.999); }, { done: () => { p.cup.visible = false; p.cup.scale.setScalar(1); } }); return; }
    if (v.stage === 'show' && was !== 'show') { this.lay(); this.seats.forEach((p, i) => { if (p.out || i === this.me) return; p.cup.visible = true; const x = p.x, z = p.z, l = Math.hypot(x, z) || 1; s.tween(620, k => { p.cup.position.set(x + x / l * 2.6 * k, 3.6 * k, z + z / l * 1.6 * k); p.cup.rotation.set(-z / l * k * 0.9, 0, -x / l * k * 0.9); p.cup.scale.setScalar(1 - k * k * 0.999); }, { delay: 120 + i * 90, done: () => { p.cup.visible = false; p.cup.scale.setScalar(1); } }); }); this.count(v, 1100); return; }
    this.lay();
  }
  /** 一顆一顆數：中的骰子跳起來、亮金圈 */
  count(v, t0) {
    const { f, w } = v.show; let c = 0; this.seats.forEach(p => p.v.forEach((x, k) => { if (x !== f && !(w && x === 1)) return; const n = ++c, r = p.rings[k], d = p.dice[k]; r.position.set(d.position.x, 0.02, d.position.z); r.scale.setScalar(d.scale.x); this.s.tween(300, q => { this.die(p, k, Math.sin(q * Math.PI) * 0.9); r.visible = q > 0.4; }, { delay: t0 ? t0 + n * 230 : 0, e: ease.lin, done: () => { r.visible = true; if (t0) { snd('dice', { pitch: 1 + n * 0.04 }); if (this.onCount) this.onCount(n); } } }); })); if (!t0) this.s.finish();
  }
  spot(i) { const p = this.seats[i]; return this.s.at(p.x, i === this.me ? 0 : 2.1, p.z); }
  stop() { this.s.stop(); }
}
