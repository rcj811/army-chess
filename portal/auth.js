// 桌遊俱樂部的登入：在大廳用 Google 登入。同網站的遊戲（西瓜棋、山水象棋…）共用登入狀態；
// 陸軍棋、大富翁也放在本站（/army/、/monopoly/）；大富翁是另一個專案，由 mono.js 幫它登入。
// 安全：登入憑證、Email 一律不放進網址交給別的網站（會被當成釣魚手法）。
// 網址加 ?net=local 時用假登入（本機測試）。
import { blockInApp, popupFailed, IN_APP_ERROR } from './inapp.js';
import { monoWithCredential, monoSignOut } from './mono.js';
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
  const fapp = app.initializeApp(cfg);
  const a = auth.getAuth(fapp);
  fb = { auth, a, fapp, cfg };
  try { await auth.getRedirectResult(a); } catch (e) { console.warn('redirect', e); }
  await new Promise(res => { const off = auth.onAuthStateChanged(a, () => { off(); res(); }); });
  return { user: toUser(a.currentUser) };
}
const toUser = u => (u && !u.isAnonymous ? { uid: u.uid, name: u.displayName || (u.email || '').split('@')[0] || '玩家', email: u.email || '', photo: u.photoURL || '' } : null);
// 跳出 Google 登入視窗（一定要在使用者點擊時呼叫）
export async function signIn() {
  if (blockInApp()) throw IN_APP_ERROR();
  if (LOCAL) {
    const n = Math.random().toString(36).slice(2, 6);
    const u = { uid: 'club_' + n, name: '測試玩家 ' + n, email: n + '@example.com', photo: '' };
    sessionStorage.setItem('club_fakeuser', JSON.stringify(u));
    return u;
  }
  const { auth, a } = fb;
  const p = new auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  let res;
  try { res = await auth.signInWithPopup(a, p); }
  catch (e) {
    throw popupFailed(e);
  }
  // 同一次登入順便登入大富翁（另一個 Firebase 專案，網頁在本站 /monopoly/），進大富翁就不用再登入
  try { await Promise.race([monoWithCredential(auth.GoogleAuthProvider.credentialFromResult(res)), new Promise(r => setTimeout(r, 6000))]); } catch (e) { console.warn('大富翁自動登入', e); }
  return toUser(a.currentUser);
}
export async function signOut() {
  try { sessionStorage.removeItem('club_gt'); } catch { /* 無法存取 */ }   // 清掉舊版存的憑證
  if (LOCAL) { sessionStorage.removeItem('club_fakeuser'); return; }
  await Promise.all([fb.auth.signOut(fb.a), monoSignOut()]);
}
// 把暱稱接在遊戲網址後面（# 後面的東西不會傳到伺服器，遊戲讀完會馬上從網址拿掉）
export function gameUrl(url, data) {
  const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const u = new URL(url, location.href);
  if (LOCAL) u.searchParams.set('net', 'local');
  const extra = u.hash.replace(/^#/, '').split('&').filter(x => x && !x.startsWith('club=')).join('&');   // 例如房間邀請的 #pw=
  u.hash = 'club=' + b64 + (extra ? '&' + extra : '');
  return u.toString();
}
export const isLocal = LOCAL;

// 來客數限制用的資料庫連線（登入後才連）
export async function clubIO() {
  if (LOCAL) return localIO();
  if (!fb || !fb.cfg.databaseURL) return null;
  const db = await import(FB + 'firebase-database.js');
  const d = db.getDatabase(fb.fapp);
  let off = 0;
  db.onValue(db.ref(d, '.info/serverTimeOffset'), s => { off = s.val() || 0; });
  return {
    get: async p => (await db.get(db.ref(d, p))).val(),
    set: (p, v) => db.set(db.ref(d, p), v),
    watch: (p, cb) => db.onValue(db.ref(d, p), s => cb(s.val())),
    newKey: () => db.push(db.ref(d, 'presence')).key,
    join: async p => { const r = db.ref(d, p); await db.onDisconnect(r).remove(); await db.set(r, db.serverTimestamp()); },
    push: async (p, v) => { const r = db.push(db.ref(d, p)); await db.set(r, v); return r.key; },
    update: (p, v) => db.update(db.ref(d, p), v),
    remove: p => db.remove(db.ref(d, p)),
    query: async (p, n) => { const q = db.query(db.ref(d, p), db.orderByChild('t'), db.limitToLast(n)); return (await db.get(q)).val(); },
    now: () => Date.now() + off,
    onReconnect: cb => { let was = null; db.onValue(db.ref(d, '.info/connected'), s => { const v = !!s.val(); if (v && was === false) cb(); if (was !== null || v) was = v; }); },
  };
}
// 本機測試（?net=local）：資料放在 localStorage，可以開好幾個分頁模擬很多人
function localIO() {
  const K = 'club_fakedb';
  const load = () => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch { return {}; } };
  const at = (o, p) => p.split('/').reduce((x, k) => (x == null ? undefined : x[k]), o);
  const put = (p, v) => { const o = load(); const ks = p.split('/'); let x = o; ks.slice(0, -1).forEach(k => { x = x[k] = x[k] || {}; }); if (v === null) delete x[ks.at(-1)]; else x[ks.at(-1)] = v; localStorage.setItem(K, JSON.stringify(o)); };
  const subs = [];
  addEventListener('storage', e => { if (e.key === K) subs.forEach(([p, cb]) => cb(at(load(), p) ?? null)); });
  return {
    get: async p => at(load(), p) ?? null,
    set: async (p, v) => { put(p, v); subs.forEach(([q, cb]) => cb(at(load(), q) ?? null)); },
    watch: (p, cb) => { subs.push([p, cb]); cb(at(load(), p) ?? null); },
    newKey: () => Math.random().toString(36).slice(2, 10),
    join: async p => { put(p, Date.now()); addEventListener('pagehide', () => put(p, null)); },
    push: async (p, v) => { const k = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); put(`${p}/${k}`, JSON.parse(JSON.stringify(v, (kk, vv) => (vv && vv['.sv'] ? Date.now() : vv)))); return k; },
    update: async (p, v) => { for (const [k, x] of Object.entries(v)) put(`${p}/${k}`, x); },
    remove: async p => put(p, null),
    query: async p => at(load(), p) ?? null,
    now: () => Date.now(),
    onReconnect: () => {},
  };
}
