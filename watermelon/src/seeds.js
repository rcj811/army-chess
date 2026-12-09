// Q 版西瓜子棋子：水滴形身體、大眼睛、腮紅、小腳丫
import * as THREE from 'three';

const H = 0.92; // 身高
const bodyGeo = (() => {
  const pts = [];
  const n = 28;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    // 底部圓、頂端尖：西瓜子的樣子
    const r = 0.36 * Math.pow(Math.sin(Math.PI * Math.min(u * 1.02, 1)), 0.72) * (1 - 0.5 * Math.pow(u, 1.4));
    pts.push(new THREE.Vector2(Math.max(r, 0.0001), u * H));
  }
  const g = new THREE.LatheGeometry(pts, 40);
  g.scale(1, 1, 0.6); // 壓扁：瓜子是扁的
  g.computeVertexNormals();
  return g;
})();
const eyeWhite = new THREE.SphereGeometry(0.085, 20, 14);
const pupilGeo = new THREE.SphereGeometry(0.05, 16, 12);
const shineGeo = new THREE.SphereGeometry(0.017, 8, 6);
const cheekGeo = new THREE.CircleGeometry(0.045, 16);
const footGeo = new THREE.SphereGeometry(0.075, 14, 10);
const mouthGeo = new THREE.TorusGeometry(0.035, 0.011, 6, 16, Math.PI);
const stripeGeo = new THREE.TorusGeometry(0.16, 0.012, 6, 24, Math.PI * 0.9);

const MAT = {
  white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
  pupil: new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.2 }),
  shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  cheek: new THREE.MeshBasicMaterial({ color: 0xff7a8a, transparent: true, opacity: 0.75, depthWrite: false }),
};
export const SEED_COLORS = {
  1: { body: 0x2b1d18, foot: 0x1a110e, mouth: 0xe8d6c8, stripe: 0x4a3328 }, // 黑籽
  2: { body: 0xf6ead0, foot: 0xd9c49c, mouth: 0x6b4a3a, stripe: 0xe2cfa6 }, // 白籽
};

export function makeSeed(color) {
  const c = SEED_COLORS[color];
  const root = new THREE.Group();       // 位置（棋盤上的點）
  const face = new THREE.Group();       // 轉向鏡頭
  const body = new THREE.Group();       // 擠壓、跳躍
  root.add(face); face.add(body); face.scale.setScalar(1.15); face.rotation.order = 'YXZ'; face.rotation.x = -0.38; // 往後仰一點，從上面看也看得到臉
  const bodyMat = new THREE.MeshStandardMaterial({ color: c.body, roughness: color === 1 ? 0.22 : 0.4, metalness: 0.05 });
  const mesh = new THREE.Mesh(bodyGeo, bodyMat); mesh.position.y = 0.07; mesh.castShadow = true; body.add(mesh);
  // 瓜子上的淡淡紋路
  const stripe = new THREE.Mesh(stripeGeo, new THREE.MeshStandardMaterial({ color: c.stripe, roughness: 0.5 }));
  stripe.position.set(0, 0.2, 0.2); stripe.rotation.set(-0.25, 0, Math.PI); stripe.scale.set(1, 0.7, 1); body.add(stripe);
  // 眼睛
  const eyes = new THREE.Group(); eyes.position.set(0, 0.5, 0.17); body.add(eyes);
  const pupils = [];
  const balls = new THREE.Group(); eyes.add(balls);
  for (const sx of [-1, 1]) {
    const w = new THREE.Mesh(eyeWhite, MAT.white); w.position.set(sx * 0.1, 0, 0); w.scale.set(1, 1.15, 0.6); balls.add(w);
    const p = new THREE.Mesh(pupilGeo, MAT.pupil); p.position.set(sx * 0.1, -0.01, 0.045); p.scale.set(1, 1.1, 0.6); balls.add(p); pupils.push(p);
    const s = new THREE.Mesh(shineGeo, MAT.shine); s.position.set(sx * 0.1 + 0.02, 0.025, 0.075); balls.add(s); pupils.push(s);
    const ch = new THREE.Mesh(cheekGeo, MAT.cheek); ch.position.set(sx * 0.19, -0.1, 0.05); ch.rotation.y = sx * 0.5; eyes.add(ch);
  }
  const mouth = new THREE.Mesh(mouthGeo, new THREE.MeshBasicMaterial({ color: c.mouth }));
  mouth.position.set(0, -0.1, 0.07); mouth.rotation.z = Math.PI; eyes.add(mouth);
  // 暈眩時的螺旋眼
  const dizzy = new THREE.Group(); dizzy.visible = false; eyes.add(dizzy);
  const spiralMat = new THREE.MeshBasicMaterial({ color: color === 1 ? 0xffffff : 0x2b1d18 });
  for (const sx of [-1, 1]) {
    const sp = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 20, Math.PI * 1.6), spiralMat); sp.position.set(sx * 0.1, 0, 0.06); dizzy.add(sp);
  }
  // 腳丫
  const feet = [];
  for (const sx of [-1, 1]) {
    const f = new THREE.Mesh(footGeo, new THREE.MeshStandardMaterial({ color: c.foot, roughness: 0.5 }));
    f.position.set(sx * 0.13, 0.035, 0.05); f.scale.set(1, 0.55, 1.4); f.castShadow = true; body.add(f); feet.push(f);
  }
  root.userData = {
    color, face, body, eyes, balls, pupils, mouth, dizzy, feet, bodyMat,
    phase: Math.random() * 10, blinkAt: 1 + Math.random() * 4, hop: 0, selected: false, busy: false,
  };
  return root;
}

// 每幀：呼吸、眨眼、被選中時跳
export function animateSeed(s, t, dt, camPos) {
  const u = s.userData;
  // 面向鏡頭（只轉水平）
  if (!u.busyFace) {
    const dx = camPos.x - s.position.x, dz = camPos.z - s.position.z;
    const want = Math.atan2(dx, dz);
    let d = want - u.face.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    u.face.rotation.y += d * Math.min(1, dt * 6);
  }
  if (u.busy) return;
  const ph = t * 2.2 + u.phase;
  if (u.selected) {
    const j = Math.abs(Math.sin(t * 7));
    u.body.position.y = j * 0.28;
    u.body.scale.set(1 - j * 0.04 + (j < 0.15 ? 0.08 : 0), 1 + j * 0.08 - (j < 0.15 ? 0.12 : 0), 1);
  } else {
    u.body.position.y = 0;
    const b = Math.sin(ph) * 0.025;
    u.body.scale.set(1 - b, 1 + b, 1);
    u.body.rotation.z = Math.sin(ph * 0.5) * 0.04;
  }
  // 眨眼
  u.blinkAt -= dt;
  const blink = u.blinkAt < 0 && u.blinkAt > -0.12;
  if (!u.dizzy.visible) u.balls.scale.y = blink ? 0.12 : 1;
  if (u.blinkAt < -0.12) u.blinkAt = 2 + Math.random() * 4;
}
