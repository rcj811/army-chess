// 不經過打包的遊戲（飛狼突擊隊）加入桌遊俱樂部：用大廳的登入狀態。
// 來客數限制＋紀錄（開啟、對局、錯誤）＋「💬 意見」標籤。
import { initAuth, clubIO } from './auth.js';
import { clubGate } from './club-gate.js';
import { clubTrack, feedbackTab, GAME_NAMES } from './club-track.js';

export function joinClubRaw(g, ver, { back = '../', tab = true } = {}) {
  const c = initAuth().then(async r => (r.user ? { u: r.user, io: await clubIO() } : null)).catch(e => { console.warn(e); return null; });
  const T = clubTrack({
    ready: c.then(x => (x && x.io ? { uid: x.u.uid, name: x.u.name } : null)),
    push: async (p, v) => (await c).io.push(p, v), update: async (p, v) => (await c).io.update(p, v), now: () => Date.now(),
  }, g, ver);
  c.then(x => { if (x && x.io) clubGate(x.io, { uid: x.u.uid, back }); });
  if (tab) feedbackTab(T, { gameName: GAME_NAMES[g] || '', getNick: () => { try { return JSON.parse(localStorage.getItem('club_nick') || '""'); } catch { return ''; } } });
  return T;
}
