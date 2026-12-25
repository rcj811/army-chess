// 彈珠跳棋 3D 棋盤：圓木盤、星形彩繪、每個孔都有凹槽。棋盤會轉，自己的家永遠在下面
import { Stage, THREE, canvas, tex, ease } from '../../shared/parlor/stage.js';
import { grain } from '../../gomoku/src/wood.js';
import { snd } from '../../shared/parlor/sfx.js';
import { CELLS, HOME } from './rules.js';
import { layers, COLOR, SUN } from './glass.js';
const P = CELLS.map(([q, r]) => [q + r / 2, r * 0.8660254]), RAD = 8.35, Y = 0.3;
export const BOARDS = [['oak', '原木'], ['night', '黑檀'], ['mint', '薄荷']];
function face(px, kind, spin) {
  const cv = canvas(px), g = cv.getContext('2d'), u = px / (RAD * 2), W = { oak: [[232, 188, 122], [186, 130, 68]], night: [[78, 58, 48], [34, 24, 20]], mint: [[188, 224, 206], [156, 202, 182]] }[kind];
  g.drawImage(grain(px, px, { seed: 8, rings: kind === 'mint' ? 8 : 26, light: W[0], dark: W[1] }), 0, 0); g.translate(px / 2, px / 2); g.rotate(spin);
  const v = g.createRadialGradient(0, 0, px * 0.2, 0, 0, px * 0.5); v.addColorStop(0, 'rgba(255,255,255,.1)'); v.addColorStop(1, 'rgba(30,10,0,.28)'); g.fillStyle = v; g.beginPath(); g.arc(0, 0, px / 2, 0, 7); g.fill();
  const dark = kind === 'night', ink = dark ? 'rgba(255,226,170,.75)' : 'rgba(74,40,14,.72)';
  for (let t = 0; t < 6; t++) { // 六個尖角的彩繪三角
    const h = HOME[t].map(i => P[i]), cx = h.reduce((a, p) => a + p[0], 0) / 10, cy = h.reduce((a, p) => a + p[1], 0) / 10, far = [...h].sort((a, b) => Math.hypot(b[0] - cx, b[1] - cy) - Math.hypot(a[0] - cx, a[1] - cy)).slice(0, 3).map(([x, y]) => [cx + (x - cx) * 1.52, cy + (y - cy) * 1.52]);
    g.beginPath(); far.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u))); g.closePath(); g.lineJoin = 'round'; g.globalAlpha = dark ? 0.62 : 0.72; g.fillStyle = COLOR[t]; g.strokeStyle = COLOR[t]; g.lineWidth = 0.16 * u; g.fill(); g.stroke(); g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 0.05 * u; g.stroke();
  }
  g.strokeStyle = ink; g.lineWidth = 0.035 * u; for (let i = 0; i < 121; i++) for (let j = i + 1; j < 121; j++) if (Math.abs(Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) - 1) < 0.01) { g.beginPath(); g.moveTo(P[i][0] * u, P[i][1] * u); g.lineTo(P[j][0] * u, P[j][1] * u); g.stroke(); }
  g.rotate(-spin); for (const [x0, y0] of P) { const x = (x0 * Math.cos(spin) - y0 * Math.sin(spin)) * u, y = (x0 * Math.sin(spin) + y0 * Math.cos(spin)) * u, r = 0.33 * u, q = g.createRadialGradient(x - r * 0.2, y - r * 0.35, r * 0.1, x, y, r); q.addColorStop(0, dark ? '#0d0806' : '#5a341a'); q.addColorStop(0.75, dark ? '#241712' : '#87552d'); q.addColorStop(1, dark ? '#5d4334' : '#c99659'); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,244,214,.6)'; g.lineWidth = 0.03 * u; g.beginPath(); g.arc(x, y, r, 0.3, 2.5); g.stroke(); }
  return cv;
}
export class Board {
  constructor(el, { tips, me, style, board, onPick }) {
    const s = this.s = new Stage(el, { elev: 54, fov: 24, sun: SUN, power: 2.5, reach: 10, env: 0.45, exposure: 0.86 }); this.tips = tips; this.spin = -tips[me] * Math.PI / 3; const c = Math.cos(this.spin), n = Math.sin(this.spin); this.p = P.map(([x, z]) => [x * c - z * n, x * n + z * c]);
    this.top = new THREE.Mesh(new THREE.CircleGeometry(RAD, 96), new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25 })); this.top.rotation.x = -Math.PI / 2; this.top.receiveShadow = true;
    this.rim = new THREE.Mesh(new THREE.LatheGeometry([[RAD - 0.02, -0.02], [RAD, 0.1], [RAD + 0.12, 0.24], [RAD + 0.34, 0.26], [RAD + 0.5, 0.1], [RAD + 0.5, -0.5], [RAD + 0.3, -0.74], [0, -0.74]].map(q => new THREE.Vector2(...q)).reverse(), 96), new THREE.MeshPhysicalMaterial({ roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.2 })); this.rim.castShadow = this.rim.receiveShadow = true;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.4 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.75; fl.receiveShadow = true; s.sc.add(this.top, this.rim, fl);
    const mk = (geo, col, y) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.visible = false; s.sc.add(m); return m; };
    const rg = new THREE.RingGeometry(0.35, 0.47, 36), dg = new THREE.CircleGeometry(0.24, 28); this.dots = P.map((_, i) => { const m = mk(dg, '#ffe27a', 0.02); m.position.x = this.p[i][0]; m.position.z = this.p[i][1]; return m; }); this.sel = mk(rg, '#ffe27a', 0.03); this.from = mk(rg, '#ffffff', 0.025);
    this.trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.18, gapSize: 0.12, transparent: true, opacity: 0.8, toneMapped: false })); this.trail.visible = false; s.sc.add(this.trail);
    { // 每顆珠子腳下的接觸陰影：跳起來時會變小
      const cv = canvas(128), g = cv.getContext('2d'), q = g.createRadialGradient(64, 64, 18, 64, 64, 64); q.addColorStop(0, 'rgba(30,12,2,.85)'); q.addColorStop(0.55, 'rgba(30,12,2,.42)'); q.addColorStop(1, 'rgba(30,12,2,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
      const geo = new THREE.PlaneGeometry(1.5, 1.5); geo.rotateX(-Math.PI / 2); this.ao = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ map: tex(cv), transparent: true, depthWrite: false }), tips.length * 10); this.ao.frustumCulled = false; this.ao.renderOrder = -1; s.sc.add(this.ao); }
    this.o = new THREE.Object3D(); this.b = null; this.board(board); this.style = style; this.im = []; s.onSize = (w, h) => { const small = w < 620 || h < 480, a = RAD + 0.5; s.elev = small ? 68 : 54; s.pts = (small ? this.p.map(([x, z]) => [x * 1.045, 0.4, z * 1.045]) : Array.from({ length: 24 }, (_, i) => [Math.cos(i * Math.PI / 12) * a, 0.2, Math.sin(i * Math.PI / 12) * a])).map(q => new THREE.Vector3(...q)); }; s.w = 0; s.pad = [4, 4, 6, 4]; s.resize();
    s.r.domElement.addEventListener('pointerup', e => { const p = s.ground(e, 0.25); if (!p) return; let b = -1, d = 0.62, hb = -1, hd = 0.85; this.p.forEach(([x, z], i) => { const k = Math.hypot(x - p.x, z - p.z); if (k < d) { d = k; b = i; } if (k < hd && this.hot && this.hot.has(i)) { hd = k; hb = i; } }); onPick(hb >= 0 && !(this.hot && this.hot.has(b)) && (b < 0 || hd < d + 0.35) ? hb : b); });   // 手指粗也點得到：優先算能點的孔
  }
  board(k) { if (this.top.material.map) this.top.material.map.dispose(); this.top.material.map = tex(face(this.s.lite ? 1024 : 1800, k, this.spin)); this.top.material.needsUpdate = true; this.rim.material.color.set({ oak: '#a8682f', night: '#3a2720', mint: '#e9f2ea' }[k]); this.s.dirty = true; }
  marbles(style) { for (const m of this.im.flat()) { this.s.sc.remove(m); m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); m.material.dispose(); m.dispose(); } this.style = style; this.im = this.tips.map(t => layers(Array.isArray(style) ? style[t] : style, t, this.s.lite).map((l, k) => { const m = new THREE.InstancedMesh(l.geo, l.mat, 10); m.castShadow = !!l.shadow; m.frustumCulled = false; m.renderOrder = k; this.s.sc.add(m); return m; })); if (this.b) this.lay(this.b); }
  set(s, k, x, y, z, roll = 0) { const o = this.o; o.position.set(x, y, z); o.rotation.set(roll, k * 2.1 + s, k * 0.7); o.updateMatrix(); for (const m of this.im[s]) { m.setMatrixAt(k, o.matrix); m.instanceMatrix.needsUpdate = true; } o.position.set(x + 0.07, 0.012, z + 0.05); o.rotation.set(0, 0, 0); o.scale.setScalar(Math.max(0.35, 1 - (y - Y) * 0.5)); o.updateMatrix(); o.scale.setScalar(1); this.ao.setMatrixAt(s * 10 + k, o.matrix); this.ao.instanceMatrix.needsUpdate = true; this.s.dirty = true; }
  lay(b) { this.b = b.slice(); this.slot = {}; const n = this.tips.map(() => 0); b.forEach((v, i) => { if (v) { const s = v - 1, k = n[s]++; this.slot[i] = [s, k]; this.set(s, k, this.p[i][0], Y, this.p[i][1]); } }); }
  show(b, last, anim) {
    this.s.finish(); this.pick(-1, []); if (!anim || !this.b) { this.lay(b); this.mark(last); return 0; } const path = last.path, a = path[0], z = path.at(-1), at = this.slot[a]; if (!at) { this.lay(b); this.mark(last); return 0; }
    this.b = b.slice(); delete this.slot[a]; this.slot[z] = at; const [s, k] = at, hop = path.length > 2 || Math.hypot(P[a][0] - P[path[1]][0], P[a][1] - P[path[1]][1]) > 1.2, T = hop ? 290 : 260; this.mark(null);
    for (let i = 1; i < path.length; i++) { const [x0, z0] = this.p[path[i - 1]], [x1, z1] = this.p[path[i]], L = Math.hypot(x1 - x0, z1 - z0); this.s.tween(T, q => this.set(s, k, x0 + (x1 - x0) * q, Y + (hop ? Math.sin(q * Math.PI) * (0.75 + L * 0.14) : Math.sin(q * Math.PI) * 0.12), z0 + (z1 - z0) * q, (i + q) * 2.4), { delay: (i - 1) * (T + 20), e: hop ? ease.lin : ease.io, done: () => { snd('glass', { v: 0.9, pitch: 1 + i * 0.045 }); if (i === path.length - 1) { this.set(s, k, x1, Y, z1); this.mark(last); } } }); }
    return (path.length - 1) * (T + 20);
  }
  mark(last) { this.trail.visible = this.from.visible = !!last; if (last) { const a = last.path[0]; this.from.position.x = this.p[a][0]; this.from.position.z = this.p[a][1]; this.trail.geometry.dispose(); this.trail.geometry = new THREE.BufferGeometry().setFromPoints(last.path.map(i => new THREE.Vector3(this.p[i][0], 0.04, this.p[i][1]))); this.trail.computeLineDistances(); } this.s.dirty = true; }
  /** 選起一顆：浮起來、亮出能去的孔 */
  pick(i, to) { if (this.up != null && this.slot && this.slot[this.up]) this.set(...this.slot[this.up], this.p[this.up][0], Y, this.p[this.up][1]); this.up = i >= 0 ? i : null; this.sel.visible = i >= 0; if (i >= 0) { this.sel.position.x = this.p[i][0]; this.sel.position.z = this.p[i][1]; this.set(...this.slot[i], this.p[i][0], Y + 0.38, this.p[i][1]); } const S = new Set(to); this.dots.forEach((d, k) => { d.visible = S.has(k); }); this.s.dirty = true; }
  cheer(s) { for (const [i, [q, k]] of Object.entries(this.slot)) if (q === s) for (let n = 0; n < 3; n++) this.s.tween(420, t => this.set(s, k, this.p[i][0], Y + Math.sin(t * Math.PI) * 0.9, this.p[i][1], t * 6.28), { delay: 200 + k * 60 + n * 640, e: ease.lin, done: () => snd('glass', { v: 0.4 }) }); }
  stop() { this.s.stop(); }
}
