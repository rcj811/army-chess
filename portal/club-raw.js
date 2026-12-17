// 不經過打包的遊戲（飛狼突擊隊）加入桌遊俱樂部：用大廳的登入狀態。
// 來客數限制＋紀錄（開啟、對局、錯誤）＋「💬 意見」標籤。
import { initAuth, clubIO } from './auth.js';
import { clubGate } from './club-gate.js';
import { clubTrack, feedbackTab, GAME_NAMES } from './club-track.js';
import { checkEntry, toLobby } from './club-entry.js';
import { autoFullscreen } from './club-fullscreen.js';
import { offerShare, offerShareRound, hideShare } from './club-share.js';

export function joinClubRaw(g, ver, { back = '../', tab = true } = {}) {
  const ok = checkEntry();   // 不是從大廳進來的：送回大廳
  if (ok) autoFullscreen();  // 遊戲畫面能全螢幕就全螢幕
  const c = (ok ? initAuth() : Promise.resolve({ user: null }))
    .then(async r => { if (!r.user) { if (ok && location.hash !== '#auto') toLobby(); return null; } return { u: r.user, io: await clubIO() }; })
    .catch(e => { console.warn(e); return null; });
  const T = clubTrack({
    ready: c.then(x => (x && x.io ? { uid: x.u.uid, name: x.u.name } : null)),
    push: async (p, v) => (await c).io.push(p, v), update: async (p, v) => (await c).io.update(p, v), now: () => Date.now(),
  }, g, ver);
  c.then(x => { if (x && x.io) clubGate(x.io, { uid: x.u.uid, back }); });
  if (tab) feedbackTab(T, { gameName: GAME_NAMES[g] || '', getNick: () => { try { return JSON.parse(localStorage.getItem('club_nick') || '""'); } catch { return ''; } } });
  // 遊戲玩完跳出分享卡
  { const end0 = T.end.bind(T), start0 = T.start.bind(T); let inEnd = false; const round0 = T.round.bind(T);
    T.end = (info, key) => { inEnd = true; try { offerShare(g, info || {}); return end0(info, key); } finally { inEnd = false; } };
    T.round = (info, key) => { if (!inEnd) offerShareRound(g, info || {}); return round0(info, key); };
    T.start = info => { hideShare(); return start0(info); }; }
  return T;
}
