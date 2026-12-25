// 新遊戲共用的主持人與房間。遊戲只要提供規則 G：
//   newMatch(cfg, seats, prev) → st（含 phase、step；seats 沿用）   act(st, i, a, now) → 有變化嗎
//   tick(st, now, host) → 有變化嗎   viewFor(st, i) → 這個人看得到的畫面   join(st, member)（選用）中途加入
//   st.due：這個階段的截止時間（毫秒，主持人的時鐘），沒有就是不限時
import { MjRoom } from '../../../mahjong/src/room.js';

export const GRACE = 20000;
const shift = (o, d) => { for (const k in o) { const v = o[k]; if (v && typeof v === 'object') shift(v, d); else if (typeof v === 'number' && v > 1e12 && v < 1e13 && k !== 'gid') o[k] = v + d; } };
export function makeHost(G) {
  return class Host {
    constructor({ send, isOn = () => true, speed = 1, now = () => Date.now() }) { Object.assign(this, { send, isOn, speed, now, st: null, paused: false }); }
    begin(cfg, seats, prev) {
      const st = G.newMatch(cfg, seats.map(({ uid, name, z, ai, level, t, cap }) => ({ uid, name, z, ...(t != null ? { t, cap } : {}), ...(ai ? { ai, level } : {}) })), prev);
      Object.assign(st, { cfg, gid: this.now() + Math.floor(Math.random() * 1000), again: {} }); st.step = st.step || 0; st.rev = prev ? prev.rev : 0; return st;
    }
    start(cfg, seats) { this.load(this.begin(cfg, seats, null), true); }
    load(st, fresh) {
      // 換主持人（或大家都斷線後回來）：每台裝置的時鐘不一樣，把牌局裡記的時間全部平移到自己的時鐘，中斷的時間不算
      this.st = st; if (!fresh && st.now) { shift(st, this.now() - st.now); for (const s of st.seats) if (s.off) s.offAt = this.now(); }
      this.at = this.now(); this.flush(); if (!this.iv) this.iv = setInterval(() => this.tick(), Math.max(10, 200 * Math.min(1, this.speed)));
    }
    stop() { clearInterval(this.iv); this.iv = null; this.st = null; }
    tick() {
      const st = this.st; if (!st || this.paused) return; let ch = false;
      // off：斷線了，位子先留著；gone：離開超過 grace，才讓電腦代打（回來馬上交還）
      const now = this.now(); for (const s of st.seats) if (!s.ai) {
        const off = !this.isOn(s.uid) || !!s.kicked; if (!!s.off !== off) { s.off = off; s.offAt = 0; ch = true; } if (off && !s.offAt) s.offAt = now;
        const gone = off && (!!s.kicked || now - s.offAt >= (G.grace || GRACE) * this.speed); if (!!s.gone !== gone) { s.gone = gone; ch = true; }
      }
      if (st.phase === 'over') ch = this.rematch() || ch; else if (G.tick(this.st, this.now(), this)) ch = true;
      if (ch || (this.st.due && this.now() - this.st.now > 5000)) this.flush();   // 有計時的局面每 5 秒存一次，突然換主持人時鐘才不會倒退太多
    }
    // 結束後，還在線上的真人都按「再來一局」就直接開始
    rematch() {
      const st = this.st, hs = st.seats.map((s, i) => [s, i]).filter(([s]) => !s.ai && !s.off); if (!hs.length || !hs.every(([, i]) => st.again[i])) return false;
      this.st = this.begin(st.cfg, G.reseat ? G.reseat(st) : st.seats.filter(s => s.ai || !s.off), st); this.at = this.now(); return true;
    }
    action(i, a) {
      const st = this.st; if (!st || i < 0 || !a || st.seats[i].kicked) return;
      if (a.a === 'again') { if (st.phase === 'over' && !st.again[i]) { st.again[i] = 1; this.rematch(); this.flush(); } return; }
      if (st.phase !== 'over' && G.act(st, i, a, this.now())) this.flush();
    }
    kick(uid) { const s = this.st && this.st.seats.find(x => x.uid === uid); if (s) { s.kicked = s.off = true; this.flush(); } }
    flush() {
      const st = this.st; if (!st) return; const now = this.now(); st.now = now; st.rev = (st.rev || 0) + 1; st.left = st.due ? Math.max(0, st.due - now) : null; const out = {};
      st.seats.forEach((s, i) => {
        if (s.ai || s.kicked) return; const v = G.viewFor(st, i);
        out[s.uid] = { ...v, you: i, gid: st.gid, rev: st.rev, step: st.step, phase: st.phase, cfg: st.cfg, ms: st.left, again: st.again, seats: v.seats || st.seats.map(({ uid, name, z, ai, off, gone, kicked, level }) => ({ uid, name, z, ai, off, gone, kicked, level })) };
      });
      this.send(st, out);
    }
  };
}
export function makeRoom(G) {
  return class extends MjRoom {
    static Host = makeHost(G); static SALT = 'pk-' + G.id;
    get kicked() { return (this.meta && this.meta.cfg && this.meta.cfg.kicked) || []; }
    roster() { return super.roster().filter(m => !this.kicked.includes(m.uid)); }
    async kick(uid) { if (!this.isHost) return; await this.setCfg({ ...this.meta.cfg, kicked: [...this.kicked, uid] }); if (this.host) this.host.kick(uid); }
    adopt() {
      const st = this.host && this.host.st; if (!st) return; let ch = false;
      for (const s of st.seats) { const m = s.uid && this.members[s.uid]; if (m && m.name && m.name !== s.name) { s.name = m.name; ch = true; } }   // 開局那一瞬間名字還沒更新到，或中途改名：補上
      if (!G.join || st.phase === 'over') { if (ch) this.host.flush(); return; }
      for (const m of this.roster()) if (m.on && !st.seats.some(s => s.uid === m.uid) && st.seats.filter(s => !s.off && !s.ai).length < G.max && G.join(st, { uid: m.uid, name: m.name, z: m.z })) ch = true;
      if (ch) this.host.flush();
    }
    // 即時筆跡：只有主持人指定的那個人（pen）可以寫。先寫 pen 再送畫面，畫的人看到畫面時一定已經有權限
    write(st, vs) {
      if (G.pen) { const p = G.pen(st), k = p ? p.uid + p.id : ''; if (k !== this.penKey) { this.penKey = k; const no = () => {}; if (p) this.t.set(this.base + '/pen', p.uid).catch(no); else this.t.remove(this.base + '/pen').catch(no); if (p && this.inkId && this.inkId !== p.id) this.t.remove(`${this.base}/ink/${this.inkId}`).catch(no); if (p) this.inkId = p.id; } }
      super.write(st, vs);
    }
    dropHost() { super.dropHost(); this.penKey = null; }
    ink(id, cb) { return this.t.onChildAdded(`${this.base}/ink/${id}`, (k, v) => { if (v && v.d) cb(JSON.parse(v.d)); }); }
    draw(id, op) { return this.t.push(`${this.base}/ink/${id}`, { d: JSON.stringify(op) }); }
  };
}
