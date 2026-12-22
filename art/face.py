"""Mio's neutral sculpt and expression keys. Dimensions in mm above the chin.
Sculpt the front, jaw and occiput independently. The lids follow the same
surface function as the underlying face, including throughout the blink.
"""
from math import pi, sin, cos, exp
from functools import lru_cache
from bisect import bisect_right
from mathutils import Vector
import numpy as np
from PIL import Image, ImageDraw

from pathlib import Path
from face_spec import read

SPEC = read(Path(__file__).with_name("mio-face.json"))
EYE = SPEC["eyes"]
BROW = SPEC["brows"]
NOSE = SPEC["nose"]
LIP = SPEC["mouth"]
IRIS_X = EYE["inner"] + .452*EYE["width"]
CHIN=1542
# z, half-width, front, depth of widest point and occipital surface.
# The chin rolls into a curved jaw. The skin at the corners of the mouth
# recedes without flattening the underside of the nose or the cheekbones.
PROFILE=[
    (0,2,68,66,63),(1,9,73.8,63,53),(4,16.8,78.8,60,39),
    (9,25.2,81.8,56,22),(15,33.2,82.8,52,7),(21,41.2,82.1,47,-6),
    (27,47.0,81.8,42,-16),(34,54.8,84.4,38,-26),(42,61.6,86.8,35,-35),
    (51,67.2,88.4,32,-49),(62,73.2,90.4,30,-63),(72,78.6,91.4,28,-73),
    (85,83.0,92.0,25,-85),(98,85.4,92.4,22,-98),(108,86.9,92.6,20,-104),
    (122,89.8,95.4,17,-111),(138,92.6,98.8,14,-116),
    (156,94.2,100.6,9,-118),(175,94.9,97.5,4,-118),(195,92.8,90.2,0,-114),
    (216,86,79,-4,-108),(236,72,63,-9,-96),(251,53,40,-13,-76),
    (260,30,14,-16,-52),(263,4,-13,-18,-22)]
HEIGHT=[row[0] for row in PROFILE]

def limit(x):
    return min(1,max(0,x))

def smooth(x):
    x=limit(x)
    return x*x*(3-2*x)

def gaussian(t,w):
    return exp(-(t/w)**2)

@lru_cache(maxsize=1024)
def profile(z):
    i=max(0,min(len(PROFILE)-2,bisect_right(HEIGHT,z)-1))
    a,b,c,d=[PROFILE[max(0,min(len(PROFILE)-1,i+n))] for n in (-1,0,1,2)]
    h=c[0]-b[0]
    t=limit((z-b[0])/h)
    def coord(k):
        u=h*(c[k]-a[k])/(c[0]-a[0])
        v=h*(d[k]-b[k])/(d[0]-b[0])
        return b[k]+(c[k]-b[k])*smooth(t)+t*(1-t)*((1-t)*u-t*v)
    width = coord(1)*(1+(SPEC["jaw"]["width"]-1)*gaussian(z-39,28))
    return width, coord(2), coord(3), coord(4)

def depth(x,z):
    """Continuous cheek, orbital rim, slender nasal bridge and E-line lips."""
    x=abs(x)
    width,fore,side,_=profile(z)
    t=limit(x/width)
    # Continuous temple turn, shallow orbital socket and soft malar cheek fullness.
    q=2.14+.24*gaussian(z-103,27)-.16*gaussian(z-32,30)
    d=side+(fore-side)*max(0,1-t**q)**.54
    d+=2.15*gaussian(x-36,27)*gaussian(z-125,11)
    d-=2.95*gaussian(x-38,24)*gaussian(z-105,13.5)
    d+=4.15*gaussian(x-44,25)*gaussian(z-77,19)
    # Slender feminine nasal bridge sloping cleanly from recessed nasion (z~108) to crisp tip (z~69.5).
    bridge_ramp=smooth((110-z)/38)*smooth((z-59)/10)
    d+=NOSE["bridge"]*gaussian(x,5.8)*(7.2*bridge_ramp+2.1*gaussian(z-80,13))
    d+=NOSE["tip"]*(7.4*gaussian(x,4.9)*gaussian(z-69.6,6.4)+2.1*gaussian(x,7.4)*gaussian(z-68.0,7.2)-.55*gaussian(x,6.5)*gaussian(z-59.5,4.2))
    # Subtle columella & delicate alar wings
    d+=1.15*gaussian(x,2.6)*gaussian(z-63.2,3.4)
    d+=1.35*gaussian(x-6.6,3.5)*gaussian(z-65.8,3.9)
    d-=.42*gaussian(x-4.2,2.0)*gaussian(z-63.4,1.6)
    # Ricketts E-line lips: upper lip slightly ahead of lower lip, soft chin sulcus, zero marionette trenches.
    lip_span=gaussian(x,14.8)
    d+=LIP["fullness"]*lip_span*(4.15*gaussian(z-42.8,4.0)+3.35*gaussian(z-34.6,4.0))
    d+=.72*gaussian(x-4.6,3.0)*gaussian(z-43.1,2.2)
    d-=lip_span*1.05*gaussian(z-38.9,1.5)
    # Gentle, localized corner dimple right at the commissure instead of a wide cheek crater
    corner_x=LIP["width"]*.5+1.2
    d-=.68*gaussian(x-corner_x,4.2)*gaussian(z-39.4,4.5)
    d-=gaussian(x,13.5)*.95*gaussian(z-26.6,4.6)
    return d

