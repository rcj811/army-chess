// 高手的推演：依公開資訊隨機猜大家的手牌，每個選擇都往下模擬到有人出完，挑平均結果最好的
import { act, whyNot } from './game.js';
import { deck, isWild, col, val, pts, shuffle, W4, D2, SKIP, REV } from './cards.js';

function guess(v) {
  const rest = deck(), rm = k => { const i = rest.indexOf(k); if (i >= 0) rest.splice(i, 1); };
  v.hand.forEach(rm); v.seen.forEach(rm); shuffle(rest);
  const hands = v.cnt.map((n, i) => {
    if (i === v.you) return v.hand.slice(); const h = [], bad = v.void[i];
    for (let j = rest.length - 1; j >= 0 && h.length < n; j--) if (isWild(rest[j]) ? Math.random() < 0.8 : !bad.includes(col(rest[j])) || Math.random() < 0.15) h.push(rest.splice(j, 1)[0]);
    while (h.length < n && rest.length) h.push(rest.pop()); return h;
  });
  const b = v.bluffer == null ? null : { s: v.bluffer, c: v.bluffColor, had: hands[v.bluffer].some(k => col(k) === v.bluffColor) && Math.random() < 0.42 };
  return { cfg: { ...v.cfg, goal: 0 }, n: v.n, step: v.step, evn: 0, ev: [], rev: 0, score: v.cnt.map(() => 0), stat: v.cnt.map(() => ({ win: 0, caught: 0, drew: 0 })), deck: rest, pile: v.seen.slice(), hands, color: v.color, turn: v.turn, dir: v.dir, phase: 'play', pend: v.pend, drawn: v.drawn, called: v.called.map(() => true), risk: null, bluff: b, idle: 0, void: v.cnt.map(() => []), ready: [], first: 0 };
}
// 模擬時用的快速出牌法
function quick(st) {
  const s = st.turn, h = st.hands[s], t = st.pile[st.pile.length - 1], c = { top: t, color: st.color, pend: st.pend, stack: st.cfg.stack, drawn: st.drawn }, step = st.step;
  const cc = [0, 0, 0, 0]; for (const k of h) if (!isWild(k)) cc[col(k)]++;
  const nx = st.hands[(s + st.dir + st.n) % st.n].length; let b = -1, bs = -99;
  for (const k of h) { if (whyNot(c, k)) continue; const x = val(k), hit = x === D2 || k === W4 || x === SKIP || x === REV; const q = (isWild(k) ? (nx <= 2 ? 0 : -6) : cc[col(k)] + pts(k) * 0.05) + (hit ? (nx <= 2 ? 6 : 0.4) : 0) + Math.random(); if (q > bs) { bs = q; b = k; } }
  if (b < 0) return { a: st.pend ? 'take' : st.drawn != null ? 'pass' : 'draw', step };
  let m = 0; for (let i = 1; i < 4; i++) if (cc[i] > cc[m]) m = i;
  let to = -1; if (st.cfg.seven && val(b) === 7) st.hands.forEach((q, i) => { if (i !== s && (to < 0 || q.length < st.hands[to].length)) to = i; });
  return { a: 'play', k: b, c: m, to, step, call: true };
}
const copy = g => ({ ...g, ev: [], score: g.score.slice(), stat: g.stat.map(x => ({ ...x })), deck: g.deck.slice(), pile: g.pile.slice(), hands: g.hands.map(h => h.slice()), called: g.called.slice(), void: g.void.map(() => []), bluff: g.bluff && { ...g.bluff } });
/** 回傳最好的動作；list 是候選動作，prior 是直覺分數（模擬次數有限，拿來當參考） */
export function think(v, list, prior = [], ms = think.ms) {
  if (list.length < 2) return list[0];
  const sc = list.map(() => 0); let r = 0; const t0 = performance.now();
  while (r < 400 && (r < 12 || performance.now() - t0 < ms)) {
    const g = guess(v); r++;
    for (let i = 0; i < list.length; i++) {
      const st = copy(g);
      if (!act(st, v.you, { ...list[i], call: true, step: st.step })) { sc[i] -= 9; continue; }
      let c = 0; while (st.phase === 'play' && c++ < 120) { st.ev.length = 0; if (!act(st, st.turn, quick(st))) break; }
      if (st.result) sc[i] += st.result.w === v.you ? 1 + Math.min(150, st.result.gain) / 600 : -Math.min(150, st.result.sum[v.you]) / 900;
    }
  }
  for (let i = 0; i < list.length; i++) sc[i] = sc[i] / r + (prior[i] || 0) * think.w; let b = 0; for (let i = 1; i < list.length; i++) if (sc[i] > sc[b]) b = i; think.n = r; return list[b];
}

think.ms = 35; think.w = 0.04;
