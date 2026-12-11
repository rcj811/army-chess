// 怪獸拆樓：音效與背景音樂（WebAudio 合成，不用音檔）
let AC = null, master = null, musGain = null, noiseBuf = null, muted = false, quiet = false;
export function setMuted(v) { muted = v; if (master) master.gain.value = v ? 0 : .55; }
export function setQuiet(v) { quiet = v; }   // 主選單背景示範時不出聲
export function unlock() {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = muted ? 0 : .55; master.connect(AC.destination);
      musGain = AC.createGain(); musGain.gain.value = .14; musGain.connect(master);
      noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (AC.state === 'suspended') AC.resume();
  } catch { /* 不支援 */ }
}
function noise(dur, freq, type, vol, delay = 0) {
  if (!AC || muted || quiet) return; const t = AC.currentTime + delay;
  const s = AC.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = AC.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
function tone(f1, f2, dur, type, vol, delay = 0) {
  if (!AC || muted || quiet) return; const t = AC.currentTime + delay;
  const o = AC.createOscillator(); o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
  const g = AC.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + .02);
}
const last = {};
const lim = (k, gap) => { const n = AC ? AC.currentTime : 0; if (n - (last[k] || 0) < gap) return true; last[k] = n; return false; };
export const SFX = {
  punch() { noise(.12, 500, 'lowpass', .55); tone(160, 60, .1, 'sine', .35); },
  whiff() { noise(.09, 1800, 'bandpass', .12); },
  crack() { noise(.16, 3200, 'highpass', .3); tone(1800, 900, .06, 'triangle', .08); },
  hole() { noise(.3, 1400, 'bandpass', .45); noise(.25, 5000, 'highpass', .22, .03); tone(200, 70, .2, 'square', .12); noise(.4, 300, 'lowpass', .3, .08); },
  crumble() { noise(2.6, 200, 'lowpass', .8); noise(1.6, 700, 'lowpass', .35, .4); tone(60, 30, 2, 'sine', .4); },
  eat() { tone(320, 620, .07, 'square', .18); tone(260, 520, .08, 'square', .18, .09); tone(380, 200, .1, 'square', .12, .19); },
  chomp() { noise(.09, 900, 'lowpass', .5); noise(.09, 900, 'lowpass', .4, .12); tone(220, 90, .1, 'square', .15); },
  scream() { if (lim('scream', .25)) return; const f = 900 + Math.random() * 500; tone(f, f * 1.4, .18, 'sawtooth', .06); tone(f * 1.4, f * .8, .25, 'sawtooth', .05, .17); },
  shot() { if (lim('shot', .05)) return; noise(.07, 2200, 'bandpass', .18); },
  cannon() { noise(.35, 300, 'lowpass', .5); tone(120, 50, .3, 'sine', .3); },
  boom() { noise(.8, 160, 'lowpass', .8); tone(90, 30, .6, 'sine', .45); },
  roar() { tone(160, 55, .8, 'sawtooth', .22); tone(110, 45, .9, 'square', .1, .05); noise(.7, 600, 'lowpass', .2); },
  hurt() { if (lim('hurt', .12)) return; tone(420, 160, .14, 'square', .13); },
  zap() { tone(900, 1500, .3, 'sawtooth', .15); noise(.3, 4000, 'highpass', .15); },
  coin() { tone(990, 990, .07, 'square', .15); tone(1320, 1320, .16, 'square', .15, .07); },
  land() { noise(.25, 180, 'lowpass', .5); },
  jump() { tone(200, 420, .15, 'triangle', .1); },
  thud() { noise(.1, 400, 'lowpass', .35); },
  tada() { [523, 659, 784, 1046].forEach((f, i) => tone(f, f, .25, 'square', .13, i * .12)); },
  over() { [392, 330, 262, 196].forEach((f, i) => tone(f, f * .98, .35, 'triangle', .18, i * .22)); },
};
// 背景音樂
let musOn = false, musT = 0, musStep = 0;
const BASS = [45, 45, 57, 45, 43, 43, 55, 43, 41, 41, 53, 41, 43, 43, 55, 47];
const LEAD = [69, 0, 72, 74, 0, 72, 69, 0, 67, 0, 69, 72, 0, 0, 67, 64, 69, 0, 72, 74, 0, 76, 74, 72, 71, 0, 72, 71, 67, 0, 64, 0];
const mf = n => 440 * Math.pow(2, (n - 69) / 12);
export function musicTick() {
  if (!AC || !musOn || muted) return;
  const spb = 60 / 138 / 2;
  if (musT < AC.currentTime - .5) musT = AC.currentTime + .05;
  while (musT < AC.currentTime + .2) {
    const t = musT, i = musStep, b = BASS[(i >> 1) % 16];
    if (i % 2 === 0) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'square'; o.frequency.value = mf(b); g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.01, t + spb * 1.8); o.connect(g); g.connect(musGain); o.start(t); o.stop(t + spb * 2); }
    const l = LEAD[i % 32];
    if (l) { const o = AC.createOscillator(), g = AC.createGain(); o.type = 'triangle'; o.frequency.value = mf(l + 12); g.gain.setValueAtTime(.32, t); g.gain.exponentialRampToValueAtTime(.01, t + spb * .9); o.connect(g); g.connect(musGain); o.start(t); o.stop(t + spb); }
    if (i % 4 === 2) { const s = AC.createBufferSource(); s.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000; const g = AC.createGain(); g.gain.setValueAtTime(.25, t); g.gain.exponentialRampToValueAtTime(.01, t + .05); s.connect(f); f.connect(g); g.connect(musGain); s.start(t); s.stop(t + .06); }
    if (i % 8 === 0) { const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + .12); g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.01, t + .15); o.connect(g); g.connect(musGain); o.start(t); o.stop(t + .16); }
    musT += spb; musStep++;
  }
}
export function startMusic() { if (!AC) return; musOn = true; musT = AC.currentTime + .05; musStep = 0; }
export function stopMusic() { musOn = false; }
