// 桌遊俱樂部的登入：在大廳用 Google 登入一次，進遊戲時把 Google 登入憑證交給遊戲，
// 遊戲就會自動登入（之後遊戲自己會記住登入狀態）。
// 網址加 ?net=local 時用假登入（本機測試）。
const FB = 'https://www.gstatic.com/firebasejs/10.12.5/';
const LOCAL = new URLSearchParams(location.search).get('net') === 'local';
let fb = null;        // { auth, a }
let googleToken = null, tokenAt = 0;   // Google 登入憑證（約一小時內有效）

export async function initAuth() {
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
  try { const r = await auth.getRedirectResult(a); if (r) keepToken(auth, r); } catch (e) { console.warn('redirect', e); }
  await new Promise(res => { const off = auth.onAuthStateChanged(a, () => { off(); res(); }); });
  return { user: toUser(a.currentUser) };
}
const toUser = u => (u ? { uid: u.uid, name: u.displayName || (u.email || '').split('@')[0] || '玩家', email: u.email || '', photo: u.photoURL || '' } : null);
function keepToken(auth, result) {
  const cred = auth.GoogleAuthProvider.credentialFromResult(result);
  if (cred && cred.idToken) { googleToken = cred.idToken; tokenAt = Date.now(); try { sessionStorage.setItem('club_gt', JSON.stringify([googleToken, tokenAt])); } catch { /* 無法存取 */ } }
}
function cachedToken() {
  if (!googleToken) { try { const v = JSON.parse(sessionStorage.getItem('club_gt') || 'null'); if (v) [googleToken, tokenAt] = v; } catch { /* 無法存取 */ } }
  return googleToken && Date.now() - tokenAt < 50 * 60000 ? googleToken : null;
}

// 跳出 Google 登入視窗（一定要在使用者點擊時呼叫）
export async function signIn() {
  if (LOCAL) {
    const n = Math.random().toString(36).slice(2, 6);
    const u = { uid: 'club_' + n, name: '測試玩家 ' + n, email: n + '@example.com', photo: '' };
    sessionStorage.setItem('club_fakeuser', JSON.stringify(u));
    googleToken = 'fake:' + btoa(unescape(encodeURIComponent(JSON.stringify(u)))); tokenAt = Date.now();
    return u;
  }
  const { auth, a } = fb;
  const p = new auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { keepToken(auth, await auth.signInWithPopup(a, p)); }
  catch (e) {
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) { await auth.signInWithRedirect(a, p); return null; }
    throw e;
  }
  return toUser(a.currentUser);
}
export async function signOut() {
  googleToken = null; try { sessionStorage.removeItem('club_gt'); } catch { /* 無法存取 */ }
  if (LOCAL) { sessionStorage.removeItem('club_fakeuser'); return; }
  await fb.auth.signOut(fb.a);
}
// 取得要交給遊戲的 Google 憑證；過期了就重新跳出登入視窗（同一個帳號，點一下就好）
export async function tokenForGame(user) {
  const t = cachedToken(); if (t) return t;
  if (LOCAL) { googleToken = 'fake:' + btoa(unescape(encodeURIComponent(JSON.stringify(user)))); tokenAt = Date.now(); return googleToken; }
  const { auth, a } = fb;
  const p = new auth.GoogleAuthProvider(); p.setCustomParameters({ login_hint: user.email });
  keepToken(auth, await auth.signInWithPopup(a, p));
  return cachedToken();
}
// 把登入資料接在遊戲網址後面（# 後面的東西不會傳到伺服器，遊戲讀完會馬上從網址拿掉）
export function gameUrl(url, data) {
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const u = new URL(url, location.href);
  if (LOCAL) u.searchParams.set('net', 'local');
  u.hash = 'club=' + b64;
  return u.toString();
}
export const isLocal = LOCAL;
