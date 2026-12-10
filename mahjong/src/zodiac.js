// 十二生肖：屬性（五行）、個性、Q 版 3D 角色（全部用程式捏出來，穿唐裝坐在牌桌邊）
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const EL = {
  water: { n: '水', c: '#4cc3ff', c2: '#1c6fe0' }, wood: { n: '木', c: '#7be06a', c2: '#1f9a4a' }, fire: { n: '火', c: '#ff8a3c', c2: '#e5271d' },
  earth: { n: '土', c: '#ffc65c', c2: '#a8651e' }, metal: { n: '金', c: '#ffe98a', c2: '#d9a514' },
};
// k 代號、n 名稱、el 五行、robe 唐裝顏色、nick 電腦的名字、tag 個性
export const ZODIAC = [
  { k: 'rat', n: '鼠', el: 'water', robe: '#2f6fb8', nick: '錢鼠阿吉', tag: '精打細算，小錢也要賺' },
  { k: 'ox', n: '牛', el: 'earth', robe: '#8a5a2b', nick: '牛伯', tag: '穩紮穩打，一步一腳印' },
  { k: 'tiger', n: '虎', el: 'wood', robe: '#1f7a46', nick: '虎爺', tag: '氣勢逼人，專拚大牌' },
  { k: 'rabbit', n: '兔', el: 'wood', robe: '#e86a92', nick: '兔兔', tag: '活潑可愛，手氣超好' },
  { k: 'dragon', n: '龍', el: 'earth', robe: '#b3201f', nick: '龍王', tag: '霸氣十足，本座駕到' },
  { k: 'snake', n: '蛇', el: 'fire', robe: '#6a2c91', nick: '蛇夫人', tag: '冷靜神秘，等你放槍' },
  { k: 'horse', n: '馬', el: 'fire', robe: '#c8401f', nick: '飛馬', tag: '快手快腳，馬到成功' },
  { k: 'sheep', n: '羊', el: 'earth', robe: '#d99a2b', nick: '綿綿', tag: '溫柔客氣，默默胡牌' },
  { k: 'monkey', n: '猴', el: 'metal', robe: '#d8a800', nick: '猴哥', tag: '機靈搗蛋，花樣最多' },
  { k: 'rooster', n: '雞', el: 'metal', robe: '#a31f1f', nick: '金雞姐', tag: '嗓門最大，一鳴驚人' },
  { k: 'dog', n: '狗', el: 'earth', robe: '#2d7d8c', nick: '旺財', tag: '熱情忠厚，越打越旺' },
  { k: 'pig', n: '豬', el: 'water', robe: '#3558a8', nick: '豬哥', tag: '有吃就好，福氣滿滿' },
];
export const Z = Object.fromEntries(ZODIAC.map(z => [z.k, z]));

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.0 });
const eyeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 });
const SPH = new THREE.SphereGeometry(1, 24, 18), LOW = new THREE.SphereGeometry(1, 12, 9), CONE = new THREE.ConeGeometry(1, 1, 16), CYL = new THREE.CylinderGeometry(1, 1, 1, 18);
class Clay {
  constructor() { this.g = []; }
  put(geo, color, p, s = 1, r = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv');
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
    g.applyMatrix4(m); const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this;
  }
  ball(c, p, s, r) { return this.put(SPH, c, p, s, r); }
  dot(c, p, s, r) { return this.put(LOW, c, p, s, r); }
  cone(c, p, s, r) { return this.put(CONE, c, p, s, r); }
  both(f) { f(1); f(-1); return this; }
  tube(c, pts, r, r2 = r) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), N = 18, g = new THREE.TubeGeometry(cv, N, r, 8), pos = g.attributes.position;
    for (let i = 0; i <= N; i++) { const q = cv.getPointAt(i / N), k = 1 + (r2 / r - 1) * i / N; for (let j = 0; j <= 8; j++) { const x = i * 9 + j; pos.setXYZ(x, q.x + (pos.getX(x) - q.x) * k, q.y + (pos.getY(x) - q.y) * k, q.z + (pos.getZ(x) - q.z) * k); } }
    return this.put(g, c, [0, 0, 0]);
  }
  mesh(m = mat) { const g = mergeGeometries(this.g); const o = new THREE.Mesh(g, m); o.castShadow = true; return o; }
}
const W = '#fffaf2', K = '#2a1c18', PK = '#ff9db0';
// 頭：半徑約 2，臉朝 +z。回傳眼睛位置 [x, y, z, 大小] 和手掌顏色
const HEAD = {
  rat(h) { h.ball('#9fb0c4', [0, 0, 0], [2.05, 1.9, 1.85]).both(s => { h.ball('#9fb0c4', [s * 1.75, 1.6, -0.2], [1.25, 1.25, 0.4], [0, s * -0.25, 0]).ball(PK, [s * 1.78, 1.6, 0.06], [0.88, 0.88, 0.3], [0, s * -0.25, 0]); h.ball('#f4f1ee', [s * 0.45, -0.75, 1.5], [0.75, 0.6, 0.6]); [0, 1].forEach(i => h.tube('#5a6472', [[s * 0.9, -0.7 - i * 0.25, 1.8], [s * 1.8, -0.6 - i * 0.42, 1.75], [s * 2.5, -0.45 - i * 0.6, 1.4]], 0.03)); }).ball(PK, [0, -0.42, 2.12], [0.3, 0.24, 0.24]).put(new THREE.BoxGeometry(0.42, 0.42, 0.12), W, [0, -1.28, 1.85]); return { eye: [0.75, 0.22, 1.68, 0.27], paw: '#9fb0c4' }; },
  ox(h) { h.ball('#8d5a34', [0, 0.1, 0], [1.95, 1.95, 1.75]).ball('#f0cfae', [0, -0.75, 1.15], [1.45, 0.95, 0.95]).ball('#a8703f', [0, 1.55, 0.5], [0.95, 0.6, 0.8]).both(s => { h.ball('#8d5a34', [s * 2.25, 0.55, -0.1], [0.85, 0.42, 0.35], [0, 0, s * -0.25]).ball(PK, [s * 2.3, 0.53, 0.14], [0.55, 0.24, 0.2], [0, 0, s * -0.25]); h.tube('#fff3d0', [[s * 1.1, 1.35, 0], [s * 1.95, 1.75, 0.05], [s * 2.1, 2.75, 0.2]], 0.36, 0.06); h.dot('#7a4630', [s * 0.5, -0.6, 2.02], [0.2, 0.26, 0.12]); }).tube('#e8b923', [[-0.42, -0.85, 2.03], [0, -1.42, 2.25], [0.42, -0.85, 2.03]], 0.09); return { eye: [0.85, 0.5, 1.5, 0.27], paw: '#8d5a34' }; },
  tiger(h) {
    h.ball('#ff9a2e', [0, 0, 0], [2.15, 1.95, 1.85]).both(s => {
      h.ball('#ff9a2e', [s * 1.45, 1.6, -0.1], [0.75, 0.75, 0.4]).ball(W, [s * 1.45, 1.55, 0.18], [0.45, 0.45, 0.25]).ball(W, [s * 0.48, -0.72, 1.55], [0.75, 0.62, 0.55]).ball(W, [s * 0.8, 0.85, 1.52], [0.4, 0.28, 0.2]);
      [0.25, -0.35, -0.95].forEach((y, i) => h.ball(K, [s * (1.95 - i * 0.12), y, 0.75], [0.14, 0.14, 0.62 - i * 0.08], [0, s * 0.5, 0]));
    }).ball('#e2607a', [0, -0.28, 2.06], [0.36, 0.26, 0.22]);
    [1.62, 1.28, 0.96].forEach((y, i) => h.ball(K, [0, y, 1.08 + i * 0.27], [0.5 - (i === 1 ? 0.1 : 0), 0.085, 0.14])); h.ball(K, [0, 1.3, 1.36], [0.08, 0.42, 0.12], [-0.7, 0, 0]);
    return { eye: [0.8, 0.3, 1.66, 0.27], paw: '#ff9a2e' };
  },
  rabbit(h) { h.ball(W, [0, 0, 0], [2, 1.85, 1.8]).both(s => { h.ball(W, [s * 0.85, 2.75, -0.15], [0.52, 1.7, 0.36], [0, 0, s * -0.14]).ball(PK, [s * 0.86, 2.75, 0.13], [0.28, 1.3, 0.2], [0, 0, s * -0.14]).ball(W, [s * 0.4, -0.65, 1.55], [0.6, 0.48, 0.45]).ball('#ffc2cf', [s * 1.3, -0.4, 1.28], [0.36, 0.25, 0.16], [0, s * 0.6, 0]); }).ball('#ff6f91', [0, -0.35, 1.95], [0.24, 0.18, 0.16]).put(new THREE.BoxGeometry(0.4, 0.4, 0.1), W, [0, -1.15, 1.74]); return { eye: [0.78, 0.28, 1.58, 0.29, '#b3153c'], paw: W }; },
  dragon(h) {
    h.ball('#2bb08a', [0, 0.1, 0], [1.95, 1.85, 1.8]).ball('#37c79c', [0, -0.6, 1.35], [1.25, 0.75, 0.95]).ball('#f7dc8c', [0, -1.15, 1.1], [1.05, 0.45, 0.8]).both(s => {
      h.tube('#f3c23c', [[s * 0.8, 1.5, 0], [s * 1.05, 2.5, -0.1], [s * 1.55, 3.3, -0.35]], 0.25, 0.09).tube('#f3c23c', [[s * 1.02, 2.4, -0.1], [s * 0.6, 2.95, 0.1], [s * 0.55, 3.3, 0.15]], 0.15, 0.06);
      h.dot('#1c7d62', [s * 0.42, -0.3, 2.2], [0.2, 0.15, 0.12]).ball('#37c79c', [s * 0.5, -0.1, 1.95], [0.35, 0.28, 0.3]).tube('#f3c23c', [[s * 0.85, -0.55, 2], [s * 1.9, -0.2, 2.3], [s * 2.5, -1.1, 2], [s * 3.1, -0.6, 1.7]], 0.09, 0.03);
      h.cone('#e0402f', [s * 2.05, 0.7, -0.2], [0.35, 1.5, 0.2], [0, 0, s * -1.15]).cone('#e0402f', [s * 2.05, -0.1, -0.2], [0.35, 1.5, 0.2], [0, 0, s * -1.6]).ball('#1c7d62', [s * 0.82, 1.02, 1.42], [0.55, 0.16, 0.22], [0, 0, s * 0.3]); h.cone(W, [s * 0.72, -1.12, 1.98], [0.13, 0.4, 0.13], [Math.PI, 0, 0]);
    });
    [0, 1, 2].forEach(i => h.cone('#e0402f', [0, 2.15 - i * 0.2, -0.1 - i * 0.65], [0.28, 0.95, 0.35], [-0.3 - i * 0.35, 0, 0]));
    return { eye: [0.8, 0.5, 1.6, 0.29], paw: '#2bb08a' };
  },
  snake(h) { h.ball('#58b947', [0, 0.15, 0.2], [1.85, 1.45, 1.85]).ball('#58b947', [0, -0.35, -0.2], [2.35, 1.75, 0.8]).ball('#f2e49a', [0, -0.75, 0.75], [1.35, 0.75, 1.15]).both(s => { h.ball('#3a8f35', [s * 1.45, -0.3, 0.5], [0.4, 0.75, 0.18], [0, s * 0.55, 0]).dot('#2f6f2b', [s * 0.3, 0.18, 2.03], [0.1, 0.08, 0.06]).ball('#8e3fb5', [s * 0.82, 0.98, 1.15], [0.48, 0.13, 0.3], [0.4, 0, s * -0.25]); }).put(new THREE.OctahedronGeometry(0.34), '#ff4a6b', [0, 1.35, 1.2]).tube('#e8243c', [[0, -0.4, 1.95], [0, -0.55, 2.6], [0.24, -0.45, 3]], 0.08, 0.04).tube('#e8243c', [[0, -0.53, 2.55], [-0.24, -0.45, 3]], 0.06, 0.04); return { eye: [0.8, 0.52, 1.6, 0.3, '#3a1d00', '#ffd43a'], paw: '#58b947' }; },
  horse(h) { h.ball('#a9613a', [0, 0.35, 0], [1.75, 1.9, 1.65]).ball('#e9c8a4', [0, -0.8, 1.15], [1.2, 1.05, 1.1]).ball(W, [0, 0.95, 1.38], [0.34, 0.8, 0.22], [-0.35, 0, 0]).both(s => { h.cone('#a9613a', [s * 1.05, 2.35, -0.1], [0.42, 1.15, 0.28], [0, 0, s * -0.22]).cone(PK, [s * 1.05, 2.28, 0.1], [0.23, 0.8, 0.16], [0, 0, s * -0.22]).dot('#7a4630', [s * 0.45, -0.6, 2.18], [0.17, 0.22, 0.1]); }); [0, 1, 2, 3, 4].forEach(i => h.ball('#4a2616', [(i % 2 - 0.5) * 0.35, 2.2 - i * 0.12, 0.65 - i * 0.6], [0.55, 0.62, 0.5])); h.ball('#4a2616', [-0.3, 1.75, 1.15], [0.35, 0.6, 0.25], [-0.5, 0, 0.35]); h.tube('#7a4630', [[-0.5, -1.2, 2.02], [0, -1.38, 2.13], [0.5, -1.2, 2.02]], 0.05); return { eye: [0.88, 0.55, 1.42, 0.28], paw: '#a9613a' }; },
  sheep(h) { for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - (i / 25) * 1.5, r = Math.sqrt(1 - y * y * 0.8); h.dot('#fffdf6', [Math.cos(a) * r * 1.6, y * 1.6 + 0.25, Math.sin(a) * r * 1.2 - 0.55], 0.72); } h.ball('#f3d3b0', [0, -0.15, 0.55], [1.45, 1.4, 1.35]); [-0.7, 0, 0.7].forEach(x => h.ball('#fffdf6', [x, 1.35, 1.15 - Math.abs(x) * 0.3], 0.6)); h.both(s => { const p = []; for (let i = 0; i <= 8; i++) { const a = 1.9 - i * 0.62, r = 0.85 - i * 0.055; p.push([s * (1.95 + Math.cos(a) * r * 0.75), 0.45 + Math.sin(a) * r, 0.1 + i * 0.07]); } h.tube('#d8a55c', p, 0.33, 0.1); h.ball('#f3d3b0', [s * 1.7, -0.55, 0.65], [0.55, 0.26, 0.2], [0, 0, s * -0.5]).ball('#ffb9a8', [s * 0.98, -0.6, 1.62], [0.27, 0.18, 0.1], [0, s * 0.5, 0]); }).ball('#c98268', [0, -0.5, 1.9], [0.25, 0.16, 0.12]).tube('#a8604a', [[-0.3, -0.85, 1.75], [0, -0.96, 1.79], [0.3, -0.85, 1.75]], 0.045); return { eye: [0.62, 0.05, 1.75, 0.23], paw: '#f3d3b0' }; },
  monkey(h) { h.ball('#8a4f2a', [0, 0, 0], [2, 1.95, 1.8]).ball('#f5cfa5', [0, -0.75, 1.15], [1.35, 0.95, 0.95]).both(s => { h.ball('#8a4f2a', [s * 2.1, 0.05, -0.1], [0.8, 0.85, 0.35]).ball('#f5cfa5', [s * 2.15, 0.05, 0.12], [0.5, 0.55, 0.25]).ball('#f5cfa5', [s * 0.66, 0.3, 1.18], [0.78, 0.82, 0.62]).dot('#8a4f2a', [s * 0.17, -0.38, 2.08], [0.08, 0.06, 0.05]); }).ball('#8a4f2a', [0, 2, 0.1], [0.3, 0.55, 0.3], [0.3, 0, 0.3]).ball('#8a4f2a', [0.25, 1.95, 0], [0.22, 0.45, 0.22], [0, 0, -0.5]); h.tube('#9c3b30', [[-0.62, -0.85, 1.93], [0, -1.22, 2.02], [0.62, -0.85, 1.93]], 0.075); h.put(new THREE.TorusGeometry(1.98, 0.13, 8, 40), '#f5c531', [0, 0.85, 0], [0.93, 0.85, 1], [Math.PI / 2 - 0.05, 0, 0]); return { eye: [0.6, 0.3, 1.72, 0.25], paw: '#f5cfa5' }; },
  rooster(h) { h.ball('#fff6e6', [0, 0, 0], [1.75, 1.95, 1.65]); [[0, 2.2, 0.75, 0.55], [0, 2.5, 0, 0.7], [0, 2.1, -0.75, 0.55]].forEach(([x, y, z, r]) => h.ball('#e5271d', [x, y, z], [0.3, r, r])); h.cone('#ffb31a', [0, -0.22, 2.15], [0.55, 1.25, 0.4], [Math.PI / 2 + 0.12, 0, 0]).cone('#f08c00', [0, -0.5, 1.9], [0.42, 0.8, 0.24], [Math.PI / 2 + 0.3, 0, 0]).both(s => { h.ball('#e5271d', [s * 0.28, -1.15, 1.6], [0.3, 0.58, 0.24]).ball('#ff9d86', [s * 1.12, -0.3, 1.2], [0.34, 0.24, 0.15], [0, s * 0.7, 0]); }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; h.ball(i % 2 ? '#e8912a' : '#f6b64a', [Math.cos(a) * 1.15, -1.55, Math.sin(a) * 1.05], [0.5, 0.7, 0.5]); } return { eye: [0.75, 0.42, 1.42, 0.27], paw: '#fff6e6' }; },
  dog(h) { h.ball('#eebb78', [0, 0, 0], [1.95, 1.85, 1.75]).ball(W, [0, -0.72, 1.35], [1.0, 0.75, 0.8]).ball(K, [0, -0.35, 2.12], [0.36, 0.27, 0.22]).ball('#ff7f93', [0, -1.32, 1.82], [0.34, 0.48, 0.14], [0.2, 0, 0]).both(s => { h.ball('#a8662f', [s * 1.85, 0.45, 0], [0.48, 1.35, 0.75], [0, 0, s * 0.28]).ball('#a8662f', [s * 1.4, 1.45, 0], [0.75, 0.45, 0.65], [0, 0, s * -0.5]).ball('#a8662f', [s * 0.72, 0.95, 1.42], [0.28, 0.12, 0.12], [0, 0, s * 0.2]); }); h.ball('#a8662f', [0.8, 0.38, 1.22], [0.62, 0.68, 0.42]); return { eye: [0.78, 0.3, 1.6, 0.27], paw: '#eebb78' }; },
  pig(h) { h.ball('#ffb0bd', [0, 0, 0], [2.1, 1.95, 1.8]).put(CYL, '#ff8ca0', [0, -0.35, 1.75], [0.78, 0.6, 0.58], [Math.PI / 2, 0, 0]).both(s => { h.cone('#ff9aac', [s * 1.35, 1.75, 0.35], [0.7, 1.15, 0.28], [0.55, 0, s * -0.55]).dot('#b8465e', [s * 0.27, -0.33, 2.06], [0.13, 0.2, 0.06]).ball('#ff8ca0', [s * 1.42, -0.45, 1.2], [0.36, 0.26, 0.16], [0, s * 0.7, 0]); }); h.tube('#b8465e', [[-0.45, -1.15, 1.58], [0, -1.32, 1.6], [0.45, -1.15, 1.58]], 0.055); return { eye: [0.85, 0.3, 1.6, 0.25], paw: '#ffb0bd' }; },
};
const cache = {};
function parts(k) {
  if (cache[k]) return cache[k];
  const h = new Clay(), info = HEAD[k](h), z = Z[k], robe = z.robe, gold = '#f2c94c', dark = new THREE.Color(robe).multiplyScalar(0.62).getStyle();
  const b = new Clay();
  b.ball(robe, [0, 0, 0], [2.35, 2.6, 1.75]).ball(dark, [0, -1.6, 0], [2.6, 1.6, 1.95]);
  b.put(new THREE.TorusGeometry(1.12, 0.26, 10, 28), gold, [0, 2.15, 0.1], [1, 1, 1], [Math.PI / 2 + 0.15, 0, 0]);
  [1.35, 0.6, -0.15].forEach((y, i) => { const zz = 1.75 * Math.sqrt(1 - (y / 2.6) ** 2) + 0.02; b.dot(gold, [0, y, zz], 0.17); b.both(s => b.ball(gold, [s * 0.5, y, zz - 0.05], [0.4, 0.07, 0.07])); });
  if (k === 'snake') b.tube('#58b947', [[0, 1.6, 0], [0, 2.6, 0.1], [0, 3.3, 0.1]], 0.85);
  b.put(new THREE.TorusGeometry(0.62, 0.1, 8, 24), EL[z.el].c, [-1.12, 0.55, 1.42], [0.62, 0.62, 0.62], [0, -0.6, 0]).dot(EL[z.el].c2, [-1.12, 0.55, 1.42], [0.24, 0.24, 0.1]);
  const a = new Clay(); // 右手（左手鏡射）
  a.tube(robe, [[0, 0, 0], [0.55, -0.9, 0.9], [0.1, -1.3, 2.3]], 0.72, 0.82).put(new THREE.TorusGeometry(0.68, 0.16, 8, 20), gold, [0.08, -1.31, 2.35], [1, 1, 1], [0.25, 0.1, 0]).ball(info.paw, [0, -1.38, 2.95], [0.6, 0.48, 0.66]);
  const e = new Clay(), [ex, ey, ez, es, ec = K, iris] = info.eye;
  e.both(s => { if (iris) e.ball(iris, [s * ex, ey, ez - 0.03], [es * 1.2, es * 1.3, es * 0.7]); e.ball(ec, [s * ex, ey, ez + (iris ? 0.08 : 0)], iris ? [es * 0.35, es * 1.1, es * 0.65] : [es, es * 1.3, es * 0.7]).dot('#ffffff', [s * ex + es * 0.3, ey + es * 0.5, ez + es * 0.62], es * 0.3); });
  return (cache[k] = { head: h.mesh().geometry, body: b.mesh().geometry, arm: a.mesh().geometry, eye: e.mesh().geometry, ey });
}
export class Character {
  constructor(k) {
    const p = parts(k), M = (g, m = mat) => { const o = new THREE.Mesh(g, m); o.castShadow = true; return o; };
    this.k = k; this.o = new THREE.Group(); this.in = new THREE.Group(); this.o.add(this.in);
    this.body = M(p.body); this.body.position.y = 0.4; this.head = new THREE.Group(); this.head.position.y = k === 'snake' ? 4.95 : 4.5; this.head.add(M(p.head));
    this.eyes = M(p.eye, eyeMat); this.eyes.castShadow = false; this.eyes.geometry = p.eye; this.eyeY = p.ey; this.head.add(this.eyes);
    this.ar = M(p.arm); this.ar.position.set(2.0, 1.7, 0.3); this.al = M(p.arm); this.al.scale.x = -1; this.al.position.set(-2.0, 1.7, 0.3);
    this.in.add(this.body, this.head, this.ar, this.al); this.t = Math.random() * 9; this.mood = 'idle'; this.mt = 0; this.nb = 2; this.look = 0;
  }
  // 動作：reach 出牌、act 喊牌、win 歡呼、lose 沮喪、think 思考
  play(m, d = 1) { this.mood = m; this.mt = 0; this.md = d; }
  update(dt) {
    this.t += dt; this.mt += dt; const t = this.t, m = this.mood, q = Math.min(1, this.mt / this.md); let hy = 0, hr = 0, hx = 0, y = 0, ar = 0, al = 0, br = 0;
    y = Math.sin(t * 1.7) * 0.05; hr = Math.sin(t * 0.9) * 0.04;
    if (m === 'reach') { const s = Math.sin(q * Math.PI); this.ar.position.z = 0.3 + s * 1.5; this.ar.position.y = 1.7 + s * 0.5; hx = s * 0.18; } else { this.ar.position.z += (0.3 - this.ar.position.z) * Math.min(1, dt * 8); this.ar.position.y += (1.7 - this.ar.position.y) * Math.min(1, dt * 8); }
    if (m === 'act') { const s = Math.sin(q * Math.PI); y += s * 0.9; ar = -s * 1.5; hx = -s * 0.15; br = Math.sin(q * 18) * 0.05 * (1 - q); }
    if (m === 'win') { y += Math.abs(Math.sin(this.mt * 6)) * 0.8; ar = al = -2.7 + Math.sin(this.mt * 12) * 0.3; hr = Math.sin(this.mt * 6) * 0.2; }
    if (m === 'lose') { const s = Math.min(1, this.mt * 3); hx = s * 0.5; y -= s * 0.35; hr = Math.sin(this.mt * 2.2) * 0.12; }
    if (m === 'think') { hr = 0.13 + Math.sin(t * 1.4) * 0.05; hx = 0.1; }
    if (this.mt > this.md && m !== 'think') this.mood = 'idle';
    this.in.position.y = y; this.in.rotation.z = br; this.ar.rotation.x = ar; this.al.rotation.x = al;
    const k = Math.min(1, dt * 10); this.head.rotation.z += (hr - this.head.rotation.z) * k; this.head.rotation.x += (hx - this.head.rotation.x) * k; this.head.rotation.y += (this.look - this.head.rotation.y) * k * 0.5; this.head.position.y += ((this.k === 'snake' ? 4.95 : 4.5) + Math.sin(t * 1.7 + 0.6) * 0.04 + hy - this.head.position.y) * k;
    this.nb -= dt; const c = this.nb < 0.13 ? 0.08 : 1; if (this.nb < 0) this.nb = 1.5 + Math.random() * 4; const sy = m === 'lose' ? 0.35 : c; this.eyes.scale.y = sy; this.eyes.position.y = this.eyeY * (1 - sy);
  }
}
// 大頭照：開場時各拍一張，用在選角、名牌、結算
export function portraits(size = 192) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size, false); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.95;
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(27, 1, 1, 60); cam.position.set(1.8, 5.8, 19.5); cam.lookAt(0, 4.35, 0);
  s.add(new THREE.HemisphereLight('#ffffff', '#c89a78', 1.9)); const d = new THREE.DirectionalLight('#fff2da', 2.6); d.position.set(5, 9, 8); s.add(d); const d2 = new THREE.DirectionalLight('#9ec8ff', 1.2); d2.position.set(-7, 4, -3); s.add(d2);
  const out = {}; for (const z of ZODIAC) { const c = new Character(z.k); c.head.rotation.z = 0.06; s.add(c.o); r.render(s, cam); out[z.k] = r.domElement.toDataURL('image/webp', 0.9); s.remove(c.o); }
  r.dispose(); r.forceContextLoss(); return out;
}
