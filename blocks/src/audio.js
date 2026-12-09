// 音效＋背景音樂（全部程式合成；音樂是原創的 8-bit 小調曲子）
let ac = null, master = null, musicGain = null;
let level = 2;   // 2 = 音樂＋音效、1 = 只有音效、0 = 靜音
try { const v = localStorage.getItem('bk_sound'); if (v != null) level = +v; } catch { /* 無痕 */ }
function ctx() {
  if (!ac) {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) throw new Error('尚未互動');
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(f0, f1, dur, type = 'square', vol = 0.06, delay = 0, out) {
  try {
    const a = ctx(), t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out || master); o.start(t); o.stop(t + dur + 0.02);
  } catch { /* 不支援 */ }
}
let noiseBuf = null;
function noise(dur, freq, vol = 0.1, delay = 0, out) {
  try {
    const a = ctx(), t = a.currentTime + delay;
    if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(); s.buffer = noiseBuf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.9;
    const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out || master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  } catch { /* 不支援 */ }
}
const fx = fn => (...a) => { if (level >= 1) fn(...a); };
export const sfx = {
  select: fx(() => tone(660, 990, 0.07, 'square', 0.04)),
  rotate: fx(() => { tone(520, 780, 0.05, 'square', 0.035); }),
  move: fx(() => tone(300, 300, 0.025, 'square', 0.02)),
  bad: fx(() => { tone(180, 120, 0.14, 'square', 0.05); }),
  place: fx(size => { noise(0.09, 900, 0.16); tone(220 - size * 15, 80, 0.14, 'triangle', 0.18); tone(880, 1320, 0.06, 'square', 0.03, 0.02); }),
  big: fx(() => { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.08, 'square', 0.035, i * 0.045)); }),
  pass: fx(() => { tone(440, 220, 0.25, 'sawtooth', 0.04); }),
  turn: fx(() => { tone(988, 988, 0.06, 'square', 0.035); tone(1318, 1318, 0.09, 'square', 0.035, 0.07); }),
  start: fx(() => { [392, 523, 659, 784].forEach((f, i) => tone(f, f, 0.1, 'square', 0.045, i * 0.09)); }),
  win: fx(() => { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, f, 0.14, 'square', 0.05, i * 0.11)); }),
  lose: fx(() => { [392, 370, 349, 330].forEach((f, i) => tone(f, f * 0.98, 0.22, 'triangle', 0.08, i * 0.2)); }),
};

// ===== 背景音樂（原創，A 小調，約 140 BPM，8 小節循環） =====
const N = s => { const m = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 }; const [, n, o] = s.match(/([A-G]#?)(\d)/); return 440 * Math.pow(2, (m[n] + (+o + 1) * 12 - 69) / 12); };
// 每小節 8 個八分音符；'-' 延長、'.' 休止
const LEAD = [
  'A4 C5 E5 A5 G5 E5 C5 E5', 'F5 E5 D5 C5 D5 - - .', 'G4 B4 D5 G5 F5 D5 B4 D5', 'E5 D5 C5 B4 C5 - - .',
  'A4 C5 E5 A5 B5 A5 G5 E5', 'F5 - A5 - G5 F5 E5 D5', 'E5 - G#5 - B5 - E6 -', 'A5 - E5 - A4 - - .',
  'C5 . C5 D5 E5 - C5 .', 'D5 . D5 E5 F5 - D5 .', 'B4 . B4 C5 D5 - G5 -', 'E5 - D5 C5 B4 - - .',
  'A4 . A4 B4 C5 - E5 .', 'F5 - E5 D5 C5 - A4 .', 'B4 C5 D5 E5 G#5 - B5 -', 'A5 - - - - - - .',
].map(b => b.split(' '));
const ROOTS = ['A2', 'D3', 'G2', 'C3', 'A2', 'F2', 'E2', 'A2', 'F2', 'D3', 'G2', 'C3', 'A2', 'F2', 'E2', 'A2'];
let musicOn = false, nextT = 0, step16 = 0, timer = null;
const SPB = 60 / 140 / 2;   // 一個八分音符幾秒
function schedule() {
  const a = ac; if (!a) return;
  while (nextT < a.currentTime + 0.25) {
    const bar = Math.floor(step16 / 8) % LEAD.length, i = step16 % 8, note = LEAD[bar][i];
    const delay = nextT - a.currentTime;
    if (note !== '-' && note !== '.') {
      let len = 1; while (i + len < 8 && LEAD[bar][i + len] === '-') len++;
      tone(N(note), N(note), SPB * len * 0.92, 'square', 0.028, delay, musicGain);
      tone(N(note) * 2, N(note) * 2, SPB * 0.4, 'square', 0.006, delay, musicGain);
    }
    // 低音：根音、八度交替
    const r = N(ROOTS[bar]);
    tone(i % 2 ? r * 2 : r, i % 2 ? r * 2 : r, SPB * 0.85, 'triangle', 0.09, delay, musicGain);
    // 鼓：大鼓、小鼓、鈸
    if (i === 0 || i === 4) tone(140, 45, 0.12, 'sine', 0.22, delay, musicGain);
    if (i === 2 || i === 6) noise(0.09, 1800, 0.07, delay, musicGain);
    noise(0.025, 8000, 0.022, delay, musicGain);
    nextT += SPB; step16++;
  }
}
export function startMusic() {
  if (level < 2 || musicOn) return;
  try { ctx(); } catch { return; }
  musicOn = true; nextT = ac.currentTime + 0.1; step16 = 0;
  musicGain.gain.cancelScheduledValues(ac.currentTime);
  musicGain.gain.setTargetAtTime(0.85, ac.currentTime, 0.4);
  timer = setInterval(schedule, 80);
}
export function stopMusic() {
  if (!musicOn) return;
  musicOn = false; clearInterval(timer);
  if (ac) musicGain.gain.setTargetAtTime(0, ac.currentTime, 0.1);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopMusic(); else if (level >= 2 && ac) startMusic(); });
export const sound = {
  get level() { return level; },
  cycle() { level = (level + 2) % 3; try { localStorage.setItem('bk_sound', level); } catch { /* 無痕 */ } if (level >= 2) startMusic(); else stopMusic(); return level; },
};
