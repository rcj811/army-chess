// 聲音：牌聲、特效、配樂都是程式即時合成（不用下載）；十二位角色喊牌是預先合成的語音
let ac = null, out, mus, vox, noise, vMap = null; const voices = {};
export const set = { sfx: true, voice: true, music: true };
export function init() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)(); const c = ac.createDynamicsCompressor(); c.connect(ac.destination);
  const gain = v => { const g = ac.createGain(); g.gain.value = v; g.connect(c); return g; }; out = gain(0.5); vox = gain(1); mus = gain(0);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ac.resume(); music();
  fetch('voice/voice.json').then(r => r.json()).then(j => { vMap = j; }).catch(() => {});
}
document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });
function env(g, t, a, d, v) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(f, t, d, v, type = 'triangle', to = f, dst = out) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + d); env(g, t, 0.006, d, v); o.connect(g); g.connect(dst); o.start(t); o.stop(t + d + 0.05); }
function hiss(t, d, v, f0, f1, q = 0.9, dst = out) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, 0.004, d, v); s.connect(b); b.connect(g); g.connect(dst); s.start(t, Math.random() * 0.5, d + 0.1); }
const S = {
  play: t => { hiss(t, 0.1, 0.8, 2600, 900); hiss(t + 0.07, 0.05, 1.1, 1800, 500, 1.6); tone(150, t + 0.07, 0.07, 0.6, 'sine', 70); },
  draw: t => hiss(t, 0.09, 0.6, 1300, 4200),
  no: t => { tone(190, t, 0.1, 0.4, 'square', 150); tone(150, t + 0.11, 0.14, 0.4, 'square', 110); },
  turn: t => { tone(660, t, 0.12, 0.4); tone(990, t + 0.1, 0.2, 0.4); },
  tick: t => tone(1250, t, 0.05, 0.35, 'square'),
  skip: t => { tone(300, t, 0.16, 0.5, 'sine', 950); tone(950, t + 0.16, 0.16, 0.5, 'sine', 400); },
  rev: t => { hiss(t, 0.5, 0.7, 400, 3800, 3); tone(260, t, 0.45, 0.35, 'sawtooth', 780); },
  color: t => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, t + i * 0.055, 0.28, 0.32)),
  plus: t => { tone(420, t, 0.3, 0.6, 'sawtooth', 120); hiss(t, 0.2, 0.9, 900, 200); },
  boom: t => { tone(130, t, 0.75, 1.4, 'sine', 32); hiss(t, 0.65, 1.5, 2400, 90, 0.5); for (let i = 0; i < 5; i++) hiss(t + 0.05 + i * 0.07, 0.05, 1, 5200, 2200, 3); },
  one: t => [784, 784, 1175].forEach((f, i) => { tone(f, t + i * 0.1, i === 2 ? 0.5 : 0.09, 0.5, 'square'); tone(f / 2, t + i * 0.1, 0.2, 0.4); }),
  catch: t => { tone(1500, t, 0.35, 0.5, 'square', 180); tone(140, t + 0.3, 0.3, 1, 'sine', 50); },
  swap: t => { for (let i = 0; i < 8; i++) hiss(t + i * 0.055, 0.07, 0.6, 1500 + i * 300, 3000); },
  deal: t => { for (let i = 0; i < 9; i++) hiss(t + i * 0.085, 0.05, 0.7, 1800, 3600); },
  shuffle: t => { for (let i = 0; i < 20; i++) hiss(t + i * 0.028, 0.03, 0.6, 2400, 1500, 2); },
  win: t => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => { tone(f, t + i * 0.12, 0.34, 0.45, 'square'); tone(f / 2, t + i * 0.12, 0.34, 0.4); }),
  lose: t => [392, 370, 349, 262].forEach((f, i) => tone(f, t + i * 0.2, 0.35, 0.45)),
};
export function play(n, delay = 0) { if (ac && set.sfx && ac.state === 'running') S[n](ac.currentTime + delay); }

// ---------- 配樂：十六步循環；有人剩一張時加快、換成緊張的和弦 ----------
let timer = 0, stepN = 0, nextT = 0, tense = false;
const BASS = [[45, 45, 52, 57], [41, 41, 48, 53], [48, 48, 55, 60], [43, 43, 50, 55]], HOT = [[45, 45, 46, 45], [45, 45, 48, 46], [45, 45, 46, 45], [44, 44, 47, 44]], hz = m => 440 * 2 ** ((m - 69) / 12);
export function mood(hot) { tense = hot; }
export function music() {
  if (!ac) return; const on = set.music; mus.gain.setTargetAtTime(on ? 0.15 : 0, ac.currentTime, 0.3);
  if (on && !timer) { nextT = ac.currentTime + 0.1; timer = setInterval(beat, 60); } else if (!on && timer) { clearInterval(timer); timer = 0; }
}
function beat() {
  if (ac.state !== 'running') return; if (nextT < ac.currentTime - 0.3) nextT = ac.currentTime + 0.05;
  while (nextT < ac.currentTime + 0.18) {
    const t = nextT, s = stepN % 16, ch = (tense ? HOT : BASS)[Math.floor(stepN / 16) % 4], len = 60 / (tense ? 142 : 108) / 4;
    if ([0, 3, 6, 8, 11, 14].includes(s)) tone(hz(ch[[0, 2, 0, 1, 2, 3][[0, 3, 6, 8, 11, 14].indexOf(s)]]), t, 0.2, 0.75, 'triangle', undefined, mus);
    if (s % 8 === 0) tone(120, t, 0.14, 1, 'sine', 45, mus); if (s % 8 === 4) hiss(t, 0.1, 0.7, 1900, 1100, 0.7, mus); if (s % 2 === 0 || tense) hiss(t, 0.025, 0.3, 8000, 7000, 1, mus);
    const mel = tense ? [0, 1, 0, 3][(stepN >> 1) % 4] : [0, 2, 3, 1, 2, 3, 2, 1][(stepN * 3 >> 1) % 8]; if (tense ? s % 2 === 0 : [2, 5, 7, 10, 13].includes(s)) tone(hz(ch[mel] + 24), t, 0.13, 0.3, 'square', undefined, mus);
    nextT += len; stepN++;
  }
}

// ---------- 語音 ----------
let busy = 0;
const file = z => { const u = `voice/${z}.mp3`; return voices[u] || (voices[u] = fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).catch(() => { delete voices[u]; return null; })); };
export const loadVoice = z => { if (ac) file(z); };
/** hard：重要的話，別人講到一半也要播 */
export async function say(z, key, { delay = 0, hard = false } = {}) {
  if (!ac || !set.voice || ac.state !== 'running') return; const at = ac.currentTime + delay; if (!hard && at < busy) return;
  if (!vMap || !vMap[z] || !vMap[z][key]) return; const [o, d] = vMap[z][key]; busy = Math.max(busy, at + d * 0.85);
  const b = await file(z); if (!b) return; const s = ac.createBufferSource(); s.buffer = b; s.connect(vox); s.start(Math.max(at, ac.currentTime), Math.max(0, o - 0.01), d + 0.06);
}
