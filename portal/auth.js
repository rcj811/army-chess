// 桌遊俱樂部的登入：在大廳用 Google 登入。同網站的遊戲（西瓜棋、山水象棋…）共用登入狀態；
// 其他網站的遊戲（大富翁、陸軍棋）在遊戲裡自己按一次 Google 登入。
// 安全：登入憑證、Email 一律不放進網址交給別的網站（會被當成釣魚手法）。
// 網址加 ?net=local 時用假登入（本機測試）。
const FB = 'https://www.gstatic.com/firebasejs/10.12.5/';
const LOCAL = new URLSearchParams(location.search).get('net') === 'local';
let fb = null;        // { auth, a }

export async function initAuth() {
  try { sessionStorage.removeItem('club_gt'); } catch { /* 無法存取 */ }   // 清掉舊版存的憑證
  if (LOCAL) {
    const u = JSON.parse(sessionStorage.getItem('club_fakeuser') || 'null');
    return { user: u };
  }
  const [cfg, app, auth] = await Promise.all([
    fetch('/__/firebase/init.json').then(r => (r.ok ? r.json() : Promise.reject(new Error('找不到 Firebase 設定')))),
    import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'),
  ]);
  const a = auth.getAuth(app.initializeApp(cfg));
  fb = { auth, a };
  try { await auth.getRedirectResult(a); } catch (e) { console.warn('redirect', e); }
  await new Promise(res => { const off = auth.onAuthStateChanged(a, () => { off(); res(); }); });
  return { user: toUser(a.currentUser) };
}
const toUser = u => (u ? { uid: u.uid, name: u.displayName || (u.email || '').split('@')[0] || '玩家', email: u.email || '', photo: u.photoURL || '' } : null);
// 跳出 Google 登入視窗（一定要在使用者點擊時呼叫）
export async function signIn() {
  if (LOCAL) {
    const n = Math.random().toString(36).slice(2, 6);
    const u = { uid: 'club_' + n, name: '測試玩家 ' + n, email: n + '@example.com', photo: '' };
    sessionStorage.setItem('club_fakeuser', JSON.stringify(u));
    return u;
  }
  const { auth, a } = fb;
  const p = new auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { await auth.signInWithPopup(a, p); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) { await auth.signInWithRedirect(a, p); return null; }
    throw e;
  }
  return toUser(a.currentUser);
}
export async function signOut() {
  try { sessionStorage.removeItem('club_gt'); } catch { /* 無法存取 */ }   // 清掉舊版存的憑證
  if (LOCAL) { sessionStorage.removeItem('club_fakeuser'); return; }
  await fb.auth.signOut(fb.a);
}
// 把暱稱接在遊戲網址後面（# 後面的東西不會傳到伺服器，遊戲讀完會馬上從網址拿掉）
export function gameUrl(url, data) {
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const u = new URL(url, location.href);
  if (LOCAL) u.searchParams.set('net', 'local');
  u.hash = 'club=' + b64;
  return u.toString();
}
export const isLocal = LOCAL;
