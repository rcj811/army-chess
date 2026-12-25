// 聲音：只留生肖語音報牌名、喊吃碰槓胡（牌聲、特效、背景音樂都拿掉，省流量）
let ac = null, big = null, bigMap = null, sfxGain, voiceGain, sfx = null, sfxMap = null, vMap = null; const voices = {};
export const set = { sfx: true, voice: true, names: true, music: true };
const load = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r; };
const decode = b => new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); if (p && p.catch) p.catch(no); });
export async function init() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)(); sfxGain = ac.createGain(); voiceGain = ac.createGain(); const c = ac.createDynamicsCompressor(); sfxGain.gain.value = 0.75; voiceGain.gain.value = 1; sfxGain.connect(c); voiceGain.connect(c); c.connect(ac.destination);
  ac.resume();
  try { vMap = await load('voice/voice.json').then(r => r.json()); } catch (e) { console.warn('語音載入失敗', e); }
}
// 手機切回來時恢復聲音
document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else ac.resume(); } });
// 背景音樂：平常是過年喜慶曲；有人報聽或自己聽牌時，換成緊張的配樂（交叉淡入淡出）
const song = {}; let mood = 'festive', loops = null, duckT = 0; const VOL = { festive: 0.26, tense: 0.34 };
async function track(n) {
  if (!song[n]) song[n] = (async () => { loops = loops || load('sfx/music.json').then(r => r.json()); const [b, l] = await Promise.all([load(`sfx/${n}.mp3`).then(r => r.arrayBuffer()).then(decode), loops]), g = ac.createGain(); g.gain.value = 0; g.connect(ac.destination); return { b, l: l[n], g, s: null }; })().catch(e => { delete song[n]; loops = null; throw e; });
  return song[n];
}
const fade = (g, v, d) => { const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + d); };
export async function applyMusic() {
  return;   // 背景音樂已拿掉
  for (const n of ['festive', 'tense']) {
    const on = () => set.music && mood === n; if (!on() && !song[n]) continue;
    try {
      const k = await track(n);
      if (on()) { if (!k.s) { k.s = ac.createBufferSource(); k.s.buffer = k.b; k.s.loop = true; [k.s.loopStart, k.s.loopEnd] = k.l; k.s.connect(k.g); k.s.start(0, k.l[0]); } fade(k.g, ac.currentTime < duckT ? VOL[n] * 0.15 : VOL[n], 0.7); }
      else if (k.s) { const s = k.s; k.s = null; fade(k.g, 0, 0.6); s.stop(ac.currentTime + 0.65); }
    } catch (e) { console.warn('音樂載入失敗', e); }
  }
}
export function setMood(m) { if (m !== mood) { mood = m; applyMusic(); } }
export const getMood = () => mood;
// 大特效時音樂先變小聲
export function duck(sec) { if (!ac) return; duckT = ac.currentTime + sec; applyMusic(); setTimeout(applyMusic, sec * 1000 + 60); }
export function playBig(n, o) { return; if (!set.sfx || !big || !bigMap[n] || ac.state !== 'running') return; cut(big, bigMap[n], sfxGain, o); }
function cut(buf, [o, d], out, { vol = 1, rate = 1, delay = 0, pan = 0 } = {}) {
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + delay; s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); } else g.connect(out);
  s.start(t, Math.max(0, o - 0.012), d + 0.05); return d / rate;
}
export function play(n, o) { return 0; if (!set.sfx || !sfx || !sfxMap[n] || ac.state !== 'running') return 0; return cut(sfx, sfxMap[n], sfxGain, o); }
// 只留這一桌用得到的生肖語音，其他的放掉省記憶體
export function keepVoices(zs) { for (const k of Object.keys(voices)) if (!zs.includes(k)) delete voices[k]; }
export async function loadVoice(z) { if (!ac) return; if (!voices[z]) voices[z] = load(`voice/${z}.mp3`).then(r => r.arrayBuffer()).then(decode).catch(() => { delete voices[z]; return null; }); return voices[z]; }
let busyUntil = 0;
// 語音：重要的（吃碰槓胡）馬上播，報牌名在忙的時候就略過
export async function say(z, key, o = {}) {
  if (!ac || !set.voice || ac.state !== 'running') return; if (!(key[0] === 't' && key !== 'ting') && !['chi', 'pon', 'kan', 'hu', 'zimo'].includes(key)) return;   // 只報牌名、吃碰槓胡
  if (key[0] === 't' && (!set.names || ac.currentTime < busyUntil)) return;
  const b = await loadVoice(z), m = vMap && vMap[z] && vMap[z][key]; if (!b || !m) return;
  const d = cut(b, m, voiceGain, o); if (!(key[0] === 't' && key !== 'ting')) busyUntil = Math.max(busyUntil, ac.currentTime + (o.delay || 0) + d * 0.8);
}
export const state = () => ac && ac.state;
