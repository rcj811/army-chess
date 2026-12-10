// 戰場：草地棋盤、河流木橋、立體鐵軌、沙包行營，以及兩側的坦克、飛彈車、無人機、飛機
import * as THREE from 'three';
import { CELLS, CAMP, HQ, ROAD, RAIL_LINES, localToCell } from './rules.js';
import { CX, RIVER, TOP, BW, BD, COLOR_HEX, FONT, cellPos, canvas, tex, easeInOut } from './geom.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { flattenStatic } from './merge.js';

const rnd = (() => { let s = 12345; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

// ---------- 地面與棋盤貼圖 ----------
function grassTexture(base = '#6f9a4a', size = 512, repeat = 1) {
  const [cv, g] = canvas(size, size);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let k = 0; k < size * 30; k++) {
    const l = rnd() < 0.5 ? 'rgba(40,70,20,' : 'rgba(170,200,110,';
    g.fillStyle = l + (rnd() * 0.18).toFixed(2) + ')';
    g.fillRect(rnd() * size, rnd() * size, 2 + rnd() * 3, 2 + rnd() * 5);
  }
  const t = tex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); return t;
}
function boardTexture() {
  const PX = 120;
  const W = Math.round(BW * PX), H = Math.round(BD * PX);
  const [cv, g] = canvas(W, H);
  const P = i => { const v = cellPos(i); return [W / 2 + v.x * PX, H / 2 + v.z * PX]; };
  const stations = []; for (let i = 0; i < CELLS; i++) stations.push(P(i));
  const nearStation = (x, y, r) => stations.some(([sx, sy]) => Math.hypot(sx - x, sy - y) < r);
  const riverY0 = H / 2 - RIVER * PX * 0.42, riverY1 = H / 2 + RIVER * PX * 0.42;
  // 野戰地面：橄欖綠草地，被踩過、被炸過
  g.fillStyle = '#6a7d43'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 30000; k++) { g.fillStyle = (rnd() < 0.55 ? 'rgba(45,58,22,' : 'rgba(160,170,95,') + (rnd() * 0.16).toFixed(2) + ')'; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 2 + rnd() * 6); }
  // 泥地、被履帶翻過的土
  for (let k = 0; k < 46; k++) {
    const x = rnd() * W, y = rnd() * H, r = (0.35 + rnd() * 0.9) * PX;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(96,72,44,.55)'); gr.addColorStop(0.7, 'rgba(110,86,52,.25)'); gr.addColorStop(1, 'rgba(110,86,52,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * (0.6 + rnd() * 0.4), rnd() * 3, 0, 7); g.fill();
  }
  // 履帶痕（兩條平行的齒痕，彎彎地開過去）
  g.lineCap = 'butt';
  for (let k = 0; k < 4; k++) {
    const x0 = rnd() * W, y0 = rnd() < 0.5 ? rnd() * riverY0 : riverY1 + rnd() * (H - riverY1);
    const ang = rnd() * Math.PI * 2, len = (3 + rnd() * 4) * PX, bend = (rnd() - 0.5) * 2 * PX;
    for (const off of [-0.17, 0.17]) {
      const nx = -Math.sin(ang) * off * PX, ny = Math.cos(ang) * off * PX;
      g.strokeStyle = 'rgba(60,46,28,.38)'; g.lineWidth = 0.13 * PX; g.setLineDash([0.05 * PX, 0.045 * PX]);
      g.beginPath(); g.moveTo(x0 + nx, y0 + ny);
      g.quadraticCurveTo(x0 + Math.cos(ang) * len / 2 + nx + bend, y0 + Math.sin(ang) * len / 2 + ny - bend, x0 + Math.cos(ang) * len + nx, y0 + Math.sin(ang) * len + ny); g.stroke();
    }
  }
  g.setLineDash([]);
  // 彈坑（避開站點）
  const crater = (x, y, r) => {
    const sc = g.createRadialGradient(x, y, r * 0.6, x, y, r * 2.1); sc.addColorStop(0, 'rgba(30,24,16,.45)'); sc.addColorStop(1, 'rgba(30,24,16,0)');
    g.fillStyle = sc; g.beginPath(); g.arc(x, y, r * 2.1, 0, 7); g.fill();                 // 燒焦
    g.fillStyle = '#8a7350'; g.beginPath(); g.arc(x, y, r * 1.12, 0, 7); g.fill();       // 翻起的土
    const hole = g.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r); hole.addColorStop(0, '#2c2216'); hole.addColorStop(1, '#5a4630');
    g.fillStyle = hole; g.beginPath(); g.arc(x, y, r * 0.88, 0, 7); g.fill();
    for (let k = 0; k < 14; k++) { const a = rnd() * 7, d = r * (1.1 + rnd() * 0.9); g.fillStyle = 'rgba(60,46,30,.6)'; g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 3 + rnd() * 4, 3 + rnd() * 4); }
  };
  for (let k = 0, n = 0; k < 400 && n < 26; k++) {
    const x = rnd() * W, y = rnd() * H, r = (0.1 + rnd() * 0.16) * PX;
    if (y > riverY0 - r * 2 && y < riverY1 + r * 2) continue;
    if (nearStation(x, y, 0.62 * PX + r)) continue;
    crater(x, y, r); n++;
  }
  // 兩軍陣地的界線（漆在地上的粗虛線）
  g.lineWidth = 10; g.setLineDash([34, 20]);
  g.strokeStyle = 'rgba(200,50,43,.6)'; g.strokeRect(16, riverY1 + 10, W - 32, H - riverY1 - 26);
  g.strokeStyle = 'rgba(36,86,168,.6)'; g.strokeRect(16, 16, W - 32, riverY0 - 26);
  g.setLineDash([]);
  // 河道底色（3D 水面蓋在上面），兩岸泥灘
  g.fillStyle = '#5f4a30'; g.fillRect(0, riverY0 - 10, W, riverY1 - riverY0 + 20);
  g.fillStyle = '#41708a'; g.fillRect(0, riverY0, W, riverY1 - riverY0);
  // 泥濘車轍路
  const road = (a, b) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
  g.lineCap = 'round';
  for (const [w, col] of [[26, '#5e4628'], [19, '#8b6c43'], [4, 'rgba(70,52,30,.7)']]) {
    g.strokeStyle = col; g.lineWidth = w;
    for (let i = 0; i < CELLS; i++) for (const j of ROAD[i]) if (j > i) {
      if (w === 4) { // 兩道車輪壓痕
        const [ax, ay] = P(i), [bx, by] = P(j); const L = Math.hypot(bx - ax, by - ay) || 1; const nx = -(by - ay) / L * 5, ny = (bx - ax) / L * 5;
        road([ax + nx, ay + ny], [bx + nx, by + ny]); road([ax - nx, ay - ny], [bx - nx, by - ny]);
      } else road(P(i), P(j));
    }
  }
  // 鐵路碎石道床
  g.lineCap = 'butt';
  for (const L of RAIL_LINES) {
    g.strokeStyle = '#6e6a60'; g.lineWidth = 36; road(P(L[0]), P(L[L.length - 1]));
    g.strokeStyle = 'rgba(30,28,24,.22)'; g.lineWidth = 42; g.setLineDash([2, 7]); road(P(L[0]), P(L[L.length - 1])); g.setLineDash([]);
  }
  // 站點
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const rivets = (x, y, w, h) => { g.fillStyle = 'rgba(30,32,24,.75)'; for (const [dx, dy] of [[0.08, 0.15], [0.92, 0.15], [0.08, 0.85], [0.92, 0.85]]) { g.beginPath(); g.arc(x + w * dx, y + h * dy, 4, 0, 7); g.fill(); } };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < CELLS; i++) {
    const [x, y] = P(i);
    if (CAMP[i]) {
      // 行營：挖下去的散兵坑（3D 沙包圍在外面）
      g.fillStyle = '#4e3b26'; g.beginPath(); g.arc(x, y, 0.47 * PX, 0, 7); g.fill();
      const pit = g.createRadialGradient(x, y, 0.05 * PX, x, y, 0.4 * PX); pit.addColorStop(0, '#6e5636'); pit.addColorStop(1, '#3e2e1c');
      g.fillStyle = pit; g.beginPath(); g.arc(x, y, 0.4 * PX, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,230,160,.35)'; g.lineWidth = 3; g.setLineDash([8, 8]); g.beginPath(); g.arc(x, y, 0.3 * PX, 0, 7); g.stroke(); g.setLineDash([]);
    } else if (HQ[i]) {
      // 大本營：水泥碉堡地基＋警示斜紋
      const w = 1.3 * PX, h = 0.86 * PX;
      g.fillStyle = '#3a3a34'; rr(x - w / 2 - 6, y - h / 2 - 6, w + 12, h + 12, 0.12 * PX); g.fill();
      g.fillStyle = '#9d9b90'; rr(x - w / 2, y - h / 2, w, h, 0.1 * PX); g.fill();
      g.save(); g.beginPath(); rr(x - w / 2, y - h / 2, w, h, 0.1 * PX); g.clip();
      for (let k = 0; k < 30; k++) { g.fillStyle = 'rgba(60,60,55,.25)'; g.fillRect(x - w / 2 + rnd() * w, y - h / 2 + rnd() * h, 2, 2); }
      g.strokeStyle = 'rgba(240,190,30,.75)'; g.lineWidth = 11;
      for (let k = -3; k < 10; k++) { g.beginPath(); g.moveTo(x - w / 2 + k * 26, y + h / 2); g.lineTo(x - w / 2 + k * 26 + 46, y - h / 2); g.stroke(); }
      g.fillStyle = '#9d9b90'; rr(x - w * 0.36, y - h * 0.3, w * 0.72, h * 0.6, 8); g.fill();
      g.restore();
      g.fillStyle = 'rgba(30,30,28,.8)'; g.font = `900 ${PX * 0.2}px ${FONT}`; g.fillText('大本營', x, y + 0.24 * PX);
    } else {
      // 一般站點：鉚釘鐵板
      const w = 1.02 * PX, h = 0.64 * PX;
      g.fillStyle = 'rgba(20,20,14,.45)'; rr(x - w / 2 + 3, y - h / 2 + 5, w, h, 0.1 * PX); g.fill();
      const pl = g.createLinearGradient(x, y - h / 2, x, y + h / 2); pl.addColorStop(0, '#8e9271'); pl.addColorStop(1, '#6c7055');
      g.fillStyle = pl; rr(x - w / 2, y - h / 2, w, h, 0.1 * PX); g.fill();
      g.strokeStyle = '#3e4232'; g.lineWidth = 4; g.stroke();
      g.save(); g.beginPath(); rr(x - w / 2, y - h / 2, w, h, 0.1 * PX); g.clip();
      g.strokeStyle = 'rgba(255,255,240,.12)'; g.lineWidth = 3;
      for (let k = -4; k < 12; k++) { g.beginPath(); g.moveTo(x - w / 2 + k * 14, y + h / 2); g.lineTo(x - w / 2 + k * 14 + 10, y + h / 2 - 10); g.stroke(); g.beginPath(); g.moveTo(x - w / 2 + k * 14 + 7, y - h / 2 + 18); g.lineTo(x - w / 2 + k * 14 + 17, y - h / 2 + 8); g.stroke(); }
      g.restore();
      rivets(x - w / 2, y - h / 2, w, h);
    }
  }
  // 噴漆的陣地名稱
  g.font = `900 ${PX * 0.34}px ${FONT}`; g.fillStyle = 'rgba(235,225,190,.55)';
  g.fillText('★ 紅 軍 陣 地 ★', W / 2, H - 0.32 * PX);
  g.save(); g.translate(W / 2, 0.32 * PX); g.rotate(Math.PI); g.fillText('★ 藍 軍 陣 地 ★', 0, 0); g.restore();
  return tex(cv, 8);
}
function waterTexture() {
  const [cv, g] = canvas(256, 128);
  g.fillStyle = '#3f86b5'; g.fillRect(0, 0, 256, 128);
  for (let k = 0; k < 70; k++) { g.strokeStyle = `rgba(255,255,255,${0.15 + rnd() * 0.25})`; g.lineWidth = 2; const x = rnd() * 256, y = rnd() * 128; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 16, y); g.stroke(); }
  const t = tex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1); return t;
}

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });

