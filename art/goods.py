"""Pictures of everything the shops sell, for the shelves and the bag of the interface.

Models each thing in Blender, lights them all with the same lamps and renders them
with Cycles. goods_sheet.py then lays the pictures on one sheet.

    uv run --with bpy --with pillow python art/goods.py OUT_DIR [--only a,b] [--part 0/2] [--size 256]
"""
import math
import random
import sys
import tempfile
from pathlib import Path

import bpy  # First: it brings bmesh and mathutils along.
import bmesh
from mathutils import Vector
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ARGS = sys.argv[1:]
OUT = Path(ARGS[0])
OPT = {ARGS[i][2:]: ARGS[i + 1] for i in range(1, len(ARGS) - 1, 2)}
SIZE = int(OPT.get('size', 256))
FONT = OPT.get('font', '/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc')
TMP = Path(tempfile.mkdtemp())
TAU = math.tau
R = random.Random(7)


def srgb(c):
    if isinstance(c, str):
        c = int(c.lstrip('#'), 16)
    v = [(c >> s & 255) / 255 for s in (16, 8, 0)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v]


# -- Materials --------------------------------------------------------------------------
def mat(color=0xffffff, rough=.5, metal=0., glass=0., sss=0., coat=0., bump=None, glow=0., image=None, vary=0., alpha=1., sheen=0., ior=1.45):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']
    rgb = (*srgb(color), 1)
    b.inputs['Base Color'].default_value = rgb
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = glass
    b.inputs['IOR'].default_value = ior
    b.inputs['Alpha'].default_value = alpha
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = .06
    b.inputs['Sheen Weight'].default_value = sheen
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (.12, .06, .03)
        b.inputs['Subsurface Scale'].default_value = .5
    if glow:
        b.inputs['Emission Color'].default_value = rgb
        b.inputs['Emission Strength'].default_value = glow
    source = None
    if image:
        t = n.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(str(image))
        l.new(t.outputs['Color'], b.inputs['Base Color'])
        source = t
    if vary:
        tex, mix = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeMix')
        tex.inputs['Scale'].default_value = 5
        tex.inputs['Detail'].default_value = 5
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs['Factor'].default_value = vary
        co = n.new('ShaderNodeTexCoord')
        l.new(co.outputs['Object'], tex.inputs['Vector'])
        ramp = n.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .36, .66
        ramp.color_ramp.elements[0].color = (.32, .24, .18, 1)
        l.new(tex.outputs['Fac'], ramp.inputs['Fac'])
        l.new(ramp.outputs['Color'], mix.inputs['B'])
        if source:
            l.new(source.outputs['Color'], mix.inputs['A'])
        else:
            mix.inputs['A'].default_value = rgb
        l.new(mix.outputs['Result'], b.inputs['Base Color'])
    if bump:
        scale, strength = bump
        tex, bp, co = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeBump'), n.new('ShaderNodeTexCoord')
        tex.inputs['Scale'].default_value = scale
        tex.inputs['Detail'].default_value = 6
        bp.inputs['Strength'].default_value = strength
        bp.inputs['Distance'].default_value = .04
        l.new(co.outputs['Object'], tex.inputs['Vector'])
        l.new(tex.outputs['Fac'], bp.inputs['Height'])
        l.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def glass(color=0xffffff, rough=.0):
    """A thin wall of glass: hardly there, but for what it mirrors."""
    return mat(color, .03, alpha=.16, coat=1)


def steel(color=0xd8dce0, rough=.22):
    return mat(color, rough, metal=1.)


def wood(color=0x9a6a3e, rough=.5):
    return mat(color, rough, vary=.55, bump=(14, .25))


# -- Shapes -------------------------------------------------------------------------------
def link(mesh, m, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    o = bpy.data.objects.new('o', mesh)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    if m:
        mesh.materials.append(m)
    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True
    return o


def lathe(pts, m, seg=72, **k):
    """pts: (radius, height) from the bottom up."""
    v, f, uv = [], [], []
    n = len(pts)
    for j in range(seg + 1):
        a = j / seg * TAU
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in pts]
    for j in range(seg):
        for i in range(n - 1):
            f.append((j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1))
            uv += [(j / seg, i / (n - 1)), ((j + 1) / seg, i / (n - 1)), ((j + 1) / seg, (i + 1) / (n - 1)), (j / seg, (i + 1) / (n - 1))]
    me = bpy.data.meshes.new('lathe')
    me.from_pydata(v, [], f)
    layer = me.uv_layers.new()
    for q, c in enumerate(uv):
        layer.data[q].uv = c
    # One closed skin, so that it can be cut and smoothed.
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5)
    b.to_mesh(me)
    b.free()
    return link(me, m, **k)


def ball(r, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), sub=4, rough=0., rough_size=.5):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    if rough:
        lump(o, rough, rough_size)
    return o


def lump(o, strength, size=.5):
    t = bpy.data.textures.new('n', 'CLOUDS')
    t.noise_scale = size
    d = o.modifiers.new('d', 'DISPLACE')
    d.texture, d.strength, d.texture_coords = t, strength, 'GLOBAL'
    return o


