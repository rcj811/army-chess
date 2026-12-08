// 電腦思考放在背景執行緒，畫面動畫才不會卡住
import { aiAction } from './ai.js';
self.onmessage = e => {
  const { id, view, seat, level } = e.data;
  let action = null, error = null;
  try { action = aiAction(view, seat, level); } catch (err) { error = String(err && err.message || err); }
  self.postMessage({ id, action, error });
};
