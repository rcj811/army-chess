// 電腦思考放在背景執行緒，畫面才不會卡
import { search } from './ai.js';
import { other } from './rules.js';
self.onmessage = e => {
  const { id, board, turn, level, seen, time } = e.data;
  const seenSet = new Set(seen || []);
  const m = search(board, turn, level, { time, avoid: b => seenSet.has(b.join('') + other(turn)) });
  self.postMessage({ id, move: m && { from: m.from, to: m.to, score: m.score, depth: m.depth } });
};
