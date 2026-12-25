// 西瓜棋周圍的農田：田地、作物、柵欄、樹、Q 版農夫、拖拉機、稻草人、白雲
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const MV = typeof __MODELS_V__ === 'string' ? '?v=' + __MODELS_V__ : '';   // 模型版本碼，讓瀏覽器長期快取
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const NATURE = ['crop_melon', 'crops_dirtDoubleRow', 'crops_cornStageD', 'crops_wheatStageB', 'crops_leafsStageB', 'fence_simple', 'tree_oak', 'tree_default', 'tree_fat', 'flower_redA', 'flower_yellowA', 'plant_bush', 'grass_large'];
const CHARS = ['male-a', 'male-c', 'male-e', 'female-a', 'female-c', 'female-e'];

// 讀模型：Kenney Nature Kit 是不受光的材質，改成會受光、有陰影的
function litify(obj) {
  obj.traverse(o => {
    if (!o.isMesh) return;
    const old = Array.isArray(o.material) ? o.material : [o.material];
    const mats = old.map(m => {
      // Kenney 的葉子是偏藍的青綠色，換成比較像台灣農田的綠
      const n = (m.name || '').toLowerCase();
      const color = n.includes('leafsdark') ? new THREE.Color(0x2f8a34) : (n.includes('leafs') || n === 'grass') ? new THREE.Color(0x62b84a) : m.color;
      return new THREE.MeshLambertMaterial({ color, map: m.map || null, vertexColors: !!o.geometry.attributes.color });
    });
    o.material = mats.length === 1 ? mats[0] : mats;
    o.castShadow = true; o.receiveShadow = true;
  });
  return obj;
}

export async function loadFarmModels(base, onProgress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const list = [
    ...NATURE.map(n => ['n:' + n, `${base}nature/${n}.glb`]),
    ...CHARS.map(n => ['c:' + n, `${base}chars/character-${n}.glb`]),
    ['f:watermelon', `${base}food/watermelon.glb`],
  ];
  let done = 0;
  const out = {};
  await Promise.all(list.map(async ([k, url]) => {
    try { out[k] = await loader.loadAsync(url + MV); } catch (e) { console.warn('模型讀取失敗', url, e); }
    done++; if (onProgress) onProgress(done / list.length);
  }));
  return out;
}

