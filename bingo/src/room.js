// 賓果房間：公開房間大家都能進（也可以不列出，只靠房號或連結）
// 房主的裝置負責搖球。房主不見了，其他人的裝置自動接手，球的順序存在資料庫、只有主持人讀得到。
// 全部的人都離開，房間就關閉；全部斷線超過 10 分鐘也會被清掉。
import * as G from './game.js';
import { retry, fatal } from '../../src/net.js';

export class BgRoom {
  static T = { HB: 6000, STALE: 17000, PLAYER_STALE: 24000, GRACE: 3000, RETRY: 3000, BEAT: 250, DROP: 20000, AI: 2400, START: 1500, FIRST: 2500, LIST: 90000, DEAD: 600000 };
  static gap = null;
  // 電視搖球動畫要多久（跟畫面上的搖獎機一樣：先搖 shake 秒，再 1.2 秒滾出來亮號）
  static lead(st) { const gap = BgRoom.gap || G.GAPS[st.cfg.gap], shake = Math.max(950, gap - 3300); return Math.max(0, Math.min(gap - 300, shake + 1200)); }
  constructor(t, code, name) { Object.assign(this, { t, code, name, base: `bg/${code}`, meta: null, members: {}, seen: {}, view: null, st: null, connected: true, subs: [], cbs: new Set(), pend: null, closed: false, ep: 0 }); }
  get uid() { return this.t.uid; }
  get isHost() { return !!this.meta && this.meta.hostUid === this.uid; }
  get me() { return this.view && this.view.seats.find(s => s.uid === this.uid); }
  on(cb) { this.cbs.add(cb); }
  emit(w, x) { for (const c of this.cbs) c(w, x); }

  static async create(t, name, cfg, { fill = false, hide = false, tv = false } = {}) {
    BgRoom.sweep(t); let code = null;
    for (let i = 0; i < 20 && !code; i++) { const c = String(100000 + G.rnd(900000)); if ((await t.txn(`bglobby/${c}`, cur => (cur ? undefined : { h: t.uid, t: Date.now(), n: cfg.n, c: 1, name, hide, st: 'buy', w: cfg.need || 1 }))).committed) code = c; }
    if (!code) throw new Error('建立房間失敗，請再試一次');
    const r = new BgRoom(t, code, name); r.init = { cfg, fill }; r.hide = hide; r.tv = tv;
    await t.set(r.base + '/meta', { hostUid: t.uid, epoch: 1, hide });
    await r.enter(); return r;
  }
  static join(t, code, name) { return retry(() => BgRoom.join1(t, code, name)); }
  static async join1(t, code, name) {
    code = String(code).trim(); if (!/^\d{6}$/.test(code)) throw fatal('房號是 6 位數字');
    const [l, meta] = await Promise.all([t.get(`bglobby/${code}`), t.get(`bg/${code}/meta`)]);
    if (!l || !meta || Date.now() - l.t > BgRoom.T.DEAD) throw fatal('找不到這個房間，可能大家都離開、已經關閉了');
    const ms = (await t.get(`bg/${code}/members`)) || {};
    if (!ms[t.uid] && l.c >= l.n) throw fatal(`這間房已經滿了（${l.n} 人）`);
    const r = new BgRoom(t, code, name); r.joinAt = ms[t.uid] && ms[t.uid].join; await r.enter(); return r;
  }
  static listen(t, cb) { return t.on('bglobby', v => cb(Object.entries(v || {}).filter(([, x]) => !x.hide && x.n && Date.now() - x.t < BgRoom.T.LIST).map(([code, x]) => ({ code, ...x })).sort((a, b) => (a.c >= a.n) - (b.c >= b.n) || b.t - a.t))); }
  static async sweep(t) { try { for (const [c, v] of Object.entries((await t.get('bglobby')) || {})) if (Date.now() - v.t > BgRoom.T.DEAD + 60000) { await t.remove(`bg/${c}`); await t.remove(`bglobby/${c}`); } } catch { /* 別人清過了 */ } }

