// Q 版西瓜子棋子：圓滾滾身體、閃亮大眼睛、腮紅、頭上長小芽、短短手腳會走路
import * as THREE from 'three';

const H = 0.84; // 身高
const bodyGeo = (() => {
  const pts = [];
  const n = 32;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    // 下面圓滾滾、上面微尖：可愛版的西瓜子
    const r = 0.4 * Math.pow(Math.sin(Math.PI * u), 0.62) * (1 - 0.36 * Math.pow(u, 1.7));
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), u * H));
  }
  const g = new THREE.LatheGeometry(pts, 48);
  g.scale(1, 1, 0.74); // 稍微扁一點
  g.computeVertexNormals();
  return g;
})();
const sph = (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h);
const G = {
  eyeWhite: sph(0.105), pupil: sph(0.078), shine: sph(0.026, 10, 8), shine2: sph(0.013, 8, 6),
  cheek: new THREE.CircleGeometry(0.06, 20), foot: sph(0.085, 16, 12), arm: sph(0.06, 14, 10),
  mouth: new THREE.CircleGeometry(0.045, 20, 0, Math.PI), tongue: new THREE.CircleGeometry(0.024, 14, 0, Math.PI),
  gloss: sph(0.07, 14, 10), stem: new THREE.CylinderGeometry(0.014, 0.02, 0.12, 8), leaf: sph(0.06, 12, 8),
  spiral: new THREE.TorusGeometry(0.055, 0.013, 6, 24, Math.PI * 1.6),
  oMouth: new THREE.CircleGeometry(0.035, 18),
};
// 瓜子殼：身體剖成左右兩半
const shellPts = [];
for (let i = 0; i <= 32; i++) { const u = i / 32; shellPts.push(new THREE.Vector2(Math.max(0.0001, 0.4 * Math.pow(Math.sin(Math.PI * u), 0.62) * (1 - 0.36 * Math.pow(u, 1.7))), u * H)); }
const halfGeo = [0, Math.PI].map(start => { const g = new THREE.LatheGeometry(shellPts, 24, start, Math.PI); g.scale(1, 1, 0.74); g.computeVertexNormals(); return g; });
const MAT = {
  white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
  pupil: new THREE.MeshStandardMaterial({ color: 0x2a1a14, roughness: 0.15 }),
  shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  cheek: new THREE.MeshBasicMaterial({ color: 0xff8fa3, transparent: true, opacity: 0.8, depthWrite: false }),
  mouth: new THREE.MeshBasicMaterial({ color: 0x8a1f2c, side: THREE.DoubleSide }),
  tongue: new THREE.MeshBasicMaterial({ color: 0xff7d8f, side: THREE.DoubleSide }),
  gloss: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }),
  leaf: new THREE.MeshStandardMaterial({ color: 0x5bc24a, roughness: 0.5 }),
  stem: new THREE.MeshStandardMaterial({ color: 0x3f9a35, roughness: 0.6 }),
  tear: new THREE.MeshBasicMaterial({ color: 0x7fd3ff }),
};

// 破掉的瓜子殼（左右兩片），裝在碗裡用
export function makeShell(color) {
  const c = SEED_COLORS[color];
  const mat = new THREE.MeshStandardMaterial({ color: c.body, roughness: c.rough, side: THREE.DoubleSide });
  const g = new THREE.Group();
  const halves = halfGeo.map((geo, i) => {
    const piv = new THREE.Group(); g.add(piv);
    const m = new THREE.Mesh(geo, mat); m.position.y = 0.09; m.castShadow = true; piv.add(m);
    return piv;
  });
  g.scale.setScalar(1.15);
  g.userData = { halves, shell: true };
  return g;
}
export const SEED_COLORS = {
  1: { body: 0x2e211c, limb: 0x241813, spiral: 0xffffff, rough: 0.28 }, // 黑籽
  2: { body: 0xf8eed8, limb: 0xe6d2a8, spiral: 0x3a2a22, rough: 0.42 }, // 白籽
};

