// 音效：棋子敲在木頭棋盤上的聲音（程式合成）；背景音樂沿用山水象棋的古箏
import { music } from '../../xiangqi/src/music.js';
const get = k => { try { return localStorage.getItem('gm_' + k) !== '0'; } catch { return true; } };
const set = (k, v) => { try { localStorage.setItem('gm_' + k, v ? '1' : '0'); } catch { /* 無痕 */ } };
let ac = null, on = get('sound'), mus = get('music'), unlocked = false, want = false;
const ctx = () => { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; };
const ready = () => on && unlocked;
function ring(f, dur, vol, delay = 0, type = 'sine') {
  if (!ready()) return;
  try {
    const a = ctx(), t = a.currentTime + delay, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.94, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* 不支援 */ }
}
function knock(f, dur, vol, q = 3, delay = 0) {
  if (!ready()) return;
  try {
    const a = ctx(), t = a.currentTime + delay, buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6);
    const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = vol;
    s.connect(b).connect(g).connect(a.destination); s.start(t);
  } catch { /* 不支援 */ }
}
export const sfx = {
  stone: () => { const v = 0.94 + Math.random() * 0.12; knock(3400 * v, 0.03, 0.9, 2); knock(1150 * v, 0.07, 0.8, 5); ring(430 * v, 0.13, 0.2); ring(905 * v, 0.06, 0.08); },
  turn: () => { ring(784, 0.35, 0.1, 0.16); ring(1175, 0.5, 0.09, 0.27); },
  select: () => knock(2600, 0.025, 0.35, 4),
  bad: () => { ring(210, 0.12, 0.1, 0, 'triangle'); ring(180, 0.16, 0.1, 0.1, 'triangle'); },
  start: () => [0, 0.16].forEach(d => { knock(1700, 0.06, 0.8, 6, d); ring(720, 0.1, 0.1, d); }),
  link: k => ring([523, 587, 659, 784, 1047][k] || 1047, 0.5, 0.13),
  win: () => [523, 659, 784, 1047].forEach((f, i) => ring(f, 0.9, 0.12, i * 0.11, 'triangle')),
  lose: () => [440, 392, 330, 262].forEach((f, i) => ring(f, 0.7, 0.11, i * 0.18, 'triangle')),
  draw: () => [440, 440].forEach((f, i) => ring(f, 0.5, 0.1, i * 0.25, 'triangle')),
};
const playMusic = () => { try { if (want && mus && unlocked) music.start(ctx()); } catch { /* 不支援 */ } };
export const sound = {
  get on() { return on; }, get music() { return mus; },
  toggle() { on = !on; set('sound', on); },
  toggleMusic() { mus = !mus; set('music', mus); if (mus) { unlocked = true; want = true; playMusic(); } else music.stop(); },
  unlock() { unlocked = true; try { ctx(); } catch { /* 不支援 */ } playMusic(); },
  begin() { want = true; playMusic(); },
};
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
