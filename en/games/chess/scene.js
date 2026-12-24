// 立體棋盤。棋子模型：clarkerubber/Staunton-Pieces（MIT，見 en/assets/chess/LICENSE-staunton.txt），減面後存成 staunton.bin
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import RAW from './staunton.bin';
const KNIGHT = 0.8; // 馬斜一點，看得到側臉
const KIND = [0, 0, 1, 2, 3, 4, 5]; // 引擎的 1～6（兵馬象車后王）→ 模型順序
const X = i => (i & 7) - 3.5, Z = i => (i >> 3) - 3.5, ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
function models() {
  const u = RAW.byteOffset % 4 ? RAW.slice() : RAW, buf = u.buffer, H = new Uint32Array(buf, u.byteOffset, 12), G = []; let o = u.byteOffset + 48;
  for (let k = 0; k < 6; k++) { const n = H[k * 2], m = H[k * 2 + 1], p = new Int16Array(buf, o, n * 3), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = p[i] / 12000; o += n * 6; const N = new Int8Array(buf.slice(o, o + n * 3)); o += n * 3; if ((o - u.byteOffset) % 2) o++; const I = new Uint16Array(buf.slice(o, o + m * 2)); o += m * 2; const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3, true)); g.setIndex(new T.BufferAttribute(I, 1)); G.push(g); }
  return G;
}
const NOISE = 'float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}';
/** 木頭：依位置算出年輪和細紋，不用貼圖 */
function wood(color, deep, rough, coat) {
  const m = new T.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.22, envMapIntensity: 0.9 });
  m.onBeforeCompile = s => { s.uniforms.deep = { value: new T.Color(deep) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform vec3 deep;${NOISE}`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat w1=n3(vW*vec3(3.,1.1,3.)),w2=n3(vW*vec3(46.,3.5,46.));float ring=.5+.5*sin((vW.x*1.3+vW.z*.6+w1*.9)*26.);diffuseColor.rgb=mix(diffuseColor.rgb,deep,ring*.3+w2*.24);'); };
  return m;
}
function rnd(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
/** 棋盤面：每格各自一塊木皮，紋路方向相間 */
function boardMap(S = 2048) {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), q = S / 8, r = rnd(7);
  for (let i = 0; i < 64; i++) { const x = (i & 7) * q, y = (i >> 3) * q, dk = ((i >> 3) + i) & 1, L = dk ? [22 + r() * 5, 44 + r() * 8, 24 + r() * 6] : [36 + r() * 5, 58 + r() * 8, 71 + r() * 5]; g.save(); g.beginPath(); g.rect(x, y, q, q); g.clip(); g.fillStyle = `hsl(${L[0]} ${L[1]}% ${L[2]}%)`; g.fillRect(x, y, q, q); const ph = r() * 9, sl = r() * 0.5 - 0.25; for (let k = -10; k < 74; k++) { g.beginPath(); g.strokeStyle = `hsla(${L[0] - 6} ${L[1]}% ${L[2] - (dk ? 12 : 17)}% / ${0.08 + r() * 0.32})`; g.lineWidth = S / 2048 * (0.8 + r() * 2.6); for (let t = 0; t <= 10; t++) { const a = x + t * q / 10, b = y + k * q / 60 + t * q / 10 * sl + Math.sin(t * 0.55 + ph) * q * 0.02 + Math.sin(k * 0.3 + ph) * q * 0.02; t ? g.lineTo(a, b) : g.moveTo(a, b); } g.stroke(); } g.restore(); g.strokeStyle = 'rgba(40,20,8,.45)'; g.lineWidth = S / 1024; g.strokeRect(x, y, q, q); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function rimMap(flip) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), U = S / 9.2, o = 0.6 * U; g.font = `800 ${U * 0.3}px Figtree,sans-serif`; g.fillStyle = '#f2d49a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = '#d9a452'; g.lineWidth = 3; g.strokeRect(o - 7, o - 7, U * 8 + 14, U * 8 + 14);
  const put = (t, x, y) => { g.save(); g.translate(x, y); if (flip) g.rotate(Math.PI); g.fillText(t, 0, 0); g.restore(); }; for (let k = 0; k < 8; k++) { const a = o + (k + 0.5) * U; put('abcdefgh'[k], a, flip ? o * 0.45 : S - o * 0.45); put(String(8 - k), flip ? S - o * 0.45 : o * 0.45, a); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function create({ force = false } = {}) {
  const canvas = document.createElement('canvas'); canvas.className = 'c3'; canvas.setAttribute('aria-hidden', 'true'); let R; try { R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !force }); } catch { return null; }
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; const sc = new T.Scene(), pm = new T.PMREMGenerator(R); sc.environment = pm.fromScene(new RoomEnvironment(), 0.035).texture; sc.environmentIntensity = 0.45; pm.dispose();
  const cam = new T.PerspectiveCamera(28, 1, 1, 60), rig = new T.Group(); sc.add(rig); const sun = new T.DirectionalLight('#ffe9c8', 3); sun.position.set(-5, 10, 3.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 2, far: 22 }); sun.shadow.radius = 5; sun.shadow.normalBias = 0.02; rig.add(sun, sun.target); const rim = new T.DirectionalLight('#9fd8e6', 1.1); rim.position.set(6, 5, -7); rig.add(rim); // 燈跟著鏡頭轉，黑白兩邊看到的光一樣
  const G = models(), MAT = [wood('#ecc88f', '#bd7f3f', 0.4, 0.45), wood('#3a211a', '#160b09', 0.34, 0.6)], B = new T.Group(); sc.add(B);
  const top = new T.Mesh(new T.PlaneGeometry(8, 8), new T.MeshPhysicalMaterial({ map: boardMap(), roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.3 })); top.rotation.x = -Math.PI / 2; top.receiveShadow = true; const rims = [rimMap(false), rimMap(true)], lab = new T.Mesh(new T.PlaneGeometry(9.2, 9.2), new T.MeshStandardMaterial({ map: rims[0], transparent: true, roughness: 0.4, metalness: 0.35 })); lab.rotation.x = -Math.PI / 2; lab.position.y = -0.006; lab.receiveShadow = true;
  const sh = new T.Shape(), a = 4.6, c = 0.22; sh.moveTo(-a + c, -a); sh.lineTo(a - c, -a); sh.quadraticCurveTo(a, -a, a, -a + c); sh.lineTo(a, a - c); sh.quadraticCurveTo(a, a, a - c, a); sh.lineTo(-a + c, a); sh.quadraticCurveTo(-a, a, -a, a - c); sh.lineTo(-a, -a + c); sh.quadraticCurveTo(-a, -a, -a + c, -a); const slab = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.07, bevelSegments: 4 }), wood('#6b3b20', '#3a1c0d', 0.4, 0.5)); slab.rotation.x = Math.PI / 2; slab.position.y = -0.082; slab.castShadow = slab.receiveShadow = true;
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), new T.ShadowMaterial({ opacity: 0.42 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.52; floor.receiveShadow = true; B.add(top, lab, slab, floor);
  // 標示：上一手、選到的棋、能走的格、將軍
  const flat = (g, color, op, y) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.visible = false; m.renderOrder = 1; sc.add(m); return m; }, sq = new T.PlaneGeometry(1, 1), at = (m, i) => { m.visible = i >= 0; if (i >= 0) { m.position.x = X(i); m.position.z = Z(i); } }, L1 = flat(sq, '#ffc247', 0.5, 0.004), L2 = flat(sq, '#ffc247', 0.5, 0.004), SEL = flat(sq, '#1fb5a6', 0.72, 0.006), CHK = flat(new T.CircleGeometry(0.56, 40), '#ff3b22', 0.8, 0.008), HOV = flat(new T.RingGeometry(0.4, 0.46, 40), '#ffffff', 0.7, 0.012);
  const dg = new T.CircleGeometry(0.17, 28), rg = new T.RingGeometry(0.36, 0.47, 40), DOT = Array.from({ length: 28 }, () => flat(dg, '#0f8f83', 0.85, 0.01)), CAP = Array.from({ length: 16 }, () => flat(rg, '#d8321c', 0.9, 0.01));
  let P = [], flip = null, W = 0, tw = [], raf = 0, dragging = null, calm = matchMedia('(prefers-reduced-motion:reduce)').matches; const ray = new T.Raycaster(), v2 = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
  const draw = () => { if (!raf) raf = requestAnimationFrame(tick); }, tick = now => { raf = 0; tw = tw.filter(t => { const k = Math.min(1, (now - t.t0) / t.ms); if (k >= 0) t.f(Math.max(0, k)); if (k >= 1 && t.end) t.end(); return k < 1; }); R.render(sc, cam); if (tw.length) draw(); }, anim = (ms, f, end, wait = 0) => { if (calm) { f(1); if (end) end(); } else tw.push({ t0: performance.now() + wait, ms, f, end }); draw(); };
  function make(x, i) { const m = new T.Mesh(G[KIND[Math.abs(x)]], MAT[x > 0 ? 0 : 1]); m.castShadow = m.receiveShadow = true; m.rotation.y = (x > 0 ? 0 : Math.PI) + (Math.abs(x) === 2 ? KNIGHT : 0); m.position.set(X(i), 0, Z(i)); B.add(m); return { m, x, i }; }
  function gone(p, wait) { P = P.filter(q => q !== p); const s = p.x > 0 ? 1 : -1; anim(340, k => { p.m.rotation.z = s * k * 1.35; p.m.position.y = Math.sin(k * Math.PI) * 0.25; p.m.scale.setScalar(1 - Math.max(0, k - 0.45) / 0.55 * 0.999); }, () => B.remove(p.m), wait); }
  function slide(p, i, end) { const x0 = p.m.position.x, z0 = p.m.position.z, y0 = p.m.position.y; p.i = i; p.m.rotation.z = 0; const x1 = X(i), z1 = Z(i), d = Math.hypot(x1 - x0, z1 - z0), h = Math.abs(p.x) === 2 ? 1.1 : 0.22; if (d < 0.02 && y0 < 0.02) { if (end) end(); return; } anim(d < 0.6 ? 140 : 240 + d * 45, k => { const e = ease(k); p.m.position.set(x0 + (x1 - x0) * e, y0 * (1 - e) + Math.sin(Math.PI * e) * (d < 0.6 ? 0 : h), z0 + (z1 - z0) * e); }, end); }
  /** b＝64 格的棋（0 空、正白負黑）；其他都是格號 */
  function sync({ b, flip: fl, sel = -1, last = [-1, -1], dots = [], caps = [], chk = -1, down = 0 }) {
    if (fl !== flip) { flip = fl; lab.material.map = rims[fl ? 1 : 0]; rig.rotation.y = fl ? Math.PI : 0; fit(); }
    const need = [], stay = new Set(); for (let i = 0; i < 64; i++) if (b[i]) { const p = P.find(q => q.i === i && q.x === b[i]); if (p) stay.add(p); else need.push(i); } const free = P.filter(p => !stay.has(p)), first = !P.length, big = need.length > 4;
    for (const i of need) { let c = null, cd = 99; if (!big) for (const p of free) if (p.x === b[i]) { const d = Math.hypot(X(p.i) - X(i), Z(p.i) - Z(i)); if (d < cd) { cd = d; c = p; } } if (!c && !big && Math.abs(b[i]) > 1 && (i < 8 || i > 55)) { // 升變：兵走到底，當場換成新的棋
        c = free.find(p => p.x === Math.sign(b[i]) && Math.abs(p.i % 8 - i % 8) < 2 && Math.abs((p.i >> 3) - (i >> 3)) < 2); if (c) { const p = c, x = b[i]; free.splice(free.indexOf(p), 1); p.x = x; slide(p, i, () => { p.m.geometry = G[KIND[Math.abs(x)]]; p.m.rotation.y = (x > 0 ? 0 : Math.PI) + (Math.abs(x) === 2 ? KNIGHT : 0); }); continue; } }
      if (c) { free.splice(free.indexOf(c), 1); slide(c, i); } else { const p = make(b[i], i); P.push(p); if (!first || big) { p.m.scale.setScalar(0.001); const w = first ? (i % 8) * 28 : 160; anim(300, k => { const s = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; p.m.scale.setScalar(Math.max(0.001, s)); }, null, w); } } }
    free.forEach(p => (big ? (B.remove(p.m), P = P.filter(q => q !== p)) : gone(p, 170)));
    at(L1, last[0]); at(L2, last[1]); at(SEL, sel); at(CHK, chk); DOT.forEach((m, k) => at(m, k < dots.length ? dots[k] : -1)); CAP.forEach((m, k) => at(m, k < caps.length ? caps[k] : -1)); at(HOV, -1);
    for (const p of P) { if (p === dragging) continue; const y = p.i === sel ? 0.16 : 0; if (!tw.length || p.i === sel) p.m.position.y = y; else if (p.lift) p.m.position.y = 0; p.lift = y > 0; if (down && p.x === 6 * down && !p.fell) { p.fell = true; const z = p.m.rotation.z; anim(700, k => { const e = 1 - (1 - k) ** 3; p.m.rotation.z = z + e * 1.45; p.m.position.y = e * 0.36; }, null, 350); } else if (!down && p.fell) { p.fell = false; p.m.rotation.z = 0; p.m.position.y = 0; } } draw();
  }
  /** 鏡頭：從自己這邊往下看，剛好把棋盤和最後一排的棋裝進畫面 */
  function fit() {
    if (!W || flip == null) return null; const s = flip ? -1 : 1, el = (W < 520 ? 60 : 51) * Math.PI / 180, dir = new T.Vector3(0, Math.sin(el), Math.cos(el) * s), look = new T.Vector3(0, 0, 0), pts = []; for (const x of [-4.72, 4.72]) for (const z of [-4.72, 4.72]) pts.push(new T.Vector3(x, 0, z), new T.Vector3(x, -0.5, z)); for (const x of [-3.7, 0, 3.7]) pts.push(new T.Vector3(x, 2.3, -3.5 * s)); let d = 22, asp = 1; const t = Math.tan(cam.fov * Math.PI / 360);
    for (let k = 0; k < 24; k++) { cam.aspect = asp; cam.position.copy(look).addScaledVector(dir, d); cam.lookAt(look); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts) { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } look.addScaledVector(new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), (y0 + y1) / 2 * t * d); const ex = (x1 - x0) / 2, ey = (y1 - y0) / 2; asp *= ex / ey; d *= ex; }
    const H = Math.round(W / asp); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.setSize(W, H, false); canvas.style.height = H + 'px'; draw(); return H;
  }
  const scr = p => { const q = p.project(cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * canvas.clientHeight]; };
  /** 棋盤四角在畫面上的位置（遠左、遠右、近右、近左） */
  const corners = () => { const s = flip ? -1 : 1; return [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([x, z]) => scr(new T.Vector3(x * s, 0, z * s))); };
  const aim = (x, y) => { const r = canvas.getBoundingClientRect(); v2.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); ray.setFromCamera(v2, cam); }, ground = h => { plane.constant = -h; return ray.ray.intersectPlane(plane, hit); };
  canvas.pieces = () => P.map(p => ({ i: p.i, x: p.x, id: p.m.uuid, s: p.m.scale.x, y: p.m.position.y })); // 測試用
  return {
    canvas, sync, corners, resize(w) { if (w === W) return; W = w; fit(); }, draw,
    /** 點到哪一格；ok(i) 說這一格的棋能不能點（棋子比格子高，先看有沒有點到棋子） */
    pick(x, y, ok) { aim(x, y); if (ok) { const h = ray.intersectObjects(P.filter(p => ok(p.i)).map(p => p.m), false)[0]; if (h) return P.find(p => p.m === h.object).i; } const g = ground(0); if (!g || Math.abs(g.x) > 4 || Math.abs(g.z) > 4) return -1; return Math.floor(g.z + 4) * 8 + Math.floor(g.x + 4); },
    drag(i, x, y) { dragging = P.find(p => p.i === i) || null; if (!dragging) return; aim(x, y); const g = ground(0.55); if (g) dragging.m.position.set(Math.max(-4.8, Math.min(4.8, g.x)), 0.55, Math.max(-4.8, Math.min(4.8, g.z))); const q = this.pick(x, y); at(HOV, q); draw(); },
    drop(back) { const p = dragging; dragging = null; at(HOV, -1); if (p && back) slide(p, p.i); draw(); },
    idle: () => !tw.length && !raf, parts: { sc, cam, R, make, B, T, clear() { P.forEach(p => B.remove(p.m)); P = []; [L1, L2, SEL, CHK].forEach(m => { m.visible = false; }); } },
  };
}

