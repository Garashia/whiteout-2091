"""Draw original bilingual signage, shop interiors and weathered surface maps.
Run with system Python, Pillow, NumPy and the Japanese Noto CJK font collection.
Coordinates in this file also define the UV regions in architecture.py.
"""
import os, sys, math, random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import numpy as np

out = Path(sys.argv[1])
fontdir=Path(os.getenv("CJK_DIR","/usr/share/fonts/opentype/noto"))
rng=random.Random(43)
W=2048
art=Image.new('RGB',(W,W),'#10233a')
em=Image.new('L',art.size,0)
draw=ImageDraw.Draw(art)
def label(x,y,size,text,fill,align='lm',serif=False):
    kind='Serif' if serif else 'Sans'
    face=ImageFont.truetype(str(fontdir/f'Noto{kind}CJK-Bold.ttc'),size,index=0)
    draw.text((x,y),text,font=face,anchor=align,fill=fill)
def rect(x,y,w,h,c):
    draw.rectangle((x,y,x+w-1,y+h-1),fill=c)
def lit(x,y,w,h,power):
    ImageDraw.Draw(em).rectangle((x,y,x+w-1,y+h-1),fill=power)
def stripe(x,y,w,h,colors):
    for i in range(h):
        t=i/(h-1)
        c=tuple(int(a*(1-t)+b*t) for a,b in zip(*colors))
        draw.line((x,y+i,x+w-1,y+i),c)
def star(x,y,r,c):
    points=[]
    for i in range(10):
        a=math.pi*(.2*i-.5)
        d=r*(.44 if i%2 else 1)
        points.append((x+d*math.cos(a),y+d*math.sin(a)))
    draw.polygon(points,c)
cream='#ffedc7'
ice='#c9f8ff'
coral='#ff654a'
teal='#2bebff'
ink='#07121e'
# Public transport fascia, optically spaced to be readable in perspective.
rect(0,0,1024,160,'#08283c')
rect(16,15,129,129,'#0adce3')
label(80,72,77,'↓',ink,'mm')
rect(160,15,4,130,teal)
label(193,57,63,'札幌駅前通地下歩行空間',ice)
label(197,119,26,'CHIKAHO    /    UNDERGROUND  WALKWAY',teal)
label(926,84,54,'B1',cream,'mm')
lit(0,0,1024,160,245)
for i,(kana,eng,col,bg) in enumerate([
    ('北 海 麺 房','KITA  •  MISO  RAMEN',cream,'#9d2013'),
    ('雪 光 薬 局','Y U K I    /    P H A R M A','#73ffeb','#063e50'),
    ('月面喫茶','L U N A R   C O F F E E','#ffc0c6','#501740'),
    ('北辰電機','H O K U S H I N   T E C H','#fff7bd','#243990')]):
    y=160+i*144
    rect(0,y,1024,144,bg)
    rect(9,y+9,1006,3,col);rect(9,y+134,1006,3,col)
    draw.ellipse((34,y+23,130,y+118),outline=col,width=4)
    star(82,y+70,39,col)
    label(154,y+65,82,kana,col,serif=i in (0,2))
    label(780,y+57,29,eng,col,'mm')
    label(780,y+101,21,'S A P P O R O    +    2 0 9 1',col,'mm')
    lit(0,y,1024,144,225)
# Shop display cases. Layers of shelves, packaging, pendant lamps and reflections.
for k,tint in enumerate([(255,155,71),(122,206,239)]):
    x=k*512
    stripe(x,736,512,512,[tint, (24,28,42)])
    for i in range(60):
        u=x+rng.randrange(512)
        rect(u,742,1,rng.randrange(90,460),'#533c37')
    for i in range(4):
        u=x+54+i*130; v=832+rng.randrange(48)
        rect(u,736,3,v-736,ink)
        draw.ellipse((u-20,v-22,u+20,v+23),'#fff3c0')
        draw.polygon(((u-7,v-32),(u+7,v-32),(u+34,v+1),(u-34,v+1)), '#30273a')
        rect(u-30,v+1,60,4,'#ffb559')
    for j in range(4):
        v=968+j*73
        rect(x,v,512,12,'#231e24')
        rect(x,v-4,512,4,'#ffe899')
        for a in range(25):
            u=x+a*20+3
            h=rng.randrange(21,45)
            rect(u,v-h-6,14,h,rng.choice(['#702323','#7f9a92','#cf7132','#37364c','#462e17','#235150']))
            rect(u,v-h+5,14,8,rng.choice([cream,ice,'#d96544']))
            rect(u+4,v-h-12,6,6,'#412020')
    for i in range(3):
        u=x+72+i*167
        rect(u,736,9,512,'#30293d')
        rect(u+9,736,2,512,'#996d4b')
    rect(x,1210,512,38,'#1d2230')
    lit(x,736,512,512,128)
