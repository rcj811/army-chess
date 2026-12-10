# 產生生肖叫聲、五行特效聲、牌聲（mahjong/public/sfx/sfx.mp3 + sfx.json）：python3 scripts/mj-sfx.py <ESC-50 資料夾> <jarajara 資料夾>
# 狗、雞、牛、豬：ESC-50 裡授權標示為 CC0 的 Freesound 錄音；牌聲：Kenney Casino Audio（CC0，取自 jarajara）；其餘全部用程式合成
import sys, json, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly, lfilter
E, J = sys.argv[1], sys.argv[2]; SR = 32000; rng = np.random.default_rng(12)
T = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: rng.standard_normal(int(d * SR))
def bp(x, lo, hi, o=2): return sosfilt(butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def env(d, a, r, p=1): t = T(d); return np.minimum(1, t / a) * np.clip((d - t) / r, 0, 1) ** p
def curve(d, pts): return np.interp(T(d), [p[0] for p in pts], [p[1] for p in pts])
def saw(f): ph = np.cumsum(f) / SR; return 2 * (ph % 1) - 1
def sine(f): return np.sin(2 * np.pi * np.cumsum(f) / SR)
def form(x, fs): return sum(g * bp(x, f * .88, f * 1.12) for f, g in fs)
def clip(n, a, b, sp=1.0):
    x, sr = sf.read(f'{E}/audio/{n}.wav'); x = x[int(a * sr):int(b * sr)]; y = resample_poly(x, SR, int(sr * sp)); m = int(.02 * SR); y[:m] *= np.linspace(0, 1, m); m = int(.12 * SR); y[-m:] *= np.linspace(1, 0, m); return hp(y, 90)
def cat(*a): return np.concatenate([x if not np.isscalar(x) else np.zeros(int(x * SR)) for x in a])
def mix(*a): n = max(map(len, a)); o = np.zeros(n); [o.__setitem__(slice(0, len(x)), o[:len(x)] + x) for x in a]; return o
def rev(x, d=.5, g=.25): h = noise(d) * np.exp(-T(d) * 7 / d); h[0] = 0; y = np.convolve(x, h / np.sqrt((h ** 2).sum())); z = np.concatenate([x, np.zeros(len(y) - len(x))]); return z + g * y
S = {}
# ----- 叫聲 -----
def squeak(d, a, b): f = curve(d, [(0, a), (d * .4, b), (d, a * .9)]) * (1 + .03 * np.sin(2 * np.pi * 38 * T(d))); return (sine(f) + .35 * sine(2 * f)) * env(d, .012, .05)
S['rat'] = cat(squeak(.11, 2300, 3100), .05, squeak(.09, 2500, 3300), .04, squeak(.16, 2400, 3600))
S['ox'] = clip('3-163727-A-3', .15, 2.0, 1.25)
def roar(d, f0, rough, g): t = T(d); f = curve(d, f0) * (1 + .06 * lp(noise(d), 30) * 8); s = np.tanh(3 * saw(f)) * (1 + .7 * np.sign(np.sin(2 * np.pi * rough * t + 2 * lp(noise(d), 12) * 6))); return form(s + .9 * noise(d) * .6, g) * env(d, .08, .45, 1.5)
S['tiger'] = rev(roar(1.15, [(0, 90), (.25, 150), (.6, 120), (1.15, 62)], 31, [(320, 2.2), (760, 1.6), (1500, .7), (2600, .35)]), .4, .2)
S['rabbit'] = cat(*[mix(sine(curve(.13, [(0, 300 + 120 * i), (.13, 700 + 180 * i)])) * env(.13, .006, .09), .0 * noise(.13)) for i in range(3)], squeak(.12, 1500, 2100) * .7)
S['dragon'] = rev(mix(roar(1.6, [(0, 55), (.4, 105), (1.0, 88), (1.6, 40)], 23, [(210, 2.6), (520, 1.6), (1150, .9), (2300, .4)]), .5 * lp(noise(1.6), 90) * 9 * env(1.6, .2, .8)), .9, .45)
S['snake'] = hp(noise(.95), 4200) * .6 * env(.95, .12, .35) * (1 + .25 * np.sin(2 * np.pi * 24 * T(.95)))
d = 1.15; S['horse'] = form(np.tanh(2 * saw(curve(d, [(0, 700), (.15, 1250), (.5, 980), (1.15, 420)]) * (1 + .13 * np.sin(2 * np.pi * curve(d, [(0, 13), (1.15, 8)]) * T(d))))) + .3 * noise(d), [(900, 1.3), (1500, 1.6), (2700, .8), (3900, .3)]) * env(d, .04, .4) * (1 + .5 * np.sin(2 * np.pi * 11 * T(d)))
d = .85; S['sheep'] = form(saw(curve(d, [(0, 360), (.15, 430), (.85, 350)]) * (1 + .045 * np.sin(2 * np.pi * 9 * T(d)))) + .12 * noise(d), [(700, 1.6), (1750, 1.5), (2700, .7)]) * env(d, .05, .2) * (1 + .45 * np.sin(2 * np.pi * 9 * T(d)))
def oo(d, a, b, g): return form(saw(curve(d, [(0, a), (d * .5, b), (d, a * .85)])) + .15 * noise(d), g) * env(d, .025, .07)
O, AH = [(420, 2), (900, 1), (2400, .2)], [(950, 1.8), (1500, 1.4), (2900, .6)]
S['monkey'] = cat(oo(.13, 420, 560, O), .05, oo(.13, 460, 620, O), .05, oo(.15, 620, 1000, AH), .03, oo(.2, 700, 1250, AH))
S['rooster'] = clip('4-208021-A-1', .3, 2.15, 1.3)
S['dog'] = clip('4-199261-A-0', .22, .95)
S['pig'] = clip('3-257858-A-2', .15, 1.1)
# ----- 五行（碰、槓、胡時） -----
def water(d, k): # 水花
    o = bp(noise(d), 500, 5200) * env(d, .01, d * .85, 2.2) * .55
    for _ in range(k): s = rng.uniform(.02, d * .6); f = rng.uniform(500, 1500); b = .05 + rng.random() * .06; y = sine(curve(b, [(0, f), (b, f * 2.1)])) * env(b, .004, b * .8) * .35; i = int(s * SR); o[i:i + len(y)] += y[:len(o) - i]
    return o
def wood(d, n): o = np.zeros(int(d * SR)); t = T(.22); [o.__setitem__(slice(i := int(j * .085 * SR), i + len(t)), o[i:i + len(t)] + sum(np.exp(-t * q) * np.sin(2 * np.pi * f * (1 + .12 * j) * t) * g for f, q, g in ((420, 30, 1), (980, 42, .6), (1730, 60, .3)))) for j in range(n)]; return o + bp(noise(d), 1800, 7000) * env(d, .05, d * .8, 2) * .12
def fire(d): return lp(noise(d), 1500) * curve(d, [(0, .1), (.12, 1.5), (d, 0)]) + hp(noise(d), 2500) * (rng.random(int(d * SR)) > .9985).astype(float) * 4 + sine(curve(d, [(0, 60), (.12, 190), (d, 50)])) * env(d, .05, d * .7) * .5
def earth(d): t = T(d); return np.tanh(2.2 * sine(curve(d, [(0, 120), (.1, 62), (d, 34)])) * np.exp(-t * 4.5 / d * .8)) + lp(noise(d), 420) * np.exp(-t * 6 / d) * 2.2 + bp(noise(d), 700, 2600) * np.exp(-t * 14 / d) * .35
def metal(d): t = T(d); return sum(np.exp(-t * q / d) * np.sin(2 * np.pi * f * t) * g for f, q, g in ((1318, 4, .6), (1975, 5, .5), (2637, 5, .45), (3560, 7, .3), (5274, 8, .2), (659, 5, .3))) + hp(noise(d), 5000) * np.exp(-t * 60) * .5
S['e_water'] = water(.7, 9); S['e_wood'] = wood(.55, 3); S['e_fire'] = fire(.75); S['e_earth'] = earth(.7); S['e_metal'] = metal(.9)
S['E_water'] = rev(water(1.5, 26), .7); S['E_wood'] = rev(wood(1.1, 8), .6); S['E_fire'] = rev(fire(1.5), .6); S['E_earth'] = rev(earth(1.5), .8); S['E_metal'] = rev(mix(metal(1.8), cat(.12, metal(1.5) * .8), cat(.26, metal(1.3) * .7)), .6)
# ----- 其他 -----
P = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5]
def pluck(f, d=.7, g=1):
    n = int(SR / f); e = np.zeros(int(d * SR)); e[:n] = rng.uniform(-1, 1, n); a = np.zeros(n + 2); a[0] = 1; a[n] = -.498; a[n + 1] = -.498; return lfilter([1], a, e) * g * env(d, .001, .15)
