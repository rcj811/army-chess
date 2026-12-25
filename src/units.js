// Q 版棋子：士兵（依階級拿不同武器）、工兵、炸彈、地雷、軍旗、翻棋用的木箱
// 模型：Quaternius Toon Shooter / Tank / Platformer、Kenney Platformer Kit（皆為 CC0 公有領域）
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { NAMES } from './rules.js';
import { COLOR_HEX, FONT, canvas, tex } from './geom.js';
import { mergeByParent } from './merge.js';

const FILES = { soldier: 'soldier.glb', engineer: 'engineer.glb', bomb: 'bomb.glb', crate: 'crate.glb', tankA: 'tank-a.glb', tankB: 'tank-b.glb', plane: 'plane.glb' };
const MV = typeof __MODELS_V__ === 'string' ? '?v=' + __MODELS_V__ : '';   // 模型版本碼，讓瀏覽器長期快取
export async function loadModels(base = 'models/', onProgress) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); const out = {}; let done = 0;
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
    try { const g = await loader.loadAsync(base + f + MV); out[k] = k === 'soldier' || k === 'engineer' ? g : g.scene; }
    catch (e) { console.warn('模型載入失敗', f, e); }
    done++; if (onProgress) onProgress(done / Object.keys(FILES).length);
  }));
  return out;
}

// 各階級拿的武器（模型裡的節點名稱）
const WEAPON = { 11: 'RocketLauncher', 10: 'GrenadeLauncher', 9: 'ShortCannon', 8: 'Sniper', 7: 'Shotgun', 6: 'AK', 5: 'SMG', 4: 'Revolver', 3: 'Shovel', '-1': 'Pistol' };
const ALL_WEAPONS = ['AK', 'GrenadeLauncher', 'Knife_1', 'Knife_2', 'Pistol', 'Revolver', 'Revolver_Small', 'RocketLauncher', 'ShortCannon', 'Shotgun', 'Shovel', 'SMG', 'Sniper', 'Sniper_2'];
export const kindOf = (type, faceDown) => (faceDown ? 'crate' : type === 0 ? 'flag' : type === 1 ? 'mine' : type === 2 ? 'bomb' : type === 3 ? 'engineer' : 'soldier');

