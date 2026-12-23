// 出牌計算核心：用 WebAssembly 把剩下的牌算到底；極少數不給用的瀏覽器，改由 play.js 只用「照常理打完」來估
import core from './core.js';
let X = null, M = null; try { const s = atob(core), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); X = new WebAssembly.Instance(new WebAssembly.Module(b), {}).exports; M = new Int32Array(X.memory.buffer, X.in_ptr(), 64); } catch { X = null; }
export const wasm = !!X;
const put = (h, T) => { M.set(h); T.forEach((t, i) => { M[16 + i * 2] = t.s; M[17 + i * 2] = t.c; }); };
/** 換一副牌：同一副牌的各種打法共用算過的局面 */
export function begin(trump) { if (X) X.begin(trump); }
/** 四家牌 h（位元）、這墩已出 T、輪到 s、剩 left 墩：南北最多拿幾墩；超過 most 個局面回 -1 */
export function solve(h, T, s, left, guess, most) { if (!X) return -1; put(h, T); return X.solve(T.length, s, left, guess, most); }
/** 照常理打完 n 次，回傳南北墩數的陣列；沒有 WebAssembly 時回 null，由 play.js 自己打 */
export function sims(h, T, s, left, trump, n) { if (!X) return null; put(h, T); const r = X.sims(T.length, s, left, trump, n), o = []; for (let i = 0; i < n; i++) o.push(r >> i * 4 & 15); return o; }
export function reseed(x) { if (X) X.reseed(x); }
