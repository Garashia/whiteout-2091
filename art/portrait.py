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
from face import sculpt, eyes, paint_skin, paint_eyes, fringe_occlusion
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
            # Soft lacquer, a broken reflection across the crown and a finer
            # secondary reflection on the lower strands. Keep the edges cool.
            v=t+.006*np.sin(u*16)+.003*np.cos(u*34)
            c=mix(root,top,np.minimum(1,v/.21))
            c=mix(c,mid,(v-.24)*3.35)
            c=mix(c,end,(v-.54)*2.12)
            volume=np.sin(np.pi*u)**.8
            c=mix(c,end,.33*(1-volume)**1.25)
            c=mix(c,glint,.21*np.exp(-((u-.36+.047*np.sin(t*6))/.16)**2))
            line=.227+.029*np.sin(7*u)+.015*np.cos(u*18)
            c=mix(c,glint,.28*np.exp(-((v-line)/.064)**2)*volume)
            c=mix(c,glint,.64*((v>line-.011)&(v<line+.014+.014*np.cos(44*u)))*volume)
            c=mix(c,glint,.30*np.exp(-((v-.62-u*.063)/.031)**2)*volume)
            # Widely separated broken strokes and flyaway wisps of reflected light.
            for j in range(1,10):
                f=u-j*.094-.030*np.sin(t*6+j*5)
                strength=.1+.17*np.sin(t*7+j*3.1)**2
                c=mix(c,glint,strength*np.exp(-(f/.012)**2))
                c=mix(c,end,.11*np.exp(-((f+.013)/.010)**2))
            c=mix(c,glint,.39*np.exp(-((u-.70-.06*np.sin(t*5))/.018)**2)*np.sin(pi*t))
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

def crown(a,t,lift=0):
    """Angle around the head and fraction of the path to the tie. Millimetres."""
    tilt=.465
    edge=.99+.07*cos(a)+.055*cos(2*a)
    b=edge+(pi-.02-edge)*t
    phase=14*a
    a+=.17*sin(2*pi*t-.55)*sin(a)+.04*sin(3*a)*sin(b)
    x=sin(b)*sin(a)
    z=sin(b)*cos(a)
    y=cos(b)*cos(tilt)+z*sin(tilt)
    z=z*cos(tilt)-cos(b)*sin(tilt)
    swell=sin(b)*(.64*cos(phase*2)+1.95*cos(phase)+1.68*cos(3*a+.7))
    swell+=lift-5*max(0,1-t*14)
    return Vector((x*(114+swell),-11+y*(123+swell),1686+z*(132+swell)))