// ===== 程式繪製的小道具 =====
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
function strawHat() {
  const g = new THREE.Group();
  const straw = M(0xe9c46a);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.52, 0.04, 24), straw); g.add(brim);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.26, 20), straw); top.position.y = 0.14; g.add(top);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.07, 20), M(0xc8322b)); band.position.y = 0.05; g.add(band);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function hoe() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 8), M(0x9b6b3f)); stick.position.y = 0.45; g.add(stick);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.16), M(0x9aa3ab, { metalness: 0.6, roughness: 0.4 }));
  blade.position.set(0, 1.0, 0.08); g.add(blade);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function wateringCan() {
  const g = new THREE.Group();
  const mat = M(0x3aa0d8, { metalness: 0.3, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.26, 16), mat); g.add(body);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.36, 8), mat); spout.position.set(0, 0.05, 0.22); spout.rotation.x = 1.0; g.add(spout);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 6, 12, Math.PI), mat); handle.position.y = 0.13; g.add(handle);
  return g;
}
function scarecrow() {
  const g = new THREE.Group();
  const wood = M(0x8b5a2b);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 8), wood); pole.position.y = 1.1; g.add(pole);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), wood); arm.position.y = 1.55; arm.rotation.z = Math.PI / 2; g.add(arm);
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, 0.32), M(0x4f86c6)); shirt.position.y = 1.35; g.add(shirt);
  const patch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.02), M(0xe76f51)); patch.position.set(0.15, 1.25, 0.17); g.add(patch);
  for (const s of [-1, 1]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.28), M(0x4f86c6)); sl.position.set(s * 0.55, 1.55, 0); g.add(sl); const hay = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 6), M(0xf2d16b)); hay.position.set(s * 0.86, 1.55, 0); hay.rotation.z = -s * Math.PI / 2; g.add(hay); }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), M(0xe8c99a)); head.position.y = 2.0; g.add(head);
  const eyeM = M(0x222222);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.02), eyeM); e.position.set(s * 0.1, 2.05, 0.29); e.rotation.z = 0.785; g.add(e); }
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 6, 12, Math.PI), eyeM); smile.position.set(0, 1.95, 0.28); smile.rotation.z = Math.PI; g.add(smile);
  const hat = strawHat(); hat.position.y = 2.25; hat.scale.setScalar(1.1); g.add(hat);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function tractor() {
  const g = new THREE.Group();
  const red = M(0xd8453b, { roughness: 0.45 }), dark = M(0x2a2a2a, { roughness: 0.9 }), yellow = M(0xf4c542);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.55, 1.6), red); body.position.set(0, 0.75, 0.15); g.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 0.8), red); hood.position.set(0, 0.7, 1.15); g.add(hood);
  const grill = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.05), M(0x555555)); grill.position.set(0, 0.7, 1.57); g.add(grill);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 0.75), M(0xffffff, { transparent: true, opacity: 0.35, roughness: 0.1 })); cab.position.set(0, 1.4, -0.25); g.add(cab);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.9), red); roof.position.set(0, 1.8, -0.25); g.add(roof);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), dark); pipe.position.set(0.25, 1.15, 1.2); g.add(pipe);
  const wheels = [];
  const mk = (r, w, x, z) => { const wh = new THREE.Group(); const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), dark); tire.rotation.z = Math.PI / 2; wh.add(tire); const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.02, 12), yellow); hub.rotation.z = Math.PI / 2; wh.add(hub); wh.position.set(x, r, z); g.add(wh); wheels.push(wh); };
  mk(0.55, 0.3, -0.62, -0.35); mk(0.55, 0.3, 0.62, -0.35); mk(0.32, 0.22, -0.5, 1.15); mk(0.32, 0.22, 0.5, 1.15);
  // Q 版司機（之後換成人物模型）
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { wheels, pipeTop: new THREE.Vector3(0.25, 1.5, 1.2) };
  return g;
}
function cloud() {
  const g = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const n = 4 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1.2 + Math.random() * 0.9, 14, 10), mat);
    s.position.set(i * 1.4 - n * 0.7, Math.random() * 0.6, (Math.random() - 0.5) * 1.2); g.add(s);
  }
  return g;
}

// 用模型或程式物件
function place(scene, src, x, z, { s = 1, ry = 0, y = 0 } = {}) {
  if (!src) return null;
  const o = src.scene ? litify(src.scene.clone(true)) : src;
  o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); scene.add(o);
  return o;
}
const rnd = (a, b) => a + Math.random() * (b - a);

