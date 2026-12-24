import { GAMES } from './games.js';
import { arrange } from '../../portal/lobby-config.js';
import { randomName, isRude } from '../src/guest.js';
const $ = id => document.getElementById(id);
const LOCAL = new URLSearchParams(location.search).get('net') === 'local';
const load = () => { try { return JSON.parse(localStorage.getItem('club_nick') || 'null'); } catch { return null; } };
let nick = load(); if (!nick || isRude(nick)) nick = randomName();
const keep = () => { try { localStorage.setItem('club_nick', JSON.stringify(nick)); } catch { /* private mode */ } };
keep(); $('nick').value = nick;
const MSG = $('nickMsg').textContent;
function setNick() {
  const v = $('nick').value.trim();
  if (isRude(v)) { $('nickMsg').textContent = 'Let’s keep it friendly. Try another name.'; $('nickForm').classList.add('bad'); return false; }
  $('nickForm').classList.remove('bad'); $('nickMsg').textContent = MSG;
  if (v) { nick = v; keep(); }
  return true;
}
$('nick').oninput = setNick;
$('nick').onblur = () => { if (!$('nick').value.trim() || isRude($('nick').value)) { $('nick').value = nick; setNick(); } };
$('nickForm').onsubmit = e => { e.preventDefault(); $('nick').blur(); };
$('dice').onclick = () => { $('nick').value = randomName(); setNick(); };

// 把暱稱帶進遊戲（# 後面不會傳到伺服器）
const pass = () => '#club=' + btoa(unescape(encodeURIComponent(JSON.stringify({ n: nick })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const url = (id, room) => { const q = new URLSearchParams(); if (LOCAL) q.set('net', 'local'); if (room) q.set('room', room); const s = q.toString(); return `/${id}/${s ? '?' + s : ''}${pass()}`; };

// 順序和隱藏由後台決定：先用上次記得的排，再到資料庫看有沒有改
let order = null; try { order = localStorage.getItem('pk_lobby'); } catch { /* private mode */ }
function cabinets() {
$('arcade').innerHTML = arrange(GAMES, order).map((g, i) => `<article class="cab c${i + 1}" style="--g:${g.color}">
  <h2>${g.name}</h2>
  <a class="screen" data-g="${g.id}" href="/${g.id}/" tabindex="-1" aria-hidden="true"><img src="/img/${g.id}.webp" alt="${g.alt}" width="880" height="540" ${i ? 'loading="lazy"' : ''}></a>
  <div class="panel"><i class="stick" aria-hidden="true"></i><i class="btns" aria-hidden="true"></i><a class="play" data-g="${g.id}" href="/${g.id}/">Play ${g.name}</a></div>
  <div class="body"><p>${g.line}</p><p class="meta"><span>${g.players}</span><span>${g.time}</span></p></div>
</article>`).join('');
document.querySelectorAll('[data-g]').forEach(a => { a.onclick = e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); location.href = url(a.dataset.g); }; });
}
cabinets();
async function freshOrder() {
  let v; if (LOCAL) v = (JSON.parse(localStorage.getItem('club_fakedb') || '{}').config || {}).lobby;
  else { const cfg = await (await fetch('/__/firebase/init.json')).json(), r = await fetch(`${cfg.databaseURL}/config/lobby.json`); if (!r.ok) return; v = await r.json(); }
  const now = typeof v === 'string' ? v : null; if (now === order) return;
  order = now; try { if (now) localStorage.setItem('pk_lobby', now); else localStorage.removeItem('pk_lobby'); } catch { /* private mode */ } cabinets();
}
freshOrder().catch(() => { /* the default order is fine */ });

$('codeGame').innerHTML = GAMES.map(g => `<option value="${g.id}">${g.name}</option>`).join('');
$('codeForm').onsubmit = e => {
  e.preventDefault(); const c = $('code').value.trim();
  if (!/^\d{6}$/.test(c)) { $('codeMsg').textContent = 'Room codes have 6 digits.'; $('code').focus(); return; }
  location.href = url($('codeGame').value, c);
};
$('share').onclick = async () => {
  const u = 'https://plankade.web.app/', text = 'Free party games in your browser. No sign-up, no download.';
  if (navigator.share) { try { await navigator.share({ title: 'Plankade', text, url: u }); } catch { /* cancelled */ } return; }
  try { await navigator.clipboard.writeText(u); $('share').textContent = 'Link copied'; } catch { $('share').textContent = u; }
  setTimeout(() => { $('share').textContent = 'Share Plankade'; }, 2500);
};
// 上次的房間還在：最上面給一顆「回到遊戲」
function liveGame() {
  let v = null; try { v = JSON.parse(localStorage.getItem('pk_live') || 'null'); } catch { /* private mode */ }
  const g = v && Date.now() - v.t < 30 * 60000 && GAMES.find(x => x.id === v.g), el = $('live'); el.hidden = !g; if (!g) return;
  el.innerHTML = `<p><b>Your ${g.name} game is still on.</b> Room ${String(v.c).replace(/\D/g, '')}, seat saved.</p><a class="play" href="${url(g.id)}">Back to your game</a>`;
}
liveGame(); addEventListener('pageshow', liveGame);
// 站長登入過的瀏覽器：上面多一列「管理員」，按一下進後台。先看瀏覽器裡有沒有 Google 登入紀錄，訪客不會多下載任何東西
async function ownerSignedIn() {
  if (LOCAL) return !!sessionStorage.getItem('club_fakeuser');
  const name = 'firebaseLocalStorageDb'; if (!indexedDB.databases || !(await indexedDB.databases()).some(d => d.name === name)) return false;
  const wait = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }), db = await wait(indexedDB.open(name));
  try { return db.objectStoreNames.contains('firebaseLocalStorage') && (await wait(db.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll())).some(x => x.value && x.value.uid && !x.value.isAnonymous); } finally { db.close(); }
}
ownerSignedIn().then(async yes => { if (yes) { const f = '/owner.js'; (await import(f)).ownerBar($('owner')); } }).catch(e => console.warn('owner bar', e));
$('ver').textContent = __VERSION__;
addEventListener('pageshow', () => { const n = load(); if (n && n !== nick && !isRude(n)) { nick = n; $('nick').value = n; } });
