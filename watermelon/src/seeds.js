// Q 版西瓜子棋子（照杏鮑菇寶寶的樣子）：奶油色圓肚身體、頭上戴著一片西瓜子殼當帽子、
// 黑線畫的臉、線條小手（圓圈手掌）和小腳（圈圈腳丫）
// 帽子分黑籽／白籽；表情分敵我：我方笑咪咪、敵方壞壞挑眉
import * as THREE from 'three';

// ===== 身體（下面圓、上面收窄成脖子）=====
const BODY_TOP = 0.78;
function bodyR(y) {
  const u = y / BODY_TOP;
  const base = Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.98 + 0.02)), 0.55);
  return 0.39 * base * (1 - 0.42 * Math.pow(u, 2.2)) + (u > 0.85 ? (u - 0.85) * 0.25 : 0);
}
function bodyProfile(y0, y1, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; pts.push(new THREE.Vector2(Math.max(bodyR(y), 0.0001), y)); }
  return pts;
}
const bodyGeo = new THREE.LatheGeometry(bodyProfile(0, BODY_TOP, 36), 48);
// 臉：身體正面的一塊，比身體大一點點，貼上透明的臉部貼圖
const FACE_Y0 = 0.14, FACE_Y1 = 0.62, FACE_W = Math.PI * 0.95;
const faceGeo = new THREE.LatheGeometry(bodyProfile(FACE_Y0, FACE_Y1, 24).map(p => new THREE.Vector2(p.x * 1.006, p.y)), 32, -FACE_W / 2, FACE_W);
// 帽子（西瓜子殼）：扁扁的圓頂，邊緣往下包
function capProfile() {
  const pts = [];
  const n = 20, R = 0.36, Hc = 0.2;
  pts.push(new THREE.Vector2(0.2, -0.02));
  pts.push(new THREE.Vector2(R * 0.92, -0.035));
  pts.push(new THREE.Vector2(R, 0.0));
  for (let i = 1; i <= n; i++) { const a = i / n * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(0.0001, R * Math.cos(a) * (1 + 0.03 * Math.sin(a * 2))), Math.sin(a) * Hc + 0.01)); }
  return pts;
}
const capGeo = new THREE.LatheGeometry(capProfile(), 48);
const capHalfGeo = [0, Math.PI].map(s => new THREE.LatheGeometry(capProfile(), 24, s, Math.PI));

