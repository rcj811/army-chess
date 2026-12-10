// 聲音：牌聲、五行特效、生肖叫聲、生肖語音（每個生肖一個聲優，會喊吃碰槓胡、報牌名）、背景音樂
import { music } from '../../xiangqi/src/music.js';
let ac = null, sfxGain, voiceGain, sfx = null, sfxMap = null, vMap = null; const voices = {};
export const set = { sfx: true, voice: true, names: true, music: true };
const load = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r; };
const decode = b => new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); });
export async function init() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)(); sfxGain = ac.createGain(); voiceGain = ac.createGain(); const c = ac.createDynamicsCompressor(); sfxGain.gain.value = 0.75; voiceGain.gain.value = 1; sfxGain.connect(c); voiceGain.connect(c); c.connect(ac.destination);
  ac.resume(); applyMusic();
  try { const [a, m, v] = await Promise.all([load('sfx/sfx.mp3').then(r => r.arrayBuffer()), load('sfx/sfx.json').then(r => r.json()), load('voice/voice.json').then(r => r.json())]); sfxMap = m; vMap = v; sfx = await decode(a); } catch (e) { console.warn('音效載入失敗', e); }
}
// 手機切回來時恢復聲音
document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });
export function applyMusic() { if (!ac) return; if (set.music) music.start(ac); else music.stop(); }
function cut(buf, [o, d], out, { vol = 1, rate = 1, delay = 0, pan = 0 } = {}) {
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + delay; s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
  s.start(t, Math.max(0, o - 0.012), d + 0.05); return d / rate;
}
export function play(n, o) { if (!set.sfx || !sfx || !sfxMap[n] || ac.state !== 'running') return 0; return cut(sfx, sfxMap[n], sfxGain, o); }
export async function loadVoice(z) { if (!ac) return; if (!voices[z]) voices[z] = load(`voice/${z}.mp3`).then(r => r.arrayBuffer()).then(decode).catch(() => { delete voices[z]; return null; }); return voices[z]; }
let busyUntil = 0;
// 語音：重要的（吃碰槓胡）馬上播，報牌名在忙的時候就略過
export async function say(z, key, o = {}) {
  if (!ac || !set.voice || ac.state !== 'running') return; if (key[0] === 't' && key !== 'ting' && (!set.names || ac.currentTime < busyUntil)) return;
  const b = await loadVoice(z), m = vMap && vMap[z] && vMap[z][key]; if (!b || !m) return;
  const d = cut(b, m, voiceGain, o); if (!(key[0] === 't' && key !== 'ting')) busyUntil = Math.max(busyUntil, ac.currentTime + (o.delay || 0) + d * 0.8);
}
export const state = () => ac && ac.state;
