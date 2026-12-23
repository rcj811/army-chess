// 大老二、鬥地主共用的撲克牌編碼（純資料，不碰畫面）
// k = 點數序 * 4 + 花色序。點數序 0～12 = 3、4…K、A、2（越大越強）；花色序 0♣ 1♦ 2♥ 3♠（大老二：黑桃最大）
// 鬥地主多兩張鬼牌：52 小王（點數序 13）、53 大王（點數序 14）。所以「k 越大牌越大」可以直接比
export const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2', '小王', '大王'];
export const SUITS = ['♣', '♦', '♥', '♠'], SUIT_NAMES = ['梅花', '方塊', '紅心', '黑桃'];
export const SJ = 52, BJ = 53;
export const R = k => (k >= 52 ? k - 39 : k >> 2), S = k => k & 3; // 小王 52 → 13、大王 53 → 14
export const joker = k => k >= 52;
export const red = k => k === BJ || (!joker(k) && (S(k) === 1 || S(k) === 2));
export const cardName = k => (joker(k) ? RANKS[R(k)] : SUIT_NAMES[S(k)] + RANKS[R(k)]);
export const short = k => (joker(k) ? RANKS[R(k)] : SUITS[S(k)] + RANKS[R(k)]);
export const sortHand = h => h.sort((a, b) => a - b);
export function shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
/** 每個點數有幾張：Map(點數序 → 張數) */
export function counts(ks) { const m = new Map(); for (const k of ks) m.set(R(k), (m.get(R(k)) || 0) + 1); return m; }
/** 從 lo 到 hi 是不是每一級都連著 */
export const consecutive = rs => rs.every((x, i) => !i || x === rs[i - 1] + 1);
/** 所有 n 選 k 的組合（大老二找五張牌型用；13 選 5 才 1287 種） */
export function choose(arr, k, start = 0, cur = [], out = []) {
  if (cur.length === k) { out.push(cur.slice()); return out; }
  for (let i = start; i <= arr.length - (k - cur.length); i++) { cur.push(arr[i]); choose(arr, k, i + 1, cur, out); cur.pop(); }
  return out;
}
