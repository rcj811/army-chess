# 找不同：用 AI 替照片做「自然又明顯」的改動池
#   SAM（Segment Anything，vit_b 量化版 ONNX）認出照片裡完整的物件
#   LaMa（OpenCV Zoo 的 ONNX 版）把物件抹掉後自然補回背景
# 改動種類：remove 物件不見、clone 同一個物件多一個、color 物件換顏色
# 輸出跟 spot-photo-edits.py 一樣：photos/{id}.webp、{id}-p.webp（貼片拼圖）、index.json
# 用法：python3 scripts/spot-photo-ai.py <照片資料夾(含credits.json)> <輸出資料夾> <模型資料夾> [審圖資料夾] [從第幾張] [到第幾張]
import cv2, json, os, sys, random
import numpy as np
import onnxruntime as ort

SRC, OUT, MODELS = sys.argv[1], sys.argv[2], sys.argv[3]
SHEETS = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] != '-' else None
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 0
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else 10 ** 9
W, H = 1280, 960
EASY = (7000, 120000)   # 一般改動：約 85×85 以上（手機上也看得到），最大到一棟小屋
HARD = (2600, 7000)      # 難找的：約 50×50 到 85×85，但不會小到看不見
NEED_EASY, NEED_HARD, MAX_EASY, MAX_HARD, MAX_COLOR = int(os.environ.get("NE", 3)), int(os.environ.get("NH", 1)), 6, 3, 4
GAP = 40

so = ort.SessionOptions(); so.log_severity_level = 3
ENC = ort.InferenceSession(f'{MODELS}/vit_b-encoder-quant.onnx', so)
DEC = ort.InferenceSession(f'{MODELS}/vit_b-decoder-quant.onnx', so)
LAMA = ort.InferenceSession(f'{MODELS}/lama.onnx', so)
YOLO = ort.InferenceSession(f'{MODELS}/yolov5m.onnx', so)   # 先找出人、車、船、動物、水果…這些「東西」

def de(a, b): return float(np.linalg.norm(np.asarray(a, np.float32) - np.asarray(b, np.float32)))
def lab_mean(lab, m): return lab[m > 0].reshape(-1, 3).mean(0)
def kern(r): return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1))

# ---------- SAM：用格點當提示，找出完整物件 ----------
PERSON = [[]]   # 這張照片裡偵測到的人（不能把人變色，臉變綠色很恐怖）

def sam_masks(img):
    rgb = img[:, :, ::-1].astype(np.float32)
    s = 1024 / max(W, H); nw, nh = int(W * s + .5), int(H * s + .5)
    x = cv2.resize(rgb, (nw, nh))
    x = (x - np.array([123.675, 116.28, 103.53])) / np.array([58.395, 57.12, 57.375])
    x = np.pad(x, ((0, 1024 - nh), (0, 1024 - nw), (0, 0))).astype(np.float32).transpose(2, 0, 1)[None]
    emb = ENC.run(None, {'x': x})[0]
    out = sam_box_masks(img, emb, yolo_boxes(img))   # 偵測到的東西優先
    for gy in np.linspace(50, H - 50, 9):
        for gx in np.linspace(50, W - 50, 12):
            pc = np.array([[[gx * s, gy * s], [0, 0]]], np.float32); pl = np.array([[1, -1]], np.float32)
            m, iou, _ = DEC.run(None, {'image_embeddings': emb, 'point_coords': pc, 'point_labels': pl,
                                       'mask_input': np.zeros((1, 1, 256, 256), np.float32), 'has_mask_input': np.zeros(1, np.float32),
                                       'orig_im_size': np.array([H, W], np.float32)})
            lg = m[0, 0]; iou = float(iou.ravel()[0])
            if iou < 0.82: continue
            hi, lo = (lg > 1).sum(), (lg > -1).sum()
            if lo == 0 or hi / lo < 0.85: continue          # 邊界不穩定的不要
            mk = (lg > 0).astype(np.uint8)
            n, cc, st, _ = cv2.connectedComponentsWithStats(mk)
            if n < 2: continue
            k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); mk = (cc == k).astype(np.uint8)
            out.append((iou, mk))
    # 去重複
    out.sort(key=lambda t: -t[0]); keep = []
    for iou, mk in out:
        a = mk.sum()
        if any((mk & k2).sum() / min(a, k2.sum()) > 0.5 for _, k2 in keep): continue
        keep.append((iou, mk))
    PERSON[0] = [mk for sc, mk in keep if sc > 10]
    return [(mk, sc > 1) for sc, mk in keep]   # sc>1：YOLO 偵測到的「東西」（>10 是人）

