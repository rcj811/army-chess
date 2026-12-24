// 電腦思考放在背景執行緒，畫面才不會卡
import { think } from './ai.js';
self.onmessage = e => { const { id, board, turn, rule, level, time } = e.data; self.postMessage({ id, move: think(Int8Array.from(board), turn, rule, level, time) }); };
