"""Build the Northern Relay heroine with Blender 4.3 in factory mode.

From the project root:
  blender -b --factory-startup --python-exit-code 1 --python art/courier.py
Add -- --blend /path/to/courier.blend to save an editable, packed source.
Requires NumPy and Pillow. Units are metres. Local forward is +Y.
"""
import sys
import tempfile
from pathlib import Path
from math import pi, sin, cos, copysign, exp, asin

import bpy
import numpy as np
from mathutils import Vector
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/assets/courier.glb"
OUT.parent.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

IVORY, NAVY, DENIM, LEATHER, GOLD, RUBY, CRIMSON, SKIN = range(8)
ICE, SKY, TAIL, SILK, BOOT, CREST, LINING, BLACK = range(8, 16)
PALETTE = [
    ("fff7e7", .58, .0), ("244277", .65, .05),
    ("354173", .63, .02), ("342239", .61, .08),
    ("ffca61", .29, .41), ("9c1040", .57, .01),
    ("ff2542", .56, .01), ("ffe8d8", .62, .0),
    ("9bffff", .18, .08), ("16aeed", .26, .18),
    ("eff9ff", .64, .04), ("fb2244", .81, .0),
    ("1d2347", .32, .04), ("143a7d", .47, .08),
    ("395395", .69, .01), ("141325", .58, .04)
]


def star(draw, cx, cy, r, line, core):
    """Six branches with split prongs and a cut jewel at the centre."""
    for j in range(6):
        a = pi * (2 * j + 1) / 6
        def p(l, w=0):
            return cx + r*(l*cos(a) - w*sin(a)), cy + r*(l*sin(a) + w*cos(a))
        draw.line((p(.07), p(1)), line, 4)
        for s in (-1, 1):
            draw.line((p(.48), p(.75, s*.25)), line, 3)
            draw.line((p(.18), p(.38, s*.21)), line, 2)
    draw.polygon(((cx-r*.2,cy),(cx,cy-r*.3),(cx+r*.2,cy),(cx,cy+r*.3)), core)


