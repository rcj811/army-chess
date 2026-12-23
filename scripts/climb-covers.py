# 大老二、鬥地主的大廳封面（880×540 webp）：原創構圖，絨布牌桌＋一把扇形撲克牌＋招牌字
import math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F = '/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'; FS = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
S = 2; W, H = 880 * S, 540 * S
def font(sz, f=F, idx=3): return ImageFont.truetype(f, int(sz * S), index=idx) if f == F else ImageFont.truetype(f, int(sz * S))
def card(label, suit, red, w=150):
    w *= S; h = int(w * 1.4); im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=int(w * .1), fill=(255, 252, 244), outline=(205, 191, 159), width=2 * S)
    col = (200, 50, 43) if red else (29, 26, 23)
    if suit in ('大王', '小王'):
        d.text((w * .5, h * .52), suit[0] + '\n' + suit[1], font=font(56), fill=col, anchor='mm', align='center', spacing=-4 * S)
        d.text((w * .14, h * .1), 'J\nO\nK\nE\nR', font=font(17, FS), fill=col, anchor='ma', align='center', spacing=-6 * S)
    else:
        d.text((w * .1, h * .05), label, font=font(40, FS), fill=col); d.text((w * .12, h * .05 + 46 * S), suit, font=font(30, FS), fill=col)
        d.text((w * .58, h * .6), suit, font=font(92, FS), fill=col, anchor='mm')
    return im
def cover(path, title, sub, felt, felt2, rim, accent, cards):
    im = Image.new('RGB', (W, H), felt2); d = ImageDraw.Draw(im)
    for r in range(int(H * 1.1), 0, -6 * S):  # 絨布光暈
        t = r / (H * 1.1); c = tuple(int(felt[i] * (1 - t) + felt2[i] * t) for i in range(3)); d.ellipse([W * .62 - r, H * .55 - r * .8, W * .62 + r, H * .55 + r * .8], fill=c)
    d.rectangle([0, 0, W, 14 * S], fill=rim); d.rectangle([0, H - 14 * S, W, H], fill=rim)
    # 扇形手牌
    n = len(cards); cx, cy = W * .66, H * 1.02
    for i, (lb, su, rd) in enumerate(cards):
        a = (i - (n - 1) / 2) * 11; c = card(lb, su, rd).rotate(-a, expand=True, resample=Image.BICUBIC)
        sh = Image.new('RGBA', c.size, (0, 0, 0, 0)); sh.paste((0, 0, 0, 110), mask=c.split()[3]); sh = sh.filter(ImageFilter.GaussianBlur(8 * S))
        rad = 330 * S; x = cx + rad * math.sin(math.radians(a)) - c.width / 2; y = cy - rad * math.cos(math.radians(a)) - c.height / 2
        im.paste(sh, (int(x + 6 * S), int(y + 10 * S)), sh); im.paste(c, (int(x), int(y)), c)
    d = ImageDraw.Draw(im)
    for dx, dy in ((0, 6),):
        d.text((56 * S + dx * S, 120 * S + dy * S), title, font=font(118), fill=(42, 29, 18))
    d.text((56 * S, 120 * S), title, font=font(118), fill=accent, stroke_width=4 * S, stroke_fill=(42, 29, 18))
    d.rounded_rectangle([58 * S, 300 * S, 58 * S + d.textlength(sub, font=font(30)) + 40 * S, 352 * S], radius=26 * S, fill=(200, 50, 43))
    d.text((78 * S, 304 * S), sub, font=font(30), fill=(255, 255, 255))
    im.resize((880, 540), Image.LANCZOS).save(path, 'WEBP', quality=86)
cover('portal/img/bigtwo.webp', '大老二', '梅花3先出・2最大', (24, 110, 100), (8, 46, 42), (90, 52, 23), (255, 207, 74),
      [('3', '♣', 0), ('3', '♦', 1), ('3', '♥', 1), ('K', '♠', 0), ('K', '♥', 1), ('2', '♠', 0)])
cover('portal/img/doudizhu.webp', '鬥地主', '叫分搶地主・炸彈翻倍', (170, 70, 40), (74, 24, 14), (107, 58, 20), (255, 211, 77),
      [('8', '♣', 0), ('8', '♦', 1), ('8', '♥', 1), ('8', '♠', 0), ('', '小王', 0), ('', '大王', 1)])
print('done')
