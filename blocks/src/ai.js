// 方塊領地：電腦玩家
// 評分參考 GitHub christian-oudard/blokus 的機器人（先放大塊 → 往中央搶地 → 邊的利用率），
// 再加上「自己能長出去的角」與「堵住對手的角」。大師會再往下想對手的最佳回應。
import { PIECES, ORIENTS, genMoves, clone, play, dec, cellsOf } from './rules.js';

export const LEVELS = {
  easy: { name: '簡單' },
  normal: { name: '普通' },
  hard: { name: '困難' },
  master: { name: '大師' },
};

function countAnchors(g, c) {
  const n = g.n, b = g.board;
  if (g.done[c]) return 0;
  if (g.placed[c] === 0) { const [x, y] = g.starts[c - 1]; return b[y * n + x] ? 0 : 3; }
  let k = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x; if (b[i]) continue;
    if ((x > 0 && b[i - 1] === c) || (x < n - 1 && b[i + 1] === c) || (y > 0 && b[i - n] === c) || (y < n - 1 && b[i + n] === c)) continue;
    if ((x > 0 && y > 0 && b[i - n - 1] === c) || (x < n - 1 && y > 0 && b[i - n + 1] === c) || (x > 0 && y < n - 1 && b[i + n - 1] === c) || (x < n - 1 && y < n - 1 && b[i + n + 1] === c)) k++;
  }
  return k;
}
// 一步棋的分數（從 c 的角度）；base = 下之前每個顏色的角數
function evalMove(g, c, from, to, base, w) {
  const [p] = dec(from), size = PIECES[p].size, n = g.n, b = g.board, cells = cellsOf(g, from, to);
  const ctr = (n - 1) / 2, early = g.placed[c] < (g.np === 2 ? 6 : 8);
  let far = 0, edge = 0;
  for (const i of cells) {
    const x = i % n, y = (i / n) | 0;
    far = Math.max(far, -Math.max(Math.abs(x - ctr), Math.abs(y - ctr)));
    // 邊的利用率：貼著棋盤邊、對手的塊，邊就沒浪費
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= n || Y >= n) { edge++; continue; }
      const v = b[Y * n + X]; if (v && v !== c) edge++;
    }
  }
  for (const i of cells) b[i] = c;
  const placed = g.placed[c]; g.placed[c]++;
  let mine = countAnchors(g, c) - base[c], block = 0;
  for (let o = 1; o <= g.np; o++) if (o !== c) block += base[o] - countAnchors(g, o);
  g.placed[c] = placed;
  for (const i of cells) b[i] = 0;
  // 先下大塊：剩越少回合，大塊越要趕快放
  const big = size * (w.size + (g.placed[c] > 10 ? 2 : 0));
  return big + (early ? -far * w.center : 0) + mine * w.mine + block * w.block + edge * w.edge;
}
const W = {
  normal: { size: 10, center: 2, mine: 1.2, block: 0.6, edge: 0.2 },
  hard: { size: 10, center: 3, mine: 2.2, block: 2.2, edge: 0.5 },
};
function baseAnchors(g) { const a = [0]; for (let c = 1; c <= g.np; c++) a.push(countAnchors(g, c)); return a; }
function ranked(g, c, w, moves) {
  const base = baseAnchors(g);
  return moves.map(m => ({ m, s: evalMove(g, c, m[0], m[1], base, w) })).sort((a, b) => b.s - a.s);
}

export function chooseMove(g, level = 'normal', time = 1500) {
  const c = g.turn, moves = genMoves(g, c);
  if (!moves.length) return null;
  if (level === 'easy') {
    // 大致挑大的，但很隨性
    let tot = 0; const ws = moves.map(m => { const s = PIECES[dec(m[0])[0]].size; const v = s * s; tot += v; return v; });
    let r = Math.random() * tot; for (let i = 0; i < moves.length; i++) { r -= ws[i]; if (r <= 0) return moves[i]; }
    return moves[moves.length - 1];
  }
  if (level === 'normal') {
    const r = ranked(g, c, W.normal, moves);
    const top = r.filter(x => x.s >= r[0].s - 12).slice(0, 6);
    return top[(Math.random() * top.length) | 0].m;
  }
  const r = ranked(g, c, W.hard, moves);
  if (level === 'hard' || r.length === 1) {
    const top = r.filter(x => x.s >= r[0].s - 0.5);
    return top[(Math.random() * top.length) | 0].m;
  }
  // 大師：前幾名再往下想一步——下一個對手最好的回應會讓我損失多少
  const t0 = Date.now(), K = Math.min(r.length, g.np === 2 ? 10 : 6);
  let best = r[0].m, bestV = -Infinity;
  for (let i = 0; i < K; i++) {
    if (i > 2 && Date.now() - t0 > time) break;
    const h = clone(g); h.board = g.board.slice();
    play(h, r[i].m[0], r[i].m[1]);
    let v = r[i].s;
    if (!h.over && h.turn !== c) {
      const o = h.turn;
      let om = genMoves(h, o);
      // 對手只看幾個大塊招式（太多會想太久）
      om = om.map(m => [m, PIECES[dec(m[0])[0]].size]).sort((a, b) => b[1] - a[1]).slice(0, g.np === 2 ? 220 : 120).map(x => x[0]);
      if (om.length) {
        const rr = ranked(h, o, W.hard, om);
        // 對手最好的那步把我的角堵掉多少
        const ob = rr[0].m, hb = baseAnchors(h)[c];
        const cells = cellsOf(h, ob[0], ob[1]); for (const q of cells) h.board[q] = o;
        const after = countAnchors(h, c);
        for (const q of cells) h.board[q] = 0;
        v -= 0.3 * rr[0].s + 2.5 * (hb - after);
      }
    }
    v += Math.random() * 0.01;
    if (v > bestV) { bestV = v; best = r[i].m; }
  }
  return best;
}
export { ORIENTS };
