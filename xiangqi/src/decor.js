// 山水布景：水榭平台、湖面、遠山長卷、奇峰、涼亭、松樹、太湖石、荷花、小舟、仙鶴、落花、雲霧
import * as THREE from 'three';
import { panorama, woodTexture, rng, canvas } from './paint.js';

const tex = (cv, srgb = true) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });

export function buildDecor(scene, { lite = false } = {}) {
  const r = rng(888);
  const upd = [];
  const g = new THREE.Group(); scene.add(g);

  // ===== 遠山長卷（大圓筒內側） =====
  const pano = tex(panorama(lite ? 2048 : 4096, lite ? 512 : 1024));
  pano.wrapS = THREE.RepeatWrapping;
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(150, 150, 120, 64, 1, true), new THREE.MeshBasicMaterial({ map: pano, side: THREE.BackSide, fog: false }));
  cyl.position.y = 18; g.add(cyl);
  const dome = new THREE.Mesh(new THREE.CircleGeometry(150, 48), new THREE.MeshBasicMaterial({ color: 0xd9ccab, fog: false }));
  dome.rotation.x = Math.PI / 2; dome.position.y = 77.9; g.add(dome);

  // ===== 湖面 =====
  const [wc, wg] = canvas(512, 512);
  wg.fillStyle = '#d3d6c6'; wg.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) { wg.strokeStyle = `rgba(70,80,70,${0.05 + r() * 0.12})`; wg.lineWidth = 1 + r() * 1.5; const x = r() * 512, y = r() * 512, l = 20 + r() * 70; wg.beginPath(); wg.moveTo(x, y); wg.quadraticCurveTo(x + l / 2, y - 3, x + l, y); wg.stroke(); }
  const wt = tex(wc); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(26, 26);
  const water = new THREE.Mesh(new THREE.CircleGeometry(150, 64), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.25, metalness: 0.1, color: 0xe6e8dc }));
  water.rotation.x = -Math.PI / 2; water.position.y = -0.9; water.receiveShadow = true; g.add(water);
  upd.push((t) => { wt.offset.set(t * 0.004, t * 0.002); });

  // ===== 湖中群峰（3D 水墨山：峰頂濃墨、山腳淡成霧，從上往下看有「深遠」的層次） =====
  const inkMountain = (h, rb, seed) => {
    const rr = rng(seed);
    const geo = new THREE.CylinderGeometry(rb * 0.08, rb, h, 22, 14, false);
    const p = geo.attributes.position; const cols = [];
    const paperC = new THREE.Color(0xe8dfc6), inkC = new THREE.Color(0x161a1c), azure = new THREE.Color(0x24679a), malach = new THREE.Color(0x2f8a6e);
    const ph = [rr() * 6, rr() * 6, rr() * 6];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const t = Math.min(1, Math.max(0, (y + h / 2) / h)); const a = Math.atan2(z, x);
      // 桂林石峰：上面窄而圓，中段有凹凸，往下撐開
      const prof = Math.pow(1 - t, 0.55) * 0.92 + 0.08;
      const bump = 1 + Math.sin(a * 3 + ph[0]) * 0.12 + Math.sin(a * 7 + ph[1] + t * 5) * 0.07 + Math.sin(t * 9 + ph[2]) * 0.06;
      const rad = rb * prof * bump;
      p.setXYZ(i, Math.cos(a) * rad, y + (t > 0.97 ? Math.sin(a * 2) * h * 0.02 : 0), Math.sin(a) * rad);
      // 潑彩：山頂濃墨，山腰石青／石綠滲開，山腳淡入雲霧
      const k = Math.sin(a * 2 + ph[0] + t * 3) * 0.5 + 0.5;
      const color = k > 0.5 ? azure.clone().lerp(malach, (k - 0.5) * 2) : azure.clone();
      const c = t > 0.72 ? inkC.clone().lerp(color, (1 - t) * 1.2) : t > 0.3 ? color.clone().lerp(inkC, Math.max(0, (t - 0.55) * 2)) : paperC.clone().lerp(color, t / 0.3);
      c.lerp(paperC, rr() * 0.12);
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    m.position.y = h / 2 - 1.2;
    const grp = new THREE.Group(); grp.add(m);
    // 峰頂與山腰的小松
    const pineMat = new THREE.MeshLambertMaterial({ color: 0x23291f, flatShading: true });
    for (let k = 0; k < 5 + rr() * 6; k++) {
      const t = 0.55 + rr() * 0.42, a = rr() * 6.28, rad = rb * (Math.pow(1 - t, 0.55) * 0.92 + 0.08) * 0.95;
      const tr = new THREE.Mesh(new THREE.ConeGeometry(0.35 + rr() * 0.4, 1 + rr() * 1.2, 5), pineMat);
      tr.position.set(Math.cos(a) * rad, t * h - 1.2 + 0.4, Math.sin(a) * rad); grp.add(tr);
    }
    return grp;
  };
  // 兩圈山：近的一圈 26~42，遠的一圈 55~85
  const ring = (n, d0, d1, h0, h1, seed0) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r() - 0.5) * 0.25;
      const d = d0 + r() * (d1 - d0);
      const x = Math.cos(a) * d * 1.2, z = Math.sin(a) * d;
      const h = h0 + r() * (h1 - h0), rb = 3.2 + r() * 3 + h * 0.14;
      const mtn = inkMountain(h, rb, seed0 + i * 13); mtn.position.set(x, 0, z); mtn.rotation.y = r() * 6; g.add(mtn);
      if (r() < 0.6) { const m2 = inkMountain(h * (0.45 + r() * 0.3), rb * 0.7, seed0 + i * 31 + 7); m2.position.set(x + (r() - 0.5) * rb * 2.4, 0, z + (r() - 0.5) * rb * 1.6); g.add(m2); }
    }
  };
  // 棋盤兩頭正後方的近山（直立手機往前看時，水面上就有山）
  for (const [x, z, h, sd] of [[-10, -21, 15, 41], [9, -24, 19, 43], [-1, -31, 24, 47], [16, -19, 11, 49], [-17, -26, 13, 53],
    [10, 21, 15, 61], [-9, 24, 18, 63], [1, 31, 23, 67]]) {
    const m = inkMountain(h, 3.6 + h * 0.13, sd); m.position.set(x, 0, z); m.rotation.y = sd; g.add(m);
  }
  ring(lite ? 11 : 15, 27, 40, 10, 26, 300);
  ring(lite ? 9 : 13, 55, 85, 22, 42, 700);

  // ===== 水榭平台（木頭地板＋紅欄杆） =====
  const plank = tex(woodTexture(512, 512, { base: '#8a5a36', dark: '50,28,12', seed: 11, rings: 70 }));
  plank.wrapS = plank.wrapT = THREE.RepeatWrapping; plank.repeat.set(3, 3);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.5, 15.2), std(0xffffff, { map: plank, roughness: 0.8 }));
  deck.position.y = -0.25; deck.receiveShadow = true; g.add(deck);
  const stone = std(0x9a978c, { roughness: 0.95 });
  for (const [x, z] of [[-8.6, -6.8], [8.6, -6.8], [-8.6, 6.8], [8.6, 6.8], [0, -6.8], [0, 6.8]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 2, 10), stone); p.position.set(x, -1.4, z); g.add(p);
  }
  const lacquer = std(0x8e1f17, { roughness: 0.45 });
  const railY = 0.55;
  const rail = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.round(len / 2);
    for (let i = 0; i <= n; i++) {
      const k = i / n, post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.2, 0.22), lacquer);
      post.position.set(x0 + (x1 - x0) * k, 0.6, z0 + (z1 - z0) * k); post.castShadow = true; g.add(post);
    }
    for (const y of [railY, 1.1]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 0.12), lacquer);
      b.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); b.rotation.y = -Math.atan2(z1 - z0, x1 - x0); g.add(b);
    }
  };
  // 圍欄拿掉了，水榭四面開闊

  // ===== 涼亭（左後方） =====
  const pav = new THREE.Group(); pav.position.set(-17.5, 0, -13); pav.rotation.y = 0.5; g.add(pav);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 1.2, 6), stone); base.position.y = -0.4; pav.add(base);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.2, 8), lacquer); c.position.set(Math.cos(a) * 3.3, 2.3, Math.sin(a) * 3.3); c.castShadow = true; pav.add(c); }
  const roofMat = std(0x2c2f2c, { roughness: 0.7, side: THREE.DoubleSide });
  const roofGeo = new THREE.ConeGeometry(5.2, 2.6, 6, 4, true);
  { // 屋簷往上翹
    const p = roofGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const rad = Math.hypot(p.getX(i), p.getZ(i)); if (y < 0) p.setY(i, y + Math.pow(rad / 5.2, 6) * 1.2 - (1 - rad / 5.2) * 0.4); }
    roofGeo.computeVertexNormals();
  }
  const roof = new THREE.Mesh(roofGeo, roofMat); roof.position.y = 5.6; roof.castShadow = true; pav.add(roof);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), std(0xc9a43b, { metalness: 0.6, roughness: 0.3 })); tip.position.y = 7.05; pav.add(tip);
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.08), lacquer); plaque.position.set(0, 4.1, 3.0); pav.add(plaque);

  // ===== 松樹（右後方，水墨風） =====
  const pine = (x, z, s) => {
    const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); g.add(t);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.6, 2, 0.2), new THREE.Vector3(-0.4, 4, -0.1), new THREE.Vector3(0.8, 6.2, 0.3), new THREE.Vector3(2.2, 7.4, 0.2)]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.32, 8), std(0x4a3a2c, { roughness: 1 })); trunk.castShadow = true; t.add(trunk);
    const leafMat = std(0x2f4a36, { roughness: 1, flatShading: true });
    const pads = [[2.4, 7.5, 0.2, 2.4], [-0.6, 6.1, 0.2, 2.0], [1.4, 5.2, -0.5, 1.7], [-1.2, 4.2, 0.4, 1.5], [3.8, 7.2, 0.4, 1.4], [0.6, 8.1, -0.2, 1.6]];
    for (const [px, py, pz, ps] of pads) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), leafMat);
      pad.scale.set(ps * 1.3, ps * 0.32, ps); pad.position.set(px, py, pz); pad.castShadow = true; t.add(pad);
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, ps * 1.2, 5), std(0x4a3a2c)); br.position.set(px * 0.7, py - 0.15, pz * 0.7); br.rotation.z = -Math.atan2(px, 3) * 0.8; t.add(br);
    }
    return t;
  };
  const p1 = pine(12.6, -9.8, 1.25); const p2 = pine(-12.2, 8.6, 0.8); p2.rotation.y = 2.2; const p3 = pine(13.2, 4.5, 0.9); p3.rotation.y = 3.6;
  upd.push(t => { p1.rotation.z = Math.sin(t * 0.6) * 0.008; p2.rotation.z = Math.sin(t * 0.7 + 1) * 0.01; });

  // ===== 太湖石 =====
  const rockMat = std(0x8f8e86, { roughness: 1, flatShading: true });
  const rock = (x, y, z, s, seed) => {
    const geo = new THREE.IcosahedronGeometry(1, 2); const p = geo.attributes.position; const rr = rng(seed);
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 0.7 + Math.sin(v.x * 3 + seed) * 0.15 + Math.cos(v.y * 4 + seed) * 0.12 + rr() * 0.12; v.multiplyScalar(k); v.y *= 1.6; p.setXYZ(i, v.x, v.y, v.z); }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rockMat); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = seed; m.castShadow = true; m.receiveShadow = true; g.add(m);
  };
  rock(11.4, 0.3, -6.2, 1.4, 3); rock(12.4, -0.2, -3.6, 0.8, 7); rock(-11.2, -0.2, -2, 1.2, 5); rock(-11.8, -0.4, 9.6, 1.6, 9); rock(12.6, -0.3, 9.2, 1.1, 11); rock(-12.4, -0.3, -8.8, 0.9, 13);

  // ===== 荷花荷葉 =====
  const leafMat = std(0x4f7a46, { roughness: 0.9, side: THREE.DoubleSide });
  const petalMat = std(0xf2b8c0, { roughness: 0.7, side: THREE.DoubleSide });
  const lotusSpots = [];
  for (let i = 0; i < (lite ? 26 : 44); i++) {
    const a = r() * Math.PI * 2, d = 10.5 + r() * 14;
    const x = Math.cos(a) * d * 1.1, z = Math.sin(a) * d;
    if (Math.abs(x) < 10 && Math.abs(z) < 8.2) continue;
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.9 + r() * 0.8, 16, 0.3, Math.PI * 1.85), leafMat);
    leaf.rotation.x = -Math.PI / 2; leaf.rotation.z = r() * 6; leaf.position.set(x, -0.86, z); g.add(leaf);
    lotusSpots.push(leaf);
    if (r() < 0.4) {
      const fl = new THREE.Group(); fl.position.set(x + 0.4, -0.7, z + 0.3); g.add(fl);
      for (let k = 0; k < 8; k++) { const pt = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6, 0, Math.PI), petalMat); pt.scale.set(0.6, 1.4, 0.6); pt.position.set(Math.cos(k * 0.785) * 0.18, 0.3, Math.sin(k * 0.785) * 0.18); pt.rotation.set(Math.sin(k * 0.785) * 0.5, k * 0.785, -Math.cos(k * 0.785) * 0.5); fl.add(pt); }
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.1, 10), std(0xd9c24a)); core.position.y = 0.35; fl.add(core);
    }
  }
  upd.push(t => { lotusSpots.forEach((l, i) => { l.position.y = -0.86 + Math.sin(t * 0.8 + i) * 0.015; }); });

  // ===== 小舟與漁翁（在遠處慢慢划） =====
  const boat = new THREE.Group(); g.add(boat);
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), std(0x5a4030, { side: THREE.DoubleSide }));
  hull.scale.set(2.6, 0.55, 0.7); boat.add(hull);
  const man = new THREE.Group(); man.position.set(0.8, 0, 0); boat.add(man);
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 8), std(0x6b6b60)); body.position.y = 0.5; man.add(body);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.3, 12), std(0xcfb27a)); hat.position.y = 1.15; man.add(hat);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.4, 4), std(0x3a2a1a)); rod.position.set(1.2, 1.1, 0); rod.rotation.z = -1.0; man.add(rod);
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.4, 12, 1, true, 0, Math.PI), std(0x3c3a30, { side: THREE.DoubleSide })); canopy.rotation.z = Math.PI / 2; canopy.rotation.y = Math.PI / 2; canopy.position.set(-0.8, 0.35, 0); boat.add(canopy);
  upd.push(t => {
    const a = t * 0.025 + 2.2; const d = 34;
    boat.position.set(Math.cos(a) * d, -0.85 + Math.sin(t * 1.3) * 0.05, Math.sin(a) * d * 0.8 - 6);
    boat.rotation.y = -a; boat.rotation.z = Math.sin(t * 1.1) * 0.04;
  });

  // ===== 仙鶴（三隻在空中盤旋） =====
  const crane = () => {
    const c = new THREE.Group();
    const white = std(0xf4f1e8), black = std(0x1d1d1b);
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), white); bd.scale.set(1.6, 0.6, 0.6); c.add(bd);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.4, 6), white); neck.position.set(1.2, 0.25, 0); neck.rotation.z = -1.3; c.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), white); head.position.set(1.85, 0.4, 0); c.add(head);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), std(0xc0281e)); cap.position.set(1.85, 0.5, 0); c.add(cap);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.45, 5), std(0x8a8a70)); beak.position.set(2.1, 0.36, 0); beak.rotation.z = -1.6; c.add(beak);
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.4, 4), black); legs.position.set(-1.3, -0.05, 0); legs.rotation.z = -1.5; c.add(legs);
    const wings = [];
    for (const s of [1, -1]) {
      const piv = new THREE.Group(); piv.position.set(0, 0.1, 0.25 * s); c.add(piv);
      const wGeo = new THREE.PlaneGeometry(1.3, 1.8); wGeo.translate(0, 0, 0);
      const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 1.9), white); w.position.z = 0.95 * s; piv.add(w);
      const tipw = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.05, 1.0), black); tipw.position.set(-0.35, 0, 1.6 * s); piv.add(tipw);
      wings.push([piv, s]);
    }
    c.userData.wings = wings; c.scale.setScalar(1.5);
    return c;
  };
  const cranes = [0, 1, 2].map(i => { const c = crane(); g.add(c); return c; });
  upd.push(t => {
    cranes.forEach((c, i) => {
      const a = t * 0.07 + i * 0.3, R = 46 + i * 3;
      c.position.set(Math.cos(a) * R, 21 + i * 1.5 + Math.sin(t * 0.7 + i) * 0.8, Math.sin(a) * R * 0.8 - 10);
      c.rotation.y = -a - Math.PI / 2 + Math.PI;
      const flap = Math.sin(t * 3.2 + i * 1.3) * 0.55;
      for (const [piv, s] of c.userData.wings) piv.rotation.x = flap * s;
    });
  });

  // ===== 雲霧（貼著水面慢慢飄） =====
  const [mc, mg] = canvas(256, 256);
  const mgr = mg.createRadialGradient(128, 128, 0, 128, 128, 128); mgr.addColorStop(0, 'rgba(250,245,232,.85)'); mgr.addColorStop(1, 'rgba(250,245,232,0)');
  mg.fillStyle = mgr; mg.fillRect(0, 0, 256, 256);
  const mistMat = new THREE.SpriteMaterial({ map: tex(mc), transparent: true, depthWrite: false, opacity: 0.55 });
  const mists = [];
  for (let i = 0; i < (lite ? 10 : 22); i++) {
    const s = new THREE.Sprite(mistMat); const a = r() * 6.28, d = 20 + r() * 50;
    s.position.set(Math.cos(a) * d, 0.5 + r() * 4, Math.sin(a) * d); s.scale.set(26 + r() * 20, 6 + r() * 4, 1);
    s.userData.v = 0.3 + r() * 0.5; g.add(s); mists.push(s);
  }
  upd.push((t, dt) => { for (const s of mists) { s.position.x += s.userData.v * dt; if (s.position.x > 80) s.position.x = -80; } });

  // ===== 梅花瓣飄落 =====
  const [pc, pg] = canvas(64, 64);
  pg.fillStyle = '#f4c6cc'; pg.beginPath(); pg.ellipse(32, 32, 26, 16, 0.5, 0, 6.28); pg.fill();
  pg.fillStyle = 'rgba(200,60,80,.5)'; pg.beginPath(); pg.arc(30, 32, 5, 0, 6.28); pg.fill();
  const NPET = lite ? 60 : 140;
  const pgeo = new THREE.BufferGeometry(); const pp = new Float32Array(NPET * 3); const pv = [];
  for (let i = 0; i < NPET; i++) { pp[i * 3] = (r() - 0.5) * 34; pp[i * 3 + 1] = r() * 14; pp[i * 3 + 2] = (r() - 0.5) * 26; pv.push([0.2 + r() * 0.4, r() * 6, 0.4 + r() * 0.5]); }
  pgeo.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const petals = new THREE.Points(pgeo, new THREE.PointsMaterial({ map: tex(pc), size: 0.32, transparent: true, depthWrite: false, alphaTest: 0.1 }));
  g.add(petals);
  let burst = 0;
  upd.push((t, dt) => {
    const sp = burst > 0 ? 3 : 1; burst = Math.max(0, burst - dt);
    for (let i = 0; i < NPET; i++) {
      const [fall, ph, sway] = pv[i];
      pp[i * 3 + 1] -= fall * dt * sp; pp[i * 3] += Math.sin(t * sway + ph) * dt * 0.6 + dt * 0.25;
      pp[i * 3 + 2] += Math.cos(t * sway * 0.7 + ph) * dt * 0.3;
      if (pp[i * 3 + 1] < -0.8) { pp[i * 3 + 1] = 12 + r() * 4; pp[i * 3] = (r() - 0.5) * 34; pp[i * 3 + 2] = (r() - 0.5) * 26; }
    }
    pgeo.attributes.position.needsUpdate = true;
  });

  return {
    group: g,
    petalBurst(sec = 4) { burst = sec; },
    update(t, dt) { for (const f of upd) f(t, dt); },
  };
}
