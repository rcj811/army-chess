# 產生麻將配樂（原創旋律，全部合成）：過年喜慶 festive.mp3、聽牌緊張 tense.mp3。python3 scripts/mj-music.py
import json, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, lfilter
SR = 32000; rng = np.random.default_rng(88)
T = lambda d: np.arange(int(d * SR)) / SR
def flt(x, f, k, o=2): return sosfilt(butter(o, f, k, fs=SR, output='sos'), x)
unit = lambda x: x / (np.abs(x).max() + 1e-9)
def note(root, deg): # deg：五聲音階 1 2 3 5 6，+ 高八度 - 低八度
    o = deg.count('+') - deg.count('-'); return root * 2 ** ({'1': 0, '2': 2, '3': 4, '5': 7, '6': 9, 'b3': 3, '4': 5, 'b7': 10}[deg.strip('+-')] / 12 + o)
def pluck(f, d, br=.5, dec=.996): # 琵琶／古箏
    n = max(2, int(SR / f)); e = np.zeros(int(d * SR)); b = rng.uniform(-1, 1, n); b = np.convolve(b, np.ones(3) / 3, 'same') * (1 - br) + b * br; e[:n] = b; a = np.zeros(n + 2); a[0] = 1; a[n] = -dec * .5; a[n + 1] = -dec * .5; y = lfilter([1], a, e); m = min(len(y), int(.03 * SR)); y[-m:] *= np.linspace(1, 0, m); return unit(y)
def reed(f, d): # 嗩吶／笛子混合
    t = T(d); v = f * (1 + .011 * np.sin(2 * np.pi * 5.8 * t) * np.clip((t - .12) * 5, 0, 1)) * (1 - .04 * np.exp(-t * 40)); ph = np.cumsum(v) / SR; s = 2 * (ph % 1) - 1; s = sosfilt(butter(2, [700, 3600], 'band', fs=SR, output='sos'), s) * .8 + .5 * np.sin(2 * np.pi * ph) + .22 * np.sin(4 * np.pi * ph); e = np.minimum(1, t / .025) * np.clip((d - t) / .06, 0, 1); return s * e * (.8 + .2 * np.exp(-t * 5))
def drum(f=95, d=.5): t = T(d); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * np.exp(-t * 32))) / SR) * np.exp(-t * 8.5) + flt(rng.standard_normal(len(t)), 1500, 'low') * np.exp(-t * 55) * .7
def cym(d=.5, q=9): t = T(d); return unit(flt(rng.standard_normal(len(t)), [3200, 11000], 'band')) * np.exp(-t * q) + sum(np.sin(2 * np.pi * f * t) for f in (2210, 3170, 4390, 5630)) * .07 * np.exp(-t * q)
def gong(d=.7, f=520): t = T(d); return sum(np.sin(2 * np.pi * np.cumsum(f * r * (1 + .13 * (1 - np.exp(-t * 7)))) / SR) * g * np.exp(-t * q) for r, q, g in ((1, 5, 1), (1.48, 7, .5), (2.13, 9, .35)))
def block(f=1150): t = T(.09); return np.sin(2 * np.pi * f * t) * np.exp(-t * 60) + .4 * np.sin(2 * np.pi * f * 2.4 * t) * np.exp(-t * 90)
class Mix:
    def __init__(s, beats, bpm): s.b = 60 / bpm; s.n = int(round(beats * s.b * SR)); s.L = np.zeros(s.n); s.R = np.zeros(s.n)
    def put(s, beat, x, g=1, pan=0): # 超過結尾的餘音繞回開頭，接起來聽不出接縫
        i = int(beat * s.b * SR) % s.n; idx = (i + np.arange(len(x))) % s.n; np.add.at(s.L, idx, x * g * np.sqrt((1 - pan) / 2) * 1.2); np.add.at(s.R, idx, x * g * np.sqrt((1 + pan) / 2) * 1.2)
    def out(s, name, kb):
        y = np.stack([s.L, s.R], 1); d = int(.21 * SR); w = np.roll(y[:, ::-1], d, 0) * .16 + np.roll(y, int(.37 * SR), 0) * .09; y = np.tanh((y + w) / np.abs(y).max() * 1.5) * .8
        pad = SR // 4; z = np.concatenate([y[-pad:], y, y[:pad]]); sf.write('/tmp/m.wav', z, SR); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/m.wav', '-c:a', 'libmp3lame', '-b:a', f'{kb}k', f'mahjong/public/sfx/{name}.mp3'], check=True); return [.25, round(.25 + s.n / SR, 4)]
