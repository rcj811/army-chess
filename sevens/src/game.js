// 排7接龍規則（純資料，不碰畫面和網路）：單機、線上、測試共用同一份
// 牌：k = 花色 * 13 + (點數 - 1)；花色 0♠ 1♥ 2♦ 3♣，點數 1(A)～13(K)
// 規則：4 人各 13 張，拿 ♠7 的人先出 ♠7。之後可以出任何一張 7 開新的一排，
// 或在已經有的排上接 7 往下（6、5…A）或往上（8、9…K）。能出一定要出，沒得出才「過」。
// 最先把手牌全部出完的人坐上大 7 王座。
export const SUITS = ['♠', '♥', '♦', '♣'], SUIT_NAMES = ['黑桃', '紅心', '方塊', '梅花'];
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const suit = k => Math.floor(k / 13), rank = k => (k % 13) + 1, card = (s, r) => s * 13 + r - 1;
export const red = k => suit(k) === 1 || suit(k) === 2;
export const cardName = k => SUIT_NAMES[suit(k)] + RANKS[rank(k)];
export const START = card(0, 7); // ♠7
export const N = 4;
export const DEFAULT_CFG = { n: 4, timer: 15, level: 'normal', face: 'classic' };

export function shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const sortHand = h => h.sort((a, b) => suit(a) - suit(b) || rank(a) - rank(b));

export function newMatch(cfg, seats, rnd = Math.random) {
  const deck = shuffle([...Array(52).keys()], rnd), hands = Array.from({ length: N }, (_, i) => sortHand(deck.slice(i * 13, i * 13 + 13)));
  const first = hands.findIndex(h => h.includes(START));
  const st = {
    gid: Math.floor(rnd() * 1e9).toString(36) + Date.now().toString(36), cfg: { ...DEFAULT_CFG, ...cfg }, n: N, seats,
    hands, rows: [null, null, null, null], // 每個花色已經排出去的範圍 [最小, 最大]，還沒開就是 null
    turn: first, first, step: 1, evn: 0, ev: [], rev: 0, phase: 'play', winner: null, order: [], passes: Array(N).fill(0), played: Array(N).fill(0),
  };
  emit(st, { t: 'deal', first }); return st;
}
function emit(st, e) { e.i = ++st.evn; st.ev.push(e); if (st.ev.length > 30) st.ev.shift(); }

/** 這張牌現在能不能出；不能時回傳原因（畫面提示用） */
export function whyNot(rows, k, opening) {
  const s = suit(k), r = rank(k), row = rows[s];
  if (opening) return k === START ? '' : '第一張一定要出黑桃 7';
  if (r === 7) return '';
  if (!row) return `${SUIT_NAMES[s]}還沒開，要先有人出${SUIT_NAMES[s]} 7`;
  if (r === row[0] - 1 || r === row[1] + 1) return '';
  if (r < 7) return `${SUIT_NAMES[s]}現在接到 ${RANKS[row[0]]}，要先出${SUIT_NAMES[s]} ${RANKS[row[0] - 1]} 才能出 ${RANKS[r]}`;
  return `${SUIT_NAMES[s]}現在接到 ${RANKS[row[1]]}，要先出${SUIT_NAMES[s]} ${RANKS[row[1] + 1]} 才能出 ${RANKS[r]}`;
}
export const opening = st => st.rows.every(r => !r);
export function playable(st, s) { const o = opening(st); return st.hands[s].filter(k => !whyNot(st.rows, k, o)); }
/** 等誰動作 */
export function waiting(st) { return st.phase === 'play' ? [st.turn] : []; }
export function options(st, s) {
  if (st.phase !== 'play' || st.turn !== s) return null;
  const p = playable(st, s); return p.length ? { play: p } : { pass: true };
}

/** 執行動作，不合法就回傳 false（牌局不變） */
export function act(st, s, a) {
  if (!a || st.phase !== 'play' || s !== st.turn) return false;
  if (a.step != null && a.step !== st.step) return false;
  const o = options(st, s);
  if (a.a === 'pass') {
    if (!o.pass) return false; // 有牌可以出就不能過
    st.passes[s]++; emit(st, { t: 'pass', s });
  } else if (a.a === 'play') {
    const k = a.k; if (!o.play || !o.play.includes(k)) return false;
    const h = st.hands[s]; h.splice(h.indexOf(k), 1); st.played[s]++;
    const su = suit(k), r = rank(k), row = st.rows[su];
    st.rows[su] = row ? [Math.min(row[0], r), Math.max(row[1], r)] : [7, 7];
    emit(st, { t: 'play', s, k, left: h.length });
    if (!h.length) { finish(st, s); return true; }
  } else return false;
  st.turn = (st.turn + 1) % N; st.step++;
  return true;
}
function finish(st, s) {
  st.phase = 'over'; st.winner = s; st.step++;
  st.order = ranking(st); emit(st, { t: 'win', s });
}
/** 名次：出完的人第一，其他人照剩幾張、再照剩牌點數排 */
export function ranking(st) {
  const pts = h => h.reduce((a, k) => a + rank(k), 0);
  return [...Array(N).keys()].sort((a, b) => (a === st.winner ? -1 : b === st.winner ? 1 : 0) || st.hands[a].length - st.hands[b].length || pts(st.hands[a]) - pts(st.hands[b]));
}

/** 給某個座位看的畫面：只看得到自己的手牌，結束時才攤牌 */
export function viewFor(st, i) {
  return {
    gid: st.gid, step: st.step, phase: st.phase, n: N, you: i, cfg: st.cfg, first: st.first,
    seats: st.seats.map(s => ({ uid: s.uid || null, name: s.name, z: s.z, ai: !!s.ai, off: !!s.off, auto: s.auto || 0 })),
    cnt: st.hands.map(h => h.length), hand: st.hands[i] ? [...st.hands[i]] : [], rows: st.rows.map(r => (r ? [...r] : null)),
    turn: st.turn, opt: options(st, i), ev: st.ev.slice(), evn: st.evn, passes: [...st.passes],
    winner: st.winner, order: st.order, hands: st.phase === 'over' ? st.hands.map(h => [...h]) : null,
  };
}
