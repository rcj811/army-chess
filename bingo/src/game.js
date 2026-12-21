// 賓果規則（純邏輯）：75 顆球、5×5 卡片、中間免費格，最先連成一條線的人贏
export const MAX_CARDS = 4, PRICE = 50, START = 1000, MIN_N = 2, MAX_N = 20;
export const LETTERS = 'BINGO', letter = n => LETTERS[Math.floor((n - 1) / 15)];
export const GAPS = { slow: 7000, normal: 5000, fast: 3200 };
export const DEFAULT_CFG = { n: 4, gap: 'normal' };
// 12 條線：5 橫、5 直、2 斜
export const LINES = [...Array(5).keys()].flatMap(i => [[0, 1, 2, 3, 4].map(k => i * 5 + k), [0, 1, 2, 3, 4].map(k => k * 5 + i)]).concat([[0, 6, 12, 18, 24], [4, 8, 12, 16, 20]]);

const mix = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// 真亂數（球的順序用，別人猜不到）
export const rnd = n => { const m = Math.floor(4294967296 / n) * n, u = new Uint32Array(1); do crypto.getRandomValues(u); while (u[0] >= m); return u[0] % n; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 卡片只傳編號，每台裝置用同一個種子算出同一張卡，網路上不用傳 25 個數字
const memo = new Map();
export function card(seed, no) {
  const key = seed + ':' + no; if (memo.has(key)) return memo.get(key);
  const r = mix((Math.imul(seed, 2654435761) ^ Math.imul(no + 1, 1597334677)) | 0), out = Array(25);
  for (let c = 0; c < 5; c++) { const pool = Array.from({ length: 15 }, (_, i) => c * 15 + i + 1); for (let y = 0; y < 5; y++) out[y * 5 + c] = pool.splice(Math.floor(r() * pool.length), 1)[0]; }
  out[12] = 0; if (memo.size > 3000) memo.clear(); memo.set(key, out); return out;
}
export const fullLines = (cd, hit) => LINES.filter(l => l.every(i => !cd[i] || hit.has(cd[i])));
// 離連線最近還差幾個，以及差哪些號碼（只列差 1 個的）
export function near(cd, hit) { let best = 5; const want = new Set(); for (const l of LINES) { const m = l.filter(i => cd[i] && !hit.has(cd[i])); best = Math.min(best, m.length); if (m.length === 1) want.add(cd[m[0]]); } return { best, want }; }

const AIS = ['珍奶', '雞排', '糖葫蘆', '烤玉米', '剉冰', '魷魚', '地瓜球', '煎餃', '霜淇淋', '西瓜汁', '熱狗', '甜甜圈', '章魚燒', '蔥油餅', '車輪餅', '爆米花', '滷味', '木瓜牛奶', '臭豆腐', '肉圓'];
export const FOODS = ['🥤', '🍗', '🍡', '🌽', '🍧', '🦑', '🍠', '🥟', '🍦', '🍉', '🌭', '🍩', '🐙', '🥞', '🥮', '🍿', '🍢', '🥛', '🍲', '🍘'];

export function newGame(cfg) { return { gid: rnd(1e9).toString(36), rev: 0, cfg: { ...DEFAULT_CFG, ...cfg }, round: 0, nid: 1, seats: [], bank: {}, kick: {}, fill: false, phase: 'end', deck: [], k: 0, win: [] }; }
export const humans = st => st.seats.filter(s => !s.ai);
export const pot = st => st.seats.reduce((t, s) => t + s.cards.length, 0) * PRICE;
export function newRound(st) {
  st.round++; st.phase = 'buy'; st.seed = rnd(2 ** 31); st.deck = shuffle(Array.from({ length: 75 }, (_, i) => i + 1)); st.k = 0; st.win = []; st.go = false;
  for (const s of [...st.seats]) if (!s.ai && (s.off || s.out)) drop(st, s);
  for (const s of st.seats) { s.cards = []; s.ready = false; s.wait = false; if (s.coins < PRICE * MAX_CARDS) { s.coins = PRICE * MAX_CARDS; s.aid = true; } else s.aid = false; }
  fit(st);
}
export function drop(st, s) { if (!s.ai) st.bank[s.uid] = s.coins + (st.phase === 'buy' ? s.cards.length * PRICE : 0); st.seats = st.seats.filter(x => x !== s); }
// 電腦的數量跟著人數設定走：太多就請走，開了「電腦補位」就補滿
export function fit(st) {
  if (st.phase !== 'buy') return false; let ch = false;
  while (st.seats.length > st.cfg.n || (!st.fill && st.seats.some(s => s.ai))) { const i = st.seats.findLastIndex(s => s.ai); if (i < 0) break; st.seats.splice(i, 1); ch = true; }
  while (st.fill && st.seats.length < st.cfg.n) { const used = new Set(st.seats.map(s => s.av)), free = AIS.map((_, i) => i).filter(i => !used.has(i)), av = free[rnd(free.length)]; st.seats.push({ id: st.nid++, ai: true, name: '電腦' + AIS[av], av, coins: START, cards: [], wins: 0, ready: false }); ch = true; }
  return ch;
}
export function addHuman(st, uid, name) {
  if (st.kick[uid] || humans(st).length >= st.cfg.n) return false;
  const used = new Set(st.seats.map(s => s.av)), free = AIS.map((_, i) => i).filter(i => !used.has(i)), wait = st.phase !== 'buy';
  if (!wait && st.seats.length >= st.cfg.n) st.seats.splice(st.seats.findLastIndex(s => s.ai), 1);
  st.seats.push({ id: st.nid++, uid, name, av: free.length ? free[rnd(free.length)] : rnd(AIS.length), coins: st.bank[uid] ?? START, cards: [], wins: 0, ready: wait, wait }); return true;
}
export function buy(st, s, nos) {
  if (st.phase !== 'buy' || s.cards.length || !Array.isArray(nos) || !nos.length || nos.length > MAX_CARDS || new Set(nos).size !== nos.length) return false;
  if (!nos.every(n => Number.isInteger(n) && Math.floor(n / 1000) === s.id) || s.coins < nos.length * PRICE) return false;
  const all = new Set(st.seats.flatMap(x => x.cards).map(n => card(st.seed, n).join())); // 全場每一張都不一樣
  for (const n of nos) { const k = card(st.seed, n).join(); if (all.has(k)) return false; all.add(k); }
  s.cards = [...nos]; s.ready = false; s.coins -= nos.length * PRICE; return true;
}
export function unbuy(st, s) { if (st.phase !== 'buy' || !s.cards.length) return false; s.coins += s.cards.length * PRICE; s.cards = []; s.ready = false; return true; }
export function aiBuy(st, s) { const a = shuffle([...Array(40).keys()]).slice(0, 1 + rnd(MAX_CARDS)); while (a.length * PRICE > s.coins) a.pop(); return buy(st, s, a.map(i => s.id * 1000 + i)) && (s.ready = true); }
// 買好卡要按「準備好了」，全部按好才開始（買了卡才斷線的人不用等）
export function ready(st, s) { if (st.phase === 'buy' ? !s.cards.length : st.phase !== 'end') return false; s.ready = true; return true; }
export const allReady = st => st.phase === 'buy' && st.seats.length >= MIN_N && st.seats.every(s => s.cards.length && (s.ready || s.off));
export const canStart = st => allReady(st) && (st.go || st.seats.length >= st.cfg.n);
export function draw(st) {
  if (st.phase !== 'play') return; st.k++; const hit = new Set(st.deck.slice(0, st.k));
  for (const s of st.seats) s.cards.forEach((n, c) => { const l = fullLines(card(st.seed, n), hit); if (l.length) st.win.push({ s: s.id, c, l }); });
  if (!st.win.length) return;
  const w = [...new Set(st.win.map(x => x.s))].map(id => st.seats.find(s => s.id === id)), p = pot(st), each = Math.floor(p / w.length);
  w.forEach((s, i) => { s.coins += each + (i ? 0 : p - each * w.length); s.wins++; }); st.phase = 'end'; st.prize = each;
  for (const s of st.seats) s.ready = !!(s.ai || s.wait);
}
// 給大家看的內容：還沒搖出來的球不能給任何人看
export function pub(st) { const { deck, bank, ...r } = st; return { ...r, balls: deck.slice(0, st.k) }; }