export function makeSeed(color, { kernel = false } = {}) {
  const c = kernel ? { body: 0xffe9a8, limb: 0xf2d48a, spiral: 0x3a2a22, rough: 0.6 } : SEED_COLORS[color];
  const root = new THREE.Group();       // 位置（棋盤上的點）
  const face = new THREE.Group();       // 轉向（看鏡頭或看走的方向）
  const body = new THREE.Group();       // 走路時上下晃、左右擺
  root.add(face); face.add(body);
  face.scale.setScalar(kernel ? 0.72 : 1.15); face.rotation.order = 'YXZ'; face.rotation.x = -0.38; // 往後仰一點，從上面也看得到臉
  const bodyMat = new THREE.MeshStandardMaterial({ color: c.body, roughness: c.rough });
  const limbMat = new THREE.MeshStandardMaterial({ color: c.limb, roughness: 0.5 });
  const mesh = new THREE.Mesh(bodyGeo, bodyMat); mesh.position.y = 0.09; mesh.castShadow = true; body.add(mesh);
  // 身上的亮光（看起來亮晶晶）
  const gloss = new THREE.Mesh(G.gloss, MAT.gloss); gloss.position.set(-0.17, 0.55, 0.2); gloss.scale.set(0.6, 1.4, 0.4); gloss.rotation.z = 0.4; body.add(gloss);
  // 頭上的小芽（瓜仁沒有）
  const sprout = new THREE.Group(); sprout.position.set(0, 0.09 + H - 0.03, 0); body.add(sprout); sprout.visible = !kernel;
  const stem = new THREE.Mesh(G.stem, MAT.stem); stem.position.y = 0.05; sprout.add(stem);
  for (const sx of [-1, 1]) {
    const lf = new THREE.Mesh(G.leaf, MAT.leaf); lf.scale.set(1.25, 0.35, 0.7);
    lf.position.set(sx * 0.06, 0.12, 0); lf.rotation.z = sx * -0.5; lf.castShadow = true; sprout.add(lf);
  }
  // 臉
  const eyes = new THREE.Group(); eyes.position.set(0, 0.46, 0.25); body.add(eyes);
  const balls = new THREE.Group(); eyes.add(balls);
  const pupils = [];
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(G.eyeWhite, MAT.white); w.position.set(sx * 0.12, 0, 0); w.scale.set(1, 1.18, 0.5); balls.add(w);
    const p = new THREE.Mesh(G.pupil, MAT.pupil); p.position.set(sx * 0.12, -0.012, 0.04); p.scale.set(1, 1.15, 0.5); balls.add(p); pupils.push(p);
    const s1 = new THREE.Mesh(G.shine, MAT.shine); s1.position.set(sx * 0.12 + 0.028, 0.032, 0.08); balls.add(s1);
    const s2 = new THREE.Mesh(G.shine2, MAT.shine); s2.position.set(sx * 0.12 - 0.024, -0.04, 0.08); balls.add(s2);
    const ch = new THREE.Mesh(G.cheek, MAT.cheek); ch.position.set(sx * 0.23, -0.12, 0.0); ch.rotation.y = sx * 0.55; ch.scale.set(1, 0.7, 1); eyes.add(ch);
  }
  if (kernel) {
    // 瓜仁：嚇到流眼淚
    for (const sx of [-1, 1]) {
      const tear = new THREE.Mesh(G.shine, MAT.tear); tear.scale.set(0.9, 1.6, 0.6); tear.position.set(sx * 0.17, -0.09, 0.06); eyes.add(tear);
    }
  }
  const mouth = new THREE.Group(); mouth.position.set(0, -0.12, 0.05); eyes.add(mouth);
  if (kernel) { const o = new THREE.Mesh(G.oMouth, MAT.mouth); o.scale.set(0.8, 1.1, 1); mouth.add(o); } // 「喔！」的嘴
  else {
    const m1 = new THREE.Mesh(G.mouth, MAT.mouth); m1.rotation.z = Math.PI; mouth.add(m1);
    const m2 = new THREE.Mesh(G.tongue, MAT.tongue); m2.rotation.z = Math.PI; m2.position.set(0, -0.022, 0.002); mouth.add(m2);
  }
  // 暈眩時的螺旋眼
  const dizzy = new THREE.Group(); dizzy.visible = false; eyes.add(dizzy);
  const spiralMat = new THREE.MeshBasicMaterial({ color: c.spiral });
  for (const sx of [-1, 1]) { const sp = new THREE.Mesh(G.spiral, spiralMat); sp.position.set(sx * 0.12, 0, 0.06); dizzy.add(sp); }
  // 小手（肩膀當支點）
  const arms = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.33, 0.32, 0.02); body.add(piv);
    const a = new THREE.Mesh(G.arm, limbMat); a.scale.set(0.8, 1.5, 0.8); a.position.set(sx * 0.03, -0.07, 0); a.castShadow = true; piv.add(a);
    piv.rotation.z = sx * 0.35;
    arms.push({ piv, sx });
  }
  // 小腳（臀部當支點，走路時前後擺）
  const feet = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.14, 0.12, 0.02); face.add(piv);
    const f = new THREE.Mesh(G.foot, limbMat); f.scale.set(1, 0.62, 1.35); f.position.set(0, -0.08, 0.04); f.castShadow = true; piv.add(f);
    feet.push({ piv, f, sx });
  }
  root.userData = {
    color, face, body, eyes, balls, pupils, mouth, dizzy, feet, arms, sprout, bodyMat,
    phase: Math.random() * 10, blinkAt: 1 + Math.random() * 4, selected: false, busy: false, tilt: -0.38,
  };
  return root;
}

