// 大廳：朋友從「找不同」分享出來的連結（?ref=分享人&sid=分享代號）進來，登入後幫分享人加一張道具券。
// 每位朋友對同一個分享人只算一次；同一次分享（同一個 sid）最多算 3 位。規則由資料庫規則把關（database.rules.json 的 spotref）。
const KEY = 'club_ref';
const okId = s => typeof s === 'string' && /^[\w-]{4,128}$/.test(s);

// 一載入就把參數收起來（登入要跳視窗，網址也要清乾淨）
export function captureRef() {
  try {
    const q = new URLSearchParams(location.search), ref = q.get('ref'), sid = q.get('sid');
    if (okId(ref) && /^[A-Za-z0-9]{6,16}$/.test(sid || '')) localStorage.setItem(KEY, JSON.stringify({ ref, sid, t: Date.now() }));
    if (q.has('ref') || q.has('sid') || q.get('from') === 'spot') {
      ['ref', 'sid', 'from'].forEach(k => q.delete(k));
      history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '') + location.hash);
    }
  } catch { /* 無法存取 */ }
}

// 登入後呼叫：回傳要顯示給朋友看的訊息（沒有就回傳空字串）
export async function processRef(io, user) {
  let r = null;
  try { r = JSON.parse(localStorage.getItem(KEY) || 'null'); localStorage.removeItem(KEY); } catch { return ''; }
  if (!r || !io || !user || !okId(r.ref) || Date.now() - r.t > 7 * 864e5) return '';
  if (r.ref === user.uid) return '';
  const base = `spotref/${r.ref}`;
  for (const k of ['0', '1', '2']) {
    try {
      // 本機測試的假資料庫沒有規則，自己先檢查
      if (io.local) {
        if (await io.get(`${base}/f/${user.uid}`)) return '';
        if (await io.get(`${base}/s/${r.sid}/${k}`)) continue;
      }
      await io.update(base, { [`f/${user.uid}`]: { s: r.sid, k, t: io.local ? Date.now() : { '.sv': 'timestamp' } }, [`s/${r.sid}/${k}`]: user.uid });
      return '🎁 你幫朋友拿到 1 張「找不同」道具券！你也一起來玩吧';
    } catch { /* 這個位置被用了，或已經幫這位朋友加過 → 試下一個 */ }
  }
  return '';
}
