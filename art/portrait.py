"""Mio, winter relay courier. Metres, Blender Z up and positive Y forward.
The portrait paint, curved head, back layers, fringe and trailing locks are separate
so that a head or a hair design can be replaced without touching the locomotion rig.
"""
from math import sin,cos,pi
from pathlib import Path
from tempfile import TemporaryDirectory
import bpy
import numpy as np
from PIL import Image
from face import sculpt, eyes, paint_skin, paint_eyes
from mathutils import Vector


def painted(name, image):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    m.use_backface_culling=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.79
    tex=m.node_tree.nodes.new('ShaderNodeTexImage')
    with TemporaryDirectory() as tmp:
        file=Path(tmp)/(name+'.png')
        image.save(file)
        tex.image=bpy.data.images.load(str(file))
        tex.image.pack()
        tex.image.filepath='//'+file.name
    m.node_tree.links.new(tex.outputs[0], shader.inputs['Base Color'])
    return m

def locks():
    a=np.zeros((512,1024,3),'f')
    # Root, light band, shade, tips and a painted fibre highlight.
    colors=[
      ['#99a1d8','#d1d9fb','#96a4dc','#405699','#fffafa'],
      ['#8c9bd6','#ccd6fb','#8798d6','#364283','#d9f6ff'],
      ['#6576bc','#a9beeb','#626fb2','#242f67','#b0ebff'],
      ['#576bc0','#b2ffff','#31bef0','#1373ba','#ebffff'],
      ['#923048','#ff7972','#dd244e','#751e45','#ffc389'],
      ['#81482b','#ffde7d','#ffbe43','#ca592b','#fffde1'],
      ['#184d65','#88ffff','#1fdfea','#2173b9','#ffffff'],
      ['#542746','#1d1837','#322645','#100f27','#5b5869']]
    for i,row in enumerate(colors):
        root,top,mid,end,glint=[np.array(list(bytes.fromhex(c[1:])),dtype='f') for c in row]
        y,x=np.mgrid[:512,:128].astype('f')
        u=x/128
        t=y/512
        def mix(a,b,f):
            k=np.clip(f,0,1)[:,:,None]
            return (1-k)*a+k*b
        v=t+.019*np.sin(u*9)+.02*u
        c=mix(root,top,v*3.6)
        c=mix(c,mid,(v-.38)*3.6)
        c=mix(c,end,(v-.64)*2.82)
        c=mix(c,glint,np.where((v>.255)&(v<.337+.02*np.sin(u*25))&(u>.17)&(u<.81),.65,0))
        c=mix(c,glint,.28*np.exp(-((u-.24)/.029)**2)+.16*np.exp(-((u-.75)/.018)**2))
        c=mix(c,root,np.maximum(.2-u,u-.74)*1.76)
        if i<4:
            # Adjacent locks share a broad violet-to-ice gradient. Fine fibres
            # and a narrower glint run along the local comb direction.
            v=t+.009*np.sin(u*14)+.006*np.cos(u*23)
            c=mix(root,top,np.minimum(1,v/.19))
            c=mix(c,mid,(v-.245)*3.10)
            c=mix(c,end,(v-.57)*2.4)
            c=mix(c,glint,.4*np.exp(-((v-.23)/.050)**2))
            c=mix(c,glint,.46*((v>.209)&(v<.248+.016*np.sin(29*u))&(u>.14)&(u<.9)))
            c=mix(c,root,.25*np.exp(-((u-.045)/.15)**2)+.23*np.exp(-((u-.965)/.15)**2))
            c=mix(c,glint,.25*np.exp(-((u-.32)/.038)**2)*np.sin(pi*v))
            # Tapered streaks break up the wide ribbons without adding geometry.
            for j in range(1,10):
                f=u-j*.1-.021*np.sin(v*5+j)
                c=mix(c,glint,.24*np.exp(-(f/.009)**2)*np.sin(pi*t))
                c=mix(c,root,.16*np.exp(-((f-.017)/.013)**2))
        a[:,128*i:128*i+128,:]=c
    return Image.fromarray(np.uint8(a))

