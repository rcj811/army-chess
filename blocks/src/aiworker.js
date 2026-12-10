// 電腦在背景執行緒思考，畫面才不會卡
import { replay } from './rules.js';
import { chooseMove } from './ai.js';
self.onmessage = e => {
  const { id, np, n, moves, level, time } = e.data;
  let move = null;
  try { move = chooseMove(replay(np, moves, n), level, time); } catch (err) { console.error(err); }
  self.postMessage({ id, move });
};
