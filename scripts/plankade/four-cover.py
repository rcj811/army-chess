# 4子球／Four Afloat 的首頁大圖與大廳封面：用 four-art.mjs 算好的圖拼起來。python3 scripts/plankade/four-cover.py
from PIL import Image, ImageFilter
A = 'en/assets/four/'; SZ = dict(mackerel=(150, 64), tuna=(250, 126), tang=(190, 110), azure=(190, 110), snapper=(230, 132), shark=(600, 250), turtle=(320, 200), jelly=(170, 300))
def cell(n, f): w, h = SZ[n]; return Image.open(A + n + '.webp').convert('RGBA').crop((f % 4 * w, f // 4 * h, f % 4 * w + w, f // 4 * h + h))
def make(w, h, out, s):
    bg = Image.open(A + 'sea-wide.webp').convert('RGBA'); k = max(w / bg.width, h / bg.height) * 1.12; bg = bg.resize((int(bg.width * k), int(bg.height * k)), Image.LANCZOS); x0 = (bg.width - w) // 2; o = bg.crop((x0, bg.height - h, x0 + w, bg.height))
    def put(i, x, y, k=1, flip=False, haze=0, rot=0):
        i = i.resize((int(i.width * k), int(i.height * k)), Image.LANCZOS)
        if flip: i = i.transpose(Image.FLIP_LEFT_RIGHT)
        if haze: a = i.getchannel('A'); i = Image.blend(i, Image.new('RGBA', i.size, '#2391ae'), haze); i.putalpha(a)
        if rot: i = i.rotate(rot, Image.BICUBIC, expand=True)
        o.alpha_composite(i, (int(max(0, x)), int(max(0, y))))
    for i, (x, y) in enumerate([(.56, .1), (.63, .06), (.68, .13), (.74, .08), (.61, .17), (.8, .14), (.72, .19)]): put(cell('mackerel', i), x * w, y * h, .5, True, .35)
    put(cell('shark', 2), w * .52, h * .2, .74 * w / 880, True, .12); put(cell('turtle', 1), w * .02, h * .03, .8 * w / 880, False, .05); put(cell('jelly', 3), w * .87, h * .36, .62, haze=.1)
    for n, x, y, f in [('tang', .02, .66, 0), ('tang', .1, .76, 4), ('azure', .8, .74, 2), ('azure', .74, .84, 7), ('snapper', .84, .6, 5)]: put(cell(n, f), x * w, y * h, .62, n != 'tang')
    B = [Image.open(A + f'buoy{p}.webp').convert('RGBA').resize((int(s * 1.02), int(s * 1.02)), Image.LANCZOS) for p in (1, 2)]; gx, gy = (w - s * 4) / 2, h * .2
    for c, r, p in [(0, 0, 1), (1, 0, 2), (2, 0, 1), (3, 0, 2), (0, 1, 2), (1, 1, 1), (2, 1, 2), (3, 1, 1), (1, 2, 2), (2, 2, 1), (2, 3, 2), (3, 2, 1)]:
        if r == 3: continue
        b = B[p - 1]; sh = Image.new('RGBA', b.size, (0, 18, 32, 0)); sh.putalpha(b.getchannel('A').point(lambda v: v * .5)); pad = Image.new('RGBA', (b.width + 40, b.height + 40)); pad.paste(sh, (20, 26)); o.alpha_composite(pad.filter(ImageFilter.GaussianBlur(7)), (int(gx + c * s) - 20, int(gy + r * s) - 20)); o.alpha_composite(b, (int(gx + c * s), int(gy + r * s)))
    o.convert('RGB').save(out, quality=86, method=6)
make(840, 470, A + 'hero.webp', 100); make(880, 540, 'en/lobby/img/four.webp', 112)
