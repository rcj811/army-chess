// 線上房間：Firebase Realtime Database（測試時可換成記憶體版本）
// 資料位置：lobby/{房號} 只記錄房號存在；rooms/{房號}/{密碼雜湊}/... 才是房間內容，
// 不知道密碼就算不出路徑，也就讀不到房間。

// Firebase 設定：部署在 Firebase Hosting 時，網站本身會提供 /__/firebase/init.json，
// 所以換專案時不用改程式。本機開發時才用下面這組（可以留空，本機測試用 ?net=local）。
export const FALLBACK_CONFIG = null;
async function loadConfig() {
  try { const r = await fetch('/__/firebase/init.json', { cache: 'no-store' }); if (r.ok) { const c = await r.json(); if (c && c.apiKey) return c; } } catch { /* 不是在 Firebase Hosting 上 */ }
  if (FALLBACK_CONFIG) return FALLBACK_CONFIG;
  throw new Error('找不到 Firebase 設定');
}

import { blockInApp, popupFailed, IN_APP_ERROR } from '../portal/inapp.js';
// 網路不穩時自動再試幾次。真的進不去（fatal：房間沒了、密碼錯、滿了）或沒有權限就不試
export const fatal = m => Object.assign(new Error(m), { fatal: true });
export async function retry(fn, waits = [500, 1500, 3000, 5000]) {
  for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (e.fatal || i >= waits.length || /permission/i.test(e.message || '')) throw e; await new Promise(r => setTimeout(r, waits[i])); } }
}
// Firebase 預設的重連對遊戲太慢：WebSocket 只要失敗過（連開頁 30 秒內重新整理也算），下次就先走很慢的長輪詢；連不上時重試間隔會拉長到 5 分鐘。
// 這裡改成：這台裝置用 WebSocket 連上過，就固定用 WebSocket；斷線超過 8 秒就主動重連一次。
// 一直連不上才退回長輪詢（少數公司、學校的網路會擋 WebSocket）。
const WS_OK = 'fb_ws_ok', ls = f => { try { return f(localStorage); } catch { return null; } };
let kickAt = 0;
export function kick(db, d, gap = 4000) { const n = Date.now(); if (n - kickAt < gap) return; kickAt = n; db.goOffline(d); setTimeout(() => db.goOnline(d), 60); }
function steady(db, d) {
  const polled = () => performance.getEntriesByType('resource').some(e => e.name.includes('/.lp?')); let down = Date.now(), ever = false, n = 0, ws = !!ls(l => l.getItem(WS_OK)); if (ws) db.forceWebSockets();
  db.onValue(db.ref(d, '.info/connected'), s => { if (!s.val()) { down = down || Date.now(); return; } down = 0; n = 0; ever = true; if (!ws && !polled()) { ws = true; ls(l => l.setItem(WS_OK, '1')); db.forceWebSockets(); } });
  setInterval(() => {
    if (!down || Date.now() - down < 8000 * Math.min(3, n + 1) || (typeof navigator !== 'undefined' && navigator.onLine === false)) return; down = Date.now(); n++;
    if (n === 4 && !ever && ws) { ws = false; ls(l => l.removeItem(WS_OK)); db.forceLongPolling(); } kick(db, d);
  }, 1000);
}
// 剛登入的訪客，資料庫可能慢半拍才認得他；先確認讀得到再開始，第一次開房才不會被擋
// probe：用來確認「登入身分已經生效」的讀取路徑。訪客（電視搖獎機）只能讀賓果，所以要換成 bglobby
export async function dbReady(db, d, probe = 'lobby/000000') { for (let i = 0; ; i++) { try { await db.get(db.ref(d, probe)); return; } catch (e) { if (!/permission/i.test(e.message || '') || i > 12) throw e; await new Promise(r => setTimeout(r, 250)); } } }
// ---------- Firebase 傳輸層 ----------
let fbPromise = null;
export function getFirebase() {
  if (!fbPromise) fbPromise = (async () => {
    const [cfg, { initializeApp }, auth, db] = await Promise.all([
      loadConfig(), import('firebase/app'), import('firebase/auth'), import('firebase/database'),
    ]);
    if (!cfg.databaseURL) throw new Error('Firebase 專案還沒建立 Realtime Database');
    const app = initializeApp(cfg);
    const d = db.getDatabase(app); steady(db, d);
    return { app, auth, db, a: auth.getAuth(app), d };
  })();
  fbPromise.catch(() => { fbPromise = null; });
  return fbPromise;
}
// 目前登入的使用者（同網域的桌遊俱樂部登入過就會自動帶入）
export async function currentUser() {
  const { a, auth } = await getFirebase();
  try { await auth.getRedirectResult(a); } catch { /* 沒有轉址登入 */ }
  if (a.authStateReady) await a.authStateReady();
  return a.currentUser;
}
// Google 登入：有大廳交過來的憑證就直接用，沒有就跳出登入視窗
export async function googleSignIn(idToken) {
  const { a, auth } = await getFirebase();
  if (idToken) return (await auth.signInWithCredential(a, auth.GoogleAuthProvider.credential(idToken))).user;
  if (blockInApp()) throw IN_APP_ERROR();
  const p = new auth.GoogleAuthProvider();
  try { return (await auth.signInWithPopup(a, p)).user; }
  catch (e) {
    throw popupFailed(e);
  }
}
export async function firebaseTransport() {
  const { a, auth, db, d } = await getFirebase();
  if (a.authStateReady) await a.authStateReady();
  const user = a.currentUser || (await auth.signInAnonymously(a)).user;
  await dbReady(db, d);
  const r = p => db.ref(d, p);
  return {
    uid: user.uid,
    get: async p => (await db.get(r(p))).val(),
    set: (p, v) => db.set(r(p), v),
    update: (p, v) => db.update(r(p), v),
    remove: p => db.remove(r(p)),
    push: async (p, v) => (await db.push(r(p), v)).key,
    on: (p, cb) => db.onValue(r(p), snap => cb(snap.val())),
    onChildAdded: (p, cb) => db.onChildAdded(r(p), snap => cb(snap.key, snap.val())),
    onChildAddedLast: (p, n, cb) => db.onChildAdded(db.query(r(p), db.limitToLast(n)), snap => cb(snap.key, snap.val())),
    txn: async (p, fn) => { const res = await db.runTransaction(r(p), fn); return { committed: res.committed, value: res.snapshot.val() }; },
    onDisconnectSet: (p, v) => db.onDisconnect(r(p)).set(v),
    onConnected: cb => db.onValue(r('.info/connected'), snap => cb(!!snap.val())),
  };
}

