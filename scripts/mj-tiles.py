# 產生麻將牌面貼圖（mahjong/public/tiles/*.webp）：python3 scripts/mj-tiles.py <素材資料夾>
# 素材資料夾底下要有三個 GitHub 專案：
#   FluffyStuff_riichi-mahjong-tiles（CC0）、lietxia（lietxia/mahjong_graphic，M+ 字型授權）、zddd312_mahjong-tiles（M+ 字型授權）
import sys, os, subprocess, io, math
from PIL import Image, ImageChops, ImageDraw, ImageFilter
R = sys.argv[1]; OUT = 'mahjong/public/tiles'
CW, CH, COLS, ROWS = 224, 304, 8, 6
ORDER = [f'{n}m' for n in range(1, 10)] + [f'{n}p' for n in range(1, 10)] + [f'{n}s' for n in range(1, 10)] + ['dong', 'nan', 'xi', 'bei', 'zhong', 'fa', 'bai'] + ['chun', 'xia', 'qiu', 'ddong', 'mei', 'lan', 'ju', 'zu']
LX = f'{R}/lietxia/Vectors 矢量图/SVG(透明背景 Transparent background)'
def svg(p, w):
    return Image.open(io.BytesIO(subprocess.run(['rsvg-convert', '-w', str(w), p], capture_output=True, check=True).stdout)).convert('RGBA')
STRETCH = 1.1
def fit(im, w, h):
    bb = im.getbbox()
    if not bb: return Image.new('RGBA', (CW, CH))
    im = im.crop(bb); s = min(w / im.width, h / im.height); x, y = im.width * s, im.height * s
    x, y = min(w, x * STRETCH), min(h, y * STRETCH)  # 留白多的方向再拉寬一點，字看起來更大
    im = im.resize((max(1, round(x)), max(1, round(y))), Image.LANCZOS)
    o = Image.new('RGBA', (CW, CH)); o.paste(im, ((CW - im.width) // 2, (CH - im.height) // 2)); return o
def bai(col):
    S = 4; o = Image.new('RGBA', (CW * S, CH * S)); d = ImageDraw.Draw(o)
    for m, w in ((29, 10), (49, 5)): d.rounded_rectangle([m * S, (m + 4) * S, (CW - m) * S, (CH - m - 4) * S], 16 * S, outline=col, width=w * S)
    return o.resize((CW, CH), Image.LANCZOS)
FL = {'chun': 'chun', 'xia': 'xia', 'qiu': 'qiu', 'ddong': 'dong', 'mei': 'mei', 'lan': 'lan', 'ju': 'ju', 'zu': 'zu'}
BOX = lambda k: (166, 246) if k[-1] == 'm' else (176, 250) if k[-1] in 'ps' and len(k) == 2 else (180, 254) if k in FL else (170, 222)
def classic(k):
    if k == 'bai': return bai((24, 56, 140, 255))
    z = {'dong': 'z1', 'nan': 'z2', 'xi': 'z3', 'bei': 'z4', 'zhong': 'z5', 'fa': 'z6'}
    if k in FL: p = f'{LX}/{FL[k]}.svg'
    elif k in z: p = f'{R}/zddd312_mahjong-tiles/src/{z[k]}.svg'
    elif k[-1] == 'm' or k == '1s': p = f'{R}/zddd312_mahjong-tiles/src/{k}.svg'
    else: p = f'{LX}/{k}.svg'
    return fit(svg(p, 700), *BOX(k))
def fluffy(folder):
    H = {'dong': 'Ton', 'nan': 'Nan', 'xi': 'Shaa', 'bei': 'Pei', 'zhong': 'Chun', 'fa': 'Hatsu'}
    def f(k):
        if k == 'bai': return bai((255, 255, 255, 255) if folder == 'Black' else (30, 60, 150, 255))
        if k in FL: return fit(svg(f'{LX}/{FL[k]}.svg', 700), *BOX(k))
        n = H.get(k) or {'m': 'Man', 'p': 'Pin', 's': 'Sou'}[k[-1]] + k[0]
        return fit(svg(f'{R}/FluffyStuff_riichi-mahjong-tiles/{folder}/{n}.svg', 700), *BOX(k))
    return f
def remap(im, fn):
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a: px[x, y] = (*fn(r, g, b), a)
    return im
red = lambda r, g, b: r > g * 1.6 and r > b * 1.3
grn = lambda r, g, b: g > r * 1.3 and g > b * 1.05
def mono(c1, c2): return lambda r, g, b: (c2 if red(r, g, b) else (c1 if r + g + b < 560 else tuple(min(255, v + 120) for v in c1)))
BLACKFL = lambda r, g, b: (255, 176, 46) if red(r, g, b) else (245, 245, 245)
LIVELY = lambda r, g, b: (214, 34, 44) if red(r, g, b) else (10, 130, 62) if grn(r, g, b) else (28, 58, 158) if b > r * 1.3 else (r, g, b)
PINK = lambda r, g, b: (226, 46, 106) if red(r, g, b) else (34, 150, 120) if grn(r, g, b) else (110, 66, 170) if b > r * 1.25 else (94, 48, 92)
A, B, C = classic, fluffy('Regular'), fluffy('Black')
#  代號      牌面畫法                                  底色             刻痕亮邊
T = {
 'classic': (lambda k: remap(A(k), LIVELY),            (252, 250, 243), (255, 255, 255)),
 'ink':     (B,                                        (248, 240, 222), (255, 253, 244)),
 'black':   (lambda k: remap(C(k), BLACKFL) if k in FL else C(k), (30, 30, 34), (70, 70, 78)),
 'jade':    (lambda k: remap(A(k), mono((255, 226, 140), (255, 150, 84))), (13, 92, 68), (40, 140, 106)),
 'blue':    (lambda k: remap(B(k), mono((22, 60, 160), (64, 120, 214))), (246, 250, 255), (255, 255, 255)),
 'sakura':  (lambda k: remap(A(k), PINK),              (255, 240, 244), (255, 255, 255)),
}
os.makedirs(OUT, exist_ok=True)
for name in (sys.argv[2:] or T):
    f, bg, hi = T[name]; sheet = Image.new('RGB', (CW * COLS, CH * ROWS), bg)
    for i, k in enumerate(ORDER):
        art = f(k); cell = Image.new('RGBA', (CW, CH), (*bg, 255)); al = art.getchannel('A')
        if name == 'blue': # 青花瓷：四角加一點纏枝紋
            d = ImageDraw.Draw(cell); c = (150, 182, 232, 255)
            for x, y, a0 in ((18, 18, 0), (CW - 18, 18, 90), (CW - 18, CH - 18, 180), (18, CH - 18, 270)):
                d.arc([x - 14, y - 14, x + 14, y + 14], a0, a0 + 90, fill=c, width=3); d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=c)
        # 陰刻效果：右下一條亮邊、左上一條暗邊
        lt = Image.new('RGBA', (CW, CH), (*hi, 255)); lt.putalpha(ImageChops.offset(al, 2, 2)); cell.alpha_composite(lt)
        sh = Image.new('RGBA', (CW, CH), (0, 0, 0, 255)); sh.putalpha(ImageChops.offset(al, -1, -1).point(lambda v: int(v * .35))); cell.alpha_composite(sh)
        cell.alpha_composite(art); sheet.paste(cell.convert('RGB'), (i % COLS * CW, i // COLS * CH))
    sheet.save(f'{OUT}/{name}.webp', quality=88, method=6); print(name, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
