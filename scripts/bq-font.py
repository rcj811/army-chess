# 產生暗棋用的楷書字型子集（霞鶩文楷 TC，SIL OFL 1.1，https://github.com/lxgw/LxgwWenkaiTC）
# 來源用 npm 套件 lxgw-wenkai-tc-webfont（已經切成很多小檔），挑出用到的字再合併成一個檔
# 用法：npm pack lxgw-wenkai-tc-webfont && tar xzf lxgw-wenkai-tc-webfont-*.tgz
#       python3 scripts/bq-font.py 路徑/package
import sys, glob, re, subprocess, os, tempfile
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
pkg = sys.argv[1]
chars = set()
for f in glob.glob('banqi/public/*.html') + glob.glob('banqi/src/*.js') + ['shared/online.js']:
    chars |= set(open(f, encoding='utf-8').read())
chars |= set('０１２３４５６７８９一二三四五六七八九十前中後進退平紅黑勝和')
chars = {c for c in chars if ord(c) >= 32 and c not in '\n\r\t'}
css = open(os.path.join(pkg, 'lxgwwenkaitc-regular.css'), encoding='utf-8').read()
groups = {}
for src, rng in re.findall(r"src: url\('\./([^']+)'\)[^;]*;\s*unicode-range: ([^}]+)", css):
    cps = set()
    for part in rng.split(','):
        part = part.strip().replace('U+', '')
        a, _, b = part.partition('-'); cps |= set(range(int(a, 16), int(b or a, 16) + 1))
    use = [c for c in chars if ord(c) in cps]
    if use: groups[src] = use
tmp = tempfile.mkdtemp(); parts = []
for i, (src, use) in enumerate(groups.items()):
    out = os.path.join(tmp, f'p{i}.ttf')
    open(out + '.txt', 'w', encoding='utf-8').write(''.join(use))
    subprocess.run(['pyftsubset', os.path.join(pkg, src), f'--text-file={out}.txt', '--layout-features=*', '--output-file=' + out], check=True)
    parts.append(out)
merged = Merger().merge(parts)
merged.flavor = 'woff2'
merged.save('banqi/public/fonts/bqkai.woff2')
print(len(chars), 'chars from', len(parts), 'pieces')