def box(size, m, loc=(0, 0, 0), rot=(0, 0, 0), r=.03, sub=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if m:
        o.data.materials.append(m)
    if sub:
        s = o.modifiers.new('s', 'SUBSURF')
        s.subdivision_type, s.levels, s.render_levels = 'SIMPLE', sub, sub
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method = min(r, min(size) * .49), 4, 'ANGLE'
    bpy.ops.object.shade_smooth()
    return o


def tube(points, r, m, closed=False, taper=None, cyclic_res=6):
    c = bpy.data.curves.new('c', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', r, cyclic_res, True
    s = c.splines.new('NURBS')
    s.points.add(len(points) - 1)
    for k, p in enumerate(points):
        s.points[k].co = (*p, 1)
        s.points[k].radius = taper(k / max(1, len(points) - 1)) if taper else 1
    s.use_endpoint_u, s.use_cyclic_u, s.order_u, s.resolution_u = not closed, closed, 4, 8
    o = bpy.data.objects.new('t', c)
    bpy.context.collection.objects.link(o)
    c.materials.append(m)
    return o


def slab(outline, h, m, loc=(0, 0, 0), rot=(0, 0, 0), r=.02):
    """An outline in the plane, given a thickness."""
    n = len(outline)
    v = [(x, y, 0) for x, y in outline] + [(x, y, h) for x, y in outline]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    me = bpy.data.meshes.new('slab')
    me.from_pydata(v, [], f)
    o = link(me, m, loc, rot, smooth=False)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method = r, 4, 'ANGLE'
    return o


def sheet(w, h, m, loc, rot=(0, 0, 0), bend=0., t=.012, cuts=24):
    """A thin leaf, slice or paper with a picture, bent like an arch."""
    v, f, uv = [], [], []
    for j in range(2):
        for i in range(cuts + 1):
            x = (i / cuts - .5) * w
            v.append((x, (j - .5) * h, bend * (1 - (2 * i / cuts - 1) ** 2)))
    n = cuts + 1
    for i in range(cuts):
        f.append((i, i + 1, n + i + 1, n + i))
        uv += [(i / cuts, 0), ((i + 1) / cuts, 0), ((i + 1) / cuts, 1), (i / cuts, 1)]
    me = bpy.data.meshes.new('sheet')
    me.from_pydata(v, [], f)
    layer = me.uv_layers.new()
    for q, c in enumerate(uv):
        layer.data[q].uv = c
    o = link(me, m, loc, rot)
    s = o.modifiers.new('s', 'SOLIDIFY')
    s.thickness = t
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments = t * .4, 3
    return o


def paint(w, h, draw, blur=0):
    im = Image.new('RGB', (w, h), '#ffffff')
    draw(ImageDraw.Draw(im), im)
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    p = TMP / f'{R.random()}.png'
    im.save(p)
    return p


def write(d, x, y, s, size, fill, w=None):
    f = ImageFont.truetype(FONT, size)
    if w and d.textlength(s, font=f) > w:
        f = ImageFont.truetype(FONT, int(size * w / d.textlength(s, font=f)))
    d.text((x, y), s, font=f, fill=fill, anchor='mm')


# -- Food parts ---------------------------------------------------------------------------
def disc(r, z, m, seg=64):
    return lathe([(0, z), (r * .98, z), (r, z - .01)], m, seg)


def bowl(outside=0x2a1a18, inside=0xf6efe2, rim=0xb8342a, r=1., h=.78):
    pts = [(.0, .05), (.40, .05), (.42, 0), (.47, 0), (.50, .09), (.72, .20), (.90, .42), (.98, h - .06)]
    lathe([(a * r, z) for a, z in pts], mat(outside, .18, coat=.8))
    lathe([(.98 * r, h - .06), (1.0 * r, h), (.985 * r, h + .012), (.955 * r, h)], mat(rim, .18, coat=.8))
    lathe([(.955 * r, h), (.86 * r, .42), (.66 * r, .24), (0, .16)], mat(inside, .18, coat=.8))


def plate(r=1.15, color=0xfaf8f3, rim=0x2f6ea8):
    lathe([(0, .04), (.62 * r, .04), (.64 * r, 0), (.68 * r, 0), (.70 * r, .05), (.98 * r, .16), (r, .175), (.985 * r, .19), (.72 * r, .085), (0, .075)], mat(color, .12, coat=1))
    if rim:
        tube([(math.cos(a / 48 * TAU) * r * .955, math.sin(a / 48 * TAU) * r * .955, .176) for a in range(48)], .012, mat(rim, .2, coat=1), closed=True)


def scatter(n, r, z, make, seed=1):
    q = random.Random(seed)
    for k in range(n):
        a, d = q.random() * TAU, math.sqrt(q.random()) * r
        make(math.cos(a) * d, math.sin(a) * d, z, q)


def egg_half(x, y, z, turn=0, s=.24):
    ball(s, mat(0xfdfaf4, .28, sss=.4, coat=.4), (x, y, z), (1.18, .92, .52), (.25, .1, turn))
    ball(s * .60, mat(0xf0861a, .14, sss=.5, coat=.9), (x, y, z + s * .28), (1.08, 1, .52), (.25, .1, turn))


def chashu(x, y, z, turn, tilt=.3, r=.36):
    def draw(d, im):
        im.paste('#c89a74', (0, 0, 256, 256))
        d.ellipse((2, 6, 254, 250), fill='#7a4324')
        d.ellipse((12, 16, 244, 240), fill='#c9946c')
        for wide, c in ((17, '#f0dcc6'), (5, '#d9b08c')):
            d.line([(128 + math.cos(t / 14) * (14 + t * .62) * (1 + .10 * math.sin(t / 5)), 128 + math.sin(t / 14) * (12 + t * .56)) for t in range(150)], fill=c, width=wide, joint='curve')
        for k in range(16):
            d.line([(40 + k * 12, 60 + k * 31 % 130), (58 + k * 11, 70 + k * 31 % 130)], fill='#ab7550', width=5)
    im = paint(256, 256, draw, 3)
    m = mat(0xffffff, .22, image=im, coat=.5, bump=(9, .3), sss=.15)
    n = 40
    o = slab([(math.cos(k / n * TAU) * r, math.sin(k / n * TAU) * r * .92) for k in range(n)], .06, m, (x, y, z), (tilt, .12, turn), .022)
    uv = o.data.uv_layers.new()
    for loop in o.data.loops:
        v = o.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = (v.x / r * .49 + .5, v.y / r * .52 + .5)


def negi(n, r, z, seed=3, color=0x7cb342):
    m, w = mat(color, .35, coat=.3), mat(0xe6efc6, .35, coat=.3)

    def one(x, y, h, q):
        bpy.ops.mesh.primitive_torus_add(major_radius=.040, minor_radius=.014, major_segments=18, minor_segments=8, location=(x, y, h + q.random() * .03), rotation=(q.random() * .9, q.random() * .9, 0))
        bpy.context.object.data.materials.append(m if q.random() < .7 else w)
        bpy.ops.object.shade_smooth()
    scatter(n, r, z, one, seed)


def noodles(color, z=.62, r=.72, n=64, thick=.026):
    m = mat(color, .25, coat=.5, sss=.2)
    q = random.Random(4)
    for k in range(n):
        a, off, w = q.random() * .7 - .35 + (k % 3) * 1.05, (q.random() * 2 - 1) * r * .8, q.random() * .1
        half = math.sqrt(max(.02, r * r - off * off))
        pts = []
        for i in range(9):
            t = i / 8 * 2 - 1
            x, y = t * half, off + math.sin(t * 5 + k) * .04
            pts.append((x * math.cos(a) - y * math.sin(a), x * math.sin(a) + y * math.cos(a), z + .05 + w * (1 - t * t) - .10 * t ** 4))
        tube(pts, thick, m)


def leaf(x, y, z, turn, m, s=.3, tilt=.4):
    o = sheet(s * 2, s, m, (x, y, z), (tilt, .1, turn), .06, .008)
    for v in o.data.vertices:
        t = v.co.x / s
        v.co.y *= max(.04, 1 - abs(t) ** 1.8)
    return o


def ikura(n, r, z, seed=2, cx=0, cy=0, size=.062):
    m = mat(0xf2571a, .05, glass=.45, sss=.5, coat=1)
    c = mat(0xc92a08, .2)

    def one(x, y, h, q):
        d = math.hypot(x, y) / max(r, .01)
        ball(size, m, (cx + x, cy + y, h + (1 - d * d) * .10 + q.random() * .03), sub=3)
        ball(size * .36, c, (cx + x + .01, cy + y - .014, h + (1 - d * d) * .10 + .02), sub=2)
    scatter(n, r, z, one, seed)


def rice(n, r, z, seed=5, dome=.18, squash=None):
    m = mat(0xfbf8f0, .32, sss=.35, coat=.25)
    ball(1, m, (0, 0, z - .06), (r * (squash or 1), r, dome + .08), sub=4, rough=.03, rough_size=.12)

    def one(x, y, h, q):
        d = math.hypot(x, y) / r
        o = ball(.034, m, (x * (squash or 1), y, h + dome * (1 - d * d) ** .5 if d < 1 else h), (1.9, 1, 1), (q.random(), q.random(), q.random() * 6), sub=2)
        return o
    scatter(n, r, z, one, seed)


def slices(kind, count, r, z, seed=1):
    looks = {'salmon': ('#f07a44', '#fbd0b4', 7), 'tuna': ('#c22f3c', '#d9606a', 5), 'saba': ('#8fa9b8', '#dfe8ec', 3), 'beef': ('#8a5230', '#c89a74', 6), 'pork': ('#a8572a', '#e0a060', 4), 'crab': ('#e2432e', '#fbece4', 5), 'hokki': ('#f3a9a0', '#fdf2ee', 2), 'lamb': ('#7c4430', '#b98264', 5), 'squid': ('#b5683c', '#e9b98a', 3)}
    a, b, lines = looks[kind]

    def draw(d, im):
        im.paste(a, (0, 0, 256, 128))
        for k in range(lines):
            x = (k + .5) * 256 / lines
            d.line([(x + 26, 0), (x - 6, 64), (x + 26, 128)], fill=b, width=9 if kind != 'crab' else 16)
        if kind == 'saba':
            for k in range(26):
                d.line([(k * 11, 0), (k * 11 + 14, 40)], fill='#2f4654', width=4)
        if kind == 'hokki':
            d.rectangle((0, 84, 256, 128), fill='#fdf4ef')
    m = mat(0xffffff, .16, image=paint(256, 128, draw, 2), coat=.7, sss=.15)
    q = random.Random(seed)
    for k in range(count):
        g = k / count * TAU
        sheet(.62, .34, m, (math.cos(g) * r, math.sin(g) * r, z + (k % 2) * .05), (.35 + q.random() * .2, .1, g + 1.57), .10, .045)


# -- The shelf ----------------------------------------------------------------------------
THINGS = {}


def thing(*ids, **turn):
    def keep(f):
        for i in ids:
            THINGS[i] = (f, turn)
        return f
    return keep


DRINKS = {'coffee': ('北の深煎り', '1d1714', 'c98a3a', 'f6e7cf', 150), 'corn': ('とうきびポタージュ', 'f0c23c', '5c8a34', '4a2f12', 160), 'cocoa': ('ゆきどけココア', '6a3f2c', 'f3ead9', 'ffffff', 160), 'tea': ('ミルクティー 白樺', 'e9dcc4', '8a6a4a', '5a3a26', 150), 'corntea': ('とうきび茶', 'e8e2c8', 'd8a32c', '4c5a2a', 130), 'shiruko': ('十勝おしるこ', '6b1f2c', 'e8c6b0', 'fff2e2', 170),
          'guarana': ('ガラナ 2091', '8c1c24', 'f2b632', 'ffe9b8', 150), 'haskap': ('ハスカップソーダ', '5b3f9a', 'e9a6d0', 'ffffff', 160), 'melon': ('メロンミルク', 'f29a4a', '6aa84f', 'ffffff', 160), 'cider': ('羊蹄の湧き水サイダー', '2f86c4', 'e8f6ff', 'ffffff', 150), 'apple': ('余市りんご 100', 'c33a2e', 'f3d67a', 'fff6e0', 170), 'milk': ('根釧ミルク', 'f4f7f8', '3a78c2', '1f3c6a', 140)}


@thing(*['can.' + k for k in DRINKS])
def can(id):
    key = id[4:]
    name, ground, band, ink, price = DRINKS[key]
    W, H = 1024, 640

    def draw(d, im):
        im.paste('#' + ground, (0, 0, W, H))
        for k in range(2):
            cx, s = (k + .5) * W / 2, len(key) + price
            if s % 3 == 0:
                d.ellipse((cx - H * .30, H * .32, cx + H * .30, H * .92), fill='#' + band)
            elif s % 3 == 1:
                d.polygon([(cx - W / 4 + t * W / 80, H * .66 + math.sin(t / 40 * TAU) * H * .10) for t in range(41)] + [(cx + W / 4, H), (cx - W / 4, H)], fill='#' + band)
            else:
                d.polygon([(cx - H * .34, H * .84), (cx - H * .05, H * .44), (cx + H * .08, H * .58), (cx + H * .17, H * .50), (cx + H * .38, H * .84)], fill='#' + band)
            words = name.split(' ')
            big = words if len(words) > 1 else [name[:math.ceil(len(name) / 2)], name[math.ceil(len(name) / 2):]] if len(name) > 5 else [name]
            for n, t in enumerate(big):
                write(d, cx, H * (.22 + n * .19), t, 96, '#' + ink, W * .27)
            write(d, cx, H * .93, '190g', 34, '#' + ink)
    body = lathe([(.527, z) for z in (.10, 2.26)], mat(image=paint(W, H, draw), rough=.24, metal=.25, coat=.6), seg=128)
    body.rotation_euler.z = -math.pi / 2 - .42 - math.pi / 2
    lathe([(0, .04), (.38, .02), (.44, 0), (.49, .04), (.527, .11)], steel())
    lathe([(.527, 2.25), (.49, 2.38), (.468, 2.43), (.476, 2.47), (.456, 2.47), (.43, 2.41), (0, 2.40)], steel())
    bpy.ops.mesh.primitive_torus_add(major_radius=.12, minor_radius=.024, location=(.04, -.10, 2.44))
    bpy.context.object.data.materials.append(steel())
    bpy.context.object.scale.y = 1.35
    if key in ('guarana', 'haskap', 'melon', 'cider', 'apple', 'milk'):
        drop, q = mat(0xffffff, 0, glass=1, ior=1.33), random.Random(5)
        for _ in range(120):
            a, z, s = q.random() * TAU, .2 + q.random() * 1.95, .010 + q.random() ** 3 * .026
            ball(s, drop, (math.cos(a) * .53, math.sin(a) * .53, z), (.8, .8, 1.15), sub=2)


@thing('pan.corn', 'pan.azuki')
def bun(id):
    crust = mat(0xb8702c, .28, coat=.5, vary=.5, bump=(20, .12))
    ball(1, crust, (0, 0, .42), (1.05, 1.05, .56), rough=.05, rough_size=.7)
    ball(1, mat(0xe6bd7c, .7, bump=(30, .2)), (0, 0, .30), (1.03, 1.03, .34))
    if id == 'pan.corn':
        k = mat(0xf7c524, .15, sss=.4, coat=.8)

        def one(x, y, z, q):
            d = math.hypot(x, y)
            ball(.085, k, (x, y, .42 + .56 * math.sqrt(max(0, 1 - (d / 1.05) ** 2)) + .02), (1, .8, .8), (q.random(), q.random(), q.random() * 6), sub=3)
        scatter(54, .72, 0, one, 9)
    else:
        s = mat(0x2a2420, .4)
        scatter(46, .26, .985, lambda x, y, z, q: ball(.022, s, (x, y, .965 - (x * x + y * y) * .3), (1.6, 1, .7), (0, 0, q.random() * 6), sub=2), 3)


@thing('pan.zangi')
def dog(id):
    b = mat(0xc07a34, .3, coat=.45, vary=.4)
    for y in (-.36, .36):
        o = ball(1, b, (0, y, .42), (1.35, .40, .42), (y * .5, 0, 0))
    ball(1, mat(0xf0d29a, .8), (0, 0, .28), (1.25, .45, .22))
    g = mat(0x6fa83a, .35, coat=.3)
    for k in range(7):
        leaf(-1.0 + k * .33, (-1) ** k * .12, .66, k * 1.1, g, .30, .7)
    f = mat(0xa85a1c, .5, vary=.7, bump=(16, 1.), coat=.25)
    for k in range(4):
        ball(.30, f, (-.82 + k * .54, (-1) ** k * .06, .82), (1.1, .9, .82), (k, k * 2, 0), rough=.16, rough_size=.13)
    tube([(-1.05 + k * .15, math.sin(k * 1.7) * .13, 1.08 + math.cos(k * 1.3) * .02) for k in range(15)], .034, mat(0xfdf3d0, .2, coat=.8))


def cup(liquid, art=None):
    c = mat(0xf7f4ee, .1, coat=1)
    lathe([(0, .02), (.62, .02), (.66, 0), (.70, .03), (1.10, .16), (1.12, .175), (1.08, .18), (.52, .09), (0, .09)], c)
    lathe([(0, .10), (.34, .10), (.40, .13), (.62, .40), (.74, .82), (.755, .86), (.73, .86), (.70, .80)], c)
    lathe([(.73, .86), (.60, .42), (.36, .18), (0, .16)], c)
    tube([(.70, 0, .72), (.98, 0, .80), (1.12, 0, .62), (.98, 0, .40), (.62, 0, .40)], .055, c)
    d = disc(.70, .76, mat(image=art, rough=.2, coat=.6) if art else mat(liquid, .06, coat=1))
    for loop in d.data.loops:
        v = d.data.vertices[loop.vertex_index].co
        d.data.uv_layers[0].data[loop.index].uv = (v.x / 1.42 + .5, v.y / 1.42 + .5)
    tube([(-.95, -.52, .22), (-.3, -.86, .20), (.1, -.92, .19)], .025, steel())
    ball(.13, steel(), (.24, -.93, .185), (1.4, .85, .2))


@thing('cafe.blend', turn=.5)
def blend(id):
    cup(0x241008)


@thing('cafe.milk', turn=.5)
def latte(id):
    def draw(d, im):
        im.paste('#a8683a', (0, 0, 512, 512))
        for k in range(5):
            r, y = 170 - k * 30, 250 + k * 26
            d.ellipse((256 - r, y - r * .8, 256 + r, y + r * .5), fill='#f8ecd8')
            d.ellipse((256 - r + 14, y - r * .8 + 20, 256 + r - 14, y + r * .5 + 6), fill='#b87a4a')
        d.polygon([(256, 440), (210, 340), (256, 370), (302, 340)], fill='#f8ecd8')
    cup(0, paint(512, 512, draw, 3))


@thing('cafe.cake')
def cake(id):
    plate(1.25, rim=0xc9a25a)
    n = 14
    arc = [(math.cos(-.36 + .72 * k / n) * 1.55 - .85, math.sin(-.36 + .72 * k / n) * 1.55) for k in range(n + 1)]
    out = [(-.85, 0)] + arc
    slab(out, .12, mat(0x9a6230, .9, bump=(40, .8), vary=.5), (0, 0, .09), r=.02)
    slab(out, .50, mat(0xfbeec8, .45, sss=.4, bump=(24, .08)), (0, 0, .20), r=.05)
    slab([(x * .985, y * .97) for x, y in out], .05, mat(0xb9702c, .3, coat=.4, vary=.7), (0, 0, .685), r=.024)
    ball(.12, mat(0x3a2f6a, .35, coat=.3), (.42, .0, .83))
    ball(.11, mat(0x3f3470, .35, coat=.3), (.25, .14, .82))
    ball(.12, mat(0xb81d34, .2, coat=.8), (.24, -.10, .82))
    leaf(.45, .16, .84, .8, mat(0x4f9a3a, .4), .14, .5)


SOUP = {'men.miso': (0xb5682a, 0xf0d27c), 'men.shio': (0xe6cf8c, 0xf6e6a8), 'men.shoyu': (0x6a3412, 0xecc868)}


@thing('men.miso', 'men.shio', 'men.shoyu')
def ramen(id):
    soup, noodle = SOUP[id]
    bowl({'men.miso': 0x1f1a1a, 'men.shio': 0x24508a, 'men.shoyu': 0xa8281f}[id])
    disc(.90, .60, mat(soup, .07, coat=1, vary=.25))
    noodles(noodle, .54)
    oil = mat(0xf0b23c, .03, glass=.4, coat=1)
    scatter(30, .82, .606, lambda x, y, z, q: ball(.02 + q.random() * .03, oil, (x, y, z), (1, 1, .12), sub=2), 8)
    chashu(-.36, -.20, .70, .4)
    chashu(-.02, -.44, .76, -.5, .42)
    egg_half(.46, -.18, .74, .5)
    for k in range(5):
        box((.44, .075, .05), mat(0xb98142, .4, coat=.3, vary=.4), (.16 + k * .07, .44 - k * .03, .72 + (k % 2) * .05), (.1, .1, 1.1 + k * .06), .015)
    for k in range(2):
        sheet(.52, .70, mat(0x14251c, .45, coat=.3, bump=(40, .5)), (-.52 + k * .10, .52 + k * .03, .92), (1.35, 0, .55), .03, .010)
    negi(60, .30, .74, 4)
    if id == 'men.miso':
        k = mat(0xf8c828, .15, sss=.4, coat=.8)
        scatter(46, .24, .74, lambda x, y, z, q: ball(.045, k, (x + .10, y + .12, z + q.random() * .05), (1, .8, .8), (q.random() * 3, q.random() * 3, 0), sub=2), 6)
        box((.24, .24, .11), mat(0xfbe489, .2, sss=.5, coat=.5), (.10, .10, .86), (.1, .1, .4), .03)


@thing('men.curry')
def curry(id):
    bowl(0x3a2a20, 0xf2e6cf, 0xc98a3a)
    disc(.90, .60, mat(0x9a4a12, .07, coat=1, vary=.3))
    scatter(40, .84, .606, lambda x, y, z, q: ball(.012 + q.random() * .022, mat(0x3f6a24, .5), (x, y, z), (1, 1, .2), sub=1), 8)
    ball(.30, mat(0x9a4e1c, .3, coat=.6, vary=.6, bump=(10, .5)), (-.28, -.20, .78), (1.3, .95, .85), (0, -.3, .5))
    tube([(-.02, -.02, .88), (.18, .12, 1.0), (.36, .22, 1.10)], .055, mat(0xf0e2c8, .4))
    ball(.075, mat(0xf0e2c8, .4), (.38, .23, 1.12))
    o = mat(0xef7a1a, .25, coat=.6, sss=.3)
    lathe([(.05, 0), (.12, .15), (.17, .5), (.13, .60), (0, .62)], o, loc=(.52, -.34, .66), rot=(0, 1.45, 2.4))
    p = mat(0xe9c46a, .35, coat=.4, vary=.35)
    ball(.22, p, (-.56, .28, .74), (1.1, .9, .8), rough=.03)
    ball(.20, p, (-.30, .50, .74), (1, 1, .8), rough=.03)
    g = mat(0x3f8a2c, .6, bump=(30, 1))
    for k in range(9):
        ball(.10, g, (.26 + math.cos(k * 2.1) * .13, .46 + math.sin(k * 2.1) * .12, .86 + (k % 3) * .035), rough=.04, rough_size=.06)
    tube([(.26, .46, .60), (.26, .46, .84)], .06, mat(0x9cc46a, .4))
    egg_half(.30, -.02, .72, 1.2, .19)
    tube([(.62, .10, .70), (.60, .32, .78), (.40, .62, .72)], .05, mat(0xc8281c, .15, coat=.9))


@thing('don.kaisen')
def kaisen(id):
    bowl(0x17100e, 0x8c1f18, 0x17100e)
    rice(150, .84, .56)
    leaf(-.50, .44, .86, .6, mat(0x3f8a34, .5), .30, .9)
    leaf(-.22, .60, .86, 1.2, mat(0x4a9a3c, .5), .28, .9)
    slices('salmon', 3, .42, .80, 2)
    for k in range(3):
        sheet(.60, .34, mat(0xb8202e, .15, coat=.8, sss=.2, vary=.2), (-.42 + k * .10, -.36 - k * .05, .80 + k * .05), (.5, .1, -.4), .09, .06)
    for k in range(3):
        ball(.19, mat(0xfbf1dc, .25, sss=.6, coat=.5), (.34 + k * .14, .30 - k * .13, .80 + k * .02), (1, 1, .42), (.3, .2, 0))
    u = mat(0xeb9a1c, .35, sss=.5, coat=.35, bump=(22, .8))
    for k in range(7):
        ball(.12, u, (-.46 + (k % 4) * .10, .10 + (k // 4) * .13, .84 + (k % 2) * .03), (1.5, .8, .6), (0, 0, .9), rough=.04, rough_size=.08)
    ikura(74, .27, .80, 2, .10, -.02)
    ball(.09, mat(0x8fb84a, .7, bump=(20, .5)), (.60, -.40, .84))


@thing('don.jin')
def jin(id):
    iron = mat(0x25272b, .42, metal=.75, bump=(50, .25))
    lathe([(0, .02), (1.0, .02), (1.18, .12), (1.24, .22), (1.20, .24), (1.08, .15), (.96, .16), (.72, .38), (.40, .54), (0, .60)], iron)
    for k in range(22):
        a = k / 22 * TAU
        tube([(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((.20, .595), (.44, .545), (.74, .39), (.95, .19))], .022, iron)
    tube([(1.2, .16, .2), (1.44, .12, .24), (1.44, -.12, .24), (1.2, -.16, .2)], .045, iron)
    tube([(-1.2, .16, .2), (-1.44, .12, .24), (-1.44, -.12, .24), (-1.2, -.16, .2)], .045, iron)
    slices('lamb', 9, .52, .56, 3)
    slices('lamb', 4, .20, .70, 5)
    q = random.Random(4)
    w, g, o = mat(0xf0ead0, .3, coat=.5, sss=.3), mat(0x5a9a34, .3, coat=.5), mat(0xe9812a, .3, coat=.5)
    for k in range(80):
        a = q.random() * TAU
        r = 1.0 + q.random() * .10
        x, y = math.cos(a) * r, math.sin(a) * r
        t = q.random() * TAU
        tube([(x - math.cos(t) * .16, y - math.sin(t) * .16, .24 + q.random() * .08), (x, y, .30 + q.random() * .06), (x + math.cos(t + .4) * .16, y + math.sin(t + .4) * .16, .24)], .020, w if k % 4 else g)
    for k in range(6):
        a = k / 6 * TAU + .3
        slab([(math.cos(t / 20 * TAU) * .13, math.sin(t / 20 * TAU) * .13) for t in range(20)], .05, o, (math.cos(a) * 1.02, math.sin(a) * 1.02, .32), (.4, .2, a), .015)


def omelette(size=1., x=0., z=.10):
    ball(1, mat(0xf6c637, .3, sss=.35, coat=.45, vary=.12), (x, 0, z + .20 * size), (1.0 * size, .56 * size, .40 * size), rough=.05, rough_size=.5)
    tube([(x + (-.62 + k * .11) * size, math.sin(k * 1.55) * .20 * size, z + (.60 - abs(k - 5.5) ** 2 * .008) * size) for k in range(12)], .050 * size, mat(0xb81c10, .12, coat=1))


def flag(x, y, z, color=0xc8281c):
    tube([(x, y, z), (x, y, z + .62)], .012, mat(0xe8dcc0, .6))
    sheet(.32, .22, mat(0xfafafa, .6), (x + .16, y, z + .50), (1.57, 0, 0), .02, .006)
    ball(.055, mat(color, .5), (x + .16, y - .014, z + .52), (1, .15, 1))


@thing('don.omu', 'meal.omu')
def omu(id):
    plate(1.22, rim=0xb8342a)
    omelette()
    flag(.10, .04, .66)
    g = mat(0x3f8a2c, .6, bump=(30, 1))
    for k in range(9):
        ball(.085, g, (.84 + math.cos(k * 2.3) * .10, .32 + math.sin(k * 2.3) * .10, .22 + (k % 3) * .03), rough=.04, rough_size=.06)
    ball(.12, mat(0xd42a1c, .1, coat=1), (.86, .02, .22))
    ball(.12, mat(0xd42a1c, .1, coat=1), (.80, -.22, .22))


@thing('meal.lunch')
def lunch(id):
    plate(1.26, rim=0x2f6ea8)
    ball(1, mat(0xd9701e, .5, vary=.3, bump=(26, .9)), (-.36, .16, .10), (.44, .44, .50), rough=.03, rough_size=.1)
    flag(-.36, .16, .58)
    f = mat(0xc8862c, .75, vary=.5, bump=(34, 1.))
    for k in range(2):
        tube([(.10 + k * .26, .60 - k * .1, .24), (.30 + k * .24, .26, .32), (.40 + k * .20, -.06, .22)], .10, f, taper=lambda t: 1 - t * .35)
        leaf(.42 + k * .2, -.18, .22, -1.2, mat(0xd8401c, .3, coat=.4), .10, .1)
    ball(.30, mat(0x6a3416, .3, coat=.6, vary=.4), (-.10, -.50, .17), (1.2, .85, .42), rough=.04)
    g = mat(0x7cb83c, .4, coat=.2)
    for k in range(5):
        leaf(.46 + k * .11, -.48 + (k % 2) * .12, .22, k * 1.3, g, .24, .6)
    ball(.11, mat(0xd42a1c, .1, coat=1), (.74, -.36, .26))
    lathe([(.13, 0), (.19, .20), (0, .20)], mat(0xf0c55a, .25, coat=.6, sss=.3), loc=(.76, .30, .10))
    lathe([(.186, .20), (.18, .23), (0, .24)], mat(0x5a2812, .1, coat=1), loc=(.76, .30, .10))


@thing('meal.napo')
def napo(id):
    iron = mat(0x202226, .45, metal=.7, bump=(50, .2))
    lathe([(0, .05), (1.0, .05), (1.10, .14), (1.13, .15), (1.10, .18), (.98, .10), (0, .10)], iron).scale = (1.12, .86, 1)
    lathe([(0, 0), (1.24, 0), (1.26, .05), (0, .05)], wood(0x7a4a28)).scale = (1.12, .88, 1)
    lathe([(0, .10), (.99, .10), (1.0, .125), (.9, .14), (0, .13)], mat(0xf6cf4a, .3, coat=.4, vary=.2)).scale = (1.12, .86, 1)
    m = mat(0xd9581c, .22, coat=.7)
    q = random.Random(5)
    for k in range(70):
        a, r = q.random() * TAU, q.random() * .42
        x, y, s, t = math.cos(a) * r * 1.2, math.sin(a) * r, .16 + q.random() * .18, q.random() * 6
        h = .20 + (1 - r * 1.6) * .34 * q.random()
        tube([(x + math.cos(t + j * .9) * s, y + math.sin(t + j * .9) * s, h + math.sin(j * 1.3 + k) * .05) for j in range(7)], .030, m)
    s, g, p = mat(0xb03a24, .25, coat=.6), mat(0x4a8a2c, .25, coat=.6), mat(0xe9d6bc, .4)
    for k in range(9):
        a = k * 2.4
        x, y = math.cos(a) * .36, math.sin(a) * .28
        if k % 3 == 0:
            slab([(math.cos(j / 20 * TAU) * .12, math.sin(j / 20 * TAU) * .09) for j in range(20)], .035, s, (x, y, .56), (.4, .2, a), .01)
        elif k % 3 == 1:
            tube([(x - .1, y, .52), (x, y + .07, .58), (x + .11, y, .53)], .028, g)
        else:
            sheet(.20, .13, p, (x, y, .56), (.3, .2, a), .04, .03)
    scatter(60, .4, .60, lambda x, y, z, r: ball(.010, mat(0xfbf3dc, .6), (x, y, z - (x * x + y * y) * .8), sub=1), 9)


def glassware(pts, m=None):
    return lathe(pts, m or glass(), seg=96)


@thing('meal.soda')
def soda(id):
    glassware([(0, 0), (.36, 0), (.38, .03), (.08, .10), (.07, .42), (.30, .62), (.40, 1.10), (.46, 1.92), (.44, 1.92), (.38, 1.12), (.28, .68), (0, .60)])
    lathe([(0, .62), (.275, .70), (.375, 1.12), (.42, 1.62), (0, 1.62)], mat(0x16b25e, .04, alpha=.86, coat=.4, glow=.22))
    q = random.Random(3)
    for k in range(5):
        box((.20, .20, .20), glass(0xe8fff4), (math.cos(k * 2.2) * .18, math.sin(k * 2.2) * .18, 1.12 + k * .10), (k, k * 1.7, k), .03)
    for k in range(60):
        a, z = q.random() * TAU, .8 + q.random() * .8
        r = (.27 + (z - .7) * .14) * .98
        ball(.010 + q.random() * .010, glass(), (math.cos(a) * r, math.sin(a) * r, z), sub=1)
    ball(.36, mat(0xfdf3d8, .6, sss=.5, bump=(12, .6)), (0, 0, 1.78), rough=.05, rough_size=.12)
    ball(.105, mat(0xb80f20, .08, coat=1, sss=.2), (.10, -.10, 2.16))
    tube([(.10, -.10, 2.24), (.16, -.04, 2.44), (.26, .02, 2.52)], .010, mat(0x5a7a2a, .5))
    for k, c in enumerate((0xf6f6f6, 0xd8343c)):
        tube([(-.06 - k * .10, .16, .9), (-.24 - k * .1, .30, 2.3), (-.40 - k * .16, .30, 2.44)], .030, mat(c, .3, coat=.5))


@thing('meal.pudding')
def pudding(id):
    plate(1.1, rim=0xc9a25a)
    lathe([(0, .09), (.62, .09), (.63, .12), (.48, .72), (.44, .77), (0, .78)], mat(0xf0b945, .22, sss=.5, coat=.5))
    lathe([(.485, .70), (.45, .775), (.38, .795), (0, .80)], mat(0x4a1c08, .04, coat=1))
    for k in range(7):
        a = k / 7 * TAU + .3
        tube([(math.cos(a) * .44, math.sin(a) * .44, .77), (math.cos(a) * .52, math.sin(a) * .52, .60), (math.cos(a) * (.56 + (k % 3) * .02), math.sin(a) * (.56 + (k % 3) * .02), .40 - (k % 3) * .09)], .045, mat(0x5a240a, .04, coat=1))
    lathe([(0, .080), (.80, .080), (.83, .09), (.80, .10), (0, .10)], mat(0x5a240a, .03, coat=1))
    for k in range(4):
        lathe([(.17 - k * .042, 0), (.13 - k * .04, .10), (0, .11)], mat(0xfffaf0, .5, sss=.4), loc=(0, 0, .79 + k * .075))
    ball(.10, mat(0xb80f20, .08, coat=1), (0, 0, 1.17))
    tube([(0, 0, 1.25), (.05, .02, 1.42), (.14, .04, 1.50)], .010, mat(0x5a7a2a, .5))


@thing('meal.parfait')
def parfait(id):
    glassware([(0, 0), (.38, 0), (.40, .03), (.09, .11), (.08, .28), (.26, .42), (.38, .9), (.56, 1.62), (.54, 1.62), (.36, .92), (.24, .48), (0, .42)])
    z0, r0 = .46, .235
    for h, c in ((.18, 0x7a1f4a), (.18, 0xfdf3dc), (.18, 0xd0913a), (.20, 0xfdf3dc), (.18, 0x8a2a58), (.20, 0xfaf0d8)):
        r1 = r0 + h * .245
        lathe([(0, z0), (r0, z0), (r1, z0 + h), (0, z0 + h)], mat(c, .5, bump=(30, .5), sss=.2))
        z0, r0 = z0 + h, r1
    lathe([(.52, 1.60), (.50, 1.68), (.34, 1.98), (.18, 2.26), (.07, 2.40), (0, 2.43)], mat(0xfdfdfb, .6, sss=.4, bump=(8, .8)), seg=64)
    b = mat(0x3a2060, .35, coat=.4)
    for k in range(9):
        a = k / 9 * TAU
        ball(.085, b if k % 3 else mat(0xc01e3a, .2, coat=.7), (math.cos(a) * .44, math.sin(a) * .44, 1.72))
    leaf(.10, -.30, 2.02, .4, mat(0x4f9a3a, .4), .14, .6)
    for k in range(2):
        tube([(.24 + k * .10, .16, 1.62), (.44 + k * .12, .28, 2.44)], .045, mat(0xb97a3c, .6, vary=.4))


@thing('sw.butter')
def butter(id):
    b, c = mat(0xc98a42, .55, vary=.45, bump=(26, .3)), mat(0xfbf0d2, .4, sss=.5)
    for k, (x, y, z, t) in enumerate(((0, 0, 0, .1), (.12, -.1, .52, -.35))):
        for h in (.09, .39):
            box((1.5, .88, .15), b, (x, y, z + h), (0, 0, t), .05)
        box((1.44, .82, .18), c, (x, y, z + .24), (0, 0, t), .06)
        q = random.Random(k)
        for _ in range(9):
            u, s = (q.random() - .5) * 1.4, q.choice((-1, 1))
            ball(.05, mat(0x3a1420, .35), (x + u * math.cos(t) - s * .41 * math.sin(t), y + u * math.sin(t) + s * .41 * math.cos(t), z + .24 + q.random() * .06), sub=2)


@thing('sw.haskap')
def daifuku(id):
    m = mat(0xd8bfe6, .75, sss=.5, bump=(60, .12))
    ball(.62, m, (-.28, .24, .42), (1, 1, .74), rough=.02)
    o = ball(.62, m, (.42, -.34, .42), (1, 1, .74))
    cut = box((2, 1, 2), None, (.42, -.98, .5), (0, 0, .15), 0)
    cut.hide_render = True
    b = o.modifiers.new('c', 'BOOLEAN')
    b.object = cut
    lathe([(0, 0), (.44, 0), (.44, .02), (0, .02)], mat(0x4a1f3a, .5, bump=(30, .5)), loc=(.366, -.494, .40), rot=(1.571, 0, .15)).scale.y = .76
    lathe([(0, 0), (.25, 0), (.25, .03), (0, .03)], mat(0x5a2a90, .15, coat=.8), loc=(.366, -.500, .38), rot=(1.571, 0, .15))


@thing('sw.ice')
def ice(id):
    w = mat(0xd09a50, .6, vary=.35, bump=(22, .5))
    lathe([(.10, 0), (.34, 1.02), (.42, 1.06), (.44, 1.22), (.40, 1.24), (0, 1.20)], w)
    for k in range(10):
        for s in (-1, 1):
            tube([(math.cos(k / 10 * TAU + s * t * .22) * (.10 + t * .046), math.sin(k / 10 * TAU + s * t * .22) * (.10 + t * .046), .02 + t * .195) for t in range(6)], .015, w)
    c = mat(0xfae08a, .42, sss=.5, coat=.15)
    n = 90
    tube([(math.cos(t / n * TAU * 4) * .30 * (1 - t / n) ** .8, math.sin(t / n * TAU * 4) * .30 * (1 - t / n) ** .8, 1.30 + t / n * .92) for t in range(n + 1)], .20, c, taper=lambda t: (1 - t) ** .75 + .03)
    ball(.40, c, (0, 0, 1.30), (1, 1, .5))
    k = mat(0xf7c524, .15, sss=.4, coat=.8)
    for a in range(12):
        ball(.045, k, (math.cos(a * 2.4) * (.36 - a * .017), math.sin(a * 2.4) * (.36 - a * .017), 1.52 + a * .04), sub=2)


@thing('mk.ikura')
def toba(id):
    m = mat(0xa8361a, .25, glass=.12, sss=.4, coat=.6, vary=.5, bump=(8, .5))
    q = random.Random(2)
    box((2.0, 1.1, .05), wood(0xc9a06a), (0, 0, .02), (0, 0, .1), .04)
    for k in range(11):
        x, y, a = (q.random() - .5) * .3, -.42 + k * .085, .1 + (q.random() - .5) * .5
        tube([(x + (t - 3) * .27 * math.cos(a), y + (t - 3) * .27 * math.sin(a), .14 + (k % 3) * .10 + math.sin(t + k) * .04) for t in range(7)], .075, m, taper=lambda t: .55 + .5 * math.sin(t * 3.1))


@thing('mk.apple')
def apple(id):
    def one(x, y, s, t):
        o = lathe([(0, .12), (.12, .06), (.30, .02), (.56, .14), (.80, .52), (.86, .92), (.72, 1.28), (.44, 1.42), (.20, 1.36), (.05, 1.18), (0, 1.12)], mat(0xc01c20, .18, coat=.8, vary=.35, sss=.1), loc=(x, y, 0), rot=(0, 0, t), scale=(s, s, s))
        u = o.modifiers.new('s', 'SUBSURF')
        u.levels = u.render_levels = 2
        tube([(x, y, 1.12 * s), (x + .05, y, 1.45 * s), (x + .14, y + .03, 1.66 * s)], .030, mat(0x5a3a20, .7))
        leaf(x + .34, y + .06, 1.56 * s, .3, mat(0x5a9a34, .4, coat=.2), .30, .3)
    one(0, 0, 1, 0)


@thing('mk.cheese')
def cheese(id):
    out = [(-.95, 0)] + [(math.cos(-.42 + .84 * k / 12) * 1.75 - .95, math.sin(-.42 + .84 * k / 12) * 1.75) for k in range(13)]
    o = slab(out, .82, mat(0xf6c040, .35, sss=.45, coat=.2), r=.035)
    q = random.Random(12)
    for k in range(16):
        x = -.4 + q.random() * 1.1
        s = q.choice((-1, 1))
        y = s * (x + .95) * math.tan(.42) * .98
        h = ball(.07 + q.random() * .10, mat(0xe0a020, .4), (x, y, .14 + q.random() * .55), sub=3)
        h.hide_render = True
        b = o.modifiers.new('c', 'BOOLEAN')
        b.object = h
    n = 12
    slab([(math.cos(-.42 + .84 * k / n) * 1.80 - .95, math.sin(-.42 + .84 * k / n) * 1.80) for k in range(n + 1)] + [(math.cos(.42 - .84 * k / n) * 1.74 - .95, math.sin(.42 - .84 * k / n) * 1.74) for k in range(n + 1)], .84, mat(0xb8421c, .4, coat=.3), r=.01)


@thing('gf.bear')
def bear(id):
    w = mat(0x7a4520, .55, vary=.7, coat=.08, bump=(30, .35))
    parts = [(.62, (0, 0, .86), (1.32, .82, .84)), (.40, (.82, 0, 1.10), (1, .92, .92)), (.20, (1.14, 0, 1.00), (1.15, .85, .80)), (.46, (-.56, 0, .92), (1, .95, 1)), (.11, (.76, .28, 1.42), (1, .7, 1)), (.11, (.76, -.28, 1.42), (1, .7, 1))]
    legs = [(.54, .30), (.44, -.32), (-.62, .32), (-.50, -.30)]
    objs = [ball(r, w, p, s, sub=4) for r, p, s in parts]
    for x, y in legs:
        objs.append(ball(.23, w, (x, y, .46), (.95, .85, 1.75), sub=4))
        objs.append(ball(.20, w, (x + .09, y, .14), (1.35, .95, .62), sub=4))
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    r = o.modifiers.new('r', 'REMESH')
    r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', .022, True
    s = o.modifiers.new('s', 'SMOOTH')
    s.iterations = 6
    t = bpy.data.textures.new('v', 'VORONOI')
    t.noise_scale = .13
    d = o.modifiers.new('d', 'DISPLACE')
    d.texture, d.strength, d.mid_level, d.texture_coords = t, .045, .5, 'GLOBAL'
    fish = mat(0x7a4a26, .4, vary=.4, coat=.3)
    ball(.17, fish, (1.26, 0, .88), (.55, 2.9, .75), (0, 0, .1))
    leaf(1.22, .58, .88, 1.6, fish, .18, 1.5)
    for y in (-.13, .13):
        ball(.035, mat(0x120c08, .1, coat=1), (1.08, y * 1.25, 1.24))
    ball(.06, mat(0x1a100a, .2, coat=1), (1.36, 0, 1.06))
    box((2.5, 1.2, .10), wood(0x7a4a26), (.16, 0, .02), r=.03)


@thing('gf.snow')
def globe(id):
    lathe([(0, 0), (.86, 0), (.90, .04), (.88, .16), (.74, .30), (.72, .40), (.70, .42), (0, .42)], wood(0x4a2a1c, .3))
    lathe([(.76, .28), (.785, .31), (.76, .34)], steel(0xd9b45a, .2))
    ball(.92, glass(rough=0), (0, 0, 1.18), sub=5)
    ball(.80, mat(0xf6f9fc, .8, sss=.3), (0, 0, .50), (.86, .86, .28), rough=.05)
    red, white = mat(0xd8391c, .4), mat(0xf4f0e6, .5)
    for z in range(8):
        h, w = .62 + z * .13, .20 * (1 - z / 8.6) ** 1.2 + .02
        for s in range(4):
            a, b = s * TAU / 4 + .78, (s + 1) * TAU / 4 + .78
            n = .20 * (1 - (z + 1) / 8.6) ** 1.2 + .02
            p, q = (math.cos(a) * w, math.sin(a) * w, h), (math.cos(b) * n, math.sin(b) * n, h + .13)
            tube([p, tuple((x + y) / 2 for x, y in zip(p, q)), q], .010, red)
            tube([p, p, (math.cos(a) * n, math.sin(a) * n, h + .13)], .014, red)
    box((.22, .22, .07), white, (0, 0, 1.18), r=.01)
    tube([(0, 0, 1.6), (0, 0, 1.75), (0, 0, 1.90)], .012, white)
    for k in range(7):
        a = 1.0 + k * .72
        h = .22 + (k * 37 % 5) * .07
        box((.15, .15, h), mat(0x34405a, .5), (math.cos(a) * .46, math.sin(a) * .46, .62 + h / 2), (0, 0, a), .01)
        for j in range(3):
            box((.155, .03, .03), mat(0xffd28a, .5, glow=3), (math.cos(a) * .46, math.sin(a) * .46, .66 + j * .075), (0, 0, a), .002)
    s, q = mat(0xffffff, .7, glow=.3), random.Random(9)
    for _ in range(170):
        v = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized() * (.84 * q.random() ** .4)
        if v.z > -.45:
            ball(.012 + q.random() * .008, s, (v.x, v.y, 1.18 + v.z), sub=1)


@thing('badge', turn=.2)
def badge(id):
    """Enamel poured between gold wires: a long-tailed tit on a night sky."""
    def draw(d, im):
        d.rectangle((0, 0, 800, 800), fill='#24406e')
        for k in range(26):
            x, y, r = R.randrange(60, 740), R.randrange(60, 740), R.randrange(3, 8)
            d.ellipse((x - r, y - r, x + r, y + r), fill='#f4e6c0')
        gold = '#e2b04a'
        d.line([(60, 640), (740, 610)], fill=gold, width=34)
        d.line([(60, 640), (740, 610)], fill='#7a4a2c', width=20)
        d.polygon([(520, 470), (735, 640), (700, 672), (470, 560)], fill='#1c1d24', outline=gold, width=8)
        d.ellipse((188, 190, 612, 614), fill='#fbf8f0', outline=gold, width=11)
        d.polygon([(585, 330), (612, 430), (560, 545), (478, 500), (500, 380)], fill='#3a2c2a', outline=gold, width=8)
        d.polygon([(566, 380), (580, 440), (548, 505), (520, 470), (530, 400)], fill='#c9a0a0')
        for x in (292, 408):
            d.ellipse((x - 19, 326, x + 19, 364), fill='#17181d')
            d.ellipse((x - 9, 331, x + 3, 343), fill='#ffffff')
        d.polygon([(336, 366), (364, 366), (350, 396)], fill='#2a2320')
        for x in (320, 400):
            d.line([(x, 606), (x - 6, 640)], fill='#3a2c2a', width=11)
    g, tip = steel(0xe8b84a, .2), (1.12, 0, 0)
    lathe([(0, 0), (.97, 0), (1.03, .05), (1.03, .10), (.98, .145), (.90, .145), (.88, .10), (0, .10)], g, rot=tip, loc=(0, .1, 1))
    disc = lathe([(.885, .112), (.6, .118), (0, .122)], mat(image=paint(800, 800, draw), rough=.12, coat=1.), rot=tip, loc=(0, .1, 1))
    uv = disc.data.uv_layers.active or disc.data.uv_layers.new()
    for l in disc.data.loops:
        v = disc.data.vertices[l.vertex_index].co
        uv.data[l.index].uv = (v.x / 1.78 + .5, v.y / 1.78 + .5)


@thing('gf.shima', turn=.24)
def shima(id):
    w = mat(0xfdfcf9, .95, sss=.4, sheen=.6)
    ball(.88, w, (0, 0, .86), (1, .98, .95), sub=5, rough=.03, rough_size=.2)
    q = random.Random(2)
    v, f = [], []
    for k in range(5200):
        d = Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized()
        p = Vector((d.x * .86, d.y * .845, .86 + d.z * .82))
        t = d.cross(Vector((0, 0, 1))).normalized() if abs(d.z) < .98 else Vector((1, 0, 0))
        tip = p + d * (.10 + q.random() * .06) + Vector((0, 0, -.06)) + t * (q.random() - .5) * .08
        s = t * .012
        n = len(v)
        u = d.cross(t) * .012
        v += [p - s, p + s, p + u, tip]
        f += [(n, n + 1, n + 3), (n + 1, n + 2, n + 3), (n + 2, n, n + 3)]
    me = bpy.data.meshes.new('fluff')
    me.from_pydata(v, [], f)
    link(me, w)
    k = mat(0x0c0a0a, .08, coat=1)
    for x in (-.27, .27):
        ball(.085, k, (x, -.88, 1.02))
        ball(.022, mat(0xffffff, .1, glow=2), (x + .025, -.965, 1.05), sub=2)
    ball(.058, mat(0x26201e, .3), (0, -.97, .92), (.9, 1.1, .9))
    d = mat(0x3a302c, .8)
    tube([(.12, .80, .66), (.20, 1.30, .92), (.24, 1.70, 1.20)], .07, d, taper=lambda t: 1 - t * .5)
    for x in (-1, 1):
        ball(.36, mat(0x6a5a52, .9, bump=(20, .8)), (x * .78, .10, .86), (.34, 1.05, .66), (0, x * -.25, 0))
    for x in (-.18, .18):
        tube([(x, -.42, .10), (x, -.60, .04), (x, -.74, .03)], .032, k)


def book(w, h, t, cover, loc=(0, 0, 0), rot=(0, 0, 0), spine=0x33302c):
    empty = bpy.data.objects.new('e', None)
    bpy.context.collection.objects.link(empty)
    parts = [box((w - .06, h - .06, t), mat(0xf6f0e2, .8, bump=(90, .4)), (.02, 0, t / 2 + .02), r=.005)]
    parts.append(sheet(w, h, mat(image=cover, rough=.35, coat=.35), (0, 0, t + .032), t=.022))
    parts.append(box((w, h, .022), mat(spine, .4), (0, 0, .011), r=.005))
    parts.append(box((.03, h, t + .04), mat(spine, .4), (-w / 2, 0, t / 2 + .02), r=.012))
    for p in parts:
        p.parent = empty
    empty.location, empty.rotation_euler = loc, rot


@thing('bk.map', turn=.25)
def bmap(id):
    def draw(d, im):
        im.paste('#e9e2cc', (0, 0, 600, 840))
        d.rectangle((0, 0, 600, 190), fill='#17324a')
        write(d, 300, 76, '北海道鉄道地図', 66, '#f5ead0', 520)
        write(d, 300, 142, '2091', 52, '#e0b35a')
        q = random.Random(4)
        for k, c in enumerate(('#c0392b', '#1f6f9a', '#3f7a3a', '#c98a2a', '#7a4a8a')):
            p = [(300, 520)]
            a = k * 1.25 + .4
            for j in range(4):
                a += (q.random() - .5) * .8
                p.append((p[-1][0] + math.cos(a) * 78, p[-1][1] + math.sin(a) * 74))
            d.line(p, fill=c, width=12, joint='curve')
            for x, y in p:
                d.ellipse((x - 12, y - 12, x + 12, y + 12), fill='#fff', outline='#222', width=4)
    book(1.2, 1.7, .10, paint(600, 840, draw), rot=(0, 0, .1), spine=0x17324a)


@thing('bk.poem', turn=.25)
def poem(id):
    def draw(d, im):
        im.paste('#dfe6ea', (0, 0, 600, 840))
        d.rectangle((0, 560, 600, 840), fill='#f7f9fa')
        for x, s in ((120, 1), (250, .7), (430, 1.2), (520, .8)):
            for k in range(4):
                d.polygon([(x, 560 - 210 * s + k * 40 * s), (x - (34 + k * 16) * s, 560 - 110 * s + k * 38 * s), (x + (34 + k * 16) * s, 560 - 110 * s + k * 38 * s)], fill='#4a6470')
        q = random.Random(1)
        for _ in range(150):
            x, y, r = q.random() * 600, q.random() * 840, 2 + q.random() * 5
            d.ellipse((x - r, y - r, x + r, y + r), fill='#ffffff')
        d.rectangle((410, 70, 510, 400), fill='#fbfaf5')
        for k, c in enumerate('雪の文庫'):
            write(d, 460, 118 + k * 76, c, 62, '#26333a')
    book(1.15, 1.6, .20, paint(600, 840, draw), rot=(0, 0, .1), spine=0x4a6470)
    tube([(.1, -.78, .22), (.12, -.92, .12), (.16, -1.05, .02)], .02, mat(0xb8342a, .6))


@thing('bk.photo', turn=.25)
def photo(id):
    def draw(d, im):
        im.paste('#0e1420', (0, 0, 800, 700))
        q = random.Random(6)
        for _ in range(64):
            x, y, r = q.random() * 800, 250 + q.random() * 360, 14 + q.random() * 34
            c = q.choice([(255, 190, 90), (255, 140, 70), (255, 226, 170), (200, 70, 60), (120, 170, 200)])
            s = Image.new('RGBA', im.size, (0, 0, 0, 0))
            ImageDraw.Draw(s).ellipse((x - r, y - r, x + r, y + r), fill=(*c, 120), outline=(*c, 220), width=3)
            im.paste(s, (0, 0), s)
        write(d, 400, 130, '灯　り', 120, '#fbf2de')
        write(d, 400, 642, '橘 蓮', 40, '#d8cbb0')
    book(1.75, 1.5, .15, paint(800, 700, draw), rot=(0, 0, .1), spine=0x0e1420)


@thing('gd.candle')
def candle(id):
    lathe([(0, 0), (.50, 0), (.62, .08), (.70, .50), (.64, 1.0), (.62, 1.12), (.58, 1.12), (.60, 1.0), (.64, .50), (.56, .14), (0, .10)], mat(0x2f7fc4, .02, glass=.95, ior=1.35))
    lathe([(0, .12), (.55, .14), (.62, .50), (.61, .62), (0, .60)], mat(0xfdf0d2, .5, sss=.6, glow=.25))
    tube([(0, 0, .60), (.01, 0, .68), (.02, 0, .76)], .014, mat(0x2a1c14, .9))
    f = lathe([(0, 0), (.075, .08), (.085, .16), (.05, .30), (0, .46)], mat(0xffb84a, .5, glow=14), loc=(.02, 0, .70))
    lathe([(0, 0), (.04, .06), (.03, .18), (0, .26)], mat(0xfff3d0, .5, glow=30), loc=(.02, -.01, .72))
    for k in range(5):
        tube([(math.cos(t / 24 * TAU) * (.66 + .03 * math.sin(k)), math.sin(t / 24 * TAU) * (.66 + .03 * math.sin(k)), .26 + k * .15 + math.sin(t / 24 * TAU * 3 + k) * .03) for t in range(24)], .010, mat(0xdff2ff, .02, glass=.7), closed=True)


@thing('gd.pen', turn=.2)
def pen(id):
    e = (0, 1.18, .5)
    w, g = wood(0x8a5230, .28), steel(0xd9b45a, .18)
    lathe([(0, 0), (.02, 0), (.045, .14), (.10, .34)], g, rot=e, loc=(-1.1, -.5, .12))
    lathe([(.10, .34), (.135, .46), (.150, 1.2), (.145, 1.95)], w, rot=e, loc=(-1.1, -.5, .12))
    lathe([(.155, 1.42), (.165, 1.45), (.165, 1.52), (.155, 1.55)], g, rot=e, loc=(-1.1, -.5, .12))
    lathe([(.145, 1.95), (.15, 1.98), (.13, 2.10), (.05, 2.16), (.05, 2.32), (.03, 2.36), (0, 2.36)], g, rot=e, loc=(-1.1, -.5, .12))
    box((1.7, 1.15, .10), mat(0x2a4a5c, .55, bump=(60, .3)), (.10, .12, .0), (0, 0, .1), .04)
    box((1.64, 1.09, .06), mat(0xf6f0e2, .8), (.13, .12, .07), (0, 0, .1), .01)


@thing('gd.cup')
def mug(id):
    m, r = mat(0xf4f1ea, .12, coat=1), mat(0x24508a, .15, coat=1)
    lathe([(0, 0), (.60, 0), (.66, .04), (.68, .10), (.68, 1.16)], m)
    lathe([(.68, 1.14), (.70, 1.18), (.69, 1.22), (.66, 1.22), (.65, 1.18)], r)
    lathe([(.655, 1.2), (.65, .10), (0, .06)], m)
    lathe([(.60, 0), (.665, .035), (.683, .10), (.683, .14)], r)
    tube([(.66, 0, .98), (.98, 0, 1.02), (1.06, 0, .62), (.92, 0, .30), (.66, 0, .28)], .062, r)
    s = []
    for k in range(10):
        a, d = k / 10 * TAU + math.pi / 2, .26 if k % 2 == 0 else .108
        s.append((math.cos(a) * d, math.sin(a) * d))
    o = slab(s, .01, mat(0xb8342a, .25, coat=.8), (0, -.675, .66), (1.571, 0, 0), .003)
    ball(.035, mat(0x1c1c20, .7), (-.30, -.612, 1.10), (1.4, .3, 1), (0, 0, -.45), sub=2)


@thing('fl.lila')
def lilac(id):
    q = random.Random(8)
    stem, g = mat(0x6a5236, .7), mat(0x4f8a3a, .4, coat=.2, sss=.2)
    pal = [mat(c, .5, sss=.4) for c in (0xa77fd0, 0xc3a0e2, 0x8f66bf, 0xd9c2f0)]
    for bx, by, h, lean in ((0, 0, 1.0, 0), (.42, .1, .66, .5), (-.40, .05, .72, -.45)):
        tube([(0, 0, -.6), (bx * .4, by * .4, h * .3), (bx + lean * .1, by, h)], .032, stem)
        for k in range(120):
            t = q.random()
            a, r = q.random() * TAU, (.34 * (1 - t) ** .7 + .05) * math.sqrt(.4 + .6 * q.random())
            p = Vector((bx + lean * t * .5 + math.cos(a) * r, by + math.sin(a) * r, h - .05 + t * 1.0))
            m = q.choice(pal)
            o = Vector((math.cos(a), math.sin(a), .5)).to_track_quat('Z', 'Y').to_euler()
            e = o.to_matrix()
            for s in range(4):
                d = e @ Vector((math.cos(s * TAU / 4) * .042, math.sin(s * TAU / 4) * .042, 0))
                ball(.040, m, p + d, (1, 1, .5), o, sub=1)
    for x, y, z, t in ((.42, -.2, .20, .3), (-.46, -.16, .10, 2.7), (.16, -.30, -.10, -.6)):
        leaf(x, y, z, t, g, .40, .5)


@thing('fl.lav')
def lavender(id):
    q = random.Random(3)
    g = mat(0x7a9a5a, .6)
    pal = [mat(c, .6, sss=.3) for c in (0x7a5cc0, 0x9a7fd8, 0x6446a8)]
    for k in range(17):
        a, r = k * 2.4, math.sqrt(k / 17) * .52
        x, y, h = math.cos(a) * r, math.sin(a) * r, 1.35 + q.random() * .3
        tube([(-x * .45, -y * .45, -.95), (0, 0, 0), (x * .8, y * .8, h * .7), (x, y, h)], .018, g)
        for j in range(30):
            t = j / 30
            b = j * 2.4
            w = .070 * (1 - t * .55)
            ball(.042 * (1 - t * .3), q.choice(pal), (x * (.92 + t * .2) + math.cos(b) * w, y * (.92 + t * .2) + math.sin(b) * w, h - .16 + t * .56), (1, 1, 1.3), sub=1)
    tube([(math.cos(t / 20 * TAU) * .15, math.sin(t / 20 * TAU) * .15, 0) for t in range(20)], .055, mat(0xe9d9b4, .5, sheen=.5), closed=True)
    for s in (-1, 1):
        tube([(0, -.16, 0), (s * .30, -.24, .16), (s * .36, -.24, -.06), (s * .04, -.18, -.02)], .034, mat(0xe9d9b4, .5, sheen=.5))
        tube([(0, -.18, 0), (s * .14, -.26, -.26), (s * .22, -.24, -.52)], .032, mat(0xe9d9b4, .5, sheen=.5))


# -- Boxed lunches ---------------------------------------------------------------------------
BOX = {'wakkanai': ('かにめし', 0xb23a2a, 'crab'), 'asahikawa': ('旭岳しょうゆ飯', 0x7a4a22, 'beef'), 'obihiro': ('豚丼弁当', 0x4f6a35, 'pork'), 'kushiro': ('さばの棒ずし', 0x2f5a6e, 'saba'), 'nemuro': ('花咲がに寿司', 0x9c3b30, 'crab'), 'otaru': ('うにいくら', 0x2c4a6a, 'roe'), 'hakodate': ('いかめし', 0x8a6a2a, 'squid'), 'tomakomai': ('ほっきめし', 0xb08a3a, 'hokki'),
       'rusutsu': ('野菜サンド', 0x7f9a4a, 'sand'), 'niseko': ('じゃがバター', 0xc89a3a, 'potato'), 'muroran': ('やきとり弁当', 0x7a2f22, 'skewer'), 'toya': ('わかさぎ天むす', 0x4a7a8a, 'tenmusu')}


@thing(*['eki.' + k for k in BOX])
def bento(id):
    name, color, kind = BOX[id[4:]]
    W, D, H = 2.3, 1.55, .42
    out, inn = mat(0x120c0a, .34, coat=.22), mat(0x9a1f18, .25, coat=.7)
    box((W, D, .06), out, (0, 0, .03), r=.02)
    for sx, sy, w, d in ((0, -1, W, .07), (0, 1, W, .07), (-1, 0, .07, D), (1, 0, .07, D)):
        box((w, d, H), out, (sx * (W - .07) / 2, sy * (D - .07) / 2, H / 2), r=.025)
    box((W - .12, D - .12, .02), inn, (0, 0, .08), r=.005)
    q = random.Random(len(name) * 7)
    white = mat(0xfbf8f0, .32, sss=.35, coat=.25)
    grain = lambda n, x0, x1, z: [ball(.036, white, (x0 + q.random() * (x1 - x0), (q.random() - .5) * (D - .24), z + q.random() * .03), (1.9, 1, 1), (q.random(), q.random(), q.random() * 6), sub=2) for _ in range(n)]
    x0, x1 = -W / 2 + .10, W / 2 - .62
    side = kind not in ('sand', 'potato', 'tenmusu', 'squid')
    if kind in ('crab', 'beef', 'pork', 'roe', 'hokki', 'skewer'):
        box((x1 - x0, D - .18, .22), white, ((x0 + x1) / 2, 0, .20), r=.05)
        grain(150, x0 + .04, x1 - .04, .31)
        if kind == 'roe':
            u = mat(0xeb9a1c, .35, sss=.5, coat=.35, bump=(22, .8))
            for k in range(20):
                ball(.12, u, (x0 + .20 + (k % 4) * .20, -.52 + (k // 4) * .25, .38), (1.4, .8, .6), (0, 0, .4), rough=.04, rough_size=.08)
            ikura(110, .42, .33, 3, x1 - .44, 0)
        elif kind == 'skewer':
            for k in range(4):
                y = -.48 + k * .32
                tube([(x0 - .02, y, .46), (0, y, .47), (x1 + .10, y, .46)], .018, mat(0xd9b98a, .6))
                for j in range(5):
                    c = mat(0x9a4a1c, .2, coat=.9, vary=.6, bump=(12, .5)) if j % 2 == 0 else mat(0xefe2b8, .25, coat=.8)
                    box((.22, .22, .14), c, (x0 + .22 + j * .28, y, .46), (.1, .1, q.random() * .3), .05)
        else:
            looks = {'crab': ('#e2432e', '#fdf0ea'), 'beef': ('#7a4426', '#b98660'), 'pork': ('#b8642a', '#f0c088'), 'hokki': ('#ef8f88', '#fff5f1')}[kind]

            def draw(d, im):
                im.paste(looks[0], (0, 0, 256, 128))
                for k in range(6):
                    d.line([(k * 50 + 26, 0), (k * 50 - 8, 64), (k * 50 + 26, 128)], fill=looks[1], width=13 if kind != 'beef' else 8)
            m = mat(0xffffff, .16, image=paint(256, 128, draw, 3), coat=.8, sss=.15)
            for k in range(14 if kind != 'crab' else 20):
                x, y = x0 + .22 + (k % 5) * .30, -.50 + (k // 5) * (.36 if kind != 'crab' else .30)
                sheet(.46, .30 if kind != 'crab' else .15, m, (x, y, .40 + (k % 3) * .02), (.18, .12, .4 + q.random() * .3), .06, .05)
            negi(26, .5, .42, 2)
    elif kind == 'saba':
        box((1.60, .70, .40), white, (-.28, 0, .28), r=.16)
        grain(60, x0 + .1, x1 - .1, .24)
        for k in range(6):
            def draw(d, im):
                im.paste('#c9d6dc', (0, 0, 128, 256))
                d.rectangle((0, 0, 128, 110), fill='#4a6878')
                for j in range(9):
                    d.line([(0, j * 16), (128, j * 16 + 20)], fill='#1f3440', width=6)
            sheet(.255, .80, mat(0xffffff, .12, image=paint(128, 256, draw, 3), coat=1, metal=.25), (-.95 + k * .27, 0, .50), (0, 0, 0), .02, .05)
    elif kind == 'squid':
        m = mat(0x9a4a22, .16, coat=1, vary=.45, sss=.2)
        for k in range(3):
            y = -.44 + k * .44
            lathe([(0, 0), (.17, .04), (.21, .4), (.19, .95), (.08, 1.22), (0, 1.26)], m, loc=(-.80, y, .32), rot=(0, 1.571, 0))
            leaf(.42, y, .34, 1.57, m, .24, .1)
            for j in range(4):
                tube([(-.80, y + (j - 1.5) * .06, .32), (-.94, y + (j - 1.5) * .08, .34), (-1.02, y + (j - 1.5) * .06, .28)], .030, m)
        side = True
    elif kind == 'sand':
        b, l, h, t, e = mat(0xfaf3e2, .8, bump=(40, .3)), mat(0x74b03a, .4, coat=.2), mat(0xf0a89a, .4), mat(0xd8321e, .2, coat=.8), mat(0xf6cf4a, .5)
        for k in range(4):
            x = -.82 + k * .54
            for j, (z, mm, th) in enumerate(((0, b, .12), (.13, l, .05), (.19, t if k % 2 else e, .08), (.28, h, .05), (.34, b, .12))):
                o = slab([(-.62, 0), (.62, 0), (0, .60)], th, mm, (x - .24 + z, 0, .10), (1.571, 0, 1.571), .02)
    elif kind == 'potato':
        p = mat(0xf0c860, .5, vary=.35, coat=.2, bump=(14, .4))
        for k in range(5):
            x, y = -.72 + (k % 3) * .68, -.34 + (k // 3) * .68 + (k % 2) * .06
            ball(.36, p, (x + (k // 3) * .3, y, .34), (1.1, .95, .8), (0, 0, k), rough=.06, rough_size=.3)
            box((.22, .20, .09), mat(0xfbe489, .15, sss=.5, coat=.7), (x + (k // 3) * .3, y, .66), (.08, .1, k * .7), .03)
        negi(40, .8, .60, 4)
    elif kind == 'tenmusu':
        n = mat(0x16261c, .5, bump=(40, .5))
        for k in range(5):
            x, y = -.76 + (k % 3) * .74, -.36 + (k // 3) * .70
            x += (k // 3) * .34
            o = slab([(-.34, 0), (.34, 0), (0, .60)], .34, white, (x, y + .16, .10), (1.571, 0, .15), .10)
            box((.26, .40, .30), n, (x, y - .01, .22), (0, 0, .15), .02)
            f = mat(0xd9a04a, .7, bump=(34, 1.), vary=.35)
            tube([(x, y - .02, .62), (x + .02, y + .02, .82), (x + .10, y + .02, 1.0)], .085, f, taper=lambda t: 1 - t * .4)
            leaf(x + .15, y + .02, 1.08, 1.1, mat(0x9ab0b8, .2, coat=.6), .11, 1.2)
    if side:
        box((.03, D - .14, .30), out, (x1 + .05, 0, .22), r=.005)
        xs = W / 2 - .30
        egg = mat(0xf8d046, .35, sss=.3, coat=.3)
        for k in range(2):
            box((.38, .20, .24), egg, (xs, .48 - k * .23, .24), (0, 0, .04), .05)
        for k in range(3):
            ball(.12, mat((0xc23a54, 0x4a8a34, 0xe8842a)[k], .25, coat=.7), (xs - .06 + (k % 2) * .14, -.10 - k * .20, .24), (1.2, .9, .7), rough=.03)
        leaf(xs, .18, .32, .5, mat(0x4f9a3a, .5), .20, .8)
    # The lid leans behind with its printed band.

    def cover(d, im):
        c = '#%06x' % color
        im.paste(c, (0, 0, 768, 520))
        for r in range(60, 700, 44):
            d.arc((384 - r, 560 - r, 384 + r, 560 + r), 180, 360, fill='#f3e6c8', width=3)
        d.rectangle((264, 0, 504, 520), fill='#f5ecd6')
        d.rectangle((276, 12, 492, 508), outline=c, width=5)
        cs = max(1, len(name))
        s = min(92, int(440 / cs))
        for k, ch in enumerate(name):
            write(d, 384, 260 + (k - (cs - 1) / 2) * s * 1.02, '｜' if ch == 'ー' else ch, s, '#2a1c14')
    sheet(W, D, mat(image=paint(768, 520, cover), rough=.4, coat=.3), (0, D / 2 + .42, .74), (1.12, 0, 0), .0, .05)


@thing('eki.tea')
def tea(id):
    c = mat(0x9ab86a, .2, glass=.35, coat=.7)
    lathe([(0, 0), (.50, 0), (.60, .06), (.62, .20), (.56, .66), (.40, .86), (.24, .92), (.24, 1.02), (0, 1.02)], mat(0x6f9a48, .2, coat=.8, sss=.2))
    lathe([(.34, .96), (.37, 1.0), (.40, 1.30), (.38, 1.32), (.34, 1.30), (.30, 1.04), (0, 1.02)], mat(0xf3f0e4, .2, coat=.8))
    tube([(.50, 0, .50), (.74, 0, .66), (.86, 0, .82)], .09, mat(0x6f9a48, .2, coat=.8), taper=lambda t: 1 - t * .45)
    tube([(-.36, 0, .84), (-.30, 0, 1.52), (.30, 0, 1.52), (.36, 0, .84)], .022, steel(0xb8a070, .35))

    def draw(d, im):
        im.paste('#f4eedc', (0, 0, 512, 256))
        d.rectangle((8, 8, 504, 248), outline='#4f7a34', width=8)
        write(d, 256, 128, 'お茶', 130, '#2f5a24')
    lathe([(.618, .16), (.60, .40), (.572, .60)], mat(image=paint(1024, 256, lambda d, im: (im.paste('#f4eedc', (0, 0, 1024, 256)), [write(d, 128 + k * 256, 128, '茶', 150, '#2f5a24') for k in range(4)])), rough=.6), seg=96).rotation_euler.z = -.4


# -- Beauty counter -----------------------------------------------------------------------------
LIPS = {'asayake': 0xc9432f, 'ringo': 0xb01f34, 'haskap': 0x7c2f58, 'suzuran': 0xd98a7c, 'lilac': 0xd2739a}
CHEEKS = {'yuki': 0xe8685f, 'momo': 0xee8fa0, 'anzu': 0xe79a66}
LIDS = {'cocoa': (0x8a5440, 0xc99a78), 'sakura': (0xd9738a, 0xf3c3cc), 'aurora': (0x3fb0a8, 0x8a6ad8), 'neon': (0x7a5cf0, 0xf05ab0)}
EYES = {'sea': 0x3f93c8, 'forest': 0x5a9a62, 'honey': 0xd09a3c, 'violet': 0x9a7ad0}
HAIR = {'cocoa': 0x6a4632, 'wheat': 0xc49a5c, 'snow': 0xdfe2ea, 'rose': 0xc45a7c, 'night': 0x3a58a0}


@thing(*['lips:' + k for k in LIPS])
def lipstick(id):
    c = LIPS[id[5:]]
    g, b = steel(0xe6c27a, .16), mat(0x0e0f14, .30, coat=.25)
    box((.62, .62, .92), b, (0, 0, .46), r=.05)
    box((.64, .64, .07), g, (0, 0, .90), r=.02)
    lathe([(.255, .93), (.255, 1.36), (.245, 1.38), (.21, 1.38)], g)
    o = lathe([(0, 1.30), (.200, 1.30), (.200, 1.78), (.192, 1.94), (.165, 2.06), (.11, 2.14), (0, 2.17)], mat(c, .26, coat=.35, sss=.1))
    cut = box((2, 2, 1), None, (.42, 0, 2.36), (0, .80, 0), 0)
    cut.hide_render = True
    m = o.modifiers.new('c', 'BOOLEAN')
    m.object = cut
    box((.62, .62, .98), b, (.72, .46, .32), (1.571, 0, .55), .05)
    box((.64, .64, .06), g, (.985, .885, .32), (1.571, 0, .55), .02)


@thing(*['cheeks:' + k for k in CHEEKS])
def compact(id):
    c = CHEEKS[id[7:]]
    g, w = steel(0xe6c27a, .16), mat(0xf6efe8, .14, coat=1)
    lathe([(0, 0), (.90, 0), (.96, .05), (.96, .16), (.92, .20), (.80, .20), (.78, .14), (0, .14)], w)
    lathe([(.955, .14), (.975, .17), (.955, .20), (.90, .205)], g)

    def draw(d, im):
        r, gg, b = c >> 16, c >> 8 & 255, c & 255
        im.paste((r, gg, b), (0, 0, 512, 512))
        for k in range(12):
            a = k / 12 * TAU
            d.ellipse((256 + math.cos(a) * 150 - 34, 256 + math.sin(a) * 150 - 34, 256 + math.cos(a) * 150 + 34, 256 + math.sin(a) * 150 + 34), fill=(min(255, r + 26), min(255, gg + 34), min(255, b + 34)))
        d.ellipse((206, 206, 306, 306), fill=(min(255, r + 30), min(255, gg + 44), min(255, b + 44)))
    o = lathe([(0, .175), (.76, .175), (.78, .15)], mat(image=paint(512, 512, draw, 7), rough=.8, bump=(70, .25)))
    for loop in o.data.loops:
        v = o.data.vertices[loop.vertex_index].co
        o.data.uv_layers[0].data[loop.index].uv = (v.x / 1.56 + .5, v.y / 1.56 + .5)
    tilt = (1.25, 0, 0)
    lathe([(0, 0), (.96, 0), (.98, .05), (.96, .10), (.84, .10)], w, loc=(0, 1.08, .98), rot=tilt)
    lathe([(0, .09), (.83, .09)], steel(0xf2f6fa, .03), loc=(0, 1.08, .98), rot=tilt)
    lathe([(.83, .10), (.86, .12), (.89, .10)], g, loc=(0, 1.08, .98), rot=tilt)
    q = random.Random(3)
    for k in range(260):
        a, r = q.random() * TAU, math.sqrt(q.random()) * .20
        tube([(.55 + math.cos(a) * r * .5, -1.02 + math.sin(a) * r * .5, .16), (.36 + math.cos(a) * r * .9, -.78 + math.sin(a) * r * .9, .22), (.20 + math.cos(a) * r * .8, -.58 + math.sin(a) * r * .8, .26)], .008, mat(0x3a2a26, .7) if k == 0 else bpy.data.materials[-1], cyclic_res=1)
    tube([(.54, -1.0, .15), (.90, -1.42, .10), (1.10, -1.66, .08)], .07, g)


@thing(*['lids:' + k for k in LIDS])
def palette(id):
    a, b = LIDS[id[5:]]
    g, k = steel(0xe6c27a, .16), mat(0x1c1a20, .14, coat=1)
    box((1.9, 1.06, .16), k, (0, 0, .08), r=.06)
    mix = lambda t: sum(int((a >> s & 255) * (1 - t) + (b >> s & 255) * t) << s for s in (16, 8, 0))
    pale = sum(min(255, int((b >> s & 255) * .5 + 128)) << s for s in (16, 8, 0))
    for j, c in enumerate((pale, b, mix(.4), a)):
        x = -.69 + j * .46
        box((.41, .78, .03), g, (x, 0, .165), r=.02)
        box((.36, .73, .05), mat(c, .5 if j % 2 else .3, metal=.0 if j % 2 else .35, bump=(80, .5), coat=.1), (x, 0, .165), r=.015)
    box((1.9, 1.06, .09), k, (0, .90, .55), (1.12, 0, 0), .04)
    box((1.70, .86, .02), steel(0xf2f6fa, .03), (0, .865, .535), (1.12, 0, 0), .005)
    tube([(-.9, -.80, .05), (.2, -.74, .06), (.72, -.71, .07)], .035, g)
    ball(.07, mat(0x4a3a34, .8), (.86, -.70, .08), (1.9, .9, .6))


@thing(*['eyes:' + k for k in EYES])
def lens(id):
    c = EYES[id[5:]]
    w = mat(0xf4f3ef, .16, coat=.9)
    for x, up in ((-.56, 0), (.62, 1)):
        lathe([(0, 0), (.50, 0), (.54, .05), (.54, .30), (.50, .34), (.46, .34), (.44, .10), (0, .06)], w, loc=(x, 0, 0))
        lathe([(0, .24), (.45, .24)], mat(0xe6f6ff, .0, glass=.9, ior=1.33), loc=(x, 0, 0))

    def draw(d, im):
        r, g, b = c >> 16, c >> 8 & 255, c & 255
        im.paste((r, g, b), (0, 0, 512, 512))
        q = random.Random(2)
        for k in range(240):
            t, s = k / 240 * TAU, .5 + q.random() * .9
            d.line([(256 + math.cos(t) * 90, 256 + math.sin(t) * 90), (256 + math.cos(t) * (150 + q.random() * 100), 256 + math.sin(t) * (150 + q.random() * 100))], fill=(min(255, int(r * s + 30)), min(255, int(g * s + 30)), min(255, int(b * s + 30))), width=4)
        d.ellipse((10, 10, 502, 502), outline=(r // 4, g // 4, b // 4), width=34)
        d.ellipse((176, 176, 336, 336), fill=(min(255, r // 3 + 150), min(255, g // 3 + 156), min(255, b // 3 + 160)))
    m = mat(image=paint(512, 512, draw, 2), rough=.04, coat=1)
    for x, y, z, s, rot in ((-.56, 0, .26, .36, (0, 0, 0)), (.30, -.72, .30, .50, (.62, .05, -.1))):
        o = lathe([(0, .20), (.30, .17), (.62, .06), (.78, -.10), (.84, -.18)], m, loc=(x, y, z), rot=rot, scale=(s, s, s))
        for loop in o.data.loops:
            v = o.data.vertices[loop.vertex_index].co
            o.data.uv_layers[0].data[loop.index].uv = (v.x / 1.66 + .5, v.y / 1.66 + .5)
        lathe([(.80, -.13), (1.0, -.30), (1.02, -.32), (.98, -.32)], mat(0xeaf6ff, 0, glass=.9), loc=(x, y, z), rot=rot, scale=(s, s, s))


@thing(*['hair:' + k for k in HAIR])
def dye(id):
    c = HAIR[id[5:]]
    lathe([(0, 0), (.50, 0), (.56, .05), (.56, 1.20), (.50, 1.42), (.26, 1.56), (.22, 1.62), (.22, 1.70)], mat(c, .14, glass=.25, coat=1, sss=.15))
    lathe([(.24, 1.66), (.27, 1.68), (.27, 2.02), (.24, 2.05), (0, 2.05)], steel(0xe6c27a, .18))

    def draw(d, im):
        im.paste('#f8f4ec', (0, 0, 1024, 512))
        for k in range(2):
            x = 256 + k * 512
            d.rectangle((x - 200, 30, x + 200, 482), outline='#b98d4b', width=6)
            d.line([(x - 150, 90), (x + 150, 90)], fill='#b98d4b', width=5)
            write(d, x, 158, 'ヘアカラー', 58, '#2a2622')
            n = 26
            for j in range(n):
                t = j / n
                d.line([(x - 150 + j * 11.6, 240), (x - 130 + j * 10 + math.sin(t * 6) * 26, 350), (x - 150 + j * 11.6, 460)], fill='#%06x' % c, width=7)
    lathe([(.565, .22), (.565, 1.06)], mat(image=paint(1024, 512, draw), rough=.45, coat=.2), seg=96).rotation_euler.z = -.75
    m = mat(c, .22, coat=.8, sheen=.4)
    q = random.Random(5)
    for k in range(70):
        y = (q.random() - .5) * .30
        z = .08 + q.random() * .14
        tube([(.50 + t * .16, -.66 + y + math.sin(t * .9 + .3) * .13 - t * .01, z + math.sin(t * 1.2) * .03) for t in range(8)], .013, m, cyclic_res=2, taper=lambda t: 1 - t * .6)
    tube([(.52, -.84, .10), (.50, -.66, .30), (.52, -.44, .12)], .05, steel(0xe6c27a, .2))


# -- Things that belong to a story -----------------------------------------------------------------
@thing('parcel')
def parcel(id):
    p = mat(0xb98a56, .8, bump=(20, .3), vary=.2)
    box((1.6, 1.15, .82), p, (0, 0, .41), r=.05)
    s = mat(0xc8402c, .7)
    for x, y, z in ((1.62, .06, .84), (.06, 1.17, .84)):
        box((x, y, z), s, (0, 0, .41), r=.02)
    for a in (-1, 1):
        tube([(0, 0, .84), (a * .30, a * .10, 1.10), (a * .42, a * .02, .92), (0, 0, .85)], .032, s)
        tube([(0, 0, .85), (a * .18, -a * .26, .90), (a * .30, -a * .40, .84)], .030, s)
    sheet(.5, .34, mat(0xf6f0e2, .7), (.46, -.32, .835), (0, 0, .1), 0, .008)


@thing('mitten', turn=.35)
def mitten(id):
    def knit(d, im):
        w, h = im.size
        d.rectangle((0, 0, w, h), fill='#7d1420')
        for y in range(0, h, 22):
            for x in range(0, w, 26):
                c = (172 + R.randrange(18), 26 + R.randrange(12), 36 + R.randrange(12))
                d.polygon([(x + 13, y + 20), (x + 1, y + 4), (x + 5, y - 2), (x + 13, y + 9), (x + 21, y - 2), (x + 25, y + 4)], fill=c)
        s, cx, cy = 7, w // 2, h * 40 // 100
        for k in range(6):
            a = k * TAU / 6
            for t in range(1, 11):
                pts = [(math.cos(a) * t, math.sin(a) * t)] + ([(math.cos(a) * t + math.cos(a + q) * 2.4, math.sin(a) * t + math.sin(a + q) * 2.4) for q in (-1, 1)] if t in (5, 8) else [])
                for u, v in pts:
                    d.rectangle((cx + u * s * 1.5 - s, cy + v * s * 1.5 - s, cx + u * s * 1.5 + s, cy + v * s * 1.5 + s), fill='#f6f0e4')
    pic = paint(620, 620, knit)
    m = mat(image=pic, rough=.95, sheen=.5, bump=(60, .5))
    # Palm and thumb run into each other, as knitted in one piece.
    data = bpy.data.metaballs.new('hand')
    data.resolution = data.render_resolution = .03
    data.threshold = .35
    for x, y, r, sx, sy in ((0, .10, .92, .80, 1.0), (0, .42, .86, .78, .9), (0, -.30, .84, .74, .8), (.56, -.06, .50, .55, .9), (.72, .20, .46, .52, .9)):
        e = data.elements.new(type='ELLIPSOID')
        e.co, e.radius, e.size_x, e.size_y, e.size_z = (x, y, .30), r, sx, sy, .36
    o = bpy.data.objects.new('hand', data)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.object
    me = o.data
    me.materials.clear()
    me.materials.append(m)
    uv = me.uv_layers.new()
    for l in me.loops:
        v = me.vertices[l.vertex_index].co
        uv.data[l.index].uv = (v.x / 2.1 + .5, v.y / 2.1 + .5)
    for q in me.polygons:
        q.use_smooth = True
    ribs = mat(0xf2ece0, .95, sheen=.6, bump=(50, .5))
    for k in range(17):  # The ribbed cuff.
        t = (k - 8) / 8
        u = .24 * math.sqrt(max(0, 1 - t * t))
        tube([(t * .52, -.62, .28 + u), (t * .56, -.82, .30 + u), (t * .54, -1.04, .28 + u)], .05, ribs)
    ball(.50, ribs, (0, -.83, .28), (1.06, .42, .44))
    # Held up towards whoever looks at it.
    from mathutils import Matrix
    bpy.context.view_layer.update()
    lift = Matrix.Translation((0, 0, .80)) @ Matrix.Rotation(.95, 4, 'X')
    for o in list(bpy.context.collection.objects):
        if o.type in ('MESH', 'CURVE'):
            o.matrix_world = lift @ o.matrix_world


@thing('postcard', turn=.2)
def postcard(id):
    def draw(d, im):
        for y in range(600):
            t = y / 600
            d.line([(0, y), (900, y)], fill=(int(240 - 90 * t), int(170 + 20 * t), int(130 + 90 * t)))
        d.polygon([(0, 400), (240, 180), (430, 380), (560, 270), (900, 420), (900, 600), (0, 600)], fill='#5a7488')
        d.polygon([(240, 180), (170, 246), (220, 236), (250, 262), (290, 232), (316, 260)], fill='#ffffff')
        d.rectangle((0, 460, 900, 600), fill='#2f5a78')
        d.rectangle((0, 0, 899, 599), outline='#fbf8f0', width=30)
    for k, (x, y, z, t) in enumerate(((.12, .16, .02, .35), (0, 0, .06, .05))):
        sheet(1.8, 1.2, mat(image=paint(900, 600, draw), rough=.3, coat=.4), (x, y, z), (0, 0, t), .03, .012)


# -- The studio -------------------------------------------------------------------------------
def studio():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = int(OPT.get('samples', 48))
    s.cycles.use_denoising = True
    s.cycles.max_bounces = s.cycles.transmission_bounces = 16
    s.cycles.transparent_max_bounces = 12
    s.render.film_transparent = True
    s.cycles.film_transparent_glass = True
    s.render.resolution_x = s.render.resolution_y = SIZE
    s.render.threads_mode, s.render.threads = 'FIXED', int(OPT.get('threads', 2))
    s.view_settings.view_transform = 'Standard'
    s.view_settings.exposure = 0
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    # A softbox overhead and a dark floor, so that metal and glass have something to mirror.
    co, sep, ramp = n.new('ShaderNodeTexCoord'), n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeValToRGB')
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = .30, (.05, .055, .07, 1)
    e[1].position, e[1].color = .95, (1.1, 1.05, 1.0, 1)
    k = ramp.color_ramp.elements.new(.62)
    k.color = (.24, .27, .33, 1)
    m = n.new('ShaderNodeMath')
    m.operation, m.inputs[1].default_value = 'MULTIPLY_ADD', .5
    m.inputs[2].default_value = .5
    l.new(co.outputs['Generated'], sep.inputs[0])
    l.new(sep.outputs['Z'], m.inputs[0])
    l.new(m.outputs[0], ramp.inputs[0])
    l.new(ramp.outputs[0], n['Background'].inputs[0])
    n['Background'].inputs[1].default_value = .62


def shoot(turn, path):
    s = bpy.context.scene
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in list(s.objects):
        if o.type in ('MESH', 'CURVE') and not o.hide_render:
            v = o.evaluated_get(dg)
            if o.type == 'MESH':
                pts += [v.matrix_world @ Vector(c) for c in v.bound_box]
            else:  # The box of a curve is not worked out before the first picture.
                w = o.data.bevel_depth
                pts += [Vector(q.co[:3]) + Vector((a, a, a)) * w * q.radius for f in o.data.splines for q in f.points for a in (-1, 1)]
    lo = Vector([min(p[i] for p in pts) for i in range(3)])
    hi = Vector([max(p[i] for p in pts) for i in range(3)])
    mid, big = (lo + hi) / 2, max(hi - lo)
    a, up = -math.pi / 2 - .42 + turn, .50
    out = Vector((math.cos(a) * math.cos(up), math.sin(a) * math.cos(up), math.sin(up)))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.lens = 85
    cam.rotation_euler = (-out).to_track_quat('-Z', 'Y').to_euler()
    # As near as the thing allows, from the points of its boxes.
    r, u = cam.rotation_euler.to_matrix().col[0], cam.rotation_euler.to_matrix().col[1]
    for _ in range(3):
        ex = [(p - mid).dot(r) for p in pts], [(p - mid).dot(u) for p in pts]
        mid = mid + r * (max(ex[0]) + min(ex[0])) / 2 + u * (max(ex[1]) + min(ex[1])) / 2
    half = max(max(abs((p - mid).dot(r)) for p in pts), max(abs((p - mid).dot(u)) for p in pts))
    cam.location = mid + out * half * 1.06 / math.tan(cam.data.angle / 2)
    cam.data.clip_start, cam.data.clip_end = .01, 500

    def lamp(d, size, power, color):
        L = bpy.data.lights.new('l', 'AREA')
        L.size, L.energy, L.color = size * big, power * big * big, color
        o = bpy.data.objects.new('l', L)
        s.collection.objects.link(o)
        v = (r * d[0] + u * d[1] + out * d[2]).normalized()
        o.location = mid + v * big * 3
        o.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
    lamp((-.9, 1.1, .8), 1.5, 175, (1, .93, .83))
    lamp((1.3, .35, -.5), 1.0, 170, (.72, .84, 1))
    lamp((.6, -.2, 1.2), 2.2, 20, (1, .97, .94))
    bpy.ops.mesh.primitive_plane_add(size=big * 9, location=(mid.x, mid.y, lo.z - .002))
    bpy.context.object.is_shadow_catcher = True
    s.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    ids = OPT['only'].split(',') if 'only' in OPT else list(THINGS)
    if 'part' in OPT:
        k, n = map(int, OPT['part'].split('/'))
        ids = ids[k::n]
    for i in ids:
        make, o = THINGS[i]
        studio()
        make(i)
        shoot(o.get('turn', 0), OUT / (i.replace(':', '_') + '.png'))
        print('done', i, flush=True)
