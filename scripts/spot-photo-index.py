# 找不同：把 spot-photo-ai.py 做好的照片（每張一個 json）整理成遊戲用的 spot/public/photos/
# 用法：python3 scripts/spot-photo-index.py <AI 輸出資料夾> [不要的照片 id,逗號分隔]
import json, os, sys, shutil, glob
SRC = sys.argv[1]
# 剔除清單：整張「id」或單一改動「id:編號」，逗號分隔（也可以給一個檔案路徑）
raw = sys.argv[2] if len(sys.argv) > 2 else ''
if os.path.exists(raw): raw = open(raw).read().replace('\n', ',')
DROP = set(x.strip() for x in raw.split(',') if x.strip())
OUT = 'spot/public/photos'
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
idx = []
for f in sorted(glob.glob(f'{SRC}/*.json')):
    j = json.load(open(f))
    if not j.get('ok') or j['id'] in DROP or j.get('theme') in ('fruit', 'animal'): continue   # 水果類不要（使用者決定）；動物多是大特寫，做不出不同處
    j['edits'] = [e for k, e in enumerate(j['edits']) if f"{j['id']}:{k}" not in DROP]
    # 難找的不到 2 個：把面積最小的一般改動算成難找的
    ed = j['edits']
    while sum(e['h'] for e in ed) < 1:
        rest = [e for e in ed if not e['h']]
        if len(rest) <= 3: break
        min(rest, key=lambda e: e['w'] * e['hgt'])['h'] = 1
    if sum(e['h'] for e in ed) < 1 or len(ed) < 4: continue
    for part in ('', '-p'): shutil.copy(f'{SRC}/{j["id"]}{part}.webp', f'{OUT}/{j["id"]}{part}.webp')
    idx.append({k: j[k] for k in ('id', 'theme', 'aw', 'ah', 'credit', 'edits')})
json.dump(idx, open(f'{OUT}/index.json', 'w'), ensure_ascii=False, separators=(',', ':'))
size = sum(os.path.getsize(p) for p in glob.glob(f'{OUT}/*')) / 1e6
print('照片', len(idx), '張，共', round(size, 1), 'MB')
