// 大老二、鬥地主共用的主持人：推進牌局、替電腦／斷線／超時的人出牌、把每個人的畫面送出去
// 介面跟麻將、排7接龍的 Host 一樣，線上房間（mahjong/src/room.js）可以直接共用
// G：該遊戲的規則模組 { act, viewFor, waiting, newMatch }，AI：{ aiAct }
export function makeHost(G, AI) {
  return class Host {
    constructor({ send, isOn = () => true, speed = 1, now = () => Date.now() }) { Object.assign(this, { send, isOn, speed, now, st: null, paused: false, miss: {} }); }
    start(cfg, seats) { this.miss = {}; this.load(G.newMatch(cfg, seats)); }
    load(st) { this.st = st; this.mark(true); if (st.el > 0 && st.elStep === st.step) this.since = this.now() - st.el; // 換房主：倒數接著算
      this.flush(); if (!this.iv) this.iv = setInterval(() => this.tick(), Math.max(10, 100 * Math.min(1, this.speed))); }
    stop() { clearInterval(this.iv); this.iv = null; this.st = null; }
    mark(fresh) { if (fresh || this.st.step !== this.mstep) { this.mstep = this.st.step; this.since = this.now(); this.rand = Math.random(); } }
    isAuto(i) { const s = this.st.seats[i]; return !!(s.ai || s.off || s.auto); }
    limit() { const t = this.st.cfg.timer; return t ? t * 1000 : 0; }
    grace() { const e = this.st.ev[this.st.ev.length - 1]; return e && (e.t === 'deal' || e.t === 'redeal') ? 1400 : e && e.t === 'lord' ? 1600 : e && e.t === 'clear' ? 700 : 450; }
    wait(i) {
      const g = this.grace() * this.speed;
      if (this.isAuto(i)) return g + (650 + 750 * this.rand) * this.speed;
      const l = this.limit(); return l ? l + g : 0;
    }
    tick() {
      const st = this.st; if (!st || this.paused) return; let ch = false;
      st.seats.forEach((s, i) => { if (s.ai) return; const off = !this.isOn(s.uid); if (!!s.off !== off) { s.off = off; ch = true; if (!off) this.miss[i] = 0; } });
      if (st.phase === 'play' || st.phase === 'bid') {
        const t = this.now() - this.since;
        for (const i of G.waiting(st)) {
          const w = this.wait(i); if (!w || t < w) continue;
          if (!this.isAuto(i)) { this.miss[i] = (this.miss[i] || 0) + 1; if (this.miss[i] >= 2) st.seats[i].auto = 2; } // 連續兩次超時就託管
          this.auto(i); ch = true; break;
        }
      }
      if (ch) { this.mark(); this.flush(); }
    }
    auto(i) {
      const st = this.st, v = G.viewFor(st, i), s = st.seats[i];
      const a = AI.aiAct(v, s.ai ? s.level || st.cfg.level : 'normal');
      if (a && G.act(st, i, a)) return;
      // 保險：電腦想的動作不合法時，能過就過、不能過就出最小一張、叫分就不叫
      const o = v.opt || {};
      if (o.bid) G.act(st, i, { a: 'bid', v: 0, step: st.step });
      else if (o.pass) G.act(st, i, { a: 'pass', step: st.step });
      else G.act(st, i, { a: 'play', ks: [v.hand.find(k => G.act({ ...JSON.parse(JSON.stringify(st)) }, i, { a: 'play', ks: [k], step: st.step }))].filter(k => k != null), step: st.step });
    }
    action(i, a) {
      const st = this.st; if (!st || i < 0 || !a) return; const s = st.seats[i];
      if (a.a === 'auto') { const v = a.on ? 1 : 0; if ((s.auto || 0) !== v) { s.auto = v; this.miss[i] = 0; this.flush(); } return; }
      if (a.a === 'z') { if (s.z !== a.z) { s.z = a.z; this.flush(); } return; }
      if (G.act(st, i, a)) { this.miss[i] = 0; if (s.auto !== 1) s.auto = 0; this.mark(); this.flush(); }
    }
    views() {
      const st = this.st, t = this.now() - this.since, out = {}, l = this.limit(), ms = l ? Math.max(0, l + this.grace() * this.speed - t) : 0;
      st.seats.forEach((s, i) => { if (s.ai) return; const v = G.viewFor(st, i); if (l && (st.phase === 'play' || st.phase === 'bid')) v.ms = ms; out[s.uid] = v; });
      return out;
    }
    flush() { if (this.st) { this.st.rev = (this.st.rev || 0) + 1; this.st.el = Math.max(0, this.now() - this.since); this.st.elStep = this.st.step; const vs = this.views(); for (const v of Object.values(vs)) v.rev = this.st.rev; this.send(this.st, vs); } }
  };
}
