// 建置後壓縮 3D 模型（meshopt）：只做無損整理＋高精度量化，不減面、不動貼圖，畫面看不出差別
// 用法：node scripts/compress-models.mjs <資料夾>...
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.glb') ? [p] : []; });
let before = 0, after = 0;
for (const dir of process.argv.slice(2)) for (const f of walk(dir)) {
  const orig = readFileSync(f), b = orig.length;
  const doc = await io.read(f);
  await doc.transform(dedup(), prune({ keepAttributes: true, keepLeaves: true }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 16, quantizeColor: 12, quantizeWeight: 12, quantizeGeneric: 16 }));
  await io.write(f, doc);
  const a = statSync(f).size; before += b; after += a;
  if (a >= b) { writeFileSync(f, orig); after += b - a; }   // 壓了沒變小就放回原檔
}
console.log(`3D 模型壓縮：${(before / 1024).toFixed(0)}KB → ${(after / 1024).toFixed(0)}KB`);
