// 主持人：推進牌局、替電腦／斷線／超時的人出牌、把每個人的畫面送出去
// 單機和線上共用；線上時由房主的裝置執行，房主斷線就由下一位接手（見 room.js）
import { act, viewFor, waiting, newMatch } from './game.js';
import { aiAct } from './ai.js';

export class Host {
  /** send(st, views)：送出畫面；isOn(uid)：這位真人現在在不在線上 */
  constructor({ send, isOn = () => true, speed = 1, now = () => Date.now() }) { this.send = send; this.isOn = isOn; this.speed = speed; this.now = now; this.st = null; this.paused = false; this.miss = {}; }
  start(cfg, seats) { this.miss = {}; this.load(newMatch(cfg, seats)); }
  load(st) { this.st = st; this.mark(true); this.flush(); if (!this.iv) this.iv = setInterval(() => this.tick(), Math.max(10, 150 * Math.min(1, this.speed))); }
  stop() { clearInterval(this.iv); this.iv = null; this.st = null; }
  mark(fresh) { if (fresh || this.st.step !== this.mstep) { this.mstep = this.st.step; this.since = this.now(); this.rand = Math.random(); } }
  isAuto(i) { const s = this.st.seats[i]; return !!(s.ai || s.off || s.auto); }
  limit() { const t = this.st.cfg.timer; if (!t) return 0; return this.st.phase === 'claim' ? Math.min(t, 12) * 1000 : this.st.phase === 'end' ? 25000 : t * 1000; }
  // 剛發牌、剛吃碰時多留一點時間給動畫
  grace() { const e = this.st.ev.at(-1); const dealt = this.st.ev.some(x => x.t === 'deal') && !this.st.river.some(r => r.length) && !this.st.called; if (dealt && this.st.phase === 'play') return 4200; return e && ['chi', 'pon', 'kan', 'ting'].includes(e.t) ? 500 : 0; }
  wait(i) {
    const st = this.st, g = this.grace() * this.speed;
    if (st.phase === 'end') return st.seats[i].ai || st.seats[i].off ? 600 * this.speed : st.seats[i].auto ? 10000 * this.speed : this.limit(); // 託管：看完結算自動進下一局
    if (this.isAuto(i)) return g + (st.phase === 'claim' ? 550 : 700 + 700 * this.rand) * this.speed;
    if (st.phase === 'play' && st.ting[i]) { const v = viewFor(st, i); if (!v.opt.zimo) return g + 9000 * this.speed; } // 報聽後沒胡：玩家咪完牌會自己打出，這裡只是保險
    const l = this.limit(); return l ? l + g : 0;
  }
  tick() {
    const st = this.st; if (!st) return; if (this.paused) { this.pz = this.pz || this.now(); return; } if (this.pz) { this.since += this.now() - this.pz; this.pz = 0; }
    let ch = false;
    st.seats.forEach((s, i) => { if (s.ai) return; const off = !this.isOn(s.uid); if (!!s.off !== off) { s.off = off; ch = true; if (!off) { if (s.auto !== 1) s.auto = 0; this.miss[i] = 0; } } });
    if (st.phase !== 'over') {
      const t = this.now() - this.since;
      for (const i of waiting(st)) {
        const w = this.wait(i); if (!w || t < w) continue;
        const s = st.seats[i];
        if (!this.isAuto(i) && st.phase !== 'end' && !st.ting[i]) { this.miss[i] = (this.miss[i] || 0) + 1; if (this.miss[i] >= 2) s.auto = 2; }
        this.auto(i); ch = true; break;
      }
    }
    if (ch) { this.mark(); this.flush(); }
  }
  auto(i) {
    const st = this.st;
    if (st.phase === 'end') return act(st, i, { a: 'ready', step: st.step });
    const v = viewFor(st, i), human = !st.seats[i].ai && !st.seats[i].off && !st.seats[i].auto;
    let a = aiAct(v, st.seats[i].level || st.cfg.level);
    if (human && v.phase === 'claim' && a.a !== 'hu') a = { a: 'pass', step: st.step }; // 真人只是想太久：不替他吃碰
    if (!st.seats[i].ai && a.ting) delete a.ting;                                        // 也不替他報聽
    if (!act(st, i, a)) act(st, i, st.phase === 'claim' ? { a: 'pass', step: st.step } : { a: 'discard', k: st.drawn ?? st.hands[i][0], step: st.step });
  }
  // 玩家的動作。步數不符（重送、太晚）會被忽略，所以重送很安全
  action(i, a) {
    const st = this.st; if (!st || i < 0 || !a) return;
    const s = st.seats[i];
    // s.auto：1 = 自己按的託管（只有再按一次才會關）、2 = 連續超時暫時代打（自己一出手就恢復）
    if (a.a === 'auto') { const v = a.on ? 1 : 0; if ((s.auto || 0) !== v) { s.auto = v; this.miss[i] = 0; this.flush(); } return; }
    if (a.a === 'z') { if (s.z !== a.z) { s.z = a.z; this.flush(); } return; }
    if (act(st, i, a)) { this.miss[i] = 0; if (s.auto !== 1) s.auto = 0; this.mark(); this.flush(); }
  }
  views() {
    const st = this.st, t = this.now() - this.since, out = {};
    st.seats.forEach((s, i) => {
      if (s.ai) return; const v = viewFor(st, i);
      const l = this.limit(); if (l && waiting(st).includes(i)) v.ms = Math.max(0, l + this.grace() * this.speed - t);
      if (st.phase === 'play' && l) v.tms = Math.max(0, l - t);
      out[s.uid] = v;
    });
    return out;
  }
  flush() { if (this.st) { this.st.rev = (this.st.rev || 0) + 1; const vs = this.views(); for (const v of Object.values(vs)) v.rev = this.st.rev; this.send(this.st, vs); } }
}
