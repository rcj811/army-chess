# 產生桌遊俱樂部 App 圖示（大廳 PWA 圖示＋Android 啟動圖示）
# 用法：python3 scripts/app-icons.py
import cairocffi as cairo, math, os
RED=(0xc8/255,0x32/255,0x2b/255); GOLD=(1,0xcf/255,0x4a/255)
def die(ctx,cx,cy,s,ang,pips):
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(ang)
    r=s*0.2; x=-s/2; y=-s/2
    # 陰影
    ctx.save(); ctx.translate(s*0.05,s*0.07)
    rr(ctx,x,y,s,s,r); ctx.set_source_rgba(0,0,0,.35); ctx.fill(); ctx.restore()
    rr(ctx,x,y,s,s,r)
    g=cairo.LinearGradient(x,y,x+s,y+s); g.add_color_stop_rgb(0,1,1,1); g.add_color_stop_rgb(1,.86,.84,.8)
    ctx.set_source(g); ctx.fill()
    P={1:[(0,0)],5:[(-1,-1),(1,-1),(0,0),(-1,1),(1,1)],3:[(-1,-1),(0,0),(1,1)],6:[(-1,-1),(1,-1),(-1,0),(1,0),(-1,1),(1,1)]}[pips]
    for px,py in P:
        ctx.arc(px*s*0.26,py*s*0.26,s*0.095,0,2*math.pi); ctx.set_source_rgb(*RED); ctx.fill()
    ctx.restore()
def rr(ctx,x,y,w,h,r):
    ctx.new_sub_path(); ctx.arc(x+w-r,y+r,r,-math.pi/2,0); ctx.arc(x+w-r,y+h-r,r,0,math.pi/2); ctx.arc(x+r,y+h-r,r,math.pi/2,math.pi); ctx.arc(x+r,y+r,r,math.pi,1.5*math.pi); ctx.close_path()
def icon(size,shape,path,pad=0.0):
    surf=cairo.ImageSurface(cairo.FORMAT_ARGB32,size,size); ctx=cairo.Context(surf)
    S=size
    if shape=='circle': ctx.arc(S/2,S/2,S/2,0,2*math.pi)
    elif shape=='square': ctx.rectangle(0,0,S,S)
    else: rr(ctx,0,0,S,S,S*0.22)
    ctx.clip()
    g=cairo.RadialGradient(S*.5,S*.42,S*.05,S*.5,S*.5,S*.75); g.add_color_stop_rgb(0,0x1a/255,0x6e/255,0x4b/255); g.add_color_stop_rgb(1,0x0a/255,0x34/255,0x24/255)
    ctx.set_source(g); ctx.paint()
    if shape!='square':
        ctx.set_line_width(S*0.035); ctx.set_source_rgb(*GOLD)
        if shape=='circle': ctx.arc(S/2,S/2,S/2-S*0.03,0,2*math.pi)
        else: rr(ctx,S*0.03,S*0.03,S*0.94,S*0.94,S*0.2)
        ctx.stroke()
    k=1-pad*2
    ctx.translate(S*pad,S*pad); ctx.scale(k,k)
    die(ctx,S*0.35,S*0.37,S*0.33,-0.28,5)
    die(ctx,S*0.66,S*0.66,S*0.30,0.22,3)
    surf.write_to_png(path)
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
img=os.path.join(root,'portal','img')
icon(192,'round',os.path.join(img,'app-icon-192.png'))
icon(512,'round',os.path.join(img,'app-icon-512.png'))
icon(512,'square',os.path.join(img,'app-maskable-512.png'),pad=0.1)
res=os.path.join(root,'android','app','src','main','res')
for d,s in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    p=os.path.join(res,'mipmap-'+d); os.makedirs(p,exist_ok=True)
    icon(s,'round',os.path.join(p,'ic_launcher.png'))
    icon(s,'circle',os.path.join(p,'ic_launcher_round.png'))
d=os.path.join(res,'drawable'); os.makedirs(d,exist_ok=True)
icon(288,'round',os.path.join(d,'splash.png'))
print('ok')