// ---------- 記憶體傳輸層（本機測試多人用） ----------
export function memoryHub() {
  return { data: {}, listeners: [], n: 0 };
}
export function memoryTransport(hub, uid) {
  const parts = p => p.split('/').filter(Boolean);
  const getAt = p => parts(p).reduce((o, k) => (o == null ? undefined : o[k]), hub.data);
  const clone = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
  const setAt = (p, v) => {
    const ks = parts(p); let o = hub.data;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; }
    if (v == null) delete o[ks.at(-1)]; else o[ks.at(-1)] = clone(v);
  };
  // 測試用：網址加 &sync=1 時，寫入當下立刻通知（跟真的 Firebase 一樣），用來抓「事件順序」的問題
  const SYNC = typeof location !== 'undefined' && /[?&]sync=1\b/.test(location.search);
  const fire = () => (SYNC ? f => f() : f => setTimeout(f, 0))(() => {
    for (const l of [...hub.listeners]) {
      const v = getAt(l.p);
      if (l.kind === 'value') { const j = JSON.stringify(v ?? null); if (j !== l.last) { l.last = j; l.cb(clone(v)); } }
      else if (l.kind === 'child') {
        for (const k of Object.keys(v || {})) if (!l.seen.has(k)) { l.seen.add(k); l.cb(k, clone(v[k])); }
      }
    }
  });
  const listen = l => { hub.listeners.push(l); fire(); return () => { hub.listeners = hub.listeners.filter(x => x !== l); }; };
  return {
    uid,
    get: async p => clone(getAt(p)),
    set: async (p, v) => { setAt(p, v); fire(); },
    update: async (p, v) => { for (const k of Object.keys(v)) setAt(p + '/' + k, v[k]); fire(); },
    remove: async p => { setAt(p, null); fire(); },
    push: async (p, v) => { const k = 'k' + String(++hub.n).padStart(8, '0'); setAt(p + '/' + k, v); fire(); return k; },
    on: (p, cb) => listen({ kind: 'value', p, cb, last: undefined }),
    onChildAdded: (p, cb) => listen({ kind: 'child', p, cb, seen: new Set() }),
    onChildAddedLast: (p, n, cb) => listen({ kind: 'child', p, cb, seen: new Set() }),
    txn: async (p, fn) => { const cur = clone(getAt(p)); const nv = fn(cur); if (nv === undefined) return { committed: false, value: cur }; setAt(p, nv); fire(); return { committed: true, value: nv }; },
    onDisconnectSet: async () => {},
    onConnected: cb => { setTimeout(() => cb(true), 0); },
  };
}

