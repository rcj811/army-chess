// 音效與配樂全部用程式合成；報號用瀏覽器內建的中文語音
export const set = { sfx: true, voice: true, music: true };
let ac, out, noise, mus;
export function init() {
  if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ac = new C(); out = ac.createDynamicsCompressor(); out.connect(ac.destination); noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; mus = ac.createGain(); mus.gain.value = 0.16; mus.connect(out); let next = ac.currentTime + 0.1, i = 0; setInterval(() => { if (next < ac.currentTime) next = ac.currentTime + 0.05; while (next < ac.currentTime + 0.4) { if (set.music && !document.hidden) beat(i, next); i++; next += 0.19; } }, 120); }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
function tone(f, t, d, v, type = 'triangle', to = out, f2) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(g); g.connect(to); o.start(t); o.stop(t + d + 0.02); }
function hiss(t, d, v, f, q = 1, to = out) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + d); s.connect(b); b.connect(g); g.connect(to); s.start(t, Math.random() * 0.5, d + 0.02); }
const hz = m => 440 * 2 ** ((m - 69) / 12);
// 輕快的夜市小曲：木琴旋律＋跳躍低音，四小節一輪、兩段交替
const MEL = [[76, 0, 79, 81, 0, 79, 76, 74, 72, 0, 74, 76, 0, 74, 0, 0], [69, 0, 72, 74, 0, 76, 74, 72, 74, 0, 0, 79, 0, 76, 0, 0], [81, 0, 84, 81, 0, 79, 76, 79, 81, 0, 79, 76, 0, 74, 0, 0], [72, 0, 74, 76, 0, 74, 72, 69, 72, 0, 0, 72, 0, 0, 0, 0]], BAS = [48, 45, 41, 43];
function beat(i, t) { const bar = Math.floor(i / 16) % 4, s = i % 16, m = MEL[bar][s], rest = Math.floor(i / 64) % 3 === 2; if (m && !rest) { tone(hz(m), t, 0.32, 0.5, 'sine', mus); tone(hz(m + 12), t, 0.12, 0.16, 'sine', mus); } const b = BAS[bar]; if (s % 8 === 0) tone(hz(b), t, 0.3, 0.7, 'triangle', mus); if (s % 8 === 4) { for (const k of [12, 16, 19]) tone(hz(b + k + (b === 45 && k === 16 ? -1 : 0)), t, 0.14, 0.2, 'triangle', mus); } if (s % 4 === 2) hiss(t, 0.05, 0.22, 7000, 1, mus); }
export function play(n) {
  if (!ac || !set.sfx || document.hidden) return; const t = ac.currentTime + 0.01;
  if (n === 'drop') { tone(210, t + 0.14, 0.07, 0.5, 'triangle', out, 120); hiss(t + 0.14, 0.05, 0.5, 900, 2); tone(2400, t + 0.02, 0.05, 0.08); }
  else if (n === 'roll') { for (let i = 0; i < 11; i++) hiss(t + i * 0.038, 0.05, 0.16, 620 + i * 25, 4); hiss(t + 0.43, 0.06, 0.5, 1500, 3); }
  else if (n === 'rest') hiss(t, 0.05, 0.4, 1900, 4);
  else if (n === 'ball') { tone(320, t, 0.18, 0.4, 'sine', out, 760); tone(1180, t + 0.08, 0.35, 0.2, 'sine'); }
  else if (n === 'mark') { hiss(t, 0.09, 0.4, 2600, 2); hiss(t + 0.1, 0.12, 0.34, 2000, 2); tone(880, t + 0.18, 0.18, 0.15); }
  else if (n === 'near') [660, 880, 1100].forEach((f, i) => tone(f, t + i * 0.08, 0.22, 0.2, 'triangle'));
  else if (n === 'tap') tone(620, t, 0.07, 0.2, 'triangle', out, 480);
  else if (n === 'coin') { tone(988, t, 0.1, 0.22, 'square'); tone(1319, t + 0.08, 0.3, 0.18, 'square'); }
  else if (n === 'win') { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => { tone(hz(m), t + i * 0.085, 0.5, 0.25, 'sawtooth'); tone(hz(m + 12), t + i * 0.085, 0.4, 0.14); }); [72, 76, 79, 84].forEach(m => tone(hz(m), t + 0.7, 1.5, 0.17, 'sawtooth')); for (let i = 0; i < 26; i++) hiss(t + 0.7 + Math.random() * 1.6, 0.06, 0.14, 900 + Math.random() * 900, 1); }
  else if (n === 'enter') { // 大鑼＋嗩吶風的進場調
    for (const [f, v] of [[98, 0.5], [147, 0.3], [233, 0.22], [311, 0.14], [466, 0.08]]) tone(f, t, 3, v, 'sine', out, f * 0.97); hiss(t, 1.2, 0.5, 2600, 0.6); const M = [69, 72, 74, 76, 0, 76, 79, 76, 74, 72, 74, 76, 81, 81, 79, 76, 79, 81, 84, 84]; M.forEach((m, i) => { if (!m) return; const q = t + 0.25 + i * 0.165; tone(hz(m), q, 0.2, 0.12, 'sawtooth'); tone(hz(m) * 1.006, q, 0.2, 0.09, 'square'); }); for (let i = 0; i < 10; i++) { tone(120, t + 0.25 + i * 0.33, 0.2, 0.5, 'sine', out, 55); hiss(t + 0.415 + i * 0.33, 0.12, 0.25, 6000, 1); }
  } else if (n === 'boom') { tone(150, t, 0.5, 0.35, 'sine', out, 40); hiss(t, 0.5, 0.35, 700, 0.7); for (let i = 0; i < 9; i++) hiss(t + 0.15 + Math.random() * 0.6, 0.03, 0.18, 4500, 2); }
  else if (n === 'lose') [67, 64, 60].forEach((m, i) => tone(hz(m), t + i * 0.18, 0.4, 0.2));
}
export function say(text) { try { if (!set.voice || document.hidden || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text), v = speechSynthesis.getVoices(); u.lang = 'zh-TW'; u.voice = v.find(x => /zh[-_]TW/i.test(x.lang)) || v.find(x => /^zh/i.test(x.lang)) || null; u.rate = 1.1; u.pitch = 1.15; speechSynthesis.speak(u); } catch { /* 沒有語音 */ } }
// 球在籠子裡互撞的聲音：由 3D 物理的撞擊力道觸發
let lastClick = 0; export function click(v) { if (!ac || !set.sfx || document.hidden || ac.currentTime - lastClick < 0.028) return; lastClick = ac.currentTime; const t = ac.currentTime; hiss(t, 0.028, 0.1 + v * 0.4, 1900 + Math.random() * 1900, 7); tone(1500 + Math.random() * 900, t, 0.025, v * 0.07, 'sine'); }
