// 遊戲用的來客數檢查：沿用遊戲本身的 Firebase 連線（不會多開一條），有登入才算人數。
// 直接打開遊戲網址（跳過大廳）也一樣會檢查。網址加 ?net=local（本機測試）時不檢查。
import { getFirebase, currentUser } from '../src/net.js';
import { clubGate } from '../portal/club-gate.js';

export function firebaseGateIO(db, d) {
  let off = 0;
  db.onValue(db.ref(d, '.info/serverTimeOffset'), s => { off = s.val() || 0; });
  return {
    get: async p => (await db.get(db.ref(d, p))).val(),
    newKey: () => db.push(db.ref(d, 'presence')).key,
    join: async p => { const r = db.ref(d, p); await db.onDisconnect(r).remove(); await db.set(r, db.serverTimestamp()); },
    now: () => Date.now() + off,
    onReconnect: cb => { let was = null; db.onValue(db.ref(d, '.info/connected'), s => { const v = !!s.val(); if (v && was === false) cb(); if (was !== null || v) was = v; }); },
  };
}

// back：客滿畫面上「回桌遊俱樂部」的網址
export async function gateGame(back = 'https://rcj-boardgame-club.web.app/') {
  if (new URLSearchParams(location.search).get('net') === 'local') return true;
  try {
    const u = await currentUser();
    if (!u || u.isAnonymous) return true;   // 沒登入的人不會用到資料庫，不算人數
    const { db, d } = await getFirebase();
    return await clubGate(firebaseGateIO(db, d), { uid: u.uid, back });
  } catch (e) { console.warn('來客數檢查略過', e); return true; }
}
