// 骰子、木棋、玻璃珠、紙牌、塑膠磚的碰撞聲：用幾個共振頻率即時合成，不用下載。開關跟著畫面右上角的喇叭
import { set } from '../../en/games/kit/audio.js';
let ac = null, noise = null;
const ctx = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } noise = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } if (ac.state !== 'running') ac.resume().catch(() => {}); return ac; };
if (typeof addEventListener !== 'undefined') addEventListener('pointerdown', ctx, { passive: true });
const M = { dice: [[1350, 2280, 3150], 0.05, 0.3, 2400], cup: [[190, 410, 760], 0.16, 0.5, 500], disc: [[780, 1320, 2050], 0.07, 0.4, 1500], glass: [[2650, 4120, 6480], 0.11, 0.26, 5200], tile: [[1750, 3050, 4700], 0.055, 0.28, 3600], card: [[], 0.07, 0.3, 3000] };
export function snd(kind, { v = 1, delay = 0, pitch = 1 } = {}) {
  if (!set.on || !ctx() || ac.state !== 'running') return; const [fs, len, vol, nf] = M[kind], t = ac.currentTime + delay / 1000, out = ac.createGain(); out.gain.value = vol * v * 0.7; out.connect(ac.destination); const p = pitch * (0.94 + Math.random() * 0.12);
  fs.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), d = len / (1 + i * 0.6); o.frequency.value = f * p; g.gain.setValueAtTime(0.7 / (i + 1), t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d); });
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), d = kind === 'card' ? 0.09 : 0.018; s.buffer = noise; b.type = 'bandpass'; b.frequency.value = nf; b.Q.value = 0.8; g.gain.setValueAtTime(kind === 'card' ? 0.9 : 0.6, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 0.3); s.stop(t + d);
}
/** 一連串碰撞（搖骰盅、洗牌） */
export const rattle = (kind, ms, n) => { for (let i = 0; i < n; i++) snd(kind, { delay: ms * i / n + Math.random() * 40, v: 0.35 + Math.random() * 0.5 }); };
