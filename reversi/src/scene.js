// 黑白棋 3D 場景（古風書房）：紫檀木框嵌金回紋、四角雲紋銅包角、64 塊青瓷格、墨玉／白玉雙面棋子，底下墊織錦
import { Stage, THREE, canvas, tex, ease } from '../../shared/parlor/stage.js';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { grain } from '../../gomoku/src/wood.js';
import { snd } from '../../shared/parlor/sfx.js';
import { SHOU, FRET, CORNER, CLOUD } from './patterns.js';
const X = i => (i & 7) - 3.5, Z = i => (i >> 3) - 3.5, R = 0.415, H = 0.23, FLOOR = -0.95;
const std = o => new THREE.MeshStandardMaterial(o), phys = o => new THREE.MeshPhysicalMaterial(o), gold = o => std({ color: '#dba844', metalness: 1, roughness: 0.3, envMapIntensity: 2.6, ...o });
/** 把紋樣畫進 canvas：中心 (x, y)、寬 w */
function stamp(g, p, x, y, w, color, rot = 0) { g.save(); g.translate(x, y); g.rotate(rot); g.scale(w / p.w, w / p.w); g.translate(-p.w / 2, -p.h / 2); g.fillStyle = color; g.fill(new Path2D(p.d), 'evenodd'); g.restore(); }
/** 紋樣變成有厚度的金飾：躺平、中心在原點、寬 w */
function relief(p, w, depth, bevel, seg = 6) {
  const sh = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${p.d}"/></svg>`).paths.flatMap(q => SVGLoader.createShapes(q)), k = w / p.w;
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth / k, bevelEnabled: true, bevelSize: bevel / k, bevelThickness: bevel / k, bevelSegments: 2, curveSegments: seg });
  g.translate(-p.w / 2, -p.h / 2, 0); g.scale(k, k, k); g.rotateX(Math.PI / 2); g.translate(0, depth + bevel, 0); return g;   // SVG 的 y 往下 = 棋盤的 z 往前
}
/** 方框線腳：剖面 [離中心多遠, 高度]，四邊 45 度斜接，木紋順著每一邊走 */
function molding(prof) {
  const P = [], U = [], I = [], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; let run = 0;
  for (let k = 0; k < prof.length - 1; k++) {
    const [o0, y0] = prof[k], [o1, y1] = prof[k + 1], L = Math.hypot(o1 - o0, y1 - y0);
    for (let s = 0; s < 4; s++) { const a = C[s], b = C[(s + 1) % 4], n = P.length / 3; for (const [c, o, y, v, e] of [[a, o0, y0, 0, -1], [b, o0, y0, 0, 1], [a, o1, y1, L, -1], [b, o1, y1, L, 1]]) { P.push(c[0] * o, y, c[1] * o); U.push((run + v) / 3.2 + s * 0.37, (e * o + s * 13.7) / 13); } I.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
    run += L;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** 青瓷釉：帶一點積釉的深淺和冰裂紋 */
function celadon(px) {
  const cv = canvas(px), g = cv.getContext('2d'), r = Math.random; g.fillStyle = '#ffffff'; g.fillRect(0, 0, px, px);
  for (let i = 0; i < 26; i++) { const x = r() * px, y = r() * px, a = px * (0.12 + r() * 0.25), q = g.createRadialGradient(x, y, 0, x, y, a); q.addColorStop(0, r() < 0.5 ? 'rgba(200,225,205,.35)' : 'rgba(255,255,244,.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, px, px); }
  g.strokeStyle = 'rgba(60,84,66,.2)'; g.lineWidth = px / 420; for (let i = 0; i < 15; i++) { let x = r() * px, y = r() * px, a = r() * 6.28; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { a += (r() - 0.5) * 1.3; x += Math.cos(a) * px * 0.1; y += Math.sin(a) * px * 0.1; g.lineTo(x, y); } g.stroke(); }
  const e = g.createRadialGradient(px / 2, px / 2, px * 0.3, px / 2, px / 2, px * 0.72); e.addColorStop(0, 'rgba(40,80,62,0)'); e.addColorStop(1, 'rgba(40,80,62,.4)'); g.fillStyle = e; g.fillRect(0, 0, px, px); return cv;
}
/** 織錦：暗紅底、金線雲紋，四邊鑲邊 */
function brocade(w, h) {
  const cv = canvas(w, h), g = cv.getContext('2d'); g.fillStyle = '#3d1012'; g.fillRect(0, 0, w, h); const u = Math.min(w, h) / 9;
  for (let j = 0; j < h / u; j++) for (let i = 0; i < 16; i++) stamp(g, CLOUD, (i + (j % 2) / 2) * u * 1.5, j * u + u / 2, u * 0.95, 'rgba(190,136,62,.3)');
  const im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 16; d[i] += n; d[i + 1] += n * 0.7; d[i + 2] += n * 0.6; } g.putImageData(im, 0, 0);
  const b = u * 0.45; g.fillStyle = '#26352f'; for (const q of [[0, 0, w, b], [0, h - b, w, b], [0, 0, b, h], [w - b, 0, b, h]]) g.fillRect(...q); g.strokeStyle = '#c0913f'; g.lineWidth = u * 0.054; for (const k of [b * 0.18, b]) g.strokeRect(k, k, w - 2 * k, h - 2 * k); return cv;
}
/** 棋子的一面：顏色、金屬與粗糙度、凹凸各一張 */
function faceMat(dark, px) {
  const mk = (bg, fg, rim) => { const cv = canvas(px), g = cv.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, px, px); if (dark != null && bg[1] !== '0' && fg !== '#fff') { let s = dark ? 5 : 9; const r = () => ((s = s * 16807 % 2147483647) / 2147483647); for (let i = 0; i < 34; i++) { const x = r() * px, y = r() * px, a = px * (0.08 + r() * 0.26), q = g.createRadialGradient(x, y, 0, x, y, a); q.addColorStop(0, dark ? 'rgba(70,96,86,.2)' : i % 2 ? 'rgba(214,205,172,.26)' : 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = q; g.fillRect(0, 0, px, px); } } stamp(g, SHOU, px / 2, px / 2, px * 0.6, fg); g.strokeStyle = rim; g.lineWidth = px * 0.022; g.beginPath(); g.arc(px / 2, px / 2, px * 0.385, 0, 7); g.stroke(); return tex(cv, fg[0] === '#' && bg !== '#000'); };
  const ink = dark ? '#e2b355' : '#a9782c', map = mk(dark ? '#15181a' : '#f4f0e2', ink, ink), mr = canvas(px), g = mr.getContext('2d'); g.fillStyle = 'rgb(0,60,0)'; g.fillRect(0, 0, px, px); stamp(g, SHOU, px / 2, px / 2, px * 0.6, 'rgb(0,80,255)'); g.strokeStyle = 'rgb(0,80,255)'; g.lineWidth = px * 0.022; g.beginPath(); g.arc(px / 2, px / 2, px * 0.385, 0, 7); g.stroke();
  const m = tex(mr, false), bump = mk('#000', '#fff', '#fff'); bump.colorSpace = THREE.NoColorSpace;
  return phys({ map, metalnessMap: m, roughnessMap: m, metalness: dark ? 0.9 : 0.75, roughness: 1, bumpMap: bump, bumpScale: 1.6, clearcoat: dark ? 0.7 : 0.55, clearcoatRoughness: 0.16, envMapIntensity: 1.7 });
}
export class Board {
  /** area：棋盤要放進的版面區塊（3D 畫面本身鋪滿整個視窗） */
  constructor(el, onPick, area) {
    const s = this.s = new Stage(el, { elev: 60, fov: 22, sun: [-8, 15, -4], reach: 13, exposure: 0.95, env: 0.5, power: 2.6 }), lite = s.lite, add = (g, m, y = 0, sh = true) => { const x = new THREE.Mesh(g, m); x.position.y = y; x.castShadow = sh; x.receiveShadow = true; s.sc.add(x); return x; };
    // 書桌與織錦
    const dk = tex(grain(1024, 1024, { seed: 21, rings: 22, light: [74, 42, 26], dark: [36, 18, 11] })); dk.wrapS = dk.wrapT = THREE.RepeatWrapping; dk.repeat.set(3, 3);
    const desk = add(new THREE.PlaneGeometry(90, 90), std({ map: dk, roughness: 0.5, envMapIntensity: 0.6 }), FLOOR - 0.03, false); desk.rotation.x = -Math.PI / 2; const k = lite ? 53 : 85, cloth = (w, h) => { const m = add(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), std({ map: tex(brocade(w * k | 0, h * k | 0)), roughness: 0.85, envMapIntensity: 0.4 }), FLOOR, false); return m; }; this.cloth = {}; const lay = t => { this.cloth[t] = this.cloth[t] || (t === 'tall' ? cloth(15, 34) : cloth(24, 14.4)); for (const q in this.cloth) this.cloth[q].visible = q === t; };
    // 木框：內線腳、平面、外線腳、束腰、底座
    const wd = tex(grain(512, 1024, { seed: 12, rings: 13, light: [104, 47, 29], dark: [48, 18, 12] })); wd.wrapS = wd.wrapT = THREE.RepeatWrapping; const wood = phys({ map: wd, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.22, envMapIntensity: 1.2 });
    add(molding([[4.03, -0.12], [4.03, 0.07], [4.08, 0.13], [4.16, 0.13], [4.22, 0.06], [4.32, 0.06], [4.36, 0.1], [5.12, 0.1], [5.16, 0.06], [5.26, 0.06], [5.32, 0.13], [5.44, 0.15], [5.54, 0.1], [5.57, 0], [5.55, -0.2], [5.4, -0.34], [5.33, -0.52], [5.42, -0.66], [5.7, -0.78], [5.74, -0.86], [5.74, FLOOR]]), wood);
    const au = gold(); for (const o of [4.27, 5.21]) add(molding([[o - 0.03, 0.05], [o - 0.02, 0.085], [o + 0.02, 0.085], [o + 0.03, 0.05]]), au, 0, false);
    const o = this.o = new THREE.Object3D(), N = 9, fw = 0.8, fr = new THREE.InstancedMesh(relief(FRET, fw, 0.02, 0.012), au, N * 4); for (let q = 0; q < 4; q++) for (let k = 0; k < N; k++) { const t = (k - (N - 1) / 2) * fw * 0.985, a = q * Math.PI / 2; o.position.set(Math.cos(a) * t + Math.sin(a) * -4.74, 0.098, Math.sin(a) * t - Math.cos(a) * -4.74); o.rotation.set(0, -a, 0); o.updateMatrix(); fr.setMatrixAt(q * N + k, o.matrix); } fr.castShadow = fr.receiveShadow = true; s.sc.add(fr);
    const cn = relief(CORNER, 1.34, 0.035, 0.02, lite ? 4 : 7); for (let q = 0; q < 4; q++) { const m = add(cn, gold({ color: '#c98f35', roughness: 0.36 }), 0.1), c = 5.1 - 0.67; m.rotation.y = -(q * Math.PI / 2 + Math.PI / 2); const a = [[-c, -c], [c, -c], [c, c], [-c, c]][q]; m.position.x = a[0]; m.position.z = a[1]; }
    // 金底＋64 塊青瓷
    add(new THREE.PlaneGeometry(8.1, 8.1).rotateX(-Math.PI / 2), gold({ color: '#b98a35', roughness: 0.45 }), -0.055, false);
    const tl = new THREE.InstancedMesh(new RoundedBoxGeometry(0.955, 0.3, 0.955, 3, 0.045), phys({ map: tex(celadon(512)), roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }), 64), c = new THREE.Color(); tl.receiveShadow = true;
    for (let i = 0; i < 64; i++) { o.position.set(X(i), -0.15, Z(i)); o.rotation.set(0, (i * 7 % 4) * Math.PI / 2, 0); o.updateMatrix(); tl.setMatrixAt(i, o.matrix); const k = Math.sin(i * 91.7) * 0.5 + 0.5; tl.setColorAt(i, c.setHSL(0.425 + k * 0.02, 0.2 + k * 0.05, 0.285 + k * 0.04)); } s.sc.add(tl);
    for (const a of [-2, 2]) for (const b of [-2, 2]) { const m = add(new THREE.SphereGeometry(0.095, 18, 10), au, -0.02); m.scale.y = 0.55; m.position.x = a; m.position.z = b; }
    // 棋子：上半墨玉、下半白玉，翻過來就換色
    const e = 0.07, half = up => { const p = [[0, H / 2 - 0.014], [R * 0.72, H / 2 - 0.014], [R * 0.8, H / 2]]; for (let k = 0; k <= 5; k++) { const a = Math.PI / 2 * (1 - k / 5); p.push([R - e + Math.cos(a) * e, H / 2 - e + Math.sin(a) * e]); } p.push([R, 0]); const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)).reverse(), lite ? 36 : 52), P = g.attributes.position, U = g.attributes.uv; for (let k = 0; k < P.count; k++) U.setXY(k, P.getX(k) / R / 2 + 0.5, 0.5 - P.getZ(k) / R / 2); if (!up) g.rotateX(Math.PI); return g; };
    const px = lite ? 256 : 512, fm = [faceMat(true, px), faceMat(false, px)], hg = [half(true), half(false)]; this.im = hg.map((g, i) => { const x = new THREE.InstancedMesh(g, fm[i], 64); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; s.sc.add(x); return x; }); for (let i = 0; i < 64; i++) this.set(i, 0);
    // 兩旁的青瓷棋罐
    const pot = new THREE.LatheGeometry([[0, 0], [0.95, 0], [1, 0.1], [1.32, 0.42], [1.55, 0.9], [1.5, 1.28], [1.36, 1.46], [1.3, 1.5], [1.24, 1.44], [1.36, 1.2], [1.38, 0.95], [1.1, 0.75], [0, 0.7]].map(q => new THREE.Vector2(...q)), 64), glaze = phys({ color: '#5f8f7e', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 }), lip = new THREE.TorusGeometry(1.31, 0.045, 10, 64).rotateX(Math.PI / 2);
    this.pots = [0, 1].map(k => { const G = new THREE.Group(), b = new THREE.Mesh(pot, glaze), t = new THREE.Mesh(lip, au); b.castShadow = b.receiveShadow = t.castShadow = true; t.position.y = 1.49; G.add(b, t); const n = 15; hg.forEach((g, i) => { const im = new THREE.InstancedMesh(g, fm[i], n); im.castShadow = im.receiveShadow = true; for (let j = 0; j < n; j++) { const a = j * 2.4 + k, d = 0.92 * Math.sqrt(j / n); o.position.set(Math.cos(a) * d, 1.02 + (j % 3) * 0.13 + (0.9 - d) * 0.12, Math.sin(a) * d); o.rotation.set((k ? Math.PI : 0) + Math.sin(j * 4) * 0.35, j, Math.cos(j * 7) * 0.35, 'YXZ'); o.updateMatrix(); im.setMatrixAt(j, o.matrix); } G.add(im); }); o.rotation.order = 'XYZ'; s.sc.add(G); return G; });
    // 能下的地方、最後一手、滑鼠指到的格子
    const mk = (f, w, y) => { const cv = canvas(128), g = cv.getContext('2d'); f(g); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(cv), transparent: true, depthWrite: false, toneMapped: false })); m.position.y = y; m.visible = false; return m; };
    const ring = (g, r, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); };
    const dot = mk(g => { ring(g, 42, 28, 'rgba(14,34,27,.6)'); ring(g, 42, 15, '#ffd968'); g.fillStyle = '#ffdc7c'; g.beginPath(); g.arc(64, 64, 9, 0, 7); g.fill(); }, 0.5, 0.012); this.dots = Array.from({ length: 64 }, (_, i) => { const d = dot.clone(); d.position.x = X(i); d.position.z = Z(i); s.sc.add(d); return d; });
    this.mark = mk(g => { ring(g, 54, 16, 'rgba(60,10,0,.35)'); ring(g, 54, 9, '#ff5a36'); }, R * 2.02, H + 0.02); this.ring = mk(g => { g.fillStyle = 'rgba(255,226,140,.38)'; g.strokeStyle = '#ffe08a'; g.lineWidth = 8; g.beginPath(); g.roundRect(8, 8, 112, 112, 12); g.fill(); g.stroke(); }, 0.98, 0.01); s.sc.add(this.mark, this.ring);
    // 鏡頭
    const q = 5.72, pts = [[-q, FLOOR, -q], [q, FLOOR, -q], [-q, FLOOR, q], [q, FLOOR, q], [-5.5, 0.15, -5.5], [5.5, 0.15, -5.5]].map(p => new THREE.Vector3(...p)), small = [[-5.18, 0.1, -5.5], [5.18, 0.1, -5.5], [-5.18, 0.1, 5.5], [5.18, 0.1, 5.5]].map(p => new THREE.Vector3(...p));
    s.onSize = (w, h) => { const t = w < h; s.elev = t ? 74 : h < 520 ? 70 : 60; s.pts = t ? small : pts; lay(t ? 'tall' : 'wide'); this.pots.forEach((p, k) => { p.visible = t || w / h > 1.5; p.position.set((k ? 1 : -1) * (t ? 3.1 : 7.7), FLOOR + 0.02, t ? 8.6 : 4.3); p.scale.setScalar(t ? 1 : 0.84); }); };
    if (area) { const f = () => { const a = area.getBoundingClientRect(), b = el.getBoundingClientRect(); s.pad = [a.top - b.top + 4, b.right - a.right + 4, b.bottom - a.bottom + 8, a.left - b.left + 4]; s.resize(); }; this.ro = new ResizeObserver(f); this.ro.observe(area); f(); } else { s.pad = [4, 4, 6, 4]; s.w = 0; s.resize(); }
    const cell = ev => { const p = s.ground(ev, 0.02); if (!p) return -1; const x = Math.floor(p.x + 4), y = Math.floor(p.z + 4); return x < 0 || y < 0 || x > 7 || y > 7 ? -1 : y * 8 + x; }, cvs = s.r.domElement;
    cvs.addEventListener('pointerup', ev => { const i = cell(ev); if (i >= 0) onPick(i); }); cvs.addEventListener('pointermove', ev => { if (ev.pointerType !== 'mouse') return; const i = cell(ev), on = i >= 0 && this.dots[i].visible; if (this.ring.visible !== on || on) { this.ring.visible = on; if (on) { this.ring.position.x = X(i); this.ring.position.z = Z(i); } cvs.style.cursor = on ? 'pointer' : ''; s.dirty = true; } });
  }
  set(i, p, y = 0, rot = null, ax = null) { const o = this.o; o.position.set(X(i), H / 2 + 0.004 + y, Z(i)); o.scale.setScalar(p ? 1 : 0.0001); if (rot == null) o.rotation.set(p === 2 ? Math.PI : 0, 0, 0); else o.quaternion.setFromAxisAngle(ax, rot); o.updateMatrix(); o.scale.setScalar(1); for (const m of this.im) { m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true; } this.s.dirty = true; }
  hints(L) { this.dots.forEach((d, i) => { d.visible = L.includes(i); }); this.ring.visible = false; this.s.dirty = true; }
  show(b, last, anim) {
    this.s.finish(); this.mark.visible = false; if (!anim) { for (let i = 0; i < 64; i++) this.set(i, b[i]); this.at(last); return 0; }
    const p = b[last.i]; for (let i = 0; i < 64; i++) this.set(i, i === last.i ? 0 : last.f.includes(i) ? 3 - p : b[i]);
    this.s.tween(230, k => this.set(last.i, p, 2.4 * (1 - k)), { e: k => k * k, done: () => { snd('disc'); this.at(last); } }); let end = 0;
    for (const f of last.f) {
      const dx = X(f) - X(last.i), dz = Z(f) - Z(last.i), n = Math.max(Math.abs(dx), Math.abs(dz)), ax = new THREE.Vector3(dz, 0, -dx).normalize(), from = p === 1 ? Math.PI : 0, delay = 190 + n * 95; end = Math.max(end, delay + 430);
      this.s.tween(430, k => this.set(f, p, Math.sin(k * Math.PI) * 0.8, from + k * Math.PI, ax), { delay, done: () => { this.set(f, p); snd('disc', { v: 0.45, pitch: 1 + n * 0.05 }); } });
    } return end;
  }
  at(last) { this.mark.visible = !!last; if (last) { this.mark.position.x = X(last.i); this.mark.position.z = Z(last.i); } this.s.dirty = true; }
  /** 結束：黑棋、白棋各自排成一列比多寡 */
  tally(b, w) { this.hints([]); this.mark.visible = false; const all = [...Array(b).fill(1), ...Array(64 - b - w).fill(0), ...Array(w).fill(2)]; all.forEach((p, i) => { this.set(i, 0); if (p) this.s.tween(240, k => this.set(i, p, 1.6 * (1 - k)), { delay: (p === 1 ? i : 63 - i) * 26, e: ease.lin, done: () => snd('disc', { v: 0.3 }) }); }); }
  stop() { if (this.ro) this.ro.disconnect(); this.s.stop(); }
}
