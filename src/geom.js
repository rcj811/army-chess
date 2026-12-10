// 棋盤在 3D 世界裡的尺寸與座標（場景、戰場布景、棋子共用）
import * as THREE from 'three';
import { COLS, ROWS, rc } from './rules.js';
export const CX = 1.75, RZ = 1.22, RIVER = 1.8, TOP = 0.14;
export const BW = COLS * CX + 1.2, BD = ROWS * RZ + RIVER + 1.2;
export const COLOR_HEX = ['#c8322b', '#2456a8'];
export const FONT = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';
export function cellPos(i) {
  const [r, c] = rc(i);
  return new THREE.Vector3((c - 2) * CX, TOP, (r - 5.5) * RZ + (r >= 6 ? RIVER / 2 : -RIVER / 2));
}
const CTX2D = { willReadFrequently: true };   // 顯示卡重置時貼圖不會變黑
export function canvas(w, h) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return [cv, cv.getContext('2d', CTX2D)]; }
export function tex(cv, aniso = 4) { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; }
export const easeIn = k => k * k, easeOut = k => 1 - (1 - k) * (1 - k), easeInOut = k => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