// ---------- 跨分頁傳輸層（同一台電腦開多個分頁測試連線用，網址加 ?net=local） ----------
export function broadcastTransport() {
  const hub = memoryHub();
  let uid = null;
  try { uid = sessionStorage.getItem('ac_bc_uid'); } catch { /* 無法存取 */ }
  if (!uid) { uid = 'u' + Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('ac_bc_uid', uid); } catch { /* 無法存取 */ } }
  const t = memoryTransport(hub, uid);
  const bc = new BroadcastChannel('ac-net');
  const local = { set: t.set, update: t.update, remove: t.remove, push: t.push, txn: t.txn };
  const relay = (op, args) => bc.postMessage({ op, args });
  t.set = async (p, v) => { await local.set(p, v); relay('set', [p, v]); };
  t.update = async (p, v) => { await local.update(p, v); relay('update', [p, v]); };
  t.remove = async p => { await local.remove(p); relay('remove', [p]); };
  t.push = async (p, v) => { const k = uid + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await local.set(p + '/' + k, v); relay('set', [p + '/' + k, v]); return k; };
  t.txn = async (p, fn) => { const r = await local.txn(p, fn); if (r.committed) relay('set', [p, r.value]); return r; };
  bc.onmessage = e => {
    const { op, args } = e.data;
    if (op === 'hello') bc.postMessage({ op: 'snapshot', args: [hub.data] });
    else if (op === 'snapshot') { if (!Object.keys(hub.data).length) { hub.data = args[0]; local.update('', {}); } }
    else local[op](...args);
  };
  bc.postMessage({ op: 'hello' });
  return new Promise(res => setTimeout(() => res(t), 150));
}

// ---------- 房間 ----------
async function sha(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}
export const roomKey = (code, pw) => sha(`army-chess:${code}:${pw}`);

export class Room {
  static version = '';
  constructor(t, code, key, name) {
    this.t = t; this.code = code; this.key = key; this.name = name;
    this.base = `rooms/${code}/${key}`;
    this.meta = null; this.seats = []; this.members = {}; this.state = null; this.chat = [];
    this.listeners = new Set(); this.unsubs = [];
  }
  get uid() { return this.t.uid; }
  get isHost() { return !!this.meta && this.meta.hostUid === this.uid; }
  onChange(cb) { this.listeners.add(cb); return () => this.listeners.delete(cb); }
  emit(what) { for (const cb of this.listeners) cb(what, this); }

