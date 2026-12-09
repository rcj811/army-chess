// 電腦思考放在背景執行緒，畫面才不會卡
import { search } from './ai.js';
self.onmessage = e => {
  const { id, board, turn, level, seen, time } = e.data;
  const cnt = seen && !Array.isArray(seen) ? seen : Object.fromEntries((seen || []).map(k => [k, 1]));
  const m = search(board, turn, level, { time, avoid: p => cnt[p.h1 + ':' + p.h2] || 0 });
  self.postMessage({ id, move: m && { from: m.from, to: m.to, score: m.score, depth: m.depth } });
};