def paint_skin():
    n=1536
    y,x=np.mgrid[:n,:n].astype('f')
    x=x/6-128
    z=(n-y)/6-18
    a=np.abs(x)
    rgb=np.full((n,n,3),[255,232,216],dtype='f')
    def paint(amount,color):
        rgb[:]+=np.clip(amount,0,1)[...,None]*(np.array(color,dtype='f')-rgb)
    def spot(cx,cz,w,h):
        return np.exp(-(((a-cx)/w)**2+((z-cz)/h)**2))
    # Soft warm side planes & clean jawline bounce without muddy lower-cheek darkening.
    paint(np.maximum(0,(a-34)/82)**2*.36,(234,162,154))
    paint(spot(0,1,74,11)*.34,(255,192,174))
    paint(spot(24,58,39,46)*.52,(255,242,226))
    paint(np.clip((z-112)/52,0,1)*.72,(234,158,148))
    paint(spot(54,81,20,13)*.42,(248,156,158))
    paint(spot(50,83,15,7.5)*.22,(255,158,162))
    paint(spot(58,70,13,8)*.40,(255,236,214))
    paint(spot(47,114,25,9.5)*.64,(198,112,122))
    paint(spot(58,111,12,6)*.40,(178,104,126))
    paint(spot(42,119,18,4)*.62,(255,200,168))
    paint(spot(45,97,25,8.5)*.44,(245,168,156))
    paint(spot(40,89,19,2.5)*.38,(255,242,216))
    paint(spot(0,84,7.5,16)*.58,(255,246,232))
    paint(spot(0,69.5,5.8,4.2)*.22,(252,164,150))
    paint(spot(0,63,5.0,1.7)*.11,(220,128,118))
    paint(spot(0,39,20,6.5)*.26,(255,190,172))
    paint(spot(0,27.2,7.6,1.6)*.18,(222,144,126))
    paint(spot(0,15.5,16,8)*.56,(255,245,225))
    # Lip line thins towards the centre and curls softly upward at the corners.
    q=a/(LIP["width"]/2)
    seam=39.1+LIP["corners"]*q**3.7+.43*np.sin(x*.104)+.62*np.exp(-(a/4.2)**2)
    lip=np.clip((1-q)*2.4,0,1)
    paint(lip*np.exp(-((z-seam-1.45)/1.85)**2)*.46,(218,108,114))
    paint(lip*np.exp(-((z-seam+2.75)/2.85)**2)*.68,(248,134,139))
    paint(lip*np.exp(-((z-seam+4.05)/1.10)**2)*.52,(255,224,202))
    lineWeight=.17+.19*np.exp(-((a-15)/6.5)**2)+.22*np.exp(-(a/6.5)**2)
    paint(np.clip((1-q)*6.8,0,1)*np.exp(-((z-seam)/lineWeight)**2)*.48,(112,52,68))
    paint(np.exp(-((z-seam)/.75)**2-((q-.92)/.075)**2)*.62,(136,60,72))
    paint(spot(0,63.5,1.5,.68)*.18,(182,98,88))
    paint(spot(4.8,64.8,1.55,.72)*.18,(184,100,94))
    paint(spot(6.8,68.5,3.0,2.1)*.20,(255,224,194))
    paint(np.exp(-(((x+1.9)/1.85)**2+((z-70.4)/1.6)**2))*.92,(255,253,240))
    paint(np.exp(-(((x+61)/1.15)**2+((z-85)/1.16)**2)),(99,43,63))
    img=Image.fromarray(np.uint8(np.clip(rgb,0,255)))
    draw=ImageDraw.Draw(img)
    def line(points,color,w):
        draw.line([(round(768+x*6),round(1428-z*6)) for x,z in points],color,width=w,joint='curve')
    for s in (-1,1):
        for j in range(4):
            line([(s*(46+j*3.15),79+j*.64),(s*(47.9+j*3.15),82.5+j*.64)],'#ee9391',2)
        line([(s*54,87),(s*56,87.5)],'#ffe8ce',5)
        line([(s*57,87.9),(s*57.7,87.9)],'#fff3dc',4)
    line([(-8,35.2),(-4,34.7),(-1,34.65)],'#fff7e8',5)
    line([(1,34.64),(2,34.7)],'#fff0d5',4)
    # Reserve two small swatches outside the face UVs for the inner lip.
    draw.rectangle((0,640,44,710),fill='#783044')
    draw.rectangle((0,740,44,810),fill='#451e34')
    return img