// ===== 建整個農場 =====
export function buildFarm(scene, models) {
  const N = k => models['n:' + k];
  const actors = [];
  const mixers = [];

  // 草地：一塊大地 + 一點起伏的顏色
  const groundGeo = new THREE.CircleGeometry(80, 96);
  const cols = [];
  const pos = groundGeo.attributes.position;
  const base = new THREE.Color(0x7cc35a), alt = new THREE.Color(0x6aae4a);
  for (let i = 0; i < pos.count; i++) { const c = base.clone().lerp(alt, (Math.sin(pos.getX(i) * 0.3) * Math.cos(pos.getY(i) * 0.25) + 1) / 2); cols.push(c.r, c.g, c.b); }
  groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // 西瓜底下的泥土與稻草
  const dirt = new THREE.Mesh(new THREE.CircleGeometry(7.4, 48), new THREE.MeshLambertMaterial({ color: 0xa87a4d }));
  dirt.rotation.x = -Math.PI / 2; dirt.position.y = 0.01; dirt.receiveShadow = true; scene.add(dirt);
  const strawRing = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.35, 8, 48), new THREE.MeshLambertMaterial({ color: 0xe6c565 }));
  strawRing.rotation.x = -Math.PI / 2; strawRing.position.y = 0.05; strawRing.scale.z = 0.4; strawRing.receiveShadow = true; scene.add(strawRing);

  // 小路（環繞田地，拖拉機走這條）
  const roadR = 12.2;
  const road = new THREE.Mesh(new THREE.RingGeometry(roadR - 0.9, roadR + 0.9, 96), new THREE.MeshLambertMaterial({ color: 0xc9a46a }));
  road.rotation.x = -Math.PI / 2; road.position.y = 0.015; road.receiveShadow = true; scene.add(road);

  // 四塊田（在路外）：西瓜田、玉米田、麥田、菜田
  const fields = [
    { ang: Math.PI * 0.25, crop: 'crop_melon', s: 2.6, gap: 1.25 },
    { ang: Math.PI * 0.75, crop: 'crops_cornStageD', s: 1.8, gap: 1.0 },
    { ang: Math.PI * 1.25, crop: 'crops_wheatStageB', s: 2.2, gap: 1.0 },
    { ang: Math.PI * 1.75, crop: 'crop_melon', s: 2.6, gap: 1.25 },
    { ang: Math.PI * 0.0, crop: 'crops_leafsStageB', s: 2.0, gap: 1.0, small: true },
    { ang: Math.PI * 1.0, crop: 'crops_leafsStageB', s: 2.0, gap: 1.0, small: true },
    { ang: Math.PI * 1.5, crop: 'crop_melon', s: 2.6, gap: 1.0, small: true },
  ];
  const fieldSpots = [];
  for (const f of fields) {
    const fr = f.small ? 17.5 : 20; const cx = Math.cos(f.ang) * fr, cz = Math.sin(f.ang) * fr;
    const fg = new THREE.Group(); fg.position.set(cx, 0, cz); fg.rotation.y = -f.ang + Math.PI / 2; scene.add(fg);
    const rows = f.small ? 3 : 5, cols = f.small ? 4 : 6;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = (c - (cols - 1) / 2) * 2.0, z = (r - (rows - 1) / 2) * 2.0;
        const d = place(fg, N('crops_dirtDoubleRow'), x, z, { s: 2 });
        if (Math.random() < 0.9) place(fg, N(f.crop), x + rnd(-0.2, 0.2), z - 0.4, { s: f.s * 0.6, ry: rnd(0, 6.28) });
        if (Math.random() < 0.9) place(fg, N(f.crop), x + rnd(-0.2, 0.2), z + 0.5, { s: f.s * 0.6, ry: rnd(0, 6.28) });
      }
    }
    // 柵欄
    const w = cols * 2.0 + 0.6, h = rows * 2.0 + 0.6;
    for (let i = 0; i < Math.round(w / 1.5); i++) {
      place(fg, N('fence_simple'), -w / 2 + 0.75 + i * 1.5, -h / 2, { s: 1.5 });
    }
    for (let i = 0; i < Math.round(h / 1.5); i++) {
      if (i === Math.floor(h / 3)) continue; // 留一個門
      place(fg, N('fence_simple'), w / 2 + 0.75, -h / 2 + 0.75 + i * 1.5 - 0.75, { s: 1.5, ry: -Math.PI / 2 });
      place(fg, N('fence_simple'), -w / 2 - 0.75, -h / 2 + 0.75 + i * 1.5 - 0.75, { s: 1.5, ry: Math.PI / 2 });
    }
    fg.updateMatrixWorld(true);
    // 農夫工作的位置（田裡兩個點）
    for (const [x, z] of [[-(cols / 4) * 2, 0], [(cols / 4) * 2, (rows > 3 ? 1 : 0) * 2]]) {
      fieldSpots.push({ p: new THREE.Vector3(x, 0, z).applyMatrix4(fg.matrixWorld), face: f.ang + Math.PI, kind: f.crop });
    }
  }
  // 田裡散落的大西瓜
  for (let i = 0; i < 14; i++) {
    const a = rnd(0, 6.28), r = rnd(15, 26);
    place(scene, models['f:watermelon'], Math.cos(a) * r, Math.sin(a) * r, { s: rnd(2.2, 3.2), ry: rnd(0, 6.28) });
  }
  // 西瓜旁邊一小堆西瓜
  for (const [x, z, s] of [[8.2, -4.2, 3.4], [9.0, -3.2, 3.0], [8.6, -3.6, 2.6], [-8.4, -4.4, 3.2], [-9.2, -3.4, 2.8]]) place(scene, models['f:watermelon'], x, z, { s, ry: rnd(0, 6.28) });

  // 樹、花、草
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, 6.28), r = rnd(31, 46);
    const t = ['tree_oak', 'tree_default', 'tree_fat'][i % 3];
    place(scene, N(t), Math.cos(a) * r, Math.sin(a) * r, { s: rnd(3.5, 5.5), ry: rnd(0, 6.28) });
  }
  for (let i = 0; i < 90; i++) {
    const a = rnd(0, 6.28), r = rnd(8, 30);
    if (Math.abs(r - roadR) < 1.4) continue;
    const t = ['flower_redA', 'flower_yellowA', 'grass_large', 'plant_bush', 'grass_large'][i % 5];
    place(scene, N(t), Math.cos(a) * r, Math.sin(a) * r, { s: rnd(1.6, 2.6), ry: rnd(0, 6.28) });
  }

  // 稻草人
  const sc = scarecrow(); sc.position.set(Math.cos(Math.PI * 0.25) * 25.5, 0, Math.sin(Math.PI * 0.25) * 25.5); sc.rotation.y = -Math.PI * 0.75; scene.add(sc);
  const sc2 = scarecrow(); sc2.position.set(Math.cos(Math.PI * 1.25) * 25, 0, Math.sin(Math.PI * 1.25) * 25); sc2.rotation.y = Math.PI * 0.25; scene.add(sc2);
  actors.push({ update: (t) => { sc.rotation.z = Math.sin(t * 1.3) * 0.03; sc2.rotation.z = Math.sin(t * 1.1 + 1) * 0.03; } });

  // 拖拉機繞路跑，冒煙
  const tr = tractor(); scene.add(tr);
  const smoke = [];
  const smokeMat = new THREE.MeshLambertMaterial({ color: 0xdddddd, transparent: true, opacity: 0.7, depthWrite: false });
  for (let i = 0; i < 10; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), smokeMat.clone()); s.visible = false; scene.add(s); smoke.push({ m: s, life: 0 }); }
  let smokeT = 0, si = 0;
  // 司機
  const driverSrc = models['c:male-e'];
  if (driverSrc) {
    const d = skClone(driverSrc.scene); litify(d); d.scale.setScalar(1.25); d.position.set(0, 0.95, -0.3); tr.add(d);
    const hat = strawHat(); hat.scale.setScalar(0.42); hat.position.set(0, 0.36, 0); const head = d.getObjectByName('head'); (head || d).add(hat);
    const mx = new THREE.AnimationMixer(d); const clip = THREE.AnimationClip.findByName(driverSrc.animations, 'drive') || THREE.AnimationClip.findByName(driverSrc.animations, 'sit');
    if (clip) mx.clipAction(clip).play(); mixers.push(mx);
  }
  actors.push({
    update: (t, dt) => {
      const a = t * 0.12;
      tr.position.set(Math.cos(a) * roadR, 0, Math.sin(a) * roadR);
      tr.rotation.y = -a; // 沿切線前進（逆時針）
      tr.position.y = Math.abs(Math.sin(t * 9)) * 0.03;
      tr.userData.wheels.forEach((w, i) => { w.rotation.x += dt * (i < 2 ? 2.5 : 4.2); });
      smokeT -= dt;
      if (smokeT < 0) {
        smokeT = 0.25; const s = smoke[si++ % smoke.length];
        s.m.position.copy(tr.userData.pipeTop).applyMatrix4(tr.matrixWorld); s.life = 1; s.m.visible = true;
      }
      for (const s of smoke) {
        if (s.life <= 0) continue;
        s.life -= dt * 0.7; s.m.position.y += dt * 0.9; s.m.scale.setScalar(1 + (1 - s.life) * 2.2);
        s.m.material.opacity = Math.max(0, s.life) * 0.65; if (s.life <= 0) s.m.visible = false;
      }
    },
  });

  // ===== Q 版農夫 =====
  const farmers = [];
  const spots = fieldSpots.sort(() => Math.random() - 0.5);
  const plans = [
    { kind: 'hoe' }, { kind: 'hoe' }, { kind: 'water' }, { kind: 'hoe' }, { kind: 'walk' }, { kind: 'water' }, { kind: 'pick' },
  ];
  // 西瓜旁邊的兩位觀眾農夫（會為贏家歡呼）
  const fans = [{ p: new THREE.Vector3(7.2, 0, 5.6), face: -2.4 }, { p: new THREE.Vector3(-7.4, 0, 5.4), face: 2.4 }, { p: new THREE.Vector3(0.5, 0, -8.6), face: 0.05 }];
  const allPlans = [...plans.map((pl, i) => ({ ...pl, spot: spots[i % spots.length] })), ...fans.map(f => ({ kind: 'fan', spot: f }))];
  allPlans.forEach((pl, i) => {
    const src = models['c:' + CHARS[i % CHARS.length]];
    if (!src || !pl.spot) return;
    const ch = skClone(src.scene); litify(ch); ch.scale.setScalar(1.7);
    ch.position.copy(pl.spot.p); ch.rotation.y = pl.spot.face + rnd(-0.4, 0.4);
    scene.add(ch);
    const head = ch.getObjectByName('head'), armR = ch.getObjectByName('arm-right');
    if (head && i % 3 !== 2) { const hat = strawHat(); hat.scale.setScalar(0.42); hat.position.set(0, 0.36, 0); hat.rotation.z = rnd(-0.15, 0.15); head.add(hat); }
    const mx = new THREE.AnimationMixer(ch); mixers.push(mx);
    const A = n => { const c = THREE.AnimationClip.findByName(src.animations, n); return c ? mx.clipAction(c) : null; };
    const f = { ch, mx, A, kind: pl.kind, home: pl.spot.p.clone(), face: ch.rotation.y, state: '', t: 0, cur: null };
    f.play = (name, { once = false, speed = 1 } = {}) => {
      const a = A(name); if (!a) return;
      if (f.cur === a) return;
      a.reset(); a.setEffectiveTimeScale(speed); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once;
      if (f.cur) a.crossFadeFrom(f.cur, 0.25, false);
      a.play(); f.cur = a;
    };
    if (pl.kind === 'hoe' && armR) { const h = hoe(); h.scale.setScalar(0.24); h.position.set(0.0, -0.05, 0.05); h.rotation.x = 1.4; armR.add(h); f.tool = h; }
    if (pl.kind === 'water' && armR) { const w = wateringCan(); w.scale.setScalar(0.22); w.position.set(0, -0.12, 0.06); armR.add(w); f.tool = w; f.drops = makeDrops(scene); }
    if (pl.kind === 'fan') f.play('idle'); else if (pl.kind === 'walk') f.play('walk'); else f.play(pl.kind === 'water' ? 'holding-right' : 'interact-right', { speed: pl.kind === 'hoe' ? 0.8 : 1 });
    f.t = rnd(0, 4);
    farmers.push(f);
  });
  // 走來走去的那位：沿著路邊走
  actors.push({
    update: (t, dt) => {
      for (const f of farmers) {
        f.t += dt;
        if (f.cheer > 0) { f.cheer -= dt; if (f.cheer <= 0) f.play('idle'); continue; }
        if (f.kind === 'walk') {
          const a = -t * 0.08 + 1.3, r = roadR + 1.4;
          f.ch.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); f.ch.rotation.y = -a + Math.PI; // 順時針前進
          continue;
        }
        if (f.kind === 'hoe') {
          // 鋤一陣子、站起來擦汗、往旁邊挪一步
          const cyc = f.t % 9;
          if (cyc < 6.5) f.play('interact-right', { speed: 0.8 });
          else if (cyc < 7.6) f.play('idle');
          else { f.play('walk'); f.ch.position.addScaledVector(new THREE.Vector3(Math.sin(f.ch.rotation.y), 0, Math.cos(f.ch.rotation.y)), dt * 0.5); }
          if (f.ch.position.distanceTo(f.home) > 2.5) { f.ch.position.copy(f.home); }
        }
        if (f.kind === 'water') {
          const cyc = f.t % 7;
          const pouring = cyc < 4.5;
          f.play(pouring ? 'holding-right' : 'idle');
          if (f.tool) f.tool.rotation.x = pouring ? 0.7 + Math.sin(t * 3) * 0.1 : 0;
          if (f.drops) f.drops.update(dt, pouring, f.tool);
        }
        if (f.kind === 'pick') {
          const cyc = f.t % 6;
          f.play(cyc < 1.6 ? 'pick-up' : cyc < 3 ? 'idle' : 'crouch');
        }
      }
    },
  });
  // 西瓜田的農夫都站著看棋時：讓觀眾農夫面向棋盤
  const cheer = () => {
    for (const f of farmers) {
      if (f.kind === 'walk') continue;
      f.cheer = 3.5; f.t = 0;
      f.play(f.kind === 'fan' ? 'jump' : 'emote-yes');
    }
  };
  const nod = () => { for (const f of farmers) if (f.kind === 'fan') { f.play('emote-yes', { once: true }); f.cheer = 1.2; } };

  // 白雲
  const clouds = [];
  for (let i = 0; i < 9; i++) { const c = cloud(); c.position.set(rnd(-70, 70), rnd(44, 52), rnd(-80, 10)); c.scale.setScalar(rnd(1, 2)); scene.add(c); clouds.push(c); }
  actors.push({ update: (t, dt) => { for (const c of clouds) { c.position.x += dt * 0.8; if (c.position.x > 70) c.position.x = -70; } } });

  return {
    update(t, dt) { for (const m of mixers) m.update(dt); for (const a of actors) a.update(t, dt); },
    cheer, nod,
  };
}

// 澆水的小水滴
function makeDrops(scene) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x7fd0ff, transparent: true, opacity: 0.85 });
  const geo = new THREE.SphereGeometry(0.06, 6, 5);
  const drops = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(geo, mat); m.visible = false; scene.add(m); return { m, v: new THREE.Vector3(), life: 0 }; });
  let k = 0, acc = 0; const tip = new THREE.Vector3();
  return {
    update(dt, on, tool) {
      acc += dt;
      if (on && tool && acc > 0.07) {
        acc = 0; const d = drops[k++ % drops.length];
        tool.updateMatrixWorld(true); tip.set(0, 0.2, 0.5).applyMatrix4(tool.matrixWorld);
        d.m.position.copy(tip); d.v.set((Math.random() - 0.5) * 0.4, 0.2, (Math.random() - 0.5) * 0.4); d.life = 1; d.m.visible = true;
      }
      for (const d of drops) {
        if (d.life <= 0) continue;
        d.v.y -= 9 * dt; d.m.position.addScaledVector(d.v, dt); d.life -= dt * 1.5;
        if (d.m.position.y < 0.05 || d.life <= 0) { d.life = 0; d.m.visible = false; }
      }
    },
  };
}
