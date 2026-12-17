// 遊戲加入桌遊俱樂部：來客數限制＋紀錄（開啟、對局、留言、錯誤）＋「💬 意見」標籤。
// 沿用遊戲本身的 Firebase 連線（不會多開一條）；有登入才計人數、才記錄。
// 網址加 ?net=local（本機測試）時不連線，紀錄只印在主控台。
import { getFirebase, currentUser } from '../src/net.js';
import { clubGate } from '../portal/club-gate.js';
import { clubTrack, feedbackTab, GAME_NAMES } from '../portal/club-track.js';
import { checkEntry, toLobby, sameSite } from '../portal/club-entry.js';
import { autoFullscreen } from '../portal/club-fullscreen.js';
import { offerShare, offerShareRound, hideShare } from '../portal/club-share.js';

const LOCAL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('net') === 'local';
// 一載入就檢查：不是從大廳進來的，直接送回大廳
const ENTRY_OK = typeof location === 'undefined' ? true : checkEntry();
// 遊戲畫面能全螢幕就全螢幕（第一次點畫面時切換）
if (ENTRY_OK && typeof document !== 'undefined') autoFullscreen();

export function firebaseGateIO(db, d) {
  let off = 0;
  db.onValue(db.ref(d, '.info/serverTimeOffset'), s => { off = s.val() || 0; });
  return {
    get: async p => (await db.get(db.ref(d, p))).val(),
    newKey: () => db.push(db.ref(d, 'presence')).key,
    join: async p => { const r = db.ref(d, p); await db.onDisconnect(r).remove(); await db.set(r, db.serverTimestamp()); },
    now: () => Date.now() + off,
    onReconnect: cb => { let was = null; db.onValue(db.ref(d, '.info/connected'), s => { const v = !!s.val(); if (v && was === false) cb(); if (was !== null || v) was = v; }); },
    push: async (p, v) => { const r = db.push(db.ref(d, p)); await db.set(r, v); return r.key; },
    update: (p, v) => db.update(db.ref(d, p), v),
  };
}

// 登入的玩家（沒登入是 null）＋ Firebase 傳輸層；只做一次
let ctx = null;
function connect() {
  if (!ctx) ctx = (async () => {
    if (LOCAL || !ENTRY_OK) return null;
    const u = await currentUser();
    // 沒登入（或只有訪客身分）：回大廳登入。陸軍棋在別的網站，登入是在遊戲裡自己按，不在這裡擋
    if (!u || u.isAnonymous) { if (sameSite() && location.hash !== '#auto') toLobby(); return null; }
    const { db, d } = await getFirebase();
    return { u, io: firebaseGateIO(db, d) };
  })().catch(e => { console.warn('桌遊俱樂部連線略過', e); return null; });
  return ctx;
}

// 舊的呼叫方式：只做來客數限制
export async function gateGame(back = 'https://rcj-boardgame-club.web.app/') {
  const c = await connect();
  if (!c) return true;
  return clubGate(c.io, { uid: c.u.uid, back });
}

// 新的呼叫方式：限制＋紀錄＋意見標籤。回傳紀錄器 T（T.start / T.end / T.round）
export function joinClub(g, ver, { back = 'https://rcj-boardgame-club.web.app/', tab = true, getNick, where, side, top } = {}) {
  const c = connect();
  const ready = c.then(x => (x ? { uid: x.u.uid, name: x.u.displayName || (x.u.email || '').split('@')[0] || '玩家' } : null));
  const io = LOCAL
    ? { ready, push: async (p, v) => { console.info('[紀錄]', p, v); return 'local' + Math.random().toString(36).slice(2, 7); }, update: async (p, v) => console.info('[紀錄]', p, v), now: () => Date.now() }
    : { ready, push: async (p, v) => (await c).io.push(p, v), update: async (p, v) => (await c).io.update(p, v), now: () => Date.now() };
  const T = clubTrack(io, g, ver);
  withShare(T, g);
  if (LOCAL) ready.then(() => { /* 本機測試沒有登入，送留言時用假使用者 */ });
  c.then(x => { if (x) clubGate(x.io, { uid: x.u.uid, back }); });
  if (tab) {
    const add = () => feedbackTab(T, { gameName: GAME_NAMES[g] || '', getNick, where, side, top });
    if (document.body) add(); else addEventListener('DOMContentLoaded', add);
  }
  return T;
}

// 遊戲玩完跳出「邀朋友一起來玩」分享卡：整局結束都跳；一回合結束（麻將、變色大戰、賓果）有贏才跳
export function withShare(T, g) {
  if (!T || T.__share) return T;
  const end0 = T.end.bind(T), round0 = T.round.bind(T), start0 = T.start.bind(T);
  let inEnd = false;
  T.end = (info, key) => { inEnd = true; try { offerShare(g, info || {}); return end0(info, key); } finally { inEnd = false; } };
  T.round = (info, key) => { if (!inEnd) offerShareRound(g, info || {}); return round0(info, key); };
  T.start = info => { hideShare(); return start0(info); };
  T.__share = true;
  return T;
}
