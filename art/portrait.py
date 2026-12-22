"""Mio, winter relay courier. Metres, Blender Z up and positive Y forward.
The portrait paint, curved head, back layers, fringe and trailing locks are separate
so that a head or a hair design can be replaced without touching the locomotion rig.
"""
import math
from math import sin,cos,pi,exp,sqrt
from pathlib import Path
from tempfile import TemporaryDirectory
import bpy
import numpy as np
from PIL import Image, ImageDraw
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

def skin():
    # Paint in millimetres in a front orthographic projection. The right half
    # supplies the closed lid and creases for the in-game blink.
    n=1024
    yy,xx=np.mgrid[:n,:n].astype('f')
    x=np.abs(xx/n-.5)*256
    z=(1-yy/n)*256-20
    def spot(u,v,w,d):
        return np.exp(-(((x-u)/w)**2+((z-v)/d)**2))
    col=np.zeros((n,n,3),'f')+[255.,232.,218.]
    col-=np.clip(((x-40)/80)**2,0,1)[:,:,None]*[3,20,11]
    col-=spot(56,81,26,14)[:,:,None]*[0,48,25]
    col-=spot(0,71,11,9)[:,:,None]*[0,35,29]
    col-=spot(0,42,18,6)[:,:,None]*[1,26,25]
    col-=spot(40,119,30,10)[:,:,None]*[9,45,41]
    col-=np.clip((z-114)/54,0,1)[:,:,None]*[5,37,28]
    base=Image.fromarray(np.uint8(col))
    atlas=Image.new('RGB',(2*n,n))
    for state in range(2):
        panel=base.copy()
        d=ImageDraw.Draw(panel)
        for s in [-1,1]:
            def pos(x,y):return round(512+s*4*x),round(944-4*y)
            def poly(points,tone):d.polygon([pos(*p) for p in points],tone)
            def line(points,tone,w=1):d.line([pos(*p) for p in points],tone,width=max(1,round(4*w)),joint='curve')
            def ellipse(x,y,w,h,tone):
                a,b=pos(x,y); d.ellipse((a-w*4,b-h*4,a+w*4,b+h*4),tone)
            ink='#251d39'
            # Fine brows with a high outer arch, reflected light on the lid.
            poly([(17,130),(21,135),(41,140),(53,140.4),(67,136.3),(49,137.8),(33,134.6)],'#624e68')
            line([(18,123),(28,127),(44,129),(56,128),(65,124)],'#cb8379',.86)
            for i in range(4):
                line([(51+i*3,79),(54+i*3,83)],'#f49391',.51)
            ellipse(48,83,.9,.65,'#fff9f2')
            if state:
                poly([(16,100),(28,96),(43,95),(60,100),(72,106),(64,99),(68,98),(53,93),(43,91),(29,92)],ink)
                continue
            outline=[(16,101),(23,111),(31,116.5),(40,119),(51,119),(62,116),(66,111),(60,99),(54,94),(44,91),(32,91),(23,94)]
            poly(outline,'#fffafa')
            poly([(16,101),(23,111),(31,116.5),(40,119),(51,119),(62,116),(66,111),(61,104),(49,110),(33,110),(24,107)],'#c7b8ce')
            # Radial caustics, amber starburst, paired corneal glints.
            cx=39.5
            ellipse(cx,105.25,14.7,15.4,ink)
            ellipse(cx,105.5,13,14.2,'#1d487a')
            ellipse(cx,103,12.3,11.8,'#198eaa')
            ellipse(cx,100,10,8.45,'#43dacc')
            for k in range(13):
                a=k*pi/14+.17
                line([(cx+8*cos(a),104-8*sin(a)),(cx+11*cos(a),104-11*sin(a))],'#92fff6',.56)
            ellipse(cx,107.3,6.8,10,'#1c2145')
            ellipse(cx,97,2.4,1,'#b6ffef')
            ellipse(cx+8,102,1.45,1.6,'#fcd76d')
            ellipse(cx-7,111,4.1,3.85,'#ffffff')
            ellipse(cx+8,98,2.1,1.8,'#ffffff')
            ellipse(cx-1,108,1.1,1.1,'#ffffff')
            poly([(15,101),(19,109),(27,117),(37,121),(48,122),(60,121),(69,118),(74,120),(67,114),(73,115),(65,109),(68,109),(60,99),(62,111),(56,115),(48,117),(38,117),(29,114),(22,109)],ink)
            poly([(51,119),(58,121),(63,125),(61,119)],ink)
            poly([(57,118),(66,121),(69,125),(67,118)],ink)
            line([(64,106),(60,98),(52,93),(44,91)],'#432b40',1.08)
            line([(49,92),(57,91.2)],'#5a3444',.85)
            line([(17,100),(22,94),(29,91.9)],'#b56362',.63)
        # Neutral half smile and a tiny highlight on the nose bridge.
        line([(-2,73),(-3,70),(.2,68.6)],'#bd7768',.9)
        ellipse(.7,75,1.55,1.5,'#fffdf4')
        poly([(-17,47),(-10,44.7),(-2,44.3),(6,44.8),(12,45.1),(17,48),(13,44.4),(6,43),(-3,42.7),(-10,43.5)],'#8d4652')
        line([(-5,39),(3,38.8)],'#fffdf4',1.1)
        ellipse(-61,84,1.06,1.15,'#6d4551')
        atlas.paste(panel,(state*n,0))
    return atlas

