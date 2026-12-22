"""Blender 4.3+. Rebuild the Chikaho, street front, station and snow modules.
Use Blender's --background --factory-startup --python-exit-code 1 -P art/architecture.py
Optional -- path/to/editable.blend stores a packed, editable production file.
World coordinates below are expressed in metres, Y up, +Z facing the street.
"""
from pathlib import Path
from math import sin, cos, pi, sqrt
from mathutils import Vector
import sys, os, random, subprocess, tempfile
import bpy

root = Path(__file__).resolve().parent.parent
tmp=tempfile.TemporaryDirectory()
subprocess.run(['python3',str(root/'art/district_atlas.py'),tmp.name],check=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
def shader(name):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    return m,m.node_tree.nodes.get('Principled BSDF')
paint,bs=shader('Chuo • brushed steel and porcelain')
def texture(name):
    n=paint.node_tree.nodes.new('ShaderNodeTexImage')
    n.image=bpy.data.images.load(str(Path(tmp.name)/(name+'.jpg')))
    if name=='alloy': n.image.colorspace_settings.name='Non-Color'
    n.image.pack()
    return n.outputs['Color']
link=paint.node_tree.links.new
link(texture('albedo'),bs.inputs['Base Color'])
link(texture('lights'),bs.inputs['Emission Color'])
bs.inputs['Emission Strength'].default_value=1.04
split=paint.node_tree.nodes.new('ShaderNodeSeparateColor')
link(texture('alloy'),split.inputs[0])
link(split.outputs[1],bs.inputs['Roughness'])
link(split.outputs[2],bs.inputs['Metallic'])
glass,gb=shader('Laminated • polar blue')
gb.inputs['Base Color'].default_value=(.12,.43,.58,1)
gb.inputs['Alpha'].default_value=.23
gb.inputs['Roughness'].default_value=.12
gb.inputs['Metallic'].default_value=.23
if hasattr(glass, 'surface_render_method'):
    glass.surface_render_method='BLENDED'
else:
    glass.blend_method='BLEND'
glass.use_backface_culling=False
# Use local face loops so each part stays individually selectable in Edit Mode.
verts=[]; faces=[]; tex=[]
panels=[(i%4*256,1248+i//4*256,256,256) for i in range(8)]
steel,alu,black,rust,ice,brick,concrete,gold=panels
ink,red,cyan,warm,pink,white,iron,wood=[(i*128,1760,128,128) for i in range(8)]
def face(ids,uv):
    x,y,w,h=uv
    coords=[((x+4)/2048,1-(y+h-4)/2048),((x+w-4)/2048,1-(y+h-4)/2048),
            ((x+w-4)/2048,1-(y+4)/2048),((x+4)/2048,1-(y+4)/2048)]
    faces.append(ids)
    tex.extend(coords[:len(ids)])
def box(x,y,z,w,h,d,p=steel,front=None,side=None,angle=0,tilt=0):
    start=len(verts)
    for v in [-h/2,h/2]:
        for u,t in [(-w/2,d/2),(w/2,d/2),(w/2,-d/2),(-w/2,-d/2)]:
            b=v*cos(tilt)-t*sin(tilt)
            t=t*cos(tilt)+v*sin(tilt)
            verts.append((x+u*cos(angle)+t*sin(angle),-(z+t*cos(angle)-u*sin(angle)),y+b))
    for i in range(4):
        j=(i+1)%4
        face([start+q for q in [i,j,j+4,i+4]],(front if i==0 else side if i%2 else None) or p)
    face([start+q for q in (4,5,6,7)],p)
    face([start+q for q in (3,2,1,0)],p)
def beam(a,b,r,p,n=8,ry=None):
    a=Vector(a);b=Vector(b)
    axis=(b-a).normalized()
    u=axis.cross(Vector((0,1,0)) if abs(axis.y)<.98 else Vector((1,0,0))).normalized()
    v=axis.cross(u)
    s=len(verts)
    for c in (a,b):
        for i in range(n):
            t=i*2*pi/n
            x,y,z=c+u*r*cos(t)+v*(ry or r)*sin(t)
            verts.append((x,-z,y))
    for i in range(n):
        j=(i+1)%n
        face([s+i,s+j,s+j+n,s+i+n],p)
    for i in range(1,n-1):
        face([s,s+i+1,s+i],p);face([s+n,s+n+i,s+n+i+1],p)
def mesh(name,mat=paint,bevel=0):
    m=bpy.data.meshes.new(name)
    m.from_pydata(verts,[],faces)
    layer=m.uv_layers.new(name='UVMap')
    for i,uv in enumerate(tex):layer.data[i].uv=uv
    obj=bpy.data.objects.new(name,m)
    bpy.context.collection.objects.link(obj)
    m.materials.append(mat)
    if bevel:
        mod=obj.modifiers.new('Cold rolled edges','BEVEL')
        mod.width=bevel; mod.segments=1; mod.harden_normals=True
    verts.clear();faces.clear();tex.clear()
    return obj

# Portal is anchored to its open mouth. Stair slope -6m over 24m.
for s in (-1,1):
    x=s*2.63
    for k in range(13):
        z=-2*k
        box(x,1.58,z,.23,3.16,.18,steel)
        box(x,1.53,z,.12,3,.26,alu)
        box(x,3.12,z,.46,.44,.38,black)
        box(x,3.05,z,.28,.06,.4,cyan)
        box(x,.25,z,.44,.50,.46,concrete)
        if k==0:box(x,1.46,z,.42,2.34,.42,black)
        if k<12:
            box(x,.21,z-1,.21,.42,2.01,steel)
            box(x,1.05,z-1,.12,.06,2.01,alu)
            box(x,1.24,z-1,.085,.045,2.01,cyan)
            # Backlit interior tile lining and handrail on the descent.
            bot=-.5*k-.76
            box(s*2.56,bot/2,z-1,.13,-bot,2.01,alu)
            box(s*2.46,bot+.48,z-1,.06,.06,2,cyan)
            box(s*2.39,bot+1.02,z-1,.19,.07,.075,alu)
    beam((s*2.32,1,0),(s*2.32,-5,-24),.048,alu)
    beam((s*2.32,.924,0),(s*2.32,-5.076,-24),.016,warm)
    for y,d,p in [(3.26,.37,steel),(3.11,.062,warm),(3.5,.08,alu)]:
        box(x,y,-12,.5,d,24.65,p)
    for k in range(5):
        box(s*2.62,.39+k*.42,.14,.39,.16,.3,alu)
    box(s*2.54,1.54,.31,.105,2.15,.08,cyan)
    for k in (2,6,10):
        box(s*2.81,1.77,-2*k,.1,2.23,1.4,black,side=(1024+(k==6)*512,0,512,896))
        box(s*2.84,.57,-2*k,.07,.06,1.44,warm)
for k in range(13):
    z=-2*k
    box(0,3.24,z,5.14,.18,.12,steel)
    for x in (-1.68,-.87,0,.87,1.68):
        if k<12:box(x,3.27,z-1,.066,.09,2.05,alu)
    if not k%2:box(0,3.124,z,3.38,.064,.18,warm)
box(0,2.98,.09,5.87,.97,.83,ink,(0,0,1024,160))
box(0,3.56,.09,6.12,.19,1.15,alu)
box(0,3.465,.595,6.14,.054,.11,cyan)
box(0,2.475,.1,5.52,.042,.83,warm)
box(0,2.69,-9,3.42,.56,.14,black,(0,1888,1024,160))
for s in (-1,1):
    box(s*1.51,3,-9,.04,.49,.04,alu)
    box(s*2.7,1.61,-24,.28,3.22,.38,steel)
    box(s*1.12,1.62,-24,1.43,2.59,.34,ink,(1024+512*(s<0),0,512,896),angle=pi)
    box(s*1.12,1.62,-23.96,1.38,2.52,.30,ink,(1024+512*(s>0),0,512,896))
# Recessed ventilation grilles in the warm soffit.
for k in range(20):box(-2.18+k*.23,2.572,-.48,.148,.06,.43,black)
for s in (-1,1):
    box(s*2.61,.15,.06,.45,.30,.46,black)
    box(s*2.61,.34,.06,.41,.045,.43,warm)
mesh('Portal')
for s in (-1,1):
    box(s*2.627,1.76,-12,.014,2.83,23.98)
box(0,3.32,-12,5.44,.02,24.16)
box(0,1.58,-24,5.32,3.16,.02)
mesh('Glass',glass)
for k in range(6):
    # Readable ID at the front corner, numbered for all six portals.
    box(2.639,2.14,.39,.52,.402,.13,ink,(1024+k*168,1920,168,128))
    mesh('Gate'+str(k+1),bevel=.012)

# Storefront modules sit in front of solid towers. Leave the buildings' top stories intact.
for i in range(4):
    neon=(red,cyan,pink,warm)[i]
    timber=(wood,steel,brick,black)[i]
    box(0,2.54,.13,7.97,4.91,.34,timber)
    for k in range(4):
        x=-3+k*2
        box(x,1.86,.39,1.9,2.78,.19,black,((i%2)*512,736,512,512))
        box(x,2.93,.55,1.96,.12,.17,black)
        box(x,.48,.53,1.96,.12,.15,alu)
        box(x-.93,1.78,.53,.1,2.96,.15,black)
        box(x,1.87,.55,.06,2.96,.13,alu)
        box(x,.35,.27,2.0,.67,.5,concrete)
        if i in (0,2):
            for n in range(4):box(x-.79+.46*n,2.91,.72,.434,.68,.036,timber)
    for k in range(10):box(-3.54+k*.79,3.42,.81,.78,.16,1.38,black if k%2 else timber)
    box(0,3.57,.97,8,.15,1.87,steel)
    box(0,3.44,1.64,7.7,.04,.16,warm)
    box(0,3.63,1.91,8,.081,.08,neon)
    box(0,4.28,.536,7.83,1.13,.5,ink,(0,160+i*144,1024,144))
    box(0,4.94,.45,8,.13,1.2,alu)
    for s in (-1,1):
        box(s*3.87,1.88,.57,.22,3.13,.37,timber)
        box(s*3.85,1.86,.776,.045,2.94,.054,neon)
        # Copper drainpipes with collars and a vent.
        beam((s*3.62,.32,.662),(s*3.62,3.36,.662),.065,alu,6)
        for k in range(3):box(s*3.62,.86+k*1.1,.66,.18,.055,.19,steel)
        if i in (0,2):
            beam((s*2.94,2.4,1.18),(s*2.94,3.32,1.18),.238,red if not i else warm,12)
            for k in range(7):
                box(s*2.94,2.43+k*.143,1.18,.48,.025,.48,timber)
    mesh('Shop'+str(i))
    for h in (1,3.7,6.5):
        box(0,h,1.08,.21,.21,2.17,steel)
        beam((0,h,1.7),(0,h+.8,0),.045,alu,6)
    uv=(1024+i*256,896,256,1024)
    box(0,4,1.68,.5,7.42,1.87,black,side=uv)
    box(0,4,2.67,.08,7.4,.07,neon)
    box(0,7.79,1.685,.66,.19,2.12,alu)
    mesh('Blade'+str(i),bevel=.018)

# A 5.2 m star clock with individual hands; the face is vertical in world space.
beam((0,0,-.32),(0,0,.01),2.76,steel,64)
beam((0,0,.02),(0,0,.085),2.59,ink,64)
for k in range(60):
    a=k*pi/30; b=(k%5==0)
    center=2.32 if b else 2.42
    beam((center*sin(a),center*cos(a),.125), (2.51*sin(a),2.51*cos(a),.125),.058 if b else .021,warm if b else cyan,6)
    beam((2.65*sin(a),2.65*cos(a),.056),(2.65*sin(a+pi/30),2.65*cos(a+pi/30),.056),.045,warm,6)
for k in range(5):
    a=k*2*pi/5
    beam((.73*sin(a),.73*cos(a),.12),(.73*sin(a+4*pi/5),.73*cos(a+4*pi/5),.12),.048,red,6)
mesh('StarClock')
for hand,w,h,p,d in [('Hour',.194,1.55,warm,.18),('Minute',.109,2.11,white,.24)]:
    box(0,h*.45,d,w,h,.09,p)
    beam((0,0,d),(0,0,d+.09),.16,p,16)
    mesh(hand)

# Fluted cladding and shallow steel trusses along the 38m south station portal.
for s in (-1,1):
    x=s*18.84
    for k in range(5):
        box(x+s*(k-.5)*.37,9.12,.56,.26,18.24,1.11,alu)
    beam((x,5,.48),(x,8.9,5.4),.14,alu)
    for z in (.65,2,3,4,5):box(s*11,9.09,z,15,.20,.32,steel)
    for k in range(4):
        box(s*(5+k*3.48),9.05,3.06,.13,.20,6.24,alu)
        box(s*(5+k*3.48),8.94,3.06,.09,.04,4,warm)
    for k in range(16):
        x=s*(3.36+k*.97)
        box(x,13.65,.35,.16,8.65,.78,steel)
        if k%3==0: box(x,14,.79,.055,7.32,.11,cyan)
box(0,9,5.65,39.6,.87,.89,black)
box(0,9.48,5.65,39.89,.23,1.1,alu)
box(0,8.62,6.15,39.63,.063,.063,warm)
# The two 79 m wings follow the same spacing as the station wall below.
for s in (-1,1):
    for k in range(41):
        x=s*(39+k*79/40)
        box(x,9,.20,.21 if k%4 else .42,18,.54,steel)
        if k%4==0: box(x,10,.49,.063,15,.06,alu)
    for k in range(6):
        box(s*78.5,k*3.52+.28,.26,79,.33,.62,steel)
    for k in range(10):
        x=s*(39+7.9*k)
        beam((x,4,.63),(x+s*3.95,7.34,.63),.11,alu,6)
        beam((x+s*3.95,7.34,.63),(x+s*7.9,4,.63),.11,alu,6)
    box(s*78.5,7.64,.64,79,.12,.16,warm)
    box(s*78.5,17.55,.62,79,.13,.18,cyan)
mesh('Concourse')

# Plaza skylights. The footprint is a low 22 by 16 m plinth rather than a
# glass-walled building. The lit funnel is visible beneath the curved panes.
box(0,.42,0,22,.84,16,steel)
box(0,.71,0,22.04,.07,16.04,cyan)
box(0,.91,0,22,.15,16,alu)
def shell(i,j):
    a=i*2*pi/32
    b=j*pi/14
    return 10.76*cos(a)*cos(b), 1.03+4.07*sin(b), 7.77*sin(a)*cos(b)
for i in range(32):
    for j in range(7):
        beam(shell(i,j),shell(i,j+1),.083 if i%4==0 else .047,steel,5)
        beam(shell(i,j),shell(i+1,j),.061 if j else .1,alu,5)
    a=2*pi*i/32
    beam((.75*cos(a),1.12,.75*sin(a)),(10.6*cos(a),1.12,7.64*sin(a)),.048,warm if i%4 else cyan,5)
    for rad in (2.2,5.5,8.9):
        beam((rad*cos(a),1.13,.73*rad*sin(a)),(rad*cos(a+pi/16),1.13,.73*rad*sin(a+pi/16)),.05,cyan,5)
mesh('Skylight')
for i in range(32):
    for j in range(7):
        n=len(verts)
        for x,y,z in (shell(i,j),shell(i,j+1),shell(i+1,j+1),shell(i+1,j)):
            verts.append((x,-z,y))
        face([n,n+1,n+2,n+3],ink)
mesh('SkylightGlass',glass)

# Irregular, wind-sculpted snowbanks and piled-up drifts on the entrance canopy.
random.seed(185)
def drift(x,y,z,length,width,height):
    start=len(verts)
    count=22
    for k in range(count+1):
        u=k/count
        amp=sin(u*pi)**.32*(.86+.15*sin(k*.96)+random.uniform(-.08,.14))
        for j in range(7):
            a=pi*j/6
            verts.append((x-width*cos(a)*amp,-z-length*(u-.5),y+height*(sin(a)**.57)*amp*(1+random.uniform(-.12,.12))))
    for k in range(count):
        for j in range(6):
            a=start+k*7+j
            face([a,a+7,a+8,a+1],ice)
for s in (-1,1):
    drift(2.59*s,3.53,-12,24.63,.48,.31)
drift(0,3.65,.117,1.16,3.35,.18)
cap=mesh('Drift')
drift(0,-.035,0,8.2,.62,.57)
bank=mesh('Berm')
for ob in [cap,bank]:
    for poly in ob.data.polygons:poly.use_smooth=True
sys.path.insert(0,str(root/'art'))
from winter_tree import build_tree
build_tree(verts,face,mesh,wood,ice,warm,cyan)
bpy.ops.export_scene.gltf(filepath=str(root/'web/assets/architecture.glb'),export_format='GLB',export_apply=True,
    export_image_format='AUTO',export_yup=True,export_animations=False,export_extras=False)

if '--' in sys.argv:
    # Artist layout only. Keep the game modules centred for the GLB above.
    def layout(names,x,y,z=0):
        for name in names:
            bpy.data.objects[name].location=(x,y,z)
    layout(['Concourse'],0,50)
    layout(['StarClock','Hour','Minute'],0,49.16,14.18)
    layout(['Skylight','SkylightGlass'],22,17)
    layout(['WinterTree'],-14,9)
    layout(['Berm'],-9,7)
    for i in range(4):
        layout(['Shop'+str(i)],8*i-12,-9)
        layout(['Blade'+str(i)],8*i-15.32,-9,6.44)
    for i in range(2,7):layout(['Gate'+str(i)],4+(i-2)*.85,0)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                view=area.spaces.active
                view.region_3d.view_distance=36
                view.region_3d.view_location=(0,5,2)
                view.shading.color_type='TEXTURE'
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[sys.argv.index('--')+1]))