def skin_uv(x,z):
    return (.5+x/256,min(.993,(z+18)/256))

def point(x,d,z):
    return Vector((x,d,z+CHIN))*.001

def sculpt(part):
    # Densify around the mouth, lower face and orbital silhouette.
    rings=sorted(set(HEIGHT+list(range(4,135,4))+list(range(140,245,12))+list(range(26,45))+list(range(61,76,2))))
    sides=104
    rim = {}
    motion = {}
    inner = {}
    lip_band=9
    # Two adjacent rings bound the mouth. They meet at either corner.
    # The intervening strip turns inward, leaving the lip edges free.
    def lip_point(x,z,rank):
        fade=gaussian(z-38.5,6.8)*smooth((13-abs(rank))/4)
        a=min(1,abs(rank)/lip_band)
        span=1-a*a
        edge=39.1+LIP["corners"]*a**3.7+.43*sin(x*.104)+.62*gaussian(x,4.4)
        v=z+fade*(edge-38.5+(.5 if z<=38 else -.5)*(1-.83*span))
        return v

    for j,z in enumerate(rings):
        width,f,side,back=profile(z)
        for i in range(sides):
            a=2*pi*i/sides
            # Concentrate samples on the lips and nose. Keep the temple
            # silhouette round instead of subdividing the hidden occiput.
            a-=.36*sin(a)+.085*sin(2*a)*gaussian(z-55,41)
            x=sin(a)*width
            c=cos(a)
            rank=i if i<sides/2 else i-sides
            h=z
            if abs(rank)<20 and 20<=z<=58:
                # Spread the change in width across adjacent columns to
                # preserve their order at the two corners of the mouth.
                t=smooth((20-abs(rank))/11)*smooth((19-abs(z-38.5))/14)
                x+=(LIP["width"]*.5*rank/lip_band-x)*t
                h=lip_point(x,z,rank)
            if c>=-1e-8:
                d=depth(x,h)
            else:
                d=side+(side-back)*c
                x*=1-.26*c*c*gaussian(z-39,42)
            # Fade to an unpainted strip near the ears. Never wrap eyes around the head.
            uv=skin_uv(x,h)
            if c<0:
                # Join the two blank strips above the highest painted detail.
                uv=skin_uv(100 if x>0 else -100,max(z,180*smooth(-c/.82)))
            idx=part.add(point(x,d,h),uv)
            if abs(rank)<=lip_band and z in (38,39):
                rim[rank,z]=idx
            if abs(rank)<14 and z<62:
                # Retract the lower jaw more than the upper lip.
                w=smooth((lip_band+1-abs(rank))/6)*gaussian(h-39,10)
                motion[idx]=(.9 if z>=39 else -4.6)*w
            if j and not (z==39 and -lip_band<=rank<lip_band):
                k=idx+1 if i+1<sides else idx-i
                part.faces.append([idx-sides,idx,k,k-sides])
    part.faces.append(tuple(range(sides)))
    part.faces.append(tuple(reversed(range(len(part.verts)-sides,len(part.verts)))))
    for i in range(-lip_band,lip_band+1):
        row=[]
        t=1-(i/lip_band)**2
        for z,depth_mm,dz in [(38,.06,0),(38,1.45,-.5),(38,4.4,-1),
                              (39,4.4,1),(39,1.45,.5),(39,.06,0)]:
            idx=rim[i,z]
            pos=part.base+part.verts[idx]+Vector((0,-depth_mm,t*dz))*.001
            q=part.add(pos,(.014,.56 if depth_mm<2 else .495))
            inner[q]=idx
            row.append(q)
        if i>-lip_band:
            for j in range(len(row)-1):
                part.faces.append((old[j],old[j+1],row[j+1],row[j]))
        old=row
    # Helix, recessed concha, inner ridge and lobe. Sample the warm strip of skin.
    for s in (-1,1):
        for ring,(radius,outer,tone) in enumerate([(1,83,98),(.98,94,90),(.85,101,78),
                      (.72,101,72),(.61,97,98),(.48,98,89),(.38,99,79),(.08,93,109)]):
            for j in range(28):
                a=j*2*pi/28
                h=sin(a)*radius
                d=cos(a)*radius*(16+3*h)-6*h+9
                idx=part.add(point(s*(outer+h*2-(d-9)*.16),d,99+27*h),skin_uv(tone,89))
                if ring:
                    k=idx+1 if j<27 else idx-j
                    quad=(idx-28,k-28,k,idx)
                    part.faces.append(quad if s>0 else tuple(reversed(quad)))
    obj=part.finish()
    obj.shape_key_add(name='Basis')
    oblique=obj.shape_key_add(name='ThreeQuarter')
    rise=obj.shape_key_add(name='LookUp')
    down=obj.shape_key_add(name='LookDown')
    smile=obj.shape_key_add(name='Smile')
    parting=obj.shape_key_add(name='Parted')
    for i,v in enumerate(part.verts):
        x,d,z=(part.base+v)*1000
        z-=CHIN
        if i in inner:
            for key in (oblique,rise,down,smile,parting):
                k=inner[i]
                key.data[i].co+=key.data[k].co-part.verts[k]
            continue
        jaw=gaussian(z-39,32)*smooth((z+5)/20)
        gap=motion.get(i,0)
        follow=gaussian(z-16,15)*smooth((d-2)/61)
        parting.data[i].co.z+=(gap-2.5*follow)/1000
        parting.data[i].co.y-=(.82*follow+.17*abs(gap))/1000
        # Change the silhouette a few mm without dragging the eye surface.
        oblique.data[i].co.x-=x*.036*jaw*gaussian(d-25,33)/1000
        oblique.data[i].co.y-=.0014*gaussian(z-44,12)*gaussian(x,23)*smooth((d-34)/40)
        rise.data[i].co.z+=.004*gaussian(z,27)
        down.data[i].co.z-=.003*gaussian(z,23)
        expression=gaussian(abs(x)-20,10)*gaussian(z-40,12)*smooth((d-45)/24)
        smile.data[i].co.z+=.0033*expression
        smile.data[i].co.x+=.11*x*expression/1000
        smile.data[i].co.y+=.0009*gaussian(abs(x)-44,19)*gaussian(z-69,12)*smooth((d-30)/29)
    return obj

