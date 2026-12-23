// 電腦的所有思考（叫牌、出牌、給玩家的建議）。在背景執行緒跑，畫面不會停住
import * as now from './bid.js';
import * as old from './old.js';
import { decide } from './play.js';
export const sys = v => (v.sys >= 2 ? now : old); // 這副牌用哪一版的叫牌含意
export function think(q) { if (q.op !== 'bid') return decide(q); const m = sys(q), b = m.choose(q.hand, q.A, q.dealer, { level: q.level, vul: q.vul }); return m.legal(q.A, q.dealer, b) ? b : 'P'; }
