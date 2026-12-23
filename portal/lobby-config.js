// 後台設定的大廳遊戲排序與隱藏（存在 config/lobby，JSON 字串：{ order: [代號…], hidden: [代號…] }）
// 規則：照 order 的順序排；隱藏的不顯示；之後新加、還沒排過的遊戲放最前面（照 games.js 的順序），新遊戲才看得到
export function arrange(all, raw) {
  let c = null; try { c = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { c = null; }
  if (!c || typeof c !== 'object') return all.slice();
  const hid = new Set(Array.isArray(c.hidden) ? c.hidden : []), ord = Array.isArray(c.order) ? c.order : [];
  const rank = g => { const i = ord.indexOf(g.id); return i < 0 ? -1000 + all.indexOf(g) : i; };
  return all.filter(g => !hid.has(g.id)).sort((a, b) => rank(a) - rank(b));
}
/** 後台用：全部遊戲（含隱藏的）照目前設定排好，附上 hidden 旗標 */
export function arrangeAll(all, raw) {
  let c = null; try { c = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { c = null; }
  const hid = new Set(c && Array.isArray(c.hidden) ? c.hidden : []);
  const shown = arrange(all, raw), rest = all.filter(g => !shown.includes(g)), ord = c && Array.isArray(c.order) ? c.order : [];
  rest.sort((a, b) => (ord.indexOf(a.id) + 1 || 999) - (ord.indexOf(b.id) + 1 || 999));
  return [...shown, ...rest].map(g => ({ g, hidden: hid.has(g.id) }));
}
