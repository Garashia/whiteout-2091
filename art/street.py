"""Build the instanced street kit. All coordinates in metres and Y up before conversion.
Run blender --background --factory-startup --python-exit-code 1 --python art/street.py
Append -- --blend /path/to/edit.blend for a packed, editable Blender copy.
"""
import argparse
from math import cos, sin, pi
import os
from pathlib import Path
import subprocess
import sys
import tempfile

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from street_texture import TILES

def surface(folder):
    """One glTF material across the four meshes. The metal map is linear GB."""
    mat = bpy.data.materials.new('Street enamel • winter service')
    mat.use_nodes = True
    nodes,link = mat.node_tree.nodes,mat.node_tree.links.new
    bsdf = nodes.get('Principled BSDF')
    def image(name,y):
        node=nodes.new('ShaderNodeTexImage')
        node.image=bpy.data.images.load(str(folder/(name+'.png')))
        node.location=(-780,y)
        node.image.pack()
        return node.image,node.outputs['Color']
    _,color=image('base',530)
    _,lights=image('lights',-200)
    surf,rm=image('surface',180)
    surf.colorspace_settings.name='Non-Color'
    split=nodes.new('ShaderNodeSeparateColor')
    split.location=(-410,170)
    link(color,bsdf.inputs['Base Color'])
    link(lights,bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value=1.0
    link(rm,split.inputs[0])
    link(split.outputs[1],bsdf.inputs['Roughness'])
    link(split.outputs[2],bsdf.inputs['Metallic'])
    return mat

# Each shape gets real per-loop UVs with a 2 px bleed guard.
class Part:
    def __init__(self,name):
        self.name=name
        self.verts={}
        self.faces={}
        self.tex={}
    def face(self,points,material,uv=None):
        if uv is None:
            uv=[(0,0),(1,0),(1,1),(0,1)][:len(points)]
        indices=[self.verts.setdefault((x,-z,y),len(self.verts)) for x,y,z in points]
        key=tuple(sorted(indices))
        # Remove the hidden pair at a flush joint between successive extrusions.
        if key in self.faces:
            del self.faces[key],self.tex[key]
            return
        self.faces[key]=indices
        x,y,w,h=TILES[material]
        self.tex[key]=[((x+2+u*(w-4))/1024,1-(y+h-2-v*(h-4))/1024) for u,v in uv]
    def solid(self,start,end,mat,front=None,back=None):
        """Extrude CCW profile with end cap mapped in profile space."""
        for points,cap,reverse in ((start,back,True),(end,front,False)):
            uv=[(a.x,a.y) for a in points]
            if len({v[0] for v in uv})==1 or len({v[1] for v in uv})==1:
                uv=[(cos(i*2*pi/len(points)),sin(i*2*pi/len(points))) for i in range(len(points))]
            l,b=map(min,zip(*uv));r,t=map(max,zip(*uv))
            uv=[((u-l)/(r-l),(v-b)/(t-b)) for u,v in uv]
            if reverse:
                self.face(points[::-1],cap or mat,[(1-u,v) for u,v in uv[::-1]])
            else:
                self.face(points,cap or mat,uv)
        for j in range(len(start)):
            self.face([start[j-1],start[j],end[j],end[j-1]],mat)
    def box(self,x,y,z,w,h,d,mat,bevel=0,front=None,back=None):
        w/=2; h/=2
        a=min(bevel,w*.85,h*.85)
        p=[(-w,-h),(w,-h),(w,h),(-w,h)] if not a else [
            (-w+a,-h),(w-a,-h),(w,-h+a),(w,h-a),(w-a,h),(-w+a,h),(-w,h-a),(-w,-h+a)]
        def layer(dz):return [Vector((x+u,y+v,z+dz)) for u,v in p]
        self.solid(layer(-d/2),layer(d/2),mat,front,back)
    def pipe(self,a,b,r,mat,n=8,r2=None):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        u=axis.orthogonal().normalized()
        v=axis.cross(u)
        profile=[u*cos(i*2*pi/n)+v*sin(i*2*pi/n) for i in range(n)]
        self.solid([a+r*p for p in profile],[b+(r2 or r)*p for p in profile],mat)
    def bake(self,mat):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(list(self.verts),[],list(self.faces.values()))
        tex=mesh.uv_layers.new(name='Service atlas')
        coords=[uv for texels in self.tex.values() for uv in texels]
        assert len(coords)==len(tex.data)
        for i,uv in enumerate(coords):
            tex.data[i].uv=uv
        mesh.materials.append(mat)
        assert not mesh.validate(verbose=True)
        mesh.update()
        mesh.calc_loop_triangles()
        assert min(tri.area for tri in mesh.loop_triangles)>1.e-9
        ob=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(ob)
        print(self.name,len(mesh.loop_triangles),'triangles')

def pole(name,height):
    p=Part(name);box=p.box
    def collar(lo,hi,r,c,r2=None):
        p.pipe((0,lo,0),(0,hi,0),r,c,10,r2)
    collar(0,.07,.30,'asphalt')
    collar(.07,.19,.26,'iron',.19)
    collar(.19,.97,.19,'steel',.17)
    collar(.95,1.10,.19,'carbon',.13)
    collar(1.1,height,.13,'steel',.078)
    for y in [.24,.77,.86]:
        collar(y,y+.046,.195,'mustard' if y!=.24 else 'carbon')
    for y in [1.16,1.24,2.83,height-.18]:
        collar(y,y+.042,.14,'nickel')
    collar(1.13,1.17,.145,'ice')
    box(0,.54,.185,.23,.32,.044,'iron',.02)
    box(0,.55,.215,.18,.09,.02,'carbon',.01,'hazard')
    box(0,2.1,.134,.21,1.32,.048,'nickel',.026,'pole')
    return p

def lamp():
    p=pole('Lamp',6.66)
    pipe,box=p.pipe,p.box
    # Swept gooseneck with a continuous outer radius and underside support.
    points=[(0,6.6,0)]
    for n in range(1,9):
        a=n*pi/16
        points.append((0,6.60+1.41*sin(a),1.41*(1-cos(a))))
    points.append((0,8.01,3.32))
    for i,(a,b) in enumerate(zip(points,points[1:])):
        pipe(a,b,.082,'nickel' if i in (0,7) else 'steel',8)
    pipe((0,6.2,0),(0,7.96,2.44),.035,'iron')
    pipe((0,6.25,0),(0,6.4,0),.121,'enamel')
    for z in [1.18,1.37,1.6,2.42]:
        pipe((0,8.008,z),(0,8.008,z+.08),.102,'enamel')
    box(0,7.99,3.06,.43,.17,1.35,'iron',.065)
    box(0,7.90,3.05,.51,.115,1.48,'nickel',.04)
    box(0,7.84,3.05,.52,.037,1.46,'ice',.014)
    for z in [2.56,2.91,3.26,3.61]:
        box(0,7.80,z,.44,.058,.306,'white',.013)
    # Double-faced high-visibility snow marker visible from either direction.
    for i in range(5):
        box(0,7.77-i*.33,1.69,.076,.33,.21,'scarlet' if i%2==0 else 'foam')
    def wedge(y,z,h,w,mat):
        def side(x):
            return [Vector((x,y,z+w/2)),Vector((x,y,z-w/2)),Vector((x,y-h,z))]
        p.solid(side(-.045),side(.045),mat)
    wedge(6.285,1.69,.62,.63,'scarlet')
    for x in (-.053,.053):
        box(x,6.39,1.69,.012,.070,.185,'hot')
        box(x,6.11,1.69,.012,.049,.222,'hot')
    return p

def signal():
    p=pole('Signal',6.27)
    box,pipe=p.box,p.pipe
    pipe((0,5.63,0),(4.05,5.63,0),.078,'steel')
    pipe((0,6.19,0),(3.51,5.63,0),.042,'nickel')
    for x in [.52,1.50,2.6]:
        pipe((x,5.63,0),(x,6.19-.16*x,0),.031,'steel',6)
    for y in [5.63,6.16]:
        pipe((0,y-.106,0),(0,y+.106,0),.148,'enamel',8)
    box(1.71,5.365,.135,2.46,.65,.14,'nickel',.045,'road','road')
    box(1.72,5.717,.03,2.52,.052,.40,'steel',.015)
    box(1.72,5.69,.216,2.47,.023,.041,'white')
    # Tall signal housing with individual cylindrical optics and curved rain hoods.
    x=3.72
    box(x,5.52,.212,.595,1.592,.315,'traffic',.065)
    box(x,5.52,.382,.545,1.545,.05,'nickel',.045)
    box(x,5.52,.414,.524,1.520,.04,'carbon',.04)
    for y,c in [(6.0,'off'),(5.52,'amber'),(5.04,'mint')]:
        pipe((x,y,.42),(x,y,.48),.194,'traffic',16,.181)
        pipe((x,y,.481),(x,y,.492),.156,c,16,.151)
        last=None
        for i in range(11):
            a=i*pi*.112-.19
            xx,yy=.201*cos(a),.201*sin(a)
            point=[(x+xx,y+yy,.435),(x+xx,y+yy,.563+.175*sin(a))]
            if last:
                q=[last[0],point[0],point[1],last[1]]
                p.face(q,'iron')
            last=point
    # Snow cap and back service panel with clamp.
    box(x,6.33,.24,.64,.066,.51,'spring',.023)
    box(x,5.52,-.118,.205,1.15,.108,'iron',.028)
    box(x,5.95,-.204,.18,.076,.066,'sodium',.012)
    box(0,3.03,0,.34,.25,.32,'iron',.025)
    pipe((0,3,.16),(0,3,.26),.092,'carbon',10,.075)
    pipe((0,3,.26),(0,3,.269),.066,'glass')
    return p

def vendor():
    p=Part('Vendor')
    box=p.box
    for x in [-.437,.437]:
        box(x,.034,-.016,.157,.068,.72,'asphalt')
    box(0,.974,-.049,1.106,1.823,.70,'iron',.041)
    box(0,1.002,-.026,1.116,1.828,.702,'teal',.039)
    box(0,.986,.315,1.086,1.821,.114,'carbon',.035)
    box(0,1.864,.36,1.116,.092,.177,'nickel',.024)
    box(0,1.85,.439,1.032,.087,.027,'carbon',.012,'icebox')
    box(0,1.372,.371,1.033,.87,.092,'nickel',.041)
    box(0,1.376,.404,.974,.85,.055,'iron',.028,'drinks')
    for y in [.965,1.245,1.518,1.796]:
        box(0,y,.44,1.001,.018,.026,'steel')
    box(0,.505,.354,1.065,.862,.073,'enamel',.014)
    box(-.192,.66,.395,.652,.455,.054,'carbon',.014)
    box(-.192,.66,.43,.612,.415,.05,'steel',.016,'vent')
    box(.337,.658,.417,.308,.452,.111,'iron',.025,'pay')
    box(0,.291,.398,.934,.232,.051,'carbon',.016,'take')
    box(0,.166,.383,.97,.063,.186,'iron',.009)
    for s in [-1,1]:
        x=s*.539
        box(x,1.007,.359,.044,1.738,.165,'foam',.018)
        box(x,1.354,.442,.021,.875,.018,'ice')
        box(x*.974,.102,.365,.094,.12,.15,'carbon')
        # Backlit service rails, cable channels and raised side ribs.
        for z in [-.32,.21]:
            box(x*1.034,.99,z,.027,1.677,.039,'nickel')
        for j in range(6):
            box(x*1.034,.239+j*.044,-.056,.031,.017,.414,'iron')
        for y in [.58,1.12,1.68]:
            box(x*1.034,y,.309,.031,.112,.057,'carbon')
    box(0,.425,-.409,.853,.465,.035,'carbon',.018,None,'vent')
    box(0,1.48,-.412,.566,.065,.035,'carbon',.012,None,'hazard')
    return p

def shelter():
    p=Part('Shelter')
    box,pipe=p.box,p.pipe
    for x in [-2.20,-.75,.75,2.20]:
        box(x,1.39,-.712,.144,2.78,.186,'steel',.018)
        box(x,.197,-.712,.22,.394,.275,'asphalt')
        box(x,2.35,-.712,.175,.065,.232,'ice')
        pipe((x,2.00,-.707),(x,2.804,.503),.054,'iron',6)
        box(x,2.789,0,.127,.19,1.766,'steel')
    # Layered insulated cantilever with two LED ribbons.
    box(0,2.897,0,4.8,.166,1.80,'iron',.051)
    box(0,3.004,-.03,4.78,.098,1.73,'spring',.045)
    box(0,2.909,.906,4.655,.044,.034,'ice')
    box(0,2.81,.585,4.343,.032,.14,'sodium')
    box(0,2.558,.707,2.586,.421,.197,'nickel',.031,'north','route')
    # Reflective wind-break panels with independent backlit print and route map.
    for x in [-1.478,0,1.478]:
        box(x,1.325,-.747,1.405,2.176,.056,'glass')
        for y in [.323,.36,1.521]:
            box(x,y,-.747,1.405,.022,.081,'steel')
    for x,tex in [(-1.48,'poster'),(1.48,'bus')]:
        box(x,1.369,-.658,.966,2.123,.158,'iron',.04)
        box(x,1.369,-.574,.885,2.044,.03,'carbon',.023,tex)
        box(x,2.478,-.495,1.029,.082,.495,'steel',.023)
        box(x,2.428,-.402,.924,.045,.166,'white')
        box(x,1.415,-.802,.886,1.986,.044,'carbon',.018,None,tex)
    box(0,1.783,-.663,1.293,.18,.128,'iron',.021,'route')
    # Slatted bench with individual arm rests.
    for x in [-1.002,0,1.002]:
        box(x,.228,-.093,.073,.44,.436,'iron',.034)
        box(x,.049,-.093,.176,.098,.634,'carbon')
        pipe((x,.396,.108),(x,.677,.108),.032,'steel')
        pipe((x,.677,.108),(x,.677,-.355),.031,'steel')
        pipe((x,.426,-.307),(x,1.063,-.455),.041,'iron')
    for j in range(5):
        box(0,.464,-.312+j*.117,2.41,.064,.106,'slat',.016)
    for j in range(4):
        box(0,.648+j*.121,-.312-j*.021,2.41,.102,.062,'slat',.019)
    return p

def export():
    parser=argparse.ArgumentParser()
    parser.add_argument('--blend',type=Path)
    flags=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    with tempfile.TemporaryDirectory(prefix='street-') as temp:
        subprocess.run([os.getenv('STREET_PYTHON','python3'),str(HERE/'street_texture.py'),temp],check=True)
        mat=surface(Path(temp))
        for make in [lamp,signal,vendor,shelter]:
            make().bake(mat)
        destination=HERE.parent/'web/assets/street.glb'
        destination.parent.mkdir(parents=True,exist_ok=True)
        bpy.ops.export_scene.gltf(filepath=str(destination),export_format='GLB',export_yup=True,
                                   export_tangents=False,export_animations=False,export_cameras=False,
                                   export_lights=False,export_attributes=False)
        if flags.blend:
            # The optional Blender document displays the four assets side by side.
            for ob,x in zip([bpy.data.objects[n] for n in ('Lamp','Vendor','Signal','Shelter')],[-6,-3,-1,7]):
                ob.location.x=x
            bpy.ops.wm.save_as_mainfile(filepath=str(flags.blend.resolve()))

if __name__=='__main__':
    export()
