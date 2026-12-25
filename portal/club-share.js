// 遊戲玩完跳出「邀朋友一起來玩」分享卡（所有遊戲共用）
// 樣式照 docs/design/DESIGN.md 的紙卡：奶油色底、金框、紅色膠囊標籤。
// 會用在各遊戲頁，所以色碼直接寫在這裡，不依賴遊戲頁的 CSS 變數。
import { GAME_NAMES } from './club-track.js';

const LOBBY = 'https://rcj-boardgame-club.web.app/';
const OFF_KEY = 'club_share_off';      // 這個分頁按過兩次關閉：不再自己跳出來
let shown = 0, lastRound = 0, closes = 0, timer = 0, el = null;

// Lucide 線條圖示
const ICON = {
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" x2="12" y1="2" y2="15"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"/>',
};
const svg = (k, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

const CSS = `
.csh{position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147482000;width:min(440px,calc(100vw - 24px));
 font-family:"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif;color:#2a1d12;background:linear-gradient(135deg,#fff8e6,#f3e2b8);
 border:3px solid #e0a21e;border-radius:18px;padding:16px 16px 12px;box-shadow:0 6px 0 rgba(0,0,0,.25),0 10px 30px rgba(0,0,0,.45);text-align:left;line-height:1.5}
.csh::before{content:"邀朋友";position:absolute;top:-12px;left:16px;background:#c8322b;color:#fff;font-weight:900;font-size:12px;letter-spacing:.2em;padding:2px 12px;border-radius:999px}
.csh[hidden]{display:none}
.csh-in{animation:cshUp .35s cubic-bezier(.2,.9,.3,1.2)}
@keyframes cshUp{from{transform:translate(-50%,40px);opacity:0}}
@keyframes cshUp2{from{transform:translateY(40px);opacity:0}}
@media (prefers-reduced-motion:reduce){.csh-in{animation:none}}
.csh h4{margin:0 40px 4px 0;font-size:16px;font-weight:900}
.csh p{margin:0 0 12px;font-size:14px;color:#7a6a55}
.csh-row{display:flex;gap:8px;flex-wrap:wrap}
.csh button,.csh a{font:inherit;font-size:14px;font-weight:800;min-height:44px;border:0;border-radius:10px;padding:0 14px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;color:#fff;box-sizing:border-box}
.csh .csh-main{flex:1 1 100%;border-radius:999px;font-size:16px;font-weight:900;color:#2a1d12;background:linear-gradient(180deg,#ffe27a,#e0a21e);box-shadow:0 4px 0 #8a5a00}
.csh .csh-main:active{transform:translateY(3px);box-shadow:0 1px 0 #8a5a00}
.csh-row.sns{display:grid;grid-template-columns:repeat(3,1fr);margin-top:8px}
.csh .csh-line{background:#06C755;box-shadow:0 3px 0 #04913e}
.csh .csh-fb{background:#1877F2;box-shadow:0 3px 0 #0f55b3}
.csh .csh-th{background:#101010;box-shadow:0 3px 0 #000}
.csh .csh-xx{background:#101010;box-shadow:0 3px 0 #000}
.csh .csh-ig{background:linear-gradient(45deg,#f58529,#dd2a7b 50%,#8134af);box-shadow:0 3px 0 #6a1f8f}
.csh .csh-copy{background:#2a1d12;box-shadow:0 3px 0 rgba(0,0,0,.35)}
.csh .csh-x{position:absolute;top:6px;right:6px;width:44px;height:44px;padding:0;background:transparent;color:#7a6a55;box-shadow:none}
.csh button:focus-visible,.csh a:focus-visible{outline:3px solid #c8322b;outline-offset:2px}
.csh .csh-xx{min-width:44px}
@media (max-width:420px){.csh-row.sns svg{display:none}.csh-row.sns>*{padding:0 6px}}
/* 會蓋到遊戲按鈕時：縮成右上角的小按鈕，點了才展開 */
.csh.mini{left:auto;right:calc(12px + env(safe-area-inset-right));top:calc(12px + env(safe-area-inset-top));bottom:auto;transform:none;width:auto;padding:0;border:0;background:none;box-shadow:none}
.csh.mini::before,.csh.mini>*:not(.csh-pill){display:none!important}
.csh .csh-pill{display:none}
.csh.mini .csh-pill{display:inline-flex;min-height:44px;border-radius:999px;padding:0 16px;font-size:15px;font-weight:900;color:#2a1d12;background:linear-gradient(180deg,#ffe27a,#e0a21e);box-shadow:0 4px 0 #8a5a00,0 6px 18px rgba(0,0,0,.4);border:2px solid #fff6d6}
.csh.mini.csh-in{animation:cshPop .5s cubic-bezier(.2,.9,.3,1.4)}
@keyframes cshPop{from{transform:scale(.4);opacity:0}}
.csh.top{top:calc(12px + env(safe-area-inset-top));bottom:auto}
/* 手機橫放：一行的精簡版，不要蓋住遊戲結果 */
@media (max-height:500px){
 .csh{left:0;right:0;margin:0 auto;transform:none;width:fit-content;max-width:calc(100vw - 24px);display:flex;align-items:center;gap:10px;padding:8px 52px 8px 14px;bottom:calc(8px + env(safe-area-inset-bottom))}
 .csh-in{animation-name:cshUp2}
 .csh::before{display:none}
 .csh h4{margin:0;font-size:14px;white-space:nowrap}
 .csh p{display:none}
 .csh-row{flex-wrap:nowrap}
 .csh-row.sns{display:flex;margin-top:0;gap:6px}
 .csh .csh-main{flex:0 0 auto;font-size:14px;padding:0 16px}
 .csh-row.sns>*{flex:0 0 auto;padding:0 10px}
 .csh-row.sns svg{display:none}
 .csh h4{max-width:30vw;overflow:hidden;text-overflow:ellipsis}
 .csh .csh-row.sns>*{font-size:13px}
}
@media (max-height:500px) and (max-width:960px){
 .csh h4{display:none}
 .csh .csh-x{top:50%;transform:translateY(-50%)}
}
`;

// 分享出去的網址：朋友點開先到大廳登入，登入後直接進這款遊戲
function shareUrl() {
  const lobby = new URL(LOBBY);
  const next = location.origin === lobby.origin ? location.pathname : location.origin + '/';
  const u = new URL(LOBBY);
  u.searchParams.set('next', next);
  u.searchParams.set('from', 'share');
  u.searchParams.set('openExternalBrowser', '1');   // 從 LINE 點開時直接改用手機瀏覽器（才能登入）
  return u.toString();
}
const LV = { easy: '簡單', beginner: '入門', normal: '普通', medium: '普通', hard: '困難', expert: '高手', master: '大師', pro: '高手' };
const lvName = l => (l == null || l === '' ? '' : LV[String(l).toLowerCase()] || String(l));
function headline(g, info = {}) {
  const name = GAME_NAMES[g] || '桌遊';
  if (info.mode === 'watch') return `我在桌遊俱樂部看電腦對戰「${name}」，好精彩！`;
  const lv = lvName(info.level);
  const vs = info.mode === 'online' ? '朋友' : '電腦' + (lv ? `（${lv}）` : '');
  if (info.draw) return `我在「${name}」跟${vs}打成平手！`;
  if (info.won === true || info.champion === true) return `我在「${name}」贏了${vs}！🎉`;
  if (info.won === false && info.mode !== 'watch') return `我在「${name}」輸給${vs}了，誰來幫我報仇？😤`;
  return `我在桌遊俱樂部玩「${name}」，超好玩！`;
}
export function shareText(g, info) {
  return `${headline(g, info)}\n桌遊俱樂部有大富翁、陸軍棋、麻將、象棋、賓果…免費線上玩，可以跟電腦或朋友對戰，一起來玩👇`;
}

// ===== IG 戰績圖：1080×1350（IG 貼文直式比例），畫在 canvas 上 =====
const COVER = { army: 'army-chess', monopoly: 'monopoly', watermelon: 'watermelon', xiangqi: 'xiangqi', banqi: 'banqi', gomoku: 'gomoku', blocks: 'blocks', armor: 'armor-alley', bingo: 'bingo', mahjong: 'mahjong', wild: 'wild', sevens: 'sevens', bigtwo: 'bigtwo', doudizhu: 'doudizhu', spot: 'spot', four: 'four', sketch: 'sketch', smugglers: 'smugglers', chess: 'chess', fleet: 'fleet', ab: 'ab', liar: 'liar', tiles: 'tiles', reversi: 'reversi', redten: 'redten', marbles: 'marbles', dice: 'dice', bridge: 'bridge' };
function loadImg(src) { return new Promise(r => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => r(i); i.onerror = () => r(null); i.src = src; setTimeout(() => r(null), 4000); }); }
function stats(info) {
  const out = [];
  if (info.level && info.mode !== 'online') out.push(['難度', lvName(info.level)]);
  if (info.mode === 'online') out.push(['對手', '線上朋友']);
  if (info.result && /[：:]/.test(info.result)) out.push(['比分', info.result]);
  if (info.pts != null) out.push(['得分', String(info.pts)]);
  if (info.score != null) out.push(['分數', String(info.score)]);
  if (info.kills != null) out.push(['擊毀', info.kills + ' 個']);
  if (info.moves) out.push(['手數', info.moves + ' 手']);
  if (info.secs) out.push(['時間', `${Math.floor(info.secs / 60)} 分 ${info.secs % 60} 秒`]);
  return out.slice(0, 3);
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
export async function makeCard(g, info = {}) {
  const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), F = '"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif';
  try { await document.fonts.load(`900 40px "Noto Sans TC"`); } catch { /* 用系統字 */ }
  // 牌桌綠絨布
  let gr = c.createRadialGradient(W / 2, H * .35, 60, W / 2, H / 2, H * .8); gr.addColorStop(0, '#1d7a52'); gr.addColorStop(1, '#0a3424');
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  c.globalAlpha = .06; c.fillStyle = '#fff'; for (let i = 0; i < 2400; i++) c.fillRect(Math.random() * W, Math.random() * H, 2, 2); c.globalAlpha = 1;
  // 木框招牌
  gr = c.createLinearGradient(0, 70, 0, 250); gr.addColorStop(0, '#7a4a22'); gr.addColorStop(1, '#3b200d');
  c.fillStyle = gr; rr(c, 90, 70, W - 180, 190, 30); c.fill();
  c.fillStyle = '#1c0904'; rr(c, 115, 95, W - 230, 140, 18); c.fill();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = '#ff9a00'; c.shadowBlur = 30; c.fillStyle = '#fff6d6'; c.font = `900 84px ${F}`; c.fillText('桌遊俱樂部', W / 2, 168); c.shadowBlur = 0;
  for (let i = 0; i < 22; i++) { const x = 110 + i * ((W - 220) / 21); for (const y of [82, 248]) { c.fillStyle = i % 2 ? '#ffe9a0' : '#ffb84a'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); } }
  // 遊戲封面（拿不到就畫骰子）
  const here = location.origin === new URL(LOBBY).origin || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const img = COVER[g] ? await loadImg((here ? location.origin + '/' : LOBBY) + 'img/' + COVER[g] + '.webp?d=' + new Date().toISOString().slice(0, 10)) : null;
  c.save(); rr(c, 140, 310, W - 280, 470, 26); c.clip();
  if (img) { const k = Math.max((W - 280) / img.width, 470 / img.height); c.drawImage(img, W / 2 - img.width * k / 2, 545 - img.height * k / 2, img.width * k, img.height * k); }
  else { c.fillStyle = '#0f4a33'; c.fillRect(140, 310, W - 280, 470); c.font = `200px ${F}`; c.fillText('🎲', W / 2, 545); }
  c.restore();
  c.lineWidth = 10; c.strokeStyle = '#e0a21e'; rr(c, 140, 310, W - 280, 470, 26); c.stroke();
  // 紙卡：戰績
  c.fillStyle = '#fbf4e2'; rr(c, 110, 820, W - 220, 400, 30); c.fill(); c.lineWidth = 8; c.strokeStyle = '#e0a21e'; c.stroke();
  c.fillStyle = '#c8322b'; rr(c, 150, 798, 210, 48, 24); c.fill(); c.fillStyle = '#fff'; c.font = `900 26px ${F}`; c.fillText('今 日 戰 績', 255, 823);
  const name = GAME_NAMES[g] || '桌遊';
  const res = info.draw ? '平手' : (info.won === true || info.champion === true) ? '勝利！' : info.won === false ? '惜敗' : '完成一局';
  c.fillStyle = '#2a1d12'; c.font = `900 60px ${F}`; c.fillText(name, W / 2, 900);
  c.fillStyle = (info.won === true || info.champion === true) ? '#c8322b' : '#5a3417'; c.font = `900 120px ${F}`; c.fillText(res, W / 2, 1010);
  const st = stats(info);
  st.forEach(([k, v], i) => {
    const x = W / 2 + (i - (st.length - 1) / 2) * 280;
    c.fillStyle = '#7a6a55'; c.font = `700 28px ${F}`; c.fillText(k, x, 1105);
    c.fillStyle = '#2a1d12'; c.font = `900 40px ${F}`; c.fillText(v.length > 9 ? v.slice(0, 9) : v, x, 1155);
  });
  // 網址
  c.fillStyle = '#ffcf4a'; c.font = `900 40px ${F}`; c.fillText('免費線上玩 👉 rcj-boardgame-club.web.app', W / 2, 1282);
  return new Promise(r => cv.toBlob(r, 'image/png'));
}
async function shareCard(g, info, text, url) {
  const blob = await makeCard(g, info);
  const file = new File([blob], `桌遊俱樂部-${GAME_NAMES[g] || '戰績'}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: '桌遊俱樂部戰績', text: text + '\n' + url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  // 電腦或不支援分享圖片：直接下載，再自己上傳到 IG
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// 分享卡有沒有蓋到畫面上「看得到、點得到」的按鈕（例如遊戲結果的「再來一局」）
function blocksButtons() {
  const r = el.getBoundingClientRect();
  const prev = el.style.visibility; el.style.visibility = 'hidden';
  try {
    for (const e of document.querySelectorAll('button,a[href],[role=button],input,select,textarea')) {
      if (el.contains(e)) continue;
      const q = e.getBoundingClientRect();
      if (q.width < 4 || q.height < 4 || q.bottom <= r.top || q.top >= r.bottom || q.right <= r.left || q.left >= r.right) continue;
      const x = Math.min(Math.max((q.left + q.right) / 2, r.left + 1), r.right - 1), y = Math.min(Math.max((q.top + q.bottom) / 2, r.top + 1), r.bottom - 1);
      const top = document.elementFromPoint(x, y);
      if (top && (top === e || e.contains(top))) return true;   // 真的在最上層、玩家點得到
    }
    return false;
  } finally { el.style.visibility = prev; }
}

function build(g, info) {
  if (!document.getElementById('cshcss')) { const s = document.createElement('style'); s.id = 'cshcss'; s.textContent = CSS; document.head.appendChild(s); }
  if (!el) { el = document.createElement('div'); el.className = 'csh'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '分享給朋友'); document.body.appendChild(el); }
  if (!el.isConnected) document.body.appendChild(el);
  const text = shareText(g, info), url = shareUrl();
  const native = !!navigator.share;
  el.innerHTML = `<h4>${headline(g, info).replace(/[<>&]/g, '')}</h4>
    <p>好玩嗎？把桌遊俱樂部分享給朋友，下次一起開一桌！</p>
    ${native ? `<div class="csh-row"><button class="csh-main" data-a="native">${svg('share')}分享給朋友</button></div>` : ''}
    <div class="csh-row sns">
      <a class="csh-line" data-a="line" href="https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}" target="_blank" rel="noopener">LINE</a>
      <a class="csh-fb" data-a="fb" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}" target="_blank" rel="noopener">Facebook</a>
      <a class="csh-th" data-a="threads" href="https://www.threads.net/intent/post?text=${encodeURIComponent(text + '\n' + url)}" target="_blank" rel="noopener">Threads</a>
      <a class="csh-xx" data-a="x" href="https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}" target="_blank" rel="noopener">X</a>
      <button class="csh-ig" data-a="ig">${svg('image', 16)}<span>IG 戰績圖</span></button>
      <button class="csh-copy" data-a="copy">${svg('link', 16)}<span>複製連結</span></button>
    </div>
    <button class="csh-x" data-a="close" aria-label="關閉">${svg('x', 20)}</button>
    <button class="csh-pill" data-a="expand">${svg('share', 18)}分享戰績</button>`;
  el.onclick = async e => {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const a = b.dataset.a;
    if (a === 'expand') { el.classList.remove('mini'); el.classList.add('top'); return; }
    if (a === 'close') { hideShare(); closes++; if (closes >= 2) { try { sessionStorage.setItem(OFF_KEY, '1'); } catch { /* 無痕 */ } } return; }
    if (a === 'native') { try { await navigator.share({ title: '桌遊俱樂部', text, url }); } catch { /* 取消分享 */ } return; }
    if (a === 'ig') { const sp = b.querySelector('span'); sp.textContent = '製作中…'; try { await shareCard(g, info, text, url); sp.textContent = 'IG 戰績圖'; } catch (err) { console.warn(err); sp.textContent = '做不出來'; } return; }
    if (a === 'copy') {
      const all = text + '\n' + url;
      let ok = false;
      try { await navigator.clipboard.writeText(all); ok = true; } catch {
        try { const t = document.createElement('textarea'); t.value = all; t.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch { /* 不支援 */ }
      }
      const sp = b.querySelector('span'); if (sp) { sp.textContent = ok ? '已複製！' : '複製失敗'; b.firstElementChild.outerHTML = svg(ok ? 'check' : 'link', 16); setTimeout(() => { if (sp.isConnected) sp.textContent = '複製連結'; }, 2000); }
    }
  };
  el.classList.remove('mini', 'top');
  el.hidden = false;
  if (blocksButtons()) el.classList.add('mini');
  el.classList.remove('csh-in'); void el.offsetWidth; el.classList.add('csh-in');
  shown = Date.now();
  watchNewGame();
}
// 開始下一局就自動收起分享卡：記下結算畫面上有哪些按鈕（例如「再來一局」），
// 只要其中有按鈕不見了（結算畫面關掉＝新的一局開始，連線房間由房主開局也一樣）就收起來
function btnLabels() {
  const s = new Set();
  for (const e of document.querySelectorAll('button,a[href],[role=button]')) {
    if (el.contains(e) || e.closest('.iab')) continue;
    const q = e.getBoundingClientRect();
    if (q.width < 4 || q.height < 4 || getComputedStyle(e).visibility === 'hidden') continue;
    const t = (e.textContent || e.getAttribute('aria-label') || '').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
    if (t) s.add(t);
  }
  return s;
}
let watch = 0;
function watchNewGame() {
  clearInterval(watch);
  const base = btnLabels();
  watch = setInterval(() => {
    if (!el || el.hidden) { clearInterval(watch); return; }
    const now = btnLabels();
    for (const t of base) if (!now.has(t)) { hideShare(); return; }
  }, 600);
}
// 遊戲結束後跳出分享卡（稍等一下，先讓玩家看到結果）
export function offerShare(g, info = {}, delay = 1600) {
  if (typeof document === 'undefined' || navigator.webdriver && !window.__shareTest) return;
  try { if (sessionStorage.getItem(OFF_KEY) === '1') return; } catch { /* 無痕 */ }
  clearTimeout(timer);
  timer = setTimeout(() => { try { build(g, info); } catch (e) { console.warn(e); } }, delay);
}
// 一回合結束（麻將、變色大戰、賓果）：有贏或整場結束才跳，而且 4 分鐘內最多一次
export function offerShareRound(g, info = {}) {
  if (!(info.won || info.champion !== undefined)) return;
  if (Date.now() - lastRound < 4 * 60000) return;
  lastRound = Date.now(); offerShare(g, info);
}
export function hideShare() { clearTimeout(timer); clearInterval(watch); if (el) el.hidden = true; }
