# 產生麻將用的毛筆字型（只保留用到的字）：python3 scripts/mj-brush.py YujiBoku-Regular.ttf
# Yuji Boku 沒有「碰」，用「砂」的石字旁＋壓窄的「並」組合
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools import subset
f = TTFont(sys.argv[1]); gs = f.getGlyphSet(); cm = f.getBestCmap()
def contours(ch):
    p = DecomposingRecordingPen(gs); gs[cm[ord(ch)]].draw(p); out, cur = [], []
    for op in p.value:
        cur.append(op)
        if op[0] in ('closePath', 'endPath'): out.append(cur); cur = []
    return out
def box(c):
    b = BoundsPen(gs); [getattr(b, n)(*a) for n, a in c]; return b.bounds
sha = contours('砂'); left = [c for c in sha if box(c)[2] < 520]
print('石字旁', [tuple(map(int, box(c))) for c in left], '全部', [tuple(map(int, box(c))) for c in sha])
pen = TTGlyphPen(None)
for c in left: [getattr(pen, n)(*a) for n, a in c]
bing = contours('並'); x0 = min(box(c)[0] for c in bing); x1 = max(box(c)[2] for c in bing); L = max(box(c)[2] for c in left) - 60; R = 985
s = (R - L) / (x1 - x0); t = TransformPen(pen, (s, 0, 0, .96, L - x0 * s, 10))
for c in bing: [getattr(t, n)(*a) for n, a in c]
ref = cm[ord('砂')]; name = 'uni78B0'; f.setGlyphOrder(f.getGlyphOrder() + [name]) if name not in f.getGlyphOrder() else None
f['glyf'].glyphs[name] = pen.glyph(); f['hmtx'].metrics[name] = f['hmtx'].metrics[ref]
if 'vmtx' in f: f['vmtx'].metrics[name] = f['vmtx'].metrics[ref]
for t in f['cmap'].tables:
    if t.isUnicode(): t.cmap[0x78B0] = name
T = '吃碰槓胡自摸補花聽牌過流局放槍搶八仙過海七一門清台灣麻將十二生肖大四喜三元天地人報六張提示暗加大贏家0123456789，！・鼠牛虎兔龍蛇馬羊猴雞狗豬'
o = subset.Options(); o.flavor = 'woff2'; o.layout_features = []; o.drop_tables += ['GSUB', 'GPOS', 'BASE', 'VORG']
u = subset.Subsetter(o); u.populate(text=T); u.subset(f); subset.save_font(f, 'mahjong/public/fonts/mjbrush.woff2', o)
