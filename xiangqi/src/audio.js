// 音效：全部用程式合成（古箏撥弦、木頭落子、銅鑼）
let ac = null, on = true, zhengTimer = null;
try { on = localStorage.getItem('xq_sound') !== '0'; } catch { /* 無痕 */ }
const ctx = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; };
let unlocked = false;

// 古箏：Karplus-Strong 撥弦
function pluck(freq, vol = 0.18, delay = 0, decay = 0.996) {
  if (!on || !unlocked) return;
  try {
    const a = ctx(), sr = a.sampleRate, dur = 2.2;
    const buf = a.createBuffer(1, Math.floor(sr * dur), sr), d = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / freq)); const ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    for (let i = 0, j = 0; i < d.length; i++, j = (j + 1) % N) { const nx = (j + 1) % N; const v = (ring[j] + ring[nx]) * 0.5 * decay; d[i] = ring[j]; ring[j] = v; }
    const s = a.createBufferSource(); s.buffer = buf;
    const g = a.createGain(); g.gain.value = vol;
    const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3200;
    s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + delay);
  } catch { /* 不支援 */ }
}
function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
  if (!on || !unlocked) return;
  try {
    const a = ctx(), t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
  } catch { /* 不支援 */ }
}
function noise(dur, freq, vol = 0.15, delay = 0, q = 1) {
  if (!on || !unlocked) return;
  try {
    const a = ctx(), t = a.currentTime + delay;
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const s = a.createBufferSource(); s.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = a.createGain(); g.gain.value = vol;
    s.connect(f).connect(g).connect(a.destination); s.start(t);
  } catch { /* 不支援 */ }
}
// 五聲音階（宮商角徵羽）
const PENTA = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880];

export const sfx = {
  select: () => { noise(0.05, 2400, 0.18, 0, 4); tone(1300, 900, 0.05, 'triangle', 0.04); },
  lift: () => noise(0.04, 1800, 0.08, 0, 3),
  place: () => { noise(0.07, 1100, 0.5, 0, 5); noise(0.05, 2600, 0.25, 0.005, 6); tone(520, 300, 0.08, 'sine', 0.08); }, // 木頭「啪」
  capture: () => { noise(0.09, 900, 0.6, 0, 4); noise(0.3, 400, 0.2, 0.05, 1); pluck(PENTA[0] / 2, 0.22, 0.05); },
  check: () => { // 銅鑼
    tone(180, 160, 1.6, 'sine', 0.22); tone(272, 250, 1.4, 'sine', 0.12); tone(390, 370, 1.0, 'triangle', 0.05); noise(0.6, 600, 0.12, 0, 0.6);
  },
  bad: () => tone(240, 170, 0.2, 'square', 0.04),
  start: () => [0, 2, 4, 5, 7].forEach((n, i) => pluck(PENTA[n], 0.16, i * 0.16)),
  win: () => [4, 5, 6, 7, 8, 7, 8].forEach((n, i) => pluck(PENTA[n], 0.2, i * 0.13)),
  lose: () => [6, 4, 3, 1, 0].forEach((n, i) => pluck(PENTA[n] / 2, 0.2, i * 0.22)),
  draw: () => [2, 4, 2].forEach((n, i) => pluck(PENTA[n], 0.16, i * 0.2)),
};

// 背景：偶爾撥幾個古箏音，像有人在遠處彈琴
export function startAmbience() {
  if (zhengTimer) return;
  const play = () => {
    if (on && unlocked && !document.hidden) {
      const n = 2 + Math.floor(Math.random() * 4); let k = Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) { k = Math.max(0, Math.min(PENTA.length - 1, k + Math.floor(Math.random() * 3) - 1)); pluck(PENTA[k] / (Math.random() < 0.3 ? 2 : 1), 0.06, i * (0.25 + Math.random() * 0.3), 0.997); }
    }
    zhengTimer = setTimeout(play, 5000 + Math.random() * 7000);
  };
  zhengTimer = setTimeout(play, 2500);
}
export const sound = {
  get on() { return on; },
  toggle() { on = !on; try { localStorage.setItem('xq_sound', on ? '1' : '0'); } catch { /* 無痕 */ } },
  unlock() { unlocked = true; try { ctx(); } catch { /* 不支援 */ } },
};