  async enter() {
    const { t, base } = this, me = `${base}/members/${t.uid}`; this.joinAt = this.joinAt || Date.now(); this.enterAt = Date.now();
    this.hello = () => (this.closed ? Promise.resolve() : t.update(me, { name: this.name, online: true, hb: t.stamp(), join: this.joinAt, ...(this.tv ? { tv: true } : {}) }));
    await this.hello(); t.onDisconnectSet(me + '/online', false);
    this.subs.push(
      t.onConnected(c => { if (this.closed) return; this.connected = c; if (!c) this.downAt = this.downAt || Date.now(); else { this.downAt = 0; this.fresh(); t.onDisconnectSet(me + '/online', false); this.hello().catch(() => {}); } this.emit('conn'); }),
      t.on(base + '/meta', v => this.onMeta(v)),
      t.on(base + '/members', v => {
        this.members = v || {}; const now = Date.now();
        for (const [u, m] of Object.entries(this.members)) { const s = this.seen[u] || (this.seen[u] = { hb: null, at: now, on: null }); if (s.hb !== m.hb) { s.hb = m.hb; s.at = now; } if (s.on !== m.online) { s.on = m.online; if (!m.online) s.off = now; } }
        this.emit('members');
      }),
      t.on(`${base}/pub`, v => { if (v && v.json) this.gotView(JSON.parse(v.json)); }),
      t.onLast(base + '/chat', 1, (k, v) => { if (v && this.chatReady) this.emit('chat', v); }),
    );
    setTimeout(() => { this.chatReady = true; }, 1500);
    this.lastHb = this.lastBeat = Date.now(); this.iv = setInterval(() => this.beat(), BgRoom.T.BEAT);
    this.wake = () => { if (this.closed || document.hidden) return; this.fresh(); if (!this.connected && t.reconnect) t.reconnect(); this.hello().catch(() => {}); };
    if (typeof document !== 'undefined') { document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.wake); addEventListener('pageshow', this.wake); }
  }
  fresh() { const now = Date.now(); for (const s of Object.values(this.seen)) s.at = now; this.freshAt = now; }
  isOn(uid) { if (uid === this.uid) return true; const m = this.members[uid], s = this.seen[uid]; return !!(m && m.online && s && Date.now() - s.at < BgRoom.T.PLAYER_STALE); }
  online() { return Object.entries(this.members).filter(([u]) => u !== this.uid && this.isOn(u)).sort((a, b) => a[1].join - b[1].join || (a[0] < b[0] ? -1 : 1)).map(([u]) => u); }

  beat() {
    if (this.closed) return; const now = Date.now(), T = BgRoom.T;
    if (now - this.lastBeat > 5000) this.fresh(); this.lastBeat = now; // 計時器被系統暫停過（手機鎖屏）
    if (now - this.lastHb >= T.HB && this.connected) { this.lastHb = now; this.ackAt = this.ackAt || now; const ok = () => { this.ackAt = 0; }; this.hello().then(ok, ok); }
    if (this.connected && this.ackAt && now - this.ackAt > 9000 && this.t.reconnect) { this.ackAt = 0; this.t.reconnect(); } // 看起來連著但沒有回音：自己重建連線
    if (!this.connected && this.downAt && now - this.downAt > 8000 && this.t.reconnect) { this.downAt = now; this.t.reconnect(); }
    if (this.pend && now - this.pend.at > T.RETRY && this.connected) this.push(this.pend);
    if (this.isHost) this.tick(now); else this.watchHost(now);
  }
  // 主持人不見了就接手：在線的人依進房順序錯開嘗試
  watchHost(now) {
    if (!this.meta || !this.connected || this.claiming || !this.members[this.uid] || (typeof document !== 'undefined' && document.hidden && !this.t.local)) return;
    const h = this.meta.hostUid, m = this.members[h], s = this.seen[h], T = BgRoom.T, base = Math.max((s && s.off) || 0, this.freshAt || 0, this.enterAt);
    const gone = !m || !m.online ? now - base - T.GRACE : s ? now - s.at - T.STALE : -1; if (gone < 0) return;
    const line = [this.uid, ...this.online()].filter(u => u !== h).sort((a, b) => this.members[a].join - this.members[b].join || (a < b ? -1 : 1)).indexOf(this.uid);
    if (gone >= line * T.GRACE * 0.8) this.takeover();
  }
  async takeover() {
    const old = this.meta; this.claiming = true;
    try { const r = await this.t.txn(this.base + '/meta', cur => (cur === null ? null : cur.hostUid !== old.hostUid || cur.epoch !== old.epoch ? undefined : { ...cur, hostUid: this.uid, epoch: cur.epoch + 1 })); if (r.committed && r.value) this.onMeta(r.value); } catch { this.fresh(); /* 原主持人其實還在 */ }
    this.claiming = false;
  }
  async onMeta(v) {
    if (this.closed) return; const gone = this.meta && !v; if (v && this.meta && v.epoch < this.meta.epoch) return; this.meta = v;
    if (gone) { this.stop(); this.emit('closed'); return; } if (!v) return;
    if (!this.isHost) { if (this.st) { this.st = null; this.wq = null; } if (this.unAct) { this.unAct(); this.unAct = null; } this.ep = 0; }
    else if (this.ep !== v.epoch) { this.ep = v.epoch; await this.beHost(v.epoch); }
    this.emit('meta');
  }
  async beHost(ep) {
    let s = null;
    if (!this.init) for (let i = 0; i < 5 && !s; i++) { try { s = await this.t.get(this.base + '/hostState'); if (!s) break; } catch { await new Promise(r => setTimeout(r, 400)); } }
    if (!this.isHost || this.meta.epoch !== ep || this.closed) return;
    if (s) this.st = JSON.parse(s.json); else { this.st = G.newGame(this.init ? this.init.cfg : G.DEFAULT_CFG); this.st.fill = !!(this.init && this.init.fill); G.newRound(this.st); if (!this.tv) G.addHuman(this.st, this.uid, this.name); }
    this.init = null; this.since = Date.now(); this.pace = {}; this.flush(); if (this.unAct) this.unAct(); const done = new Set();
    this.unAct = this.t.onChildAdded(this.base + '/actions', (k, v) => { if (done.has(k)) return; done.add(k); if (v) this.action(v.uid, v.a); this.t.remove(`${this.base}/actions/${k}`).catch(() => {}); });
  }

  // ---------- 主持人 ----------
  tick(now) {
    const st = this.st, T = BgRoom.T; if (!st || !this.connected || !this.members[this.uid]) return; let ch = false; const mark = () => { this.since = now; ch = true; };
    if (!!st.led !== !!this.tv) { st.led = !!this.tv; ch = true; }   // led：現在是電視帶頭開獎（手機收到球號就直接亮）
    // 名單：離開的人、斷線的人、新來的人
    for (const s of [...st.seats]) {
      if (s.ai) continue; const m = this.members[s.uid], out = !m && s.uid !== this.uid, off = out || !this.isOn(s.uid);
      if (m && m.name && m.name !== s.name) { s.name = m.name; ch = true; }
      if (!!s.off !== off || !!s.out !== out) { s.off = off; s.out = out; ch = true; }
      if (off) this.pace['o' + s.id] = this.pace['o' + s.id] || now; else delete this.pace['o' + s.id];
      // 還沒開始就離開：空出位子。已經買卡的人斷線：卡片照樣幫他對到這場結束
      if ((out && st.phase !== 'play') || (off && st.phase === 'buy' && !s.cards.length && now - this.pace['o' + s.id] > T.DROP)) { G.drop(st, s); ch = true; }
    }
    // 電視（搖獎機）只主持、不坐位子；別的裝置接手主持時也不會把電視排進座位
    for (const u of [this.uid, ...this.online()]) if (!this.members[u].tv && !(u === this.uid && this.tv) && !st.seats.some(s => s.uid === u) && G.addHuman(st, u, this.members[u].name)) ch = true;
    if (G.fit(st)) ch = true;
    if (st.phase === 'buy') {
      for (const s of st.seats) if (s.ai && !s.cards.length) { const k = 'a' + st.round + '_' + s.id; this.pace[k] = this.pace[k] || now + T.AI * (0.25 + Math.random()); if (now > this.pace[k]) { G.aiBuy(st, s); ch = true; } }
      // 電視／平板搖獎機主持（led）：大家準備好也不自動開始，主持人按「開始搖獎」才開始
      if (!st.led && G.canStart(st)) { this.okAt = this.okAt || now; if (now - this.okAt > T.START) { st.phase = 'play'; this.okAt = 0; mark(); } } else this.okAt = 0;
    } else if (st.phase === 'play') {
      const due = now - this.since >= (st.k ? BgRoom.gap || G.GAPS[st.cfg.gap] : T.FIRST);
      if (this.tv) {
        // 電視帶頭開獎：電視先自己搖球（下一顆早就洗好了），搖完、喊號的那一刻才把球號送出去，
        // 手機收到就直接亮號 → 大家跟著電視的節奏，不會手機比電視快
        if (!this.pend && due) { const lead = BgRoom.lead(st); this.pend = { k: st.k, n: st.deck[st.k], at: now + lead, start: now }; this.emit('pre', { n: this.pend.n, lead }); setTimeout(() => this.beat(), lead + 5); }
        if (this.pend && now >= this.pend.at) { if (this.pend.k === st.k) { G.draw(st); this.since = this.pend.start; ch = true; } this.pend = null; }
      } else if (due) { G.draw(st); mark(); }
    }
    else if (st.phase === 'end') { const hs = G.humans(st).filter(s => !s.off); if (hs.length && hs.every(s => s.ready)) { G.newRound(st); this.pace = {}; mark(); } }
    if (st.phase !== 'play') this.pend = null;
    if (ch) this.flush(); this.lobby(now);
  }
  lobby(now, force) {
    const st = this.st, v = { h: this.uid, w: G.needOf(st), n: st.cfg.n, c: G.humans(st).length, st: st.phase, name: this.name, hide: !!this.meta.hide }, j = JSON.stringify(v);
    if (force || j !== this.lob || now - (this.lobAt || 0) > 20000) { this.lob = j; this.lobAt = now; this.t.update(`bglobby/${this.code}`, { ...v, t: now }).catch(() => {}); }
  }
  action(uid, a) {
    const st = this.st, s = st && st.seats.find(x => x.uid === uid); if (!s || !a || !(a.q > (s.q || 0))) return; // q 越來越大：重送、亂序都只算一次
    s.q = a.q; if (a.r === st.round) { if (a.a === 'buy') G.buy(st, s, a.nos); else if (a.a === 'unbuy') G.unbuy(st, s); else if (a.a === 'ready' && a.ph === st.phase) G.ready(st, s); else if (a.a === 'unready' && st.phase === 'buy') s.ready = false; } this.flush();
  }
  // 房主的設定：人數、速度、電腦補位、不等人直接開始、請人離開
  ctl(o) {
    const st = this.st; if (!st) return;
    if (o.n) st.cfg.n = Math.max(G.MIN_N, G.humans(st).length, Math.min(G.MAX_N, o.n)); if (o.gap) st.cfg.gap = o.gap; if (G.NEEDS.includes(o.need) && st.phase === 'buy') st.cfg.need = o.need; if (o.fill != null) st.fill = o.fill;
    if (o.go) { if (!st.led) st.go = true; else if (G.allReady(st)) { st.go = true; st.phase = 'play'; this.okAt = 0; this.since = Date.now(); } }   // 搖獎機：按下就開始（要大家都準備好）
    if (o.next && st.phase === 'end') { G.newRound(st); this.pace = {}; this.since = Date.now(); }   // 電視搖獎機：直接開下一場
    if (o.kick) { const s = st.seats.find(x => x.id === o.kick); if (s && s.uid !== this.uid && !s.ai) { st.kick[s.uid] = 1; G.drop(st, s); } }
    G.fit(st); this.flush();
  }
  flush() { const st = this.st; st.rev++; st.ep = this.ep; const p = G.pub(st); this.wq = { hostState: { json: JSON.stringify(st) }, pub: { json: JSON.stringify(p) } }; this.gotView(JSON.parse(JSON.stringify(p))); this.pump(); }
  async pump() { // 一次只送一筆，塞車時只送最新的
    if (this.writing) return; this.writing = true;
    while (this.wq && this.st) { const up = this.wq; this.wq = null; let to; try { await Promise.race([this.t.update(this.base, up), new Promise(r => { to = setTimeout(r, 4000); })]); } catch (e) { console.warn('寫入失敗', e.message); } clearTimeout(to); }
    this.writing = false;
  }

  // ---------- 給畫面用 ----------
  gotView(v) {
    const o = this.view; if (this.closed || (o && (v.ep < o.ep || (v.ep === o.ep && v.rev <= o.rev)))) return; this.view = v; const m = this.me;
    if (this.pend && m && (m.q || 0) >= this.pend.a.q) this.pend = null;
    if (v.kick && v.kick[this.uid]) { this.emit('kicked'); return; }
    this.emit('view');
  }
  act(a) { this.q = Math.max(Date.now(), (this.q || 0) + 1); a = { ...a, q: this.q, r: this.view.round, ph: this.view.phase }; if (this.isHost && this.st) return this.action(this.uid, a); this.pend = { a }; this.push(this.pend); }
  push(p) { p.at = Date.now(); if (this.isHost && this.st) { this.pend = null; this.action(this.uid, p.a); } else this.t.push(this.base + '/actions', { uid: this.uid, a: p.a }).catch(() => {}); }
  say(text) { this.t.push(this.base + '/chat', { uid: this.uid, text }).catch(() => {}); }
  stop() { this.closed = true; clearInterval(this.iv); if (typeof document !== 'undefined') { document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.wake); removeEventListener('pageshow', this.wake); } if (this.unAct) this.unAct(); this.subs.forEach(u => u && u()); this.subs = []; }
  async leave() {
    if (this.closed) return; const { t, st, meta } = this, host = this.isHost, next = this.online()[0], now = Date.now();
    // 剛斷線不到一分鐘的人可能馬上回來，先不關房
    const maybe = Object.keys(this.members).some(u => u !== this.uid && !(this.view && this.view.kick && this.view.kick[u]) && !this.isOn(u) && now - Math.max((this.seen[u] && this.seen[u].off) || 0, 0) < 60000);
    this.stop(); this.wq = null; this.st = null;
    if (host && !next && !maybe) { await t.remove(`bglobby/${this.code}`).catch(() => {}); await t.remove(this.base).catch(() => {}); return; }
    if (host && st) { const s = st.seats.find(x => x.uid === this.uid); if (s) { if (st.phase === 'play') s.off = s.out = true; else G.drop(st, s); } st.rev++; await t.update(this.base, { hostState: { json: JSON.stringify(st) }, pub: { json: JSON.stringify(G.pub(st)) } }).catch(() => {}); }
    if (host && next) await t.update(this.base + '/meta', { hostUid: next, epoch: meta.epoch + 1 }).catch(() => {});
    await t.remove(`${this.base}/members/${this.uid}`).catch(() => {});
  }
  bye() { if (!this.closed) this.t.update(`${this.base}/members/${this.uid}`, { online: false }).catch(() => {}); }
}