def paint_eyes():
    """Teal iris, dark limbal ring and a crescent of reflected winter light."""
    h,w=512,1280
    y,x=np.mgrid[:h,:w].astype('f')
    x=x/8-80
    z=142-y/8
    sx=(x-np.where(x<0,-IRIS_X,IRIS_X))/EYE["iris"]
    dz=(z-102.44-EYE["rise"]*.44)/EYE["iris"]
    r=np.hypot(sx/13.45,dz/14.45)
    angle=np.arctan2(dz,sx)
    rgb=np.full((h,w,3),[255,250,241],dtype='f')
    def blend(amount,color):
        rgb[:]+=np.clip(amount,0,1)[...,None]*(np.array(color,dtype='f')-rgb)
    def spot(dx,dy,a,b):
        return ((sx-dx)/a)**2+((dz-dy)/b)**2
    # Upper-lid shadow falls on the cornea and the whites.
    blend((z-101)/10,[183,164,191])
    blend((np.abs(sx)-15)/10,[236,180,176])
    iris=r<1
    blend(iris,[40,26,57])
    blend((r<.924),[28,63,94])
    blend((r<.855)*(.76-dz/14),[16,149,160])
    blend((r<.81)*(.27-dz/12),[40,228,201])
    streak=(.22+.16*np.sin(29*angle+r*.56)+.10*np.cos(49*angle)+.07*np.cos(81*angle))
    blend((r<.86)*(r>.42)*(.56-dz/17)*streak,[200,255,226])
    blend((r<.73)*(r>.62)*(-dz/12),[166,255,214])
    blend((r<.59)*(r>.48)*.62,[9,111,156])
    blend(spot(0,.95,6.2,9.3)<1,[19,36,69])
    blend(spot(0,1.8,4.85,7.5)<1,[25,20,52])
    blend(iris*(dz-1.2)/7,[37,25,66])
    blend(iris*np.exp(-spot(-7,4.5,5.8,4.6))*.72,[86,182,248])
    blend(iris*np.exp(-spot(2,8,8,3))*.45,[160,95,220])
    blend(iris*np.exp(-spot(4,-8.6,6,2.5))*.47,[182,255,186])
    blend(iris*(spot(8,-2,3.54,1.25)<1)*.78,[96,203,255])
    blend(iris*np.clip((dz-4.2)/6,0,1)*.63,[29,16,45])
    blend((r<.88)*(r>.76)*np.clip((-dz-2)/7,0,1)*.62,[60,219,216])
    blend(spot(-5.82,4.1,2.92,2.75)<1,[255,255,255])
    blend((spot(-8.8,2.08,1.42,.69)<1),[172,245,255])
    blend(spot(-10,1,1.02,1.04)<1,[255,254,248])
    blend(spot(7.3,-6.08,1.28,1.4)<1,[255,247,191])
    blend(spot(5.3,-8.4,.72,.73)<1,[255,255,248])
    for i,color in enumerate([[38,21,46],[123,57,73],[84,52,81],[191,104,99],[253,196,163]]):
        rgb[-80:,256*i:256*(i+1)]=color
    return Image.fromarray(np.uint8(np.clip(rgb,0,255)))

