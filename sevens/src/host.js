// 主持人：推進牌局、替電腦／斷線／超時的人出牌、把每個人的畫面送出去
// 介面跟麻將的 Host 一樣，線上房間（mahjong/src/room.js）可以直接共用
import { act, viewFor, waiting, newMatch } from './game.js';
import { aiAct } from './ai.js';

export class Host {
  constructor({ send, isOn = () => true, speed = 1, now = () => Date.now() }) { Object.assign(this, { send, isOn, speed, now, st: null, paused: false, miss: {} }); }
  start(cfg, seats) { this.miss = {}; this.load(newMatch(cfg, seats)); }
  load(st) { this.st = st; this.mark(true); if (st.el > 0 && st.elStep === st.step) this.since = this.now() - st.el; // 換房主：倒數接著算，不重來
    this.flush(); if (!this.iv) this.iv = setInterval(() => this.tick(), Math.max(10, 100 * Math.min(1, this.speed))); }
  stop() { clearInterval(this.iv); this.iv = null; this.st = null; }
  mark(fresh) { if (fresh || this.st.step !== this.mstep) { this.mstep = this.st.step; this.since = this.now(); this.rand = Math.random(); } }
  isAuto(i) { const s = this.st.seats[i]; return !!(s.ai || s.off || s.auto); }
  limit() { const t = this.st.cfg.timer; return t ? t * 1000 : 0; }
  // 開局發牌動畫多留一點時間
  grace() { return this.st.ev.length === 1 && this.st.ev[0].t === 'deal' ? 900 : 450; }
  wait(i) {
    const g = this.grace() * this.speed;
    if (this.isAuto(i)) return g + (550 + 650 * this.rand) * this.speed;
    const l = this.limit(); return l ? l + g : 0;
  }
  tick() {
    const st = this.st; if (!st || this.paused) return; let ch = false;
    st.seats.forEach((s, i) => { if (s.ai) return; const off = !this.isOn(s.uid); if (!!s.off !== off) { s.off = off; ch = true; if (!off) this.miss[i] = 0; /* 回來只清超時次數；託管要自己按「取消託管」 */ } });
    if (st.phase === 'play') {
      const t = this.now() - this.since;
      for (const i of waiting(st)) {
        const w = this.wait(i); if (!w || t < w) continue;
        if (!this.isAuto(i)) { this.miss[i] = (this.miss[i] || 0) + 1; if (this.miss[i] >= 2) st.seats[i].auto = 2; } // 連續兩次超時就託管
        this.auto(i); ch = true; break;
      }
    }
    if (ch) { this.mark(); this.flush(); }
  }
  auto(i) {
    const st = this.st, v = viewFor(st, i), s = st.seats[i];
    const a = aiAct(v, s.ai ? s.level || st.cfg.level : 'normal');
    if (!a || !act(st, i, a)) { const o = v.opt || {}; act(st, i, o.play ? { a: 'play', k: o.play[0], step: st.step } : { a: 'cover', k: v.hand[0], step: st.step }); }
  }
  // 玩家的動作。步數不符（重送、太晚）會被忽略，所以重送很安全
  action(i, a) {
    const st = this.st; if (!st || i < 0 || !a) return; const s = st.seats[i];
    if (a.a === 'auto') { const v = a.on ? 1 : 0; if ((s.auto || 0) !== v) { s.auto = v; this.miss[i] = 0; this.flush(); } return; }
    if (a.a === 'z') { if (s.z !== a.z) { s.z = a.z; this.flush(); } return; }
    if (act(st, i, a)) { this.miss[i] = 0; if (s.auto !== 1) s.auto = 0; this.mark(); this.flush(); }
  }
  views() {
    const st = this.st, t = this.now() - this.since, out = {}, l = this.limit(), ms = l ? Math.max(0, l + this.grace() * this.speed - t) : 0;
    st.seats.forEach((s, i) => { if (s.ai) return; const v = viewFor(st, i); if (l && st.phase === 'play') v.ms = ms; out[s.uid] = v; });
    return out;
  }
  flush() { if (this.st) { this.st.rev = (this.st.rev || 0) + 1; this.st.el = Math.max(0, this.now() - this.since); this.st.elStep = this.st.step; const vs = this.views(); for (const v of Object.values(vs)) v.rev = this.st.rev; this.send(this.st, vs); } }
}
