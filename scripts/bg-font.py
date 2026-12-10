# 夜市賓果字型：只留用到的字。用法：python3 scripts/bg-font.py <@fontsource 資料夾>（npm i @fontsource/wdxl-lubrifont-tc @fontsource/bowlby-one）
import sys,glob,re,io
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.merge import Merger
src=sys.argv[1]; out='bingo/public/fonts/'
js=open('bingo/src/main.js').read(); need=set('夜市賓果！0123456789 '+''.join(re.findall(r'<h2>([^<$]*)',js))+'跟電腦玩房號財神到！')
def sub(f,chars,o):
    opt=subset.Options(); opt.flavor='woff2' if o.endswith('2') else None; opt.layout_features=[]
    s=subset.Subsetter(opt); s.populate(unicodes=[ord(c) for c in chars]); s.subset(f); f.flavor=opt.flavor; f.save(o)
sub(TTFont(glob.glob(src+'/bowlby-one/files/*latin-400-normal.woff2')[0]),'BINGO0123456789',out+'bowlby.woff2')
parts=[];left=set(need)
for p in sorted(glob.glob(src+'/wdxl-lubrifont-tc/files/*.woff2')):
    f=TTFont(p); hit=left&{chr(c) for c in f.getBestCmap()}
    if hit: o=f'/tmp/bgp{len(parts)}.ttf'; sub(f,hit,o); parts.append(o); left-=hit
m=Merger().merge(parts); m.flavor='woff2'; m.save(out+'sign.woff2'); print('缺字',left, '片段',len(parts))