  static async create(t, name, password, settings, seats) {
    let code = null;
    for (let k = 0; k < 20 && !code; k++) {
      const c = String(Math.floor(100000 + Math.random() * 900000));
      const res = await t.txn(`lobby/${c}`, cur => (cur ? undefined : { h: t.uid, t: Date.now() }));
      if (res.committed) code = c;
    }
    if (!code) throw new Error('建立房間失敗，請再試一次');
    const key = await roomKey(code, password);
    const room = new Room(t, code, key, name);
    seats = seats.map((s, i) => (i === 0 ? { type: 'human', uid: t.uid, name } : s));
    await t.set(room.base, {
      meta: { hostUid: t.uid, hostName: name, settings, status: 'lobby', createdAt: Date.now(), ver: Room.version },
      seats,
    });
    await room.enter();
    return room;
  }

  static join(t, code, password, name, game) { return retry(() => Room.join1(t, code, password, name, game)); }
  static async join1(t, code, password, name, game = 'army-chess') {
    code = String(code).trim();
    if (!/^\d{6}$/.test(code)) throw fatal('房號是 6 位數字');
    const lobby = await t.get(`lobby/${code}`);
    if (!lobby) throw fatal('找不到這個房號');
    const key = await roomKey(code, password);
    const room = new Room(t, code, key, name);
    const meta = await t.get(room.base + '/meta');
    if (!meta) throw fatal('密碼錯誤');
    const kind = (meta.settings && meta.settings.game) || 'army-chess';
    if (kind !== game) throw fatal(`這個房號是「${GAME_NAMES[kind] || kind}」的房間，請到那個遊戲加入`);
    await room.enter();
    return room;
  }

  async enter() {
    const t = this.t; const me = `${this.base}/members/${t.uid}`;
    await t.set(me, { name: this.name, online: true, t: Date.now(), ver: Room.version });
    // 每次重新連上都要重新登記「斷線時標記離線」，並把自己標回上線
    t.onConnected(c => {
      this.connected = c; this.emit('conn');
      if (c && this.unsubs.length) { t.onDisconnectSet(me + '/online', false); t.update(me, { online: true, t: Date.now() }); }
    });
    t.onDisconnectSet(me + '/online', false);
    this.heartbeat(); this.hb = setInterval(() => this.heartbeat(), 60000);
    this.unsubs.push(
      t.on(this.base + '/meta', v => {
        this.meta = v; this.emit('meta');
        // 房主更新後重新進房，順便更新房間記錄的版本
        if (v && v.hostUid === t.uid && v.ver !== Room.version) t.update(this.base + '/meta', { ver: Room.version });
      }),
      t.on(this.base + '/seats', v => { this.seats = toArr(v); this.emit('seats'); }),
      t.on(this.base + '/members', v => { this.members = v || {}; this.emit('members'); if (this.isHost) this.autoSeat(); }),
      // 只讀自己的畫面（看不到對方的暗子）；房主另外讀完整狀態（重新整理後接著下）
      t.on(`${this.base}/views/${t.uid}`, v => { if (v && v.json) { this.view = JSON.parse(v.json); this.emit('view'); } }),
      t.onChildAddedLast(this.base + '/chat', 30, (k, v) => { this.chat.push(v); if (this.chat.length > 50) this.chat.shift(); this.emit('chat'); }),
    );
  }

  leave() { clearInterval(this.hb); this.unsubs.forEach(u => u && u()); this.unsubs = []; this.t.set(`${this.base}/members/${this.uid}/online`, false); }
  // 有真人在房間就每分鐘回報一次；沒有人回報超過 30 分鐘的房間會被清掉
  heartbeat() { this.t.update(`lobby/${this.code}`, { t: Date.now() }).catch(() => {}); }
  async markOver(over) { await this.t.update(`lobby/${this.code}`, { over: !!over, t: Date.now() }).catch(() => {}); }
  // 清掉已經沒人或已經結束的房間（任何人進來時順手清理）
  static async cleanup(t) {
    let all; try { all = await t.get('lobby'); } catch { return 0; }
    const now = Date.now(); let n = 0;
    for (const [code, v] of Object.entries(all || {})) {
      if (!v || typeof v.t !== 'number') continue;
      const stale = now - v.t > ABANDON_MS || (v.over && now - v.t > OVER_MS);
      if (!stale) continue;
      try { await t.remove(`rooms/${code}`); await t.remove(`lobby/${code}`); n++; } catch { /* 規則不允許就略過 */ }
    }
    return n;
  }
  // 房號是否還有效（給首頁「回到上次的房間」用）
  static async alive(t, code) {
    const v = await retry(() => t.get(`lobby/${code}`)); return !!v && !v.over && Date.now() - (v.t || 0) < ABANDON_MS;   // 查不到（網路斷）會丟出錯誤，不當成「房間沒了」
  }