// 每一隊（紅、藍、看不到的灰）各做一份「零件已合併、顏色已上好」的範本，棋子再從範本複製
const templates = new Map();
function template(src, kind, color) {
  const k = kind + '|' + color;
  if (!templates.has(k)) {
    const t = skClone(src.scene);
    const team = new THREE.Color(color < 0 ? '#8a8a7a' : COLOR_HEX[color]);
    mergeByParent(t, m => { const c = (m && m.color ? m.color : new THREE.Color('#888')).clone(); const nm = (m && m.name) || ''; return /Character_Main/.test(nm) ? c.lerp(team, 0.85) : /Hazmat_Main/.test(nm) ? c.lerp(team, 0.35) : c; });
    templates.set(k, t);
  }
  return templates.get(k);
}
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const labelCache = new Map();
function labelTexture(text, color) {
  const k = text + color; if (labelCache.has(k)) return labelCache.get(k);
  const [cv, g] = canvas(240, 110);
  g.fillStyle = color >= 0 ? COLOR_HEX[color] : '#666'; g.strokeStyle = '#fff'; g.lineWidth = 8;
  g.beginPath(); g.roundRect(5, 5, 230, 100, 30); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.font = `900 72px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 120, 58);
  const t = tex(cv); labelCache.set(k, t); return t;
}
const hitGeo = new THREE.BoxGeometry(0.7, 1.05, 0.7); hitGeo.translate(0, 0.52, 0);
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
const ringGeo = new THREE.CylinderGeometry(0.34, 0.37, 0.05, 28);

export class Unit {
  constructor(models, { color, type, kind, key }) {
    this.key = key; this.color = color; this.type = type; this.kind = kind;
    const root = this.root = new THREE.Group();
    this.fig = new THREE.Group(); root.add(this.fig);     // 會跳、會晃的部分
    this.state = 'idle'; this.t = Math.random() * 10; this.actions = {}; this.mixer = null;
    // 腳下的隊伍圓盤
    if (kind !== 'crate') { const ring = new THREE.Mesh(ringGeo, M(color >= 0 ? COLOR_HEX[color] : '#888', { roughness: 0.4 })); ring.position.y = 0.025; ring.receiveShadow = true; root.add(ring); this.ring = ring; }
    const hit = new THREE.Mesh(hitGeo, hitMat); hit.userData.unit = this; hit.visible = false; root.add(hit); this.hit = hit;   // 點選改用螢幕距離判斷，不用畫出來
    this.height = 1;
    if (kind === 'soldier' || kind === 'engineer') this.buildSoldier(models);
    else if (kind === 'bomb') this.buildBomb(models);
    else if (kind === 'mine') this.buildMine();
    else if (kind === 'flag') this.buildFlag();
    else this.buildCrate(models);
    // 頭上的階級名牌（看得到的才有）
    if (type >= 0 && kind !== 'crate') {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(NAMES[type], color), depthTest: false, transparent: true }));
      sp.scale.set(0.8, 0.37, 1); sp.position.y = this.height + 0.3; sp.renderOrder = 8; root.add(sp); this.label = sp;
    }
    root.traverse(o => { if (o.isMesh && o !== hit) o.castShadow = !o.isSkinnedMesh && this.kind !== 'soldier' && this.kind !== 'engineer'; });
  }
  buildSoldier(models) {
    const src = this.kind === 'engineer' ? models.engineer : models.soldier;
    const clips = models.soldier ? models.soldier.animations : [];
    if (!src) { this.buildFallback(); return; }
    const m = skClone(template(src, this.kind, this.color));
    const keep = WEAPON[this.type] || WEAPON[-1];
    const drop = [];
    m.traverse(o => {
      if (ALL_WEAPONS.includes(o.name) && o.name !== keep) drop.push(o);
      if (o.isMesh) o.frustumCulled = false;
    });
    drop.forEach(o => o.parent && o.parent.remove(o));
    const s = 0.43; m.scale.setScalar(s);
    this.fig.add(m); this.model = m; this.height = 0.98;
    // 司令戴金冠、軍長頭上有金星
    let head = null; m.traverse(o => { if (!head && /^Head/.test(o.name) && !o.isMesh) head = o; });
    if (head && this.type >= 10) {
      const deco = new THREE.Group();
      if (this.type === 11) {
        const gold = M('#ffcc33', { metalness: 0.8, roughness: 0.25, emissive: '#553300' });
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 16, 1, true), gold); deco.add(band);
        for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 6), gold); const a = k / 5 * Math.PI * 2; sp.position.set(Math.cos(a) * 0.4, 0.2, Math.sin(a) * 0.4); deco.add(sp); }
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), M('#ff3355', { emissive: '#550011' })); gem.position.set(0, 0.02, 0.42); deco.add(gem);
        deco.position.y = 1.05;
      } else {
        const star = new THREE.Mesh(starGeo(), M('#ffcc33', { metalness: 0.8, roughness: 0.25, emissive: '#553300' }));
        star.position.set(0, 1.0, 0.55); deco.add(star);
      }
      head.add(deco);
    }
    this.mixer = new THREE.AnimationMixer(m);
    for (const c of clips) this.actions[c.name] = this.mixer.clipAction(c);
    this.play('Idle', { at: Math.random() * 1.5 });
  }
  buildBomb(models) {
    const g = new THREE.Group();
    if (models.bomb) { const b = models.bomb.clone(true); const box = new THREE.Box3().setFromObject(b); const sz = box.getSize(new THREE.Vector3()); const sc = 0.62 / Math.max(sz.x, sz.y, sz.z); b.scale.multiplyScalar(sc); const c = new THREE.Box3().setFromObject(b).getCenter(new THREE.Vector3()); b.position.sub(c); b.position.y += 0.36; b.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.color.getHSL({}).l < 0.1) o.material.color.set('#2a2a30'); } }); g.add(b); }
    else { const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), M('#2a2a30')); b.position.y = 0.36; g.add(b); }
    this.addEyes(g, 0.4, 0.26, 0.085, true);
    for (const x of [-0.12, 0.12]) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M(this.color >= 0 ? COLOR_HEX[this.color] : '#888')); f.scale.set(1, 0.6, 1.4); f.position.set(x, 0.06, 0.04); g.add(f); }
    const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: '#ffcc33', transparent: true, depthWrite: false })); spark.scale.setScalar(0.18); spark.position.set(0.16, 0.78, 0); g.add(spark); this.spark = spark;
    this.fig.add(g); this.height = 0.82;
  }
  buildMine() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.16, 16), M('#4d5a3a', { roughness: 0.5, metalness: 0.3 })); body.position.y = 0.13; g.add(body);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M('#5e6c46', { metalness: 0.3 })); top.scale.y = 0.35; top.position.y = 0.21; g.add(top);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 6), M('#9a9a8a', { metalness: 0.6 })); sp.position.set(Math.cos(a) * 0.2, 0.3, Math.sin(a) * 0.2); g.add(sp); }
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff2a2a' })); led.position.y = 0.33; g.add(led); this.led = led;
    this.addEyes(g, 0.2, 0.3, 0.06, false, true);
    this.fig.add(g); this.height = 0.45;
  }
  buildFlag() {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.3), M('#8a5a2e')); box.position.y = 0.13; g.add(box);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.32), M('#ffcc33', { metalness: 0.6, roughness: 0.3 })); lid.position.y = 0.26; g.add(lid);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.15, 8), M('#e8e2d0', { metalness: 0.4 })); pole.position.set(-0.1, 0.8, 0); g.add(pole);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M('#ffcc33', { metalness: 0.7 })); knob.position.set(-0.1, 1.39, 0); g.add(knob);
    const [cv, c] = canvas(128, 80); c.fillStyle = this.color >= 0 ? COLOR_HEX[this.color] : '#888'; c.fillRect(0, 0, 128, 80); c.fillStyle = '#fff'; c.font = `900 56px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('★', 64, 42);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36, 10, 1), new THREE.MeshStandardMaterial({ map: tex(cv), side: THREE.DoubleSide, roughness: 0.7 }));
    cloth.position.set(-0.1 + 0.28, 1.15, 0); g.add(cloth); this.cloth = cloth; this.clothBase = Float32Array.from(cloth.geometry.attributes.position.array);
    this.fig.add(g); this.height = 1.35;
  }
  buildCrate(models) {
    const g = new THREE.Group();
    if (models.crate) { const c = models.crate.clone(true); const box = new THREE.Box3().setFromObject(c); const sz = box.getSize(new THREE.Vector3()); c.scale.multiplyScalar(0.62 / sz.x); const ctr = new THREE.Box3().setFromObject(c); c.position.x -= (ctr.min.x + ctr.max.x) / 2; c.position.z -= (ctr.min.z + ctr.max.z) / 2; c.position.y -= ctr.min.y; g.add(c); }
    else { const c = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), M('#c79a5a')); c.position.y = 0.31; g.add(c); }
    const [cv, c] = canvas(96, 96); c.font = `900 80px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 8; c.strokeStyle = '#5a3a1a'; c.strokeText('?', 48, 52); c.fillStyle = '#ffe9a8'; c.fillText('?', 48, 52);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({ map: tex(cv), transparent: true }));
    q.rotation.x = -Math.PI / 2; q.position.y = 0.635; g.add(q);
    this.fig.add(g); this.height = 0.7;
  }
  buildFallback() { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.4, 4, 10), M(this.color >= 0 ? COLOR_HEX[this.color] : '#888')); b.position.y = 0.45; this.fig.add(b); this.height = 0.9; }
  addEyes(g, y, z, r, angry, sleepy) {
    const white = M('#ffffff', { roughness: 0.3 }), black = M('#111111');
    this.eyes = [];
    for (const x of [-r * 1.2, r * 1.2]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), white); e.position.set(x, y, z); e.scale.z = 0.5; g.add(e);
      const p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 10, 8), black); p.position.set(x, y - r * 0.1, z + r * 0.35); g.add(p);
      this.eyes.push(e, p);
      if (angry) { const brow = new THREE.Mesh(new THREE.BoxGeometry(r * 1.6, r * 0.35, r * 0.3), black); brow.position.set(x, y + r * 1.1, z + 0.01); brow.rotation.z = x > 0 ? 0.4 : -0.4; g.add(brow); }
      if (sleepy) { const lid = new THREE.Mesh(new THREE.SphereGeometry(r * 1.05, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), M('#4d5a3a')); lid.position.copy(e.position); lid.scale.z = 0.55; g.add(lid); this.lids = (this.lids || []).concat(lid); }
    }
  }
  // ---------- 動作 ----------
  play(name, { loop = true, fade = 0.2, speed = 1, at = 0, clamp = false } = {}) {
    if (!this.mixer) return 0;
    const a = this.actions[name]; if (!a) return 0;
    if (this.cur === a && loop) { a.timeScale = speed; return a.getClip().duration; }
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = clamp || !loop; a.timeScale = speed; a.time = at;
    if (this.cur && this.cur !== a) a.crossFadeFrom(this.cur, fade, false);
    a.play(); this.cur = a;
    return a.getClip().duration / speed;
  }
  setState(s, opt = {}) {
    this.state = s;
    if (this.mixer) {
      if (s === 'idle') this.play('Idle');
      else if (s === 'walk') this.play('Walk', { speed: opt.speed || 1.15 });
      else if (s === 'run') this.play('Run', { speed: opt.speed || 1.1 });
      else if (s === 'wave') this.play('Wave');
      else if (s === 'attack') return this.play('Punch', { loop: false, speed: 1.3, fade: 0.1 });
      else if (s === 'hit') return this.play('HitReact', { loop: false, fade: 0.05 });
      else if (s === 'duck') return this.play('Duck', { loop: false, fade: 0.08, speed: 1.4, clamp: true });
      else if (s === 'die') return this.play('Death', { loop: false, fade: 0.08, clamp: true });
      else if (s === 'cheer') return this.play('Jump', { loop: true, speed: 0.9 });
      else if (s === 'yes') return this.play('Yes', { loop: true });
    }
    return 0.6;
  }
  face(angle) { this.root.rotation.y = angle; }
  update(dt) {
    this.t += dt;
    if (this.mixer) this.mixer.update(dt);
    const k = this.kind, s = this.state;
    // 沒有骨架的棋子用程式動起來
    if (k === 'bomb') {
      const hop = s === 'walk' || s === 'run' ? Math.abs(Math.sin(this.t * 9)) * 0.18 : s === 'cheer' ? Math.abs(Math.sin(this.t * 7)) * 0.35 : 0;
      const sq = 1 + Math.sin(this.t * (s === 'idle' ? 3 : 14)) * (s === 'attack' ? 0.12 : 0.04);
      this.fig.position.y = hop; this.fig.scale.set(sq, 2 - sq, sq);
      if (this.spark) { this.spark.scale.setScalar(0.12 + Math.random() * 0.12); this.spark.material.color.setHSL(0.1 + Math.random() * 0.05, 1, 0.6); }
    } else if (k === 'mine') {
      if (this.led) this.led.visible = Math.sin(this.t * (s === 'attack' ? 20 : 3)) > 0;
      const open = s !== 'idle';
      if (this.lids) this.lids.forEach(l => { l.visible = !open; });
      this.fig.position.y = s === 'cheer' ? Math.abs(Math.sin(this.t * 8)) * 0.2 : 0;
      this.fig.rotation.y = s === 'cheer' ? Math.sin(this.t * 10) * 0.3 : 0;
    } else if (k === 'flag') {
      const g = this.cloth.geometry.attributes.position; const b = this.clothBase;
      for (let i = 0; i < g.count; i++) { const x = b[i * 3] + 0.28; g.setZ(i, Math.sin(this.t * 5 + x * 9) * 0.07 * x * 2); }
      g.needsUpdate = true;
    } else if (k === 'crate') {
      this.fig.rotation.z = s === 'attack' ? Math.sin(this.t * 40) * 0.08 : 0;
    }
    if (this.label) this.label.position.y = this.height + 0.3 + (this.kind === 'bomb' ? this.fig.position.y : 0);
  }
  dispose() { this.root.traverse(o => { if (o.isMesh && o.geometry && o.geometry !== hitGeo && o.geometry !== ringGeo && !o.isSkinnedMesh) { /* 共用的幾何不釋放 */ } }); }
}
let _spark = null;
function sparkTexture() {
  if (_spark) return _spark;
  const [cv, g] = canvas(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,230,120,1)'); gr.addColorStop(1, 'rgba(255,120,0,0)');
  g.fillStyle = gr; g.beginPath(); for (let k = 0; k < 16; k++) { const r = k % 2 ? 10 : 30, a = k * Math.PI / 8; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } g.closePath(); g.fill();
  _spark = new THREE.CanvasTexture(cv); return _spark;
}
let _star = null;
function starGeo() {
  if (_star) return _star;
  const s = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const r = k % 2 ? 0.12 : 0.28, a = k * Math.PI / 5 + Math.PI / 2; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (k) s.lineTo(x, y); else s.moveTo(x, y); }
  _star = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }); return _star;
}

// ---------- 表情泡泡、幽靈、暈眩星星 ----------
const bubbleCache = new Map();
export function bubbleTexture(text, bg = '#ffffff', fg = '#222') {
  const k = text + bg + fg; if (bubbleCache.has(k)) return bubbleCache.get(k);
  const [cv, g] = canvas(160, 140);
  g.fillStyle = bg; g.strokeStyle = '#333'; g.lineWidth = 6;
  g.beginPath(); g.ellipse(80, 60, 72, 52, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(66, 106); g.lineTo(80, 136); g.lineTo(92, 104); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = bg; g.fillRect(64, 98, 30, 10);
  g.fillStyle = fg; g.font = `900 ${text.length > 2 ? 40 : 60}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 80, 62);
  const t = tex(cv); bubbleCache.set(k, t); return t;
}
let ghostT = null;
export function ghostTexture() {
  if (ghostT) return ghostT;
  const [cv, g] = canvas(128, 160);
  g.fillStyle = 'rgba(255,255,255,.95)'; g.strokeStyle = 'rgba(120,140,170,.9)'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(24, 150); g.lineTo(24, 70); g.arc(64, 70, 40, Math.PI, 0); g.lineTo(104, 150);
  for (let k = 0; k < 4; k++) g.quadraticCurveTo(104 - k * 20 - 10, 132, 104 - (k + 1) * 20, 150);
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#333'; g.beginPath(); g.ellipse(50, 74, 7, 10, 0, 0, 7); g.ellipse(78, 74, 7, 10, 0, 0, 7); g.fill();
  g.fillStyle = '#ff9eb0'; g.beginPath(); g.ellipse(40, 92, 8, 5, 0, 0, 7); g.ellipse(88, 92, 8, 5, 0, 0, 7); g.fill();
  g.strokeStyle = '#333'; g.lineWidth = 3; g.beginPath(); g.arc(64, 98, 8, 0.2, Math.PI - 0.2); g.stroke();
  g.strokeStyle = '#ffd34d'; g.lineWidth = 6; g.beginPath(); g.ellipse(64, 20, 30, 8, 0, 0, 7); g.stroke();
  ghostT = tex(cv); return ghostT;
}