// 走路姿勢：p 是步伐相位（每 2π 走兩步），amt 0~1 是走路的幅度
export function walkPose(s, p, amt = 1) {
  const u = s.userData;
  for (const { piv, sx } of u.feet) {
    const sw = Math.sin(p + (sx > 0 ? Math.PI : 0));
    piv.rotation.x = sw * 0.75 * amt;                         // 腳前後擺
    piv.position.y = 0.12 + Math.max(0, sw) * 0.06 * amt;      // 抬腳
  }
  for (const { piv, sx } of u.arms) {
    piv.rotation.x = -Math.sin(p + (sx > 0 ? 0 : Math.PI)) * 0.8 * amt; // 手跟腳相反擺
    piv.rotation.z = sx * (0.35 + 0.1 * amt);
  }
  u.body.position.y = Math.abs(Math.sin(p)) * 0.05 * amt;      // 每一步身體微微上下
  u.body.rotation.z = Math.sin(p) * 0.09 * amt;                // 左右搖擺（企鵝走路）
  u.body.rotation.x = 0.08 * amt;                              // 稍微往前傾
  u.body.scale.set(1, 1, 1);
  u.sprout.rotation.z = -Math.sin(p) * 0.25 * amt;             // 小芽跟著晃
}
export function restPose(s) {
  const u = s.userData;
  for (const { piv } of u.feet) { piv.rotation.x = 0; piv.position.y = 0.12; }
  for (const { piv, sx } of u.arms) { piv.rotation.set(0, 0, sx * 0.35); }
  u.body.position.y = 0; u.body.rotation.set(0, 0, 0); u.sprout.rotation.set(0, 0, 0);
}

// 每幀：呼吸、眨眼、小芽搖、被選中時揮手扭一扭
export function animateSeed(s, t, dt, camPos) {
  const u = s.userData;
  // 面向鏡頭（走路時面向前進方向，由走路動畫控制）
  if (!u.walking) {
    const dx = camPos.x - s.position.x, dz = camPos.z - s.position.z;
    const want = Math.atan2(dx, dz);
    let d = want - u.face.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    u.face.rotation.y += d * Math.min(1, dt * 5);
    u.face.rotation.x += (u.tilt - u.face.rotation.x) * Math.min(1, dt * 5);
  }
  if (u.dragging) {
    walkPose(s, t * 16, 1);
    u.arms[0].piv.rotation.set(0, 0, -2.4); u.arms[1].piv.rotation.set(0, 0, 2.4);
    u.body.position.y = 0.45 + Math.sin(t * 8) * 0.04; u.mouth.scale.set(1.3, 1.6, 1);
    return;
  }
  if (u.busy) return;
  const ph = t * 2.2 + u.phase;
  if (u.selected) {
    // 開心地揮手、扭來扭去、原地踏步
    const w = Math.sin(t * 10);
    u.arms[0].piv.rotation.z = -2.3 + w * 0.4; u.arms[1].piv.rotation.z = 2.3 - w * 0.4;
    u.arms[0].piv.rotation.x = u.arms[1].piv.rotation.x = 0;
    u.body.rotation.z = Math.sin(t * 8) * 0.12;
    u.body.position.y = 0;
    u.feet.forEach(({ piv }, i) => { piv.position.y = 0.12 + Math.max(0, Math.sin(t * 8 + i * Math.PI)) * 0.04; piv.rotation.x = 0; });
    u.sprout.rotation.z = Math.sin(t * 10) * 0.35;
    u.mouth.scale.set(1.3, 1.5, 1);
  } else {
    const b = Math.sin(ph) * 0.025;
    u.body.scale.set(1 - b, 1 + b, 1);
    u.body.rotation.set(0, 0, Math.sin(ph * 0.5) * 0.035);
    u.body.position.y = 0;
    for (const { piv, sx } of u.arms) { piv.rotation.z = sx * (0.35 + Math.sin(ph) * 0.06); piv.rotation.x = 0; }
    for (const { piv } of u.feet) { piv.position.y = 0.12; piv.rotation.x = 0; }
    u.sprout.rotation.z = Math.sin(ph * 0.8) * 0.12;
    u.mouth.scale.set(1, 1, 1);
  }
  // 眨眼
  u.blinkAt -= dt;
  const blink = u.blinkAt < 0 && u.blinkAt > -0.12;
  if (!u.dizzy.visible) u.balls.scale.y = blink ? 0.1 : 1;
  if (u.blinkAt < -0.12) u.blinkAt = 2 + Math.random() * 4;
  // 瞳孔微微左右看
  const look = Math.sin(t * 0.7 + u.phase) * 0.012;
  u.pupils.forEach(p => { p.position.x = Math.sign(p.position.x) * 0.12 + look; });
}
