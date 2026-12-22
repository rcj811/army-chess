# 找不同：從 Wikimedia Commons 抓「精選／優質圖片」當關卡照片（只收可自由使用的授權，記下作者）
# 在 GitHub Actions 上跑（.github/workflows/spot-photos.yml），結果放到 spot-photos 分支。
# 用法：python scripts/spot-fetch-photos.py 輸出資料夾 每類張數
import json, re, sys, time, io, os, html, urllib.parse, urllib.request
from PIL import Image

OUT, PER = sys.argv[1], int(sys.argv[2] if len(sys.argv) > 2 else 45)
UA = 'rcj811-boardgame-club-spot/1.0 (https://rcj-boardgame-club.web.app; github.com/rcj811)'
THEMES = {
    'scenery': ['mountain lake landscape', 'valley landscape autumn', 'waterfall forest', 'countryside village landscape', 'flower field landscape'],
    'fruit': ['fruit market stall', 'fruits basket', 'fruit vegetables market', 'fruit display'],
    'street': ['street city', 'old town street', 'market street', 'street night city lights', 'street cafe'],
    'animal': ['animals farm', 'wildlife savanna', 'birds flock', 'zoo animals', 'deer meadow'],
    'seaside': ['beach coast', 'harbour boats', 'seaside town', 'lighthouse coast', 'beach umbrellas'],
    'paddy': ['rice terraces', 'rice paddy field', 'rice field village', 'rice harvest'],
    'sealife': ['coral reef fish', 'underwater reef', 'reef fish school', 'sea turtle reef', 'aquarium fish'],
}
CATS = ['Featured_pictures_on_Wikimedia_Commons', 'Quality_images', 'Valued_images_sorted_by_promotion_date']
OK_LIC = re.compile(r'^(cc0|cc[ -]by(-sa)?[ -]?[1-4]\.0|public domain|pd)', re.I)

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    for k in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r: return r.read()
        except Exception as e:
            print('重試', e); time.sleep(3 + k * 4)
    return None

def api(params):
    raw = fetch('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({**params, 'format': 'json', 'formatversion': 2}))
    return json.loads(raw) if raw else {}

def text(v): return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', v or ''))).strip()

os.makedirs(OUT, exist_ok=True)
credits, seen = [], set()
for theme, queries in THEMES.items():
    got = 0
    for cat in CATS:
        for q in queries:
            if got >= PER: break
            d = api({'action': 'query', 'generator': 'search', 'gsrnamespace': 6, 'gsrlimit': 40,
                     'gsrsearch': f'{q} filetype:bitmap incategory:{cat}', 'prop': 'imageinfo',
                     'iiprop': 'url|size|mime|extmetadata', 'iiurlwidth': 1600,
                     'iiextmetadatafilter': 'LicenseShortName|Artist|LicenseUrl'})
            for p in (d.get('query') or {}).get('pages', []):
                if got >= PER: break
                ii = (p.get('imageinfo') or [{}])[0]
                if p['pageid'] in seen or ii.get('mime') != 'image/jpeg': continue
                w, h = ii.get('width', 0), ii.get('height', 0)
                if w < 1600 or h < 1000 or not (1.25 <= w / h <= 1.9): continue
                md = ii.get('extmetadata', {}); lic = text(md.get('LicenseShortName', {}).get('value'))
                if not OK_LIC.match(lic): continue
                raw = fetch(ii.get('thumburl') or ii['url'])
                if not raw: continue
                try: im = Image.open(io.BytesIO(raw)).convert('RGB')
                except Exception: continue
                W, H = im.size; tw = min(W, int(H * 4 / 3)); th = int(tw * 3 / 4)
                im = im.crop(((W - tw) // 2, (H - th) // 2, (W - tw) // 2 + tw, (H - th) // 2 + th)).resize((1280, 960), Image.LANCZOS)
                name = f'{theme}-{p["pageid"]}'
                im.save(f'{OUT}/{name}.jpg', quality=90)
                seen.add(p['pageid']); got += 1
                credits.append({'id': name, 'theme': theme, 'title': p['title'], 'artist': text(md.get('Artist', {}).get('value'))[:120],
                                'license': lic, 'licenseUrl': text(md.get('LicenseUrl', {}).get('value')), 'url': ii.get('descriptionurl')})
                time.sleep(0.3)
    print(theme, got)
json.dump(credits, open(f'{OUT}/credits.json', 'w'), ensure_ascii=False, indent=1)
print('共', len(credits), '張')