def tune(notes): n = max(int((t + 1.2) * SR) for t, *_ in notes); o = np.zeros(n); [o.__setitem__(slice(i := int(t * SR), i + len(y)), o[i:i + len(y)] + y) for t, f, g in notes for y in [pluck(f, 1.1, g)]]; return rev(o, .6, .3)
S['flower'] = tune([(i * .06, f, .7) for i, f in enumerate([P[2], P[4], P[5], P[7]])])
S['win'] = mix(tune([(i * .09, f, .9) for i, f in enumerate(P)] + [(.85, P[0], 1), (.85, P[3], 1), (.85, P[5], 1), (1.1, P[7], 1)]), cat(.8, metal(1.6) * .35))
S['lose'] = tune([(0, P[4] / 2, 1), (.2, P[3] / 2, 1), (.4, P[1] / 2, 1), (.7, P[0] / 2, 1)])
S['ting'] = cat(metal(.35) * .5, metal(.9) * .7); S['turn'] = tune([(0, P[4], .5), (.08, P[6], .5)]); S['tick'] = wood(.25, 1) * .5
for n in ('pick-1', 'place-1', 'place-2', 'place-3', 'flip-1', 'pair-1', 'pair-2', 'shuffle-1', 'shuffle-2', 'shuffle-3'):
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'{J}/sounds/{n}.m4a', '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout; S[n] = np.frombuffer(r, 'f4').astype(float)
# 打牌：實錄的籌碼聲 + 合成的硬塑膠敲桌聲，聽起來像麻將牌拍在桌上
t = T(.16); clack = sum(np.exp(-t * q) * np.sin(2 * np.pi * f * t) * g for f, q, g in ((1850, 95, 1), (3120, 120, .7), (4700, 160, .4), (240, 60, .9))) + hp(noise(.16), 2500) * np.exp(-t * 220) * .8
S['clack'] = mix(clack, S['place-1'] / np.abs(S['place-1']).max() * .5); S['slam'] = mix(clack * 1.2, earth(.35) * .8, S['place-2'] / np.abs(S['place-2']).max() * .5)
LV = {'snake': .5, 'clack': .7, 'turn': .5, 'tick': .5}
buf, off, pos = [], {}, 0
for k, x in S.items():
    x = np.asarray(x) / np.abs(x).max() * LV.get(k, .85); off[k] = [round(pos / SR, 3), round(len(x) / SR, 3)]; buf += [x, np.zeros(SR // 8)]; pos += len(x) + SR // 8
sf.write('/tmp/sfx.wav', np.concatenate(buf), SR); D = 'mahjong/public/sfx'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/sfx.wav', '-c:a', 'libmp3lame', '-b:a', '64k', f'{D}/sfx.mp3'], check=True)
json.dump(off, open(f'{D}/sfx.json', 'w'), separators=(',', ':')); print(round(pos / SR, 1), '秒', {k: v[1] for k, v in off.items()})
