// 合併模型零件，減少每一幀的繪製次數（手機、平板順暢的關鍵）
// 顏色改用「頂點顏色」，一個零件群只需要一種材質、畫一次
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const KEEP = ['position', 'normal', 'color', 'skinIndex', 'skinWeight'];
function colored(g0, mats, colorOf, groupsFrom) {
  const g = g0.index ? g0.toNonIndexed() : g0.clone();
  const n = g.attributes.position.count;
  if (!g.attributes.color) {
    const col = new Float32Array(n * 3);
    const groups = groupsFrom && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (const gr of groups) { const c = new THREE.Color(colorOf(mats[gr.materialIndex] || mats[0])); for (let i = gr.start; i < Math.min(n, gr.start + gr.count); i++) col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  g.clearGroups(); g.morphAttributes = {};
  for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  // 顏色一律用 float，合併時型別才一致
  if (!(g.attributes.color.array instanceof Float32Array)) { const a = g.attributes.color; const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); }
  for (const k of ['position', 'normal']) { const a = g.attributes[k]; if (a.normalized || !(a.array instanceof Float32Array)) { const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); g.setAttribute(k, new THREE.BufferAttribute(f, 3)); } }
  return g;
}
const hasMap = m => (Array.isArray(m) ? m : [m]).some(x => x && x.map);

// 同一個父節點底下的零件合併（有骨架的合成一個有骨架的零件，動作照樣能播）
export function mergeByParent(root, colorOf, opts = {}) {
  const groups = new Map();
  root.traverse(o => {
    if (!o.isMesh || !o.parent || hasMap(o.material)) return;
    const k = o.parent.uuid + (o.isSkinnedMesh ? ':s:' + o.skeleton.uuid : ':m');
    if (!groups.has(k)) groups.set(k, { parent: o.parent, list: [] });
    groups.get(k).list.push(o);
  });
  for (const { parent, list } of groups.values()) {
    const skinned = list[0].isSkinnedMesh;
    const geos = list.map(m => {
      const g = colored(m.geometry, Array.isArray(m.material) ? m.material : [m.material], colorOf, Array.isArray(m.material));
      if (!skinned) { m.updateMatrix(); g.applyMatrix4(m.matrix); }
      return g;
    });
    // 屬性要一致才能合併
    const attrs = KEEP.filter(k => geos.every(g => g.attributes[k]));
    geos.forEach(g => Object.keys(g.attributes).forEach(k => { if (!attrs.includes(k)) g.deleteAttribute(k); }));
    let merged = null; try { merged = mergeGeometries(geos, false); } catch { merged = null; }
    if (!merged) continue;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: opts.roughness ?? 0.6, metalness: 0.05 });
    let mesh;
    if (skinned) {
      mesh = new THREE.SkinnedMesh(merged, mat);
      mesh.position.copy(list[0].position); mesh.quaternion.copy(list[0].quaternion); mesh.scale.copy(list[0].scale);
      mesh.bind(list[0].skeleton, list[0].bindMatrix);
    } else mesh = new THREE.Mesh(merged, mat);
    mesh.name = list[0].name; mesh.frustumCulled = false;
    parent.add(mesh); list.forEach(m => parent.remove(m));
  }
  return root;
}

// 不會動的模型（坦克、飛機）整個壓成一個零件
export function flattenStatic(root, colorOf) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const geos = [], v = new THREE.Vector3();
  root.traverse(m => {
    if (!m.isMesh) return;
    const g = colored(m.geometry, Array.isArray(m.material) ? m.material : [m.material], colorOf || (x => (x && x.color) || '#888'), Array.isArray(m.material));
    const mw = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
    if (m.isSkinnedMesh) {
      m.skeleton.update();
      const p = g.attributes.position;
      const si = m.geometry.index ? null : null; void si;
      // 依目前姿勢把骨架變形套到頂點上
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
      const tmp = new THREE.SkinnedMesh(src, m.material); tmp.bind(m.skeleton, m.bindMatrix); tmp.matrixWorld.copy(m.matrixWorld);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); tmp.applyBoneTransform(i, v); v.applyMatrix4(mw); p.setXYZ(i, v.x, v.y, v.z); }
    } else g.applyMatrix4(mw);
    g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.deleteAttribute('normal');
    geos.push(g);
  });
  if (!geos.length) return root;
  const merged = mergeGeometries(geos, false); if (!merged) return root;
  merged.computeVertexNormals();
  const out = new THREE.Group(); out.position.copy(root.position); out.quaternion.copy(root.quaternion); out.scale.copy(root.scale);
  const mesh = new THREE.Mesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, flatShading: true }));
  mesh.castShadow = true; mesh.receiveShadow = true; out.add(mesh);
  return out;
}