def yolo_boxes(img):
    s = 640 / max(W, H); nw, nh = int(W * s), int(H * s)
    x = np.full((640, 640, 3), 114, np.uint8); x[:nh, :nw] = cv2.resize(img, (nw, nh))
    p = YOLO.run(None, {YOLO.get_inputs()[0].name: (x[:, :, ::-1].transpose(2, 0, 1)[None] / 255.).astype(np.float32)})[0][0]
    p = p[p[:, 4] > 0.25]
    if not len(p): return []
    sc = p[:, 4] * p[:, 5:].max(1); p = p[sc > 0.3]; sc = sc[sc > 0.3]
    b = np.stack([p[:, 0] - p[:, 2] / 2, p[:, 1] - p[:, 3] / 2, p[:, 2], p[:, 3]], 1) / s
    cls = p[:, 5:].argmax(1)
    idx = cv2.dnn.NMSBoxes(b.tolist(), sc.tolist(), 0.3, 0.45)
    return [(b[i], int(cls[i])) for i in np.array(idx).ravel()]

def sam_box_masks(img, emb, boxes):
    s = 1024 / max(W, H); out = []
    for (bx, cl) in boxes:
        x, y, w, h = bx
        pc = np.array([[[x * s, y * s], [(x + w) * s, (y + h) * s]]], np.float32); pl = np.array([[2, 3]], np.float32)
        m, iou, _ = DEC.run(None, {'image_embeddings': emb, 'point_coords': pc, 'point_labels': pl,
                                   'mask_input': np.zeros((1, 1, 256, 256), np.float32), 'has_mask_input': np.zeros(1, np.float32),
                                   'orig_im_size': np.array([H, W], np.float32)})
        mk = (m[0, 0] > 0).astype(np.uint8)
        n, cc, st, _ = cv2.connectedComponentsWithStats(mk)
        if n < 2 or float(iou.ravel()[0]) < 0.75: continue
        k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA])); out.append((float(iou.ravel()[0]) + 1 + (10 if cl == 0 else 0), (cc == k).astype(np.uint8)))
    return out

def objects(img, lab, masks):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV); res = []
    for m, det in masks:
        a = int(m.sum())
        if a < HARD[0] or a > EASY[1]: continue
        x, y, bw, bh = cv2.boundingRect(m)
        if x < 10 or y < 10 or x + bw > W - 10 or y + bh > H - 10: continue
        if bw / bh > 3.2 or bh / bw > 3.2 or a / (bw * bh) < 0.3: continue
        ring = cv2.dilate(m, kern(9)) - m
        c = de(lab_mean(lab, m), lab_mean(lab, ring))
        if c < 10: continue
        res.append(dict(m=m, det=det, a=a, box=(x, y, bw, bh), contrast=c, sat=float(hsv[:, :, 1][m > 0].mean()), val=float(hsv[:, :, 2][m > 0].mean()),
                        ring=ring, ring_lab=lab_mean(lab, ring), ring_std=float(lab[:, :, 0][ring > 0].std())))
    return res

def free(box, used):
    x, y, w, h = box
    return all(not (x < ux + uw + GAP and ux < x + w + GAP and y < uy + uh + GAP and uy < y + h + GAP) for ux, uy, uw, uh in used)

