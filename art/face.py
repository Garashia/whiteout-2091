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

CHIN=1537
# z, half-width at cheek, front plane, depth of widest point, back of head.
# The jaw rolls under earlier than the cheek. Keep a little return under the lip.
PROFILE=[
    (0,2,75,73,70),(1.8,10,80,70,58),(5,17,81,68,46),
    (11,27,83,63,30),(18,38,84.6,58,17),(24,47,85,52,7),
    (29,54,87,47,-3),(33,58,90.6,44,-11),(37,61,92.7,42,-17),
    (41,64,91.8,40,-23),(44,66,93.9,38,-28),(49,69,94,36,-38),
    (54,72,93.1,34,-47),(62,77,92.8,32,-60),(69,80,93,30,-69),
    (78,83,94,27,-77),(90,85.6,95,24,-87),(98,86.7,95,22,-94),
    (109,87.5,94,20,-104),(120,88.8,95,18,-109),(130,91,98,16,-113),
    (143,92.8,102,14,-116),(161,94.4,104,9,-118),
    (180,95.1,99,4,-118),(200,93,91,0,-114),(221,86,79,-4,-108),
    (241,72,63,-9,-96),(256,53,40,-13,-76),(265,30,14,-16,-52),
    (268,4,-13,-18,-22)]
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
    return tuple(coord(k) for k in range(1,5))

def depth(x,z):
    """One continuous cheek, orbital rim and nose bridge, without a nose cone."""
    x=abs(x)
    width,fore,side,_=profile(z)
    t=limit(x/width)
    power=.75+.21*gaussian(z-43,25)+.32*gaussian(z-112,21)
    d=side+(fore-side)*max(0,1-t*t)**(power/2)
    # Brow plane and shallow orbit. Curve accelerates around the temporal edge.
    d+=2.2*gaussian(x-32,29)*gaussian(z-135,10)
    d-=2.25*gaussian(x-34,24)*gaussian(z-112,13)
    d+=4.6*gaussian(x-50,25)*gaussian(z-84,17)
    # Continuous bridge, alar plane, soft tip and underside.
    d+=gaussian(x,12.5)*(9.7*gaussian(z-86,20)+3.1*gaussian(z-104,26))
    d+=gaussian(x,10.5)*(7.45*gaussian(z-77,8)-1.0*gaussian(z-65,4))
    d+=gaussian(x-7,5)*2.1*gaussian(z-72,5)
    # Project only the lip centre. Keep some substance under both corners.
    d-=2.65*gaussian(x-21,13)*gaussian(z-43,9)
    return d

def paint_skin():
    n=1280
    y,x=np.mgrid[:n,:n].astype('f')
    x=(x-n/2)/5
    z=(n-y)/5-18
    a=np.abs(x)
    rgb=np.zeros((n,n,3),'f')+[255,230,214]
    def brush(amount,color):
        rgb[:]+=amount[...,None]*np.array(color)
    def spot(cx,cz,w,h):
        return np.exp(-(((a-cx)/w)**2+((z-cz)/h)**2))
    brush(np.clip((a-34)/70,0,1)**2,(-7,-32,-21))
    brush(np.clip((z-120)/46,0,1),(-5,-41,-25))
    brush(spot(56,87,23,14),(-1,-40,-21))
    brush(spot(44,82,15,8),(0,-6,-4))
    brush(spot(47,124,28,9),(-6,-22,-14))
    brush(spot(0,2,58,7),(-2,-17,-7))
    brush(spot(41,128,26,10),(-12,-43,-33))
    brush(spot(44,101,24,6),(-3,-10,-6))
    brush(spot(2,72,12,7),(-3,-26,-13))
    brush(spot(0,43,23,8),(-2,-14,-9))
    brush(spot(0,34,8,1.35),(-7,-20,-14))
    brush(spot(0,15,20,10),(0,6,5))
    brush(spot(59,77,9,3),(0,9,7))
    # Lip glaze and a tapered, slightly asymmetric smile.
    seam=42.8+2.85*(a/19)**2+.24*np.sin(.22*x)+.35*np.exp(-(a/3.9)**2)
    lip=np.clip((20-a)/6,0,1)
    brush(lip*np.exp(-((z-seam-1.5)/2.1)**2),(-5,-35,-24))
    brush(lip*np.exp(-((z-seam+2.5)/3.3)**2),(-2,-24,-14))
    brush(lip*np.exp(-((z-seam)/.72)**2),(-122,-134,-121))
    brush(spot(18,45,1.8,1.35),(-53,-59,-46))
    brush(spot(0,37.8,5,.77),(0,21,23))
    # Soft under-plane of the nose, not a white dot at the tip.
    brush(spot(5,71,2.05,1.14),(-40,-48,-36))
    brush(spot(0,70,3.2,1.25),(-5,-17,-12))
    brush(np.exp(-(((x+2)/1.42)**2+((z-79)/1.42)**2)),(0,28,37))
    brush(np.exp(-(((x+60)/1.03)**2+((z-91)/1.08)**2)),(-147,-128,-103))
    img=Image.fromarray(np.uint8(np.clip(rgb,0,255)))
    draw=ImageDraw.Draw(img)
    def line(points,color,w):
        draw.line([(round(640+x*5),round(1190-z*5)) for x,z in points],color,width=w,joint='curve')
    for s in [-1,1]:
        for j in range(4):
            line([(s*(51+j*3),85+j*.47),(s*(53+j*3),88+j*.47)],'#ed9997',2)
        line([(s*55,94),(s*58,94.8)],'#fff2dd',3)
    line([(-8,38.3),(-3,37.8),(2,37.9)],'#fff6ec',4)
    return img

