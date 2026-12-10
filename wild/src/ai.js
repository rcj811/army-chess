// 電腦對手：只看自己看得到的資訊（viewFor 的內容），不偷看別人的牌
import { SKIP, REV, D2, W4, isWild, col, val, pts, COPIES } from './cards.js';
import { think } from './think.js';
export const LEVELS = { easy: '輕鬆', normal: '普通', hard: '高手' };
// 喊「最後一張」的機率、抓人的機率、搶出的機率
export const TRAIT = { easy: { call: 0.72, catch: 0.3, jump: 0.35 }, normal: { call: 0.9, catch: 0.6, jump: 0.65 }, hard: { call: 0.98, catch: 0.9, jump: 0.95 } };
const pick = a => a[Math.floor(Math.random() * a.length)];
const nx = (v, d = 1) => (((v.you + v.dir * d) % v.n) + v.n) % v.n;

export function bestColor(v, hand, level) {
  const c = [0, 0, 0, 0]; for (const k of hand) if (!isWild(k)) c[col(k)] += 1 + (val(k) >= 10 ? 0.35 : 0) + pts(k) / 60;
  if (level === 'hard') { const t = v.cnt[nx(v)]; for (const x of v.void[nx(v)]) c[x] += t <= 3 ? 1.6 : 0.5; }
  const m = Math.max(...c); return m ? c.indexOf(m) : Math.floor(Math.random() * 4);
}
function swapTo(v) { let b = -1; v.cnt.forEach((n, i) => { if (i !== v.you && (b < 0 || n < v.cnt[b])) b = i; }); return b; }

function value(v, k, level) {
  const h = v.hand.slice(); h.splice(h.indexOf(k), 1); if (!h.length) return 999;
  const n1 = v.cnt[nx(v)], hard = level === 'hard', danger = Math.min(...v.cnt.filter((_, i) => i !== v.you));
  let s = 0; const c = isWild(k) ? bestColor(v, h, level) : col(k);
  // 出完之後還接得下去的牌越多越好
  s += h.filter(x => !isWild(x) && col(x) === c).length * 1.1;
  if (!isWild(k)) s += h.filter(x => !isWild(x) && val(x) === val(k)).length * 0.5;
  // 變色牌留到後面；快被別人贏了就別留高分牌
  if (isWild(k)) s -= danger <= 2 ? 1 : 5 + (k === W4 ? 1 : 0); else s += pts(k) * (danger <= 2 ? 0.14 : 0.05);
  // 下一家快贏了：擋他
  const hit = val(k) === D2 || k === W4 || val(k) === SKIP || (val(k) === REV);
  if (hit) s += n1 <= 2 ? 7 : n1 <= 4 ? 2 : 0.4;
  if (v.n === 2 && (val(k) === SKIP || val(k) === REV)) s += 2.5; // 兩人時等於再出一張
  if (hard) {
    if (val(k) === REV && v.n > 2) { const p = v.cnt[nx(v, -1)]; s += p <= 2 ? -8 : n1 <= 2 ? 2 : 0; }
    if (v.void[nx(v)].includes(c)) s += n1 <= 3 ? 4 : 1; else if (n1 <= 2 && !hit) s -= 1.2;
    if (!isWild(k)) { const out = v.seen.filter(x => !isWild(x) && col(x) === c).length + h.filter(x => !isWild(x) && col(x) === c).length; s += out * 0.06; } // 這個顏色別人剩越少越安全
    if (h.length === 1) s += isWild(h[0]) ? 8 : col(h[0]) === c ? 3 : 0;
  }
  if (v.cfg.seven) {
    if (val(k) === 7) { const m = Math.min(...v.cnt.filter((_, i) => i !== v.you)); s += (h.length - m) * 2.2; }
    if (val(k) === 0) { const p = v.cnt[nx(v, -1)]; s += (h.length - p) * 2; }
  }
  return s;
}
// 對方出加四時手上有同色牌的機率（用他手牌張數粗估）
function bluffOdds(v) {
  const b = v.bluffer, c = v.bluffColor, n = v.cnt[b]; if (v.void[b].includes(c)) return 0.08;
  let out = 0, all = 0; for (let k = 0; k < 54; k++) { const r = COPIES(k) - v.seen.filter(x => x === k).length - v.hand.filter(x => x === k).length; all += r; if (col(k) === c) out += r; }
  const has = 1 - (1 - out / Math.max(1, all)) ** n; return has * 0.42; // 有同色牌的人多半會先出同色
}
export function aiAct(v, level = 'normal') {
  const o = v.opt, step = v.step, T = TRAIT[level] || TRAIT.normal; if (!o) return null;
  const go = k => { const h = v.hand.slice(); h.splice(h.indexOf(k), 1); return { a: 'play', k, step, ...(isWild(k) ? { c: level === 'easy' && Math.random() < 0.5 ? Math.floor(Math.random() * 4) : bestColor(v, h, level) } : {}), ...(v.cfg.seven && val(k) === 7 && h.length ? { to: level === 'easy' ? pick(v.seats.map((_, i) => i).filter(i => i !== v.you)) : swapTo(v) } : {}), ...(h.length === 1 && Math.random() < T.call ? { call: true } : {}) }; };
  if (level === 'hard' && (o.take || (o.play && o.play.length))) { // 高手：把合理的選擇都推演一遍
    const l = [], honest = v.cfg.chal && !o.take && o.play.length > 1 && v.hand.some(k => !isWild(k) && col(k) === v.color); for (const k of o.play) { if (honest && k === W4) continue; const h = v.hand.slice(); h.splice(h.indexOf(k), 1); const base = { a: 'play', k, step }; if (isWild(k)) { const cs = [0, 1, 2, 3].filter(c => h.some(x => col(x) === c)); for (const c of cs.length ? cs : [bestColor(v, h, level)]) l.push({ ...base, c }); } else if (v.cfg.seven && val(k) === 7) l.push({ ...base, to: swapTo(v) }); else l.push(base); }
    if (o.take) l.push({ a: 'take', step }); if (o.chal) l.push({ a: 'chal', step }); if (o.pass) l.push({ a: 'pass', step });
    const b = think(v, l, l.map(a => (a.a === 'play' ? Math.min(20, value(v, a.k, level)) : o.take ? 0 : -4))); return b.a === 'play' && v.hand.length === 2 && Math.random() < T.call ? { ...b, call: true } : b;
  }
  if (o.take) {
    if (o.play.length) return go(o.play.includes(W4) && o.play.length > 1 ? o.play.find(k => k !== W4) : o.play[0]);
    if (o.chal && level !== 'easy' && bluffOdds(v) > (level === 'hard' ? 0.34 : 0.39)) return { a: 'chal', step };
    if (o.chal && level === 'easy' && Math.random() < 0.15) return { a: 'chal', step };
    return { a: 'take', step };
  }
  let l = o.play || []; if (!l.length) return o.pass ? { a: 'pass', step } : o.draw ? { a: 'draw', step } : null;
  // 有同色牌就不硬出加四（會被質疑）
  if (v.cfg.chal && l.length > 1 && v.hand.some(k => !isWild(k) && col(k) === v.color) && Math.random() < (level === 'hard' ? 0.93 : 0.8)) l = l.filter(k => k !== W4);
  if (level === 'easy') { const p = l.filter(k => !isWild(k)); return go(pick(p.length && Math.random() < 0.6 ? p : l)); }
  const r = l.map(k => [value(v, k, level) + (level === 'normal' ? Math.random() * 7 : 0), k]).sort((a, b) => b[0] - a[0]);
  return go(r[0][1]);
}
