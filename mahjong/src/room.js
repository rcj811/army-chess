// 線上房間：房號＋密碼，2 或 4 人，空位由電腦補。
// 穩定連線的作法：
//  1. 每個人每 6 秒報一次平安；斷線（或手機切到背景）由電腦代打，回來自動交還。
//  2. 完整牌局存在資料庫，只有目前的主持人讀得到。主持人不見了，其他人的裝置自動接手，牌局不中斷。
//  3. 出牌動作帶「第幾步」，沒收到回應會自動重送，重複送也只算一次。
//  4. 網路卡住超過 8 秒會主動重建連線；手機切回來、網路恢復時立刻重連。
import { Host } from './host.js';
import { retry, fatal as no } from '../../src/net.js';

const HB = 6000, STALE = 17000, PLAYER_STALE = 24000;
async function sha(text) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 24);
}
const clean = v => JSON.parse(JSON.stringify(v));
// 真的進不去（房間沒了、密碼錯、滿了）才標記 fatal；其他錯誤多半是網路不穩，畫面會再試，不要把房號忘掉

export class MjRoom {
  // 別的牌類遊戲共用這個房間時，繼承後換掉 Host（主持人）和 SALT（避免進錯遊戲的房間）
  static Host = Host; static SALT = 'mahjong';
  static T = { HB, STALE, PLAYER_STALE, GRACE: 3000, LOBBY: 60000, RETRY: 3500, BEAT: 500, ACK: 9000 };
  constructor(t, code, key, me) {
    Object.assign(this, { t, code, key, me, base: `mj/${code}/${key}`, meta: null, members: {}, view: null, connected: true, subs: [], cbs: new Set(), seen: {}, pend: null, host: null, closed: false });
  }
  get uid() { return this.t.uid; }
  get isHost() { return !!this.meta && this.meta.hostUid === this.uid; }
  on(cb) { this.cbs.add(cb); }
  emit(w, x) { for (const c of this.cbs) c(w, x); }

  static async create(t, me, pw, cfg) {
    MjRoom.sweep(t);
    let code = null;
    for (let i = 0; i < 20 && !code; i++) {
      const c = String(Math.floor(100000 + Math.random() * 900000));
      if ((await t.txn(`mjlobby/${c}`, cur => (cur ? undefined : { h: t.uid, t: Date.now() }))).committed) code = c;
    }
    if (!code) throw new Error('建立房間失敗，請再試一次');
    const r = new this(t, code, await sha(`${this.SALT}:${code}:${pw}`), me);
    await t.set(r.base + '/meta', { hostUid: t.uid, epoch: 1, status: 'lobby', cfg, at: Date.now() });
    await r.enter(); return r;
  }
  static join(t, code, pw, me) { return retry(() => this.join1(t, code, pw, me)); }
  static async join1(t, code, pw, me) {
    code = String(code).trim(); if (!/^\d{6}$/.test(code)) throw no('房號是 6 位數字');
    if (!(await t.get(`mjlobby/${code}`))) throw no('找不到這個房號（可能已經關閉）');
    const r = new this(t, code, await sha(`${this.SALT}:${code}:${pw}`), me);
    const meta = await t.get(r.base + '/meta'); if (!meta) throw no('密碼錯誤');
    const ms = (await t.get(r.base + '/members')) || {};
    const others = Object.entries(ms).filter(([u, m]) => u !== t.uid && (m.online || (meta.status === 'playing' && m.seated)));
    if (!ms[t.uid] && others.length >= meta.cfg.n) throw no('這間房已經滿了');
    r.joinAt = ms[t.uid] && ms[t.uid].join; await r.enter(); return r;
  }
  static async alive(t, code) { const v = await retry(() => t.get(`mjlobby/${code}`)); return !!v && Date.now() - v.t < 30 * 60000; } // 網路斷會丟出錯誤，不當成「房間沒了」
  static async sweep(t) {
    try { for (const [c, v] of Object.entries((await t.get('mjlobby')) || {})) if (Date.now() - v.t > 31 * 60000) { await t.remove(`mj/${c}`); await t.remove(`mjlobby/${c}`); } } catch { /* 別人清過了 */ }
  }

