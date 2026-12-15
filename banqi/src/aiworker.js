// 電腦思考放在背景執行緒，畫面才不會卡
import { search } from './ai.js';
self.onmessage = e => {
  const { id, board, pool, col, level, time, last, quiet } = e.data;
  const m = search(board, pool, col, level, { time, last, quiet });
  self.postMessage({ id, move: m && { from: m.from, to: m.to, score: m.score } });
};
