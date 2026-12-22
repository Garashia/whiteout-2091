"""Build the reversible A17 streetcar in metres with +X as lead end.
Run python3 art/tram_texture.py /tmp/s06.jpg
then blender -b -t 2 -P art/tram.py -- /tmp/s06.jpg [output.blend].
"""
import sys
from math import pi, sin, cos
from pathlib import Path
import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--")+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
atlas = bpy.data.images.load(str(Path(args[0]).resolve()))
atlas.pack()
materials = []
def material(name, metallic, roughness, strength, color=None):
    m = bpy.data.materials.new(name)
    materials.append(m)
    m.use_nodes = True
    m.use_backface_culling = True
    tree = m.node_tree
    bs = tree.nodes.get("Principled BSDF")
    bs.inputs["Metallic"].default_value = metallic
    bs.inputs["Roughness"].default_value = roughness
    bs.inputs["Emission Strength"].default_value = strength
    if color:
        bs.inputs["Base Color"].default_value = (0.01, 0.02, 0.03, 1)
        bs.inputs["Emission Color"].default_value = (*color, 1)
    else:
        n = tree.nodes.new("ShaderNodeTexImage")
        n.location = (-400,200)
        n.image = atlas
        for attribute in ["Base Color","Emission Color"]:
            tree.links.new(n.outputs["Color"], bs.inputs[attribute])

material("A17 · Powder coat",.24,.41,.16)
material("A17 · Cabin",.15,.2,.91)
material("RouteLight",.15,.19,1.45,(.05,.92,1))
material("A17 · Daylight",.25,.22,3,(.84,.95,1))
material("A17 · Tail",.25,.22,2.5,(1,.04,.02))
tiles = {
    "glass":(4,4,507,251), "cab":(517,4,1018,251),
    "sign":(7,263,472,376), "badge":(490,262,1016,375),
    "decal":(5,391,508,502), "grill":(520,392,1014,502),
    "fan":(516,772,764,1020), "plate":(779,780,1010,915),
    "warning":(788,940,993,1004)
}
tiles["narrow"] = (128,5,344,251)
tiles["left"] = (40,11,422,242)
tiles["right"] = (98,9,506,243)
for i,key in enumerate(("ivory","teal","slate","black","alloy","ochre")):
    x,y = i%4*256, 512+i//4*256
    tiles[key] = (x+7,y+7,x+249,y+249)
verts, faces, attrs = [], [], []
def panel(points, mat, outward=None):
    pp = [Vector(p) for p in points]
    n = (pp[1]-pp[0]).cross(pp[2]-pp[0])
    if outward and n.dot(Vector(outward))<0:
        pp.reverse()
        n.negate()
    axis = max(range(3),key=lambda i: abs(n[i]))
    # Texture's positive U points right when looking at each side from outside.
    u = [(p[1],-p[0],p[0])[axis]*(1 if n[axis]>0 else -1) for p in pp]
    v = [p[2] if axis!=2 else p[1] for p in pp]
    l,t,r,b = tiles.get(mat,tiles["black"])
    uv = [((l+(r-l)*(a-min(u))/max(.00001,max(u)-min(u)))/1024,
           1-(b+(t-b)*(c-min(v))/max(.00001,max(v)-min(v)))/1024)
           for a,c in zip(u,v)]
    idx = {"glass":1,"narrow":1,"left":1,"right":1,"sign":1,"cab":1,"route":2,"head":3,"tail":4}.get(mat,0)
    faces.append(tuple(range(len(verts), len(verts)+len(pp))))
    verts.extend(pp)
    attrs.append((idx,uv))

