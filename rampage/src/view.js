// 怪獸拆樓：3D 畫面（three.js）
// 邏輯的像素座標 → 3D：x 每 36 像素 = 1 單位（一格窗），y 每 36 像素 = 1 單位（一層樓）。
// 大樓正面在 z=0，人行道 z 0～3.2，馬路 z 3.2～9。攝影機固定從正前方看（像原版橫向畫面，但是有立體感）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { W, GROUND, FH, CW, TYPES, ITEMS, ACTIVE, bw, btop, cellAt } from './logic.js';

const U = 1 / 36;
export const wx = x => (x - W / 2) * U, wy = y => (GROUND - y) * U;
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const DEPTH = 3;           // 大樓深度
const Z_MON = 1.25, Z_CLIMB = .75, Z_CIV = [1.0, 2.8], Z_SOL = [1.4, 2.9];
const LANE = { car: 5.0, taxi: 6.6, tank: 4.5 };

// ---------- 小工具：畫布貼圖 ----------
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function noise(g, w, h, a, n = 1800) { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }
const STYLES = [
  { wall: '#b5523b', dark: '#6e2e20', kind: 'brick' }, { wall: '#9a9ca4', dark: '#4e5058', kind: 'panel' }, { wall: '#3f8a90', dark: '#1d4d52', kind: 'glass' },
  { wall: '#dccaa0', dark: '#8f7b52', kind: 'panel' }, { wall: '#5b6fa8', dark: '#2c3a66', kind: 'tile' }, { wall: '#a7763f', dark: '#5e3f1d', kind: 'brick' }, { wall: '#e6e1d8', dark: '#8c867c', kind: 'tile' },
];
function facadeTex(st) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = st.wall; g.fillRect(0, 0, w, h);
    if (st.kind === 'brick') { g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < h; y += 8) { g.fillRect(0, y, w, 1); for (let x = (y / 8) % 2 ? 0 : 8; x < w; x += 16) g.fillRect(x, y, 1, 8); } }
    else if (st.kind === 'tile') { g.fillStyle = 'rgba(0,0,0,.08)'; for (let y = 0; y < h; y += 10) g.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 10) g.fillRect(x, 0, 1, h); }
    else if (st.kind === 'glass') { g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, w, h / 2); }
    noise(g, w, h, .07, 900);
    // 窗洞外框（窗戶玻璃另外放）
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(14, 14, 100, 92);
    g.fillStyle = st.dark; g.fillRect(17, 17, 94, 86);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(10, 106, 108, 7);   // 窗台
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(10, 113, 108, 3);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 124, w, 4);            // 樓層線
  }, true);
}
function sideTex(st) { return canvasTex(64, 64, (g, w, h) => { g.fillStyle = st.dark; g.fillRect(0, 0, w, h); g.fillStyle = st.wall; g.globalAlpha = .55; g.fillRect(0, 0, w, h); g.globalAlpha = 1; noise(g, w, h, .08, 300); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, h - 3, w, 3); }, true); }
const roofTex = canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#55575c'; g.fillRect(0, 0, w, h); noise(g, w, h, .2, 500); }, true);
const glassTex = canvasTex(64, 64, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.45, '#c9d9ea'); gr.addColorStop(1, '#8aa1bb'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(8, h); g.lineTo(26, 0); g.lineTo(34, 0); g.lineTo(16, h); g.fill();
  g.fillStyle = 'rgba(60,70,90,.85)'; g.fillRect(w / 2 - 2, 0, 4, h); g.fillRect(0, h * .42, w, 3);
});
const crackTex = canvasTex(64, 64, (g, w, h) => {
  g.drawImage(glassTex.image, 0, 0);
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1.6; const cx = w * .56, cy = h * .45;
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + Math.random() * .4; g.beginPath(); g.moveTo(cx, cy); let x = cx, y = cy; for (let k = 0; k < 4; k++) { x += Math.cos(a + rnd(-.4, .4)) * 9; y += Math.sin(a + rnd(-.4, .4)) * 9; g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = 'rgba(30,30,40,.7)'; g.lineWidth = 1; for (let r = 7; r < 24; r += 8) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
});
const holeTex = canvasTex(128, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const pts = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, r = rnd(46, 62) * (i % 2 ? .82 : 1); pts.push([w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r]); }
  g.fillStyle = 'rgba(90,80,70,.95)'; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * 1.05 - 3, y * 1.05 - 3) : g.moveTo(x * 1.05 - 3, y * 1.05 - 3)); g.fill();
  const gr = g.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, 60); gr.addColorStop(0, '#000'); gr.addColorStop(.75, '#120c0c'); gr.addColorStop(1, '#2a1d18');
  g.fillStyle = gr; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = Math.random() * 7; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 52, h / 2 + Math.sin(a) * 52); g.lineTo(w / 2 + Math.cos(a) * 64, h / 2 + Math.sin(a) * 64); g.stroke(); }
});
const softTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const emojiCache = {};
function emojiTex(e) { return emojiCache[e] || (emojiCache[e] = canvasTex(64, 64, (g) => { g.font = '50px ' + EMOJI; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 32, 36); })); }
function personTex(sol) {
  return canvasTex(64, 64, (g) => {
    const s = sol ? '#4d6b2e' : pick(['#d23', '#26c', '#e90', '#7c3aed', '#0a8']);
    g.fillStyle = '#f0c8a0'; g.beginPath(); g.arc(32, 20, 8, 0, 7); g.fill(); g.fillStyle = s; g.fillRect(24, 28, 16, 22);
    if (sol) { g.fillStyle = '#3b5222'; g.beginPath(); g.arc(32, 17, 10, Math.PI, 0); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 4; g.beginPath(); g.moveTo(36, 36); g.lineTo(58, 30); g.stroke(); }
    else { g.strokeStyle = '#f0c8a0'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(24, 31); g.lineTo(12, 12); g.moveTo(40, 31); g.lineTo(52, 12); g.stroke(); }
  });
}
const PERSON_TEX = [personTex(false), personTex(false), personTex(false)], SNIPER_TEX = personTex(true);

// ---------- 粒子（灰塵、火、火花、子彈軌跡） ----------
class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3); this.size = new Float32Array(max); this.alpha = new Float32Array(max);
    this.vel = new Float32Array(max * 3); this.life = new Float32Array(max); this.max0 = new Float32Array(max); this.grow = new Float32Array(max); this.grav = new Float32Array(max); this.a0 = new Float32Array(max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: softTex }, scale: { value: 400 } },
      vertexShader: 'attribute float size; attribute float alpha; varying vec3 vC; varying float vA; uniform float scale; void main(){ vC=color; vA=alpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*scale/-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vC,t.a*vA); if(gl_FragColor.a<0.01) discard; }',
      vertexColors: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = additive ? 3 : 2; scene.add(this.pts); this.geo = g;
  }
  add(x, y, z, vx, vy, vz, size, life, color, alpha = 1, grow = 0, grav = 0) {
    let i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z; this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    const c = color instanceof THREE.Color ? color : new THREE.Color(color); this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
    this.size[i] = size; this.life[i] = life; this.max0[i] = life; this.a0[i] = alpha; this.alpha[i] = alpha; this.grow[i] = grow; this.grav[i] = grav;
  }
  update(dt) {
    let j = 0;
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt; if (this.life[i] <= 0) continue;
      const k = i * 3; this.vel[k + 1] -= this.grav[i] * dt; this.vel[k] *= .985; this.vel[k + 1] *= .985; this.vel[k + 2] *= .985;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      this.size[i] += this.grow[i] * dt; const f = this.life[i] / this.max0[i]; this.alpha[i] = this.a0[i] * Math.min(1, f * 1.6);
      if (j !== i) { for (let q = 0; q < 3; q++) { this.pos[j * 3 + q] = this.pos[k + q]; this.vel[j * 3 + q] = this.vel[k + q]; this.col[j * 3 + q] = this.col[k + q]; } this.size[j] = this.size[i]; this.alpha[j] = this.alpha[i]; this.life[j] = this.life[i]; this.max0[j] = this.max0[i]; this.a0[j] = this.a0[i]; this.grow[j] = this.grow[i]; this.grav[j] = this.grav[i]; }
      j++;
    }
    this.n = j; this.geo.setDrawRange(0, j);
    for (const a of ['position', 'color', 'size', 'alpha']) this.geo.attributes[a].needsUpdate = true;
  }
  clear() { this.n = 0; this.geo.setDrawRange(0, 0); }
}