# ---------- 改動 ----------
def edit_remove(img, o):
    x, y, bw, bh = o['box']
    if max(bw, bh) > 175: return None      # 太大的東西抹掉會糊糊的，只抹中小型的
    if o['ring_std'] > (28 if o['det'] else 16): return None      # 周圍太花（果堆、樹葉堆）抹掉會補出一樣的東西；偵測到的人、動物、車可以放寬
    side = int(max(256, min(512, 2.8 * max(bw, bh))))
    cx, cy = x + bw // 2, y + bh // 2
    x0, y0 = max(0, min(W - side, cx - side // 2)), max(0, min(H - side, cy - side // 2))
    side = min(side, W - x0, H - y0)
    mm = cv2.dilate(o['m'], kern(7))
    crop = img[y0:y0 + side, x0:x0 + side]; cm = mm[y0:y0 + side, x0:x0 + side]
    ci = cv2.resize(crop, (512, 512), interpolation=cv2.INTER_AREA)[:, :, ::-1].transpose(2, 0, 1)[None] / 255.
    cmi = (cv2.resize(cm, (512, 512), interpolation=cv2.INTER_NEAREST) > 0).astype(np.float32)[None, None]
    res = LAMA.run(None, {'image': ci.astype(np.float32), 'mask': cmi})[0][0].transpose(1, 2, 0)[:, :, ::-1]
    res = cv2.resize(np.clip(res, 0, 255).astype(np.uint8), (side, side), interpolation=cv2.INTER_CUBIC)
    out = img.copy(); out[y0:y0 + side, x0:x0 + side] = res
    # 補出來的地方不能比周圍糊太多（密密麻麻的果堆補起來會變一團糊）
    g0 = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY); g1 = cv2.cvtColor(out, cv2.COLOR_BGR2GRAY)
    ring = cv2.dilate(mm, kern(14)) - mm
    lap_ring = float(cv2.Laplacian(g0, cv2.CV_32F)[ring > 0].var()); lap_fill = float(cv2.Laplacian(g1, cv2.CV_32F)[mm > 0].var())
    if lap_ring > 30 and lap_fill / lap_ring < 0.4: return None
    return out, mm, o['box']

def edit_color(img, o):
    if o['sat'] < (40 if o['det'] else 70) or o['val'] < 55: return None
    x, y, bw, bh = o['box']
    if not o['det'] and o['a'] / (bw * bh) < 0.45: return None   # 形狀亂的區塊變色會像污漬
    if any((o['m'] & pm).sum() > 0.2 * o['a'] for pm in PERSON[0]): return None
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    hsv[:, :, 0] = ((hsv[:, :, 0].astype(np.int32) + random.choice([28, 36, 144, 152])) % 180).astype(np.uint8)
    return cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR), o['m'], o['box']

def edit_clone(img, lab, o, used, objs):
    if not o['det'] or any((o['m'] & pm).sum() > 0.2 * o['a'] for pm in PERSON[0]): return None   # 人不複製（常常貼在牆上像鬼）；只複製偵測得到的完整東西（人、船、動物、水果…），牆面門窗這種複製會很怪
    x, y, bw, bh = o['box']
    for _ in range(200):
        nx = random.randint(12, W - bw - 12)
        ny = random.randint(12, H - bh - 12) if o['ring_std'] <= 6 else int(np.clip(y + random.randint(-50, 50), 12, H - bh - 12))
        nb = (nx, ny, bw, bh)
        if not free(nb, used) or abs(nx - x) < bw + GAP and abs(ny - y) < bh + GAP: continue
        # 不是天空／水面這種均勻背景時，只能左右移（留在同一個地面上，才不會飄在半空）
        if o['ring_std'] > 6 and abs(ny - y) > 0.06 * H: continue
        if any(not free(nb, [p['box']]) for p in objs if p is not o and p['a'] > 4000): continue
        m2 = np.zeros_like(o['m']); m2[ny:ny + bh, nx:nx + bw] = o['m'][y:y + bh, x:x + bw]
        ring2 = cv2.dilate(m2, kern(9)) - m2
        if de(lab_mean(lab, ring2), o['ring_lab']) > 9: continue      # 背景要像，貼上去才自然
        if float(lab[:, :, 0][ring2 > 0].std()) > max(14, o['ring_std'] * 1.3): continue
        out = img.copy(); sel = m2[ny:ny + bh, nx:nx + bw] > 0
        out[ny:ny + bh, nx:nx + bw][sel] = img[y:y + bh, x:x + bw][o['m'][y:y + bh, x:x + bw] > 0]
        return out, m2, nb
    return None

