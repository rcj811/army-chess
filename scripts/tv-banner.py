# 電視主畫面的 App 橫幅（320×180）：夜市紅底、燈泡串、「夜市賓果」＋三顆賓果球
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import sys
S = 4; W, H = 320 * S, 180 * S
im = Image.new('RGB', (W, H), '#1a0d10'); d = ImageDraw.Draw(im)
for y in range(H):  # 暗紅漸層
    t = y / H; d.line([(0, y), (W, y)], fill=(int(0x3a - 0x20 * t), int(0x12 - 0x6 * t), int(0x18 - 0x8 * t)))
glow = Image.new('RGB', (W, H), 'black'); g = ImageDraw.Draw(glow)
for i in range(11):  # 燈泡串
    x = 20 * S + i * 28 * S; y = 14 * S + (6 * S if i % 2 else 0)
    g.ellipse([x - 9 * S, y - 9 * S, x + 9 * S, y + 9 * S], fill='#a8781a')
im = Image.composite(im, im, Image.new('L', (W, H), 255)); im = Image.blend(im, Image.eval(glow.filter(ImageFilter.GaussianBlur(8 * S)), lambda v: v), 0.35)
d = ImageDraw.Draw(im)
d.line([(0, 8 * S), (W, 8 * S)], fill='#3b2a20', width=S)
for i in range(11):
    x = 20 * S + i * 28 * S; y = 14 * S + (6 * S if i % 2 else 0)
    d.ellipse([x - 4 * S, y - 4 * S, x + 4 * S, y + 4 * S], fill='#ffd25a')
F = '/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'
title = ImageFont.truetype(F, 52 * S, index=3); sub = ImageFont.truetype(F, 20 * S, index=3); num = ImageFont.truetype(F, 17 * S, index=3)
def text(xy, s, f, fill, shadow=None):
    if shadow: d.text((xy[0], xy[1] + 3 * S), s, font=f, fill=shadow)
    d.text(xy, s, font=f, fill=fill)
text((22 * S, 38 * S), '賓果遊戲', title, '#ffd25a', '#7a1d14')
text((24 * S, 112 * S), '電視開獎・手機對號', sub, '#fff6e8')
for (cx, cy, c, n) in [(238, 140, '#1f6fd6', '7'), (276, 120, '#d8342b', '22'), (300, 152, '#178a4c', '49')]:
    cx *= S; cy *= S; r = 18 * S
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=c)
    d.ellipse([cx - r * 0.58, cy - r * 0.58, cx + r * 0.58, cy + r * 0.58], fill='#fffdf6')
    w = d.textlength(n, font=num); d.text((cx - w / 2, cy - 12.5 * S), n, font=num, fill='#1d1638')
im.resize((320, 180), Image.LANCZOS).save(sys.argv[1])