// ---------- 碎石塊（會彈跳的方塊） ----------
class Debris {
  constructor(scene, max) {
    this.max = max; this.list = [];
    const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ roughness: .9 });
    this.mesh = new THREE.InstancedMesh(geo, mat, max); this.mesh.castShadow = true; this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); scene.add(this.mesh);
    const sg = new THREE.PlaneGeometry(1, 1), sm = new THREE.MeshBasicMaterial({ color: '#dff2ff', transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false });
    this.shards = new THREE.InstancedMesh(sg, sm, max); this.shards.count = 0; this.shards.frustumCulled = false; scene.add(this.shards); this.slist = [];
    this.o = new THREE.Object3D(); this.c = new THREE.Color();
  }
  add(x, y, z, vx, vy, vz, s, color, life = rnd(2.5, 4)) { if (this.list.length >= this.max) this.list.shift(); this.list.push({ x, y, z, vx, vy, vz, s, color: new THREE.Color(color), rx: rnd(0, 6), ry: rnd(0, 6), wr: rnd(-8, 8), life, sx: rnd(.6, 1.3), sz: rnd(.6, 1.2) }); }
  shard(x, y, z, vx, vy, vz) { if (this.slist.length >= this.max) this.slist.shift(); this.slist.push({ x, y, z, vx, vy, vz, s: rnd(.05, .13), r: rnd(0, 6), wr: rnd(-15, 15), life: rnd(.8, 1.6) }); }
  update(dt) {
    const o = this.o; let n = 0;
    this.list = this.list.filter(d => (d.life -= dt) > 0);
    for (const d of this.list) {
      d.vy -= 24 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.rx += d.wr * dt; d.ry += d.wr * .7 * dt;
      const floor = d.s / 2;
      if (d.y < floor) { d.y = floor; if (Math.abs(d.vy) > 1.2) { d.vy = -d.vy * .35; d.vx *= .6; d.vz *= .6; d.wr *= .5; } else { d.vy = 0; d.vx *= .8; d.vz *= .8; d.wr *= .8; } }
      const sink = d.life < .6 ? (.6 - d.life) * d.s * 1.6 : 0;
      o.position.set(d.x, d.y - sink, d.z); o.rotation.set(d.rx, d.ry, 0); o.scale.set(d.s * d.sx, d.s, d.s * d.sz); o.updateMatrix();
      this.mesh.setMatrixAt(n, o.matrix); this.mesh.setColorAt(n, d.color); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    let m = 0; this.slist = this.slist.filter(d => (d.life -= dt) > 0);
    for (const d of this.slist) {
      d.vy -= 18 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.r += d.wr * dt; if (d.y < .02) { d.y = .02; d.vy = 0; d.vx *= .5; d.vz *= .5; d.wr = 0; }
      o.position.set(d.x, d.y, d.z); o.rotation.set(d.r, d.r * .6, d.r * .3); o.scale.setScalar(d.s); o.updateMatrix(); this.shards.setMatrixAt(m++, o.matrix);
    }
    this.shards.count = m; this.shards.instanceMatrix.needsUpdate = true;
  }
  clear() { this.list = []; this.slist = []; }
}

// ---------- 模型載入 ----------
const MODEL_FILES = ['trex', 'spider', 'frog', 'wolf', 'mech1', 'mech2', 'person', 'anim_move', 'anim_gen', 'anim_melee', 'anim_adv', 'tank', 'streetlight', 'trafficlight', 'stop', 'tree1', 'tree2', 'trash', 'bg_Building1_Large', 'bg_Building2_Large', 'bg_Building3_Big', 'bg_Building4', 'bg_Building1_Small', 'bg_Building2_Small'];
const MON_SIZE = { trex: [3.1, 4.4], spider: [1.7, 3.5], frog: [2.1, 3.3], wolf: [2.5, 4.0], mech1: [3.2, 9], mech2: [3.2, 9], gorilla: [3.1, 9], baboon: [2.9, 9], squirrel: [2.7, 9], panda: [3.0, 9] };
const MON_ANIM = {
  idle: ['Idle', 'Idle_A'], walk: ['Walk'], run: ['Run', 'Gallop', 'Walk'], jump: ['Jump', 'Gallop_Jump'], punch: ['Punch', 'Attack'],
  eat: ['Pickup', 'Eating', 'Attack'], hurt: ['HitRecieve_1', 'HitReact_Left', 'HitReact'], death: ['Death'],
};
// 有手有腳的動物（KayKit 人形骨架）用的動作
const KIT_ANIM = {
  idle: ['Melee_Unarmed_Idle', 'Idle_A'], walk: ['Walking_A'], run: ['Running_A'], jump: ['Jump_Full_Short', 'Jump_Idle'], punch: ['Melee_Unarmed_Attack_Punch_A'],
  eat: ['PickUp'], hurt: ['Hit_A'], death: ['Death_A'], climb: ['Crawling'],
};
// ---------- 動物外觀：毛色、頭、耳朵、尾巴（套在 CC0 人偶骨架上） ----------
const FUR = {
  gorilla: { body: '#3a3a42', limb: '#2c2c33' }, baboon: { body: '#a08a55', limb: '#8a7546' },
  squirrel: { body: '#c96e2e', limb: '#a8561f' }, panda: { body: '#f3f2ee', limb: '#1f1f25' },
};
function furMat(c) { return new THREE.MeshStandardMaterial({ color: c, roughness: .88, metalness: 0 }); }
function ball(g, r, c, x, y, z, sx = 1, sy = 1, sz = 1) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), typeof c === 'string' ? furMat(c) : c); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; }
function animalHead(kind) {
  const g = new THREE.Group(), eye = (x, y, z, r = .055) => { ball(g, r, '#ffffff', x, y, z); ball(g, r * .6, '#111111', x, y, z + r * .55); ball(g, r * .22, '#ffffff', x + r * .25, y + r * .25, z + r * .95); };
  // 圓滾滾的鼻頭＋亮點，左右兩個小鼻孔做成愛心形狀
  const nose = (x, y, z, r, c) => { ball(g, r, c, x, y, z, 1.35, .9, .85); ball(g, r * .55, c, x - r * .45, y - r * .25, z + r * .1); ball(g, r * .55, c, x + r * .45, y - r * .25, z + r * .1); ball(g, r * .28, '#ffffff', x - r * .35, y + r * .35, z + r * .75); };
  const blush = (x, y, z) => { ball(g, .085, '#ff9fb2', -x, y, z, 1.3, .7, .35); ball(g, .085, '#ff9fb2', x, y, z, 1.3, .7, .35); };
  if (kind === 'gorilla') {
    ball(g, .5, '#2a2a30', 0, 0, 0, 1, .95, .95); ball(g, .4, '#2a2a30', 0, .18, -.08, .9, .9, .9);
    ball(g, .36, '#5b4c42', 0, -.08, .25, 1, .85, .62);
    ball(g, .3, '#1d1d22', 0, .15, .3, 1.15, .3, .5);
    eye(-.14, .05, .4); eye(.14, .05, .4); nose(0, -.1, .5, .075, '#2a1c18'); blush(.27, -.12, .38);
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(.07, .015, 6, 12, Math.PI), furMat('#1a1010')); mouth.rotation.z = Math.PI; mouth.position.set(0, -.22, .46); g.add(mouth);
    ball(g, .11, '#5b4c42', -.48, .02, 0); ball(g, .11, '#5b4c42', .48, .02, 0);
  } else if (kind === 'baboon') {
    ball(g, .44, '#8d7a48', 0, .05, -.05);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; ball(g, .22, '#c2ad72', Math.cos(a) * .42, Math.sin(a) * .42 + .02, -.18); }
    ball(g, .26, '#e8a09a', 0, -.12, .36, .8, .62, .85); nose(0, -.06, .58, .07, '#e0607a'); blush(.24, -.06, .36);
    eye(-.13, .13, .36); eye(.13, .13, .36);
    ball(g, .2, '#6b5a30', 0, .23, .33, 1.2, .25, .45);
    ball(g, .09, '#d6706a', -.42, .12, 0); ball(g, .09, '#d6706a', .42, .12, 0);
  } else if (kind === 'squirrel') {
    ball(g, .45, '#c96e2e', 0, 0, 0, 1, .95, 1); ball(g, .2, '#f6efe2', -.2, -.14, .3); ball(g, .2, '#f6efe2', .2, -.14, .3); ball(g, .16, '#f6efe2', 0, -.1, .38);
    nose(0, -.01, .49, .05, '#ff7f9a'); blush(.3, -.08, .33);
    for (const x of [-.2, .2]) { ball(g, .1, '#111', x, .1, .36); ball(g, .03, '#fff', x + .03, .14, .45); }
    for (const x of [-.24, .24]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(.11, .38, 10), furMat('#b45a22')); ear.position.set(x, .5, 0); ear.rotation.z = -x * .8; g.add(ear); const tuft = new THREE.Mesh(new THREE.ConeGeometry(.05, .18, 6), furMat('#7a3a14')); tuft.position.set(x * 1.12, .72, 0); tuft.rotation.z = -x * .8; g.add(tuft); }
    for (const x of [-.035, .035]) { const t = new THREE.Mesh(new THREE.BoxGeometry(.06, .1, .03), furMat('#ffffff')); t.position.set(x, -.27, .42); g.add(t); }
  } else if (kind === 'panda') {
    ball(g, .5, '#f6f5f0', 0, 0, 0, 1.05, .95, .95); ball(g, .24, '#f6f5f0', 0, -.13, .34, 1, .8, .8);
    for (const x of [-.18, .18]) { const p = ball(g, .14, '#1d1d22', x, .04, .38, .8, 1.1, .45); p.rotation.z = x > 0 ? -.5 : .5; ball(g, .05, '#ffffff', x, .07, .45); ball(g, .028, '#111', x, .07, .49); }
    nose(0, -.07, .55, .065, '#1d1d22'); blush(.3, -.12, .38); ball(g, .17, '#1d1d22', -.38, .38, -.02); ball(g, .17, '#1d1d22', .38, .38, -.02);
  }
  return g;
}
function animalTail(kind) {
  const g = new THREE.Group();
  if (kind === 'squirrel') { const n = 8; for (let i = 0; i < n; i++) { const t = i / (n - 1), r = .2 + Math.sin(t * Math.PI) * .22; ball(g, r, i % 2 ? '#c96e2e' : '#d98240', 0, .05 + t * 1.55, -.35 - Math.sin(t * Math.PI * .9) * .55 + t * .2); } }
  else if (kind === 'baboon') { for (let i = 0; i < 6; i++) { const t = i / 5; ball(g, .07, '#8d7a48', 0, -.05 + Math.sin(t * 2.2) * .35, -.25 - t * .6); } }
  else if (kind === 'panda') ball(g, .12, '#f6f5f0', 0, 0, -.28);
  return g;
}
// 同顏色的小零件合併成一個網格，減少繪圖次數（手機比較順）
function mergeParts(g) {
  g.updateMatrixWorld(true); const by = new Map();
  g.traverse(c => { if (c.isMesh) { const k = '#' + c.material.color.getHexString(); const geo = c.geometry.clone().applyMatrix4(c.matrixWorld); for (const a of Object.keys(geo.attributes)) if (!['position', 'normal'].includes(a)) geo.deleteAttribute(a); (by.get(k) || by.set(k, []).get(k)).push(geo); } });
  const out = new THREE.Group();
  for (const [k, geos] of by) { const m = new THREE.Mesh(mergeGeometries(geos.map(x => x.index ? x.toNonIndexed() : x)), furMat(k)); m.castShadow = true; out.add(m); }
  return out;
}
function attachFacing(bone, obj, root) {
  // 掛在骨頭上，但方向跟整隻角色一致（建立時角色朝 +z）
  bone.add(obj); root.updateMatrixWorld(true);
  const bq = bone.getWorldQuaternion(new THREE.Quaternion()), rq = root.getWorldQuaternion(new THREE.Quaternion());
  obj.quaternion.copy(bq.invert().multiply(rq));
  const bs = bone.getWorldScale(new THREE.Vector3()), rs = root.getWorldScale(new THREE.Vector3()); obj.scale.setScalar(rs.y / bs.y);
}
export function buildKit(o, kind) {
  const F = FUR[kind] || FUR.gorilla; let headMesh = null, headBone = null, hips = null;
  o.traverse(c => {
    if (c.isMesh) { c.castShadow = true; const n = c.name.toLowerCase(); if (n.includes('head')) headMesh = c; c.material = furMat(n.includes('body') ? F.body : F.limb); }
    if (c.isBone && c.name === 'head') headBone = c; if (c.isBone && c.name === 'hips') hips = c;
  });
  o.updateMatrixWorld(true);
  if (headMesh && headBone) {
    const box = new THREE.Box3().setFromObject(headMesh, true), size = box.getSize(new THREE.Vector3()), cen = box.getCenter(new THREE.Vector3());
    headMesh.visible = false;
    const h = mergeParts(animalHead(kind)); const holder = new THREE.Group(); holder.add(h);
    attachFacing(headBone, holder, o);
    const k = Math.max(size.x, size.y) * ({ gorilla: 1.08, baboon: 1.02, squirrel: 1.1, panda: 1.12 }[kind] || 1.05);
    h.scale.setScalar(k); const local = headBone.worldToLocal(cen.clone()); holder.position.copy(local);
  }
  if (hips) { const t = mergeParts(animalTail(kind)); const holder = new THREE.Group(); holder.add(t); attachFacing(hips, holder, o); }
  return o;
}
export async function loadModels(base, onProgress) {
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const out = { raw: {}, loader: L }; let done = 0;
  await Promise.all(MODEL_FILES.map(async n => {
    try {
      const buf = await (await fetch(`${base}${n}.glb`)).arrayBuffer();
      out[n] = await L.parseAsync(buf.slice(0), '');
      if (MON_SIZE[n]) out.raw[n] = buf;   // 怪獸每一隻都要重新解析（複製骨架會壞掉）
    } catch (e) { console.warn('模型載入失敗', n, e); }
    done++; onProgress && onProgress(done / MODEL_FILES.length);
  }));
  return out;
}
function findClip(clips, names) {
  for (const n of names) { const c = clips.find(a => a.name === n || a.name.endsWith('|' + n) || a.name.endsWith('_' + n)); if (c) return c; }
  for (const n of names) { const c = clips.find(a => a.name.toLowerCase().includes(n.toLowerCase())); if (c) return c; }
  return null;
}
function prepModel(o, shadow = true) { o.traverse(c => { if (c.isMesh) { c.castShadow = shadow; c.receiveShadow = false; if (c.material) { c.material = c.material.clone(); c.material.side = THREE.FrontSide; } } }); return o; }

