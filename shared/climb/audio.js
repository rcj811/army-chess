// 聲音（大老二、鬥地主共用；從排7接龍那套延伸，多了炸彈、大牌、當地主的音效）：音效和配樂都是程式即時合成（不用下載）
// 配樂：C 大調、輕快的跳躍貝斯＋撥弦旋律＋拍手；有人快出完時速度加快
let ac = null, out, mus, noise;
export const set = { sfx: true, music: true };
export function init() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); const c = ac.createDynamicsCompressor(); c.connect(ac.destination);
  const gain = v => { const g = ac.createGain(); g.gain.value = v; g.connect(c); return g; }; out = gain(0.5); mus = gain(0);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ac.resume(); music();
}
document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });
function env(g, t, a, d, v) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(f, t, d, v, type = 'triangle', to = f, dst = out) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, 0.006, d, v); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + 0.05); }
function hiss(t, d, v, f0, f1, q = 0.9, dst = out) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, 0.004, d, v); s.connect(b); b.connect(g); g.connect(dst); s.start(t, Math.random() * 0.5, d + 0.1); }
const S = {
  play: t => { hiss(t, 0.09, 0.8, 2800, 900); hiss(t + 0.06, 0.05, 1.1, 1700, 500, 1.6); tone(170, t + 0.06, 0.07, 0.6, 'sine', 80); },
  seven: t => { S.play(t); [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + 0.05 + i * 0.06, 0.25, 0.3)); },
  cover: t => { hiss(t, 0.18, 0.9, 900, 250, 0.7); tone(120, t + 0.02, 0.18, 0.7, 'sine', 60); },
  pass: t => { tone(330, t, 0.1, 0.35, 'sine', 300); tone(262, t + 0.11, 0.16, 0.35, 'sine', 240); },
  no: t => { tone(190, t, 0.1, 0.4, 'square', 150); tone(150, t + 0.11, 0.14, 0.4, 'square', 110); },
  turn: t => { tone(660, t, 0.12, 0.4); tone(990, t + 0.1, 0.2, 0.4); },
  tick: t => tone(1250, t, 0.05, 0.3, 'square'),
  sel: t => tone(880, t, 0.06, 0.25, 'sine', 1100),
  deal: t => { for (let i = 0; i < 13; i++) hiss(t + i * 0.06, 0.05, 0.6, 1800, 3600); },
  last: t => [784, 784, 1175].forEach((f, i) => { tone(f, t + i * 0.1, i === 2 ? 0.4 : 0.09, 0.45, 'square'); }),
  win: t => {
    const m = [523, 659, 784, 1047, 784, 1047, 1319, 1568];
    m.forEach((f, i) => { tone(f, t + i * 0.13, 0.4, 0.45, 'square'); tone(f / 2, t + i * 0.13, 0.4, 0.4); });
    for (let i = 0; i < 6; i++) hiss(t + 1.1 + i * 0.09, 0.4, 0.9, 6000, 2500, 0.6);
    tone(131, t + 1.05, 1.4, 1.1, 'sine', 65);
  },
  bomb: t => { tone(90, t, 0.6, 1.2, 'sawtooth', 30); hiss(t, 0.7, 1.4, 1800, 120, 0.5); for (let i = 0; i < 5; i++) hiss(t + 0.08 + i * 0.07, 0.2, 0.7, 4000, 900); },
  big: t => { S.play(t); [523, 784, 1047].forEach((f, i) => tone(f, t + 0.04 + i * 0.07, 0.22, 0.32, 'square')); },
  lord: t => { [392, 523, 659, 784].forEach((f, i) => tone(f, t + i * 0.09, 0.3, 0.4, 'square')); tone(98, t, 0.8, 0.8, 'sine', 70); },
  lose: t => [392, 370, 349, 262].forEach((f, i) => tone(f, t + i * 0.2, 0.35, 0.4)),
};
export function play(n, delay = 0) { if (ac && set.sfx && ac.state === 'running' && S[n]) S[n](ac.currentTime + delay); }

let timer = 0, stepN = 0, nextT = 0, hot = false;
const hz = m => 440 * 2 ** ((m - 69) / 12);
// I–V–vi–IV（C G Am F），每小節 16 步
const CH = [[48, 52, 55, 60], [43, 47, 50, 55], [45, 48, 52, 57], [41, 45, 48, 53]];
const MEL = [[72, 0, 76, 0, 79, 0, 76, 77, 79, 0, 81, 79, 76, 0, 74, 0], [74, 0, 79, 0, 83, 0, 79, 81, 83, 0, 86, 83, 79, 0, 77, 76],
  [76, 0, 81, 0, 84, 0, 81, 79, 76, 0, 79, 81, 84, 0, 83, 81], [77, 0, 81, 0, 84, 0, 81, 79, 77, 0, 76, 74, 72, 0, 74, 0]];
export function mood(h) { hot = h; }
export function music() {
  if (!ac) return; const on = set.music; mus.gain.setTargetAtTime(on ? 0.13 : 0, ac.currentTime, 0.3);
  if (on && !timer) { nextT = ac.currentTime + 0.1; timer = setInterval(beat, 60); } else if (!on && timer) { clearInterval(timer); timer = 0; }
}
function beat() {
  if (ac.state !== 'running') return; if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.18) {
    const t = nextT, s = stepN % 16, bar = Math.floor(stepN / 16) % 4, ch = CH[bar], len = 60 / (hot ? 150 : 128) / 4;
    // 跳躍貝斯：根音、八度交替
    if (s % 4 === 0) tone(hz(ch[0] - 12), t, 0.18, 0.9, 'triangle', undefined, mus);
    if (s % 4 === 2) tone(hz(ch[0]), t, 0.12, 0.6, 'triangle', undefined, mus);
    // 反拍和弦
    if (s % 4 === 2) ch.slice(1).forEach(n => tone(hz(n + 12), t, 0.09, 0.16, 'square', undefined, mus));
    // 鼓：大鼓、拍手、沙鈴
    if (s % 8 === 0) tone(110, t, 0.13, 1, 'sine', 45, mus);
    if (s % 8 === 4) { hiss(t, 0.09, 0.8, 1600, 1100, 0.8, mus); hiss(t + 0.012, 0.07, 0.6, 1500, 1000, 0.8, mus); }
    if (s % 2 === 1 || hot) hiss(t, 0.025, 0.28, 8500, 7000, 1, mus);
    // 撥弦旋律（每兩小節才唱，留空間）
    const m = MEL[bar][s]; if (m && (Math.floor(stepN / 32) % 2 === 0 || hot)) { tone(hz(m), t, 0.16, 0.32, 'triangle', undefined, mus); tone(hz(m + 12), t, 0.05, 0.08, 'sine', undefined, mus); }
    nextT += len; stepN++;
  }
}
