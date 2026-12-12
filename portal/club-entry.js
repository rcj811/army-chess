// 只能從桌遊俱樂部大廳進遊戲。
// 不是從大廳點進來（網址沒有 #club=）、或沒有登入，就送回大廳登入；
// 登入後大廳會自動把人帶回原本要去的地方（房間邀請連結的房號、密碼也會保留）。
// 同一個分頁裡重新整理不受影響（從大廳進來過會記在這個分頁）。
export const LOBBY = 'https://rcj-boardgame-club.web.app/';
export const sameSite = () => location.origin === new URL(LOBBY).origin || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

// 大廳網址，帶上 ?next=原本要去的地方
export function lobbyUrl() {
  const keep = location.hash.replace(/^#/, '').split('&').filter(s => s && !s.startsWith('club=')).join('&');
  const here = (sameSite() ? location.pathname + location.search : location.origin + location.pathname + location.search) + (keep ? '#' + keep : '');
  const q = new URLSearchParams();
  q.set('next', here);
  if (new URLSearchParams(location.search).get('net') === 'local') q.set('net', 'local');
  return (sameSite() ? '/' : LOBBY) + '?' + q.toString();
}
let leaving = false;
export function toLobby() {
  if (leaving) return; leaving = true;
  // 先蓋住畫面，避免還沒跳轉前看到遊戲
  try {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:#0a3424;color:#ffe9a8;font:700 18px system-ui,"Noto Sans TC",sans-serif;text-align:center;padding:20px';
    el.textContent = '🎲 請先到桌遊俱樂部登入，正在帶你過去…';
    (document.body || document.documentElement).appendChild(el);
  } catch { /* 畫面還沒準備好 */ }
  location.replace(lobbyUrl());
}
// 檢查是不是從大廳進來的；不是就回大廳（回傳 false）
let entry;
export function checkEntry() {
  if (entry !== undefined) return entry;
  return (entry = check());
}
function check() {
  // 本機測試（localhost＋?net=local）不擋，加 &gate=1 才檢查；正式網站一律檢查
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    const q = new URLSearchParams(location.search);
    if (location.pathname === '/' || (q.get('net') === 'local' && !q.has('gate'))) return true;
  }
  if (location.hash === '#auto' || location.hash === '#admin') return true;   // 自動測試用的電腦對打、陸軍棋管理後台
  const key = 'club_entry:' + location.pathname;
  try {
    if (/(?:^#|&)club=/.test(location.hash)) { sessionStorage.setItem(key, '1'); return true; }
    if (sessionStorage.getItem(key) === '1') return true;
  } catch { return true; }   // 瀏覽器不讓用分頁暫存：放行，不要卡住
  toLobby();
  return false;
}
