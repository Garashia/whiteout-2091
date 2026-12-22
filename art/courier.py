"""Build the Northern Relay heroine with Blender 4.3 in factory mode.

From the project root:
  blender -b --factory-startup --python-exit-code 1 --python art/courier.py
Add -- --blend /path/to/courier.blend to save an editable, packed source.
Requires NumPy and Pillow. Units are metres. Local forward is +Y.
"""
import sys
import tempfile
from pathlib import Path
from math import pi, sin, cos, copysign, exp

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
    ("ff2542", .56, .01), ("ffdccb", .67, .0),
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
            intensity = 1 - .14*np.exp(-y/24)
        shade = rgb * intensity[:, :, None]
        if i == SKIN:
            # Painted occlusion beneath the jaw and against the collar.
            shade -= (1-np.clip((v-.32)/.12,0,1))[:,:,None] * (4,37,31)
            shade -= np.clip((v-.52)/.24,0,1)[:,:,None] * (9,38,29)
            # Right side of the same tile follows the inset at the neckline.
            # The soft centre shadow fades into the collarbone under the scarf.
            s = (u-.58)/.35
            warmth = .9*np.exp(-((v-.30)/.17)**2) + .72*np.abs(s)**7
            hollow = np.exp(-(s/(.117+.36*(1-v)))**2) * np.clip((v-.49)*3.5,0,1)
            light = np.exp(-((abs(s)-.57)/.34)**2 - ((v-.66)/.25)**2)
            inset = rgb - warmth[:,:,None]*(32,68,58) - hollow[:,:,None]*(48,93,77)
            inset += light[:,:,None]*(4,13,14)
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

    def loft(self, rows, tile, n=16, power=1., fold=0, wave=0, neckline=False):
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
                depth = y + b * ry * scale
                if neckline and b > 0 and 1.30 < z < 1.45:
                    # Recess the inner facing behind the two lapels.
                    depth -= .026 * max(0, 1-(a*rx/.096)**2)
                self.vertices.append(Vector((x + a * rx * scale, depth, height)))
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

    def badge(self, tile, x, y, z, r):
        circle = [(cos(i*pi/16),sin(i*pi/16)) for i in range(32)]
        start = len(self.vertices)
        self.vertices.extend(Vector((x + a*r,y,z + b*r)) for a,b in circle)
        self.face(range(start,start+32),tile,
                  [(.5+.5*a,.5+.5*b) for a,b in circle],False)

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