def box(x,y,z,a,b,c,mat):
    p = [(x+i*a/2,y+j*b/2,z+k*c/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
    for ix in ((0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)):
        panel([p[i] for i in ix],mat)

def rod(p,q,r,mat,N=6):
    p,q = Vector(p),Vector(q)
    a = (q-p).normalized()
    b = a.orthogonal().normalized()
    c = a.cross(b)
    ring = [(cos(i*2*pi/N)*b+sin(i*2*pi/N)*c)*r for i in range(N)]
    panel([p+v for v in reversed(ring)],mat)
    panel([q+v for v in ring],mat)
    for i,v in enumerate(ring):
        u = ring[i-1]
        panel([p+u,p+v,q+v,q+u],mat)

def contour(a,b,c,d,r):
    return [(a+r,b),(c-r,b),(c,b+r),(c,d-r),(c-r,d),(a+r,d),(a,d-r),(a,b+r)]

# Formed outer shell with tapered A-pillars, raised plow and rolled roof.
profile = [(0.45,1.12),(.53,1.215),(.76,1.24),(.86,1.25),(.91,1.25),
           (1.26,1.25),(1.29,1.25),(2.55,1.25),(2.69,1.25),(2.75,1.24),
           (2.95,1.21),(3.03,1.16),(3.085,1.05),(3.12,.87)]
bands = ["slate","ivory","teal","ochre","ivory","black","black","slate",
         "route","teal","teal","ivory","alloy"]
def nose(z):
    return 7.055 - max(0,z-1.12)*.27 - max(0,.84-z)*.35

for e in [-1,1]:
    def point(k,z,y):
        return (e*[.33,5.72,6.15,nose(z)-.19,nose(z)][k],
                y*[1,1,.975,.90,.72][k], z)
    for s in [-1,1]:
        for i,mat in enumerate(bands):
            z,y = profile[i]
            zz,yy = profile[i+1]
            for k in range(4):
                panel([point(k,z,s*y),point(k+1,z,s*y),point(k+1,zz,s*yy),point(k,zz,s*yy)],mat,(0,s,0))
    for i,mat in enumerate(bands):
        z,y = profile[i]
        zz,yy = profile[i+1]
        panel([point(4,z,-y),point(4,z,y),point(4,zz,yy),point(4,zz,-yy)],mat,(e,0,0))
    for z,y in (profile[0],profile[-1]):
        for k in range(4):
            panel([point(k,z,-y),point(k,z,y),point(k+1,z,y),point(k+1,z,-y)],
                  "slate",(0,0,1 if z>1 else -1))
    panel([point(0,.45,-1.12),point(0,.45,1.12),point(0,3.12,.87),point(0,3.12,-.87)],"black",(-e,0,0))
    # Lead / trailing cab windshield, destination blind, lighting and wipers
    def front(shape, mat, extra=.012):
        panel([(e*(nose(z)+extra),y,z) for y,z in shape],mat,(e,0,0))
    front(contour(-.89,1.12,.89,2.73,.12),"black")
    front([(-.82,1.135),(.82,1.135),(.745,1.175),(-.745,1.175)],"route",.026)
    front([(-.485,.552),(.485,.552),(.454,.76),(-.454,.76)],"grill",.061)
    front(contour(-.837,1.27,.837,2.355,.094),"cab",.017)
    front([(-.77,2.39),(.77,2.39),(.77,2.69),(-.77,2.69)],"sign",.02)
    front([(-.235,.81),(.235,.81),(.235,1.072),(-.235,1.072)],"plate",.021)
    for s in (-1,1):
        def light(shape,m,extra=.024):
            front([(s*y,z) for y,z in shape],m,extra)
        light([(.30,1.01),(.85,.725),(.89,.78),(.89,1.18),(.32,1.105)],"black")
        light([(.38,1.024),(.78,.869),(.848,.91),(.848,1.042),(.38,1.079)],"head" if e==1 else "tail",.033)
        light([(.85,.905),(.90,.933),(.90,1.051),(.85,1.04)],"route",.04)
        light([(.545,.515),(.87,.515),(.85,.652),(.545,.652)],"warning",.029)
        light([(.268,1.078),(.856,1.078),(.856,1.098),(.268,1.098)],"route",.038)
        # LED cells, lower recess and running lights
        for t in (.489,.638,.778):
            bottom,top = 1.023-(t-.38)*.389, 1.079-(t-.38)*.079
            light([(t,bottom),(t+.009,bottom),(t+.009,top),(t,top)],"black",.04)
        light([(.82,1.25),(.82,.98),(.848,.968),(.85,1.25)],"route",.036)
        box(e*6.96,s*.84,.364,.126,.36,.119,"black")
        box(e*7.03,s*.84,.361,.057,.25,.044,"head" if e==1 else "tail")
        for z in (1.36,1.50,1.64,1.78):
            a,b = (.892,.983)
            panel([(e*(nose(h)-.92*(y-.91)+.025),y*s,h)
                   for y,h in ((a,z),(a,z+.068),(b,z+.068),(b,z))],"route",(e,s,0))
        for y1,z1,y2,z2 in [(.16,1.19,.54,1.42),(.28,1.326,.74,1.492)]:
            rod((e*(nose(z1)+.047),s*y1,z1),(e*(nose(z2)+.047),s*y2,z2),.015,"black",5)
        rod((6.12*e,s*1.17,2.51),(6.13*e,s*1.29,2.4),.035,"slate")
        box(6.14*e,s*1.286,2.363,.17,.085,.117,"black")
    box(e*6.685,0,.395,.55,2.12,.178,"slate")
    # Beveled snow deflector and tow hook
    for s in [-1,1]:
        panel([(6.89*e,0,.354),(6.802*e,s*1.103,.354),
               (6.97*e,s*1.148,.116),(7.085*e,0,.104)],"slate",(e,0,0))
        panel([(6.97*e,s*1.148,.116),(7.085*e,0,.104),
               (7.084*e,0,.067),(6.976*e,s*1.144,.073)],"alloy",(e,0,0))
        for y in (.12,.45,.78):
            rod((e*6.899,s*y,.36),(e*7.041,s*y,.142),.018,"alloy")
    rod((e*7.01,0,.459),(e*7.1,0,.459),.067,"alloy",10)
    box(e*6.98,0,.454,.12,.48,.162,"black")
    # Side glazing, ribbed frames, livery and entrance leaves
    for s in [-1,1]:
        def side(shape,mat,depth=1.255):
            panel([(e*x,s*depth,z) for x,z in shape],mat,(0,s,0))
        def rect(x,z,w,h,mat,depth=1.255):
            side([(x,z),(x+w,z),(x+w,z+h),(x,z+h)],mat,depth)
        for x,x2 in ((.45,1.62),(1.74,2.907),(4.53,5.647)):
            end = 2.298 if 1.7<x<2 else 2.555
            side(contour(x,1.376,x2,end,.08),"left" if x<1 else "glass" if x<3 else "right")
            rect(x+.033,1.343,x2-x-.066,.014,"alloy",1.258)
            rect(x-.05,1.375,.026,1.161,"slate",1.26)
            rect(x,2.31,x2-x,.035,"black",1.262)
        for a,b in ((5.77,6.13),(6.175,6.74)):
            def yy(x,z):
                return 1.261-min(.43,x-5.72)*.073 - max(0,x-6.15)*.167
            coords = [(a,1.38),(b,1.38),(b-.23 if b>6.2 else b,2.501),(a,2.501)]
            panel([(e*x,s*yy(x,z),z) for x,z in coords],"cab",(0,s,0))
        rect(.55,.931,1.34,.302,"badge")
        rect(2.212,.982,.615,.146,"grill")
        rect(2.907,1.3,.043,1.337,"ochre",1.266)
        rect(4.502,1.3,.042,1.337,"ochre",1.266)
        for t in [(2.132,.9),(4.546,.9),(.434,.9),(5.63,.9)]:
            rect(t[0],t[1],.014,.356,"slate",1.26)
        for x in (.59,1.834,5.26):
            box(e*x,s*1.253,.797,.233,.019,.062,"black")
            box(e*x,s*1.267,.799,.191,.017,.029,"route")
        rect(4.665,.932,.808,.296,"decal")
        rect(1.80,2.333,1.064,.292,"sign",1.265)
        rect(.419,2.58,1.187,.036,"head")
        rect(4.52,2.58,1.03,.036,"head")
        rect(2.949,.459,1.548,2.229,"black",1.257)
        for a in (2.992,3.738):
            side(contour(a,.493,a+.712,2.652,.047),"teal",1.262)
            side(contour(a+.045,.625,a+.665,2.504,.083),"black",1.265)
            side(contour(a+.093,.806,a+.614,2.458,.053),"narrow",1.27)
            rect(a+.09,1.18,.53,.055,"ochre",1.276)
            rect(a+.095,.686,.52,.026,"route",1.277)
        box(e*3.73,s*1.195,.435,1.51,.165,.062,"ochre")
        box(e*4.422,s*1.272,1.081,.062,.031,.21,"black")
        box(e*4.422,s*1.293,1.115,.038,.016,.041,"head")
        for x in (.7,1.37,2.04,2.71,4.78,5.45):
            rect(x-.29,.552,.58,.167,"grill",1.243)
        for x in (1.01,2.36,5.37):
            rod((e*x,s*.68,.33),(e*x,s*1.136,.33),.329,"black",16)
            rod((e*x,s*1.136,.33),(e*x,s*1.161,.33),.25,"slate",14)
            rod((e*x,s*1.161,.33),(e*x,s*1.177,.33),.177,"alloy",12)
            rod((e*x,s*1.177,.33),(e*x,s*1.188,.33),.147,"slate",12)
            rod((e*x,s*1.188,.33),(e*x,s*1.207,.33),.065,"alloy",10)
            for j in range(6):
                r = j*pi/3
                cx,cz = x+sin(r)*.108,.33+cos(r)*.108
                rod((e*cx,s*1.186,cz),(e*cx,s*1.203,cz),.016,"black",5)
        box(e*1.675,s*.982,.28,1.32,.16,.154,"slate")
        box(e*1.672,s*1.084,.288,.76,.168,.15,"black")
        box(e*1.674,s*1.166,.286,.418,.117,.084,"alloy")
        box(e*4.706,s*1.056,.37,.351,.206,.145,"slate")
        box(e*6.089,s*1.004,.369,.66,.148,.178,"slate")
        box(e*2.87,s*1.105,3.073,4.88,.082,.139,"teal")
        box(e*2.87,s*1.12,3.139,4.88,.074,.027,"alloy")
    # Rooftop air conditioner and ducts
    box(e*4.647,0,3.178,2.23,1.36,.23,"alloy")
    for x in (4.16,5.151):
        panel([(e*(x+i*.452),j*.452,3.296) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],"fan",(0,0,1))
    for s in [-1,1]:
        box(e*4.635,s*.689,3.185,2.091,.032,.145,"grill")
        rod((e*.354,s*.723,3.189),(e*3.58,s*.723,3.189),.05,"slate")
        for x in (1.09,2.1,3.11):
            box(e*x,s*.723,3.166,.065,.274,.165,"alloy")
    box(e*1.67,0,3.17,2.37,.934,.164,"slate")
    box(e*1.67,0,3.259,2.16,.805,.028,"grill")
    for s in (-1,1):
        rod((e*2.93,s*.23,3.105),(e*3.283,s*.42,3.299),.036,"slate")
        rod((e*3.283,s*.42,3.299),(e*1.187,s*.441,3.321),.024,"ochre")
    box(e*1.185,0,3.33,.071,1.36,.05,"black")
    box(e*5.044,0,.375,2.88,1.648,.28,"black")
    box(e*2.424,0,.375,3.956,1.514,.31,"black")
# Corrugated rubber articulation
box(0,0,1.727,.758,2.174,2.536,"black")
for i in range(-4,5):
    box(.071*i,0,1.783,.038,2.311,2.696,"slate")

mesh = bpy.data.meshes.new("S06 · A17 shell & running gear")
mesh.from_pydata(verts,[],faces)
mesh.update()
for material in materials:
    mesh.materials.append(material)
layer = mesh.uv_layers.new(name="Paint")
for poly,(material_id,uv) in zip(mesh.polygons,attrs):
    poly.material_index = material_id
    for i,coord in zip(poly.loop_indices,uv):
        layer.data[i].uv = coord
obj = bpy.data.objects.new("A17 · Aurora loop",mesh)
bpy.context.scene.collection.objects.link(obj)
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
if len(args)>1:
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(args[1]).resolve()))
dst = Path(__file__).resolve().parents[1]/"web"/"assets"/"tram.glb"
bpy.ops.export_scene.gltf(filepath=str(dst),export_format='GLB',export_yup=True,
                          export_animations=False,export_image_format="AUTO")
print("S06",len(mesh.polygons),"faces,", dst.stat().st_size, "bytes")
