// 牌的代號：0-8 萬、9-17 筒、18-26 條、27-30 東南西北、31 中、32 發、33 白、34-37 春夏秋冬、38-41 梅蘭菊竹
export const NAMES = [];
for (const s of ['萬', '筒', '條']) for (const n of '一二三四五六七八九') NAMES.push(n + s);
NAMES.push('東風', '南風', '西風', '北風', '紅中', '發財', '白板', '春', '夏', '秋', '冬', '梅', '蘭', '菊', '竹');
export const WIND = ['東', '南', '西', '北'];
export const isFlower = k => k >= 34;
export const isHonor = k => k >= 27 && k < 34;
export const suitOf = k => (k < 27 ? Math.floor(k / 9) : k < 34 ? 3 : 4);
// 整副牌：四人 144 張；兩人只用萬子、字牌、花牌共 72 張（台灣兩人麻將的牌組）
export function fullSet(n) {
  const w = [];
  for (let k = 0; k < 34; k++) if (n === 4 || k < 9 || k >= 27) w.push(k, k, k, k);
  for (let k = 34; k < 42; k++) w.push(k);
  return w;
}
export const inSet = (n, k) => n === 4 || k < 9 || k >= 27;
// 流局前保留不摸的張數：四人 16 張（鐵八墩），兩人牌少，留 8 張
export const deadWall = n => (n === 4 ? 16 : 8);
export function shuffle(a, rnd = random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// 洗牌用密碼學等級亂數
export function random() {
  const b = new Uint32Array(1); globalThis.crypto.getRandomValues(b); return b[0] / 4294967296;
}
export const counts = list => { const c = new Array(34).fill(0); for (const k of list) if (k >= 0 && k < 34) c[k]++; return c; };