def locks():
    a=np.zeros((512,1024,3),'f')
    # Root, light band, shade, tips and a painted fibre highlight.
    colors=[
      ['#7878b2','#e5edff','#aab4e6','#6485c9','#fffafa'],
      ['#464687','#a6b3e7','#646eb1','#28416f','#d9f6ff'],
      ['#213258','#5a65a1','#283569','#0d254a','#b0ebff'],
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

def add_face(parent):
    head=Part('RelayHead',(0,.006,1.555),parent,painted('MioFace',skin()))
    # Height over chin, half-width, most anterior point, occiput (mm).
    rings=[(0,4,73,64),(3,16,82,42),(9,26,87,23),(18,40,91,-3),(31,55,94,-27),
           (46,67,96,-57),(60,77,95,-73),(68,82,95,-80),(73,85,96,-88),
           (78,87,97,-92),(86,90,98,-98),(96,93,98,-103),(106,95,98,-107),
           (115,96,99,-111),(127,97,101,-115),(143,98,104,-118),(159,99,103,-119),
           (178,99,98,-119),(196,95,91,-115),(214,88,81,-110),(228,80,73,-104),
           (241,68,59,-92),(255,49,40,-72),(264,22,10,-48),(265,3,-13,-20)]
    sides=80
    for j,(z,rx,f,b) in enumerate(rings):
        for i in range(sides):
            a=2*pi*i/sides
            x=sin(a)*rx
            c=cos(a)
            # Flatten the eye bed. A small projecting bridge still reads in profile.
            y=(f+b)*.5+(f-b)*.5*(c**.57 if c>=0 else c)
            if c>0:
                y+=exp(-(x/11)**2)*(11*exp(-((z-73)/6.5)**2)+6*exp(-((z-81)/19)**2))
                y-=2.8*exp(-((abs(x)-42)/21)**2-((z-108)/15)**2)
            idx=head.add((x/1000,y/1000,1.54+z/1000), ((.5+x/256)/2 if c>0 else .065,min(.99,(z+20)/256)))
            if j:
                k=idx+1 if i+1<sides else idx-i
                head.faces.append([idx-sides,idx,k,k-sides])
    head.faces.append(tuple(range(sides)))
    head.faces.append(tuple(reversed(range(len(head.verts)-sides,len(head.verts)))))
    return head.finish()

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
            uv=((color+.51+.46*cos(angle))/8, .988-.976*j/(len(points)-1))
            idx=part.add(q,uv)
            if j:
                k=idx+1 if i+1<sides else idx-i
                part.faces.append((idx-sides,k-sides,k,idx))
        if j==0:part.faces.append(tuple(reversed(range(idx-sides+1,idx+1))))
    part.faces.append(tuple(range(idx-sides+1,idx+1)))

def add_head(parent):
    head=add_face(parent)
    mat=painted('MioStrands',locks())
    hair=Part('RelayCrown',(0,0,1.70),head,mat)
    def lock(c,points,axis=(1,0,0),steps=3,sides=8):
        strand(hair,c,points,axis,steps,sides)
    # Fitted crown and fluted lobes sweeping toward a high ponytail.
    lock(1,[(0,-14,1816,6,7),(0,-14,1798,67,76),(0,-14,1762,100,108),
            (0,-11,1702,109,109),(0,-46,1630,103,80),(0,-66,1574,77,47),(0,-59,1553,50,27)],steps=3,sides=36)
    for s in (-1,1):
        for i,(a,b) in enumerate([(15,1790),(45,1777),(65,1757),(81,1736),(92,1708),(95,1670),(92,1638)]):
            dx=s*a
            lock(0 if i<4 else 1,[(s*(7+6*i),54,1790-i*3,9,8),(dx,24,b+11,27,14),
                 (dx*1.04,-51,b+4,31,15),(dx*.64,-102,1724+(b-1700)*.5,26,17),
                 (dx*.19,-134,1750,8,8)],(0,0,1) if i>=3 else (1,0,0))
        for k in (0,1):
            lock(1+k,[(s*87,46,1712,26,20),(s*(103+9*k),13-k*23,1669,33,16),
                    (s*(101+13*k),4-k*45,1589,23,13),(s*(73+61*k),-2-k*69,1531+9*k,.4,.5)],(0,1,0))
        lock(1,[(s*63,45,1773,24,22),(s*88,44,1710,33,23),
                (s*95,40,1640,24,13),(s*85,27,1595,4,3)],(0,1,0))
        # Face framing locks with a contrasting underlayer.
        lock(2,[(s*67,69,1743,26,12),(s*94,58,1657,23,16),(s*99,49,1573,16,10),
                (s*77,72,1494,1,1)])
        lock(0,[(s*44,79,1771,22,14),(s*80,90,1715,27,15),(s*94,71,1643,18,12),
                (s*97,62,1569,13,9),(s*89,73,1510+s*22,.5,.5)])
        lock(3,[(s*97,72,1651,5,3),(s*100,71,1599,6,4),(s*115,68,1558+s*16,.6,.4)])
        # In-ear receiver and gold / ice crystal pendant.
        for c,offset,r in [(2,111,23),(5,115,19),(7,118,15),(6,120,11)]:
            lock(c,[(s*(offset-6),18,1631,r,r),(s*offset,18,1631,r,r),(s*(offset+1),18,1631,r-2,r-2)],(0,1,0),1,10)
        lock(5,[(s*113,28,1612,1.8,1.8),(s*115,29,1592,1.2,1.2)],steps=1,sides=5)
        lock(6,[(s*115,29,1595,1,1),(s*117,29,1586,6,6),(s*116,29,1569,.3,.3)],steps=1,sides=5)
    # Irregular long and short bangs. Negative Y is the nape.
    lock(0,[(-17,-30,1810,15,11),(-12,33,1810,31,15),(-13,77,1790,38,16),(5,107,1745,35,15),
            (34,108,1698,19,11),(61,96,1675,.3,.3)])
    lock(0,[(-20,-26,1807,21,11),(-34,24,1807,26,13),(-44,74,1786,32,17),(-54,101,1734,30,17),
            (-65,95,1687,20,13),(-84,86,1648,.2,.2)])
    lock(0,[(-8,-12,1812,15,10),(26,34,1805,29,18),(31,68,1790,32,18),(61,96,1746,33,16),
            (76,97,1690,23,11),(91,80,1649,.4,.4)])
    lock(0,[(-20,36,1811,15,7),(-26,95,1772,26,16),(-24,115,1724,24,12),
            (-41,115,1688,13,10),(-55,101,1663,.3,.2)])
    lock(0,[(-18,62,1799,15,10),(-6,115,1744,23,11),(-1,120,1693,13,10),(-11,112,1649,.2,.2)])
    lock(0,[(-43,74,1784,15,7),(-23,116,1750,12,8),(-11,125,1703,6,4),(-16,111,1672,.3,.3)])
    lock(3,[(26,86,1774,2,2),(49,108,1745,6,4),(63,112,1716,5,4),(81,102,1681,.3,.3)])
    # Snow star hair pin in a gilt double chevron frame.
    for j in (0,1):
        lock(5,[(-74,110,1699+j*13,2,2),(-103,77,1711+j*13,2,2)],(0,0,1),1)
    center=Vector((-82,104,1712))
    for i in range(6):
        a=pi*i/3
        v=Vector((cos(a)*.72,cos(a)*.69,sin(a)))
        lock(5,[(*center,2.3,2.3),(*(center+v*12),3.6,3.6),(*(center+v*21),.3,.3)],steps=1,sides=5)
    lock(6,[(-85,105,1722,.4,.4),(-86,110,1712,8,8),(-85,107,1702,.4,.4)],steps=1,sides=6)
    # Tied bow and two flyaways.
    for s in (-1,1):
        lock(4,[(0,-139,1758,25,17),(s*50,-139,1803,30,12),(s*87,-133,1812,21,13),
                (s*62,-155,1775,17,10),(s*12,-142,1750,6,6)],(0,0,1))
        lock(5,[(s*22,-146,1780,4,2),(s*32,-156,1753,6,4),(s*29,-143,1728,4,3)])
    lock(0,[(-24,-23,1807,5,4),(-17,21,1834,5.8,4),(5,65,1843,4,2),(46,87,1814,.3,.3)])
    lock(0,[(70,12,1787,6,4),(115,-11,1773,5,4),(136,-36,1748,.3,.3)])
    hair.finish()

    # Flexible high tail. The longest locks arc away from the collar.
    tail=Part('RelayPony',(0,-.138,1.757),head,mat)
    for s in (-1,1):
        for i in range(5):
            n=i/4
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