class Part:
    def __init__(self,name,center,parent,material):
        self.base=Vector(center)
        self.obj=bpy.data.objects.new(name,bpy.data.meshes.new(name))
        bpy.context.collection.objects.link(self.obj)
        self.obj.parent=parent
        bpy.context.view_layer.update()
        self.obj.location=self.base-(parent.matrix_world.translation if parent else Vector((0,0,0)))
        self.verts=[];self.faces=[];self.uvs=[];self.material=material
    def add(self,p,uv):
        self.verts.append(Vector(p)-self.base)
        self.uvs.append(uv)
        return len(self.verts)-1
    def finish(self):
        m=self.obj.data
        m.from_pydata(self.verts,[],self.faces)
        uv=m.uv_layers.new()
        for loop in m.loops:uv.data[loop.index].uv=self.uvs[loop.vertex_index]
        for p in m.polygons:p.use_smooth=True
        m.materials.append(self.material)
        m.update()
        return self.obj

def hair_uv(position, u, layer, tail=False):
    """Sample a common colour field across the crown, fringe and side locks."""
    x,y,z=position*1000
    if tail:
        t=(1880-z)/830
    else:
        # Tilt the specular ribbon over the temples, towards the tie at the back.
        t=(1840-z-.115*y+.00085*x*x+3.1*sin(x*.09+y*.044))/314
    return ((layer+.5+.455*u)/8, .986-.972*min(1,max(0,t)))

def swept_cap(part):
    """A single fluted surface from the hairline to the tie, in millimetres."""
    # Rotated ellipsoid. Longitude follows the pull of the tied hair.
    tilt=.475
    cols,rows=112,17
    for j in range(rows+1):
        t=j/rows
        for k in range(cols):
            a=2*pi*k/cols
            edge=1.21+.095*cos(a)+.068*cos(2*a)
            b=edge+(pi-.02-edge)*t
            a+=.18*sin(2*pi*t-.55)*sin(a)+.033*sin(3*a)*sin(b)
            x=sin(b)*sin(a)
            z=sin(b)*cos(a)
            y=cos(b)*cos(tilt)+z*sin(tilt)
            z=z*cos(tilt)-cos(b)*sin(tilt)
            phase=2*pi*14*k/cols+.41*sin(3*a+t*4)+.26*sin(5*a)
            swell=sin(b)*(3.7*cos(phase)+1.65*cos(2*phase+.63))
            p=Vector((x*(113+swell),-11+y*(123+swell),1690+z*(131+swell)))*.001
            idx=part.add(p,hair_uv(p,sin(.5*phase),0))
            if j:
                nxt=idx+1 if k<cols-1 else idx-k
                part.faces.append((idx-cols,idx,nxt,nxt-cols))
    part.faces.append(tuple(reversed(range(idx-cols+1,idx+1))))