def skin_uv(x,z):
    return (.5+x/256,min(.993,(z+18)/256))

def point(x,d,z):
    return Vector((x,d,z+CHIN))*.001

def sculpt(part):
    # Densify around the mouth, lower face and orbital silhouette.
    rings=sorted(set(HEIGHT+list(range(4,135,4))+list(range(140,255,11))))
    sides=80
    for j,z in enumerate(rings):
        width,f,side,back=profile(z)
        for i in range(sides):
            a=2*pi*i/sides
            x=sin(a)*width
            c=cos(a)
            if c>=-1e-8:
                d=depth(x,z)
            else:
                d=side+(side-back)*c
                x*=1-.26*c*c*gaussian(z-39,42)
            # Fade to an unpainted strip near the ears. Never wrap eyes around the head.
            uv=skin_uv(x,z)
            if c<0:
                # Join the two blank strips above the highest painted detail.
                uv=skin_uv(100 if x>0 else -100,max(z,180*smooth(-c/.82)))
            idx=part.add(point(x,d,z),uv)
            if j:
                k=idx+1 if i+1<sides else idx-i
                part.faces.append([idx-sides,idx,k,k-sides])
    part.faces.append(tuple(range(sides)))
    part.faces.append(tuple(reversed(range(len(part.verts)-sides,len(part.verts)))))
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
    for i,v in enumerate(part.verts):
        x,d,z=(part.base+v)*1000
        z-=CHIN
        jaw=gaussian(z-39,32)*smooth((z+5)/20)
        # Change the silhouette a few mm without dragging the eye surface.
        oblique.data[i].co.x-=x*.052*jaw*gaussian(d-25,33)/1000
        oblique.data[i].co.y-=.0014*gaussian(z-44,12)*gaussian(x,23)*smooth((d-34)/40)
        rise.data[i].co.z+=.004*gaussian(z,27)
        down.data[i].co.z-=.003*gaussian(z,23)
        smile.data[i].co.z+=.0027*gaussian(abs(x)-18,9)*gaussian(z-44,10)*smooth((d-48)/24)
    return obj

