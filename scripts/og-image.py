# 產生分享預覽圖 portal/img/og-share.jpg（1200×630，LINE／FB／Threads／X 貼連結時顯示）
# 用法：python3 scripts/og-image.py
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import os, random
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
img=os.path.join(root,'portal','img')
W,H=1200,630
BLACK='/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc'
def font(sz,idx): return ImageFont.truetype(BLACK,sz,index=idx)
TC=3  # Noto Sans CJK TC
bg=Image.new('RGB',(W,H),'#0a3424'); d=ImageDraw.Draw(bg)
for r in range(700,0,-6):
    t=r/700; c=(int(0x1d*(1-t)+0x0a*t),int(0x7a*(1-t)+0x34*t),int(0x52*(1-t)+0x24*t))
    d.ellipse([360-r*1.3,250-r,360+r*1.3,250+r],fill=c)
random.seed(3)
for _ in range(6000):
    x,y=random.randrange(W),random.randrange(H); d.point((x,y),fill=(255,255,255) if random.random()<.5 else (0,0,0))
bg=bg.filter(ImageFilter.GaussianBlur(.6)); d=ImageDraw.Draw(bg)
# 右邊：扇形排開的遊戲封面
covers=['mahjong','monopoly','army-chess','watermelon','bingo']
layer=Image.new('RGBA',(W,H),(0,0,0,0))
for i,name in enumerate(covers):
    p=os.path.join(img,name+'.webp')
    if not os.path.exists(p): continue
    c=Image.open(p).convert('RGB'); c=c.resize((330,int(330*c.height/c.width)))
    card=Image.new('RGBA',(c.width+16,c.height+16),'#e0a21e'); card.paste(c,(8,8))
    sh=Image.new('RGBA',card.size,(0,0,0,150))
    ang=(i-2)*9
    card=card.rotate(ang,expand=True,resample=Image.BICUBIC); sh=sh.rotate(ang,expand=True)
    x=760+(i-2)*70-card.width//2+60; y=315-card.height//2+abs(i-2)*22
    layer.alpha_composite(sh.filter(ImageFilter.GaussianBlur(10)),(x+10,y+16)); layer.alpha_composite(card,(x,y))
bg=Image.alpha_composite(bg.convert('RGBA'),layer)
d=ImageDraw.Draw(bg)
# 左邊：木框招牌
d.rounded_rectangle([50,150,560,360],28,fill='#5a3417'); d.rounded_rectangle([68,168,542,342],18,fill='#1c0904')
for i in range(16):
    x=62+i*(486/15)
    for y in (158,352): d.ellipse([x-6,y-6,x+6,y+6],fill='#ffe9a0' if i%2 else '#ffb84a')
glow=Image.new('RGBA',(W,H),(0,0,0,0)); gd=ImageDraw.Draw(glow)
gd.text((305,255),'桌遊俱樂部',font=font(84,TC),fill=(255,150,0,255),anchor='mm')
bg=Image.alpha_composite(bg,glow.filter(ImageFilter.GaussianBlur(14)))
d=ImageDraw.Draw(bg)
d.text((305,255),'桌遊俱樂部',font=font(84,TC),fill='#fff6d6',anchor='mm')
d.text((305,420),'免費線上桌遊',font=font(48,TC),fill='#ffcf4a',anchor='mm')
d.text((305,478),'跟電腦或朋友一起玩',font=font(34,TC),fill='#fbf4e2',anchor='mm')
d.rounded_rectangle([105,520,505,580],30,fill='#c8322b')
d.text((305,550),'大富翁・麻將・陸軍棋・象棋',font=font(26,TC),fill='#ffffff',anchor='mm')
bg.convert('RGB').save(os.path.join(img,'og-share.jpg'),quality=86)
print('ok')
