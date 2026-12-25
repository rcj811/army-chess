// 黑白棋 3D 棋盤：胡桃木框、綠絨布、一面黑一面白的棋子，翻面時由近到遠像骨牌一樣掀過去
import { Stage, THREE, canvas, tex, cloth, ease } from '../../shared/parlor/stage.js';
import { grain } from '../../gomoku/src/wood.js';
import { snd } from '../../shared/parlor/sfx.js';
const X = i => (i & 7) - 3.5, Z = i => (i >> 3) - 3.5, R = 0.41, H = 0.15;
function felt(px) {
  const cv = canvas(px), g = cv.getContext('2d'), u = px / 8.4, o = 0.2 * u; g.fillStyle = g.createPattern(cloth('#1a6b43', 256, 13), 'repeat'); g.fillRect(0, 0, px, px);
  const v = g.createRadialGradient(px / 2, px * 0.42, px * 0.1, px / 2, px / 2, px * 0.75); v.addColorStop(0, 'rgba(160,255,190,.16)'); v.addColorStop(1, 'rgba(0,24,12,.42)'); g.fillStyle = v; g.fillRect(0, 0, px, px);
  for (let k = 0; k <= 8; k++) for (const [c, w, d] of [['rgba(190,255,214,.2)', 0.022, 0.018], ['#0b3b24', 0.034, 0]]) { g.strokeStyle = c; g.lineWidth = w * u; const p = o + k * u + d * u; g.beginPath(); g.moveTo(p, o); g.lineTo(p, o + 8 * u); g.moveTo(o, p); g.lineTo(o + 8 * u, p); g.stroke(); }
  g.fillStyle = '#0b3b24'; for (const a of [2, 6]) for (const b of [2, 6]) { g.beginPath(); g.arc(o + a * u, o + b * u, 0.085 * u, 0, 7); g.fill(); } return cv;
}
export class Board {
  constructor(el, onPick) {
    const s = this.s = new Stage(el, { elev: 62, fov: 24, sun: [-6, 15, 3], reach: 8, exposure: 0.8 }), std = o => new THREE.MeshStandardMaterial(o);
    const wd = tex(grain(1024, 128, { seed: 12, rings: 34, light: [132, 78, 42], dark: [66, 32, 15] })), wood = new THREE.MeshPhysicalMaterial({ map: wd, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 });
    const sh = new THREE.Shape(), a = 5.05, r = 0.45; sh.moveTo(-a + r, -a); sh.lineTo(a - r, -a); sh.quadraticCurveTo(a, -a, a, -a + r); sh.lineTo(a, a - r); sh.quadraticCurveTo(a, a, a - r, a); sh.lineTo(-a + r, a); sh.quadraticCurveTo(-a, a, -a, a - r); sh.lineTo(-a, -a + r); sh.quadraticCurveTo(-a, -a, -a + r, -a);
    const hole = new THREE.Path(), h = 4.2; hole.moveTo(-h, -h); hole.lineTo(-h, h); hole.lineTo(h, h); hole.lineTo(h, -h); hole.closePath(); sh.holes.push(hole); wd.wrapS = wd.wrapT = THREE.RepeatWrapping; wd.repeat.set(0.1, 0.1);
    const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.5, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 4, curveSegments: 10 }), wood); fr.rotation.x = -Math.PI / 2; fr.position.y = -0.34; fr.castShadow = fr.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 8.4), std({ map: tex(felt(s.lite ? 1024 : 1600)), roughness: 0.95 })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.45 })); fl.rotation.x = -Math.PI / 2; fl.position.y = -0.44; fl.receiveShadow = true; s.sc.add(fr, top, fl);
    const half = up => { const e = 0.045, p = [[0, H / 2], [R - e, H / 2], [R - e * 0.3, H / 2 - e * 0.3], [R, H / 2 - e], [R, 0]]; const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)).reverse(), 44); if (!up) g.rotateX(Math.PI); return g; };
    const m = [new THREE.MeshPhysicalMaterial({ color: '#17191c', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 }), new THREE.MeshPhysicalMaterial({ color: '#f7f2e6', roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 })];
    this.im = [half(true), half(false)].map((g, i) => { const x = new THREE.InstancedMesh(g, m[i], 64); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; s.sc.add(x); return x; });
    this.o = new THREE.Object3D(); for (let i = 0; i < 64; i++) this.set(i, 0);
    this.dots = Array.from({ length: 64 }, (_, i) => { const d = new THREE.Mesh(this.dg = this.dg || new THREE.RingGeometry(0.13, 0.21, 28), this.dm = this.dm || new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.95, toneMapped: false })); d.rotation.x = -Math.PI / 2; d.position.set(X(i), 0.012, Z(i)); d.visible = false; s.sc.add(d); return d; });
    this.mark = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24), new THREE.MeshBasicMaterial({ color: '#e0402c', toneMapped: false })); this.mark.rotation.x = -Math.PI / 2; this.mark.visible = false; s.sc.add(this.mark);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.48, 40), new THREE.MeshBasicMaterial({ color: '#ffd45e', toneMapped: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = 0.014; this.ring.visible = false; s.sc.add(this.ring);
    const e = 4.72; s.onSize = (w, h) => { s.elev = w < 620 || h < 480 ? 80 : 64; }; s.fit([[-e, 0.16, -e], [e, 0.16, -e], [-e, 0.16, e], [e, 0.16, e]], [4, 4, 6, 4]);
    const cell = ev => { const p = s.ground(ev, 0.03); if (!p) return -1; const c = Math.floor(p.x + 4), q = Math.floor(p.z + 4); return c < 0 || q < 0 || c > 7 || q > 7 ? -1 : q * 8 + c; }, c = s.r.domElement;
    c.addEventListener('pointerup', ev => { const i = cell(ev); if (i >= 0) onPick(i); }); c.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse') return; const i = cell(ev), on = i >= 0 && this.dots[i].visible; if (this.ring.visible !== on || on) { this.ring.visible = on; if (on) { this.ring.position.x = X(i); this.ring.position.z = Z(i); } c.style.cursor = on ? 'pointer' : ''; s.dirty = true; } });
  }
  set(i, p, y = 0, rot = null, ax = null) { const o = this.o; o.position.set(X(i), H / 2 + 0.005 + y, Z(i)); o.scale.setScalar(p ? 1 : 0.0001); if (rot == null) o.rotation.set(p === 2 ? Math.PI : 0, 0, 0); else o.quaternion.setFromAxisAngle(ax, rot); o.updateMatrix(); for (const m of this.im) { m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true; } this.s.dirty = true; }
  hints(L) { this.dots.forEach((d, i) => { d.visible = L.includes(i); }); this.ring.visible = false; this.s.dirty = true; }
  show(b, last, anim) {
    this.s.finish(); this.mark.visible = false; if (!anim) { for (let i = 0; i < 64; i++) this.set(i, b[i]); this.at(last); return 0; }
    const p = b[last.i]; for (let i = 0; i < 64; i++) this.set(i, i === last.i ? 0 : last.f.includes(i) ? 3 - p : b[i]);
    this.s.tween(230, k => this.set(last.i, p, 2.4 * (1 - k)), { e: k => k * k, done: () => { snd('disc'); this.at(last); } }); let end = 0;
    for (const f of last.f) {
      const dx = X(f) - X(last.i), dz = Z(f) - Z(last.i), n = Math.max(Math.abs(dx), Math.abs(dz)), ax = new THREE.Vector3(dz, 0, -dx).normalize(), from = p === 1 ? Math.PI : 0, delay = 190 + n * 95; end = Math.max(end, delay + 430);
      this.s.tween(430, k => this.set(f, p, Math.sin(k * Math.PI) * 0.72, from + k * Math.PI, ax), { delay, done: () => { this.set(f, p); snd('disc', { v: 0.45, pitch: 1 + n * 0.05 }); } });
    } return end;
  }
  at(last) { this.mark.visible = !!last; if (last) this.mark.position.set(X(last.i), H + 0.012, Z(last.i)); }
  /** 結束：黑棋、白棋各自排成一列比多寡 */
  tally(b, w) { this.hints([]); this.mark.visible = false; const all = [...Array(b).fill(1), ...Array(64 - b - w).fill(0), ...Array(w).fill(2)]; all.forEach((p, i) => { this.set(i, 0); if (p) this.s.tween(240, k => this.set(i, p, 1.6 * (1 - k)), { delay: (p === 1 ? i : 63 - i) * 26, e: ease.lin, done: () => snd('disc', { v: 0.3 }) }); }); }
  stop() { this.s.stop(); }
}
