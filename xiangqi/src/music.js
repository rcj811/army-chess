// 背景音樂《山水清音》（原創）：古箏、竹笛、琵琶，全部用程式合成，D 宮五聲音階
// 古箏、琵琶用 Karplus-Strong 撥弦；竹笛用振盪器＋氣音＋顫音＋滑音；再加山谷殘響
const BPM = 70, BEAT = 60 / BPM, BAR = BEAT * 4;
// 音階（A2 起）：A B D E F# 循環
const NOTES = [110, 123.47, 146.83, 164.81, 185, 220, 246.94, 293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880, 987.77, 1174.66, 1318.51];
const f = i => NOTES[Math.max(0, Math.min(NOTES.length - 1, i))];

// ===== 曲子（[音, 拍]，null 是休止） =====
const MEL_A = [
  [10, 1.5], [11, 0.5], [12, 1], [13, 1], [12, 2], [10, 1], [11, 1],
  [9, 1.5], [10, 0.5], [9, 1], [8, 1], [7, 3], [null, 1],
  [10, 1], [12, 1], [13, 1.5], [15, 0.5], [14, 2], [13, 1], [12, 1],
  [11, 1], [12, 0.5], [11, 0.5], [10, 1], [8, 1], [10, 3], [null, 1],
];
const MEL_A2 = [ // 第二次：高八度的句尾、加花
  [12, 1.5], [13, 0.5], [15, 1], [14, 0.5], [13, 0.5], [12, 2], [10, 1], [11, 1],
  [9, 1], [10, 0.5], [11, 0.5], [9, 1], [8, 1], [7, 3], [null, 1],
  [10, 1], [12, 1], [13, 1], [15, 1], [17, 2], [15, 1], [13, 1],
  [12, 1], [13, 0.5], [12, 0.5], [10, 1], [11, 1], [12, 3], [null, 1],
];
const MEL_B = [
  [12, 1], [12, 0.5], [13, 0.5], [15, 1], [13, 1], [12, 1.5], [11, 0.5], [10, 2],
  [11, 1], [13, 1], [12, 1], [10, 1], [9, 2], [8, 2],
  [7, 1], [9, 1], [10, 1], [12, 1], [13, 1.5], [15, 0.5], [14, 1], [13, 1],
  [12, 1], [10, 1], [11, 0.5], [10, 0.5], [8, 1], [7, 4],
];
// 每小節的和聲根音（低音區）
const ROOT_A = [2, 1, 4, 2, 0, 3, 1, 2];
const ROOT_B = [2, 0, 1, 4, 2, 3, 0, 2];
const ARP = [0, 3, 5, 7, 8, 7, 5, 3]; // 古箏分解和弦（八分音符）

let ac = null, out = null, verb = null, playing = false, timer = null, nextT = 0, events = [], idx = 0, loopStart = 0, loopLen = 0;
const cache = new Map();

function reverbIR(a, sec = 3.2) {
  const n = Math.floor(a.sampleRate * sec), b = a.createBuffer(2, n, a.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6) * (i < a.sampleRate * 0.02 ? i / (a.sampleRate * 0.02) : 1); }
  return b;
}
function setup(a) {
  if (out) return;
  ac = a;
  out = a.createGain(); out.gain.value = 0.0001;
  // 濾掉撥弦雜訊造成的低頻轟隆聲
  const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 95; hp.Q.value = 0.7;
  const hp2 = a.createBiquadFilter(); hp2.type = 'highpass'; hp2.frequency.value = 95; hp2.Q.value = 0.7;
  const bus = a.createGain(); out.connect(hp).connect(hp2).connect(bus);
  const dry = a.createGain(); dry.gain.value = 0.8;
  verb = a.createConvolver(); verb.buffer = reverbIR(a);
  const wet = a.createGain(); wet.gain.value = 0.45;
  bus.connect(dry).connect(a.destination);
  bus.connect(verb).connect(wet).connect(a.destination);
}