def eyes(part):
    closed=[]
    brows=[]
    for s in (-1,1):
        def add(x,z,end,offset,uv,bulge=0):
            x*=s
            closed.append(point(x,depth(x,end)+offset,end))
            return part.add(point(x,depth(x,z)+offset+bulge,z),uv)
        def strip(left,right):
            for a,b,c,d in zip(left,left[1:],right,right[1:]):
                part.faces.append((a,b,d,c) if s>0 else (a,c,d,b))
        def aperture(u):
            # Outer canthus upturned, a flatter arc over the pupil and a
            # nearly horizontal lower lid. Keep the iris tucked under both.
            arch=sin(pi*u)**.76
            base=100.85+EYE["rise"]*u
            top=base+EYE["height"]*12.53*arch*(1-.118*u)+.62*sin(pi*u*2)+s*.45*arch
            low=base-EYE["height"]*(8.88+2.88*u)*arch
            shut=base-5.35*arch
            return top,low,shut
        def eyeX(u):
            return EYE["inner"]+EYE["width"]*u
        for i in range(49):
            u=i/48
            x=eyeX(u)
            top,low,shut=aperture(u)
            column=[]
            for j in range(13):
                v=j/12
                z=low*(1-v)+top*v
                column.append(add(x,z,shut,.77,(.5+s*x/160,(z-78)/64),5.14*sin(pi*u)*sin(pi*v)))
            if i:strip(previous,column)
            previous=column
        def line(fn,ink,offset=1.35,steps=42,roll=0):
            # Keep the root close to the socket. A curved free edge catches
            # the silhouette at oblique angles, including during a blink.
            for i in range(steps+1):
                x,z,width,end,endwidth=fn(i/steps)
                section=((-0.5,0),(-0.16,roll),(.5,0)) if roll else ((-.5,0),(.5,0))
                column=[add(x,z+t*width,end+t*endwidth,offset+h*smooth(width/3.2),((ink+.5)/5,.078))
                        for t,h in section]
                if i:strip(previous,column)
                previous=column
        def upper(u):
            top,_,shut=aperture(u)
            w=.31+4.36*sin(pi*u*.74)**1.23+2.48*u**5
            return eyeX(u),top+.345*w,w,shut,3.26*sin(pi*u*.86)+.26
        def lower(u):
            _,low,shut=aperture(u)
            w=.19+.54*(1-u)**8+.96*u**3+1.42*u**10
            return eyeX(u),low-.12,w,shut,w*.48
        def brow(u):
            w=BROW["thickness"]*(1-u**2.5)*smooth(u*8)+.22
            z=124.55+BROW["offset"]+BROW["arch"]*sin(pi*u*.94)+3.41*u+s*1.5*(1-u)
            return eyeX(u)-1+2*u,z,w,z-1.42+u,w
        def fold(t):
            u=.046+.815*t
            z=aperture(u)[0]+5.85+2.45*t
            w=1.06*sin(pi*t)**.54
            return eyeX(u),z,w,z-7.8,w*.23
        line(lower,1,1.2)
        line(upper,0,1.91,roll=1.64)
        line(fold,3)
        first=len(closed)
        line(brow,2,1.64,roll=.72)
        brows.extend(range(first,len(closed)))
        # Contour sweeps out into three tapered points. Separate the lower
        # lashes from their warm waterline so the bottom does not read as ink.
        for u,length,rise,w in [(1,9.1,5.47,6.45),(.942,6.5,8.45,3.18),(.858,3.95,6.77,2.35)]:
            x,z,_,end,_=upper(u)
            def wing(t):
                return (x+length*t,z+rise*t*t,w*(1-t),end+rise*.43*t*t,w*.48*(1-t))
            line(wing,0,1.96,10)
        for u in [.849,.905,.955]:
            x,z,_,end,_=lower(u)
            def lash(t):
                return x+2.65*t,z-2*t,1.18*(1-t),end-t,0
            line(lash,1,1.5,6)
        def waterline(t):
            u=.26+.52*t
            _,low,shut=aperture(u)
            return eyeX(u),low-1.36,.82*sin(pi*t),shut-.52,0
        line(waterline,3,1.18,16)
    obj=part.finish()
    obj.shape_key_add(name='Basis')
    blink=obj.shape_key_add(name='Blink')
    lift=obj.shape_key_add(name='BrowLift')
    squint=obj.shape_key_add(name='CheekRaise')
    brow_ids=set(brows)
    for i,p in enumerate(closed):
        blink.data[i].co=p-part.base
        x,d,z=(part.verts[i]+part.base)*1000
        z-=CHIN
        if i in brow_ids:
            h=(4.7-2.96*smooth((abs(x)-19)/40))*(1.0 if x<0 else .71)
            key=lift
        else:
            h=2.55*gaussian(z-93,9)*gaussian(abs(x)-42,23)
            key=squint
        key.data[i].co+=Vector((0,depth(x,z+h)-depth(x,z),h))*.001
    return obj