def strand(part, color, nodes, axis=(1,0,0), steps=3, sides=8):
    """Cubic guide with width and depth radii, transported frame, root-to-tip UV."""
    count=len(nodes)-1
    points=[]
    for k in range(steps*count+1):
        i=min(k//steps,count-1)
        t=k/steps-i
        a,b,c,d=[nodes[max(0,min(count,i+x))] for x in (-1,0,1,2)]
        coords=[b[j]+.5*t*((c[j]-a[j])+t*((2*a[j]-5*b[j]+4*c[j]-d[j])+t*(3*b[j]-3*c[j]+d[j]-a[j]))) for j in range(5)]
        points.append((Vector(coords[:3]),max(coords[3],.35),max(coords[4],.3)))
    right=Vector(axis)
    for j,(p,r,w) in enumerate(points):
        tangent=(points[min(j+1,len(points)-1)][0]-points[max(0,j-1)][0]).normalized()
        if abs(right.normalized().dot(tangent))>.994:right=tangent.orthogonal()
        normal=tangent.cross(right).normalized()
        right=normal.cross(tangent).normalized()
        for i in range(sides):
            angle=2*pi*i/sides
            q=(p+cos(angle)*r*right+sin(angle)*w*normal)/1000
            uv=(hair_uv(q,cos(angle),color,part.obj.name=='RelayPony') if color<4
                else ((color+.51+.46*cos(angle))/8, .988-.976*j/(len(points)-1)))
            idx=part.add(q,uv)
            if j:
                k=idx+1 if i+1<sides else idx-i
                part.faces.append((idx-sides,k-sides,k,idx))
        if j==0:part.faces.append(tuple(reversed(range(idx-sides+1,idx+1))))
    part.faces.append(tuple(range(idx-sides+1,idx+1)))

def add_head(parent):
    pivot=(0,.006,1.555)
    head=sculpt(Part('RelayHead',pivot,parent,painted('MioFace',paint_skin())))
    eyes(Part('RelayEyes',pivot,head,painted('MioEyes',paint_eyes())))
    mat=painted('MioStrands',locks())
    hair=Part('RelayCrown',(0,0,1.70),head,mat)
    def lock(c,points,axis=(1,0,0),steps=3,sides=8):
        strand(hair,c,points,axis,steps,sides)
    swept_cap(hair)
    for s in (-1,1):
        # The lower locks start inside the volume before separating near the nape.
        lock(0,[(s*63,38,1751,9,7),(s*86,37,1710,23,18),
                (s*96,34,1650,14,11),(s*91,33,1608,1,1)],(0,1,0))
        lock(0,[(s*97,-25,1687,9,5),(s*102,-48,1634,15,8),
                (s*88,-69,1581,11,7),(s*78,-97,1545,6,3),(s*82,-112,1537,.3,.3)],(0,1,0))
        lock(0,[(s*86,-17,1699,7,6),(s*102,-26,1637,16,7),(s*89,-17,1586,13,9),
                (s*66,-30,1531,.3,.3)],(0,1,0))
        lock(0,[(s*93,-38,1680,6,4),(s*100,-59,1618,11,7),(s*83,-75,1584,9,7),
                (s*74,-72,1556,4,2),(s*76,-67,1545,.3,.3)])
        lock(1,[(s*97,-14,1660,4,3),(s*106,-19,1628,5,4),(s*98,-26,1580,4,3),
                (s*103,-33,1557,.3,.3)],(0,1,0))
        # Tuck the locks behind the cheekbone to leave the orbital rim visible.
        lock(2,[(s*67,62,1743,23,12),(s*92,47,1657,15,9),(s*95,37,1573,14,8),
                (s*77,56,1494,1,1)])
        lock(0,[(s*38,60,1771,15,12),(s*80,75,1715,23,14),(s*94,48,1643,15,10),
                (s*89,42,1569,11,8),(s*75,46,1522+s*23,.5,.5)])
        lock(3,[(s*98,53,1651,4,3),(s*104,50,1599,5,3),(s*111,62,1558+s*16,.6,.4)])
        # In-ear receiver, gold setting and ice crystal pendant.
        for c,offset,r in [(2,102,12),(5,105,10),(7,107,8),(6,109,6)]:
            lock(c,[(s*(offset-6),9,1631,r,r),(s*offset,9,1631,r,r),(s*(offset+1),9,1631,r-1,r-1)],(0,1,0),1,12)
        lock(5,[(s*103,13,1614,2,2),(s*108,14,1592,1.2,1.2)],steps=1,sides=5)
        lock(6,[(s*108,14,1595,1,1),(s*109,14,1586,6,6),(s*109,14,1569,.3,.3)],steps=1,sides=5)
    # An asymmetric part with a loose strand. Leave both brows readable.
    lock(0,[(-26,-30,1810,15,11),(-21,33,1810,32,15),(-12,77,1790,38,16),(5,106,1745,31,15),
            (24,112,1706,17,11),(55,100,1673,.3,.3)])
    lock(0,[(-21,-26,1807,21,11),(-34,24,1807,26,13),(-47,74,1786,32,17),(-54,101,1734,28,17),
            (-67,89,1692,13,11),(-84,68,1659,.2,.2)])
    lock(0,[(-8,-12,1812,15,10),(26,34,1805,29,18),(31,68,1790,32,18),(61,96,1746,33,16),
            (76,89,1702,20,11),(89,60,1659,.4,.4)])
    lock(0,[(-20,36,1811,15,7),(-29,95,1772,23,16),(-31,115,1736,19,12),
            (-39,110,1705,17,9),(-69,92,1670,.3,.2)])
    lock(0,[(-23,62,1799,15,10),(-15,115,1744,16,10),(-5,120,1698,13,8),(9,110,1658,.2,.2)])
    lock(0,[(-43,74,1784,15,7),(-30,116,1750,11,8),(-16,125,1713,6,5),(-28,111,1671,.3,.3)])
    lock(3,[(26,86,1774,2,2),(49,108,1745,5,4),(63,112,1716,4,3),(82,93,1685,.3,.3)])
    lock(0,[(12,74,1792,8,7),(30,107,1742,13,10),(54,112,1708,9,6),(73,94,1656,.4,.3)])
    lock(0,[(-34,65,1792,10,4),(-54,109,1746,9,7),(-70,98,1688,6,3),(-78,74,1646,.3,.3)])
    lock(0,[(-14,103,1760,4,4),(4,124,1714,6,4),(17,121,1692,3,3),(40,107,1678,.3,.3)])
    for s in (-1,1):
        lock(0,[(s*65,81,1748,14,7),(s*80,84,1705,10,6),(s*87,70,1656,7,4),
                (s*78,60,1615,3,2),(s*80,51,1588,.3,.3)])
        lock(0,[(s*66,36,1740,6,4),(s*93,45,1702,9,5),(s*103,34,1656,6,4),
                (s*101,32,1625,3,2),(s*108,22,1605,.3,.3)])
        # Narrow flyaways trace the sweep into the tie.
        lock(0,[(s*60,49,1758,5,3),(s*81,34,1765,8,4),(s*96,-20,1759,8,4),
                (s*76,-91,1760,6,3),(s*15,-130,1754,.4,.3)],(0,0,1))
        lock(0,[(s*76,48,1707,5,4),(s*102,25,1715,7,4),(s*112,-21,1703,7,4),
                (s*94,-81,1706,5,3),(s*43,-118,1737,.4,.3)],(0,0,1))
        lock(0,[(s*89,42,1685,3,2),(s*111,11,1683,4,3),(s*115,-26,1680,4,2.7),
                (s*101,-76,1692,3,2),(s*56,-108,1723,.4,.3)],(0,0,1))
    # Snow star hair pin in a gilt double chevron frame.
    for j in (0,1):
        lock(5,[(-74,110,1699+j*13,2,2),(-103,77,1711+j*13,2,2)],(0,0,1),1)
    center=Vector((-82,104,1712))
    for i in range(6):
        a=pi*i/3
        v=Vector((cos(a)*.72,cos(a)*.69,sin(a)))
        lock(5,[(*center,2.3,2.3),(*(center+v*12),3.6,3.6),(*(center+v*21),.3,.3)],steps=1,sides=5)
    lock(6,[(-85,105,1722,.4,.4),(-86,110,1712,8,8),(-85,107,1702,.4,.4)],steps=1,sides=6)
    # Bow at the tie and two flyaways.
    for s in (-1,1):
        lock(4,[(0,-139,1758,25,17),(s*50,-139,1803,30,12),(s*87,-133,1812,21,13),
                (s*62,-155,1775,17,10),(s*12,-142,1750,6,6)],(0,0,1))
        lock(5,[(s*22,-146,1780,4,2),(s*32,-156,1753,6,4),(s*29,-143,1728,4,3)])
    lock(0,[(-19,-5,1804,4,3),(-12,18,1832,4,3),(8,44,1844,3.4,2),(35,59,1839,2,1.5),(55,64,1820,.3,.3)],steps=5)
    lock(0,[(50,41,1768,4,3),(75,36,1787,2.5,1.5),(94,-11,1786,1.8,1.1),(101,-50,1765,.3,.3)])
    hair.finish()

    # Flexible high tail. The longest locks arc away from the collar.
    tail=Part('RelayPony',(0,-.138,1.757),head,mat)
    for s in (-1,1):
        # Alternate broad and narrow sections over the back of the ponytail.
        strand(tail,0,[(s*4,-153,1752,8,7),(s*17,-216,1746,17,14),
                    (s*31,-263,1655,16,11),(s*54,-263,1510,15,10),
                    (s*49+21,-243,1388,12,7),(s*24+48,-268,1219+s*31,.3,.3)])
        strand(tail,0,[(s*13,-166,1758,4,4),(s*37,-226,1731,7,7),
                    (s*64,-245,1654,8,6),(s*81,-242,1577,6,5),
                    (s*68,-250,1473,.3,.3)])
        for i in range(5):
            c=(0,1,0,2,3)[i]
            pos=[(s*9,-139,1757,16,18),
                 (s*(11+15*i),-196+13*i,1766-18*i,27,26),
                 (s*(27+17*i),-242+18*i,1667-22*i,35-2*i,22),
                 (s*(27+16*i),-242+10*i,1520-14*i,31-2*i,21),
                 (s*(46+15*i)+23,-215-7*i,1378+22*i,27-2*i,16),
                 (s*(24+29*i)+43,-255,1152+65*i+23*s,.3,.3)]
            strand(tail,c,pos)
        strand(tail,1,[(s*25,-139,1754,12,14),(s*87,-184,1716,15,10),
               (s*137,-198,1566,8,5),(s*167,-194,1540,1,1)])
    tail.finish()
    return head
