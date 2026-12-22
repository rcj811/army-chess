// 找不同：出題（純邏輯，可在 node 測試）
// 每關隨機挑主題、隨機擺物件，再挑出 N 個「一眼看得出來」的不同處：
//   remove 整個物件不見、swap 換成另一個長得完全不同的物件、color 顏色整個反轉（只挑鮮豔的物件）、
//   size 變大 1.6 倍或縮成一半、add 空地多出一個物件。
// 不同處都只改在右邊（直式時在下面）那張圖，但兩張圖都可以點。
import { THEMES, W, H } from './scenes.js';
import { META } from './meta.js';

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const diffCount = level => (level <= 2 ? 5 : level <= 4 ? 6 : 7);
export const levelTime = level => Math.max(60, 100 - 5 * (level - 1));
export const MIN_DIFF_SIZE = 60;   // 一般不同處的物件至少這麼大（畫面寬的 7.5%）
export const hardCount = level => (level <= 2 ? 2 : 3);   // 每關 2～3 個比較難找的
const SMALL = [40, 54];             // 難找的點用小物件（畫面寬的 5～7%），改動一樣是整個物件
const SEP = 118;                    // 不同處彼此至少隔這麼遠，圈圈才不會疊在一起
const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
// 兩個物件看起來夠不一樣：一個鮮豔一個不鮮豔，或主色差 70 度以上
export const distinct = (a, b) => a !== b && META[a] && META[b] && (META[a][1] !== META[b][1] || hueGap(META[a][2], META[b][2]) >= 70);

const overlaps = (o, list, pad = 0.92, skip = -1) => list.some((p, i) => i !== skip && Math.hypot(p.x - o.x, p.y - o.y) < ((p.s + o.s) / 2) * pad);
const inside = o => o.x - o.s / 2 >= 4 && o.x + o.s / 2 <= W - 4 && o.y - o.s / 2 >= 4 && o.y + o.s / 2 <= H - 4;
// 在區域裡隨機挑一個中心點
function spot(z, s, r) {
  const x = z.x + r() * z.w;
  const y = z.base != null ? z.base - s / 2 + 2 : z.y + r() * z.h;
  return { x, y };
}

export function generate(level = 1, seed = Date.now(), avoidTheme = null) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
  const pool = THEMES.filter(t => t.id !== avoidTheme);
  const theme = pick(pool), n = diffCount(level);
  const extra = Math.min(6, level - 1);   // 越後面物件越多
  for (let attempt = 0; attempt < 40; attempt++) {
    const objs = [], used = new Set();
    theme.zones.forEach((z, zi) => {
      const want = z.n + (zi === theme.zones.length - 1 || z.n >= 5 ? Math.round(extra * (z.n / 10)) : 0);
      for (let k = 0, tries = 0; k < want && tries < 400; tries++) {
        const s = Math.round(z.min + r() * (z.max - z.min));
        const p = spot(z, s, r), o = { ...p, s, zi };
        if (!inside(o) || overlaps(o, objs)) continue;
        const fresh = z.pool.filter(e => !used.has(e));
        o.e = pick(fresh.length ? fresh : z.pool); used.add(o.e);
        objs.push(o); k++;
      }
    });
    // 小物件：散在各區，專門給「難找的點」用
    const nSmall = 4 + Math.min(3, Math.floor(level / 3));
    for (let k = 0, tries = 0; k < nSmall && tries < 600; tries++) {
      const zi = Math.floor(r() * theme.zones.length), z = theme.zones[zi];
      const s = Math.round(SMALL[0] + r() * (SMALL[1] - SMALL[0]));
      const p = spot(z, s, r), o = { ...p, s, zi, small: true };
      if (!inside(o) || overlaps(o, objs, 1.0)) continue;
      const fresh = z.pool.filter(e => !used.has(e));
      o.e = pick(fresh.length ? fresh : z.pool); used.add(o.e);
      objs.push(o); k++;
    }
    const res = makeDiffs(objs, theme, n, r, used, hardCount(level));
    if (res) return { theme: theme.id, name: theme.name, level, seed, left: objs.map(clean), right: res.right, diffs: res.diffs };
  }
  throw new Error('出題失敗');
}
const clean = o => ({ e: o.e, x: +o.x.toFixed(1), y: +o.y.toFixed(1), s: o.s, hue: !!o.hue });
// 難找的點也一定是整個物件的改動（不見／換掉／變色），只是物件比較小、換的東西顏色相近

