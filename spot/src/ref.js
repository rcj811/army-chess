// 找不同：分享大廳得道具券
// 資料：spotref/{我的uid}/f/{朋友uid} = { s: 分享代號, k: '0'~'2', t }   每位朋友只算一次
//       spotref/{我的uid}/s/{分享代號}/{0|1|2} = 朋友uid                   每次分享最多 3 位
//       spotuse/{我的uid} = 已經用掉幾張券（只能變大）
// 道具券 = 朋友人數 − 用掉的張數。朋友在大廳登入時由 portal/club-ref.js 寫入。
import { getFirebase, currentUser } from '../../src/net.js';

const LOCAL = new URLSearchParams(location.search).get('net') === 'local';
export const LOBBY = 'https://rcj-boardgame-club.web.app/';
const newSid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[b % 56]).join('');

// 本機測試：跟大廳的 ?net=local 共用 localStorage 假資料庫
function localDb() {
  const K = 'club_fakedb', load = () => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch { return {}; } };
  const at = (o, p) => p.split('/').reduce((x, k) => (x == null ? undefined : x[k]), o);
  return {
    get: p => at(load(), p) ?? null,
    set: (p, v) => { const o = load(); const ks = p.split('/'); let x = o; ks.slice(0, -1).forEach(k => { x = x[k] = x[k] || {}; }); x[ks.at(-1)] = v; localStorage.setItem(K, JSON.stringify(o)); },
  };
}

export function makeRef(onChange) {
  const st = { uid: null, friends: 0, used: 0, ready: false };
  const fire = () => onChange && onChange({ ...st, coupons: Math.max(0, st.friends - st.used) });
  let api = null;
  (async () => {
    if (LOCAL) {
      let me = null; try { me = JSON.parse(sessionStorage.getItem('club_fakeuser') || 'null'); } catch { /* 沒有 */ }
      st.uid = (me && me.uid) || 'club_local'; const L = localDb();
      const read = () => { st.friends = Object.keys(L.get(`spotref/${st.uid}/f`) || {}).length; st.used = +L.get(`spotuse/${st.uid}`) || 0; st.ready = true; fire(); };
      addEventListener('storage', e => { if (e.key === 'club_fakedb') read(); });
      api = { setUsed: v => { L.set(`spotuse/${st.uid}`, v); read(); } };
      read(); return;
    }
    const u = await currentUser(); if (!u || u.isAnonymous) return;
    const { db, d } = await getFirebase(); st.uid = u.uid;
    db.onValue(db.ref(d, `spotref/${u.uid}/f`), s => { st.friends = s.size || Object.keys(s.val() || {}).length; st.ready = true; fire(); }, e => console.warn('道具券讀取失敗', e));
    db.onValue(db.ref(d, `spotuse/${u.uid}`), s => { st.used = +s.val() || 0; fire(); }, () => {});
    api = { setUsed: v => db.set(db.ref(d, `spotuse/${u.uid}`), v) };
  })().catch(e => console.warn('道具券略過', e));
  return {
    get state() { return { ...st, coupons: Math.max(0, st.friends - st.used) }; },
    // 用掉一張：成功回傳 true
    async spend() {
      if (!api || st.friends - st.used <= 0) return false;
      const v = st.used + 1; st.used = v; fire();
      try { await api.setUsed(v); return true; } catch (e) { console.warn(e); st.used = v - 1; fire(); return false; }
    },
    // 每按一次分享產生新的分享代號（同一個代號最多算 3 位朋友）
    link() {
      const u = new URL(LOBBY);
      if (st.uid) { u.searchParams.set('ref', st.uid); u.searchParams.set('sid', newSid()); }
      u.searchParams.set('from', 'spot');
      u.searchParams.set('openExternalBrowser', '1');
      if (LOCAL) { u.searchParams.set('net', 'local'); return location.origin + '/?' + u.searchParams; }
      return u.toString();
    },
  };
}
