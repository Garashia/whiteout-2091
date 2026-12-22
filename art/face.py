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

CHIN=1542
# z, half-width, front, depth of widest point and occipital surface.
# The chin rolls into a curved jaw. The skin at the corners of the mouth
# recedes without flattening the underside of the nose or the cheekbones.
PROFILE=[
    (0,2,71,69,67),(1,7,77,67,57),(4,14.6,81.4,64,42),
    (9,24.4,83.6,60,24),(15,34.2,84.2,56,8),(21,44,84,51,-6),
    (26,51,84.2,46,-16),(33,59.5,85.7,42,-26),(41,66.4,88.6,37,-35),
    (51,73.2,90.5,34,-49),(62,78.4,91.1,31,-63),(72,81.7,92.3,29,-73),
    (85,84.8,94.1,25,-85),(98,86.8,94.7,22,-98),(108,87.6,94.5,20,-104),
    (122,89.9,96.2,17,-111),(138,92.8,101.4,14,-116),
    (156,94.4,104,9,-118),(175,95.1,99,4,-118),(195,93,91,0,-114),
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
    return tuple(coord(k) for k in range(1,5))

def depth(x,z):
    """One continuous cheek, orbital rim and nose bridge, without a nose cone."""
    x=abs(x)
    width,fore,side,_=profile(z)
    t=limit(x/width)
    # Continuous temple turn, shallow orbital socket and malar fat pad.
    q=2.22+.21*gaussian(z-103,27)-.39*gaussian(z-30,30)
    d=side+(fore-side)*max(0,1-t**q)**.55
    d+=2.55*gaussian(x-36,28)*gaussian(z-125,11)
    d-=3.45*gaussian(x-38,22)*gaussian(z-104,13)
    d+=3.45*gaussian(x-49,26)*gaussian(z-78,19)
    # Bridge, rounded tip, underside and alar wings.
    d+=gaussian(x,13)*(9.8*gaussian(z-82,21)+3.45*gaussian(z-95,25))
    d+=gaussian(x,10.8)*(6.25*gaussian(z-71.7,8.5)-1.03*gaussian(z-60,5))
    d+=gaussian(x-7.8,5.8)*2.55*gaussian(z-67.5,4.7)
    d-=gaussian(x-4.8,2.5)*1.23*gaussian(z-64,1.75)
    # Bow, vermilion border and the soft transition from the lip to the chin.
    d+=gaussian(x,17)*(3.1*gaussian(z-41.8,5.1)+2.36*gaussian(z-34.8,4.58))
    d-=gaussian(x,14)*1.03*gaussian(z-38.9,1.6)
    d-=2.85*gaussian(x-21,11)*gaussian(z-40,10)
    d-=gaussian(x,14)*1.16*gaussian(z-26.8,4.8)
    return d

def paint_skin():
    n=1536
    y,x=np.mgrid[:n,:n].astype('f')
    x=x/6-128
    z=(n-y)/6-18
    a=np.abs(x)
    rgb=np.full((n,n,3),[255,230,211],dtype='f')
    def paint(amount,color):
        rgb[:]+=np.clip(amount,0,1)[...,None]*(np.array(color,dtype='f')-rgb)
    def spot(cx,cz,w,h):
        return np.exp(-(((a-cx)/w)**2+((z-cz)/h)**2))
    # Warm side planes, cooler reflected light along the jaw. The pink
    # half-tone follows the cheekbone rather than a horizontal airbrush band.
    paint(((a-26)/74)**2*.78,(231,142,130))
    paint(spot(0,1,74,11)*.44,(255,181,160))
    paint(spot(23,57,37,45)*.53,(255,240,221))
    paint((z-106)/45,(224,137,130))
    paint(spot(55,82,25,13)*.63,(249,161,153))
    paint(spot(53,84,17,7)*.29,(255,161,165))
    paint(spot(60,69,13,8)*.46,(255,233,208))
    paint(spot(45,115,29,12)*.70,(213,113,118))
    paint(spot(42,119,18,4)*.66,(255,193,157))
    paint(spot(46,97,26,9)*.51,(242,159,147))
    paint(spot(40,89,19,2.5)*.38,(255,240,211))
    paint(spot(0,86,10,15)*.55,(255,244,225))
    paint(spot(0,69,10,7)*.21,(251,155,141))
    paint(spot(0,63,6.1,1.86)*.26,(216,117,107))
    paint(spot(0,39,22,7)*.34,(255,180,159))
    paint(spot(0,28,8.1,1.64)*.28,(211,123,104))
    paint(spot(0,16,17,8)*.6,(255,244,220))
    # Lip line thins towards the centre and curls upward at the corners.
    q=a/22
    seam=38.9+3.2*q**3.4+.38*np.sin(x*.12)+.38*np.exp(-(a/3.7)**2)
    lip=np.clip((22-a)/9,0,1)
    paint(lip*np.exp(-((z-seam-1.33)/1.76)**2)*.47,(215,116,114))
    paint(lip*np.exp(-((z-seam+2.9)/2.86)**2)*.64,(250,149,142))
    paint(lip*np.exp(-((z-seam+4.14)/1.11)**2)*.55,(255,219,194))
    lineWeight=(.21+.76*np.exp(-((a-15)/8.2)**2))
    paint(np.clip((22-a)/3,0,1)*np.exp(-((z-seam)/lineWeight)**2)*.96,(96,44,61))
    paint(spot(19.35,41.12,1.95,1.1)*.88,(126,58,69))
    paint(spot(0,64,2.72,.74)*.44,(174,87,76))
    paint(np.exp(-(((x+2.4)/2.08)**2+((z-72.6)/1.7)**2)),(255,252,236))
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
    return img

def skin_uv(x,z):
    return (.5+x/256,min(.993,(z+18)/256))

def point(x,d,z):
    return Vector((x,d,z+CHIN))*.001

def sculpt(part):
    # Densify around the mouth, lower face and orbital silhouette.
    rings=sorted(set(HEIGHT+list(range(4,135,4))+list(range(140,245,12))+list(range(26,45))+list(range(61,76,2))))
    sides=104
    for j,z in enumerate(rings):
        width,f,side,back=profile(z)
        for i in range(sides):
            a=2*pi*i/sides
            # Concentrate samples on the lips and nose. Keep the temple
            # silhouette round instead of subdividing the hidden occiput.
            a-=.36*sin(a)+.085*sin(2*a)*gaussian(z-55,41)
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
        oblique.data[i].co.x-=x*.036*jaw*gaussian(d-25,33)/1000
        oblique.data[i].co.y-=.0014*gaussian(z-44,12)*gaussian(x,23)*smooth((d-34)/40)
        rise.data[i].co.z+=.004*gaussian(z,27)
        down.data[i].co.z-=.003*gaussian(z,23)
        smile.data[i].co.z+=.0027*gaussian(abs(x)-20,9)*gaussian(z-40,10)*smooth((d-48)/24)
    return obj

def paint_eyes():
    """Teal iris, dark limbal ring and a crescent of reflected winter light."""
    h,w=512,1280
    y,x=np.mgrid[:h,:w].astype('f')
    x=x/8-80
    z=142-y/8
    sx=x-np.where(x<0,-37.35,37.35)
    dz=z-104.
    r=np.hypot(sx/13.54,dz/14.58)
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
    blend((r<.73)*(r>.62)*(-dz/10),[236,255,191])
    blend((r<.59)*(r>.48)*.62,[9,111,156])
    blend(spot(0,.95,6.2,9.3)<1,[19,36,69])
    blend(spot(0,1.8,4.85,7.5)<1,[25,20,52])
    blend(iris*(dz-.6)/7,[37,25,66])
    blend(iris*np.exp(-spot(-7,4.5,5.8,4.6))*.63,[90,179,248])
    blend(iris*np.exp(-spot(2,8,8,3))*.45,[160,95,220])
    blend(iris*np.exp(-spot(4,-8.6,6,2.5))*.6,[182,255,186])
    blend(iris*(spot(8,-2,3.54,1.25)<1)*.78,[96,203,255])
    blend(spot(-5.65,4.26,2.93,2.94)<1,[255,255,255])
    blend(spot(-10,1,1.02,1.04)<1,[255,254,248])
    blend(spot(7.3,-6.08,1.28,1.4)<1,[255,247,191])
    blend(spot(5.3,-8.4,.72,.73)<1,[255,255,248])
    for i,color in enumerate([[38,21,46],[123,57,73],[84,52,81],[191,104,99],[253,196,163]]):
        rgb[-80:,256*i:256*(i+1)]=color
    return Image.fromarray(np.uint8(np.clip(rgb,0,255)))

def eyes(part):
    closed=[]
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
            arch=sin(pi*u)**.78
            base=100.6+6.26*u
            top=base+13.61*arch*(1-.215*u)+.59*sin(pi*u*2)
            low=base-(9.35+3.6*u)*arch
            shut=base-5.35*arch
            return top,low,shut
        def eyeX(u):
            return 14.7+49.2*u
        for i in range(49):
            u=i/48
            x=eyeX(u)
            top,low,shut=aperture(u)
            column=[]
            for j in range(13):
                v=j/12
                z=low*(1-v)+top*v
                column.append(add(x,z,shut,.77,(.5+s*x/160,(z-78)/64),3.3*sin(pi*u)*sin(pi*v)))
            if i:strip(previous,column)
            previous=column
        def line(fn,ink,offset=1.35,steps=42):
            for i in range(steps+1):
                x,z,width,end,endwidth=fn(i/steps)
                column=[add(x,z+t*width,end+t*endwidth,offset,((ink+.5)/5,.078)) for t in (-.5,.5)]
                if i:strip(previous,column)
                previous=column
        def upper(u):
            top,_,shut=aperture(u)
            w=.25+4.44*sin(pi*u*.69)**1.18+2.4*u**5
            return eyeX(u),top+.345*w,w,shut,3.26*sin(pi*u*.86)+.26
        def lower(u):
            _,low,shut=aperture(u)
            w=.19+.54*(1-u)**8+.96*u**3+1.42*u**10
            return eyeX(u),low-.12,w,shut,w*.48
        def brow(u):
            w=3.73*(1-u**2.64)*smooth(u*7)+.29
            z=126.7+5.85*sin(pi*u*.94)+2.85*u+s*.74
            return 15+49*u,z,w,z-.84,w
        def fold(t):
            u=.046+.815*t
            z=aperture(u)[0]+5.85+2.45*t
            w=1.06*sin(pi*t)**.54
            return eyeX(u),z,w,z-5,w*.23
        line(lower,1,1.2)
        line(upper,0,1.65)
        line(fold,3)
        line(brow,2)
        # Contour sweeps out into three tapered points. Separate the lower
        # lashes from their warm waterline so the bottom does not read as ink.
        for u,length,rise,w in [(1,8.4,5.8,7.37),(.955,6.28,8.27,3.55),(.899,4.24,7.32,2.62)]:
            x,z,_,end,_=upper(u)
            def wing(t):
                return (x+length*t,z+rise*t*t,w*(1-t),end+rise*.43*t*t,w*.48*(1-t))
            line(wing,0,1.72,10)
        for u in [.849,.905,.955]:
            x,z,_,end,_=lower(u)
            def lash(t):
                return x+2.65*t,z-2*t,1.18*(1-t),end-t,0
            line(lash,1,1.5,6)
        def waterline(t):
            u=.27+.49*t
            z=aperture(u)[1]-1.6
            return eyeX(u),z,.76*sin(pi*t),z,0
        line(waterline,3,1.18,16)
    obj=part.finish()
    obj.shape_key_add(name='Basis')
    blink=obj.shape_key_add(name='Blink')
    for i,p in enumerate(closed):
        blink.data[i].co=p-part.base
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
