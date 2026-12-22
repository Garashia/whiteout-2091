"""Generate original painted panels, glass and illuminated signage for the S06."""
import math
import random
import sys
from PIL import Image, ImageDraw, ImageFont

rng = random.Random(2091)
im = Image.new("RGB", (1024, 1024))
d = ImageDraw.Draw(im)
bold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
jp = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"


def text(x, y, value, size, fill, cjk=False):
    font = ImageFont.truetype(jp if cjk else bold, size)
    d.text((x, y), value, anchor="mm", fill=fill, font=font)


def gradient(x, y, w, h, colors):
    cols = [bytes.fromhex(s) for s in colors]
    for i in range(h):
        u = i / h * (len(cols) - 1)
        a = int(u)
        c = tuple(int(l + (r - l) * (u-a)) for l, r in zip(cols[a], cols[a+1]))
        d.line((x, y+i, x+w-1, y+i), c)


# Warm cabin against cold reflected towers. Details are baked into opaque glass.
gradient(0, 0, 512, 256, ["0f263d", "6e989e", "e8b57e", "984d37", "162336"])
for x in range(0, 512, 94):
    d.rectangle((x, 95, x+78, 173), "#20394d")
    d.line((x+5, 100, x+5, 173), "#8dc1d8", width=3)
    d.rounded_rectangle((x, 163, x+58, 230), 12, "#382c3d")
    d.line((x+5, 174, x+52, 174), "#805144", width=4)
for y in (40, 72):
    d.line((0,y,511,y), "#fce7b5" if y == 40 else "#563631", width=9 if y == 40 else 4)
for x in (50, 102, 270, 325, 465):
    d.line((x, 72, x, 92), "#604738", width=4)
    d.line((x, 92, x+9, 107, x-9, 107, x, 92), "#f5dbac", width=3)
for x in (169, 402):
    d.rectangle((x, 52, x+8, 245), "#493f3b")
    d.rectangle((x+3, 54, x+6, 245), "#ffbb59")
gradient(512, 0, 512, 256, ["070e1b", "35465c", "527c8b", "1c4258", "061525"])
d = ImageDraw.Draw(im, "RGBA")
for i in range(19):
    x = rng.randrange(1024)
    w = rng.randrange(32, 148)
    y = rng.randrange(15, 135)
    d.rectangle((x, y, x+w, 256), (6, 28, 51, 98))
    for a in range(x+6, x+w-4, 15):
        for b in range(y+5, 245, 19):
            if rng.random() < .57:
                d.rectangle((a, b, a+7, b+6), rng.choice([(152, 229, 255, 45), (239, 153, 131, 63)]))
for x in (19, 117, 137, 395, 520, 660, 865, 950):
    d.polygon([(x,256),(x+56,0),(x+92,0),(x+14,256)], (145,202,248,24))
for i in range(1700):
    x, y = rng.randrange(1024), rng.randrange(252)
    d.line((x, y, x, y+1), (155,203,239, rng.randrange(20,95)))
# LED matrix and municipal livery
d.rectangle((0,256,479,383), "#071422")
d.rounded_rectangle((12,268,119,371), 10, "#19d7ce")
text(66,320,"S06",40,"#06283a")
text(212,319,"薄野",76,"#ffca77",True)
text(377,296,"SUSUKINO",29,"#fff5d0")
text(376,337,"環状線",30,"#ffb950",True)
for y in range(258,383,4):
    d.line((0,y,478,y), (1,11,30,56))
d.rectangle((480,256,1023,383), "#d4e3df")
for j in range(3):
    x = 512+j*22
    d.polygon([(x,353),(x+44,284),(x+60,284),(x+16,353)], "#00777e")
text(801,300,"SAPPORO",56,"#14354b")
text(797,349,"市電    /    A U R O R A    2 0 9 1",22,"#00777e",True)
gradient(0,384,512,128,["00515a","008d96","00686e"])
text(145,450,"A  1 7",69,"#e2fff6")
text(369,429,"雪 都 交 通",36,"#bcf4eb",True)
text(364,474,"S  -  C  I  T  Y",24,"#96e5e1")
for i in range(10):
    y = 384+i*13
    d.rectangle((512,y,1023,y+12),"#0e2030")
    d.rectangle((515,y+2,1020,y+7),"#425361")
    d.line((515,y+2,1020,y+2),"#82919a")
# Pitted powder-coat, corrosion along panel seams, and streaks beneath rivets.
for idx, base in enumerate([(219,228,223),(0,143,150),(46,66,84),(11,24,38),(130,157,168),(255,174,50)]):
    x0, y0 = (idx%4)*256, 512+(idx//4)*256
    for j in range(256):
        edge = .18*math.exp(-j/12)+.36*math.exp(-(255-j)/22)
        c = tuple(int(t*(1-edge)) for t in base)
        d.line((x0,y0+j,x0+255,y0+j),c)
    for j in range(230):
        x = x0+rng.randrange(255)
        y = y0+rng.choice([0,220,rng.randrange(225)])
        d.line((x,y,x,y+rng.randrange(30)), (13,22,29,rng.randrange(3,19)))
    for j in range(8500):
        x,y = x0+rng.randrange(256), y0+rng.randrange(256)
        d.point((x,y), rng.choice([(239,255,255,11),(11,20,34,18)]))
    for x in (x0+12,x0+243):
        for y in (y0+14,y0+241):
            d.ellipse((x-2,y-2,x+2,y+2),(10,25,36,122))
            d.point((x,y-1),(244,248,255,160))
# Fan grille, warning placard and reflector tape.
d.rectangle((512,768,1023,1023),"#172737")
for r in range(116,15,-6):
    d.ellipse((640-r,896-r,640+r,896+r),outline="#76909b",width=2)
for j in range(14):
    a=j*math.tau/14
    d.line((640,896,640+116*math.cos(a),896+116*math.sin(a)), "#567181",width=3)
d.ellipse((616,872,664,920),"#536372")
d.rectangle((777,777,1014,918),"#172c39")
text(896,822,"A - 17",59,"#daf9ee")
text(896,879,"SAPPORO",34,"#7aded9")
for x in range(787,1000,48):
    d.polygon([(x,1011),(x+25,939),(x+49,939),(x+24,1011)],"#ffbd52")
im.save(sys.argv[1], quality=91, subsampling=0)