// ---------- 主畫面 ----------
export class View {
  constructor(container, models, { mobile } = {}) {
    this.M = models; this.mobile = mobile;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: !mobile, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2)); r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.localClippingEnabled = true;
    container.appendChild(r.domElement); r.domElement.id = 'gl';
    const sc = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), .04).texture; sc.environmentIntensity = .55;
    this.cam = new THREE.PerspectiveCamera(30, 16 / 9, .5, 400);
    this.hemi = new THREE.HemisphereLight('#cfe6ff', '#6b5a48', 1.1); sc.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff4dc', 2.2); sun.position.set(-10, 22, 16); sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048); const sh = sun.shadow.camera; sh.left = -17; sh.right = 17; sh.top = 17; sh.bottom = -4; sh.near = 1; sh.far = 70; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    sc.add(sun); sc.add(sun.target);
    this.flash = new THREE.PointLight('#ffb050', 0, 12, 1.6); sc.add(this.flash);
    this.clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
    this.dust = new Particles(sc, 1600, false); this.fire = new Particles(sc, 900, true);
    this.debris = new Debris(sc, mobile ? 260 : 420);
    this.world = new THREE.Group(); sc.add(this.world);
    this.bmap = new Map(); this.monv = new Map(); this.civv = new Map(); this.env = new Map(); this.shells = [];
    this.pool = { civ: [], sol: [] };
    this.popsEl = null; this.shakeV = 0; this.t = 0;
    this.buildStatic();
    this.resize();
  }
  // ----- 不會變的街景 -----
  buildStatic() {
    const sc = this.scene, M = this.M;
    // 天空（畫在背景）
    this.skyTex = {}; for (const k of [0, 1, 2]) this.skyTex[k] = this.makeSky(k);
    // 地面
    const plaza = new THREE.Mesh(new THREE.PlaneGeometry(200, 80), new THREE.MeshStandardMaterial({ color: '#7c7a72', roughness: 1 }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, -.01, -40); plaza.receiveShadow = true; sc.add(plaza);
    const walkT = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 0; i <= w; i += 32) { g.fillRect(i, 0, 2, h); g.fillRect(0, i, w, 2); } noise(g, w, h, .06, 600); }, true);
    walkT.repeat.set(60, 3.2);
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(200, 3.2), new THREE.MeshStandardMaterial({ map: walkT, roughness: .95 }));
    walk.rotation.x = -Math.PI / 2; walk.position.set(0, 0, 1.6); walk.receiveShadow = true; sc.add(walk);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(200, .14, .22), new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: .8 })); curb.position.set(0, .03, 3.2); curb.receiveShadow = true; sc.add(curb);
    const roadT = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#3a3b40'; g.fillRect(0, 0, w, h); noise(g, w, h, .09, 2500); g.fillStyle = '#e8cf5a'; g.fillRect(0, h * .44, w * .55, 5); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(0, 4, w, 3); g.fillRect(0, h - 7, w, 3); }, true);
    roadT.repeat.set(30, 1);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(200, 6), new THREE.MeshStandardMaterial({ map: roadT, roughness: .9 })); road.rotation.x = -Math.PI / 2; road.position.set(0, -.005, 6.3); road.receiveShadow = true; sc.add(road);
    const walk2 = walk.clone(); walk2.position.z = 10.9; sc.add(walk2);
    // 遠山
    this.mts = [];
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(rnd(14, 24), rnd(10, 20), 5), new THREE.MeshStandardMaterial({ color: '#6f8aa5', roughness: 1, flatShading: true }));
      m.position.set(-60 + i * 15 + rnd(-4, 4), 0, -70 - rnd(0, 20)); m.rotation.y = rnd(0, 6); sc.add(m); this.mts.push(m);
    }
    // 遠方背景大樓（GitHub 上 Quaternius 的 CC0 模型）
    const bgNames = ['bg_Building1_Large', 'bg_Building2_Large', 'bg_Building3_Big', 'bg_Building4', 'bg_Building1_Small', 'bg_Building2_Small'].filter(n => M[n]);
    this.bgB = [];
    for (const [z, sMin, sMax, step] of [[-18, 1.3, 1.75, 6.5], [-36, 2.2, 2.9, 10]]) {
      for (let x = -38; x < 38; x += step * rnd(.8, 1.2)) {
        const src = M[pick(bgNames)]; if (!src) continue;
        const o = src.scene.clone(); const box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3());
        const k = rnd(sMin, sMax) * 3 / Math.max(s.x, s.z); o.scale.setScalar(k); o.position.set(x, -box.min.y * k, z + rnd(-1.5, 1.5)); o.rotation.y = pick([0, 0, Math.PI / 2]) * 0;
        o.traverse(c => { if (c.isMesh) { c.castShadow = false; c.receiveShadow = false; c.material = c.material.clone(); } });
        sc.add(o); this.bgB.push(o);
      }
    }
    // 街道物件
    const place = (name, x, z, h, ry = 0) => {
      const src = M[name]; if (!src) return null; const o = src.scene.clone(); const box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3());
      const k = h / s.y; o.scale.setScalar(k); o.position.set(x, -box.min.y * k, z); o.rotation.y = ry; o.traverse(c => { if (c.isMesh) { c.castShadow = true; } }); sc.add(o); return o;
    };
    this.lamps = [];
    for (let x = -14; x <= 14; x += 4.6) { const o = place('streetlight', x, 3.0, 2.9); if (o) this.lamps.push(o); }
    this.lampGlow = this.lamps.map(o => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffd27a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(1.6, 1.6, 1); s.position.set(o.position.x, 2.75, 3.0); sc.add(s); return s; });
    place('trafficlight', -15.2, 3.0, 2.4, Math.PI / 2); place('trafficlight', 15.2, 3.0, 2.4, -Math.PI / 2); place('stop', 13.3, 2.95, 1.5, Math.PI / 2);
    for (const x of [-12.2, -3.7, 6.4, 12.6]) place('trash', x, 2.75, .55, rnd(0, 3));
    this.trees = [];
    for (const x of [-16, 16.4, -9.5, 9.8]) { const o = place(pick(['tree1', 'tree2']), x, 11.5, 2.6, rnd(0, 6)); if (o) this.trees.push(o); }
    // 天上的雲
    this.clouds = [];
    const cloudMat = new THREE.SpriteMaterial({ map: canvasTex(128, 64, (g, w, h) => { for (let i = 0; i < 9; i++) { const gr = g.createRadialGradient(20 + i * 11, 36 + rnd(-8, 6), 0, 20 + i * 11, 36, 22); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } }), transparent: true, depthWrite: false, fog: false });
    for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(cloudMat.clone()); const k = rnd(10, 18); s.scale.set(k, k / 2, 1); s.position.set(rnd(-50, 50), rnd(17, 26), -50 - rnd(0, 15)); s.userData.v = rnd(.3, .8); sc.add(s); this.clouds.push(s); }
    const sunMat = new THREE.SpriteMaterial({ map: softTex, color: '#fff3c0', transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    this.sunSpr = new THREE.Sprite(sunMat); this.sunSpr.scale.set(16, 16, 1); this.sunSpr.position.set(-30, 30, -90); sc.add(this.sunSpr);
    // 星星
    const sg = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 300; i++) sp.push(rnd(-120, 120), rnd(8, 70), -110); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff', size: .35, transparent: true, opacity: 0, fog: false })); sc.add(this.stars);
    // 怪獸、行人的動畫片段
    this.personClips = [...(M.anim_move?.animations || []), ...(M.anim_gen?.animations || []), ...(M.anim_melee?.animations || []), ...(M.anim_adv?.animations || [])]
      .map(c => { c.tracks = c.tracks.filter(t => !/handslot/.test(t.name)); return c; });
    // 共用材質
    this.glassMat = new THREE.MeshBasicMaterial({ map: glassTex, clippingPlanes: this.clip });
    this.crackMat = new THREE.MeshBasicMaterial({ map: crackTex, clippingPlanes: this.clip });
    this.holeMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, alphaTest: .05, clippingPlanes: this.clip, depthWrite: false });
    this.facadeMats = STYLES.map(st => ({ front: facadeTex(st), side: sideTex(st), st }));
    this.shellGeo = new THREE.SphereGeometry(.09, 8, 6); this.shellMat = new THREE.MeshStandardMaterial({ color: '#222', metalness: .6, roughness: .4 });
  }
  makeSky(tod) {
    const C = [['#3d8fe6', '#a9d8ff', '#e8f4ff'], ['#2a1f5c', '#c4567a', '#ffb070'], ['#03061a', '#0e1840', '#28305c']][tod];
    const t = canvasTex(4, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, C[0]); gr.addColorStop(.6, C[1]); gr.addColorStop(1, C[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    return t;
  }
  setTod(tod) {
    this.tod = tod; this.scene.background = this.skyTex[tod];
    const fogC = ['#bcd9f2', '#d9907a', '#1a2148'][tod]; this.scene.fog = new THREE.Fog(fogC, 34, 95);
    this.hemi.color.set(['#d8ecff', '#ffb59a', '#5b6ea8'][tod]); this.hemi.groundColor.set(['#6b5a48', '#5a3a3a', '#1a1a2a'][tod]); this.hemi.intensity = [1.15, .95, .55][tod];
    this.sun.color.set(['#fff4dc', '#ffae6a', '#9fb6ff'][tod]); this.sun.intensity = [2.3, 1.9, .65][tod];
    this.sun.position.set(...[[-10, 22, 16], [-22, 9, 14], [12, 20, 14]][tod]);
    this.sunSpr.material.color.set(['#fff3c0', '#ffb36a', '#e8f0ff'][tod]); this.sunSpr.position.set(...[[-30, 34, -90], [-40, 10, -90], [35, 36, -90]][tod]); this.sunSpr.scale.setScalar(tod === 2 ? 7 : 16);
    this.stars.material.opacity = tod === 2 ? .9 : 0;
    for (const m of this.mts) m.material.color.set(['#7d97b0', '#6a4a6e', '#161c3a'][tod]);
    for (const c of this.clouds) c.material.color.set(['#ffffff', '#ffc2a8', '#3a4470'][tod]);
    this.lampGlow.forEach(s => s.material.opacity = tod === 2 ? .85 : tod === 1 ? .3 : 0);
    this.renderer.toneMappingExposure = [1.05, 1.0, 1.15][tod]; this.scene.environmentIntensity = [.55, .4, .1][tod];
    for (const o of this.bgB) o.traverse(c => { if (c.isMesh) c.material.color.set(['#a9bccf', '#b58a96', '#2a3358'][tod]); });
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setSize(w, h); this.cam.aspect = w / h;
    // 讓整個城市（寬約 27.5 單位）剛好塞進畫面，上面留給狀態列
    const fovV = THREE.MathUtils.degToRad(this.cam.fov), needW = 28.2, needH = 16.4;
    const visH = Math.max(needH, needW / this.cam.aspect), dist = visH / 2 / Math.tan(fovV / 2);
    this.camBase = new THREE.Vector3(0, 7.9, dist); this.camLook = new THREE.Vector3(0, 6.6, 0);
    this.cam.updateProjectionMatrix(); this.cam.position.copy(this.camBase); this.cam.lookAt(this.camLook);
    this.fire.mat.uniforms.scale.value = this.dust.mat.uniforms.scale.value = h * this.renderer.getPixelRatio() / (2 * Math.tan(fovV / 2));
  }

  // ----- 換城市：重建大樓 -----
  reset(S) {
    for (const v of this.bmap.values()) { this.world.remove(v.g); v.g.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); }
    this.bmap.clear();
    for (const [, v] of this.env) this.removeEnemy(v); this.env.clear();
    for (const [, v] of this.civv) this.releasePerson(v); this.civv.clear();
    for (const s of this.shells) this.scene.remove(s.mesh); this.shells = [];
    this.debris.clear(); this.dust.clear(); this.fire.clear();
    this.setTod(S.tod);
    for (const b of S.bs) this.makeBuilding(b);
    this.day = S.day; this.S = S;
  }
  makeBuilding(b) {
    const g = new THREE.Group(), w = b.cols, h = b.floors, F = this.facadeMats[b.style % this.facadeMats.length];
    const front = F.front.clone(); front.needsUpdate = true; front.repeat.set(w, h);
    const side = F.side.clone(); side.needsUpdate = true; side.repeat.set(DEPTH, h);
    const roof = roofTex.clone(); roof.needsUpdate = true; roof.repeat.set(w, DEPTH);
    const mk = (map, c) => new THREE.MeshStandardMaterial({ map, roughness: .85, metalness: .02, clippingPlanes: this.clip, color: c || '#ffffff' });
    const sideM = mk(side), mats = [sideM, sideM, mk(roof), mk(roof), mk(front), mk(front)];
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, DEPTH), mats); body.position.set(w / 2, h / 2, -DEPTH / 2); body.castShadow = true; body.receiveShadow = true; g.add(body);
    // 屋頂邊
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w + .16, .14, DEPTH + .16), new THREE.MeshStandardMaterial({ color: F.st.dark, roughness: .8, clippingPlanes: this.clip })); lip.position.set(w / 2, h + .05, -DEPTH / 2); lip.castShadow = true; g.add(lip);
    // 屋頂設施
    const propMat = new THREE.MeshStandardMaterial({ color: '#6b6e75', roughness: .7, clippingPlanes: this.clip });
    if (b.prop === 0) { const tk = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .7, 14), new THREE.MeshStandardMaterial({ color: '#c7c9cc', metalness: .5, roughness: .35, clippingPlanes: this.clip })); tk.position.set(w * .65, h + .55, -1.6); tk.castShadow = true; g.add(tk); for (const dx of [-.3, .3]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.06, .3, .06), propMat); leg.position.set(w * .65 + dx, h + .15, -1.6); g.add(leg); } }
    else if (b.prop === 1) { const ant = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.6, 6), propMat); ant.position.set(w * .3, h + .8, -1.4); g.add(ant); const tip = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a2a', clippingPlanes: this.clip })); tip.position.set(w * .3, h + 1.62, -1.4); g.add(tip); b._tip = tip; }
    else { for (let i = 0; i < 2; i++) { const ac = new THREE.Mesh(new THREE.BoxGeometry(.55, .4, .45), propMat); ac.position.set(.6 + i * .8, h + .2, -2.1); ac.castShadow = true; g.add(ac); } }
    // 招牌
    if (b.sign) {
      const vertical = b.prop !== 2 || h < 6, txt = b.sign.slice(0, vertical ? 4 : 6);
      const tex = canvasTex(vertical ? 64 : 256, vertical ? 256 : 64, (c, cw, ch) => {
        c.fillStyle = b.signC; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(4, 4, cw - 8, ch - 8);
        c.fillStyle = '#fff'; c.font = `900 ${vertical ? 46 : 44}px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        if (vertical) [...txt].forEach((ch2, i) => c.fillText(ch2, cw / 2, 34 + i * (ch - 40) / Math.max(4, txt.length))); else c.fillText(txt, cw / 2, ch / 2 + 2);
      });
      const sm = new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .25, roughness: .6, clippingPlanes: this.clip });
      if (vertical) { const s = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.7, .55), [sm, sm, propMat, propMat, sm, sm]); s.position.set(b.lean > 0 ? w + .06 : -.06, Math.min(h - 1.2, 3.1), .3); g.add(s); b._sign = sm; }
      else { const s = new THREE.Mesh(new THREE.BoxGeometry(w * .9, .7, .1), sm); s.position.set(w / 2, h + .6, -.3); g.add(s); const p = new THREE.Mesh(new THREE.BoxGeometry(.06, .5, .06), propMat); p.position.set(w / 2, h + .2, -.3); g.add(p); b._sign = sm; }
    }
    // 一樓雨遮
    const awT = canvasTex(64, 16, (c, cw, ch) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f2eee4' : b.signC; c.fillRect(i * 8, 0, 8, ch); } });
    awT.wrapS = THREE.RepeatWrapping; awT.repeat.set(w * 1.5, 1);
    const aw = new THREE.Mesh(new THREE.BoxGeometry(w, .08, .55), new THREE.MeshStandardMaterial({ map: awT, roughness: .8, clippingPlanes: this.clip })); aw.position.set(w / 2, .98, .27); aw.rotation.x = .25; aw.castShadow = true; g.add(aw);
    // 窗戶（三種狀態各一組）
    const n = w * h, pg = new THREE.PlaneGeometry(.66, .62); pg.userData = {};
    const glass = new THREE.InstancedMesh(pg, this.glassMat, n), crack = new THREE.InstancedMesh(pg, this.crackMat, n), hole = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.0, .95), this.holeMat, n);
    for (const im of [glass, crack]) { im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); }
    glass.position.z = crack.position.z = .012; hole.position.z = .02; hole.renderOrder = 1;
    g.add(glass, crack, hole);
    const items = new THREE.Group(); g.add(items);
    g.position.set(wx(b.x), 0, 0);
    this.world.add(g);
    const v = { b, g, body, glass, crack, hole, items, ver: -1, sprites: new Map(), shakeT: 0, rub: null };
    this.bmap.set(b.id, v); this.syncBuilding(v);
    return v;
  }
  windowColor(cell, f, c) {
    const tod = this.tod, k = ((f * 7 + c * 13) % 5) / 5;
    if (tod === 2) return cell.lit ? new THREE.Color().setHSL(.12, .9, .55 + k * .12) : new THREE.Color('#1c2a50').offsetHSL(0, 0, k * .05);
    if (tod === 1) return new THREE.Color('#ffb98a').lerp(new THREE.Color('#9a7aa8'), k * .6);
    return new THREE.Color('#9cc6ec').lerp(new THREE.Color('#d9ecff'), k);
  }
  syncBuilding(v) {
    const b = v.b; if (v.ver === b.ver) return; v.ver = b.ver;
    const o = new THREE.Object3D(); let ng = 0, nc = 0, nh = 0;
    const seen = new Set();
    for (let f = 0; f < b.floors; f++) for (let c = 0; c < b.cols; c++) {
      const cell = cellAt(b, c, f); o.position.set(c + .5, f + .5 - .03, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
      if (cell.d === 0 && !cell.sn) { o.updateMatrix(); v.glass.setMatrixAt(ng, o.matrix); v.glass.setColorAt(ng, this.windowColor(cell, f, c)); ng++; }
      else if (cell.d === 1) { o.updateMatrix(); v.crack.setMatrixAt(nc, o.matrix); v.crack.setColorAt(nc, this.windowColor(cell, f, c)); nc++; }
      else { o.rotation.z = ((f * 3 + c * 5) % 7) * .9; o.updateMatrix(); v.hole.setMatrixAt(nh, o.matrix); nh++; }
      // 窗戶裡的東西：人、食物、狙擊手
      const key = f * 100 + c; let want = null;
      if (cell.sn) want = 'sn'; else if (cell.d === 2 && cell.it) want = cell.it;
      if (want) {
        seen.add(key); let s = v.sprites.get(key);
        if (!s || s.userData.k !== want) {
          if (s) v.items.remove(s);
          const map = want === 'sn' ? SNIPER_TEX : want === 'person' ? pick(PERSON_TEX) : emojiTex(ITEMS[want].e);
          s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, clippingPlanes: this.clip })); s.userData = { k: want, f, c, ph: Math.random() * 6 };
          const sz = want === 'sn' ? .62 : want === 'person' ? .6 : .48; s.scale.set(sz, sz, 1); s.position.set(c + .5, f + .45, .06); v.items.add(s); v.sprites.set(key, s);
        }
      }
    }
    for (const [key, s] of v.sprites) if (!seen.has(key)) { v.items.remove(s); s.material.dispose(); v.sprites.delete(key); }
    v.glass.count = ng; v.crack.count = nc; v.hole.count = nh;
    for (const im of [v.glass, v.crack, v.hole]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    if (b.dead && !v.rub) this.makeRubble(v);
  }
  makeRubble(v) {
    const b = v.b, st = STYLES[b.style % STYLES.length], n = b.cols * 9;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 1 }), n);
    const o = new THREE.Object3D(), cols = [st.wall, st.dark, '#6b6460', '#8a817a'];
    for (let i = 0; i < n; i++) { const s = rnd(.25, .7); o.position.set(rnd(-.2, b.cols + .2), s * .3 + rnd(0, .25) * (1 - Math.abs(i / n - .5) * 2), rnd(-DEPTH + .3, -.2)); o.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); o.scale.set(s * rnd(.8, 1.6), s * .7, s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color(pick(cols))); }
    im.castShadow = true; im.receiveShadow = true; v.g.add(im); v.rub = im;
    v.body.visible = false; v.glass.visible = v.crack.visible = v.hole.visible = false; v.items.visible = false;
    v.g.children.forEach(c => { if (c !== im) c.visible = false; }); v.g.position.y = 0; v.g.rotation.z = 0;
  }
  updBuildings(dt) {
    for (const v of this.bmap.values()) {
      const b = v.b; this.syncBuilding(v);
      if (b.dead) continue;
      const shake = b.coll ? .06 : b.shake > 0 ? .03 * b.shake / .18 : 0;
      v.g.position.x = wx(b.x) + (shake ? rnd(-1, 1) * shake : 0);
      v.g.position.y = -b.sink * U;
      v.g.rotation.z = b.coll ? -b.lean * Math.min(.09, b.cf * .05) : 0;
      if (b.coll) {
        // 倒塌：底部一直冒煙塵、上面掉石塊
        const st = STYLES[b.style % STYLES.length], x0 = wx(b.x);
        for (let i = 0; i < 4; i++) this.dust.add(x0 + rnd(-.5, b.cols + .5), rnd(0, .6), rnd(-2.8, .9), rnd(-1.5, 1.5), rnd(.4, 1.8), rnd(.3, 1.5), rnd(1.2, 2.6), rnd(1.6, 2.8), pick(['#b9ab98', '#a39684', '#cfc3b0']), .55, 1.4);
        if (Math.random() < .55) this.debris.add(x0 + rnd(0, b.cols), (b.floors * FH - b.sink) * U, rnd(-2, .2), rnd(-2, 2), rnd(0, 2), rnd(0, 2.5), rnd(.15, .45), pick([st.wall, st.dark, '#777']));
      }
      if (b._tip) b._tip.visible = (this.t * 2 | 0) % 2 === 0;
      for (const s of v.items.children) { const u = s.userData; if (u.k === 'person') { s.position.y = u.f + .42 + Math.abs(Math.sin(this.t * 7 + u.ph)) * .06; } }
    }
  }

  // ----- 怪獸 -----
  // 開局前先把每隻怪獸的模型準備好
  async prepare(S) {
    for (const m of S.mons) {
      const key = m.i + ':' + m.type; if (this.monv.get(m.i)?.key === key) continue;
      const old = this.monv.get(m.i); if (old) { this.scene.remove(old.root); this.monv.delete(m.i); }
      const raw = this.M.raw[m.t.model]; let g = null;
      if (m.t.kit && this.M.person) g = { scene: buildKit(skClone(this.M.person.scene), m.t.model), animations: this.personClips };
      else try { g = raw ? await this.M.loader.parseAsync(raw.slice(0), '') : null; } catch (e) { console.warn(e); }
      const v = this.makeMonster(m, g); v.key = key;
    }
    for (const [i, v] of this.monv) if (!S.mons[i]) { this.scene.remove(v.root); this.monv.delete(i); }
  }
  makeMonster(m, gltf) {
    const T = m.t, src = gltf; const root = new THREE.Group();
    let inner, mixer = null, acts = {};
    if (src) {
      inner = T.kit ? src.scene : prepModel(src.scene);
      mixer = new THREE.AnimationMixer(inner); const AN = T.kit ? KIT_ANIM : MON_ANIM;
      const idle = findClip(src.animations, AN.idle); if (idle) { mixer.clipAction(idle).play(); mixer.update(.01); } inner.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(inner, true), s = box.getSize(new THREE.Vector3()), [H, Lmax] = MON_SIZE[T.model] || [2.6, 4];
      const k = Math.min(H / s.y, Lmax / Math.max(s.z, s.x)); inner.scale.setScalar(k);
      inner.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(inner, true); inner.position.y = -b2.min.y; inner.position.z -= (b2.min.z + b2.max.z) / 2; inner.position.x -= (b2.min.x + b2.max.x) / 2;
      mixer.stopAllAction();
      for (const [key, names] of Object.entries(AN)) { const clip = findClip(src.animations, names); if (clip) acts[key] = mixer.clipAction(clip); }
      if (!acts.run) acts.run = acts.walk; if (!acts.walk) acts.walk = acts.jump || acts.idle; if (!acts.eat) acts.eat = acts.punch;
      for (const k2 of ['punch', 'eat', 'jump', 'hurt', 'death']) if (acts[k2]) { acts[k2].setLoop(THREE.LoopOnce); acts[k2].clampWhenFinished = true; }
      var height = b2.max.y - b2.min.y;
    } else { inner = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.4, 1), new THREE.MeshStandardMaterial({ color: T.color })); inner.position.y = 1.2; }
    const pivot = new THREE.Group(); pivot.add(inner); root.add(pivot);
    // 腳下的圓形陰影
    const sh = new THREE.Mesh(new THREE.CircleGeometry(.9, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .28, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .02; root.add(sh);
    // 玩家標記
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, (g) => { g.fillStyle = m.ctrl === 'ai' ? '#9aa3b5' : (m.slot === 1 ? '#3b82f6' : '#ff7a1a'); g.beginPath(); g.moveTo(32, 60); g.lineTo(14, 30); g.lineTo(50, 30); g.fill(); g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.fillText(m.ctrl === 'ai' ? 'CPU' : (m.slot === 1 ? '2P' : '1P'), 32, 24); }), transparent: true, depthTest: false }));
    tag.scale.set(.6, .6, 1); tag.renderOrder = 10; root.add(tag);
    // 變回人類時的小人
    const human = this.takePerson('civ', 7); human.g.visible = false; root.add(human.g); human.g.scale.multiplyScalar(1.15);
    const head = (() => { let h = null; inner.traverse(o => { if (!h && o.isBone && /head/i.test(o.name)) h = o; }); return h; })();
    const mats = []; inner.traverse(o => { if (o.isMesh) mats.push(o.material); });
    this.scene.add(root);
    const v = { m, root, pivot, inner, mixer, acts, cur: null, sh, tag, human, head, mats, lastPunch: 0, grabV: null, quad: !!(T.quad || T.kit), model: T.model, height: height || 2.6 };
    this.play(v, 'idle');
    this.monv.set(m.i, v); return v;
  }
  play(v, name, { fade = .15, speed = 1, restart = false } = {}) {
    const a = v.acts[name]; if (!a) return;
    a.timeScale = speed;
    if (v.cur === name && !restart) return;
    const prev = v.cur && v.acts[v.cur];
    a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (prev && prev !== a) prev.crossFadeTo(a, fade, false);
    v.cur = name;
  }
  updMonsters(S, dt) {
    for (const m of S.mons) {
      const v = this.monv.get(m.i); if (!v) continue;
      const show = !m.out && m.st !== 'wait';
      v.root.visible = show; if (!show) { if (v.grabV) { this.dropGrab(v); } continue; }
      const human = m.st === 'human';
      v.pivot.visible = !human; v.human.g.visible = human; v.sh.visible = !human && m.st !== 'climb';
      const x = wx(m.x), y = wy(m.y);
      let z = Z_MON;
      if (m.st === 'climb') z = Z_CLIMB;
      if (m.st === 'roof' && m.b) z = -DEPTH / 2 + .2;
      v.root.position.set(x, y, z + (m.i % 4) * .08);
      v.m = m; v.tag.position.set(0, v.height + .5, 0); v.tag.visible = !S.demo && !human;
      // 影子投在地面
      if (m.st === 'air' || m.st === 'enter') { v.sh.position.y = -y + .02; const k = clamp(1 - y / 10, .3, 1); v.sh.scale.setScalar(k); } else { v.sh.position.y = .02; v.sh.scale.setScalar(1); }
      if (human) {
        v.human.g.rotation.y = m.face > 0 ? Math.PI / 2 : -Math.PI / 2; this.playPerson(v.human, m.moving ? 'run' : 'idle'); v.human.mixer.update(dt); continue;
      }
      // 方向
      let ry = m.face > 0 ? Math.PI / 2 * .78 : -Math.PI / 2 * .78, rx = 0, py = 0;
      if (m.st === 'climb') {
        if (v.quad) { rx = Math.PI / 2; ry = Math.PI; py = -.3; }
        else ry = Math.PI + (m.face > 0 ? .5 : -.5);
        if (m.pT > 0 && m.pDir === 'out') { rx = 0; ry = -m.face * Math.PI / 2 * .8; py = 0; }
      }
      if (m.pT > 0 && m.pDir === 'u' && m.st !== 'climb' && v.quad) rx = -.6;
      v.pivot.rotation.set(rx, 0, 0, 'YXZ');
      v.pivot.rotation.y += (ry - v.pivot.rotation.y) * Math.min(1, dt * 14);
      if (m.st === 'climb' && v.quad) v.pivot.rotation.set(Math.PI / 2, Math.PI, 0, 'XYZ'), v.pivot.position.set(0, .9 + py, -.2);
      else v.pivot.position.set(0, 0, 0), v.pivot.rotation.order = 'YXZ';
      // 動畫
      if (v.mixer) {
        if (m.grab) this.play(v, 'eat', { speed: (v.acts.eat?.getClip().duration || 1) / .7 });
        else if (m.pT > 0) { const d = v.acts.punch?.getClip().duration || .6; this.play(v, 'punch', { speed: d / .3, restart: m.punchN !== v.lastPunch, fade: .05 }); v.lastPunch = m.punchN; }
        else if (m.hurt > .15 && v.acts.hurt) this.play(v, 'hurt', { speed: 1.4, fade: .05 });
        else if (m.st === 'air' || m.st === 'enter') this.play(v, 'jump', { speed: 1.1 });
        else if (m.st === 'climb') { this.play(v, v.acts.climb ? 'climb' : 'walk', { speed: m.moving ? 1.3 : 0 }); }
        else if (m.moving) this.play(v, m.t.spd > 1.15 ? 'run' : 'walk', { speed: m.t.spd * (m.t.model === 'frog' ? 1.1 : 1) });
        else this.play(v, 'idle');
        v.mixer.update(dt);
      }
      // 受傷變紅、無敵閃爍
      const hurtK = m.hurt > 0 ? m.hurt / .3 : 0;
      for (const mt of v.mats) { if (mt.emissive) { mt.emissive.setRGB(hurtK * .9, hurtK * .1, hurtK * .1); } }
      v.pivot.visible = !(m.inv > 0 && ((m.inv * 12) | 0) % 2);
      // 抓人
      this.updGrab(v, m, dt);
    }
  }
  mouthPos(v, out) {
    if (v.head) { v.head.getWorldPosition(out); return out; }
    return out.set(v.root.position.x, v.root.position.y + 2.2, v.root.position.z);
  }
  updGrab(v, m, dt) {
    const g = m.grab;
    if (!g) { if (v.grabV) this.dropGrab(v); return; }
    if (!v.grabV || v.grabV.g !== g) {
      if (v.grabV) this.dropGrab(v);
      let obj;
      if (g.k === 'item') { obj = { g: new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(ITEMS[g.it].e), transparent: true })) }; obj.g.scale.set(.5, .5, 1); this.scene.add(obj.g); obj.sprite = true; }
      else { obj = this.takePerson(g.k === 'sol' || g.sol ? 'sol' : 'civ', g.look); this.scene.add(obj.g); obj.g.scale.setScalar(obj.base * (g.k === 'mon' ? 1.2 : 1)); this.playPerson(obj, 'fall'); }
      obj.from = new THREE.Vector3(wx(g.x), g.k === 'win' ? wy(g.y) - .3 : wy(g.y), g.k === 'win' ? .1 : Z_CIV[0] + .5);
      v.grabV = { g, obj };
      // 被抓的人尖叫
      this.onSfx && this.onSfx('scream');
    }
    const { obj } = v.grabV, t = g.t, mp = this.mouthPos(v, new THREE.Vector3());
    mp.z += .4;
    const k = clamp(t / .36, 0, 1), e = 1 - Math.pow(1 - k, 3);
    obj.g.position.lerpVectors(obj.from, mp, e); obj.g.position.y += Math.sin(k * Math.PI) * .6 - .25;
    obj.g.rotation.z = Math.sin(this.t * 30) * .3 * (1 - k);
    if (!obj.sprite) { obj.mixer.update(dt); }
    if (g.done || t > .45) { obj.g.visible = false; }
  }
  dropGrab(v) {
    const { obj } = v.grabV; v.grabV = null;
    if (obj.sprite) { this.scene.remove(obj.g); obj.g.material.dispose(); }
    else { this.scene.remove(obj.g); this.releasePerson(obj); }
  }

  // ----- 小人（行人、軍人；用 KayKit 的 CC0 人偶） -----
  takePerson(kind, look = 0) {
    const pool = this.pool[kind]; let p = pool.pop();
    if (!p) {
      const src = this.M.person; const g = new THREE.Group();
      let inner, mixer = null, acts = {};
      if (src) {
        inner = skClone(src.scene); inner.traverse(c => { if (c.isMesh) { c.castShadow = true; c.material = c.material.clone(); } });
        const box = new THREE.Box3().setFromObject(inner); const k = .72 / (box.max.y - box.min.y); inner.scale.setScalar(k); inner.position.y = -box.min.y * k;
        mixer = new THREE.AnimationMixer(inner);
        const C = this.personClips, a = n => { const c = findClip(C, [n]); return c ? mixer.clipAction(c) : null; };
        acts = { run: a('Running_A'), walk: a('Walking_A'), idle: a('Idle_A'), fall: a('Jump_Idle') || a('Hit_A'), death: a('Death_A'), aim: a('Idle_B') };
        if (acts.death) { acts.death.setLoop(THREE.LoopOnce); acts.death.clampWhenFinished = true; }
        if (kind === 'sol') {
          const hand = (() => { let h = null; inner.traverse(o => { if (!h && o.isBone && /handr|hand_r|handslotr/i.test(o.name)) h = o; }); return h; })();
          const head = (() => { let h = null; inner.traverse(o => { if (!h && o.isBone && /^head/i.test(o.name)) h = o; }); return h; })();
          const helmet = new THREE.Mesh(new THREE.SphereGeometry(.62, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3b5222', roughness: .7 }));
          helmet.scale.set(1.15, .85, 1.15); helmet.position.y = .45; if (head) head.add(helmet);
          const gun = new THREE.Mesh(new THREE.BoxGeometry(.12, .12, 1.0), new THREE.MeshStandardMaterial({ color: '#222', roughness: .5 })); gun.position.set(0, .1, .35); if (hand) hand.add(gun);
        }
      } else { inner = new THREE.Mesh(new THREE.CapsuleGeometry(.12, .3, 4, 8), new THREE.MeshStandardMaterial({ color: '#c33' })); inner.position.y = .27; }
      g.add(inner); p = { g, inner, mixer, acts, cur: null, kind, base: 1 };
    }
    // 衣服顏色
    const C = kind === 'sol' ? '#8fae66' : ['#ffffff', '#ffd0c8', '#c8e4ff', '#fff2b0', '#d8ffd8', '#ffd8f0', '#e8d8ff', '#ffe0c0'][look % 8];
    p.inner.traverse(c => { if (c.isMesh && c.material.color) c.material.color.set(C); });
    p.g.visible = true; p.g.scale.setScalar(1); p.g.rotation.set(0, 0, 0); p.cur = null; if (p.mixer) p.mixer.stopAllAction();
    return p;
  }
  releasePerson(p) { if (p.g.parent) p.g.parent.remove(p.g); if (p.kind === 'civ' || p.kind === 'sol') this.pool[p.kind].push(p); }
  playPerson(p, name, speed = 1) {
    const a = p.acts[name] || p.acts.idle; if (!a) return; a.timeScale = speed; if (p.cur === name) return;
    const prev = p.cur && (p.acts[p.cur] || null); a.reset().play(); if (prev && prev !== a) prev.crossFadeTo(a, .15, false); p.cur = name;
  }
  updCivs(S, dt) {
    const seen = new Set();
    for (const c of S.civ) {
      seen.add(c.id); let p = this.civv.get(c.id);
      if (!p) { p = this.takePerson('civ', c.look); p.z = Z_CIV[0] + c.lane * (Z_CIV[1] - Z_CIV[0]); if (c.fromB) p.z = .2; this.scene.add(p.g); this.civv.set(c.id, p); p.mixer && p.mixer.setTime(Math.random() * 2); }
      if (p.z < Z_CIV[0] + c.lane * (Z_CIV[1] - Z_CIV[0])) p.z += dt * 1.5;
      p.g.position.set(wx(c.x), 0, p.z);
      const moving = c.panic > 0 || c.idle <= 0;
      p.g.rotation.y = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (!moving) p.g.rotation.y *= .3;
      this.playPerson(p, c.panic > 0 ? 'run' : moving ? 'walk' : 'idle', c.panic > 0 ? 1.4 : 1);
      p.mixer && p.mixer.update(dt);
    }
    for (const [id, p] of this.civv) if (!seen.has(id)) { this.releasePerson(p); this.civv.delete(id); }
  }

  // ----- 車子、坦克、直升機、軍人 -----
  makeCar(kind) {
    const g = new THREE.Group(), taxi = kind === 'taxi';
    const body = new THREE.MeshStandardMaterial({ color: taxi ? '#f5c518' : '#f4f4f4', roughness: .35, metalness: .3 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1d2433', roughness: .2, metalness: .4 });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, .36, .78), body); b1.position.y = .32; g.add(b1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(.95, .3, .7), body); b2.position.set(-.05, .64, 0); g.add(b2);
    const win = new THREE.Mesh(new THREE.BoxGeometry(.97, .2, .72), dark); win.position.set(-.05, .65, 0); g.add(win);
    if (!taxi) { const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.72, .1, .8), new THREE.MeshStandardMaterial({ color: '#1e3a8a' })); stripe.position.y = .3; g.add(stripe); }
    const wg = new THREE.CylinderGeometry(.17, .17, .12, 14), wm = new THREE.MeshStandardMaterial({ color: '#111', roughness: .8 });
    const wheels = []; for (const [x, z] of [[-.55, .38], [.55, .38], [-.55, -.38], [.55, -.38]]) { const w = new THREE.Mesh(wg, wm); w.rotation.x = Math.PI / 2; w.position.set(x, .17, z); g.add(w); wheels.push(w); }
    let lights = null;
    if (!taxi) { const r = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .3), new THREE.MeshBasicMaterial({ color: '#ff2a2a' })), b = new THREE.Mesh(new THREE.BoxGeometry(.18, .1, .3), new THREE.MeshBasicMaterial({ color: '#2a6bff' })); r.position.set(-.05, .84, -.17); b.position.set(-.05, .84, .17); g.add(r, b); lights = [r, b]; }
    else { const s = new THREE.Mesh(new THREE.BoxGeometry(.3, .14, .12), new THREE.MeshBasicMaterial({ color: '#fff7c0' })); s.position.set(-.05, .86, 0); g.add(s); }
    const hl = new THREE.Mesh(new THREE.BoxGeometry(.04, .08, .6), new THREE.MeshBasicMaterial({ color: '#fffbe0' })); hl.position.set(.86, .35, 0); g.add(hl);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return { g, wheels, lights };
  }
  makeHeli() {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#4a5d32', roughness: .55, metalness: .2 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(.5, 14, 10), m); body.scale.set(1.5, .8, .75); g.add(body);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(.36, 12, 8), new THREE.MeshStandardMaterial({ color: '#8fc6ee', roughness: .1, metalness: .5 })); glass.position.set(.42, .05, 0); glass.scale.set(1, .8, .9); g.add(glass);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(.06, .12, 1.3, 8), m); tail.rotation.z = Math.PI / 2; tail.position.set(-1.1, .12, 0); g.add(tail);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(.24, .4, .04), m); fin.position.set(-1.72, .3, 0); g.add(fin);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(2.8, .03, .14), new THREE.MeshStandardMaterial({ color: '#222' })); rotor.position.y = .5; g.add(rotor);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .2, 8), m); hub.position.y = .42; g.add(hub);
    const tr = new THREE.Mesh(new THREE.BoxGeometry(.04, .6, .06), new THREE.MeshStandardMaterial({ color: '#222' })); tr.position.set(-1.75, .3, .06); g.add(tr);
    for (const z of [-.3, .3]) { const sk = new THREE.Mesh(new THREE.BoxGeometry(1.1, .04, .04), new THREE.MeshStandardMaterial({ color: '#222' })); sk.position.set(0, -.48, z); g.add(sk); }
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    return { g, rotor, tr };
  }
  makeTank() {
    const src = this.M.tank; const g = new THREE.Group(); let mixer = null, act = null;
    if (src) {
      const o = prepModel(skClone(src.scene)); const box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3());
      const k = 2.3 / Math.max(s.x, s.z); o.scale.setScalar(k); o.position.y = -box.min.y * k;
      if (s.z > s.x) o.rotation.y = Math.PI / 2;   // 讓砲管朝 +x
      g.add(o); mixer = new THREE.AnimationMixer(o); const c = findClip(src.animations, ['Tank_Forward', 'Forward']); if (c) { act = mixer.clipAction(c); act.play(); }
    } else { const b = new THREE.Mesh(new THREE.BoxGeometry(2, .6, 1), new THREE.MeshStandardMaterial({ color: '#5b6e34' })); b.position.y = .3; g.add(b); }
    return { g, mixer, act };
  }
  removeEnemy(v) {
    if (v.person) { this.releasePerson(v.person); } else this.scene.remove(v.g);
  }
  updEnemies(S, dt) {
    const seen = new Set();
    for (const e of S.en) {
      seen.add(e.id); let v = this.env.get(e.id);
      if (!v) {
        if (e.k === 'sol') { const p = this.takePerson('sol'); v = { person: p, g: p.g, z: Z_SOL[0] + e.lane * (Z_SOL[1] - Z_SOL[0]) }; }
        else if (e.k === 'car' || e.k === 'taxi') v = this.makeCar(e.k);
        else if (e.k === 'heli') v = this.makeHeli();
        else if (e.k === 'tank') v = this.makeTank();
        this.scene.add(v.g); this.env.set(e.id, v);
      }
      if (e.k === 'sol') {
        const p = v.person; p.g.position.set(wx(e.x), 0, v.z); p.g.rotation.y = e.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        if (e.dead) { if (e.squash) p.g.scale.y = Math.max(.1, p.g.scale.y - dt * 8); else this.playPerson(p, 'death', 1.3); }
        else { this.playPerson(p, e.run ? 'run' : 'idle', e.run ? 1.2 : 1); if (!e.run) p.g.rotation.y *= .55; }
        p.mixer && p.mixer.update(dt);
        if (e.firing > .2) this.fire.add(wx(e.x + e.dir * 14), .42, v.z + .1, 0, 0, 0, .35, .06, '#ffd76b', 1);
      } else if (e.k === 'car' || e.k === 'taxi') {
        v.g.position.set(wx(e.x), 0, LANE[e.k]); v.g.rotation.y = e.dir > 0 ? 0 : Math.PI;
        const sp = e.stopped ? 0 : (e.k === 'taxi' ? 6 : 4); for (const w of v.wheels) w.rotation.y += sp * dt * e.dir;
        if (v.lights) { const f = (this.t * 6 | 0) % 2; v.lights[0].visible = !!f; v.lights[1].visible = !f; }
        v.g.position.y = e.hit ? rnd(0, .06) : 0;
      } else if (e.k === 'tank') {
        v.g.position.set(wx(e.x), 0, LANE.tank); v.g.rotation.y = (e.face || e.dir) > 0 ? 0 : Math.PI;
        if (v.mixer) { v.act && (v.act.timeScale = e.moving ? 1 : 0); v.mixer.update(dt); }
        v.g.position.y = e.hit ? rnd(0, .06) : 0;
      } else if (e.k === 'heli') {
        v.g.position.set(wx(e.x), wy(e.y), 1.6); v.g.rotation.set(0, (e.face || 1) > 0 ? 0 : Math.PI, e.fall ? e.rot : -.12);
        if (e.fall) v.g.rotation.y += e.rot * 1.5;
        v.rotor.rotation.y += dt * 40; v.tr.rotation.z += dt * 50;
        if (e.fall && Math.random() < .7) this.dust.add(v.g.position.x, v.g.position.y, 1.6, rnd(-.3, .3), rnd(.3, 1), 0, rnd(.6, 1.1), 1.2, '#444', .7, 1);
      }
    }
    for (const [id, v] of this.env) if (!seen.has(id)) { this.removeEnemy(v); this.env.delete(id); }
    // 砲彈
    const live = new Set();
    for (const p of S.pr) {
      if (p.k === 's') {
        live.add(p); let s = this.shells.find(q => q.p === p);
        if (!s) { s = { p, mesh: new THREE.Mesh(this.shellGeo, this.shellMat) }; this.scene.add(s.mesh); this.shells.push(s); }
        s.mesh.position.set(wx(p.x), wy(p.y), 2.0); this.dust.add(wx(p.x), wy(p.y), 2, 0, .2, 0, .25, .5, '#999', .5, .4);
      } else {
        // 子彈：亮亮的曳光
        this.fire.add(wx(p.x), wy(p.y), 1.6, 0, 0, 0, .22, .07, '#ffe36b', 1);
      }
    }
    this.shells = this.shells.filter(s => { if (live.has(s.p)) return true; this.scene.remove(s.mesh); return false; });
  }

  // ----- 事件 → 特效 -----
  fx(S, ev) {
    const D = this.debris, st = b => STYLES[(S.bs.find(x => x.id === b)?.style || 0) % STYLES.length];
    switch (ev.k) {
      case 'crack': { const x = wx(ev.x), y = wy(ev.y); for (let i = 0; i < 10; i++) D.shard(x + rnd(-.3, .3), y + rnd(-.3, .3), .1, rnd(-1.5, 1.5) + ev.dir, rnd(0, 2.5), rnd(.5, 2.5)); this.dust.add(x, y, .3, 0, .3, .5, .7, .5, '#ddd', .4, 1); break; }
      case 'hole': {
        const x = wx(ev.x), y = wy(ev.y), s = st(ev.b);
        for (let i = 0; i < 14; i++) D.shard(x + rnd(-.35, .35), y + rnd(-.3, .3), .12, rnd(-2, 2) + (ev.dir || 0), rnd(0, 3), rnd(.5, 3));
        for (let i = 0; i < 7; i++) D.add(x + rnd(-.4, .4), y + rnd(-.4, .4), .25, rnd(-2, 2) + (ev.dir || 0) * 1.2, rnd(0, 3.2), rnd(1, 3.5), rnd(.1, .3), pick([s.wall, s.dark, '#8d857c']));
        for (let i = 0; i < 6; i++) this.dust.add(x + rnd(-.3, .3), y + rnd(-.3, .3), .4, rnd(-.6, .6), rnd(-.2, .6), rnd(.3, 1.2), rnd(.6, 1.2), rnd(.8, 1.4), '#c8bba8', .6, 1.2);
        break;
      }
      case 'thud': this.dust.add(wx(ev.x), wy(ev.y), .3, 0, 0, .5, .6, .4, '#bbb', .4, 1); break;
      case 'collapse': { const v = this.bmap.get(ev.b); if (v) { const b = v.b, x0 = wx(b.x); for (let i = 0; i < 40; i++) this.dust.add(x0 + rnd(-1, b.cols + 1), rnd(0, 1.5), rnd(-3, 1.5), rnd(-3, 3), rnd(.3, 2.5), rnd(-.5, 2.5), rnd(2, 4), rnd(2.5, 4), pick(['#b9ab98', '#cfc3b0']), .6, 1.2); } break; }
      case 'rubble': { const v = this.bmap.get(ev.b); if (v) { v.ver = -1; this.syncBuilding(v); const b = v.b; for (let i = 0; i < 30; i++) this.dust.add(wx(b.x) + rnd(-1, b.cols + 1), rnd(0, 1), rnd(-2.5, 1.5), rnd(-2, 2), rnd(.2, 1.4), rnd(0, 1.5), rnd(2, 3.5), rnd(2, 3.4), '#bcae9a', .55, 1); } break; }
      case 'boom': {
        const x = wx(ev.x), y = Math.max(.3, wy(ev.y)), z = 2;
        for (let i = 0; i < (ev.big ? 40 : 24); i++) this.fire.add(x, y, z, rnd(-3, 3), rnd(-1, 4), rnd(-2, 2), rnd(.6, 1.4), rnd(.3, .7), pick(['#ffd23a', '#ff8a1f', '#ff4b1f', '#fff2a0']), 1, 1.5, 2);
        for (let i = 0; i < 14; i++) this.dust.add(x + rnd(-.4, .4), y + rnd(-.3, .3), z, rnd(-1, 1), rnd(.5, 2), rnd(-.5, .5), rnd(1, 2), rnd(1.2, 2.2), '#3a3434', .75, 1.5);
        for (let i = 0; i < 8; i++) D.add(x, y, z, rnd(-4, 4), rnd(2, 6), rnd(-2, 2), rnd(.08, .2), '#333');
        this.flash.position.set(x, y + .5, z + 1); this.flash.intensity = ev.big ? 60 : 35; break;
      }
      case 'impact': { const x = wx(ev.x), y = wy(ev.y); for (let i = 0; i < 12; i++) this.fire.add(x, y, 1.6, rnd(-4, 4), rnd(-3, 4), rnd(-1, 2), rnd(.2, .45), .25, ev.metal ? '#fff3b0' : '#ffffff', 1, 0, 8); this.fire.add(x, y, 1.6, 0, 0, 0, 1.6, .12, '#ffffff', .9); break; }
      case 'spark': for (let i = 0; i < 5; i++) this.fire.add(wx(ev.x), wy(ev.y), 1.5, rnd(-3, 3), rnd(-3, 3), rnd(0, 2), .2, .2, '#ffe36b', 1, 0, 6); break;
      case 'zap': for (let i = 0; i < 24; i++) this.fire.add(wx(ev.x) + rnd(-.8, .8), wy(ev.y) + rnd(-1, 1), 1.5, rnd(-3, 3), rnd(-3, 3), 0, rnd(.2, .45), .35, pick(['#fff36b', '#9fe8ff']), 1); break;
      case 'land': { const v = this.monv.get(ev.m); if (v) { const p = v.root.position; for (let i = 0; i < (ev.big ? 20 : 8); i++) this.dust.add(p.x + rnd(-1, 1), .1, p.z + rnd(-.6, .6), rnd(-2.5, 2.5), rnd(.1, .8), rnd(-1, 1), rnd(.6, 1.3), rnd(.6, 1.2), '#c8bba8', .55, 1.4); } break; }
      case 'chomp': { const v = this.monv.get(ev.m); if (v) { const p = this.mouthPos(v, new THREE.Vector3()); for (let i = 0; i < 12; i++) this.fire.add(p.x, p.y, p.z + .4, rnd(-2, 2), rnd(-1, 2.5), rnd(0, 1.5), rnd(.15, .35), .5, pick(['#ffffff', '#ffe680', '#ff9db0']), 1, 0, 6); } break; }
      case 'poof': { const x = wx(ev.x), y = wy(ev.y); for (let i = 0; i < 40; i++) this.dust.add(x + rnd(-.8, .8), y + rnd(-1, 1), 1.5, rnd(-2, 2), rnd(-.5, 2), rnd(-1, 1), rnd(1.2, 2.2), rnd(1, 1.8), '#ffffff', .8, 1.5); break; }
      case 'cannon': for (let i = 0; i < 10; i++) this.fire.add(wx(ev.x), wy(ev.y), LANE.tank, ev.dir * rnd(1, 4), rnd(0, 1.5), rnd(-.5, .5), rnd(.4, .8), .25, pick(['#ffd23a', '#fff']), 1, 1); break;
      case 'squash': for (let i = 0; i < 6; i++) this.dust.add(wx(ev.x), .1, Z_SOL[0] + .5, rnd(-1, 1), rnd(.2, .8), 0, .5, .6, '#c8bba8', .6, 1); break;
    }
  }
  render(S, dt) {
    this.t += dt;
    if (S !== this.S || S.day !== this.day) this.reset(S);
    for (const ev of S.ev) this.fx(S, ev);
    this.updBuildings(dt); this.updMonsters(S, dt); this.updCivs(S, dt); this.updEnemies(S, dt);
    this.debris.update(dt); this.dust.update(dt); this.fire.update(dt);
    this.flash.intensity *= Math.pow(.004, dt);
    for (const c of this.clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 60) c.position.x = -60; }
    // 鏡頭：輕微跟著動作晃動
    const sh = S.shake || 0, cp = this.cam.position;
    cp.copy(this.camBase); if (sh > 0) { cp.x += rnd(-1, 1) * sh * .35; cp.y += rnd(-1, 1) * sh * .3; }
    this.cam.lookAt(this.camLook);
    this.renderer.render(this.scene, this.cam);
  }
  // 3D 位置 → 螢幕像素（給 HTML 的飄字用）
  toScreen(x, y, z = 1.2) { const v = new THREE.Vector3(wx(x), wy(y), z).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }
  // 選角卡片的小圖
  snapshot(type, w = 220, h = 200) {
    const T = TYPES[type]; let src = this.M[T.model];
    if (T.kit && this.M.person) src = { scene: buildKit(skClone(this.M.person.scene), T.model), animations: this.personClips };
    if (!src) return '';
    const r = this.snapR || (this.snapR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
    r.setSize(w, h); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#fff', '#556', 1.6)); const dl = new THREE.DirectionalLight('#fff', 2.4); dl.position.set(3, 5, 6); sc.add(dl);
    const o = src.scene; const mixer = new THREE.AnimationMixer(o); const c = findClip(src.animations, ['Melee_Unarmed_Idle', 'Idle', 'Idle_A']); if (c) { mixer.clipAction(c).play(); mixer.update(.4); }
    const box = new THREE.Box3().setFromObject(o), s = box.getSize(new THREE.Vector3()), cen = box.getCenter(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(30, w / h, .01, 1000), R = Math.max(s.x, s.y, s.z);
    o.rotation.y = .7; const b2 = new THREE.Box3().setFromObject(o); b2.getCenter(cen);
    cam.position.set(cen.x, cen.y + R * .25, cen.z + R * 2.1); cam.lookAt(cen); sc.add(o);
    r.render(sc, cam); sc.remove(o); mixer.stopAllAction(); return r.domElement.toDataURL('image/png');
  }
}