# ---------- 過年喜慶：132 拍，D 宮調，鑼鼓＋嗩吶＋琵琶 ----------
A = '5:.5 6:.5 1+:1 6:.5 5:.5 3:1|5:.5 3:.5 2:.5 3:.5 1:2|2:.5 3:.5 5:1 6:.5 5:.5 6:1|1+:.5 6:.5 5:.5 3:.5 2:2'
A2 = '5:.5 6:.5 1+:1 6:.5 5:.5 3:1|2:.5 3:.5 5:.5 6:.5 1+:2|2+:.5 1+:.5 6:1 5:.5 6:.5 3:1|2:.5 5:.5 3:.5 2:.5 1:2'
B = '3+:1 2+:.5 1+:.5 2+:1 6:1|1+:.5 2+:.5 1+:.5 6:.5 5:2|6:.5 6:.5 5:.5 6:.5 1+:1 2+:1|3+:.5 2+:.5 1+:.5 2+:.5 6:2'
B2 = '3+:1 2+:.5 1+:.5 2+:1 6:1|1+:.5 6:.5 5:.5 3:.5 5:2|3:.5 5:.5 6:.5 1+:.5 2+:.5 1+:.5 6:.5 5:.5|1+:.5 1+:.5 2+:.5 6:.5 1+:2'
C = ['1 5 1 5', '1 5 1 3', '2 6 5 2', '5 2 5 5'], ['1 5 1 5', '1 5 1 6', '6 3 2 6', '5 5 1 1'], ['1 5 6 3', '6 3 5 5', '6 3 2 6', '2 6 6 6'], ['1 5 6 3', '6 3 5 5', '3 6 2 5', '1 5 1 1']
form = [(A, C[0], 0), (A2, C[1], 1), (B, C[2], 1), (B2, C[3], 1), (A, C[0], 2), (A2, C[1], 2)]; root = 293.66; m = Mix(len(form) * 16, 132)
for s, (mel, ch, lv) in enumerate(form):
    for j, bar in enumerate(mel.split('|')):
        b0 = s * 16 + j * 4; b = b0
        for tok in bar.split():
            d, l = tok.split(':'); l = float(l); f = note(root, d); m.put(b, pluck(f, .9), .42, -.25)
            if l >= 1: # 長音加琵琶輪指
                for q in np.arange(.25, l, .25): m.put(b + q, pluck(f, .4), .2, -.25)
            if lv == 1: m.put(b, reed(f, l * m.b * .94), .2, .12)
            if lv == 2: m.put(b, pluck(f * 2, .6, .8), .22, .35); m.put(b, reed(f, l * m.b * .94), .15, .12)
            b += l
        for i, d in enumerate(ch[j].split()): f = note(root / 4, d); m.put(b0 + i, pluck(f * 2, .7, .15, .992), .42); m.put(b0 + i + .5, pluck(f * 4, .3, .3), .16, .3); m.put(b0 + i + .5, pluck(f * 6, .3, .3), .12, .3)
        fill = j == 3
        for q, g in ((0, 1), (1.5, .55), (2, .85), (3, .5), (3.5, .6)): m.put(b0 + q, drum(88), .62 * g)
        if fill:
            for i in range(8): m.put(b0 + 2 + i / 4, drum(120 + i * 6, .25), .2 + .05 * i)
        for q in (1, 3): m.put(b0 + q, cym(.3, 16), .17, .3)
        for q in np.arange(0, 4, .5): m.put(b0 + q, block(1250 if q % 1 else 950), .1, -.4)
        if j % 2 == 0: m.put(b0, gong(.8, 560), .13, -.15)
        if j == 0: m.put(b0, cym(1.6, 3), .2, .2)
        if fill: m.put(b0 + 3, gong(.5, 720), .12, .25); m.put(b0 + 3.5, gong(.5, 720), .1, .25)
loops = {'festive': m.out('festive', 80)}
# ---------- 聽牌緊張：150 拍，A 羽調，心跳大鼓＋急促琵琶＋越來越高的弦 ----------
root = 220.0; m = Mix(64, 150); RIFF = ['1 1 b3 1 4 1 b3 b7-', '1 1 b3 1 5 4 b3 1', '1 1 b3 1 4 1 b3 b7-', '5 5 4 5 b7 5 4 b3']
for bar in range(16):
    b0 = bar * 4; lv = bar // 4
    for i, d in enumerate(RIFF[bar % 4].split()):
        f = note(root / 2, d); m.put(b0 + i * .5, pluck(f, .35, .7), .42 if i % 4 == 0 else .3, -.2); m.put(b0 + i * .5 + .25, pluck(f, .25, .7), .2, -.2)
        if lv >= 2: m.put(b0 + i * .5, pluck(f * 4, .25, .9), .13 + .03 * lv, .35)
    for q in (0, .5, 2, 2.5): m.put(b0 + q, drum(62, .55), .85 if q % 1 == 0 else .5) # 咚咚、咚咚的心跳
    for q in range(4): m.put(b0 + q, block(1500), .14, .45); m.put(b0 + q + .5, block(1150), .09, .45)
    d = 4 * m.b; t = T(d); base = note(root, ['1', 'b3', '4', '5'][lv]); tr = (.55 + .45 * np.sign(np.sin(2 * np.pi * 10 * t))); s = sum(2 * ((base * r * t + p) % 1) - 1 for r, p in ((1, 0), (1.006, .3), (1.5, .6))); s = flt(s, [300, 1500 + 500 * lv], 'band') * lp if False else flt(s, [300, 1500 + 500 * lv], 'band') * flt(tr, 60, 'low') * (.5 + .5 * (bar % 4 + t / d) / 4); m.put(b0, unit(s), .12 + .025 * lv, .1)
    if bar % 4 == 3:
        for i in range(12): m.put(b0 + 1 + i / 4, drum(90 + i * 7, .22), .16 + .035 * i)
    if bar % 4 == 0: m.put(b0, cym(1.8, 2.6), .22); m.put(b0, gong(1.4, 190), .25)
loops['tense'] = m.out('tense', 72)
json.dump(loops, open('mahjong/public/sfx/music.json', 'w')); print(loops)