def create_material():
    # A single hand-illustrated quarter atlas for each outfit surface. The
    # UVs follow the garment panels so braid and crests move with the cloth.
    k = 128
    maps = {name: Image.new('RGB', (4*k, 4*k)) for name in ('albedo','orm','light','normal')}
    y, x = np.indices((k, k))
    for i, (color, rough, metal) in enumerate(PALETTE):
        rgb = np.array(tuple(bytes.fromhex(color)), float)
        u, v = x / k, y / k
        # Directional satin, panel shadows and broken cel highlights.
        fold = np.sin(u*19 + np.sin(v*4)*.85) + .4*np.cos(u*43 - v*4)
        intensity = .99 + .042*fold - .2*np.exp(-y/11) - .19*np.exp((y-k)/8)
        intensity += .08 * (fold > 1.16)
        intensity -= .13 * (fold < -.96)
        if i in (GOLD, SKY, ICE):
            intensity = 1.04 + .19*np.sin(v*13 + u*8) - .31*(v>.76)
        if i == SKIN:
            intensity = 1 - .09*np.exp(-y/24)
        shade = rgb * intensity[:, :, None]
        if i == SKIN:
            # Soft warm occlusion beneath the jaw (left strip u<=0.18 maps to the neck cylinder).
            shade -= (1-np.clip((v-.28)/.16,0,1))[:,:,None] * (6,22,20)
            shade -= np.clip((v-.56)/.28,0,1)[:,:,None] * (7,24,20)
            # Right side (u>0.18) maps across the V-neck cleavage & collarbone inset:
            # sculpt deep warm rose-peach sternum cleavage shadow + luminous inner-breast highlights!
            s = (u-.585)/.355
            warmth = .58*np.exp(-((v-.26)/.18)**2) + .46*np.abs(s)**5
            hollow = (1.18*np.exp(-(s/(.095+.22*(1-v)))**2) * np.clip((v-.36)*2.4,0,1)
                      + .38*np.exp(-(s/.24)**2) * np.clip((v-.48)*2.2,0,1))
            bust_hl = np.exp(-((np.abs(s)-.46)/.24)**2 - ((v-.66)/.24)**2)
            clavicle_hl = np.exp(-((np.abs(s)-.52)/.28)**2 - ((v-.24)/.09)**2) * .45
            inset = rgb - warmth[:,:,None]*(18,44,40) - hollow[:,:,None]*(34,78,72)
            inset += (bust_hl + clavicle_hl)[:,:,None]*(10,16,18)
            shade[u>.18] = inset[u>.18]
        if i in (NAVY, DENIM, BOOT, TAIL, LINING):
            shade += (np.maximum(0, v - .55)**1.5)[:, :, None] * (6, 50, 90)
        albedo = Image.fromarray(shade.clip(0, 255).astype('uint8'))
        ink = ImageDraw.Draw(albedo)
        emission = Image.new('RGB', (k,k))
        glow = ImageDraw.Draw(emission)
        if i in (TAIL, SILK):
            line = '#f4be56'
            dark = '#173e75' if i == TAIL else '#970d39'
            for j in [0, 1]:
                edge = 4 if not j else 123
                sign = 1 if not j else -1
                ink.line((edge,0,edge,128),dark,17)
                ink.line((edge+sign*8,0,edge+sign*8,128),line,3)
                ink.line((edge+sign*14,0,edge+sign*14,128),dark,2)
            ink.polygon([(0,86),(64,112),(128,86),(128,128),(0,128)],dark)
            ink.line([(0,85),(64,111),(128,85)],line,4)
            ink.line([(0,77),(64,103),(128,77)],line,2)
            star(ink,64,67,22,'#225196' if i == TAIL else '#fff7d2','#ffcc5a')
            ink.polygon([(64,14),(69,30),(64,38),(59,30)],line)
        if i == CREST:
            ink.ellipse((4,4,123,123),outline='#e1bc6a',width=4)
            ink.ellipse((10,10,117,117),outline='#618fc7',width=2)
            star(ink,64,64,47,'#e5ffff','#38e6ff')
            star(glow,64,64,47,'#3389ca','#7ce4ff')
        if i == ICE:
            glow.rectangle((0,0,128,128),'#45c4ff')
        if i == SKY:
            glow.rectangle((0,0,128,128),'#074993')
        if i in (NAVY, DENIM, BOOT):
            for j in (34,94):
                ink.line((j,2,j,126),'#1c2552',3)
                ink.line((j+2,2,j+2,126),'#556498',1)
        orm = Image.new('RGB', (k,k), (255, int(255*rough), int(255*metal)))
        # Combed twill normal pattern alternating on every other thread.
        angle = np.indices((k,k)).sum(axis=0) * (pi/2)
        gain = .059 if i not in (SKIN, GOLD, ICE, SKY) else 0
        normal = np.dstack((127+127*gain*np.sin(angle),127+127*gain*np.cos(angle),np.full((k,k),255)))
        target = (i % 4 * k, i // 4 * k)
        maps['normal'].paste(Image.fromarray(normal.astype('uint8')), target)
        maps['albedo'].paste(albedo, target)
        maps['orm'].paste(orm, target)
        maps['light'].paste(emission, target)
    mat = bpy.data.materials.new('Relay / ivory brocade, gilded braid and moon ice')
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs['Emission Strength'].default_value = .68
    with tempfile.TemporaryDirectory() as work:
        for j, (name, tile) in enumerate(maps.items()):
            path = Path(work) / ('relay_' + name + '.png')
            tile.save(path)
            node = nodes.new('ShaderNodeTexImage')
            node.location = (-850, 320 - j * 385)
            node.image = bpy.data.images.load(str(path))
            if name == 'normal':
                node.image.colorspace_settings.name = 'Non-Color'
                bump = nodes.new('ShaderNodeNormalMap')
                bump.location = (-450, -740)
                bump.inputs[0].default_value = .65
                links.new(node.outputs[0], bump.inputs['Color'])
                links.new(bump.outputs[0], bsdf.inputs['Normal'])
            elif name == 'orm':
                node.image.colorspace_settings.name = 'Non-Color'
                split = nodes.new('ShaderNodeSeparateColor')
                split.location = (-475, 0)
                links.new(node.outputs[0], split.inputs[0])
                links.new(split.outputs[1], bsdf.inputs['Roughness'])
                links.new(split.outputs[2], bsdf.inputs['Metallic'])
            else:
                links.new(node.outputs[0], bsdf.inputs[
                    'Base Color' if name == 'albedo' else 'Emission Color'])
            node.image.pack()
            node.image.filepath = '//' + path.name
    return mat


MATERIAL = create_material()


class Joint:
    """Parts share a draw call per moving joint. Everything is authored in rest space."""
    def __init__(self, name, pivot, parent=None):
        self.center = Vector(pivot)
        self.mesh = bpy.data.meshes.new(name)
        self.obj = bpy.data.objects.new(name, self.mesh)
        bpy.context.collection.objects.link(self.obj)
        if parent:
            self.obj.parent = parent.obj
        self.obj.location = self.center - parent.center if parent else self.center
        self.vertices, self.faces, self.uvs, self.smooth = [], [], [], []

    def face(self, ids, material, uv, smooth=True):
        self.faces.append(tuple(ids))
        self.smooth.append(smooth)
        for u, v in uv:
            # Border bleed protection for GPU mipmaps
            self.uvs.append(((material % 4 + .04 + u * .92) / 4,
                             (3 - material // 4 + .04 + v * .92) / 4))

    def finish(self):
        self.mesh.from_pydata([v - self.center for v in self.vertices], [], self.faces)
        uv = self.mesh.uv_layers.new()
        for loop, coord in zip(uv.data, self.uvs):
            loop.uv = coord
        for face, smooth in zip(self.mesh.polygons, self.smooth):
            face.use_smooth = smooth
        self.mesh.materials.append(MATERIAL)
        self.mesh.update()

    def loft(self, rows, tile, n=16, power=1., fold=0, wave=0):
        """Rounded cross-sections (z, x, y, rx, ry). Ring seams face forward."""
        contour = []
        for i in range(n):
            t = i * 2 * pi / n + pi / 2
            contour.append((copysign(abs(cos(t)) ** power, cos(t)),
                            copysign(abs(sin(t)) ** power, sin(t)), t))
        rings = []
        for j, (z, x, y, rx, ry) in enumerate(rows):
            ring = []
            for a, b, t in contour:
                scale = 1 + fold * (.54 * sin(6 * t + .78 * j) + .42 * cos(9 * t - j))
                height = z + wave * sin(2 * t + j * .62)
                ring.append(len(self.vertices))
                self.vertices.append(Vector((x + a * rx * scale, y + b * ry * scale, height)))
            if rings:
                for i in range(n):
                    f = (i + 1) % n
                    v, w = (j - 1) / (len(rows) - 1), j / (len(rows) - 1)
                    u1, u2 = i / n, (i + 1) / n
                    self.face([rings[-1][i], rings[-1][f], ring[f], ring[i]],
                              tile, [(u1, v), (u2, v), (u2, w), (u1, w)])
            rings.append(ring)
        caps = [(.5 + a * .49, .5 + b * .49) for a, b, t in contour]
        self.face(reversed(rings[0]), tile, reversed(caps), False)
        self.face(rings[-1], tile, caps, False)

    def case(self, t, x, y, z, w, d, h, radius=.007, n=12):
        """Bevelled enclosure or webbing segment."""
        r = min(radius, w / 4, d / 4, h / 4)
        self.loft([(z + dz, x, y, w / 2 - inset, d / 2 - inset)
                   for dz, inset in [(-h / 2, r), (-h / 2 + r, 0),
                                     (h / 2 - r, 0), (h / 2, r)]], t, n, .28)

    def cord(self, t, r, coords, n=6):
        path = [Vector(p) for p in coords]
        axis = None
        for j, point in enumerate(path):
            direction = (path[min(j + 1, len(path) - 1)] - path[max(0, j - 1)]).normalized()
            if axis is None:
                axis = direction.orthogonal()
            normal = direction.cross(axis).normalized()
            axis = normal.cross(direction)
            base = len(self.vertices)
            for i in range(n):
                angle = 2 * pi * i / n
                self.vertices.append(point + r * (cos(angle) * axis + sin(angle) * normal))
            if j == 0:
                continue
            for i in range(n):
                a, b = base + i, base + (i + 1) % n
                u, v = i / n, (i + 1) / n
                self.face((a - n, b - n, b, a), t, [(u, 0), (v, 0), (v, 1), (u, 1)])


def profile(part, tile, x, rows, **options):
    part.loft([(z, x, y, w, d) for z, y, w, d in rows], tile, **options)


def band(part, tile, x, y, z, rx, ry, h, n=12):
    profile(part, tile, x, [(z - h / 2, y, rx, ry), (z + h / 2, y, rx, ry)], n=n)


def gem(part, x, y, z, r, front=False):
    for t, a, b, dy in [(GOLD, .59, 1.1, 0), (SKY, .46, .95, .006), (ICE, .24, .7, .011)]:
        center = y + (dy if front else -dy)
        part.loft([(z-r*b, x, center, .001, .001),
                   (z, x, center, a*r, .012), (z+r*b, x, center, .001, .001)],t,4)


def ribbon(part, tile, rows, trim, amplitude=.012):
    """Drape with pleats, variable widths and a pointed hem. Rows start at the tip."""
    prev = None
    for j, (x,y,z,w,tilt) in enumerate(rows):
        current = []
        for k in range(13):
            u = k/12
            t = u*2 - 1
            fold = sin(t*6+j*.83)*amplitude + t*t*.019
            current.append(len(part.vertices))
            part.vertices.append(Vector((x+w*t,y+fold,z+tilt*t)))
        if prev:
            for k in range(12):
                u, v = k/12, (k+1)/12
                a, b = (j-1)/(len(rows)-1), j/(len(rows)-1)
                part.face([prev[k],prev[k+1],current[k+1],current[k]],tile,
                          [(u,a),(v,a),(v,b),(u,b)])
        prev = current
    for k in [0,12]:
        start = current[0]-13*(len(rows)-1)+k
        part.cord(trim,.0038,[part.vertices[start+13*j] for j in range(len(rows))])


def star_pin(part, x, y, z, r):
    for j in range(6):
        a = j*pi/3
        def at(l,w=0):
            return x+r*(l*sin(a)+w*cos(a)), y, z+r*(l*cos(a)-w*sin(a))
        part.cord(GOLD, .0049, [at(.07), at(.98)])
        part.cord(ICE, .0037, [at(.8,.21), at(.52), at(.8,-.21)])
    gem(part,x,y-.005,z,r*.42)


# Slender hourglass ribcage & corset foundation (in millimetres).
# Twin voluptuous teardrop breast hemispheres are sculpted explicitly in fit() & neckline()
# rather than stretching a single flat-topped barrel across the entire chest!
#                 height, half-width, front, back
COAT = np.array([(1180,121, 95,89),(1200,126,102,94),(1220,133,112,100),
                 (1240,143,128,105),(1260,155,144,108),(1280,164,152,110),
                 (1300,169,155,112),(1320,171,154,113),(1340,171,148,113),
                 (1360,170,139,112),(1380,169,127,110),(1400,170,113,107),
                 (1420,174, 98,102),(1436,172, 88,95),(1450,154, 79,86),
                 (1463,118, 70,76),(1478, 70, 61,62)]) / 1000


def _smooth01(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3.0 - 2.0 * t)


def section(z,knots=COAT):
    """Cubic Hermite profile, including nonuniform sample spacing."""
    i = min(len(knots)-2,max(0,np.searchsorted(knots[:,0],z)-1))
    a,b,c,d = knots[max(0,i-1)],knots[i],knots[i+1],knots[min(i+2,len(knots)-1)]
    h = c[0]-b[0]
    t = (z-b[0])/h
    m = h*(c-b)/(c[0]-b[0])
    n = h*(d-b)/(d[0]-b[0])
    return ((1-t)**2*((1+2*t)*b+t*m) + t*t*((3-2*t)*c-(1-t)*n))[1:]


def bust_mound(x, z):
    """Anatomical dual-teardrop bust volume: rounded gravity-loaded lower pole,
    smooth ski-slope upper pole from the collarbone, and distinct L/R separation.
    """
    ax = abs(x)
    apex_z = 1.298
    if z < 1.218 or z > 1.438:
        return 0.0
    if z <= apex_z:
        # Plush rounded underbust overhang & crisp underbust fold tucking into corset
        u = max(0.0, min(1.0, (apex_z - z) / 0.068))
        vert = max(0.0, 1.0 - u * u) ** 0.68 * _smooth01((z - 1.220) / 0.026)
    else:
        # Natural gravity-loaded teardrop upper pole sloping cleanly up toward clavicle
        u = (z - apex_z) / 0.076
        vert = exp(-(u ** 1.75)) * _smooth01((1.434 - z) / 0.036)
    # Twin rounded cups peaking at |x| ~ 62mm, zero at sternum centerline x=0, tapering before axilla
    cup = (1.0 - exp(-((ax / 0.034) ** 2))) * exp(-(((ax - 0.061) / 0.058) ** 2))
    side_swell = 0.22 * exp(-(((ax - 0.102) / 0.036) ** 2)) * _smooth01((1.365 - z) / 0.06)
    return 0.072 * vert * (cup + side_swell)


def fit(x,z,width,front):
    t = min(1.0, abs(x) / max(1e-4, width))
    arc = max(0.0, 1.0 - t * t) ** 0.5
    return arc * front + bust_mound(x, z) * max(0.0, 1.0 - t ** 3.2)


def opening(z):
    # Deepened, graceful V-neck framing the inner curves of both breasts & cleavage valley
    return (.059-max(z-1.450,0))*sin(min(pi/2,max(0,(z-1.318)*10.5)))


def neckline(part,levels):
    """Sculpt 3D inner-breast hemispheres, deep sternum cleavage valley & collarbones, then roll into the neck."""
    n=32
    rows=[(z,opening(z)+.0028,None) for z in levels if 1.321<=z<=1.451]
    rows.extend([(1.463,.064,.068),(1.478,.055,.060),(1.492,.045,.055),
                 (1.506,.040,.053),(1.526,.038,.053),(1.550,.039,.057),(1.575,.041,.061)])
    for j,(z,r,neck) in enumerate(rows):
        if neck is None:
            width,front,_=section(z)
        ring=[]
        for i in range(n+1):
            t=2*i/n-1
            x=t*r
            if neck is None:
                # Deep, plush 3D sternum cleavage cleft between the inner breast mounds
                # (keeps y >= 0.128m across z in 1.32..1.36 so coat-motion uniform region stays valid!)
                cleavage_depth = .021*exp(-((z-1.356)/.048)**2-(x/.015)**2)
                suprasternal = .005*exp(-((z-1.432)/.020)**2-(x/.014)**2)
                inner_swell = .008*exp(-((z-1.345)/.044)**2-((abs(x)-.034)/.018)**2)
                clavicle = .0028*exp(-((z-1.438)/.011)**2-((abs(x)-.036)/.022)**2)
                y=fit(x,z,width,front)-.0018-cleavage_depth-suprasternal+inner_swell+clavicle
            else:
                y=.010+(neck-.010)*max(0,1-t*t)**.5
                # Subtle sternocleidomastoid tendon contour on the neck
                y+=.0026*exp(-((abs(t)-.50)/.22)**2-((z-1.505)/.042)**2)
            ring.append(Vector((x,y,z)))
        for i in range(1,12):
            a=pi*i/12
            ring.append(Vector((r*cos(a),.008-r*sin(a),z)))
        base=len(part.vertices)
        part.vertices.extend(ring)
        if not j:
            continue
        for i in range(len(ring)):
            a,b=base+i,base+(i+1)%len(ring)
            ids=[a-len(ring),a,b,b-len(ring)]
            if i<n and neck is None:
                uv=[(.206+.76*k/n,(part.vertices[q].z-1.309)/.178)
                    for k,q in zip((i,i,i+1,i+1),ids)]
            else:
                uv=[(.06+.05*(k//2), max(0,(part.vertices[q].z-1.41)/.163))
                    for k,q in enumerate(ids)]
            part.face(ids,SKIN,uv)


def clasp(part):
    """A shallow icy brooch on a curved base, with a flush bezel."""
    center=1.305
    tiers=[(.017,.022,.003),(.014,.019,.006),(.008,.015,.009),(.002,.008,.011)]
    rings=[]
    for rx,rz,lift in tiers:
        ring=[]
        for i in range(8):
            t=i*pi/4
            x=rx*sin(t)/(abs(sin(t))+abs(cos(t)))
            z=center+rz*cos(t)/(abs(sin(t))+abs(cos(t)))
            width,front,_=section(z)
            y=fit(x,z,width,front)+lift
            ring.append(len(part.vertices))
            part.vertices.append(Vector((x,y,z)))
        rings.append(ring)
    for j,tile in enumerate([GOLD,SKY,ICE]):
        for i in range(8):
            k=(i+1)%8
            part.face([rings[j][i],rings[j][k],rings[j+1][k],rings[j+1][i]],
                      tile,[(.1,.1),(.88,.1),(.88,.86),(.1,.86)],False)
    part.face(rings[-1],ICE,[(.5+.4*sin(i*pi/4),.5+.4*cos(i*pi/4)) for i in range(8)])


def jacket(part):
    # Each half runs from the bound front opening around the flank to the
    # back seam. Gold braid is woven directly into the cloth, not a raised
    # cord. Both colours thus follow the same silhouette and normals.
    levels=[1.181,1.194,1.202,1.209,1.215,1.221,1.226,1.231,1.235,1.239,1.244,1.249,
            1.255,1.261,1.267,1.273,1.279,1.285,1.291,1.297,1.302,1.307,1.312,1.317,1.321,1.331,1.341,1.352,
            1.363,1.374,1.385,1.396,1.407,1.418,1.428,1.437,1.445,1.451,
            1.457,1.463,1.469,1.474,1.478]
    seams={}
    for side in [-1,1]:
        prev=[]
        for j,z in enumerate(levels):
            width,front,rear=section(z)
            band=opening(z)
            spread=min(1,max(0,(z-1.211)/.241))
            span=.024+.096*spread**2*(3-2*spread)-band
            span=min(span,.84*width-band)
            roll=min(1,max(0,(z-1.30)/.021))
            hem=exp(-((z-1.206)/.015)**2)
            points=[]
            for u,edge,colour in [(0,-.0022,NAVY),(.10,.0017,NAVY),(.18,.0022,GOLD),
                                  (.25,.002,NAVY),(.64,.0018,NAVY),(.78,.0024,GOLD),
                                  (.93,.001,NAVY),(1,0,NAVY)]:
                x=band+u*span
                y=fit(x,z,width,front)
                points.append((x,y+edge*(roll if u==0 else 1),colour,u))
            angle=asin(min(.999,(band+span)/width))
            for k in range(1,16):
                t=k/15
                a=angle+(pi/2-angle)*t
                x=width*sin(a)
                y=fit(x,z,width,front)
                # A soft underarm fold is strongest under the stitched hem.
                y+=.0015*sin(6*pi*t+42*z)*sin(t*pi)**2*hem
                points.append((x,y,IVORY,t))
            # Back braid follows the shoulder blades, with the snow crest
            # mounted on the broad centre panel.
            center=min(width*.72,.018+.113*min(1,max(0,(z-1.226)/.212)))
            angle=asin(min(.999,(center+.014)/width))
            for k in range(1,12):
                t=k/11
                a=pi/2+(angle-pi/2)*t
                points.append((width*sin(a),-rear*cos(a),IVORY,t))
            for dx,tile in [(.005,NAVY),(-.004,GOLD),(-.014,NAVY)]:
                x=center+dx
                points.append((x,-rear*(1-(x/width)**2)**.5,tile,(.014-dx)/.028))
            for k in range(1,11):
                t=k/10
                x=(center-.014)*(1-t)
                points.append((x,-rear*(1-(x/width)**2)**.5,IVORY,t))
            ring=[]
            for i,(x,y,tile,u) in enumerate(points):
                at_seam=i==len(points)-1 or (not i and band==0)
                key=(j,i)
                if at_seam and key in seams:
                    ring.append(seams[key])
                else:
                    ring.append(len(part.vertices))
                    if at_seam:
                        seams[key]=ring[-1]
                    part.vertices.append(Vector((side*x*(1+.016*hem),y*(1+.021*hem),z)))
                if not i or not j:
                    continue
                if z<=1.215:
                    tile=GOLD if 1.202<z<=1.209 else NAVY
                uv0=points[i-1][3]
                if u<uv0:
                    uv0=0
                v=(levels[j-1]-levels[0])/(levels[-1]-levels[0])
                w=(z-levels[0])/(levels[-1]-levels[0])
                ids=(prev[i-1],ring[i-1],ring[i],prev[i])
                tex=[(uv0,v),(uv0,w),(u,w),(u,v)]
                if side<0:
                    ids=ids[::-1]
                    tex=tex[::-1]
                part.face(ids,tile,tex)
            prev=ring
    neckline(part,levels)
    clasp(part)


def shoulder_crest(part):
    """Project the embroidered seal and its raised pin onto the back panel."""
    start=len(part.vertices)
    part.vertices.append(Vector((0,-.134,1.334)))
    rings=[]
    for radius in [.32,.66,1.0]:
        ring=[]
        for i in range(32):
            a=i*pi/16
            ring.append(len(part.vertices))
            part.vertices.append(Vector((.07*radius*cos(a),-.134,1.334+.07*radius*sin(a))))
        for i in range(32):
            k=(i+1)%32
            ids=([rings[-1][i],ring[i],ring[k],rings[-1][k]] if rings
                 else [start,ring[i],ring[k]])
            part.face(ids,CREST,[(.5+part.vertices[n].x/.14,.5+(part.vertices[n].z-1.334)/.14) for n in ids])
        rings.append(ring)
    star_pin(part,0,-.14,1.332,.058)
    for p in part.vertices[start:]:
        width,_,rear=section(p.z)
        p.y+=.132-rear*(1-(p.x/width)**2)**.5


def cowl(part):
    # The folds are broad overlapping bands, tucked beneath the jaw.
    profile(part,RUBY,0,[(1.422,.003,.097,.095),(1.428,.005,.116,.101),
                         (1.44,.005,.128,.107),(1.452,.005,.132,.107),
                         (1.469,.004,.126,.103),(1.480,.004,.112,.096)],
            n=36,wave=.008,fold=.02)
    profile(part,CRIMSON,0,[(1.433,.004,.118,.103),(1.442,.005,.127,.111),
                            (1.450,.006,.133,.115),(1.459,.007,.131,.115),
                            (1.469,.008,.126,.112),(1.479,.008,.116,.104),
                            (1.488,.009,.114,.101),(1.496,.009,.108,.097),
                            (1.503,.010,.094,.088),(1.504,.009,.084,.082)],
            n=40,wave=.006,fold=.02)
    first=len(part.vertices)
    profile(part,CRIMSON,0,[(1.435,.005,.126,.110),(1.439,.006,.134,.115),
                            (1.447,.007,.138,.120),(1.456,.008,.137,.119),
                            (1.462,.007,.133,.116),(1.466,.006,.128,.111)],
            n=40,wave=.004,fold=.016)
    for point in part.vertices[first:]:
        point.z+=.125*point.x+.005*point.y


# From pelvis to waist in rest space. Positive Y is anterior. Both the
# trouser rise and the wrapped tunic sample this outline. Units here are mm.
#             height, half-width, front, back
RISE = np.array([(736,196, 98,110),(780,205,108,126),(815,211,112,139),
                 (851,211,115,155),(882,208,116,163),(912,204,115,162),
                 (948,192,111,151),(985,177,106,133),(1010,163,102,117),
                 (1035,149,98,106),(1055,139,96,99),(1080,131,93,94),
                 (1100,126,89,90)]) / 1000


def wrap_point(a,z,allowance):
    width,front,back=section(z,RISE)
    u,v=sin(a),cos(a)
    # Allow for the two trouser legs by carrying depth toward the side seam.
    depth=(front+back)/2
    return Vector(((width+allowance)*u, (front-back)/2 +
                   (depth+allowance)*v*(1+.34*u*u), z))


def peplum(part):
    # An asymmetric curved hem, high over the hip joints, longer at the
    # front and back. The gold welt and dark facing share the panel normals.
    count=56
    rows=[(0,NAVY),(.012,NAVY),(.042,GOLD),(.067,NAVY),(.112,NAVY),
          (.17,LINING),(.24,LINING),(.31,LINING),(.38,LINING),
          (.45,LINING),(.52,LINING),(.59,LINING),(.66,LINING),
          (.73,LINING),(.8,LINING),(.87,LINING),(.94,LINING),(1,LINING)]
    def seam(a,t):
        z0=.784+.105*sin(a)**2-.042*sin(a)*cos(a)-.011*(1-cos(a))
        z=z0*(1-t)+1.055*t
        return wrap_point(a,z,.005+.011*(1-t)**3)
    for j,(t,tile) in enumerate(rows):
        ring=[]
        for i in range(count):
            ring.append(len(part.vertices))
            part.vertices.append(seam(2*pi*i/count,t))
        if j:
            for i in range(count):
                k=(i+1)%count
                u=(i%14)/14
                v=rows[j-1][0]
                mat=tile
                if j>4 and i%28 in (5,6,7,20,21,22):
                    mat=NAVY
                part.face([prev[k],prev[i],ring[i],ring[k]],mat,
                          [(u+1/14,v),(u,v),(u,t),(u+1/14,t)])
        prev=ring
    # The two darts turn outwards following the hips.
    for sign in (-1,1):
        coords=[seam(sign*(.88-.47*t),t) for t,_ in rows[4:-1]]
        part.cord(GOLD,.0026,coords)
    hem_end=len(part.vertices)
    # Leave room for the torso to bend while the diagonal belt rides the hips.
    for j,(offset,tile) in enumerate([(-.029,LEATHER),(-.024,GOLD),
            (-.016,LEATHER),(-.006,RUBY),(.008,CRIMSON),(.021,LEATHER),
            (.025,GOLD),(.028,LEATHER)]):
        ring=[]
        for i in range(count):
            a=2*pi*i/count
            z=1.042+.029*sin(a)-.011*cos(a)+offset
            ring.append(len(part.vertices))
            part.vertices.append(wrap_point(a,z,.009))
        if j:
            for i in range(count):
                k=(i+1)%count
                part.face([prev[k],prev[i],ring[i],ring[k]],tile,
                          [(1,0),(0,0),(0,1),(1,1)])
        prev=ring
    part.case(GOLD,0,.117,1.032,.076,.014,.058,n=12)
    part.case(NAVY,0,.125,1.032,.068,.01,.049,n=12)
    gem(part,0,.13,1.032,.024,True)
    # Pair of fasteners at the roots of the long coat tails.
    for side in (-1,1):
        part.case(LEATHER,side*.081,-.117,1.001,.063,.052,.058,.014)
        part.case(GOLD,side*.081,-.14,1.002,.053,.016,.017)
    return hem_end


def skirt_keys(part,start,end):
    """Lift just the cloth over the advancing leg. Include the gold piping."""
    part.obj.shape_key_add(name='Basis')
    for side,name in [(-1,'StrideL'),(1,'StrideR')]:
        key=part.obj.shape_key_add(name=name)
        for i in range(start,end):
            x,y,z=part.vertices[i]
            # Project across the centre seam so the lift has a smooth falloff.
            half=min(1,max(0,.5+side*x/.167))
            front=min(1,max(0,(y+.035)/.117))
            lift=half*half*(3-2*half)*front*front*(3-2*front)
            lift*=min(1,max(0,(.997-z)/.210))**1.45
            key.data[i].co+=Vector((.012*side,.103,.091))*lift


def bust_keys(part, start, end):
    """6 orthogonal soft-body shape keys (L/R x Vertical/Lateral/Depth) for DOA/Senran Kagura-style
    volume-preserving dual-breast jiggle physics and cleavage compression.
    """
    part.obj.shape_key_add(name='Basis')
    for side, suf in [(-1, 'L'), (1, 'R')]:
        k_vert = part.obj.shape_key_add(name='BustVertical' + suf)
        k_lat = part.obj.shape_key_add(name='BustLateral' + suf)
        k_dep = part.obj.shape_key_add(name='BustDepth' + suf)
        bx = side * 0.063
        bz = 1.300
        for i in range(start, end):
            x, y, z = part.vertices[i]
            if y < 0.045 or z < 1.220 or z > 1.425:
                continue
            fwd = _smooth01((y - 0.048) / 0.068)
            vert = _smooth01((z - 1.222) / 0.034) * (1.0 - _smooth01((z - 1.358) / 0.058))
            hemi = _smooth01((side * x - 0.007) / 0.036) * (1.0 - _smooth01((side * x - 0.138) / 0.040))
            w_raw = fwd * vert * hemi
            if w_raw <= 1e-5:
                continue
            apex = exp(-(((x - bx) / 0.066) ** 2 + ((z - bz) / 0.056) ** 2))
            w = w_raw * (0.32 + 0.68 * apex)

            # 1. Vertical bounce + natural teardrop pitch rotation & volume plump
            pitch_arm = (z - bz) / 0.055
            k_vert.data[i].co += Vector((0.0055 * side * w, -0.0115 * pitch_arm * w, 0.030 * w))

            # 2. Lateral sway (+weight = inward cleavage squeeze & push-up; -weight = outward sway)
            medial_guard = _smooth01((abs(x) - 0.014) / 0.028)
            cleavage_push = (1.0 - medial_guard * 0.45) * 0.010
            k_lat.data[i].co += Vector((-side * 0.022 * medial_guard * w, cleavage_push * w, 0.0045 * w))

            # 3. Fore-aft surge & volume-conserving squash/widen
            k_dep.data[i].co += Vector((-side * 0.005 * w, 0.020 * w, 0.0045 * w))


def build_gloved_hand(hand, s, x):
    """Sculpted winter courier glove with arched palm, angled opposable thumb, and cascade-curled fingers."""
    # Contoured wrist & arched palm tilted naturally inward toward the hip
    hand.loft([
        (.760, x - s * .009, .016, .018, .036),
        (.778, x - s * .006, .017, .024, .040),
        (.804, x - s * .002, .014, .026, .038),
        (.826, x,            .012, .024, .031),
        (.842, x,            .012, .025, .031),
    ], BLACK, 16, power=.86)
    # Gilded dorsal knuckle plate
    hand.cord(GOLD, .0024, [
        (x + s * .021, -.018, .774),
        (x + s * .025,  .014, .778),
        (x + s * .020,  .042, .776),
    ], 6)
    # Four cascade-curled fingers (Index -> Middle -> Ring -> Pinky) curving naturally inward (-s*X)
    finger_specs = [
        # (y_off, length, curl, r_base)
        ( .031, .060, .022, .0092),  # Index (gentlest curl)
        ( .012, .067, .028, .0098),  # Middle (longest)
        (-.006, .062, .033, .0092),  # Ring
        (-.023, .050, .037, .0080),  # Pinky (most curled)
    ]
    for fy, flen, fcurl, fr in finger_specs:
        y0 = .006 + fy
        hand.loft([
            (.766 - flen,        x - s * (.008 + fcurl),        y0 + .007, fr * .58, fr * .62),
            (.766 - flen * .72,  x - s * (.003 + fcurl * .74),  y0 + .005, fr * .78, fr * .82),
            (.766 - flen * .38,  x + s * (.003 - fcurl * .34),  y0 + .002, fr * .92, fr * .95),
            (.766,               x + s * .005,                  y0,        fr * 1.04, fr * 1.02),
            (.778,               x + s * .003,                  y0,        fr * 1.00, fr * .98),
        ], LEATHER, 10, power=.92)
    # Opposable thumb curving forward & inward from the thenar saddle
    hand.loft([
        (.744, x - s * .024, .053, .0065, .0072),
        (.760, x - s * .020, .056, .0095, .0098),
        (.782, x - s * .014, .050, .0120, .0125),
        (.804, x - s * .005, .036, .0155, .0145),
    ], BLACK, 10, power=.92)


def build():
    hips = Joint('RelayPelvis', (0, 0, .905))
    start=len(hips.vertices)
    end=peplum(hips)
    hips.finish()
    skirt_keys(hips,start,end)
    body = Joint('RelayTorso', (0, 0, 1.008), hips)
    # The waist tucks into the sash.
    profile(body,NAVY,0,[(1.006,-.006,.131,.093),(1.041,-.003,.130,.092),
            (1.063,0,.128,.091),(1.081,0,.124,.090),(1.105,0,.119,.088),
            (1.125,.001,.116,.086),(1.145,.002,.115,.085),
            (1.163,.004,.116,.086),(1.187,.005,.121,.089),
            (1.204,.004,.124,.091)],n=36,power=.97,fold=.009,wave=.002)
    jacket_start = len(body.vertices)
    jacket(body)
    jacket_end = len(body.vertices)
    for s in (-1,1):
        body.cord(GOLD,.0038,[(s*.044,.106,1.215),(s*.038,.090,1.186),(s*.027,.089,1.162),
                               (s*.050,.086,1.074),(s*.063,.088,1.045)])
        for k in range(3):
            band(body,GOLD,s*(.034+k*.004),.095,1.114+k*.031,.006,.009,.012,8)
    shoulder_crest(body)
    # Two nested shawl folds slope in opposite directions across the neck.
    cowl(body)
    body.case(RUBY,-.123,-.092,1.453,.078,.101,.085,.019,16)
    body.case(GOLD,-.129,-.139,1.455,.058,.018,.044,n=8)
    body.finish()
    bust_keys(body, jacket_start, jacket_end)

    # 2-link wave-articulated crimson scarf (RelayScarf -> RelayScarfTip)
    scarf = Joint('RelayScarf', (-.123,-.095,1.453), body)
    ribbon(scarf,SILK,[(-.264,-.365,1.025,.072,.006),(-.257,-.333,1.092,.066,.006),
                       (-.242,-.311,1.221,.067,.01),(-.209,-.285,1.325,.063,.011),
                       (-.187,-.206,1.411,.057,-.005),(-.125,-.123,1.456,.031,0)],RUBY)
    ribbon(scarf,CRIMSON,[(-.234,-.348,1.015,.050,.020),(-.187,-.302,1.125,.058,.015),
                          (-.171,-.272,1.28,.053,-.015),(-.148,-.191,1.399,.049,0),
                          (-.122,-.124,1.454,.024,0)],GOLD)
    scarf.finish()

    scarf_tip = Joint('RelayScarfTip', (-.260,-.355,1.040), scarf)
    ribbon(scarf_tip,SILK,[(-.349,-.543,.588,.003,0),(-.327,-.507,.658,.04,-.031),
                           (-.311,-.488,.754,.074,-.014),(-.302,-.465,.857,.085,.01),
                           (-.271,-.401,.967,.078,.006),(-.262,-.358,1.048,.070,.006)],RUBY)
    ribbon(scarf_tip,CRIMSON,[(-.253,-.375,.908,.003,0),(-.22,-.329,.989,.046,.023),
                              (-.232,-.345,1.036,.048,.018)],GOLD)
    scarf_tip.finish()

    for s, suffix in [(-1,'L'),(1,'R')]:
        # 2-link wave-articulated brocade coat-tails (RelayTailL/R -> RelayTailTipL/R)
        tail = Joint('RelayTail'+suffix, (.083*s,-.085,1.023), body)
        dz = .117 if s < 0 else 0
        z_split = .695 + dz * .5
        ribbon(tail,TAIL if s<0 else NAVY,[
            (s*.146,-.292,z_split-.018,.056,s*.02),
            (s*.143,-.283,.721+dz*.58,.057,s*.02),
            (s*.118,-.235,.819+dz*.3,.052,s*.016),
            (s*.112,-.19,.91,.072,s*.012),
            (s*.082,-.13,.99,.073,s*.026)],GOLD)
        ribbon(tail,NAVY,[
            (s*.168,-.246,z_split-.012,.062,s*.016),
            (s*.161,-.241,.718+dz*.4,.061,s*.016),
            (s*.123,-.16,.868,.074,s*.019),
            (s*.119,-.091,.989,.055,0)],GOLD)
        tail.finish()

        tail_tip = Joint('RelayTailTip'+suffix, (s*.146,-.285,z_split), tail)
        ribbon(tail_tip,TAIL if s<0 else NAVY,[
            (s*.236,-.389,.336+dz,.003,0),
            (s*.201,-.366,.433+dz,.049,-s*.04),
            (s*.166,-.333,.538+dz,.077,-s*.021),
            (s*.149,-.31,.621+dz,.057,s*.02),
            (s*.145,-.288,z_split+.016,.056,s*.02)],GOLD)
        ribbon(tail_tip,NAVY,[
            (s*.285,-.277,.476+dz,.002,0),
            (s*.229,-.267,.582+dz,.078,.008),
            (s*.164,-.243,z_split+.012,.061,s*.016)],GOLD)
        gem(tail_tip,s*.236,-.391,.321+dz,.026)
        tail_tip.finish()

        arm = Joint('RelayArm'+suffix,(s*.172,-.003,1.416),body)
        # Sleek contoured shoulder yoke hugging the upper sleeve smoothly
        arm.loft([(1.348,s*.191,-.004,.066,.070),(1.360,s*.189,-.004,.068,.072),
                  (1.386,s*.184,-.004,.067,.071),(1.410,s*.177,-.004,.065,.068),
                  (1.430,s*.169,-.004,.060,.063),(1.447,s*.158,-.004,.054,.056),
                  (1.459,s*.144,-.004,.044,.048),(1.466,s*.130,-.004,.024,.030),
                  (1.468,s*.121,-.004,.012,.017)],NAVY,32)
        band(arm,GOLD,s*.190,-.004,1.353,.068,.072,.006,32)
        for pt in arm.vertices:
            pt.z+=(s*pt.x-.188)*.36*max(0,1-(pt.z-1.348)/.074)
        for k in (-1,1):
            arm.cord(GOLD,.0026,[(s*.120,k*.046-.005,1.453),
                (s*.147,k*.057-.005,1.434),(s*.181,k*.064-.005,1.417),
                (s*.208,k*.058-.005,1.393),(s*.223,k*.054-.005,1.377)])
        if s>0:
            first = len(arm.vertices)
            for tile,z,w,h in [(NAVY,1.265,.062,.044),(GOLD,1.246,.0625,.005),
                               (CRIMSON,1.28,.063,.011)]:
                band(arm,tile,.201,-.008,z,w,w+.003,h,24)
            gem(arm,.201,.060,1.26,.020,True)
            for point in arm.vertices[first:]:
                point.z -= .18*(point.x-.201)
        arm.finish()

        x = s*.228
        fore = Joint('RelayElbow'+suffix,(s*.226,-.013,1.128),arm)
        # Piped gauntlet ending cleanly at the articulated wrist joint
        start=len(fore.vertices)
        profile(fore,NAVY,x,[(.826,.012,.036,.041),(.848,.011,.045,.045),
                             (.878,.008,.047,.050),(.911,.006,.049,.052),
                             (.948,.004,.052,.055),(.966,.004,.056,.059)],n=20)
        band(fore,GOLD,x,.004,.962,.057,.060,.008,20)
        band(fore,RUBY,x,.01,.858,.047,.050,.019,20)
        band(fore,GOLD,x,.01,.846,.046,.048,.006,20)
        gem(fore,x,.059,.913,.018,True)
        for p in fore.vertices[start:]:
            p.z+=min(1,max(0,(p.z-.89)/.07))*(s*p.x-.228)*.44
        fore.finish()

        # Articulated wrist & cascade-curled gloved hand
        hand = Joint('RelayHand'+suffix, (x, .012, .826), fore)
        build_gloved_hand(hand, s, x)
        hand.finish()

        x = .093*s
        thigh = Joint('RelayHip'+suffix,(x,0,.905),hips)
        thigh.obj.data=None
        shin = Joint('RelayKnee'+suffix,(x,.014,.51),thigh)
        start=len(shin.vertices)
        profile(shin,BOOT,x,[(.104,-.013,.048,.051),(.134,-.014,.05,.055),
                             (.166,-.014,.049,.059),(.182,-.014,.051,.061),
                             (.209,-.016,.049,.055),(.245,-.02,.046,.054),
                             (.288,-.021,.051,.059),(.324,-.021,.058,.073),
                             (.357,-.016,.063,.078),(.389,-.011,.065,.078),
                             (.421,-.005,.067,.078)],n=24)
        profile(shin,IVORY,x,[(.388,-.011,.066,.079),(.401,-.008,.068,.081),
                              (.42,-.005,.069,.08),(.436,-.003,.07,.081)],n=24)
        band(shin,GOLD,x,-.003,.432,.071,.082,.008,24)
        band(shin,GOLD,x,-.01,.392,.068,.08,.005,24)
        band(shin,RUBY,x,-.014,.177,.053,.062,.025,20)
        band(shin,GOLD,x,-.014,.191,.053,.062,.006,20)
        for side in (-1,1):
            shin.cord(GOLD,.0023,[(x,-.014+side*.057,.189),(x,-.021+side*.055,.245),
                                  (x,-.021+side*.061,.29),(x,-.021+side*.074,.325),
                                  (x,-.016+side*.079,.357),(x,-.011+side*.079,.391)])
        gem(shin,x,.078,.408,.021,True)
        for p in shin.vertices[start:]:
            p.z+=min(1,max(0,(p.z-.305)/.085))*(.28*p.y+.22*(s*p.x-.093))
        shin.finish()

        # Ankle & heel section (grounded at z=0.002m) + articulated forefoot toe-box (RelayToeL/R)
        boot = Joint('RelayAnkle'+suffix,(x,-.012,.103),shin)
        boot.case(BLACK,x,-.048,.024,.092,.082,.044,n=12)
        boot.case(GOLD,x,-.048,.026,.094,.084,.008,n=12)
        profile(boot,BLACK,x,[(.002,-.010,.048,.058),(.018,-.008,.052,.064),
                              (.036,.004,.055,.076)],n=18,power=.78)
        profile(boot,LEATHER,x,[(.036,.008,.056,.082),(.068,.012,.055,.088),
                                (.102,.006,.053,.086),(.137,-.009,.050,.069),
                                (.167,-.014,.045,.057)],n=20,power=.83)
        for j in range(3):
            boot.cord(NAVY,.005,[(x-.046,.102-j*.020,.085+j*.017),
                                  (x,.136-j*.029,.098+j*.017),
                                  (x+.046,.102-j*.020,.085+j*.017)])
        gem(boot,x,-.089,.092,.026)
        boot.finish()

        toe = Joint('RelayToe'+suffix, (x, .052, .034), boot)
        profile(toe,BLACK,x,[(.002,.104,.051,.078),(.016,.106,.058,.082),
                             (.032,.082,.062,.106),(.040,.072,.063,.116)],n=18,power=.76)
        profile(toe,LEATHER,x,[(.037,.074,.063,.118),(.062,.072,.060,.112),
                               (.080,.060,.056,.096)],n=18,power=.83)
        band(toe,GOLD,x,.074,.042,.066,.122,.008,18)
        toe.finish()

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from relay_fit import add_suit
    add_suit(Joint, DENIM, IVORY, NAVY)
    from portrait import add_head
    add_head(body.obj)
    from animations import add_animations
    add_animations()


build()
if '--blend' in sys.argv:
    fit_rig = bpy.data.objects['RelayFit']
    bpy.context.view_layer.update()
    for pbone in fit_rig.pose.bones:
        target = bpy.data.objects.get('Relay' + pbone.name[3:])
        if target:
            pbone.bone.use_inherit_rotation = False
            cl = pbone.constraints.new('COPY_LOCATION')
            cl.target = target
            cl.target_space = 'WORLD'
            cl.owner_space = 'WORLD'
            cr = pbone.constraints.new('COPY_ROTATION')
            cr.target = target
            cr.target_space = 'WORLD'
            cr.owner_space = 'WORLD'
            cr.mix_mode = 'AFTER'
    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[sys.argv.index('--blend') + 1]).resolve()))
    for pbone in fit_rig.pose.bones:
        pbone.bone.use_inherit_rotation = True
        for c in list(pbone.constraints):
            pbone.constraints.remove(c)
    bpy.context.view_layer.update()
# Keep the coarse editable cage in the source file. Bake only its
# subdivision for glTF, preserving expression keys and NLA animations.
suit = bpy.data.objects['RelaySuit']
bpy.context.view_layer.objects.active=suit
bpy.ops.object.modifier_apply(modifier=suit.modifiers[0].name)
gltf_props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
color_kw = ({'export_vertex_color': 'ACTIVE', 'export_all_vertex_colors': False}
            if 'export_vertex_color' in gltf_props else {'export_colors': True})
bpy.ops.export_scene.gltf(
    filepath=str(OUT),
    export_format='GLB',
    export_animations=True,
    export_animation_mode='NLA_TRACKS',
    export_anim_slide_to_zero=True,
    export_morph=True,
    export_morph_normal=True,
    export_cameras=False,
    export_lights=False,
    export_yup=True,
    **color_kw,
)
print('Exported animated courier:', OUT.stat().st_size, 'bytes')
