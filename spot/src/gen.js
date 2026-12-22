// 找不同：共用的小工具（亂數、每關幾個不同處、時間、點擊判定）
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const diffCount = level => (level <= 3 ? 4 : 5);   // 照片關卡：每關 4～5 處
export const levelTime = level => Math.max(60, 100 - 5 * (level - 1));
export const hardCount = level => (level <= 3 ? 1 : 2);   // 其中 1～2 個比較難找

// 點的位置 (x,y) 有沒有中某個還沒找到的不同處；回傳索引或 -1
export function hitTest(diffs, found, x, y, slack = 0) {
  let best = -1, bd = Infinity;
  diffs.forEach((d, i) => { if (found[i]) return; const dist = Math.hypot(d.x - x, d.y - y); if (dist <= d.r + slack && dist < bd) { bd = dist; best = i; } });
  return best;
}