// 撥弦樣本（古箏：亮而長；琵琶：比較脆、短）
function string(freq, kind) {
  const key = kind + freq.toFixed(1); if (cache.has(key)) return cache.get(key);
  const sr = ac.sampleRate, dur = kind === 'zheng' ? 3.2 : 1.6;
  const buf = ac.createBuffer(1, Math.floor(sr * dur), sr), d = buf.getChannelData(0);
  const N = Math.max(2, Math.round(sr / freq)); const ring = new Float32Array(N);
  // 撥的位置不同，起始波形不同（琵琶用指甲彈，比較尖）
  for (let i = 0; i < N; i++) { const x = i / N; ring[i] = (Math.random() * 2 - 1) * 0.6 + (kind === 'pipa' ? (x < 0.15 ? x / 0.15 : (1 - x) / 0.85) * 1.2 - 0.6 : Math.sin(x * Math.PI * 2) * 0.5); }
  const decay = kind === 'zheng' ? 0.9975 : 0.993, bright = kind === 'zheng' ? 0.5 : 0.62;
  for (let i = 0, j = 0; i < d.length; i++, j = (j + 1) % N) {
    const nx = (j + 1) % N; d[i] = ring[j];
    ring[j] = (ring[j] * bright + ring[nx] * (1 - bright)) * decay;
  }
  // 琴身共鳴：一點點低頻
  cache.set(key, buf); return buf;
}
function pluck(t, freq, kind, vol, { bend = 0, vib = 0 } = {}) {
  const s = ac.createBufferSource(); s.buffer = string(freq, kind);
  const g = ac.createGain(); g.gain.value = vol;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = kind === 'zheng' ? 3800 : 6000;
  s.connect(lp).connect(g).connect(out);
  // 古箏的按音（往上推弦）與揉弦
  if (bend) { s.playbackRate.setValueAtTime(1, t + 0.25); s.playbackRate.linearRampToValueAtTime(Math.pow(2, bend / 12), t + 0.5); }
  if (vib) {
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(vib, t + 0.6);
    l.connect(lg).connect(s.playbackRate); l.start(t); l.stop(t + 3);
  }
  s.start(t); s.stop(t + (kind === 'zheng' ? 3.2 : 1.6));
}
// 竹笛：基音＋泛音＋氣音，起音帶滑音，長音有顫音
function dizi(t, freq, dur, vol = 0.11, slide = true) {
  const end = t + dur;
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.07); g.gain.setValueAtTime(vol * 0.9, Math.max(t + 0.08, end - 0.12)); g.gain.linearRampToValueAtTime(0.0001, end + 0.05);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
  g.connect(lp).connect(out);
  const oscs = [];
  for (const [mul, type, a] of [[1, 'sine', 1], [2, 'sine', 0.28], [3, 'triangle', 0.08], [1, 'triangle', 0.22]]) {
    const o = ac.createOscillator(); o.type = type; const og = ac.createGain(); og.gain.value = a;
    if (slide) { o.frequency.setValueAtTime(freq * mul * 0.94, t); o.frequency.exponentialRampToValueAtTime(freq * mul, t + 0.09); } else o.frequency.value = freq * mul;
    o.connect(og).connect(g); oscs.push(o);
  }
  // 顫音（長音才有，慢慢加深）
  if (dur > 0.5) {
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.6;
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(0, t + 0.3); lg.gain.linearRampToValueAtTime(freq * 0.012, t + Math.min(dur, 1));
    l.connect(lg); oscs.forEach(o => lg.connect(o.frequency)); l.start(t); l.stop(end + 0.1);
  }
  // 氣音與笛膜的沙沙聲
  const n = Math.floor(ac.sampleRate * (dur + 0.1)), nb = ac.createBuffer(1, n, ac.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < n; i++) nd[i] = Math.random() * 2 - 1;
  const ns = ac.createBufferSource(); ns.buffer = nb;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq * 2.2; bp.Q.value = 2.5;
  const ng = ac.createGain(); ng.gain.setValueAtTime(vol * 0.5, t); ng.gain.linearRampToValueAtTime(vol * 0.12, t + 0.15); ng.gain.linearRampToValueAtTime(0.0001, end);
  ns.connect(bp).connect(ng).connect(out); ns.start(t); ns.stop(end + 0.1);
  oscs.forEach(o => { o.start(t); o.stop(end + 0.1); });
}
// 木魚、小鑼
function muyu(t, vol = 0.08) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(820, t); o.frequency.exponentialRampToValueAtTime(600, t + 0.08);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.15);
}
function gong(t, vol = 0.07) {
  for (const [fq, a, d] of [[196, 1, 3.5], [293, 0.5, 2.5], [415, 0.25, 1.8]]) {
    const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(fq * 1.01, t); o.frequency.linearRampToValueAtTime(fq, t + 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out); o.start(t); o.stop(t + d);
  }
}

