# 重新產生象棋用的書法字型子集（霞鶩文楷 TC，SIL OFL 1.1，https://github.com/lxgw/LxgwWenkaiTC）
# 用法：python3 scripts/xq-font.py 路徑/LXGWWenKaiTC-Medium.ttf
# 會掃描 xiangqi/ 裡所有用到的字，只留這些字（檔案很小）
import sys, glob, subprocess
chars = set()
for f in glob.glob('xiangqi/public/*.html') + glob.glob('xiangqi/src/*.js'):
    chars |= set(open(f, encoding='utf-8').read())
chars |= set('０１２３４５６７８９一二三四五六七八九十前中後進退平紅黑勝和')
text = ''.join(sorted(c for c in chars if ord(c) >= 32 and c not in '\n\r\t'))
open('/tmp/xq-chars.txt', 'w', encoding='utf-8').write(text)
subprocess.run(['pyftsubset', sys.argv[1], '--text-file=/tmp/xq-chars.txt', '--flavor=woff2',
                '--layout-features=*', '--output-file=xiangqi/public/fonts/xqkai.woff2'], check=True)
print(len(text), 'chars')
