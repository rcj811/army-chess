// 找不同：照片關卡出題（純邏輯，可在 node 測試）
// 每張照片事先做好一池改動（photos/index.json）；每關隨機挑一張最近沒玩過的照片，
// 再從池裡隨機挑：難找的 hardCount(level) 個 + 一般的補滿 diffCount(level) 個。
import { rng, diffCount, hardCount } from './gen.js';
export const PW = 1280, PH = 960;
export const THEME_NAMES = { scenery: '山光水色', street: '街頭巷尾', animal: '動物世界', seaside: '海景港灣', paddy: '稻田鄉間', sealife: '海中生物', market: '夜市市集', shop: '店舖櫥窗', room: '生活一角' };

export function pickLevel(index, level, seed, recent = []) {
  const r = rng(seed), shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const n = diffCount(level), hn = hardCount(level);
  const fresh = index.filter(p => !recent.includes(p.id));
  const pool = (fresh.length ? fresh : index).filter(p => p.edits.length >= n);
  const photo = (pool.length ? pool : index)[Math.floor(r() * (pool.length || index.length))];
  const hard = shuffle(photo.edits.filter(e => e.h)), easy = shuffle(photo.edits.filter(e => !e.h));
  let pickH = hard.slice(0, Math.min(hn, hard.length));
  let pickE = easy.slice(0, Math.min(n - pickH.length, easy.length));
  if (pickH.length + pickE.length < n) pickH = hard.slice(0, Math.min(hard.length, n - pickE.length));
  const edits = shuffle([...pickH, ...pickE]);
  return {
    photo: photo.id, theme: photo.theme, name: THEME_NAMES[photo.theme] || '照片', level, seed, aw: photo.aw, ah: photo.ah, credit: photo.credit, edits,
    diffs: edits.map(e => ({ x: e.cx, y: e.cy, r: e.r, hard: !!e.h, type: e.t })),
  };
}