// ===== 把整首曲子排成事件表（相對時間） =====
function compose() {
  const ev = []; let t = 0;
  const add = (time, fn) => ev.push({ time, fn });
  const melody = (mel, inst, t0) => {
    let x = t0;
    for (const [n, b] of mel) {
      const d = b * BEAT;
      if (n != null) {
        const fq = f(n), at = x;
        if (inst === 'dizi') add(at, T => dizi(T, fq, d * 0.96, 0.1, b >= 1));
        else if (inst === 'pipa') {
          // 琵琶：長音用輪指（快速連彈）
          if (b >= 1) { const k = Math.floor(d / 0.075); for (let i = 0; i < k; i++) add(at + i * 0.075, T => pluck(T, fq, 'pipa', 0.22 * (0.75 + Math.random() * 0.3) * (i === 0 ? 1.4 : 1))); }
          else add(at, T => pluck(T, fq, 'pipa', 0.28));
        } else add(at, T => pluck(T, fq, 'zheng', 0.24, { vib: b >= 2 ? 0.006 : 0, bend: b >= 3 && Math.random() < 0.5 ? 2 : 0 }));
      }
      x += d;
    }
    return x;
  };
  const accomp = (roots, t0, { soft = 1, wood = false } = {}) => {
    roots.forEach((r, bar) => {
      const b0 = t0 + bar * BAR;
      add(b0, T => pluck(T, f(r), 'zheng', 0.11 * soft, { vib: 0.004 }));          // 低音
      ARP.forEach((st, i) => { if (i === 0) return; add(b0 + i * BEAT / 2, T => pluck(T, f(r + st), 'zheng', (0.07 + (i === 4 ? 0.03 : 0)) * soft)); });
      if (wood) { add(b0, T => muyu(T, 0.06)); add(b0 + BEAT * 2, T => muyu(T, 0.04)); }
    });
    return t0 + roots.length * BAR;
  };
  const gliss = (t0, from = 5, to = 17, up = true) => { // 古箏刮奏
    const n = to - from; for (let i = 0; i <= n; i++) { const k = up ? from + i : to - i; add(t0 + i * 0.045, T => pluck(T, f(k), 'zheng', 0.1 + i * 0.006)); }
  };
  // 引子：小鑼＋刮奏＋古箏散板
  add(0, T => gong(T, 0.06)); gliss(0.2);
  t = 1.4;
  t = melody([[12, 2], [10, 1], [11, 1], [9, 3], [null, 1]], 'zheng', t);
  // A：竹笛主旋律
  accomp(ROOT_A, t, { soft: 0.9 }); t = melody(MEL_A, 'dizi', t);
  // A'：竹笛加花、古箏在後面應和
  gliss(t - 0.6, 7, 15);
  accomp(ROOT_A, t); t = melody(MEL_A2, 'dizi', t);
  // B：琵琶輪指，木魚打拍子
  add(t, T => gong(T, 0.04));
  accomp(ROOT_B, t, { soft: 0.8, wood: true }); t = melody(MEL_B, 'pipa', t);
  // A 再現：古箏主奏，笛子尾聲長音
  accomp(ROOT_A, t, { soft: 0.7 }); t = melody(MEL_A, 'zheng', t);
  add(t, T => dizi(T, f(12), BEAT * 4, 0.08)); gliss(t + 0.4, 17, 5, false);
  t += BAR * 2;
  ev.sort((a, b) => a.time - b.time);
  return { ev, len: t };
}

function tick() {
  if (!playing) return;
  const now = ac.currentTime, ahead = now + 0.5;
  while (true) {
    if (idx >= events.length) { idx = 0; loopStart += loopLen; }
    const e = events[idx]; const at = loopStart + e.time;
    if (at > ahead) break;
    if (at >= now - 0.05) { try { e.fn(at); } catch { /* 單一音出錯就跳過 */ } }
    idx++;
  }
}

export const music = {
  start(a) {
    if (playing) return;
    setup(a);
    if (!events.length) { const c = compose(); events = c.ev; loopLen = c.len; }
    playing = true; idx = 0; loopStart = a.currentTime + 0.3;
    out.gain.cancelScheduledValues(a.currentTime); out.gain.setValueAtTime(0.0001, a.currentTime); out.gain.exponentialRampToValueAtTime(0.55, a.currentTime + 2);
    timer = setInterval(tick, 120); tick();
  },
  stop() {
    if (!playing) return; playing = false; clearInterval(timer);
    const t = ac.currentTime; out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0.0001, t + 0.8);
  },
  get playing() { return playing; },
};
// 測試用：把整首排進離線的 AudioContext（不放進遊戲流程）
export function scheduleAll(a, t0 = 0.2) {
  setup(a); out.gain.value = 0.55;
  const c = compose(); for (const e of c.ev) e.fn(t0 + e.time);
  return c.len;
}
