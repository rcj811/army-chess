// 牌的編號：0～51 = 顏色 × 13 ＋ 牌值（0～9 數字、10 跳過、11 迴轉、12 加二），52 變色、53 變色加四
export const SKIP = 10, REV = 11, D2 = 12, WILD = 52, W4 = 53;
export const COLORS = ['紅', '黃', '綠', '藍'];
export const isWild = k => k >= WILD;
export const col = k => (k >= WILD ? 4 : Math.floor(k / 13));
export const val = k => (k >= WILD ? k : k % 13);
export const pts = k => (k >= WILD ? 50 : val(k) >= 10 ? 20 : val(k));
export const cardName = k => (k === WILD ? '變色' : k === W4 ? '變色加四' : COLORS[col(k)] + [' 0', ' 1', ' 2', ' 3', ' 4', ' 5', ' 6', ' 7', ' 8', ' 9', '跳過', '迴轉', '加二'][val(k)]);
// 一副 108 張：每色 0 一張、1～9 和功能牌各兩張，變色與變色加四各四張
export function deck() {
  const d = [];
  for (let c = 0; c < 4; c++) for (let v = 0; v < 13; v++) { d.push(c * 13 + v); if (v) d.push(c * 13 + v); }
  for (let i = 0; i < 4; i++) d.push(WILD, W4);
  return d;
}
export const COPIES = k => (k >= WILD ? 4 : k % 13 ? 2 : 1);
export function shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const sortHand = h => h.sort((a, b) => a - b);