def make_patch(orig, edited, mask, box, grow=3, blur=7):
    alpha = cv2.GaussianBlur(cv2.dilate(mask, kern(grow)).astype(np.float32), (blur | 1, blur | 1), 0)
    x, y, bw, bh = box; p = 8
    x0, y0, x1, y1 = max(0, x - p), max(0, y - p), min(W, x + bw + p), min(H, y + bh + p)
    a = np.clip(alpha[y0:y1, x0:x1], 0, 1)
    rgba = np.dstack([edited[y0:y1, x0:x1], (a * 255).astype(np.uint8)])
    olab = cv2.cvtColor(orig[y0:y1, x0:x1], cv2.COLOR_BGR2LAB).astype(np.float32)
    elab = cv2.cvtColor(edited[y0:y1, x0:x1], cv2.COLOR_BGR2LAB).astype(np.float32)
    sg = max(2.0, max(bw, bh) / 14)
    core = mask[y0:y1, x0:x1] > 0
    diff = float(np.linalg.norm(cv2.GaussianBlur(olab, (0, 0), sg) - cv2.GaussianBlur(elab, (0, 0), sg), axis=2)[core].mean()) if core.any() else 0
    return rgba, (x0, y0, x1 - x0, y1 - y0), diff

def process(path):
    img = cv2.imread(path)
    if img.shape[:2] != (H, W): img = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    objs = objects(img, lab, sam_masks(img))
    random.shuffle(objs); objs.sort(key=lambda o: (-int(o['det']), -o['contrast']))
    used, edits = [], []
    for want_hard in (False, True):
        cnt = 0
        for o in objs:
            if cnt >= (MAX_HARD if want_hard else MAX_EASY): break
            if (o['a'] < HARD[1]) != want_hard or not free(o['box'], used): continue
            order = random.choices(['remove', 'clone', 'color'], weights=[5, 3, 2], k=6)
            order = list(dict.fromkeys(order + ['remove', 'clone', 'color']))
            if sum(e['type'] == 'color' for e in edits) >= MAX_COLOR: order.remove('color')
            for t in order:
                r = edit_remove(img, o) if t == 'remove' else edit_color(img, o) if t == 'color' else edit_clone(img, lab, o, used, objs)
                if not r: continue
                ed, mask, box = r
                if not free(box, used): continue
                rgba, pbox, diff = make_patch(img, ed, mask, box)
                need = {'remove': (16, 20), 'clone': (13, 16), 'color': (12, 14)}[t]
                if diff < need[1 if not want_hard else 0]: continue
                x, y, bw, bh = box
                edits.append(dict(type=t, hard=want_hard, box=pbox, rgba=rgba, cx=x + bw / 2, cy=y + bh / 2, r=max(42, max(bw, bh) / 2 + 16), diff=diff))
                used.append(box); cnt += 1
                if t == 'clone': used.append(o['box'])      # 原本那個也別再改，免得兩個一起變
                break
    ne, nh = sum(not e['hard'] for e in edits), sum(e['hard'] for e in edits)
    # 總共有 5 個以上就留下；難找的不夠時，由整理程式把比較小的改動算成難找的
    return img, edits, len(edits) >= 4

