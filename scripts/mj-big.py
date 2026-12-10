# 產生胡牌大特效的聲音（mahjong/public/sfx/big.mp3 + big.json），全部用程式合成：python3 scripts/mj-big.py
import json, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
SR = 32000; rng = np.random.default_rng(8)
T = lambda d: np.arange(int(d * SR)) / SR
noise = lambda d: rng.standard_normal(int(d * SR))
def flt(x, f, kind): return sosfilt(butter(2, f, kind, fs=SR, output='sos'), x)
lp = lambda x, f: flt(x, f, 'low'); hp = lambda x, f: flt(x, f, 'high'); bp = lambda x, a, b: flt(x, [a, b], 'band')
def cv(d, p): return np.interp(T(d), [q[0] for q in p], [q[1] for q in p])
def sine(f): return np.sin(2 * np.pi * np.cumsum(f) / SR)
def unit(x): return x / np.abs(x).max()
def rev(x, d=1.2, g=.35): h = noise(d) * np.exp(-T(d) * 6 / d); y = np.convolve(x, h / np.sqrt((h ** 2).sum())); return np.concatenate([x, np.zeros(len(y) - len(x))]) + g * y
def at(total, *items):
    o = np.zeros(int(total * SR))
    for t, x in items: i = int(t * SR); x = x[:len(o) - i]; o[i:i + len(x)] += x
    return o
def boom(d, f0=110, f1=28): t = T(d); return np.tanh(3 * sine(cv(d, [(0, f0), (.12, (f0 + f1) / 2), (d, f1)])) * np.exp(-t * 3.2 / d)) + unit(lp(noise(d), 300)) * np.exp(-t * 6 / d)
def crackle(d, n, lo=800, hi=7000): # 一連串劈啪聲
    o = np.zeros(int(d * SR))
    for _ in range(n): i = int(rng.random() ** 1.6 * (d - .1) * SR); L = int(rng.uniform(.004, .05) * SR); o[i:i + L] += bp(rng.standard_normal(L + 64), lo, hi)[:L] * np.linspace(1, 0, L) * rng.uniform(.3, 1)
    return o
S = {}
def thunder(d): return unit(rev(at(d, (0, unit(hp(noise(.16), 900)) * np.exp(-T(.16) * 28) * 1.3), (.015, unit(crackle(.7, 60)) * .8), (.03, boom(1.1, 130, 30)), (.1, unit(lp(noise(d - .1), 190) * (1 + .8 * np.sin(2 * np.pi * 5 * T(d - .1) + 3 * lp(noise(d - .1), 4) * 60))) * np.exp(-T(d - .1) * 1.7) * 1.1)), 1.0, .3))
S['thunder'] = thunder(2.3)
d = 3.0; S['water'] = unit(unit(bp(noise(d), 120, 3600)) * cv(d, [(0, .05), (.9, .8), (1.4, 1), (2.1, .7), (3, 0)]) + unit(lp(noise(d), 160)) * cv(d, [(0, .1), (1.2, 1), (3, 0)]) * .9 + unit(hp(noise(d), 4500)) * cv(d, [(0, 0), (1.1, .1), (1.4, .45), (3, 0)]))
S['fire'] = unit(at(3.0, (0, unit(lp(noise(3), 900)) * cv(3, [(0, .05), (.5, .8), (2, .9), (3, 0)])), (.2, unit(crackle(2.6, 260, 1500, 9000)) * .45), (.15, boom(1.4, 90, 26)), (.85, boom(1, 120, 32) * .8), (1.45, boom(1.2, 110, 28) * .9)))
S['earth'] = unit(at(3.0, (0, unit(lp(noise(3), 110)) * cv(3, [(0, .2), (.9, 1.2), (1.6, 1), (3, 0)])), (.25, unit(crackle(1.3, 70, 300, 3000)) * .8), (1.25, boom(1.5, 120, 24) * 1.2), (1.25, unit(crackle(1.5, 170, 1800, 9000)) * .75)))
t = T(3.0); S['wood'] = unit(unit(bp(noise(3), 180, 900) * 1.4 + .0) * cv(3, [(0, .05), (1, 1), (2.2, .9), (3, 0)]) * (1 + .45 * np.sin(2 * np.pi * 2.6 * t)) + .35 * sine(cv(3, [(0, 260), (.8, 520), (1.3, 430), (2, 640), (3, 240)]) * (1 + .02 * np.sin(2 * np.pi * 7 * t))) * cv(3, [(0, 0), (1, .7), (3, 0)]) + unit(crackle(3, 60, 400, 2500)) * .4)
def clang(f): t = T(.8); return sum(np.exp(-t * q) * np.sin(2 * np.pi * f * r * t) * g for r, q, g in ((1, 6, .6), (1.51, 8, .5), (2.32, 10, .4), (3.9, 16, .3))) + unit(hp(noise(.8), 4000)) * np.exp(-t * 45) * .6
S['metal'] = unit(at(3.0, *[(i * .085 + rng.random() * .05, clang(rng.uniform(700, 1900)) * rng.uniform(.4, .9)) for i in range(20)], (.1, unit(hp(noise(2), 2500)) * cv(2, [(0, 0), (1, .3), (2, 0)])), (1.4, boom(1.2, 110, 30))))
# 大字砸下來：重低音＋大鑼
t = T(3.2); gong = sum(np.exp(-t * q) * np.sin(2 * np.pi * f * t + 2.5 * np.exp(-t * 3) * np.sin(2 * np.pi * f * .5 * t)) * g for f, q, g in ((98, 1, 1), (147, 1.2, .7), (221, 1.5, .6), (333, 1.9, .5), (487, 2.4, .4), (760, 3.4, .25)))
S['slam'] = unit(at(3.2, (0, boom(1.4, 170, 26) * 1.5), (0, unit(hp(noise(.2), 1500)) * np.exp(-T(.2) * 25)), (.01, unit(gong) * .9)))
S['coins'] = unit(at(2.2, *[(rng.random() * 1.7, (lambda f, q: np.exp(-T(.35) * 14) * (np.sin(2 * np.pi * f * T(.35)) + .6 * np.sin(2 * np.pi * f * 1.48 * T(.35))) * q)(rng.uniform(2600, 5200), rng.uniform(.2, .8))) for _ in range(70)]))
buf, off, pos = [], {}, 0
for k, x in S.items():
    m = int(.12 * SR); x = x.copy() * .92; x[-m:] *= np.linspace(1, 0, m); off[k] = [round(pos / SR, 3), round(len(x) / SR, 3)]; buf += [x, np.zeros(SR // 8)]; pos += len(x) + SR // 8
sf.write('/tmp/big.wav', np.concatenate(buf), SR)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/big.wav', '-c:a', 'libmp3lame', '-b:a', '72k', 'mahjong/public/sfx/big.mp3'], check=True)
json.dump(off, open('mahjong/public/sfx/big.json', 'w'), separators=(',', ':')); print(round(pos / SR, 1), off)
