// 主持人：推進牌局、替電腦／斷線／超時的人出牌、把每個人的畫面送出去
// 介面跟麻將的 Host 一樣，線上房間（mahjong/src/room.js）可以直接共用
import { act, viewFor, waiting, newMatch, options } from './game.js';
import { aiAct, TRAIT } from './ai.js';

export class Host {
  constructor({ send, isOn = () => true, speed = 1, now = () => Date.now() }) { Object.assign(this, { send, isOn, speed, now, st: null, paused: false, miss: {}, plan: {} }); }
  start(cfg, seats) { this.miss = {}; this.load(newMatch(cfg, seats)); }
  load(st) { this.st = st; this.mark(true); this.flush(); if (!this.iv) this.iv = setInterval(() => this.tick(), Math.max(10, 100 * Math.min(1, this.speed))); }
  stop() { clearInterval(this.iv); this.iv = null; this.st = null; }
  mark(fresh) { if (fresh || this.st.step !== this.mstep) { this.mstep = this.st.step; this.since = this.now(); this.rand = Math.random(); this.plan = {}; } }
  isAuto(i) { const s = this.st.seats[i]; return !!(s.ai || s.off || s.auto); }
  level(i) { return this.st.seats[i].level || this.st.cfg.level; }
  limit() { const t = this.st.cfg.timer; return !t ? 0 : this.st.phase === 'end' ? 20000 : t * 1000; }
  // 依剛剛發生的事，留時間給動畫和搶出、抓人
  grace() {
    const st = this.st, last = st.ev.slice(-4), has = t => last.some(e => e.t === t); if (st.phase !== 'play') return 0;
    if (st.ev.length === 1) return 600 + 130 * st.n * 3;
    const d = last.filter(e => e.t === 'draw').at(-1), e = st.ev.at(-1); let g = 0;
    if (e.t === 'draw' && e.hit) g = 500 + Math.min(10, d.n) * 90; else if (has('swap') || has('rotate')) g = 1300; else if (['plus', 'rev', 'skip'].includes(e.t)) g = 500; else if (has('chal')) g = 1300;
    if (st.risk != null) g = Math.max(g, 1700);
    return g;
  }
  wait(i) {
    const st = this.st, g = this.grace() * this.speed;
    if (st.phase === 'end') return st.seats[i].ai || st.seats[i].off ? 500 * this.speed : st.seats[i].auto ? 6000 * this.speed : this.limit();
    if (this.isAuto(i)) return g + (st.drawn != null ? 650 : 850 + 750 * this.rand) * this.speed;
    const l = this.limit(); return l ? l + g : 0;
  }
  tick() {
    const st = this.st; if (!st || this.paused) return; let ch = false;
    st.seats.forEach((s, i) => { if (s.ai) return; const off = !this.isOn(s.uid); if (!!s.off !== off) { s.off = off; ch = true; if (!off) { if (s.auto !== 1) s.auto = 0; this.miss[i] = 0; } } });
    if (st.phase !== 'over') {
      const t = this.now() - this.since;
      if (st.phase === 'play' && this.reflex(t)) ch = true;
      else for (const i of waiting(st)) {
        const w = this.wait(i); if (!w || t < w) continue; const s = st.seats[i];
        if (!this.isAuto(i) && st.phase === 'play') { this.miss[i] = (this.miss[i] || 0) + 1; if (this.miss[i] >= 2) s.auto = 2; }
        this.auto(i); ch = true; break;
      }
    }
    if (ch) { this.mark(); this.flush(); }
  }
  // 電腦的即時反應：抓沒喊的人、補喊、搶出。每個情況只決定一次要不要做、多久後做
  reflex(t) {
    const st = this.st; if (st.risk == null && !st.cfg.jump) return false;
    for (let i = 0; i < st.n; i++) {
      if (!this.isAuto(i)) continue; const o = options(st, i); if (!o) continue; const T = TRAIT[this.level(i)] || TRAIT.normal;
      for (const [k, on, p, a] of [['call', st.risk === i, 0.35, () => ({ a: 'call' })], ['catch', o.catch != null, T.catch, () => ({ a: 'catch', s: st.risk })], ['jump', !!o.jump, T.jump, () => ({ a: 'play', k: o.jump[0], step: st.step, call: Math.random() < T.call, to: st.hands.map((h, j) => [j === i ? 999 : h.length, j]).sort((x, y) => x[0] - y[0])[0][1] })]]) {
        if (!on || (k === 'jump' && !st.seats[i].ai)) continue; const key = `${k}${i}`;
        if (!(key in this.plan)) this.plan[key] = Math.random() < p ? (k === 'jump' ? 450 + Math.random() * 600 : 1250 + Math.random() * 1500) * this.speed : Infinity;
        if (t >= this.plan[key]) { this.plan[key] = Infinity; if (act(st, i, a())) return true; }
      }
    }
    return false;
  }
  auto(i) {
    const st = this.st; if (st.phase === 'end') return act(st, i, { a: 'ready', step: st.step });
    const v = viewFor(st, i), human = !this.isAuto(i); let a = null;
    if (human) a = v.opt.take ? { a: 'take', step: st.step } : v.opt.pass ? { a: 'pass', step: st.step } : null; // 真人只是想太久：能摸就摸，不替他質疑
    a = a || aiAct(v, st.seats[i].ai ? this.level(i) : 'normal');
    if (!act(st, i, a)) act(st, i, { a: v.opt.take ? 'take' : v.opt.pass ? 'pass' : 'draw', step: st.step });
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
    st.seats.forEach((s, i) => { if (s.ai) return; const v = viewFor(st, i); if (l && st.phase !== 'over') v.ms = ms; out[s.uid] = v; });
    return out;
  }
  flush() { if (this.st) { this.st.rev = (this.st.rev || 0) + 1; const vs = this.views(); for (const v of Object.values(vs)) v.rev = this.st.rev; this.send(this.st, vs); } }
}
