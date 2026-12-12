// 排7接龍規則（純資料，不碰畫面和網路）：單機、線上、測試共用同一份
// 牌：k = 花色 * 13 + (點數 - 1)；花色 0♠ 1♥ 2♦ 3♣，點數 1(A)～13(K)
// 規則（台灣排七）：4 人各 13 張，拿 ♠7 的人先出 ♠7。之後可以出任何一張 7 開新的一排，
// 或在已經有的排上接 7 往下（6、5…A）或往上（8、9…K）。能出一定要出；
// 沒有能接的牌，就要自己挑一張手牌蓋起來（別人看不到是哪張）。
// 全部的牌出完或蓋完後，統計每個人蓋牌的點數（A=1…K=13），點數最少的人坐上大 7 王座。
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
    hands, covers: Array.from({ length: N }, () => []), rows: [null, null, null, null], // 每個花色已經排出去的範圍 [最小, 最大]，還沒開就是 null
    turn: first, first, step: 1, evn: 0, ev: [], rev: 0, phase: 'play', winner: null, order: [], pts: Array(N).fill(0), played: Array(N).fill(0),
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
  const p = playable(st, s); return p.length ? { play: p } : { cover: [...st.hands[s]] };
}

/** 執行動作，不合法就回傳 false（牌局不變） */
export function act(st, s, a) {
  if (!a || st.phase !== 'play' || s !== st.turn) return false;
  if (a.step !== st.step) return false; // 一定要帶目前步數：重送、過期的動作一律忽略
  const o = options(st, s);
  const h = st.hands[s];
  if (a.a === 'cover') {
    if (!o.cover || !h.includes(a.k)) return false; // 有牌可以接就不能蓋
    h.splice(h.indexOf(a.k), 1); st.covers[s].push(a.k);
    emit(st, { t: 'cover', s, left: h.length }); // 蓋了哪張不寫進事件，別人看不到
  } else if (a.a === 'play') {
    const k = a.k; if (!o.play || !o.play.includes(k)) return false;
    h.splice(h.indexOf(k), 1); st.played[s]++;
    const su = suit(k), r = rank(k), row = st.rows[su];
    st.rows[su] = row ? [Math.min(row[0], r), Math.max(row[1], r)] : [7, 7];
    emit(st, { t: 'play', s, k, left: h.length });
  } else return false;
  st.step++;
  if (st.hands.every(x => !x.length)) { finish(st); return true; }
  st.turn = (st.turn + 1) % N;
  return true;
}
export const points = ks => ks.reduce((a, k) => a + rank(k), 0);
function finish(st) {
  st.phase = 'over'; st.pts = st.covers.map(points);
  st.order = ranking(st); st.winner = st.order[0];
  const w = st.order[0]; st.kings = st.order.filter(i => st.pts[i] === st.pts[w] && st.covers[i].length === st.covers[w].length);
  emit(st, { t: 'over', s: st.winner });
}
/** 名次：蓋牌點數少的在前；一樣多就比蓋的張數少 */
export function ranking(st) {
  const pts = st.covers.map(points);
  return [...Array(N).keys()].sort((a, b) => pts[a] - pts[b] || st.covers[a].length - st.covers[b].length || a - b);
}

/** 給某個座位看的畫面：只看得到自己的手牌，結束時才攤牌 */
export function viewFor(st, i) {
  return {
    gid: st.gid, step: st.step, phase: st.phase, n: N, you: i, cfg: st.cfg, first: st.first,
    seats: st.seats.map(s => ({ uid: s.uid || null, name: s.name, z: s.z, ai: !!s.ai, off: !!s.off, auto: s.auto || 0 })),
    cnt: st.hands.map(h => h.length), hand: st.hands[i] ? [...st.hands[i]] : [], rows: st.rows.map(r => (r ? [...r] : null)),
    turn: st.turn, opt: options(st, i), ev: st.ev.slice(), evn: st.evn, cov: st.covers.map(c => c.length),
    mycov: st.covers[i] ? [...st.covers[i]] : [], winner: st.winner, order: st.order, kings: st.kings || [],
    covers: st.phase === 'over' ? st.covers.map(c => [...c]) : null, pts: st.phase === 'over' ? [...st.pts] : null,
  };
}