function makeDiffs(objs, theme, n, r, used, hardN = 0) {
  const right = objs.map(o => ({ ...o })), diffs = [];
  const far = (x, y) => diffs.every(d => Math.hypot(d.x - x, d.y - y) >= SEP);
  const cand = objs.map((o, i) => i).filter(i => objs[i].s >= MIN_DIFF_SIZE).sort(() => r() - 0.5);
  const count = {}, maxSame = Math.ceil(n / 2);
  const typeOrder = () => {
    const w = [['remove', 3], ['swap', 3], ['color', 2.2], ['size', 1.6], ['add', 1.8]].filter(([t]) => (count[t] || 0) < maxSame);
    const out = []; let ws = w.slice();
    while (ws.length) { const tot = ws.reduce((a, b) => a + b[1], 0); let x = r() * tot; const k = ws.findIndex(q => (x -= q[1]) < 0); out.push(ws[k < 0 ? 0 : k][0]); ws.splice(k < 0 ? 0 : k, 1); }
    return out;
  };
  const tryType = (t, i) => {
    const o = objs[i];
    if (t === 'remove') { right[i] = null; return { type: t, x: o.x, y: o.y, r: o.s * 0.62 }; }
    if (t === 'color') { if (!META[o.e] || !META[o.e][1]) return null; right[i] = { ...o, hue: true }; return { type: t, x: o.x, y: o.y, r: o.s * 0.62 }; }
    if (t === 'swap') {
      const z = theme.zones[o.zi];
      const opts = z.pool.filter(e => !used.has(e) && distinct(o.e, e));
      const all = opts.length ? opts : z.pool.filter(e => distinct(o.e, e) && !objs.some(p => p.e === e));
      if (!all.length) return null;
      const e = all[Math.floor(r() * all.length)]; used.add(e); right[i] = { ...o, e };
      return { type: t, x: o.x, y: o.y, r: o.s * 0.62 };
    }
    if (t === 'size') {
      const others = right.filter((p, k) => p && k !== i);
      const big = { ...o, s: Math.round(o.s * 1.6) };
      if (objs[i].zi != null && theme.zones[o.zi].base != null) big.y = theme.zones[o.zi].base - big.s / 2 + 2;
      if (inside(big) && !overlaps(big, others, 0.86)) { right[i] = big; return { type: t, x: big.x, y: (big.y + o.y) / 2, r: big.s * 0.6 }; }
      const small = { ...o, s: Math.round(o.s * 0.5) };
      if (small.s < 34) return null;
      if (theme.zones[o.zi].base != null) small.y = theme.zones[o.zi].base - small.s / 2 + 2;
      right[i] = small; return { type: t, x: o.x, y: (o.y + small.y) / 2, r: o.s * 0.62 };
    }
    return null;
  };
  // 難找的點：小物件整個不見、換成顏色很像但形狀不同的東西、或顏色反轉
  const smalls = objs.map((o, i) => i).filter(i => objs[i].small).sort(() => r() - 0.5);
  for (const i of smalls) {
    if (diffs.length >= hardN) break;
    const o = objs[i]; if (!far(o.x, o.y)) continue;
    const ord = ['swap', 'remove', 'color'].sort(() => r() - 0.5);
    for (const t of ord) {
      let d = null;
      if (t === 'remove') { right[i] = null; d = { type: t }; }
      else if (t === 'color' && META[o.e] && META[o.e][1]) { right[i] = { ...o, hue: true }; d = { type: t }; }
      else if (t === 'swap') {
        const z = theme.zones[o.zi], opts = z.pool.filter(e => e !== o.e && !used.has(e) && META[e]);
        const alike = opts.filter(e => META[e][1] === META[o.e][1] && hueGap(META[e][2], META[o.e][2]) < 50);
        const list = alike.length ? alike : opts;
        if (list.length) { const e = list[Math.floor(r() * list.length)]; used.add(e); right[i] = { ...o, e }; d = { type: t }; }
      }
      if (d) { Object.assign(d, { x: o.x, y: o.y, r: o.s * 0.62, i, hard: true }); diffs.push(d); count[t] = (count[t] || 0) + 1; break; }
    }
  }
  if (diffs.length < hardN) return null;
  // 一般的點：先做「改現有物件」的，最後補「多一個」
  for (const i of cand) {
    if (diffs.length >= n) break;
    const o = objs[i]; if (!far(o.x, o.y)) continue;
    for (const t of typeOrder()) {
      if (t === 'add') continue;
      const d = tryType(t, i);
      if (d) { d.i = i; diffs.push(d); count[t] = (count[t] || 0) + 1; break; }
    }
  }
  // 「多一個」：在空地放一個新物件（不跟任何東西重疊，也離別的不同處夠遠）
  const addOne = () => {
    for (let k = 0; k < 300; k++) {
      const zi = Math.floor(r() * theme.zones.length), z = theme.zones[zi];
      const s = Math.max(MIN_DIFF_SIZE + 4, Math.round(z.min + r() * (z.max - z.min)));
      const p = spot(z, s, r), o = { ...p, s, zi };
      const all = [...objs, ...right.filter(Boolean)];
      if (!inside(o) || overlaps(o, all, 1.0) || !far(o.x, o.y)) continue;
      const fresh = z.pool.filter(e => !used.has(e));
      o.e = (fresh.length ? fresh : z.pool)[Math.floor(r() * (fresh.length || z.pool.length))]; used.add(o.e);
      right.push(o); diffs.push({ type: 'add', x: o.x, y: o.y, r: s * 0.62, i: -1 }); count.add = (count.add || 0) + 1;
      return true;
    }
    return false;
  };
  // 至少一個「多一個」讓題型有變化；不夠的也用它補
  if (diffs.length >= n && !count.add && n >= 5 && r() < 0.7 && !diffs[diffs.length - 1].hard) { const d = diffs.pop(); right[d.i] = { ...objs[d.i] }; count[d.type]--; }
  while (diffs.length < n) if (!addOne()) return null;
  diffs.forEach(d => { d.r = Math.max(42, Math.min(80, d.r)); d.x = +d.x.toFixed(1); d.y = +d.y.toFixed(1); delete d.i; });
  return { right: right.filter(Boolean).map(clean), diffs };
}

// 點的位置 (x,y)（畫面座標）有沒有中某個還沒找到的不同處；回傳索引或 -1
export function hitTest(diffs, found, x, y, slack = 0) {
  let best = -1, bd = Infinity;
  diffs.forEach((d, i) => { if (found[i]) return; const dist = Math.hypot(d.x - x, d.y - y); if (dist <= d.r + slack && dist < bd) { bd = dist; best = i; } });
  return best;
}
