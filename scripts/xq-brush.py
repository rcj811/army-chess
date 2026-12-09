# 象棋棋子與大字用的毛筆字型子集：Yuji Boku（SIL OFL 1.1，https://github.com/google/fonts/tree/main/ofl/yujiboku）
# 用法：python3 scripts/xq-brush.py 路徑/YujiBoku-Regular.ttf
import sys, subprocess
text = '帥將仕士相象馬俥車炮砲兵卒楚河漢界紅黑勝和將軍絕殺山水清音弈局'
open('/tmp/xq-brush.txt', 'w', encoding='utf-8').write(text)
subprocess.run(['pyftsubset', sys.argv[1], '--text-file=/tmp/xq-brush.txt', '--flavor=woff2', '--output-file=xiangqi/public/fonts/xqbrush.woff2'], check=True)
