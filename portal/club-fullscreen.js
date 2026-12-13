// 遊戲畫面能全螢幕就全螢幕（網頁、App 都一樣）。
// 瀏覽器規定要玩家先點一下畫面或按鍵才能全螢幕，所以在第一次點擊／按鍵時自動切換；
// 玩家自己按 Esc 或滑掉退出全螢幕後，這次就不再強迫（下次進遊戲才會再自動切）。
// iPhone 的 Safari 不支援網頁全螢幕，會自動略過。
let started = false;
export function autoFullscreen() {
  if (started || typeof document === 'undefined') return; started = true;
  const d = document, el = d.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!req || navigator.webdriver) return;                         // 不支援，或是自動化測試
  const isFull = () => !!(d.fullscreenElement || d.webkitFullscreenElement);
  const already = () => matchMedia('(display-mode: fullscreen)').matches;   // App／安裝版已經是全螢幕
  let gaveUp = false, wasFull = false;
  const go = e => {
    if (gaveUp || isFull() || already()) return;
    if (e && e.type === 'keydown' && (e.key === 'Escape' || e.key === 'F11')) return;
    try { const p = req.call(el, { navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch { /* 瀏覽器不允許 */ }
  };
  // 用「點完」的事件，避免拖曳方塊、棋子到一半畫面突然變大
  for (const ev of ['click', 'touchend', 'keydown']) addEventListener(ev, go, { capture: true, passive: true });
  const changed = () => { if (isFull()) wasFull = true; else if (wasFull) gaveUp = true; };
  d.addEventListener('fullscreenchange', changed); d.addEventListener('webkitfullscreenchange', changed);
}