// ===== 貼圖 =====
function noiseTex(base, dark, light, fibers) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) { g.fillStyle = Math.random() < 0.5 ? dark : light; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  if (fibers) for (let i = 0; i < 140; i++) { const x = Math.random() * 256; g.strokeStyle = dark; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 256 * 0.7 + Math.random() * 40); g.lineTo(x + (Math.random() - 0.5) * 6, 256); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const TEX = {};
const tex = (k, f) => TEX[k] || (TEX[k] = f());

// 臉部貼圖：u 左→右、v 下→上；畫布 1024×512 對應臉那一塊
const FACES = {};
function faceTex(kind) {
  if (FACES[kind]) return FACES[kind];
  const W = 1024, Hh = 512, c = document.createElement('canvas'); c.width = W; c.height = Hh; const g = c.getContext('2d');
  g.lineCap = 'round'; g.lineJoin = 'round';
  const ink = '#1d1412', LW = 15;
  const EX = 0.36 * W, EX2 = 0.64 * W, EY = 0.42 * Hh;
  const blush = (x, y) => {
    g.fillStyle = 'rgba(255,128,150,.75)'; g.beginPath(); g.ellipse(x, y, 62, 40, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(225,60,85,.8)'; g.lineWidth = 7;
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x + i * 22 - 7, y + 16); g.lineTo(x + i * 22 + 7, y - 16); g.stroke(); }
  };
  const happyEye = (x) => { g.strokeStyle = ink; g.lineWidth = LW; g.beginPath(); g.arc(x, EY + 22, 44, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); };
  const mouthPath = (w, h) => {
    const cx = W / 2, top = 0.58 * Hh;
    g.beginPath(); g.moveTo(cx - 62 * w, top); g.quadraticCurveTo(cx, top - 10, cx + 62 * w, top);
    g.quadraticCurveTo(cx + 60 * w, top + 120 * h, cx, top + 120 * h); g.quadraticCurveTo(cx - 60 * w, top + 120 * h, cx - 62 * w, top); g.closePath();
    return { cx, top };
  };
  const openMouth = (w = 1, h = 1) => {
    const { cx, top } = mouthPath(w, h); g.fillStyle = '#4a2418'; g.fill();
    g.save(); g.clip(); g.fillStyle = '#ff8a98'; g.beginPath(); g.ellipse(cx, top + 118 * h, 52 * w, 58 * h, 0, 0, 7); g.fill(); g.restore();
    mouthPath(w, h); g.strokeStyle = ink; g.lineWidth = LW; g.stroke();
  };
  const dotEye = (x, closed) => {
    if (closed) { g.strokeStyle = ink; g.lineWidth = LW; g.beginPath(); g.moveTo(x - 34, EY + 8); g.lineTo(x + 34, EY + 8); g.stroke(); return; }
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, EY + 6, 30, 40, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 10, EY - 8, 11, 0, 7); g.fill();
  };
  if (kind === 'happy' || kind === 'cheer') {
    happyEye(EX); happyEye(EX2); openMouth(kind === 'cheer' ? 1.15 : 1, kind === 'cheer' ? 1.15 : 1);
    blush(0.2 * W, 0.62 * Hh); blush(0.8 * W, 0.62 * Hh);
  } else if (kind === 'enemy' || kind === 'enemyBlink' || kind === 'enemyCheer') {
    // 壞壞的：倒八字眉、豆豆眼、歪嘴笑露小虎牙
    g.strokeStyle = ink; g.lineWidth = LW;
    g.beginPath(); g.moveTo(EX - 50, EY - 70); g.lineTo(EX + 34, EY - 44); g.stroke();
    g.beginPath(); g.moveTo(EX2 + 50, EY - 70); g.lineTo(EX2 - 34, EY - 44); g.stroke();
    dotEye(EX, kind === 'enemyBlink'); dotEye(EX2, kind === 'enemyBlink');
    if (kind === 'enemyCheer') openMouth(1.1, 1.0);
    else {
      const cx = W / 2, y = 0.66 * Hh;
      g.beginPath(); g.moveTo(cx - 70, y - 4); g.quadraticCurveTo(cx - 5, y + 62, cx + 78, y - 26); g.lineTo(cx + 60, y + 6); g.quadraticCurveTo(cx - 5, y + 34, cx - 70, y - 4);
      g.fillStyle = '#4a2418'; g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx + 20, y + 14); g.lineTo(cx + 38, y + 14); g.lineTo(cx + 29, y + 38); g.closePath(); g.fill();
      g.strokeStyle = ink; g.lineWidth = LW; g.beginPath(); g.moveTo(cx - 70, y - 4); g.quadraticCurveTo(cx - 5, y + 62, cx + 78, y - 26); g.stroke();
    }
    blush(0.2 * W, 0.64 * Hh); blush(0.8 * W, 0.64 * Hh);
  } else if (kind === 'dizzy') {
    g.strokeStyle = ink; g.lineWidth = 11;
    for (const x of [EX, EX2]) { g.beginPath(); for (let a = 0; a < Math.PI * 5; a += 0.15) { const r = 4 + a * 3.2; g.lineTo(x + Math.cos(a) * r, EY + 6 + Math.sin(a) * r); } g.stroke(); }
    g.lineWidth = LW; g.beginPath(); const cx = W / 2, y = 0.7 * Hh;
    for (let i = 0; i <= 8; i++) g.lineTo(cx - 70 + i * 17.5, y + (i % 2 ? -12 : 12)); g.stroke();
    blush(0.2 * W, 0.62 * Hh); blush(0.8 * W, 0.62 * Hh);
  } else if (kind === 'cry') {
    g.strokeStyle = ink; g.lineWidth = LW;
    g.beginPath(); g.moveTo(EX - 36, EY - 22); g.lineTo(EX + 30, EY + 6); g.lineTo(EX - 36, EY + 34); g.stroke();
    g.beginPath(); g.moveTo(EX2 + 36, EY - 22); g.lineTo(EX2 - 30, EY + 6); g.lineTo(EX2 + 36, EY + 34); g.stroke();
    g.fillStyle = 'rgba(110,200,255,.9)';
    for (const x of [EX - 4, EX2 + 4]) { g.beginPath(); g.moveTo(x - 16, EY + 40); g.lineTo(x + 16, EY + 40); g.lineTo(x + 12, Hh); g.lineTo(x - 12, Hh); g.closePath(); g.fill(); }
    openMouth(0.8, 1.05);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  FACES[kind] = t; return t;
}