def pack(edits):
    x = y = rowh = 0; maxw = 1024; pos = []
    for e in edits:
        w, h = e['box'][2], e['box'][3]
        if x + w > maxw: x, y, rowh = 0, y + rowh + 2, 0
        pos.append((x, y)); x += w + 2; rowh = max(rowh, h)
    atlas = np.zeros((y + rowh, maxw, 4), np.uint8)
    for e, (ax, ay) in zip(edits, pos):
        h, w = e['rgba'].shape[:2]; atlas[ay:ay + h, ax:ax + w] = e['rgba']
    return atlas, pos

def sheet_row(pid, img, edits):
    b = img.copy()
    for e in edits:
        x, y, w, h = e['box']; a = e['rgba'][:, :, 3:4] / 255.0
        b[y:y + h, x:x + w] = (b[y:y + h, x:x + w] * (1 - a) + e['rgba'][:, :, :3] * a).astype(np.uint8)
    A, B = cv2.resize(img, (640, 480)), cv2.resize(b, (640, 480)); Bc = B.copy()
    for e in edits:
        col = (0, 140, 255) if e['hard'] else (60, 220, 60)
        cv2.circle(Bc, (int(e['cx'] / 2), int(e['cy'] / 2)), int(e['r'] / 2), col, 2)
        cv2.putText(Bc, e['type'][:2], (int(e['cx'] / 2) - 8, int(e['cy'] / 2) + 5), cv2.FONT_HERSHEY_SIMPLEX, .45, col, 2)
    row = np.hstack([A, np.full((480, 6, 3), 255, np.uint8), B, np.full((480, 6, 3), 255, np.uint8), Bc])
    cv2.putText(row, pid, (8, 24), cv2.FONT_HERSHEY_SIMPLEX, .7, (255, 255, 255), 2)
    return row

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    if SHEETS: os.makedirs(SHEETS, exist_ok=True)
    credits = {c['id']: c for c in json.load(open(f'{SRC}/credits.json'))}
    skip = tuple(x for x in os.environ.get('SKIP', '').split(',') if x)
    ids = [i for i in sorted(credits)[A0:A1] if not i.startswith(skip or ('\0',))]
    for n, pid in enumerate(ids):
        if os.path.exists(f'{OUT}/{pid}.json'): continue
        random.seed(hash(pid) & 0xffffffff)
        img, edits, ok = process(f'{SRC}/{pid}.jpg')
        info = dict(id=pid, ok=ok, easy=sum(not e['hard'] for e in edits), hard=sum(e['hard'] for e in edits))
        if ok:
            atlas, pos = pack(edits)
            cv2.imwrite(f'{OUT}/{pid}.webp', img, [cv2.IMWRITE_WEBP_QUALITY, 74])
            cv2.imwrite(f'{OUT}/{pid}-p.webp', atlas, [cv2.IMWRITE_WEBP_QUALITY, 85])
            c = credits[pid]
            info.update(theme=c['theme'], aw=int(atlas.shape[1]), ah=int(atlas.shape[0]),
                        credit=dict(title=c['title'], artist=c['artist'], license=c['license'], url=c['url']),
                        edits=[dict(t=e['type'], h=int(e['hard']), x=e['box'][0], y=e['box'][1], w=e['box'][2], hgt=e['box'][3], ax=ax, ay=ay,
                                    cx=round(e['cx'], 1), cy=round(e['cy'], 1), r=round(e['r'], 1)) for e, (ax, ay) in zip(edits, pos)])
            if SHEETS: cv2.imwrite(f'{SHEETS}/{pid}.jpg', sheet_row(pid, img, edits), [cv2.IMWRITE_JPEG_QUALITY, 82])
        json.dump(info, open(f'{OUT}/{pid}.json', 'w'), ensure_ascii=False)
        print(n, pid, '可用' if ok else '不夠', info['easy'], info['hard'], flush=True)
