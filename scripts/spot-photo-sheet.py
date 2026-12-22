# 找不同：審圖用對照表（A 原圖｜B 改後｜B 標號）。每個改動標上編號，看完把不好的記下來給 spot-photo-index.py 剔除。
# 用法：python3 scripts/spot-photo-sheet.py <AI 輸出資料夾> <對照表資料夾>
import cv2, json, glob, os, sys
import numpy as np
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
for f in sorted(glob.glob(f'{SRC}/*.json')):
    j = json.load(open(f))
    if not j.get('ok'): continue
    A = cv2.imread(f'{SRC}/{j["id"]}.webp'); P = cv2.imread(f'{SRC}/{j["id"]}-p.webp', cv2.IMREAD_UNCHANGED); B = A.copy()
    for e in j['edits']:
        p = P[e['ay']:e['ay'] + e['hgt'], e['ax']:e['ax'] + e['w']]; a = p[:, :, 3:4] / 255.
        B[e['y']:e['y'] + e['hgt'], e['x']:e['x'] + e['w']] = (B[e['y']:e['y'] + e['hgt'], e['x']:e['x'] + e['w']] * (1 - a) + p[:, :, :3] * a).astype(np.uint8)
    a, b = cv2.resize(A, (800, 600)), cv2.resize(B, (800, 600)); c = b.copy()
    for k, e in enumerate(j['edits']):
        col = (0, 140, 255) if e['h'] else (60, 220, 60)
        cv2.circle(c, (int(e['cx'] * .625), int(e['cy'] * .625)), int(e['r'] * .625), col, 3)
        cv2.putText(c, f"{k}{e['t'][:2]}", (int(e['cx'] * .625) - 14, int(e['cy'] * .625) + 7), cv2.FONT_HERSHEY_SIMPLEX, .7, (0, 0, 0), 4)
        cv2.putText(c, f"{k}{e['t'][:2]}", (int(e['cx'] * .625) - 14, int(e['cy'] * .625) + 7), cv2.FONT_HERSHEY_SIMPLEX, .7, col, 2)
    top = np.hstack([a, np.full((600, 6, 3), 255, np.uint8), b])
    bot = np.hstack([c, np.full((600, 806, 3), 40, np.uint8)])
    img = np.vstack([top, np.full((6, 1606, 3), 255, np.uint8), bot])
    cv2.putText(img, j['id'], (820, 640), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)
    cv2.imwrite(f'{OUT}/{j["id"]}.jpg', img, [cv2.IMWRITE_JPEG_QUALITY, 80])