// ===== 材質 =====
const INK = new THREE.MeshBasicMaterial({ color: 0x1d1412 });
const bodyMat = (kernel) => new THREE.MeshStandardMaterial({
  color: kernel ? 0xfff1c9 : 0xffffff, roughness: 0.7, emissive: kernel ? 0x3a2c10 : 0x302818, // 亮一點的奶油色
  map: tex('body', () => noiseTex('#f2e6d0', 'rgba(170,140,100,.18)', 'rgba(255,255,255,.25)', true)),
});
export const SEED_COLORS = {
  1: { rim: 0x120b09 },  // 黑籽
  2: { rim: 0xb89a66 },  // 白籽
};
const capMat = color => tex('capmat' + color, () => {
  const map = color === 1 ? noiseTex('#3a2a24', 'rgba(0,0,0,.35)', 'rgba(120,90,70,.25)') : noiseTex('#efe2c2', 'rgba(150,115,70,.22)', 'rgba(255,255,255,.35)');
  return new THREE.MeshStandardMaterial({ color: 0xffffff, map, roughness: color === 1 ? 0.35 : 0.55, metalness: 0.02, side: THREE.DoubleSide });
});

// 線條：細細的黑管子
function line(points, r = 0.013) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 16, r, 6, false), INK);
}
const ringGeo = new THREE.TorusGeometry(0.032, 0.012, 6, 18);
const footGeo = new THREE.TorusGeometry(0.038, 0.012, 6, 18);

let MINE = 1;
export const setMine = c => { MINE = c; };
export const isEnemy = color => color !== MINE;

export function makeSeed(color, { kernel = false } = {}) {
  const enemy = !kernel && isEnemy(color);
  const root = new THREE.Group();
  const face = new THREE.Group();
  const body = new THREE.Group();
  root.add(face); face.add(body);
  face.scale.setScalar(kernel ? 0.8 : 1.12); face.rotation.order = 'YXZ'; face.rotation.x = -0.38;
  const BY = 0.13; // 身體離地（腳的長度）
  const mesh = new THREE.Mesh(bodyGeo, bodyMat(kernel)); mesh.position.y = BY; mesh.castShadow = true; body.add(mesh);
  // 臉（換貼圖：平常、眨眼、歡呼、暈、哭）
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex(kernel ? 'cry' : enemy ? 'enemy' : 'happy'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const faceMesh = new THREE.Mesh(faceGeo, faceMat); faceMesh.position.y = BY;
  const balls = new THREE.Group(); balls.add(faceMesh); body.add(balls);
  const dizzyMat = new THREE.MeshBasicMaterial({ map: faceTex('dizzy'), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const dizzyMesh = new THREE.Mesh(faceGeo, dizzyMat); dizzyMesh.position.y = BY;
  const dizzy = new THREE.Group(); dizzy.add(dizzyMesh); dizzy.visible = false; body.add(dizzy);
  // 帽子（西瓜子殼）
  const cap = new THREE.Group(); cap.position.y = BY + BODY_TOP - 0.06; body.add(cap);
  if (!kernel) {
    const cm = new THREE.Mesh(capGeo, capMat(color)); cm.castShadow = true; cap.add(cm);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.09, 16), capMat(color)); tip.position.y = 0.23; cap.add(tip); // 西瓜子尖尖的小頭
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.008, 6, 48), new THREE.MeshBasicMaterial({ color: SEED_COLORS[color].rim }));
    rim.rotation.x = Math.PI / 2; cap.add(rim);
  }
  // 小手：肩膀伸出的線，末端圓圈手掌
  const arms = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.33, BY + 0.38, 0.03); body.add(piv);
    piv.add(line([[0, 0, 0], [sx * 0.03, -0.07, 0.01], [0, -0.14, 0], [sx * 0.02, -0.2, 0]]));
    const hand = new THREE.Mesh(ringGeo, INK); hand.position.set(sx * 0.02, -0.235, 0); piv.add(hand);
    piv.rotation.z = sx * 0.5;
    arms.push({ piv, sx });
  }
  // 小腳：短線 + 圈圈腳丫
  const feet = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * 0.13, 0.15, 0.02); face.add(piv);
    piv.add(line([[0, 0, 0], [sx * 0.01, -0.06, 0.01], [0, -0.12, 0.02]]));
    const foot = new THREE.Mesh(footGeo, INK); foot.rotation.x = Math.PI / 2; foot.scale.set(1, 1.4, 1); foot.position.set(sx * 0.01, -0.125, 0.05); piv.add(foot);
    feet.push({ piv, sx });
  }
  root.userData = {
    color, enemy, kernel, face, body, balls, dizzy, feet, arms, sprout: cap, faceMat,
    mouth: new THREE.Group(), // 舊程式會改 mouth.scale：現在改用換臉
    faces: kernel ? null : enemy ? { normal: faceTex('enemy'), blink: faceTex('enemyBlink'), cheer: faceTex('enemyCheer') } : { normal: faceTex('happy'), blink: faceTex('happy'), cheer: faceTex('cheer') },
    phase: Math.random() * 10, blinkAt: 1 + Math.random() * 4, selected: false, busy: false, tilt: -0.38,
  };
  return root;
}