  async enter() {
    const { t, base } = this, me = `${base}/members/${t.uid}`;
    this.joinAt = this.joinAt || Date.now();
    const hello = () => t.update(me, { name: this.me.name, z: this.me.z, online: true, hb: t.stamp(), join: this.joinAt, ...(this.seat() >= 0 ? { seated: true } : {}) });
    await hello(); t.onDisconnectSet(me + '/online', false);
    this.hello = hello;
    this.subs.push(
      t.onConnected(c => {
        if (this.closed) return;
        this.connected = c; if (!c) this.downAt = this.downAt || Date.now(); else { this.downAt = 0; this.fresh(); t.onDisconnectSet(me + '/online', false); hello().catch(() => {}); }
        if (this.host) this.host.paused = !c; this.emit('conn');
      }),
      t.on(base + '/meta', v => this.onMeta(v)),
      t.on(base + '/members', v => {
        this.members = v || {}; const now = Date.now();
        for (const [u, m] of Object.entries(this.members)) { const s = this.seen[u] || (this.seen[u] = { hb: null, at: now, on: null }); if (s.hb !== m.hb) { s.hb = m.hb; s.at = now; } if (s.on !== m.online) { s.on = m.online; if (!m.online) s.off = now; } }
        if (this.isHost) this.adopt(); this.emit('members');
      }),
      t.on(`${base}/views/${t.uid}`, v => { if (!v || !v.json) return; this.rv = { v: JSON.parse(v.json), host: this.isHost }; this.gotView(JSON.parse(v.json)); }),
      t.onLast(base + '/chat', 1, (k, v) => { if (v && Date.now() - this.joinAt > 0 && this.chatReady) this.emit('chat', v); }),
    );
    setTimeout(() => { this.chatReady = true; }, 1500);
    this.iv = setInterval(() => this.beat(), MjRoom.T.BEAT); this.lastHb = Date.now(); this.lastBeat = Date.now();
    this.wake = () => { if (this.closed || (typeof document !== 'undefined' && document.hidden)) return; this.fresh(); if (!this.connected && t.reconnect) t.reconnect(); hello().catch(() => {}); if (this.pend) this.resend(); };
    if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake); addEventListener('pageshow', this.wake); }
  }
  // 自己剛醒來／剛連上：先把大家當作都在，避免誤判別人斷線
  fresh() { const now = Date.now(); for (const s of Object.values(this.seen)) s.at = now; this.freshAt = now; }
  isOn(uid, stale = MjRoom.T.PLAYER_STALE) { if (uid === this.uid) return true; const m = this.members[uid], s = this.seen[uid]; return !!(m && m.online && s && Date.now() - s.at < stale); }
  seat(uid = this.uid) { const v = this.view || (this.host && this.host.st); return v && v.seats ? v.seats.findIndex(s => s.uid === uid) : -1; }
  roster() { return Object.entries(this.members).filter(([u]) => this.isOn(u) || u === (this.meta && this.meta.hostUid)).sort((a, b) => a[1].join - b[1].join || (a[0] < b[0] ? -1 : 1)).map(([uid, m]) => ({ uid, ...m, on: this.isOn(uid) })); }

  beat() {
    if (this.closed) return; const now = Date.now(), T = MjRoom.T;
    if (now - this.lastBeat > 5000) this.fresh(); // 計時器被系統暫停過（手機鎖屏、切 App）
    this.lastBeat = now;
    if (now - this.lastHb >= T.HB) { this.lastHb = now; if (this.connected) { this.ackAt = this.ackAt || now; const ok = () => { this.ackAt = 0; }; this.t.update(`${this.base}/members/${this.uid}`, { hb: this.t.stamp(), online: true }).then(ok, ok); } if (this.isHost && this.connected && now - (this.lastLobby || 0) > 60000) { this.lastLobby = now; this.t.update(`mjlobby/${this.code}`, { t: now }).catch(() => {}); } }
    // 看起來連著、但報平安一直沒有回音（換基地台、進電梯常見）：不等系統發現，自己重建連線
    if (this.connected && this.ackAt && now - this.ackAt > T.ACK && this.t.reconnect) { this.ackAt = 0; this.t.reconnect(); }
    if (!this.connected && this.downAt && now - this.downAt > 8000 * Math.min(3, this.tries || 1) && this.t.reconnect) { this.downAt = now; this.tries = (this.tries || 1) + 1; this.t.reconnect(); } else if (this.connected) this.tries = 1;
    if (this.pend && now - this.pend.at > T.RETRY) this.resend();
    this.watchHost(now);
  }
  // 主持人不見了就接手：在線的人依進房順序，一個一個錯開時間嘗試
  watchHost(now) {
    if (!this.meta || this.isHost || !this.connected || this.claiming || (typeof document !== 'undefined' && document.hidden && !this.t.local)) return;
    const h = this.meta.hostUid, m = this.members[h], s = this.seen[h], T = MjRoom.T, playing = this.meta.status === 'playing';
    const gone = !m || !m.online ? (s && s.off ? now - Math.max(s.off, this.freshAt || 0) : now - (this.freshAt || now)) - (playing ? T.GRACE : T.LOBBY) : s ? now - s.at - (playing ? T.STALE : T.LOBBY) : -1;
    if (gone < 0) return;
    const line = this.roster().filter(x => x.uid !== h && x.on).findIndex(x => x.uid === this.uid);
    if (gone >= line * 2500) this.takeover();
  }
  async takeover() {
    const old = this.meta; this.claiming = true;
    try {
      const r = await this.t.txn(this.base + '/meta', cur => (cur === null ? null : cur.hostUid !== old.hostUid || cur.epoch !== old.epoch ? undefined : { ...cur, hostUid: this.uid, epoch: cur.epoch + 1 }));
      if (r.committed && r.value) { this.onMeta(r.value); this.emit('host', { from: old.hostUid }); }
    } catch { this.fresh(); /* 原主持人其實還在 */ }
    this.claiming = false;
  }
  async onMeta(v) {
    if (this.closed) return;
    const was = this.isHost, gone = this.meta && !v; this.meta = v;
    if (gone) { this.shut(); this.emit('closed'); return; }
    if (!v) return;
    if (this.isHost && this.hostEpoch !== v.epoch) { this.hostEpoch = v.epoch; await this.beHost(v.epoch); }
    if (!this.isHost && (was || this.host)) this.dropHost();
    this.emit('meta');
  }
  // 房間已被刪除：停掉計時器、監聽、斷線寫入，不再碰資料庫
  shut() { this.closed = true; clearInterval(this.iv); if (typeof document !== 'undefined') { document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); removeEventListener('pageshow', this.wake); } this.dropHost(); this.subs.forEach(u => u && u()); this.subs = []; if (this.t.onDisconnectCancel) this.t.onDisconnectCancel(`${this.base}/members/${this.uid}/online`); }
  dropHost() { if (this.host) { this.host.stop(); this.host = null; } if (this.unAct) { this.unAct(); this.unAct = null; } this.hostEpoch = 0; this.wq = null; if (this.view) this.view.rev = -1; if (this.rv && this.rv.host) { const { v } = this.rv; this.rv = null; this.gotView(v); } } // 當主持人時斷線、別人已經接手：新畫面可能比「換主持人」先到，補套用，才不會停在舊畫面
  async beHost(epoch) {
    if (this.meta.status === 'playing' && !this.host) {
      let s = null; for (let i = 0; i < 4 && !s; i++) { try { s = await this.t.get(this.base + '/hostState'); } catch { await new Promise(r => setTimeout(r, 400)); } }
      if (!this.isHost || this.meta.epoch !== epoch) return;
      if (s && s.json) { this.makeHost(); this.host.load(JSON.parse(s.json)); } else await this.t.update(this.base + '/meta', { status: 'lobby' });
    }
    if (this.unAct) this.unAct();
    const done = new Set();
    this.unAct = this.t.onChildAdded(this.base + '/actions', (k, v) => {
      if (done.has(k)) return; done.add(k);
      if (this.host && this.host.st && v) this.host.action(this.host.st.seats.findIndex(s => s.uid === v.uid), v.a);
      this.t.remove(`${this.base}/actions/${k}`).catch(() => {});
    });
  }
  makeHost() { this.host = new this.constructor.Host({ send: (st, vs) => this.write(st, vs), isOn: u => this.isOn(u), speed: MjRoom.speed ?? 1 }); this.host.paused = !this.connected; }
  // 寫入：一次只送一筆，塞車時只送最新的，不會越積越慢
  write(st, vs) {
    if (vs[this.uid]) this.gotView(clean(vs[this.uid]));
    const up = { hostState: { json: JSON.stringify(st), rev: st.rev } };
    for (const [u, v] of Object.entries(vs)) if (u !== this.uid) up[`views/${u}`] = { json: JSON.stringify(v), rev: v.rev };
    this.wq = up; this.pump();
  }
  async pump() {
    if (this.writing) return; this.writing = true;
    while (this.wq && this.host) { const up = this.wq; this.wq = null; const to = new Promise(r => setTimeout(r, 4000)); try { await Promise.race([this.t.update(this.base, up), to]); } catch (e) { console.warn('寫入失敗', e.message); } }
    this.writing = false;
  }
  // 中途加入的朋友可以接手電腦的位子
  adopt() {
    const st = this.host && this.host.st; if (!st || st.phase === 'over') return; let ch = false;
    for (const m of this.roster()) if (m.on && !st.seats.some(s => s.uid === m.uid)) { const s = st.seats.find(x => x.ai); if (s) { Object.assign(s, { uid: m.uid, name: m.name, z: m.z, off: false, auto: false }); delete s.ai; ch = true; } }
    if (ch) this.host.flush();
  }
  gotView(v) {
    if (this.view && v.gid === this.view.gid && v.rev <= this.view.rev) return;
    this.view = v; const p = this.pend; if (!this.seatedOk && this.seat() >= 0 && this.hello) { this.seatedOk = true; this.hello().catch(() => {}); }
    if (p && (v.step !== p.a.step || (v.phase === 'claim' && v.claim.mine) || (v.phase === 'end' && v.ready[v.you]))) this.pend = null;
    this.emit('view');
  }

  // ---------- 給畫面用 ----------
  async setCfg(cfg) { await this.t.update(this.base + '/meta', { cfg }); }
  async setMe(me) { this.me = { ...this.me, ...me }; await this.hello(); if (this.seat() >= 0 && me.z) this.act({ a: 'z', z: me.z }); }
  async start(fill) {
    if (!this.isHost) return; const { cfg } = this.meta;
    const hs = this.roster().filter(m => m.on).slice(0, cfg.n).map(m => { const o = this.host && this.host.st && this.host.st.seats.find(s => s.uid === m.uid); return { uid: m.uid, name: m.name, z: m.z, ...(o && o.auto === 1 ? { auto: 1 } : {}) }; }); // 託管開著就延續到下一場
    const seats = fill(hs, cfg); if (this.host) this.host.stop(); this.makeHost();
    this.view = null; this.host.start(cfg, seats);
    await this.t.update(this.base + '/meta', { status: 'playing' });
  }
  async backToLobby() { if (!this.isHost) return; if (this.host) { this.host.stop(); this.host = null; } await this.t.update(this.base + '/meta', { status: 'lobby' }); }
  act(a) {
    if (this.isHost && this.host) { if (this.connected) { this.host.action(this.seat(), a); return; } this.pend = { a, at: Date.now() }; return; } // 主持人斷線中：先記著，連上後還是主持人就自己處理，不是就送給新主持人
    if (a.step != null) this.pend = { a, at: Date.now() };
    this.push(a);
  }
  push(a) { this.t.push(this.base + '/actions', { uid: this.uid, a, t: Date.now() }).catch(() => {}); }
  resend() { if (!this.pend) return; this.pend.at = Date.now(); if (this.isHost && this.host && this.connected) { const a = this.pend.a; this.pend = null; this.host.action(this.seat(), a); } else if (this.connected) this.push(this.pend.a); }
  say(text) { this.t.push(this.base + '/chat', { uid: this.uid, text: String(text).slice(0, 60), t: Date.now() }).catch(() => {}); }
  async leave() {
    if (this.closed) return; this.closed = true; clearInterval(this.iv);
    if (typeof document !== 'undefined') { document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); removeEventListener('pageshow', this.wake); }
    const host = this.isHost, st = this.host && this.host.st, next = this.roster().find(m => m.uid !== this.uid && m.on);
    if (st && this.connected) { const i = st.seats.findIndex(s => s.uid === this.uid); if (i >= 0) st.seats[i].off = true; st.rev++; try { await this.t.update(this.base, { hostState: { json: JSON.stringify(st), rev: st.rev } }); } catch { /* 沒關係 */ } }
    const meta = this.meta; this.dropHost(); this.subs.forEach(u => u && u()); this.subs = [];
    const t = this.t;
    await t.update(`${this.base}/members/${t.uid}`, { online: false }).catch(() => {});
    if (host && meta) {
      // 牌局中：一分鐘內還有其他真人在（可能只是暫時斷線）就留著房間等他回來；都沒有就關房
      const now = Date.now(), others = Object.entries(this.members || {}).some(([u, m]) => u !== this.uid && m && (m.online || (m.hb || 0) > now - 60000));
      if (next) await t.update(this.base + '/meta', { hostUid: next.uid, epoch: meta.epoch + 1 }).catch(() => {});
      else if (meta.status === 'lobby' || (st && st.phase === 'over') || !others) {
        // 先刪自己的房間（房主可刪），大廳的房號才刪得掉——換過房主的新房主也關得了
        await t.remove(this.base).catch(() => {}); await t.remove(`mjlobby/${this.code}`).catch(() => {}); await t.remove(`mj/${this.code}`).catch(() => {});
      }
    }
  }
  // 關閉分頁時馬上標成離線，別人不用等
  bye() { this.t.update(`${this.base}/members/${this.uid}`, { online: false }).catch(() => {}); }
}
