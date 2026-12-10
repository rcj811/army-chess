// 每張牌的說明（滑過或點一下牌時顯示）
import { SKIP, REV, D2, WILD, W4, col, val, pts, COLORS, cardName } from './cards.js';
export function info(k, cfg, n) {
  const v = val(k), c = COLORS[col(k)]; let d;
  if (k === WILD) d = '什麼時候都能出，出完指定下一個顏色。';
  else if (k === W4) d = `指定顏色，下一家摸 4 張並停一次。${cfg.chal ? '手上還有檯面顏色的牌時出，可能被質疑。' : ''}${cfg.stack ? '可以疊在加二、加四上。' : ''}`;
  else if (v === SKIP) d = n === 2 ? '對手停一次，你再出一張。' : '下一家停一次。';
  else if (v === REV) d = n === 2 ? '兩個人玩時等於跳過，你再出一張。' : '出牌方向反過來。';
  else if (v === D2) d = `下一家摸 2 張並停一次。${cfg.stack ? '被加二時可以拿來疊，丟給下一家。' : ''}`;
  else if (v === 7 && cfg.seven) d = '出了要選一個人，跟他交換全部手牌。';
  else if (v === 0 && cfg.seven) d = '出了以後，所有人的手牌往出牌方向傳一家。';
  else d = `可以接${c}色或任何 ${v}。`;
  if (cfg.jump && k < WILD) d += '檯面出現一模一樣的牌時可以搶出。';
  return { name: cardName(k), desc: d, pts: pts(k) };
}