def neckline(part):
    """One curved surface from the tunic opening up through the neck."""
    # Height, half-width, front depth, sternum inset. The last four
    # sections roll around the neck inside the scarf.
    rows = [(1.306,.004,.153,.003), (1.322,.015,.157,.007),
            (1.342,.027,.154,.009), (1.360,.037,.147,.007),
            (1.378,.046,.135,.004), (1.397,.055,.121,.0015),
            (1.418,.064,.106,0), (1.441,.069,.088,0),
            (1.46,.063,.071,0), (1.479,.050,.057,0),
            (1.531,.037,.051,0), (1.573,.041,.060,0)]
    border = []
    n = 16
    for j,(z,width,front,dip) in enumerate(rows):
        ring = []
        for i in range(n+1):
            t = 2*i/n-1
            x = t * width
            wrap = min(1,max(0,(z-1.434)/.045))
            depth = front - .006*t*t - dip * exp(-(x/.010)**2)
            depth += wrap * (.01+(front-.01)*(1-t*t)**.5-depth)
            ring.append(Vector((x,depth,z)))
        if j < 9:
            border.append(ring[-1])
        for i in range(1,12):
            # Exclude the endpoints shared with the front neck arc.
            a = pi*i/12
            ring.append(Vector((width*cos(a),.01-width*sin(a),z)))
        base = len(part.vertices)
        part.vertices.extend(ring)
        if not j:
            continue
        for i in range(len(ring)):
            a,b = base+i, base+(i+1)%len(ring)
            ids = [a-len(ring),a,b,b-len(ring)]
            if i < n and j < 9:
                uv = [(.206+.76*k/n, (part.vertices[q].z-1.306)/.184)
                      for k,q in zip((i,i,i+1,i+1),ids)]
            else:
                uv = [(.06+.05*(k//2),max(0,(part.vertices[q].z-1.41)/.163))
                      for k,q in enumerate(ids)]
            part.face(ids,SKIN,uv)
    for side in (-1,1):
        # The bound edge overlaps the panel so the inset stays closed in profile.
        part.cord(NAVY,.011,[(side*(x+.003),y,z) for x,y,z in border],8)
        part.cord(GOLD,.0028,[(side*(x+.004),y+.010,z) for x,y,z in border])


def build():
    hips = Joint('RelayPelvis', (0, 0, .905))
    profile(hips, DENIM, 0, [(.802, .003, .076, .055), (.846, -.012, .147, .101),
                             (.902, -.013, .167, .111), (.966, -.008, .161, .11),
                             (1.025, 0, .136, .098), (1.084, 0, .117, .083)], n=24)
    hips.finish()
    body = Joint('RelayTorso', (0, 0, 1.008), hips)
    # Insulated tunic, fitted waist, cropped capelet with two-tone sleeves.
    profile(body, NAVY, 0, [(.918, -.009, .18, .132), (.95, -.012, .176, .126),
                            (1.008, 0, .157, .113), (1.053, 0, .144, .104),
                            (1.099, 0, .122, .093), (1.129, .004, .116, .085),
                            (1.148, .005, .123, .091), (1.162, .004, .119, .087),
                            (1.20, .006, .125, .092), (1.25, .008, .14, .102),
                            (1.309, .02, .157, .123), (1.342, .018, .163, .129),
                            (1.391, .012, .168, .114), (1.424, 0, .181, .095),
                            (1.455, -.004, .145, .083), (1.469, .003, .098, .068)],
            n=28, power=.91, fold=.024, wave=.004, neckline=True)
    neckline(body)
    profile(body, IVORY, 0, [(1.211, .005, .149, .112), (1.231, .006, .155, .116),
                            (1.271, .014, .154, .121), (1.317, .023, .167, .139),
                            (1.358, .014, .177, .139), (1.412, 0, .18, .115),
                            (1.437, 0, .174, .099), (1.461, -.006, .133, .076),
                            (1.469, .003, .084, .068)], n=32, fold=.03, wave=.008, neckline=True)
    band(body,NAVY,0,.006,1.224,.164,.125,.039,28)
    band(body,GOLD,0,.005,1.231,.166,.127,.007,28)
    # Central front seam and lapels taper from the shoulders to the middle clasp.
    body.cord(NAVY,.021,[(0,.12,1.226),(0,.147,1.292),(0,.149,1.306)],10)
    gem(body,0,.166,1.291,.033,True)
    for s in (-1,1):
        path = [(s*.018,.122,1.222),(s*.04,.14,1.292),(s*.061,.151,1.337),
                (s*.087,.123,1.387),(s*.132,.087,1.44),(s*.128,.028,1.46)]
        body.cord(NAVY,.018,path,10)
        body.cord(GOLD,.005,[(x,y+.016,z) for x,y,z in path])
        body.cord(GOLD,.005,[(s*.048,.112,1.222),(s*.027,.092,1.162),
                              (s*.051,.088,1.074),(s*.083,.102,.989)])
        for k in range(3):
            band(body,GOLD,s*(.034+k*.004),.098,1.114+k*.031,.006,.009,.012,8)
        # Fine shoulder braid, running beneath the snow crystal badge.
        body.cord(NAVY,.016,[(s*.14,-.067,1.449),(s*.129,-.093,1.398),
                              (s*.103,-.11,1.358),(s*.064,-.117,1.297),
                              (0,-.117,1.229)])
        body.cord(GOLD,.006,[(s*.14,-.081,1.449),(s*.129,-.105,1.398),
                              (s*.103,-.123,1.358),(s*.064,-.13,1.297),
                              (0,-.13,1.229)])
    body.badge(CREST,0,-.134,1.334,.07)
    # Round off the crest backing, using a medallion inset.
    star_pin(body,0,-.14,1.332,.058)
    # Broad fitted belt with ruby sash and left-hand pouch.
    band(body, LEATHER, 0, 0, 1.04, .163,.121,.075,28)
    for z in [1.007,1.074]:
        band(body, GOLD,0,0,z,.165,.122,.008,28)
    band(body, CRIMSON,0,0,1.034,.167,.123,.025,28)
    body.case(GOLD,0,.121,1.041,.095,.017,.071,n=12)
    body.case(NAVY,0,.131,1.041,.083,.012,.059,n=12)
    gem(body,0,.138,1.041,.033,True)
    # Cold-weather split tunic with a gold hem and short lap panels.
    profile(body, LINING, 0, [(.862,-.004,.194,.149),(.889,-.007,.191,.149),
                              (.947,-.009,.186,.137), (1.009,0,.16,.119)],
            n=28,wave=.007,power=.84)
    band(body,NAVY,0,-.005,.871,.205,.158,.04,28)
    band(body,GOLD,0,-.005,.866,.207,.16,.011,28)
    for side in [-1,1]:
        body.cord(GOLD,.004,[(side*.14,.108,.865),(side*.092,.124,.95),
                               (side*.047,.116,1.008)])
        body.cord(LEATHER,.019,[(side*.132,.109,.894),(side*.083,.127,.956),
                                (side*.037,.11,1.008)])
    body.case(LEATHER,.161,-.037,.975,.074,.102,.128)
    body.case(GOLD,.161,-.042,.997,.078,.102,.033)
    body.case(RUBY,.161,-.045,1.01,.08,.105,.043)
    body.cord(GOLD,.004,[(0,-.131,1.04),(.052,-.144,.976),(.101,-.13,.957),
                          (.14,-.108,.969),(.165,-.09,1.014)])
    # Folded high scarf, loop, knot and an icy brooch.
    profile(body,RUBY,0,[(1.431,.002,.097,.119),(1.448,.006,.133,.133),
                         (1.461,.01,.134,.113),(1.479,.01,.107,.098)],
            n=24, wave=.016, fold=.042)
    profile(body,CRIMSON,0,[(1.435,.01,.135,.133),(1.455,.008,.139,.131),
                            (1.474,.009,.12,.109),(1.483,.01,.115,.108),
                            (1.496,.01,.106,.098),(1.502,.01,.087,.086)],
            n=26, wave=.007, fold=.047)
    body.cord(CRIMSON,.018,[(.107,.068,1.468),(.059,.126,1.461),(0,.142,1.449),
                              (-.083,.117,1.433),(-.128,.082,1.45)],10)
    body.case(RUBY,-.123,-.092,1.453,.078,.101,.085,.019,16)
    body.case(GOLD,-.129,-.139,1.455,.058,.018,.044,n=8)
    body.cord(GOLD,.009,[(-.048,-.133,1.032),(0,-.15,.991),(.048,-.133,1.032)])
    gem(body,0,-.159,.994,.036)
    body.finish()

    scarf = Joint('RelayScarf', (-.123,-.095,1.453),body)
    ribbon(scarf,SILK,[(-.349,-.543,.588,.003,0),(-.327,-.507,.658,.04,-.031),
                        (-.311,-.488,.754,.074,-.014),(-.302,-.465,.857,.085,.01),
                        (-.271,-.401,.967,.078,.006),(-.257,-.333,1.092,.066,.006),
                        (-.242,-.311,1.221,.067,.01),(-.209,-.285,1.325,.063,.011),
                        (-.187,-.206,1.411,.057,-.005),(-.125,-.123,1.456,.031,0)],RUBY)
    ribbon(scarf,CRIMSON,[(-.253,-.375,.908,.003,0),(-.22,-.329,.989,.046,.023),
                           (-.187,-.302,1.125,.058,.015),(-.171,-.272,1.28,.053,-.015),
                           (-.148,-.191,1.399,.049,0),(-.122,-.124,1.454,.024,0)],GOLD)
    scarf.finish()

    for s, suffix in [(-1,'L'),(1,'R')]:
        # Split, asymmetrical brocade panels with a dark inner lining.
        tail = Joint('RelayTail'+suffix, (.083*s,-.085,1.023),body)
        dz = .103 if s < 0 else 0
        ribbon(tail,TAIL,[(s*.236,-.389,.336+dz,.003,0),
                           (s*.201,-.366,.433+dz,.073,-s*.04),
                           (s*.166,-.333,.538+dz,.111,-s*.021),
                           (s*.149,-.31,.621+dz,.115,s*.02),
                           (s*.147,-.283,.721+dz*.58,.121,s*.02),
                           (s*.129,-.235,.819+dz*.3,.12,s*.016),
                           (s*.112,-.19,.91,.094,s*.012),
                           (s*.082,-.13,.99,.073,s*.026)],GOLD)
        ribbon(tail,NAVY,[(s*.285,-.277,.476+dz,.002,0),(s*.229,-.267,.582+dz,.078,.008),
                           (s*.205,-.241,.718+dz*.4,.106,s*.016),(s*.17,-.16,.868,.099,s*.019),
                           (s*.119,-.091,.989,.055,0)],GOLD)
        gem(tail,s*.236,-.391,.321+dz,.026)
        tail.finish()

        arm = Joint('RelayArm'+suffix,(s*.172,-.003,1.416),body)
        arm.loft([(1.096,s*.226,-.015,.047,.049),(1.13,s*.226,-.013,.052,.056),
                  (1.153,s*.224,-.013,.048,.051),(1.17,s*.222,-.013,.057,.063),
                  (1.19,s*.217,-.012,.052,.056),(1.234,s*.211,-.009,.063,.066),
                  (1.306,s*.20,-.006,.066,.069),(1.381,s*.184,-.004,.072,.079),
                  (1.423,s*.17,-.003,.063,.069),(1.448,s*.163,0,.045,.049)],
                 IVORY,20,fold=.036,wave=.009)
        profile(arm,NAVY,s*.186,[(1.35,-.004,.081,.084),(1.377,-.005,.084,.087),
                                 (1.419,-.006,.078,.082),(1.447,-.005,.065,.067),
                                 (1.464,-.004,.041,.045)],n=20)
        band(arm,GOLD,s*.186,-.004,1.362,.085,.089,.012,18)
        band(arm,NAVY,s*.209,-.008,1.267,.071,.077,.061,18)
        band(arm,GOLD,s*.209,-.008,1.246,.072,.078,.009,18)
        band(arm,CRIMSON,s*.209,-.008,1.275,.073,.079,.018,18)
        gem(arm,s*.206,-.086,1.272,.039)
        gem(arm,s*.206,.072,1.272,.039,True)
        for side in [-1,1]:
            arm.cord(GOLD,.005,[(s*.157,side*.053,1.448),
                                (s*.202,side*.082,1.421),(s*.242,side*.059,1.389)])
        arm.finish()

        x = s*.229
        fore = Joint('RelayElbow'+suffix,(s*.226,-.013,1.128),arm)
        profile(fore,IVORY,x,[(.857,.009,.039,.041),(.889,.008,.044,.045),
                               (.942,.004,.048,.052),(.993,.002,.061,.06),
                               (1.018,0,.064,.065),(1.039,-.004,.055,.055),
                               (1.059,-.007,.062,.06),(1.091,-.012,.051,.054),
                               (1.134,-.014,.054,.054),(1.168,-.013,.036,.041)],
                n=18,fold=.056,wave=.008)
        profile(fore,NAVY,x,[(.833,.01,.041,.048),(.862,.01,.051,.053),
                              (.928,.006,.061,.065),(.959,.002,.068,.072)],n=16)
        band(fore,GOLD,x,.002,.953,.07,.074,.015,18)
        band(fore,GOLD,x,.01,.852,.052,.057,.013,16)
        band(fore,CRIMSON,x,.01,.869,.055,.059,.021,16)
        for side in [-1,1]:
            gem(fore,x,side*.06+.006,.921,.038,side>0)
        profile(fore,BLACK,x,[(.755,.017,.021,.039),(.776,.019,.029,.043),
                              (.809,.013,.031,.039),(.83,.012,.024,.031),
                              (.86,.012,.03,.032)],n=16,power=.88)
        for i in range(4):
            y = -.013+i*.019
            z = [.719,.701,.695,.706][i]
            fore.loft([(z,x-s*.026,y,.006,.008),(z+.011,x-s*.021,y,.01,.009),
                       (z+.036,x-s*.003,y,.011,.01),(.763,x+s*.009,y,.014,.011),
                       (.783,x+s*.004,y,.013,.011)],LEATHER,10)
            fore.cord(GOLD,.002,[(x+s*.023,y,.77),(x+s*.03,y,.79),(x+s*.024,y,.812)],5)
        fore.loft([(.744,x-s*.044,.05,.008,.009),(.764,x-s*.031,.061,.013,.012),
                   (.792,x-s*.017,.054,.014,.015),(.808,x,.036,.019,.017)],BLACK,10)
        fore.finish()

        x = .084*s
        thigh = Joint('RelayHip'+suffix,(x,0,.905),hips)
        profile(thigh,DENIM,x,[(.468,.021,.042,.042),(.502,.014,.053,.059),
                               (.533,.01,.059,.063),(.578,.006,.06,.071),
                               (.64,.01,.065,.079),(.717,.01,.078,.091),
                               (.79,0,.085,.104),(.845,-.006,.088,.106),
                               (.898,-.01,.083,.101),(.934,-.006,.074,.088),
                               (.962,0,.053,.063)],n=22,power=.93,fold=.014)
        thigh.cord(LINING,.006,[(s*.136,.039,.539),(s*.148,.031,.656),
                                 (s*.167,.025,.747),(s*.171,.016,.829),
                                 (s*.166,.004,.904)])
        if s>0:
            band(thigh,LEATHER,x,.009,.73,.084,.098,.039,20)
            band(thigh,GOLD,x,.009,.738,.085,.099,.007,20)
            gem(thigh,x,.108,.733,.03,True)
        thigh.finish()

        shin = Joint('RelayKnee'+suffix,(x,.014,.51),thigh)
        # Structured knee-high boots with a folded collar and gold piping.
        profile(shin,BOOT,x,[(.092,-.008,.047,.052),(.126,-.016,.051,.059),
                             (.159,-.018,.048,.056),(.179,-.015,.056,.065),
                             (.196,-.016,.052,.053),(.231,-.019,.047,.057),
                             (.304,-.018,.057,.066),(.368,-.011,.066,.079),
                             (.423,0,.067,.074),(.474,.008,.062,.065),
                             (.511,.016,.059,.066),(.533,.015,.054,.06),
                             (.546,.013,.031,.045)],n=18)
        profile(shin,IVORY,x,[(.409,.001,.071,.079),(.431,.003,.074,.085),
                              (.456,.006,.075,.086),(.493,.011,.078,.087)],
                n=20,wave=.01)
        band(shin,GOLD,x,.002,.418,.077,.086,.026,18)
        band(shin,GOLD,x,.011,.49,.082,.091,.027,18)
        band(shin,RUBY,x,-.016,.178,.059,.067,.034,18)
        band(shin,GOLD,x,-.016,.191,.06,.068,.009,18)
        for side in [-1,1]:
            shin.cord(GOLD,.004,[(x,-.016+side*.055,.182),(x,-.017+side*.058,.251),
                                  (x,-.012+side*.076,.34),(x,side*.074,.419)])
            gem(shin,x,.004+side*.089,.448,.049,side>0)
        shin.finish()

        boot = Joint('RelayAnkle'+suffix,(x,-.012,.103),shin)
        profile(boot,BLACK,x,[(.002,.1,.051,.081),(.016,.104,.058,.085),
                              (.032,.068,.063,.122),(.04,.051,.064,.14)],
                n=18,power=.76)
        boot.case(BLACK,x,-.05,.023,.092,.079,.046,n=12)
        boot.case(GOLD,x,-.05,.025,.094,.081,.008,n=12)
        profile(boot,LEATHER,x,[(.037,.051,.064,.143),(.064,.051,.061,.137),
                                (.081,.044,.059,.128),(.102,.012,.054,.096),
                                (.137,-.009,.05,.069),(.167,-.014,.045,.057)],
                n=20,power=.83)
        band(boot,GOLD,x,.051,.043,.069,.149,.008,18)
        for j in range(3):
            boot.cord(NAVY,.005,[(x-.046,.106-j*.021,.085+j*.017),
                                  (x,.142-j*.031,.098+j*.017),
                                  (x+.046,.106-j*.021,.085+j*.017)])
        gem(boot,x,-.089,.092,.026)
        boot.finish()

    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from portrait import add_head
    add_head(body.obj)


build()
if '--blend' in sys.argv:
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[sys.argv.index('--blend') + 1]).resolve()))
bpy.ops.export_scene.gltf(filepath=str(OUT), export_format='GLB', export_animations=False,
                          export_cameras=False, export_lights=False, export_yup=True)
print('Exported courier:', OUT.stat().st_size, 'bytes')
