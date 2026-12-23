// 合約橋牌計分。c {lv,st,dbl,vul}，made＝實際拿到的墩；回傳莊家方得分
export function score(c, made) {
  const need = c.lv + 6, o = made - need, V = c.vul; if (o < 0) { const d = -o; if (c.dbl === 1) return -d * (V ? 100 : 50); let p = 0; for (let k = 1; k <= d; k++) p += V ? (k === 1 ? 200 : 300) : k === 1 ? 100 : k < 4 ? 200 : 300; return -p * c.dbl / 2; }
  const per = c.st < 2 ? 20 : 30, base = (c.lv * per + (c.st === 4 ? 10 : 0)) * c.dbl; let s = base + (base >= 100 ? (V ? 500 : 300) : 50); if (c.lv === 6) s += V ? 750 : 500; if (c.lv === 7) s += V ? 1500 : 1000; if (c.dbl > 1) s += 25 * c.dbl; return s + o * (c.dbl === 1 ? per : c.dbl * (V ? 100 : 50));
}