# Destination print, layered illustrated winter mountains and falling snow.
for i in range(2):
    x=1024+i*512
    accent=coral if i==0 else '#75fff2'
    stripe(x,0,512,896,[(12,25,54),(214,119,112) if not i else (0,181,215)])
    draw.ellipse((x+90,240,x+422,572),'#ff7355' if not i else '#6df6ff')
    for j in range(5):
        pts=[]
        for u in range(0,513,4):
            v=int(547+j*63-150*math.exp(-((u-232-j*21)/120)**2)+49*math.sin(u*.015+j*1.6)+13*math.sin(u*.052+j)+rng.randrange(-6,7))
            pts.append((x+u,v))
        draw.polygon(pts+[(x+511,895),(x,895)],['#dfecff','#629fc7','#295682','#133056','#081831'][j])
    for _ in range(440):
        u=x+rng.randrange(510);v=rng.randrange(860)
        rect(u,v,rng.randrange(1,4),2,ice)
    label(x+32,38,21,'NORTH  /  43° 03′ N    141° 21′ E',ice)
    label(x+250,141,109,['白  夜','極  光'][i],cream,'mm',True)
    label(x+254,241,26,['M I D N I G H T    S U N','A U R O R A    L I N E'][i],cream,'mm')
    rect(x+24,762,465,3,accent)
    label(x+28,809,31,['雪まつり    02.06 — 12','夜行便    札幌  →  稚内'][i],ice)
    label(x+31,866,17,'S A P P O R O    /    W I N T E R    S E R I E S',accent)
    lit(x,0,512,896,200)
# Projecting illuminated vertical signs.
for i,(text,col) in enumerate([('海鮮市場','#fd7049'),('雪国薬局','#65ffda'),('純喫茶月','#ff5096'),('電脳商会','#7fcbff')]):
    x=1024+i*256
    rect(x,896,256,1024,ink)
    draw.rounded_rectangle((x+14,910,x+241,1905),28,outline=col,width=9)
    draw.ellipse((x+73,948,x+183,1058),fill=col)
    star(x+128,1004,48,ink)
    for n,ch in enumerate(text):
        label(x+128,1172+n*180,157,ch,col if n%2==0 else '#f8faff','mm',i in (0,2))
    label(x+128,1840,42,'0'+str(1+i)+'  F',col,'mm')
    lit(x,896,256,1024,255)
# Technical surfaces. Red channels are never used as unlit RGB masks.
for i,c in enumerate(['#344e64','#8096a2','#172634','#b35428','#bdc7ca','#7e3728','#4a575f','#deb051']):
    x=(i%4)*256; y=1248+(i//4)*256
    rect(x,y,256,256,c)
    for j in range(4):
        u=x+13+(j%2)*230;v=y+14+(j//2)*228
        draw.ellipse((u-5,v-5,u+5,v+5),'#14202b')
        draw.ellipse((u-4,v-5,u+3,v+2),'#9db3bf')
        rect(u-3,v-1,6,2,ink)
    for j in range(140):
        u=x+rng.randrange(254);v=y+rng.randrange(242)
        rect(u,v,1,rng.randrange(2,15),rng.choice(['#a0b1b3','#353838','#614536']))
for i,c in enumerate(['#0c1b2e','#ff733e','#47f4ff','#fff2be','#ff2072','#f9fdff','#5f7185','#3d2229']):
    x=128*i
    rect(x,1760,128,128,c)
    if i in (1,2,3,4,5):lit(x,1760,128,128,255)
rect(0,1888,1024,160,ink)
label(30,1968,56,'⇩  チ・カ・ホ',teal)
label(514,1968,39,'大通    /    すすきの  →',ice)
lit(0,1888,1024,160,245)
for i in range(6):
    x=1024+168*i
    rect(x,1920,168,128,'#ffc045')
    label(x+84,1980,79,'0'+str(i+1),ink,'mm')
    lit(x,1920,168,128,240)
# Brushed finish, etched scratches, grime and LED emission.
noise=np.random.default_rng(94)
a=np.asarray(art,dtype=np.float32)
grit=noise.normal(0,4,(W,W,1))
for k,amp in [(32,15),(128,6),(384,4)]:
    field=Image.fromarray(noise.normal(126,amp,(k,k)).clip(0,255).astype('uint8')).resize((W,W),Image.Resampling.BILINEAR)
    grit+=np.array(field)[:,:,None].astype('float32')-126
mask=np.asarray(em,dtype=np.float32)[:,:,None]/255
a=np.clip(a+grit*(1-mask*.88),0,255)
light=np.clip(a*mask,0,255)
rough=np.zeros_like(a)
rough[:,:,1]=np.clip(119+grit[:,:,0]*1.7,48,230)
rough[:,:,2]=100
rough[:1248,:,2]=12
rough[:,1024:,2]=12
rough[1248:1760,:1024,2]=156
for name,pix,q in [('albedo',a,83),('lights',light,90),('alloy',rough,80)]:
    dim={'albedo':2048,'lights':1024,'alloy':512}[name]
    img=Image.fromarray(pix.astype('uint8')).resize((dim,dim),Image.Resampling.LANCZOS)
    img.save(out/(name+'.jpg'),quality=q,optimize=True)
