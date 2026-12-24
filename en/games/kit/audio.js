// 音效都用程式即時合成，不用下載
let ac = null, out, noise; export const set = { on: true };
export function init() { if (ac) { if (ac.state !== 'running') ac.resume(); return; } try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; } out = ac.createGain(); out.gain.value = 0.35; out.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; ac.resume(); }
const env = (g, t, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d); };
const tone = (f, t, d, v, type = 'triangle', to = f) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, d, v); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02); };
const hiss = (t, d, v, a, b) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + d); env(g, t, d, v); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + d); };
const S = {
  tap: t => tone(520, t, 0.07, 0.5), bubble: t => { for (let i = 0; i < 6; i++) tone(260 + i * 90, t + i * 0.05, 0.08, 0.5, 'sine', 420 + i * 120); }, splash: t => { hiss(t, 0.28, 1.2, 900, 2600); tone(180, t, 0.16, 0.7, 'sine', 90); },
  turn: t => { tone(660, t, 0.14, 0.6); tone(990, t + 0.11, 0.22, 0.6); }, good: t => [523, 659, 784].forEach((f, i) => tone(f, t + i * 0.07, 0.2, 0.6)), near: t => { tone(440, t, 0.1, 0.5); tone(466, t + 0.1, 0.14, 0.5); },
  bad: t => { tone(196, t, 0.18, 0.7, 'square', 140); tone(130, t + 0.16, 0.24, 0.6, 'square', 90); }, crate: t => { hiss(t, 0.09, 1.4, 1800, 500); tone(140, t, 0.12, 0.9, 'square', 70); }, kraken: t => { tone(90, t, 1.1, 1.4, 'sawtooth', 35); hiss(t, 0.9, 1, 500, 90); },
  fall: t => tone(1500, t, 0.6, 0.35, 'sine', 380), boom: t => { hiss(t, 1.1, 2.2, 700, 60); tone(110, t, 0.7, 1.5, 'sine', 32); hiss(t, 0.12, 1.4, 2600, 700); }, plunge: t => { hiss(t, 0.55, 1.5, 420, 2400); hiss(t + 0.18, 0.7, 0.6, 2600, 900); tone(130, t, 0.25, 0.9, 'sine', 50); },
  tick: t => tone(1200, t, 0.04, 0.35, 'square'), pop: t => tone(700, t, 0.06, 0.5, 'sine', 1100), win: t => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.12, 0.34, 0.6, 'square')), lose: t => [392, 370, 349, 262].forEach((f, i) => tone(f, t + i * 0.2, 0.34, 0.6)),
};
export function play(n) { if (ac && set.on && ac.state === 'running' && S[n]) S[n](ac.currentTime); }