  async rename(name) {
    name = String(name).trim().slice(0, 12); if (!name) return;
    this.name = name; await this.t.update(`${this.base}/members/${this.uid}`, { name });
  }
  // 房主：把新進來的人放進空位、同步暱稱
  async autoSeat() {
    if (!this.meta || this.meta.status !== 'lobby') return;
    const seats = this.seats.map(s => ({ ...s }));
    let changed = false;
    seats.forEach(s => { const m = s.uid && this.members[s.uid]; if (m && m.name && m.name !== s.name) { s.name = m.name; changed = true; } });
    const seated = new Set(seats.filter(s => s.uid).map(s => s.uid));
    for (const [uid, m] of Object.entries(this.members)) {
      if (seated.has(uid) || !m.online) continue;
      const i = seats.findIndex(s => s.type === 'open');
      if (i < 0) break;
      seats[i] = { type: 'human', uid, name: m.name }; seated.add(uid); changed = true;
    }
    // 離線且還在大廳的人讓出座位
    seats.forEach((s, i) => { if (s.type === 'human' && s.uid !== this.uid && this.members[s.uid] && !this.members[s.uid].online) { seats[i] = { type: 'open' }; changed = true; } });
    if (changed) await this.t.set(this.base + '/seats', seats);
  }
  async setSeats(seats) { await this.t.set(this.base + '/seats', seats); }
  async setSettings(settings) { await this.t.update(this.base + '/meta', { settings }); }
  async setReady(ready) { await this.t.update(`${this.base}/members/${this.uid}`, { ready }); }
  // 房主：寫入每位真人玩家的畫面，以及只有房主讀得到的完整狀態
  async writeViews(full, views) {
    const up = { hostState: { json: JSON.stringify(full), seq: full.seq } };
    for (const [uid, v] of Object.entries(views)) up[`views/${uid}`] = { json: JSON.stringify(v), seq: v.seq };
    up.pub = { seq: full.seq, phase: full.phase, turn: full.turn, winner: full.winner ?? null };
    await this.t.update(this.base, up);
  }
  async readHostState() { const v = await this.t.get(this.base + '/hostState'); return v && v.json ? JSON.parse(v.json) : null; }
  async setStatus(status) { await this.t.update(this.base + '/meta', { status }); }
  async sendAction(a) { await this.t.push(this.base + '/actions', { uid: this.uid, a, t: Date.now() }); }
  async sendChat(text) {
    text = String(text).trim().slice(0, 200); if (!text) return;
    await this.t.push(this.base + '/chat', { uid: this.uid, name: this.name, text, t: Date.now() });
  }
  // 房主：接收大家送來的動作
  listenActions(cb) {
    // 先處理再刪除，少等一次網路來回
    this.unsubs.push(this.t.onChildAdded(this.base + '/actions', (k, v) => {
      if (v && v.a) cb(v.uid, v.a);
      this.t.remove(`${this.base}/actions/${k}`).catch(() => {});
    }));
  }
  isOnline(uid) { const m = this.members[uid]; return !!(m && m.online); }
  async close() { await this.t.remove(this.base); await this.t.remove(`lobby/${this.code}`); }
}
export const ABANDON_MS = 30 * 60000, OVER_MS = 5 * 60000;
const GAME_NAMES = { 'army-chess': '陸軍棋', watermelon: '西瓜棋', xiangqi: '山水象棋', banqi: '山水暗棋', blocks: '方塊領地', gomoku: '五子棋' };
const toArr = v => (Array.isArray(v) ? v : v ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
