// 大富翁是另一個 Firebase 專案，但網頁放在桌遊俱樂部網站底下（/monopoly/）。
// 同一個網址底下，大廳可以幫大富翁先登入好（登入狀態存在這個網站的瀏覽器裡），進遊戲就不用再登入：
//   1. 在大廳按 Google 登入時，用同一次登入拿到的 Google 憑證順便登入大富翁（完全不用多按）
//   2. 以前就登入過大廳的人：第一次點大富翁時跳一次 Google 視窗（已帶入同一個帳號，通常一閃就關）
// 憑證只在這個網站裡用，不放進網址、不交給別的網站。
export const FB = 'https://www.gstatic.com/firebasejs/10.12.5/';
export const MONO_APP = 'monopoly';   // 大富翁遊戲本身在這個網站也用同一個名字，登入狀態才會共用
export const MONO_CFG = {
  apiKey: 'AIzaSyCiOmuyV3hxXodrGkFrvwC8KwgZ5m_Ciyg', authDomain: 'taiwan-monopoly-7ddd6.firebaseapp.com',
  databaseURL: 'https://taiwan-monopoly-7ddd6-default-rtdb.asia-southeast1.firebasedatabase.app', projectId: 'taiwan-monopoly-7ddd6',
  storageBucket: 'taiwan-monopoly-7ddd6.firebasestorage.app', messagingSenderId: '42329049509', appId: '1:42329049509:web:e097de92a5c9984171004c',
};
let mono = null;   // { auth, a }
export async function monoAuth() {
  if (mono) return mono;
  const [app, auth] = await Promise.all([import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js')]);
  const ap = app.getApps().find(x => x.name === MONO_APP) || app.initializeApp(MONO_CFG, MONO_APP);
  const a = auth.getAuth(ap);
  await a.authStateReady();
  return (mono = { auth, a });
}
const google = u => !!(u && !u.isAnonymous);
// 大富翁那邊是不是已經用「同一個」Google 帳號登入
export function monoOk(email) {
  const u = mono && mono.a.currentUser;
  return google(u) && (!email || !u.email || u.email.toLowerCase() === String(email).toLowerCase());
}
// 用大廳登入拿到的 Google 憑證登入大富翁（不跳視窗）
export async function monoWithCredential(cred) {
  if (!cred) return false;
  const { auth, a } = await monoAuth();
  const tries = [];
  if (cred.accessToken) tries.push(auth.GoogleAuthProvider.credential(null, cred.accessToken));
  if (cred.idToken) tries.push(auth.GoogleAuthProvider.credential(cred.idToken));
  for (const c of tries) {
    try { await auth.signInWithCredential(a, c); if (google(a.currentUser)) return true; } catch (e) { console.warn('大富翁自動登入', e.code || e); }
  }
  return false;
}
// 要在使用者點擊時「立刻」呼叫（不能先 await 別的東西），瀏覽器才不會擋掉視窗；
// 呼叫前要先 monoAuth() 準備好（大廳一登入就會先準備）
export function monoPopup(email) {
  if (!mono) return Promise.resolve(false);
  const { auth, a } = mono;
  const p = new auth.GoogleAuthProvider();
  if (email) p.setCustomParameters({ login_hint: email });
  return auth.signInWithPopup(a, p).then(() => google(a.currentUser), e => { console.warn('大富翁登入', e.code || e); return false; });
}
// 大廳登出時也一起登出大富翁
export async function monoSignOut() {
  try { const { auth, a } = await monoAuth(); await auth.signOut(a); } catch { /* 沒關係 */ }
}
