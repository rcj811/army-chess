// 音效（全部用程式合成，不用下載音檔）
let ac = null, on = true, birdsTimer = null;
try { on = localStorage.getItem('wm_sound') !== '0'; } catch { /* 無痕 */ }
const ctx = () => { if (!ac && navigator.userActivation && !navigator.userActivation.hasBeenActive) throw new Error('尚未互動'); ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; };

function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
  if (!on) return;
  try {
    const a = ctx(), t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* 不支援 */ }
}
function noise(dur, freq, vol = 0.15, delay = 0) {
  if (!on) return;
  try {
    const a = ctx(), t = a.currentTime + delay;
    const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
    const s = a.createBufferSource(); s.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = a.createGain(); g.gain.value = vol;
    s.connect(f).connect(g).connect(a.destination); s.start(t);
  } catch { /* 不支援 */ }
}

export const sfx = {
  select: () => tone(700, 1100, 0.09, 'triangle', 0.08),
  step: () => { tone(380 + Math.random() * 80, 260, 0.06, 'sine', 0.07); noise(0.04, 1200, 0.05); },
  crack: () => { noise(0.08, 2500, 0.35); tone(1200, 300, 0.07, 'square', 0.05); },
  squeak: () => { tone(900, 1600, 0.1, 'sine', 0.07); tone(1000, 1800, 0.12, 'sine', 0.06, 0.14); }, // 瓜仁「咿咿」
  hop: () => tone(300 + Math.random() * 60, 720, 0.14, 'sine', 0.1),
  land: () => tone(220, 120, 0.08, 'sine', 0.08),
  bad: () => tone(260, 180, 0.18, 'square', 0.05),
  pop: () => { tone(900, 200, 0.12, 'square', 0.06); tone(1400, 500, 0.08, 'sine', 0.06, 0.03); },
  splash: () => { noise(0.35, 1800, 0.25); noise(0.25, 700, 0.18, 0.05); },
  spit: () => { tone(500, 1500, 0.12, 'sawtooth', 0.04); noise(0.1, 3000, 0.1); },
  dizzy: () => { for (let i = 0; i < 5; i++) tone(900 - i * 80, 700 - i * 80, 0.1, 'triangle', 0.05, i * 0.12); },
  win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, f, 0.22, 'square', 0.06, i * 0.13)),
  lose: () => [392, 349, 330, 262].forEach((f, i) => tone(f, f * 0.97, 0.3, 'triangle', 0.08, i * 0.22)),
  draw: () => [523, 523, 392].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.07, i * 0.18)),
  start: () => [392, 523, 659].forEach((f, i) => tone(f, f * 1.02, 0.15, 'triangle', 0.07, i * 0.1)),
};

// 偶爾的鳥叫
function bird() {
  if (!on) return;
  const base = 2200 + Math.random() * 1400;
  const n = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) tone(base, base * (1.3 + Math.random() * 0.4), 0.07, 'sine', 0.018, i * 0.11);
}
export function startAmbience() {
  if (birdsTimer) return;
  const loop = () => { bird(); birdsTimer = setTimeout(loop, 3500 + Math.random() * 7000); };
  birdsTimer = setTimeout(loop, 2000);
}
export const sound = {
  get on() { return on; },
  toggle() { on = !on; try { localStorage.setItem('wm_sound', on ? '1' : '0'); } catch { /* 無痕 */ } return on; },
  unlock() { try { ctx(); } catch { /* 不支援 */ } },
};