def paint_eyes():
    """A shared light direction across both irises. Lower strip is a line palette."""
    h,w=512,1280
    y,x=np.mgrid[:h,:w].astype('f')
    x=x/8-80
    z=142-y/8
    sx=x-np.where(x<0,-38,38)
    dz=z-109.7
    r=np.hypot(sx/13.5,dz/14.4)
    angle=np.arctan2(dz,sx)
    rgb=np.zeros((h,w,3),'f')+[255,250,246]
    def blend(amount,color):
        rgb[:]+=np.clip(amount,0,1)[...,None]*(np.array(color)-rgb)
    def spot(dx,dy,a,b):
        return ((sx-dx)/a)**2+((dz-dy)/b)**2
    iris=r<1.
    blend((z-109)/9,[193,182,202])
    blend(iris,[34,29,59])
    blend((r<.907),[37,57,97])
    blend((r<.86)*(.53-dz/10),[5,154,170])
    blend((r<.79)*(-.1-dz/10),[97,252,224])
    blend((r<.82)*(r>.47)*(.4-dz/9)*(.17+.14*np.sin(26*angle)+.09*np.sin(41*angle)),[203,255,229])
    blend((r<.71)*(r>.58)*(-dz/12),[175,255,210])
    blend(spot(0,1,6.45,9.45)<1,[19,29,62])
    blend(spot(0,2,4.2,7.1)<1,[23,20,48])
    blend(iris*(dz-2)/7,[31,23,63])
    blend(.49*np.exp(-spot(5,6,4.8,5)),[98,186,255])
    blend(.85*np.exp(-spot(-4,-9,5,2)),[187,255,218])
    blend(iris*(spot(-8,1,2.6,1)<1)*.82,[127,172,255])
    blend(spot(5,5,2.65,2.98)<1,[255,255,254])
    blend(spot(8.55,1.3,.94,.97)<1,[255,254,248])
    blend(spot(-6.9,-7.6,1.35,1.42)<1,[255,234,161])
    blend(spot(-4.4,-9.8,.78,.74)<1,[255,255,255])
    for i,color in enumerate([[37,24,47],[109,64,75],[99,67,91],[201,116,110],[249,202,176]]):
        rgb[-80:,256*i:256*(i+1)]=color
    return Image.fromarray(np.uint8(np.clip(rgb,0,255)))

def eyes(part):
    closed=[]
    for s in [-1,1]:
        def add(x,z,end,offset,uv,bulge=0):
            x*=s
            closed.append(point(x,depth(x,end)+offset,end))
            return part.add(point(x,depth(x,z)+offset+bulge,z),uv)
        def strip(left,right):
            for a,b,c,d in zip(left,left[1:],right,right[1:]):
                part.faces.append((a,b,d,c) if s>0 else (a,c,d,b))
        def aperture(u):
            arch=sin(pi*u)**.82
            base=104.8+6.6*u
            top=base+(13.9+.6*u)*arch
            low=base-(9.2+2.9*u)*arch
            shut=base-6.7*arch
            return top,low,shut
        for i in range(37):
            u=i/36
            x=16.5+46.5*u
            top,low,shut=aperture(u)
            column=[]
            for j in range(9):
                v=j/8
                z=low*(1-v)+top*v
                column.append(add(x,z,shut,.77,(.5+s*x/160,(z-78)/64),1.9*sin(pi*u)*sin(pi*v)))
            if i:strip(previous,column)
            previous=column
        def line(fn,ink,offset=1.35,steps=36):
            for i in range(steps+1):
                x,z,width,end,endwidth=fn(i/steps)
                column=[add(x,z+t*width,end+t*endwidth,offset,((ink+.5)/5,.078)) for t in (-.5,.5)]
                if i:strip(previous,column)
                previous=column
        def upper(u):
            top,_,shut=aperture(u)
            w=.25+4.45*sin(pi*u*.73)**1.38+1.85*u**4
            return 16.5+46.5*u,top+.29*w,w,shut,3.15*sin(pi*u*.86)+.24
        def lower(u):
            _,low,shut=aperture(u)
            w=.38+1.67*u**5
            return 16.5+46.5*u,low-.12,w,shut,w*.5
        def brow(u):
            w=3.15*(1-u**2.8)*smooth(u*7)+.22
            z=132.9+3.7*sin(pi*u*.88)+2.85*u+s*.68
            return 16+47*u,z,w,z-.85,w
        def fold(t):
            u=.025+.8*t
            z=aperture(u)[0]+6+1.4*t
            w=1.10*sin(pi*t)
            return 16.5+46.5*u,z,w,z-6,w*.36
        line(lower,1,1.2)
        line(upper,0,1.55)
        line(fold,3)
        line(brow,2)
        for u,length,rise,w in [(1,7,10,6.6),(.954,6,10,3.7),(.889,4,7.9,2.4)]:
            x,z,_,end,_=upper(u)
            def wing(t):
                return (x+length*t,z+rise*t*t,w*(1-t),end+rise*.48*t*t,w*.49*(1-t))
            line(wing,0,1.61,8)
        # Lip of the lower lid, cropped under the iris to keep the line light.
        def waterline(t):
            u=.28+.45*t
            z=aperture(u)[1]-2
            return 16.5+46.5*u,z,.72*sin(pi*t),z,0
        line(waterline,3,1.18,12)
    obj=part.finish()
    obj.shape_key_add(name='Basis')
    blink=obj.shape_key_add(name='Blink')
    for i,p in enumerate(closed):
        blink.data[i].co=p-part.base
    return obj