// 破掉的西瓜子殼（帽子裂成左右兩片），裝在碗裡用
export function makeShell(color) {
  const g = new THREE.Group();
  const halves = capHalfGeo.map(geo => {
    const piv = new THREE.Group(); g.add(piv);
    const m = new THREE.Mesh(geo, capMat(color)); m.position.y = 0.1; m.castShadow = true; piv.add(m);
    return piv;
  });
  g.scale.setScalar(1.12);
  g.userData = { halves, shell: true };
  return g;
}

export function setFace(s, k) { const u = s.userData || s; if (u.faces && u.faceMat.map !== u.faces[k]) { u.faceMat.map = u.faces[k]; u.faceMat.needsUpdate = true; } }

export function walkPose(s, p, amt = 1) {
  const u = s.userData;
  for (const { piv, sx } of u.feet) {
    const sw = Math.sin(p + (sx > 0 ? Math.PI : 0));
    piv.rotation.x = sw * 0.8 * amt;
    piv.position.y = 0.15 + Math.max(0, sw) * 0.05 * amt;
  }
  for (const { piv, sx } of u.arms) {
    piv.rotation.x = -Math.sin(p + (sx > 0 ? 0 : Math.PI)) * 0.9 * amt;
    piv.rotation.z = sx * (0.5 + 0.1 * amt);
  }
  u.body.position.y = Math.abs(Math.sin(p)) * 0.045 * amt;
  u.body.rotation.z = Math.sin(p) * 0.08 * amt;
  u.body.rotation.x = 0.07 * amt;
  u.body.scale.set(1, 1, 1);
  u.sprout.rotation.z = -Math.sin(p) * 0.08 * amt;
}
export function restPose(s) {
  const u = s.userData;
  for (const { piv } of u.feet) { piv.rotation.x = 0; piv.position.y = 0.15; }
  for (const { piv, sx } of u.arms) { piv.rotation.set(0, 0, sx * 0.5); }
  u.body.position.y = 0; u.body.rotation.set(0, 0, 0); u.sprout.rotation.set(0, 0, 0);
}

export function animateSeed(s, t, dt, camPos) {
  const u = s.userData;
  if (!u.walking) {
    const dx = camPos.x - s.position.x, dz = camPos.z - s.position.z;
    const want = Math.atan2(dx, dz);
    let d = want - u.face.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    u.face.rotation.y += d * Math.min(1, dt * 5);
    u.face.rotation.x += (u.tilt - u.face.rotation.x) * Math.min(1, dt * 5);
  }
  if (u.dragging) {
    walkPose(s, t * 16, 1);
    u.arms[0].piv.rotation.set(0, 0, -2.5); u.arms[1].piv.rotation.set(0, 0, 2.5);
    u.body.position.y = 0.45 + Math.sin(t * 8) * 0.04; setFace(s, 'cheer');
    return;
  }
  if (u.busy) return;
  const ph = t * 2.2 + u.phase;
  if (u.selected) {
    // 跟圖一樣：雙手舉高高、開心扭動
    const w = Math.sin(t * 10);
    u.arms[0].piv.rotation.set(0, 0, -2.45 + w * 0.3); u.arms[1].piv.rotation.set(0, 0, 2.45 - w * 0.3);
    u.body.rotation.set(0, 0, Math.sin(t * 8) * 0.1);
    u.body.position.y = 0;
    u.feet.forEach(({ piv }, i) => { piv.position.y = 0.15 + Math.max(0, Math.sin(t * 8 + i * Math.PI)) * 0.035; piv.rotation.x = 0; });
    u.sprout.rotation.z = Math.sin(t * 10) * 0.08;
    setFace(s, 'cheer');
    return;
  }
  const b = Math.sin(ph) * 0.022;
  u.body.scale.set(1 - b, 1 + b, 1);
  u.body.rotation.set(0, 0, Math.sin(ph * 0.5) * 0.03);
  u.body.position.y = 0;
  for (const { piv, sx } of u.arms) { piv.rotation.set(0, 0, sx * (0.5 + Math.sin(ph) * 0.08)); }
  for (const { piv } of u.feet) { piv.position.y = 0.15; piv.rotation.x = 0; }
  u.sprout.rotation.z = Math.sin(ph * 0.8) * 0.03;
  u.blinkAt -= dt;
  const blink = u.blinkAt < 0 && u.blinkAt > -0.13;
  if (u.blinkAt < -0.13) u.blinkAt = 2 + Math.random() * 4;
  setFace(s, blink ? 'blink' : 'normal');
}
