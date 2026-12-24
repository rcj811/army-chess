// 多人遊戲共用的座位規則：不夠的位子電腦補、斷線由電腦接手、朋友中途進房可以接電腦的位子
const NAMES = ['電腦阿財', '電腦小美', '電腦志明', '電腦春嬌', '電腦土豆', '電腦阿珠'];
export const LV = [['easy', '簡單'], ['normal', '普通'], ['hard', '困難']];
export function fillSeats(cfg, seats, max) {
  seats = seats.slice(0, max); const n = Math.min(max, Math.max(2, seats.length, cfg.size || 2)), used = new Set(seats.map(s => s.name));
  while (seats.length < n) { const name = NAMES.find(x => !used.has(x)) || '電腦'; used.add(name); seats.push({ ai: true, name, level: cfg.level || 'normal' }); }
  return seats;
}
/** 再來一局：斷線的換成電腦；人數改由目前的座位決定 */
export const reseat = st => { const used = new Set(st.seats.map(s => s.name)); return st.seats.map(s => { if (!s.off && !s.kicked) return s; const name = NAMES.find(x => !used.has(x)) || '電腦'; used.add(name); return { ai: true, name, level: st.cfg.level || 'normal' }; }); };
export const takeSeat = (st, m) => { const s = st.seats.find(x => x.ai); if (!s) return false; Object.assign(s, { uid: m.uid, name: m.name, z: m.z, off: false }); delete s.ai; delete s.level; return true; };
/** 累計分數：同一個人延續，換人就歸零 */
export const carry = (prev, seats, key) => seats.map(s => { const j = prev ? prev.seats.findIndex(x => (s.uid ? x.uid === s.uid : x.ai && x.name === s.name)) : -1; return j < 0 ? 0 : prev[key][j]; });
export const limit = cfg => (cfg.timer ? cfg.timer * 1000 : 0);
export const TIMER = (label, list) => ({ k: 'timer', label, opts: list.map(n => [n, n ? `${n} 秒` : '不限']) });
export const SIZE = (a, b) => ({ k: 'size', label: '幾個人玩', opts: Array.from({ length: b - a + 1 }, (_, i) => [a + i, `${a + i} 人`]) });
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const stateOf = (v, i, busy = '思考中…') => { const s = v.seats[i]; return s.gone ? '電腦代打' : s.off ? '重新連線中…' : v.phase === 'play' && v.turn === i ? (i === v.you ? '該你了' : busy) : ''; };
