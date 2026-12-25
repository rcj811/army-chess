// 吹牛骰子、黑白棋、彈珠跳棋共用的 3D 舞台：燈光、陰影、鏡頭自動對準、補間動畫。畫面有變化才重畫，手機不發燙
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
export { THREE };
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const tex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const ease = { out: k => 1 - (1 - k) ** 3, io: k => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), back: k => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2, lin: k => k };
export class Stage {
  constructor(el, { elev = 60, fov = 26, exposure = 0.9, env = 0.4, sun = [-7, 16, 6], reach = 11, power = 2.1 } = {}) {
    this.el = el; this.elev = elev; this.tw = new Set(); this.dirty = true; this.pts = []; this.pad = [0, 0, 0, 0]; this.onFrame = null;
    this.lite = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 8) <= 4;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]shot\b/.test(location.search) });
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = exposure; el.append(r.domElement);
    r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'; r.domElement.setAttribute('aria-hidden', 'true');
    const sc = this.sc = new THREE.Scene(), light = () => { const pm = new THREE.PMREMGenerator(r); this.env = sc.environment = pm.fromScene(new RoomEnvironment(), 0.03).texture; pm.dispose(); }; light(); sc.environmentIntensity = env;
    this.cam = new THREE.PerspectiveCamera(fov, 1, 0.5, 200);
    const s = this.sun = new THREE.DirectionalLight('#fff0d8', power); s.position.set(...sun); s.castShadow = true; const m = this.lite ? 1536 : 2048; s.shadow.mapSize.set(m, m);
    Object.assign(s.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 }); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03; s.shadow.radius = 4;
    sc.add(s, new THREE.HemisphereLight('#fff6ea', '#5a4a3a', 0.35));
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el);
    this.onLost = e => { e.preventDefault(); this.lost = true; }; this.onBack = () => { this.lost = false; light(); sc.traverse(o => { for (const m of [].concat(o.material || [])) m.needsUpdate = true; }); this.dirty = true; };
    r.domElement.addEventListener('webglcontextlost', this.onLost); r.domElement.addEventListener('webglcontextrestored', this.onBack);
    r.setAnimationLoop(t => this.frame(t));
  }
  /** 鏡頭要裝得下的點；pad＝上右下左留給按鈕的空白（像素） */
  fit(pts, pad) { this.pts = pts.map(p => new THREE.Vector3(...p)); if (pad) this.pad = pad; this.resize(); }
  resize() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.r.setSize(w, h, false); if (this.onSize) this.onSize(w, h); }
    const c = this.cam, a = this.elev * Math.PI / 180, dir = new THREE.Vector3(0, Math.sin(a), Math.cos(a)), v = new THREE.Vector3(), [pt, pr, pb, pl] = this.pad, aw = Math.max(40, w - pl - pr), ah = Math.max(40, h - pt - pb); let b;
    c.aspect = w / h; c.clearViewOffset(); c.updateProjectionMatrix();
    const at = d => { c.position.copy(dir).multiplyScalar(d); c.lookAt(0, 0, 0); c.updateMatrixWorld(true); b = [9, -9, 9, -9]; for (const p of this.pts) { v.copy(p).project(c); b[0] = Math.min(b[0], v.x); b[1] = Math.max(b[1], v.x); b[2] = Math.min(b[2], v.y); b[3] = Math.max(b[3], v.y); } return (b[1] - b[0]) * w / 2 <= aw && (b[3] - b[2]) * h / 2 <= ah; };
    let lo = 4, hi = 150; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (at(m)) hi = m; else lo = m; } at(hi);
    if (this.pts.length) { const cx = (b[0] + b[1] + 2) / 4 * w, cy = (2 - b[2] - b[3]) / 4 * h; c.setViewOffset(w, h, cx - (pl + aw / 2), cy - (pt + ah / 2), w, h); }
    c.updateMatrixWorld(true); this.dirty = true; if (this.onView) this.onView();
  }
  /** 3D 位置在舞台上的像素座標（給名牌、對話框用） */
  at(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h]; }
  tween(ms, fn, { delay = 0, e = ease.io, done } = {}) { const t = { t0: null, ms: calm() ? 1 : ms, delay: calm() ? 0 : delay, fn, e, done }; this.tw.add(t); this.dirty = true; return t; }
  /** 新局面到了：還沒播完的動畫直接跳到結尾 */
  finish() { for (let n = 0; this.tw.size && n < 20; n++) for (const t of [...this.tw]) { this.tw.delete(t); t.fn(1); if (t.done) t.done(); } this.dirty = true; }
  frame(t) {
    for (const w of [...this.tw]) { if (w.t0 == null) w.t0 = t; const k = (t - w.t0 - w.delay) / w.ms; this.dirty = true; if (k < 0) continue; if (k >= 1) { this.tw.delete(w); w.fn(1); if (w.done) w.done(); } else w.fn(w.e(k)); }
    if (this.onFrame && this.onFrame(t)) this.dirty = true; if (this.dirty && !this.lost) { this.dirty = false; this.r.render(this.sc, this.cam); }
  }
  ray(e) { const b = this.r.domElement.getBoundingClientRect(), r = this.rc || (this.rc = new THREE.Raycaster()); r.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); return r; }
  /** 點到桌面高度 y 的哪裡 */
  ground(e, y = 0) { return this.ray(e).ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3()); }
  stop() {
    this.r.setAnimationLoop(null); this.ro.disconnect(); this.tw.clear(); const c = this.r.domElement; c.removeEventListener('webglcontextlost', this.onLost); c.removeEventListener('webglcontextrestored', this.onBack);
    this.sc.traverse(o => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k] && m[k].isTexture && m[k] !== this.env) m[k].dispose(); m.dispose(); } }); this.env.dispose(); this.r.dispose(); this.r.forceContextLoss(); c.remove();
  }
}
/** 柔和的桌布紋理（顏色自己給） */
export function cloth(hex, px = 256, amp = 9) { const cv = canvas(px), g = cv.getContext('2d'); g.fillStyle = hex; g.fillRect(0, 0, px, px); const im = g.getImageData(0, 0, px, px), d = im.data; for (let i = 0; i < d.length; i += 4) { const x = i / 4 % px, y = i / 4 / px | 0, n = (Math.random() - 0.5) * amp + ((x + y) % 4 < 2 ? 1.5 : -1.5); d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0); return cv; }
