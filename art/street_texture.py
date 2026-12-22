"""Author the 2091 street-furniture atlas from original lettering and vector shapes."""
from pathlib import Path
import os
import random
import sys

# Atlas rectangles use pixel edges from the upper left, shared with Blender.
SWATCHES = {
    # Base, lit fraction, roughness, metal
    'iron': ('#435574', .055, 134, 142),
    'carbon': ('#161e2a', .08, 169, 55),
    'nickel': ('#a9b8c7', .16, 89, 166),
    'foam': ('#e8edf0', .09, 157, 40),
    'copper': ('#ad6140', .15, 125, 138),
    'scarlet': ('#da2535', .4, 98, 38),
    'mustard': ('#ffaf36', .32, 133, 49),
    'enamel': ('#1c5577', .18, 82, 82),
    'ice': ('#8dfff9', 1.0, 75, 0),
    'hot': ('#ff5349', 1., 75, 0),
    'mint': ('#25ffcd', 1., 74, 0),
    'sodium': ('#ffcd88', 1., 88, 0),
    'white': ('#ebfcff', 1., 75, 0),
    'off': ('#562831', .12, 85, 42),
    'amber': ('#554234', .18, 82, 42),
    'teal': ('#1d8b98', .15, 112, 63),
    'slat': ('#81533e', .23, 179, 7),
    'glass': ('#245478', .24, 43, 33),
    'asphalt': ('#242933', .08, 225, 14),
    'red': ('#972737', .20, 108, 68),
    'steel': ('#6c81a0', .13, 147, 126),
    'traffic': ('#15313e', .13, 166, 69),
    'pink': ('#ff477d', .91, 100, 0),
    'spring': ('#b5c1d4', .21, 163, 83),
}
TILES = {k: (i%8*64, i//8*80,64,80) for i,k in enumerate(SWATCHES)}
TILES.update({
    'road':(0,240,512,128),'north':(0,368,512,80),'hazard':(0,448,512,64),
    'poster':(0,512,224,512),'bus':(224,512,224,512),'pole':(448,512,64,512),
    'drinks':(512,0,512,448),'icebox':(512,448,512,64),
    'pay':(512,512,224,320),'vent':(736,512,288,320),
    'take':(512,832,512,128),'route':(512,960,512,64)
})

def draw(output):
    from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageColor
    random.seed(2091)
    atlas, glow, metal = [Image.new('RGB',(1024,1024)) for _ in range(3)]
    def letter(x,y,text,size,color='#f5fdff',serif=False,anchor='mm'):
        key = 'STREET_SERIF' if serif else 'STREET_SANS'
        path = os.getenv(key, '/usr/share/fonts/opentype/noto/Noto'+('Serif' if serif else 'Sans')+'CJK-Bold.ttc')
        face = ImageFont.truetype(path,size)
        d.text((x,y),text,font=face,fill=color,anchor=anchor)
    def rect(x,y,w,h,col,r=0):
        d.rounded_rectangle((x,y,x+w-1,y+h-1),radius=r,fill=col)
    def stripe(x,y,w,h,c1,c2):
        a,b=map(ImageColor.getrgb,(c1,c2))
        for j in range(h):
            d.line((x,y+j,x+w-1,y+j),fill=tuple(int(p+(q-p)*j/h) for p,q in zip(a,b)))
    def gloss():
        g=ImageDraw.Draw(tile, 'RGBA')
        g.polygon([(0,0),(.67*w,0),(0,.72*h)],fill=(200,249,255,20))
        g.polygon([(.7*w,0),(.76*w,0),(0,.8*h),(0,.74*h)],fill=(239,255,255,13))
        g.polygon([(w,.63*h),(w,h),(.62*w,h)],fill=(82,176,255,17))
    for name,(left,top,w,h) in TILES.items():
        tint,lit,roughness,metallic=SWATCHES.get(name,('#0d1b33',.83,112,12))
        tile=Image.new('RGB',(w,h),tint)
        d=ImageDraw.Draw(tile)
        if name in SWATCHES:
            if lit<.6:
                brush=ImageDraw.Draw(tile,'RGBA')
                for _ in range(148):
                    x=random.randrange(w);y=random.randrange(h)
                    brush.line([x,y,x+random.randrange(2,35),y],fill=(241,237,211,random.randrange(0,15)))
                for y in range(9):
                    brush.line([0,y,w,y],fill=(245,255,255,55-y*6))
                    brush.line([0,h-1-y,w,h-1-y],fill=(5,9,15,86-y*9))
                for _ in range(42):
                    x=random.randrange(w); y=random.choice([random.randint(1,10),random.randrange(70,80)])
                    dx=random.randrange(1,7)
                    shade=random.choice([40,202])
                    brush.line([x,y,x+dx,y-1],fill=(shade,shade,shade,random.randrange(65,151)))
                if name=='glass':gloss()
        elif name=='road':
            rect(4,4,504,120,'#d3ffff',9);rect(9,9,494,110,'#16428a',6)
            letter(287,46,'中央通',49)
            letter(287,91,'C H U O   D O R I',20,'#d8fffa')
            d.polygon([(45,37),(77,37),(96,53),(72,92),(50,92),(24,53)],fill='#fff')
            d.polygon([(46,41),(76,41),(91,53),(70,88),(52,88),(29,53)],fill='#1357aa')
            letter(61,60,'09',23);letter(452,57,'↑',59)
        elif name=='north':
            rect(4,4,504,72,'#173f53')
            rect(5,5,99,70,'#95ffff',7);letter(55,36,'B09',32,'#183452')
            letter(299,31,'札 幌 都 市 交 通',31)
            letter(299,57,'N O R T H   L I N E   •   2 0 9 1',13,'#92fff4')
            rect(474,15,12,50,'#f1a25b')
        elif name=='hazard':
            rect(0,0,w,h,'#1d2935')
            for x in range(-80,540,80):
                d.polygon([(x,0),(x+36,0),(x+1,h),(x-35,h)],fill='#ffb127')
            lit=.2
        elif name=='drinks':
            stripe(0,0,w,h,'#aed0dd','#eef8ed')
            colors=['#ba3522','#c5904d','#6c4741','#257aca','#234560','#0b9571','#e9643c','#87296b']
            labels=['珈琲','北海','ラテ','氷','ZERO','緑茶','柑橘','葡萄']
            for row,y in enumerate([5,150,295]):
                stripe(4,y,w-8,105,'#f3ffff','#8cacb7')
                for j in range(10):
                    cx=36+49*j
                    idx=(row*4+j//2)%len(colors)
                    col=colors[idx]
                    if idx in {1,3,5,7}:
                        rect(cx-9,y+8,18,22,'#e5f5f5',4)
                        rect(cx-9,y+9,18,6,col)
                        rect(cx-7,y+15,14,10,'#92adb9')
                        rect(cx-15,y+22,30,76,'#dceaf0',11)
                        rect(cx-15,y+35,30,52,col)
                    else:
                        rect(cx-15,y+27,30,71,'#c5d5e2',6)
                        rect(cx-15,y+30,30,63,col,5)
                        rect(cx-15,y+84,30,3,'#faf6d8')
                    letter(cx,y+58,labels[idx],9 if idx==4 else 11)
                    rect(cx-13,y+35,2,49,'#e7eca9')
                    rect(cx+12,y+35,2,49,'#231b3a')
                rect(3,y+99,506,38,'#101f33')
                rect(3,y+99,506,3,'#fc5b44' if row==2 else '#4cf6ff')
                for j in range(10):
                    cx=36+49*j
                    letter(cx,y+111,'¥'+str(140+((2+j)//3)*10),11)
                    rect(cx-13,y+121,26,9,'#ffaf62' if row==2 else '#69ffff',4)
                rect(3,y+137,w-6,5,'#566572')
            gloss()
        elif name=='icebox':
            rect(0,1,w,62,'#a6fcff');letter(205,27,'N O R T H    /    水 星',29,'#152b4a')
            rect(395,1,117,62,'#152b4a');letter(452,28,'24 H',23)
        elif name=='pay':
            rect(6,5,w-12,310,'#2f4357',10)
            rect(10,10,w-20,300,'#0e1727',9)
            letter(112,38,'電子決済',30,'#a4fffb')
            rect(33,70,158,119,'#bbeaff',9);rect(38,75,148,109,'#172c44',8)
            for j in range(3):
                r=13+11*j;d.arc((102-r,111-r,102+r,111+r),-60,60,'#b1fffb',5)
            letter(112,162,'T A P   /   I C',17)
            rect(20,224,182,22,'#344556',6);rect(25,229,174,10,'#aafff6',4)
            letter(109,276,'おつり・返却',20,'#e8e7cf')
            gloss()
        elif name=='vent':
            rect(0,0,w,h,'#354759')
            for j in range(18):
                y=26+15*j
                rect(15,y,w-30,11,'#101622',3);rect(17,y+11,w-34,2,'#7892a6')
            for x in [10,w-15]:
                for y in [11,h-16]:rect(x,y,6,6,'#a0b5c5',3)
            lit=.13
        elif name=='take':
            rect(0,0,w,h,'#1e3048',13)
            rect(11,13,w-22,h-29,'#4e6174',11)
            rect(18,17,w-36,h-38,'#0b172d',10)
            letter(w//2,54,'▼   商 品 取 出 口   ▼',26,'#87deff')
            rect(22,92,w-44,3,'#15d3fb')
            gloss()
        elif name=='poster':
            stripe(0,0,w,h,'#a8223b','#eb7b39')
            d.ellipse((23,87,202,266),fill='#ffda8e')
            # Mountain woodcut, crescent steam and a coffee cup.
            for yoff,col in [(0,'#29405b'),(50,'#1f283a'),(110,'#121b2c')]:
                d.polygon([(0,202+yoff),(44,184+yoff),(56,193+yoff),(130,155+yoff),(224,220+yoff),(224,512),(0,512)],fill=col)
            for row in range(14):
                d.line((0,216+row*9,224,216+row*9),fill='#fc7454')
            letter(112,39,'極夜珈琲',44,'#ffedca',True)
            letter(112,74,'P O L A R   R O A S T',15,'#ffe3c8')
            d.ellipse((134,327,189,382),outline='#ffd097',width=11)
            rect(45,318,116,95,'#ffdaa8',29);d.ellipse((42,307,164,337),fill='#ffedca')
            d.ellipse((47,312,159,332),fill='#5c251f')
            for x in [75,95,115]:
                d.arc((x,255,x+18,305),95,285,'#fff9b6',3)
            rect(34,414,149,5,'#fb6631',2)
            letter(112,450,'夜明けまで営業',23,'#ffe8ca',True)
            letter(112,486,'2 0    –    0 6',18,'#ff7857')
            gloss()
        elif name=='bus':
            rect(6,6,212,498,'#21415b')
            rect(7,7,210,62,'#81ffed');letter(112,35,'運 行 案 内',30,'#153348')
            letter(112,97,'23 : 40',34);letter(112,132,'北環線　のりば',19,'#83ebef')
            rect(34,166,4,200,'#56ebe1')
            for j, (station,clock) in enumerate(zip(['中央通','雪まつり会館','大通公園','時計台前','札幌駅'],['23:42','23:45','23:48','23:51','23:54'])):
                y=170+48*j;letter(62,y,station,16,anchor='lm')
                rect(28,y-7,16,16,'#ff814f' if j==0 else '#f0f9d7',8)
                letter(205,y,clock,12,anchor='rm')
            rect(19,404,186,61,'#11273c',9)
            letter(112,433,'運行中',26,'#8effc4');letter(112,482,'S A P P O R O',16)
            gloss()
        elif name=='pole':
            rect(0,0,w,h,'#176287')
            letter(32,37,'09',30)
            for j,char in enumerate('路面凍結注意'):
                letter(32,102+j*63,char,47)
            rect(0,462,w,50,'#ec9e48')
            lit=.35
        elif name=='route':
            rect(0,0,w,h,'#101a27')
            letter(251,30,'09     札幌駅行      SAPPORO STA.',28,'#ffb56f')
        atlas.paste(tile,(left,top))
        glow.paste(ImageEnhance.Brightness(tile).enhance(lit),(left,top))
        metal.paste((255,roughness,metallic),(left,top,left+w,top+h))
    atlas.save(output/'base.png',optimize=True)
    glow.save(output/'lights.png',optimize=True)
    metal.save(output/'surface.png',optimize=True)

if __name__=='__main__':
    draw(Path(sys.argv[1]))