def swept_cap(part):
    """One continuous fluted surface. The root rolls beneath the hairline."""
    cols,rows=112,18
    for j in range(rows+1):
        for k in range(cols):
            a=2*pi*k/cols
            p=crown(a,j/rows)*.001
            # Keep the UV along each flute continuous at the rear seam.
            idx=part.add(p,hair_uv(p,.70*sin(7*a),1))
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
        lock(0,[(s*63,38,1751,9,7),(s*80,40,1710,18,13),
                (s*89,33,1650,13,9),(s*91,33,1608,1,1)],(0,1,0))
        lock(0,[(s*97,-25,1687,9,5),(s*102,-48,1634,15,8),
                (s*88,-69,1581,11,7),(s*78,-97,1545,6,3),(s*82,-112,1537,.3,.3)],(0,1,0))
        lock(0,[(s*86,-17,1699,7,6),(s*102,-26,1637,16,7),(s*89,-17,1586,13,9),
                (s*66,-30,1531,.3,.3)],(0,1,0))
        lock(0,[(s*93,-38,1680,6,4),(s*100,-59,1618,11,7),(s*83,-75,1584,9,7),
                (s*74,-72,1556,4,2),(s*76,-67,1545,.3,.3)])
        lock(1,[(s*97,-14,1660,4,3),(s*106,-19,1628,5,4),(s*98,-26,1580,4,3),
                (s*103,-33,1557,.3,.3)],(0,1,0))
        # The two temple sections curve behind the jaw, with one long tapered
        # lock swinging over the collar. Open a narrow window for the earring.
        lock(2,[(s*62,60,1755,13,8),(s*83,64,1703,26,14),(s*99,36,1639,16,10),
                (s*96,40,1568,15,8),(s*77,57,1517,6,4),(s*73,68,1495+s*6,.3,.3)],(0,1,0))
        lock(0,[(s*36,30,1787,13,6),(s*68,78,1752,23,13),(s*89,71,1693,21,12),
                (s*102,41,1637,12,9),(s*94,45,1592,13,8),(s*81,72,1544+s*9,6,4),
                (s*86,80,1527+s*9,.3,.3)],(0,1,0))
        lock(1,[(s*83,51,1711,9,5),(s*103,48,1672,11,7),(s*111,37,1621,11,6),
                (s*113,36,1596,6,4),(s*124,39,1581+s*10,.3,.3)],(0,1,0))
        lock(3,[(s*92,69,1683,2,1),(s*107,55,1658,5,3),(s*109,49,1621,4,3),
                (s*112,50,1597,2,1),(s*123,48,1587+s*6,.3,.3)],(0,1,0),sides=6)
        lock(0,[(s*82,73,1680,3,2),(s*92,56,1644,3.2,1.9),(s*86,52,1611,2,1.5),
                (s*76,61,1587,.4,.3)],sides=6)
        lock(1,[(s*101,46,1634,3,2),(s*108,49,1589,4,2),(s*93,62,1541,3,1.5),
                (s*93,73,1517,.4,.3)],sides=6)
        # In-ear receiver, gold setting and ice crystal pendant.
        for c,offset,r in [(2,102,12),(5,105,10),(7,107,8),(6,109,6)]:
            lock(c,[(s*(offset-6),9,1631,r,r),(s*offset,9,1631,r,r),(s*(offset+1),9,1631,r-1,r-1)],(0,1,0),1,12)
        lock(5,[(s*103,13,1614,2,2),(s*108,14,1592,1.2,1.2)],steps=1,sides=5)
        lock(6,[(s*108,14,1595,1,1),(s*109,14,1586,6,6),(s*109,14,1569,.3,.3)],steps=1,sides=5)
    # Part over her left eye. The underlayers grow from inside the crown.
    # Each sweep rolls out from the part and bends back in towards the temple.
    lock(1,[(-11,-5,1797,11,9),(27,34,1802,33,17),(47,76,1779,34,19),
            (68,91,1741,30,17),(86,75,1697,23,13),(88,46,1643,.3,.3)])
    lock(0,[(-19,-19,1796,12,8),(-41,30,1802,28,16),(-60,75,1771,31,15),
            (-65,94,1729,29,17),(-71,88,1689,16,11),(-85,56,1655,.3,.3)])
    # Soft, high-volume forelock. A gentle reverse curl lifts the end.
    lock(0,[(-36,-18,1798,10,8),(-23,25,1810,23,14),(-6,77,1797,31,18),
            (11,110,1761,32,18),(35,118,1728,25,15),(62,99,1702,13,9),
            (71,82,1674,.3,.3)],steps=4,sides=10)
    lock(0,[(-13,3,1800,7,5),(-38,45,1809,18,14),(-42,90,1780,25,14),
            (-36,116,1740,20,14),(-44,113,1709,14,8),(-65,88,1685,.3,.3)],steps=4)
    lock(1,[(-1,38,1797,12,7),(-13,94,1772,24,13),(-15,112,1733,19,13),
            (-8,114,1694,12,9),(11,104,1663,.3,.3)])
    lock(0,[(-30,57,1796,7,4),(-25,96,1778,11,8),(-14,123,1741,13,8),
            (3,129,1712,12,6),(28,116,1697,5,3),(44,105,1684,.3,.3)],steps=4)
    lock(0,[(-34,77,1782,4,3),(-24,113,1751,9,6),(-23,124,1720,8,5),
            (-34,113,1693,4,2),(-35,106,1683,.3,.3)])
    lock(0,[(8,58,1791,10,6),(38,91,1761,17,9),(62,100,1731,16,9),
            (81,88,1699,11,6),(86,70,1674,5,3),(82,56,1650,.3,.3)])
    # Sky blue inlay, and a finer set of split ends crossing the brow.
    lock(3,[(26,99,1767,1,1),(44,120,1740,4,3),(62,111,1716,4,2),
            (77,94,1696,.3,.3)],sides=6)
    lock(0,[(-11,104,1769,2,2),(-2,130,1740,4,2),(19,132,1717,3,1.9),
            (46,114,1702,2,1),(57,104,1689,.3,.3)],sides=6)
    lock(0,[(-36,107,1748,2,1),(-49,122,1723,6,3),(-55,114,1692,4,2),
            (-73,73,1666,.3,.3)],sides=6)
    lock(1,[(-22,115,1731,2,1),(-18,125,1710,4,2),(-17,117,1686,2,1),
            (-24,111,1670,.3,.3)],sides=6)
    lock(0,[(49,97,1740,5,3),(69,111,1719,5,3),(77,100,1690,3,2),
            (67,89,1668,.3,.3)],sides=6)
    for s in (-1,1):
        # The main form carries the volume. Fine offsets follow the pull of
        # the comb, with the ends turning towards the high tie.
        def swept(points,layer=0):
            guide=[(*crown(s*a,t,h),w,d) for a,t,h,w,d in points]
            lock(layer,guide,(0,0,1),steps=3,sides=6)
        swept([(.65,.02,-6,3,2),(.77,.20,1,6,3),(.79,.43,1,7,3),
               (.74,.63,3,4,2),(.86,.90,-2,.3,.3)])
        swept([(1.1,.03,-7,4,2),(1.13,.18,-2,11,5),(1.16,.38,0,9,4),
               (1.07,.56,2,5,3),(.93,.75,3,.3,.3)])
        swept([(1.4,.07,-5,3,2),(1.36,.26,-1,7,3),(1.28,.44,3,4,2),
               (1.25,.56,4,2,1),(1.15,.67,5,.3,.3)],1)
        swept([(1.52,.03,-4,4,2),(1.53,.18,-1,9,5),(1.57,.42,-2,12,5),
               (1.48,.61,1,6,2),(1.29,.77,-2,.3,.3)])
        swept([(1.74,.04,-5,3,2),(1.75,.21,1,4,2),(1.71,.37,1,5,2),
               (1.61,.57,1,.3,.3)],1)
        swept([(1.9,.13,-6,2,1),(1.95,.30,1,4,1.5),(1.92,.51,2,3,2),
               (1.7,.68,-1,.3,.3)])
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
    fringe_occlusion(hair,head)

    # Flexible 2-link high ponytail (RelayPony -> RelayPonyTip) so hair waves from root to tip!
    tail=Part('RelayPony',(0,-.138,1.757),head,mat)
    tip=Part('RelayPonyTip',(0,-.236,1.508),None,mat)
    for s in (-1,1):
        # Upper arc on RelayPony (root tie z=1757 down to mid-tail z=1490)
        strand(tail,0,[(s*4,-153,1752,8,7),(s*17,-216,1746,17,14),
                       (s*31,-260,1655,16,11),(s*48,-258,1506,13,9)])
        strand(tail,0,[(s*13,-166,1758,4,4),(s*37,-226,1731,7,7),
                       (s*64,-245,1654,8,6),(s*81,-242,1577,6,5),
                       (s*68,-250,1473,.3,.3)])
        strand(tail,1,[(s*25,-139,1754,12,14),(s*87,-184,1716,15,10),
                       (s*137,-198,1566,8,5),(s*167,-194,1540,1,1)])
        # Lower flowing locks on RelayPonyTip (overlapping cleanly from z=1530 down to tips z=1152..1412)
        strand(tip,0,[(s*44,-256,1532,12,8),(s*52,-256,1492,14,9),
                      (s*49+21,-243,1388,12,7),(s*24+48,-268,1219+s*31,.3,.3)])
        for i in range(5):
            c=(0,1,0,2,3)[i]
            strand(tail,c,[(s*9,-139,1757,16,18),
                           (s*(11+15*i),-196+13*i,1766-18*i,27,26),
                           (s*(27+17*i),-242+18*i,1667-22*i,35-2*i,22),
                           (s*(27+16*i),-240+10*i,1504-10*i,27-2*i,18)])
            strand(tip,c,[(s*(26+16*i),-238+10*i,1534-10*i,25-2*i,16),
                          (s*(36+15*i)+10,-228+4*i,1456+6*i,28-2*i,18),
                          (s*(46+15*i)+23,-215-7*i,1378+22*i,26-2*i,15),
                          (s*(24+29*i)+43,-255,1152+65*i+23*s,.3,.3)])
    pony_obj=tail.finish()
    tip.obj.parent=pony_obj
    bpy.context.view_layer.update()
    tip.obj.location=tip.base-pony_obj.matrix_world.translation
    tip.finish()
    return head