// 把「一個模型很多種材質」合併成「頂點顏色＋一種材質」：繪製次數從上百次降到一次，手機才順
// colorOf(材質) 回傳要用的顏色
export function bakeColors(root, colorOf) {
  root.traverse(o => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    const groups = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (const gr of groups) {
      const c = new THREE.Color(colorOf(mats[gr.materialIndex] || mats[0]));
      for (let i = gr.start; i < Math.min(n, gr.start + gr.count); i++) col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.clearGroups();
    o.geometry = g;
    o.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 });
  });
}

export class Battlefield {
  constructor(scene, models) {
    this.scene = scene; this.models = models; this.t = 0;
    // 坦克、飛機先合併材質（各自一次就好，之後複製出來的都共用）
    const tankColor = side => m => { const team = new THREE.Color(side === 0 ? '#8a3a2a' : '#34507a'), camo = new THREE.Color(side === 0 ? '#6e5a3a' : '#4c5f52'); const nm = (m.name || '').toLowerCase(); return nm.includes('light') ? camo.clone().multiplyScalar(1.25) : nm.includes('dark') ? team.clone().multiplyScalar(0.7) : nm.includes('detail') || nm.includes('wheel') ? new THREE.Color('#2c2c2a') : team; };
    // 壓成單一零件（原本坦克一台要畫兩百多次）
    if (models.tankA && !models.tankA.userData.flat) { models.tankA = flattenStatic(models.tankA, tankColor(0)); models.tankA.userData.flat = true; }
    if (models.tankB && !models.tankB.userData.flat) { models.tankB = flattenStatic(models.tankB, tankColor(1)); models.tankB.userData.flat = true; }
    if (models.plane && !models.plane.userData.flat) { models.plane = flattenStatic(models.plane, m => (m.color && m.color.getHSL({}).l > 0.15 ? '#8a9aa6' : '#3a444c')); models.plane.userData.flat = true; }
    this.anim = [];
    const root = this.root = new THREE.Group(); scene.add(root);
    // 地面
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: grassTexture('#5f8a3e', 512, 14), roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.01; ground.receiveShadow = true; root.add(ground);
    // 棋盤（微微隆起的草地台）
    const side = M('#5a4630', { roughness: 1 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(BW, TOP, BD), [side, side, new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.92 }), side, side, side]);
    board.position.y = TOP / 2; board.receiveShadow = true; root.add(board);
    this.addRiver(); this.addRails(); this.addCamps(); this.addTrees(); this.addCamp(0); this.addCamp(1); this.addWarDecor(); this.addDrones(); this.addLaunchers();
    if (models.plane) this.addPlane();
  }
  // 戰地布置：棋盤四周沙包牆、河岸鐵絲網與拒馬、燒毀的坦克、戰火黑煙、彈藥箱
  addWarDecor() {
    const o = new THREE.Object3D();
    // 沙包牆（棋盤外緣一圈，河道那段留空）
    const bags = [];
    const ex = BW / 2 + 0.22, ez = BD / 2 + 0.22;
    for (let x = -ex; x <= ex + 0.01; x += 0.34) for (const z of [-ez, ez]) bags.push([x, z, 0]);
    for (let z = -ez + 0.34; z < ez - 0.2; z += 0.34) { if (Math.abs(z) < RIVER * 0.5) continue; for (const x of [-ex, ex]) bags.push([x, z, Math.PI / 2]); }
    const bg = new THREE.SphereGeometry(0.17, 7, 5); bg.scale(1.15, 0.5, 0.7);
    const bim = new THREE.InstancedMesh(bg, M('#a8916a', { flatShading: true }), bags.length * 2);
    let n = 0;
    for (const [x, z, a] of bags) for (let layer = 0; layer < 2; layer++) {
      o.position.set(x + (layer ? 0.17 * Math.cos(a) : 0), 0.08 + layer * 0.15, z + (layer ? 0.17 * Math.sin(a) : 0)); o.rotation.set(0, a + (rnd() - 0.5) * 0.2, 0); o.scale.setScalar(0.92 + rnd() * 0.16); o.updateMatrix(); bim.setMatrixAt(n++, o.matrix);
    }
    bim.count = n; bim.castShadow = true; bim.receiveShadow = true; this.root.add(bim);
    // 河岸鐵絲網（三座橋的位置留通道）
    const coils = [], posts = [];
    const bridgeX = [0, 2, 4].map(c => (c - 2) * CX);
    for (const s of [-1, 1]) {
      const z = s * (RIVER * 0.42 + 0.1);
      for (let x = -BW / 2 + 0.2; x <= BW / 2 - 0.2; x += 0.2) {
        if (bridgeX.some(bx => Math.abs(bx - x) < 0.62)) continue;
        coils.push([x, z]);
        if (Math.abs((x * 5) % 4) < 0.5) posts.push([x, z]);
      }
    }
    const wire = new THREE.InstancedMesh(new THREE.TorusGeometry(0.085, 0.009, 4, 12), M('#5e5e58', { metalness: 0.6, roughness: 0.4 }), coils.length);
    coils.forEach(([x, z], k) => { o.position.set(x, TOP + 0.085, z); o.rotation.set(0, Math.PI / 2 + (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.6); o.scale.setScalar(1); o.updateMatrix(); wire.setMatrixAt(k, o.matrix); });
    this.root.add(wire);
    const pim = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.24, 0.03), M('#4b3820'), Math.max(1, posts.length));
    posts.forEach(([x, z], k) => { o.position.set(x, TOP + 0.12, z); o.rotation.set(0, 0, 0); o.updateMatrix(); pim.setMatrixAt(k, o.matrix); });
    pim.count = posts.length; this.root.add(pim);
    // 反坦克拒馬（三根交叉的鐵條），擺在山兩側的河岸
    const hog = []; for (const c of [1, 3]) for (const s of [-1, 1]) for (const dx of [-0.42, 0.42]) hog.push([(c - 2) * CX + dx, s * (RIVER * 0.42 + 0.3)]);
    const barG = new THREE.BoxGeometry(0.045, 0.045, 0.42);
    const him = new THREE.InstancedMesh(barG, M('#4a4c50', { metalness: 0.7, roughness: 0.45 }), hog.length * 3);
    n = 0;
    for (const [x, z] of hog) { const ry = rnd() * 3; for (const [rx, rz] of [[0.6, 0], [-0.6, 0], [0, 1.57]]) { o.position.set(x, TOP + 0.13, z); o.rotation.set(rx, ry + (rz ? 0 : rx > 0 ? 1.05 : -1.05), rz); o.updateMatrix(); him.setMatrixAt(n++, o.matrix); } }
    him.castShadow = true; this.root.add(him);
    // 彈藥箱
    const ammo = M('#4d5a32'), stripe = M('#c9b45a');
    for (const [x, z, s] of [[-BW / 2 - 1.2, 2.2, 1], [BW / 2 + 1.3, -2.6, -1], [-BW / 2 - 1.4, -5.4, -1], [BW / 2 + 1.2, 4.8, 1]]) {
      for (let k = 0; k < 3; k++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.28, 0.32), ammo); b.position.set(x + (k % 2) * 0.52 - 0.26, 0.14 + (k === 2 ? 0.28 : 0), z); b.rotation.y = s * 0.15; b.castShadow = true; this.root.add(b);
        const st = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.05, 0.33), stripe); st.position.copy(b.position); st.position.y += 0.05; st.rotation.y = b.rotation.y; this.root.add(st);
      }
    }
    // 燒毀的坦克（燒黑、歪一邊，還冒著火）
    const tm = this.models.tankA || this.models.tankB;
    const wreckAt = new THREE.Vector3(-BW / 2 - 3.1, 0, 1.9);
    if (tm) {
      const w = this.makeTank(tm, 0).root;
      w.traverse(m => { if (m.isMesh) m.material = M('#2b2622', { roughness: 0.95 }); });
      w.position.copy(wreckAt); w.rotation.set(0.12, 2.4, 0.18); this.root.add(w);
    }
    // 黑煙柱＋火光
    const smokeTex = (() => { const [cv, g] = canvas(64, 64); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return tex(cv); })();
    const columns = [[wreckAt.x, 0.6, wreckAt.z, true], [BW / 2 + 6.5, 0.2, -6.5, false], [-BW / 2 - 7.5, 0.2, -10, false]];
    for (const [x, y, z, fire] of columns) {
      const puffs = [];
      for (let k = 0; k < 9; k++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: '#3a3632', transparent: true, depthWrite: false, opacity: 0.6 }));
        sp.userData.ph = k / 9; this.root.add(sp); puffs.push(sp);
      }
      let flame = null;
      if (fire) {
        flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: '#ff7a1a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        flame.position.set(x, y, z); this.root.add(flame);
      }
      this.anim.push(dt => {
        for (const sp of puffs) {
          sp.userData.ph = (sp.userData.ph + dt * 0.12) % 1; const k = sp.userData.ph;
          sp.position.set(x + Math.sin(k * 5 + x) * 0.3 + k * 1.2, y + k * 5.5, z + k * 0.5);
          const s = 0.7 + k * 2.6; sp.scale.set(s, s, 1); sp.material.opacity = (k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85) * 0.55;
        }
        if (flame) { const f = 0.9 + Math.sin(this.t * 17) * 0.15 + Math.sin(this.t * 7.3) * 0.12; flame.scale.set(1.1 * f, 1.3 * f, 1); flame.material.opacity = 0.7 + Math.sin(this.t * 11) * 0.2; }
      });
    }
  }
  addRiver() {
    const wt = this.waterTex = waterTexture();
    const w = new THREE.Mesh(new THREE.PlaneGeometry(BW + 6, RIVER * 0.84), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }));
    w.rotation.x = -Math.PI / 2; w.position.y = TOP + 0.004; this.root.add(w);
    // 河岸延伸到棋盤外
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(60, RIVER * 0.84), new THREE.MeshStandardMaterial({ map: wt, roughness: 0.15 }));
    bank.rotation.x = -Math.PI / 2; bank.position.y = 0.0; this.root.add(bank);
    // 山（第 2、4 欄）
    const rock = M('#7c7a6e', { flatShading: true }), snow = M('#f4f4f0', { flatShading: true }), grass = M('#5a8a3a', { flatShading: true });
    for (const c of [1, 3]) {
      const x = (c - 2) * CX;
      for (const [dx, h, r] of [[-0.35, 0.9, 0.45], [0.3, 1.2, 0.5], [0, 0.7, 0.4]]) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), rock); m.position.set(x + dx, TOP + h / 2, (rnd() - 0.5) * 0.15); m.rotation.y = rnd() * 3; m.castShadow = true; this.root.add(m);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.38, h * 0.38, 6), snow); cap.position.set(x + dx, TOP + h * 0.81, m.position.z); cap.rotation.y = m.rotation.y; this.root.add(cap);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.15, 0.08, 6), grass); base.position.set(x + dx, TOP + 0.03, m.position.z); this.root.add(base);
      }
    }
    // 木橋（第 1、3、5 欄鐵路過河）
    const wood = M('#8a5a2e'), dark = M('#5b3a1e');
    for (const c of [0, 2, 4]) {
      const x = (c - 2) * CX;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, RIVER + 0.3), wood); deck.position.set(x, TOP + 0.03, 0); deck.receiveShadow = true; deck.castShadow = true; this.root.add(deck);
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, RIVER + 0.3), dark); rail.position.set(x + s * 0.36, TOP + 0.15, 0); this.root.add(rail);
        for (const z of [-0.6, 0, 0.6]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.28, 0.07), dark); post.position.set(x + s * 0.36, TOP + 0.1, z); this.root.add(post); }
      }
    }
  }
  addRails() {
    const sleepers = [], rails = [];
    for (const L of RAIL_LINES) {
      const a = cellPos(L[0]), b = cellPos(L[L.length - 1]);
      const d = b.clone().sub(a); const len = d.length(); const dir = d.clone().normalize();
      const ang = Math.atan2(dir.x, dir.z);
      const perp = new THREE.Vector3(dir.z, 0, -dir.x);
      for (let s = 0; s <= len + 0.001; s += 0.22) sleepers.push({ p: a.clone().addScaledVector(dir, s), ang });
      for (const o of [-0.1, 0.1]) rails.push({ p: a.clone().add(b).multiplyScalar(0.5).addScaledVector(perp, o), ang, len: len + 0.2 });
    }
    const sg = new THREE.BoxGeometry(0.34, 0.03, 0.07), im = new THREE.InstancedMesh(sg, M('#5a3d22'), sleepers.length);
    const o = new THREE.Object3D();
    sleepers.forEach((s, k) => { o.position.set(s.p.x, TOP + 0.016, s.p.z); o.rotation.set(0, s.ang, 0); o.updateMatrix(); im.setMatrixAt(k, o.matrix); });
    im.receiveShadow = true; this.root.add(im);
    const steel = M('#b8bcc4', { metalness: 0.7, roughness: 0.35 });
    for (const r of rails) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, r.len), steel); m.position.set(r.p.x, TOP + 0.045, r.p.z); m.rotation.y = r.ang; this.root.add(m); }
  }
  addCamps() {
    // 行營：一圈沙包
    const bags = [];
    for (let i = 0; i < CELLS; i++) if (CAMP[i]) { const p = cellPos(i); for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; if (Math.abs(Math.sin(a)) > 0.97) continue; bags.push([p.x + Math.cos(a) * 0.5, p.z + Math.sin(a) * 0.42, a]); } }
    for (let i = 0; i < CELLS; i++) if (HQ[i]) { const p = cellPos(i); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) bags.push([p.x + s * 0.7, p.z - 0.25 + k * 0.25, Math.PI / 2]); }
    const g = new THREE.SphereGeometry(0.12, 8, 6); g.scale(1.25, 0.55, 0.8);
    const im = new THREE.InstancedMesh(g, M('#c2a874', { flatShading: true }), bags.length);
    const o = new THREE.Object3D();
    bags.forEach(([x, z, a], k) => { o.position.set(x, TOP + 0.05, z); o.rotation.set(0, -a + Math.PI / 2, 0); o.updateMatrix(); im.setMatrixAt(k, o.matrix); });
    im.castShadow = true; this.root.add(im);
  }
  addTrees() {
    const spots = [];
    for (let k = 0; k < 140; k++) {
      const x = (rnd() - 0.5) * 60, z = (rnd() - 0.5) * 60;
      if (Math.abs(x) < BW / 2 + 4.2 && Math.abs(z) < BD / 2 + 1.5) continue;
      if (Math.abs(z) < RIVER * 0.5) continue;
      spots.push([x, z, 0.7 + rnd() * 0.8]);
    }
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 0.6, 6), M('#6b4a2c'), spots.length);
    const leaf = new THREE.InstancedMesh(new THREE.ConeGeometry(0.55, 1.4, 7), M('#3f7a35', { flatShading: true }), spots.length);
    const o = new THREE.Object3D();
    spots.forEach(([x, z, s], k) => {
      o.position.set(x, 0.3 * s, z); o.scale.setScalar(s); o.rotation.set(0, rnd() * 6, 0); o.updateMatrix(); trunk.setMatrixAt(k, o.matrix);
      o.position.set(x, 1.15 * s, z); o.updateMatrix(); leaf.setMatrixAt(k, o.matrix);
    });
    leaf.castShadow = true; this.root.add(trunk, leaf);
  }
  // 每一方的後勤營地：坦克、帳篷、油桶、瞭望台、軍旗
  addCamp(side) {
    const s = side === 0 ? 1 : -1;   // 紅方在 +z
    const col = new THREE.Color(COLOR_HEX[side]);
    const tankModel = side === 0 ? this.models.tankA : this.models.tankB;
    if (tankModel) for (const [x, z, ry] of [[-BW / 2 - 2.2, s * 4.2, 0.25], [BW / 2 + 2.3, s * 2.4, -0.35]]) {
      const t = this.makeTank(tankModel, side);
      t.root.position.set(x, 0, z); t.root.rotation.y = (side === 0 ? Math.PI : 0) + ry; this.root.add(t.root);
      t.phase = rnd() * 10; this.anim.push(dt => this.tankTick(t, dt));
    }
    // 帳篷
    const canvasMat = M(col.clone().lerp(new THREE.Color('#6b7a45'), 0.65));
    for (const [x, z] of [[-BW / 2 - 3.6, s * 7.2], [BW / 2 + 3.4, s * 6.6]]) {
      const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2, 3, 1), canvasMat);
      tent.rotation.z = Math.PI / 2; tent.rotation.y = 0.3; tent.position.set(x, 0.45, z); tent.scale.set(1, 1, 0.75); tent.castShadow = true; this.root.add(tent);
    }
    // 油桶
    const barrel = M(side === 0 ? '#b8342a' : '#2d5fa8', { metalness: 0.3, roughness: 0.5 });
    for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 12), barrel); b.position.set(BW / 2 + 1.1 + (k % 2) * 0.45, 0.25, s * (6.8 + Math.floor(k / 2) * 0.45)); b.castShadow = true; this.root.add(b); }
    // 沙包牆
    const bag = new THREE.SphereGeometry(0.16, 8, 6); bag.scale(1.3, 0.55, 0.8);
    const bagM = M('#c2a874', { flatShading: true });
    for (let k = 0; k < 18; k++) { const m = new THREE.Mesh(bag, bagM); m.position.set(-BW / 2 - 0.9 + (k % 6) * 0.36 - 0.9, 0.08 + Math.floor(k / 6) * 0.13, s * (BD / 2 + 0.9)); m.castShadow = true; this.root.add(m); }
    // 瞭望台
    const wood = M('#7a5530');
    const tw = new THREE.Group();
    for (const [dx, dz] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.6, 6), wood); leg.position.set(dx, 1.3, dz); tw.add(leg); }
    const plat = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 1.1), wood); plat.position.y = 2.6; tw.add(plat);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.6, 4), M(col.clone().multiplyScalar(0.8))); roof.position.y = 3.4; roof.rotation.y = Math.PI / 4; tw.add(roof);
    for (const dz of [-0.5, 0.5]) { const r2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.3, 0.05), wood); r2.position.set(0, 2.8, dz); tw.add(r2); }
    tw.position.set(BW / 2 + 3.6, 0, s * 3.6); tw.traverse(o => { o.castShadow = true; }); this.root.add(tw);
    // 旗竿
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.4, 8), M('#dcdcdc', { metalness: 0.5 })); pole.position.set(0, 1.7, s * (BD / 2 + 1.6)); this.root.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.62, 10, 1), M(col, { side: THREE.DoubleSide }));
    cloth.position.set(0.5, 3.05, s * (BD / 2 + 1.6)); this.root.add(cloth);
    const base = Float32Array.from(cloth.geometry.attributes.position.array);
    this.anim.push(() => { const g = cloth.geometry.attributes.position; for (let i = 0; i < g.count; i++) { const x = base[i * 3] + 0.5; g.setZ(i, Math.sin(this.t * 4 + x * 6 + side) * 0.09 * x); } g.needsUpdate = true; });
  }
  makeTank(model, side) {
    // 坦克模型有骨架，要用 SkeletonUtils 複製，零件才會留在原位
    const inner = skClone(model);   // 顏色在建構時已合併好
    inner.traverse(o => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    const root = new THREE.Group(); root.add(inner);
    // 把坦克中心放到原點、底部貼地
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner); const c = box.getCenter(new THREE.Vector3());
    inner.position.x -= c.x; inner.position.z -= c.z; inner.position.y -= box.min.y;
    const size = box.getSize(new THREE.Vector3());
    const long = Math.max(size.x, size.z); const sc = 2.4 / long; inner.scale.multiplyScalar(sc); inner.position.multiplyScalar(sc);
    // 砲口大約在車頭前方
    const muzzle = new THREE.Vector3(0, size.y * sc * 0.75, (size.z >= size.x ? 1 : 0) * long * sc * 0.62);
    if (size.x > size.z) { muzzle.x = long * sc * 0.62; }
    return { root, inner, muzzle, side, fireAt: 6 + rnd() * 10, phase: 0 };
  }
  tankTick(t, dt) {
    t.phase += dt;
    t.inner.position.y = Math.sin(t.phase * 30) * 0.004;   // 引擎怠速微震
    t.fireAt -= dt;
    if (t.fireAt <= 0) {
      t.fireAt = 12 + rnd() * 14;
      const p = t.muzzle.clone(); t.root.localToWorld(p);
      if (this.fx) { this.fx.flashLight(p, '#ffb45a', 25, 220); this.fx.burst(p, { n: 16, color: ['#ffd27a', '#ff8a2a'], speed: 1.5, life: 280, size: 0.18, gravity: 0 }); this.fx.burst(p, { n: 10, color: ['#bbbbbb', '#888'], speed: 0.6, life: 1400, size: 0.5, up: 0.8, gravity: 0.4, sprite: 'smoke', delay: 60 }); }
      if (this.onSound) this.onSound('cannon');
      let k = 0; const z0 = t.inner.position.z;
      this.anim.push(dt2 => { k += dt2 * 4; t.inner.position.z = z0 - Math.sin(Math.min(1, k) * Math.PI) * 0.12; if (k >= 1) { t.inner.position.z = z0; return false; } return true; });
    }
  }
  // 無人機：在棋盤上空繞圈，旋翼轉、燈閃
  addDrones() {
    const body = M('#3a3f45', { metalness: 0.4, roughness: 0.4 }), arm = M('#22262a'), prop = new THREE.MeshBasicMaterial({ color: '#cfd6de', transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
    for (let k = 0; k < 3; k++) {
      const d = new THREE.Group();
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.34), body); d.add(b);
      const cam = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), M('#111')); cam.position.set(0, -0.07, 0.12); d.add(cam);
      const rotors = [];
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.34), arm); a.position.set(x * 0.15, 0, z * 0.15); a.rotation.y = Math.atan2(x, z); d.add(a);
        const r = new THREE.Mesh(new THREE.CircleGeometry(0.15, 16), prop); r.rotation.x = -Math.PI / 2; r.position.set(x * 0.26, 0.06, z * 0.26); d.add(r); rotors.push(r);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.01, 0.03), arm); blade.position.copy(r.position); d.add(blade); rotors.push(blade);
      }
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: k === 1 ? COLOR_HEX[1] : COLOR_HEX[0] })); led.position.set(0, 0.07, -0.16); d.add(led);
      d.scale.setScalar(1.3); d.traverse(o => { o.castShadow = o.isMesh && o.material !== prop; });
      this.root.add(d);
      const ph = k * 2.1, R = [7.5, 6.2, 8.5][k], H = [5.2, 4.4, 6][k], sp = [0.16, -0.2, 0.12][k];
      this.anim.push(dt => {
        const a = this.t * sp + ph;
        const x = Math.cos(a) * R * 0.9, z = Math.sin(a * 1.3) * R * 1.05;
        const nx = Math.cos(a + 0.05) * R * 0.9, nz = Math.sin((a + 0.05) * 1.3) * R * 1.05;
        d.position.set(x, H + Math.sin(this.t * 1.7 + ph) * 0.25, z);
        d.rotation.y = Math.atan2(nx - x, nz - z) * (sp > 0 ? 1 : 1);
        d.rotation.z = Math.sin(this.t * 1.1 + ph) * 0.12;
        for (const r of rotors) r.rotation.y += dt * 40;
        led.visible = Math.sin(this.t * 6 + k) > 0;
      });
    }
  }
  // 飛彈發射車：每隔一段時間發射一枚，拖著白煙飛過天空
  addLaunchers() {
    for (const side of [0, 1]) {
      const s = side === 0 ? 1 : -1;
      const g = new THREE.Group();
      const olive = M(side === 0 ? '#6b5a3a' : '#4b5a46'), dark = M('#2b2b28');
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 2.2), olive); bed.position.y = 0.45; g.add(bed);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.7), olive); cab.position.set(0, 0.72, 1.15); g.add(cab);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.02), M('#9cc8e8', { metalness: 0.4, roughness: 0.1 })); glass.position.set(0, 0.85, 1.51); g.add(glass);
      for (const z of [-0.7, 0.1, 1.1]) for (const x of [-0.52, 0.52]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.16, 12), dark); w.rotation.z = Math.PI / 2; w.position.set(x, 0.2, z); g.add(w); }
      const rack = new THREE.Group(); rack.position.set(0, 0.62, -0.3); rack.rotation.x = -0.55; g.add(rack);
      const rackBox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 1.5), dark); rack.add(rackBox);
      const missiles = [];
      for (const x of [-0.27, 0, 0.27]) {
        const m = this.makeMissile(side); m.position.set(x, 0.14, 0); rack.add(m); missiles.push({ obj: m, home: m.position.clone(), ready: true });
      }
      g.position.set(-BW / 2 - 2.4, 0, s * 7.6); g.rotation.y = side === 0 ? Math.PI + 0.2 : 0.2;
      g.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.root.add(g);
      let next = 9 + side * 11 + rnd() * 6;
      this.anim.push(dt => {
        next -= dt; if (next > 0) return;
        next = 22 + rnd() * 16;
        const m = missiles.find(x => x.ready); if (!m) { missiles.forEach(x => { x.ready = true; x.obj.visible = true; }); return; }
        m.ready = false; this.launch(m, side);
      });
    }
  }
  makeMissile(side) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 10), M('#e8e8e2')); body.rotation.x = Math.PI / 2; g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 10), M(COLOR_HEX[side])); nose.rotation.x = Math.PI / 2; nose.position.z = 0.66; g.add(nose);
    for (let k = 0; k < 4; k++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.14, 0.18), M(COLOR_HEX[side])); fin.position.z = -0.48; fin.rotation.z = k * Math.PI / 2; fin.position.x = Math.sin(k * Math.PI / 2) * 0.08; fin.position.y = Math.cos(k * Math.PI / 2) * 0.08; g.add(fin); }
    return g;
  }
  launch(m, side) {
    const start = new THREE.Vector3(); m.obj.getWorldPosition(start);
    const s = side === 0 ? -1 : 1;   // 往對方後方飛
    const end = new THREE.Vector3((rnd() - 0.5) * 16, 0, s * (BD / 2 + 9 + rnd() * 6));
    const fly = this.makeMissile(side); this.root.add(fly); m.obj.visible = false;
    if (this.onSound) this.onSound('missile');
    let k = 0, puff = 0; const dur = 3.2;
    const prev = start.clone();
    this.anim.push(dt => {
      k += dt / dur; const e = Math.min(1, k);
      const p = start.clone().lerp(end, e); p.y = start.y + Math.sin(e * Math.PI) * 11 - e * start.y;
      fly.position.copy(p); fly.lookAt(p.clone().add(p.clone().sub(prev))); prev.copy(p);
      puff -= dt; if (puff <= 0 && this.fx) { puff = 0.05; this.fx.burst(p, { n: 3, color: ['#f2f2f2', '#d8d8d8'], speed: 0.15, life: 1600, size: 0.4, gravity: 0.15, sprite: 'smoke' }); if (e < 0.25) this.fx.burst(p, { n: 2, color: ['#ffb040', '#ff6a1a'], speed: 0.4, life: 220, size: 0.22, gravity: 0 }); }
      if (k >= 1) {
        this.root.remove(fly);
        if (this.fx) { this.fx.flashLight(end.clone().setY(1), '#ffb050', 50, 500); this.fx.burst(end.clone().setY(0.4), { n: 30, color: ['#ff7a1a', '#ffd06a'], speed: 3, life: 700, size: 0.6, up: 2, gravity: 1, sprite: 'soft' }); this.fx.burst(end.clone().setY(0.6), { n: 14, color: ['#555', '#777'], speed: 0.8, life: 2400, size: 1.4, up: 1, gravity: 0.5, sprite: 'smoke' }); }
        if (this.onSound) this.onSound('farboom');
        setTimeout(() => { m.ready = true; m.obj.visible = true; }, 7000);
        return false;
      }
      return true;
    });
  }
  addPlane() {
    const p = this.models.plane.clone(true);
    p.traverse(o => { if (o.isMesh) o.castShadow = true; });
    p.scale.multiplyScalar(0.9); p.visible = false; this.root.add(p);
    let next = 14 + rnd() * 10, k = 0, flying = false, from, to, puff = 0;
    this.anim.push(dt => {
      if (!flying) { next -= dt; if (next > 0) return; flying = true; k = 0; const s = rnd() < 0.5 ? 1 : -1; from = new THREE.Vector3(-34 * s, 10, (rnd() - 0.5) * 16); to = new THREE.Vector3(34 * s, 10, (rnd() - 0.5) * 16); p.visible = true; if (this.onSound) this.onSound('jet'); }
      k += dt / 7; const pos = from.clone().lerp(to, k); p.position.copy(pos); p.lookAt(to); p.rotateY(Math.PI / 2); p.rotation.z += Math.sin(k * 6) * 0.004;
      puff -= dt; if (puff <= 0 && this.fx) { puff = 0.06; this.fx.burst(pos, { n: 2, color: ['#ffffff'], speed: 0.05, life: 2500, size: 0.35, gravity: 0, sprite: 'smoke' }); }
      if (k >= 1) { flying = false; p.visible = false; next = 30 + rnd() * 25; }
    });
  }
  update(dt) {
    this.t += dt;
    if (this.waterTex) this.waterTex.offset.x = (this.waterTex.offset.x + dt * 0.05) % 1;
    this.anim = this.anim.filter(f => f(dt) !== false);
  }
}
void localToCell; void easeInOut;