def fringe_occlusion(hair,head):
    """Bake short visibility rays into the head's vertex colour in bind pose.
    The forehead shadows follow the actual fringe, not a second painted hairline.
    """
    from mathutils.bvhtree import BVHTree
    tree=BVHTree.FromPolygons([hair.base+v for v in hair.verts],hair.faces)
    directions=[Vector((x,1,z)).normalized() for x,z in [
        (0,.39),(.14,.33),(-.14,.35),(.06,.16),(-.05,.6),(.26,.5),(-.26,.47)]]
    origin=head.matrix_world.translation.copy()
    for obj in [head,*[o for o in head.children if o.name=='RelayEyes']]:
        mesh=obj.data
        colors=mesh.color_attributes.new(name='Fringe shade',type='BYTE_COLOR',domain='POINT')
        for i,vert in enumerate(mesh.vertices):
            p=origin+vert.co
            vis=0
            if p.z>1.583 and p.y>.011:
                for direction in directions:
                    distance=tree.ray_cast(p,direction,.066)[3]
                    if distance is not None:
                        vis+=1-.72*smooth((distance-.017)/.049)
                vis*=smooth((p.z-1.583)/.06)*smooth((p.y-.011)/.026)/len(directions)
                if obj!=head:vis*=.74
            colors.data[i].color=(1.-.115*vis,1.-.34*vis,1.-.255*vis,1)
        # Material multiplication is shared by Blender and glTF COLOR_0.
        tree_nodes=mesh.materials[0].node_tree
        bsdf=tree_nodes.nodes.get('Principled BSDF')
        base=bsdf.inputs['Base Color']
        texture=base.links[0].from_socket
        shade=tree_nodes.nodes.new('ShaderNodeVertexColor')
        shade.layer_name=colors.name
        multiply=tree_nodes.nodes.new('ShaderNodeMixRGB')
        multiply.blend_type='MULTIPLY'
        multiply.inputs[0].default_value=1
        texture.node.location=(-710,350)
        shade.location=(-690,-80)
        multiply.location=(-310,280)
        tree_nodes.links.new(texture,multiply.inputs[1])
        tree_nodes.links.new(shade.outputs['Color'],multiply.inputs[2])
        tree_nodes.links.new(multiply.outputs[0],base)
