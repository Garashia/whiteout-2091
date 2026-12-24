"""Blender: elm, ginkgo and Ezo spruce in three levels of detail.

Names are SPECIES.VARIANT.LEVEL.PART, where PART is wood, twig, leaf, core or lights.
Foliage is cut from the twig atlas of foliage.py: folded cards around a dark
core, lit as one rounded crown. Winter shows the bare twigs instead.
Usage: blender -b --factory-startup -P art/flora.py -- [out.blend]
"""
import sys
from math import cos, sin, pi
from pathlib import Path
from random import Random
sys.path.insert(0, str(Path(__file__).resolve().parent))
from forge import bpy, bmesh, Vector, reset, export, root

SHEETS = {'elm': (0, .5), 'ginkgo': (.5, .5), 'spruce': (0, 0), 'bare': (.5, 0)}
reset()
paint = {}
for part in ('wood', 'twig', 'leaf', 'core', 'lights'):
    m = paint[part] = bpy.data.materials.new(part)
    m.use_nodes = True
    tint = m.node_tree.nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Color'
    m.node_tree.links.new(tint.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    m.use_backface_culling = part not in ('leaf', 'twig')


class Part:
    def __init__(self):
        self.verts, self.faces, self.normals, self.tones, self.uvs = [], [], [], [], []

    def card(self, foot, along, across, normal, tones, sheet, lift=(0, 0, 0), segments=1):
        """Twig folded along its stem. `along` and `across` are full lengths and
        half widths, `lift` drops the hems and the tip."""
        u0, v0 = SHEETS[sheet]
        hem, tip, fold = lift
        points, normals, shades, uvs, faces = [], [], [], [], []
        up = along.cross(across).normalized()
        if up.dot(normal) < 0:
            up = -up
        for k in range(segments + 1):
            t = k / segments
            for m in (-1, 0, 1):
                p = foot + along * t + across * m + up * (fold * (0 if m else 1)) + Vector((0, 0, 1)) * (hem * abs(m) + tip * t * t)
                points.append(p)
                normals.append(normal + across.normalized() * m * .30)
                shades.append(tones[0] + (tones[1] - tones[0]) * t)
                uvs.append((u0 + .5 * (.5 + m * .496), v0 + .5 * (.004 + .992 * t)))
        for k in range(segments):
            for m in (0, 1):
                i = k * 3 + m
                faces.append([i, i + 1, i + 4, i + 3])
        self.add(points, normals, shades, faces, uvs)

    def add(self, points, normals, tones, faces, uvs=None):
        base = len(self.verts)
        self.uvs += uvs or [(0, 0)] * len(points)
        self.verts += points
        self.normals += normals
        self.tones += tones
        self.faces += [[base + i for i in f] for f in faces]

    def tube(self, points, radii, sides, tone=1.):
        """One continuous tapered limb through all the points."""
        rings, normals = [], []
        ref = Vector((1, 0, 0))
        for i, p in enumerate(points):
            axis = (points[min(i + 1, len(points) - 1)] - points[max(0, i - 1)]).normalized()
            side = axis.cross(ref if abs(axis.dot(ref)) < .9 else Vector((0, 1, 0))).normalized()
            up = axis.cross(side)
            for k in range(sides):
                d = side * cos(2 * pi * k / sides) + up * sin(2 * pi * k / sides)
                rings.append(p + d * radii[i])
                normals.append(d)
        faces = []
        for i in range(len(points) - 1):
            for k in range(sides):
                j = (k + 1) % sides
                faces.append([i * sides + k, i * sides + j, (i + 1) * sides + j, (i + 1) * sides + k])
        self.add(rings, normals, [tone] * len(rings), faces)

    def object(self, name, part):
        # Winding follows the shading normal, so both renderers agree on the lit side.
        for f in self.faces:
            a, b, c = (self.verts[i] for i in f[:3])
            if (b - a).cross(c - a).dot(sum((self.normals[i] for i in f), Vector())) < 0:
                f.reverse()
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata([tuple(v) for v in self.verts], [], self.faces)
        tone = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for i, t in enumerate(self.tones):
            tone.data[i].color = (*(t if isinstance(t, tuple) else (t, t, t)), 1)
        mesh.materials.append(paint[part])
        if part in ('leaf', 'twig'):
            layer = mesh.uv_layers.new(name='UVMap')
            for loop in mesh.loops:
                layer.data[loop.index].uv = self.uvs[loop.vertex_index]
        for p in mesh.polygons:
            p.use_smooth = True
        mesh.normals_split_custom_set_from_vertices([tuple(n.normalized()) for n in self.normals])
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        obj['name'] = name
        return obj


def mass(leaf, centre, radius, squash, rng, level, tone):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=level, radius=1)
    seed = rng.random() * 9
    points, normals, tones = [], [], []
    for v in bm.verts:
        d = v.co.copy()
        bump = 1 + .13 * sin(d.x * 5 + seed) + .10 * sin(d.y * 6.3 + seed * 2) + .10 * sin(d.z * 5.7 - seed)
        points.append(centre + Vector((d.x, d.y, d.z * squash)) * radius * bump)
        normals.append(d + Vector((0, 0, .2)))
        tones.append(tone * (.62 + .38 * (d.z * .5 + .5)))
    leaf.add(points, normals, tones, [[v.index for v in f.verts] for f in bm.faces])
    bm.free()


def broadleaf(kind, variant, level):
    """The same limbs at every level: lower ones only stop at thicker orders."""
    rng = Random(len(kind) * 97 + variant * 31)
    wood, twig, leaf, core, lights = Part(), Part(), Part(), Part(), Part()
    upright = kind == 'ginkgo'
    sides = (9, 5, 3)[level]
    lean = Vector((rng.uniform(-.12, .12), rng.uniform(-.12, .12), 0))
    trunk = [Vector((0, 0, 0)), Vector((0, 0, .35)) + lean * .1, Vector((0, 0, 1.4)) + lean * .6, Vector((0, 0, 2.5)) + lean]
    wood.tube(trunk, [.34, .24, .19, .16], sides, .9)
    if level == 0:
        for k in range(5):     # Root flare.
            a = k * 2 * pi / 5 + .4
            wood.tube([Vector((cos(a) * .12, sin(a) * .12, .42)), Vector((cos(a) * .34, sin(a) * .34, .10)), Vector((cos(a) * .52, sin(a) * .52, -.05))], [.10, .09, .03], 4, .8)
    forks = {0: [], 1: [], 2: [], 3: []}

    def grow(start, direction, length, radius, order):
        # Each limb bends up toward the light on its way out.
        points, p, d = [start], start.copy(), direction.copy()
        steps = 3 if order > 1 else 2
        for _ in range(steps):
            d = (d + Vector((rng.uniform(-.24, .24), rng.uniform(-.24, .24), .22 if upright else .10))).normalized()
            p = p + d * length / steps
            points.append(p.copy())
        radii = [radius * (1 - .42 * i / steps) for i in range(steps + 1)]
        if order == 0:
            radii[-1] = radius * .2
        if order >= level:
            wood.tube(points, radii, max(3, sides - (3 - order) * 2), 1.)
        forks[order].append((points[0], points[-1], (points[-1] - points[0]).normalized()))
        if order == 0:
            return
        spin = rng.random() * 6.28
        for k in range(3):
            a = spin + k * 2.399
            t = 1 if k == 0 else rng.uniform(.40, .95)
            at = points[-2].lerp(points[-1], t) if t > .5 or steps < 3 else points[1].lerp(points[2], t * 2)
            spread = rng.uniform(.46, .84) * (.66 if upright else 1.)
            side = Vector((cos(a), sin(a), 0))
            grow(at, (d * .82 + side * spread).normalized(), length * rng.uniform(.60, .82), radius * .56, order - 1)

    # Elm opens like a vase, ginkgo keeps a leader with short side limbs.
    limbs = 9 if upright else 6
    for k in range(limbs):
        a = k * 2.399 + rng.uniform(-.3, .3)
        q = k / limbs
        if upright:
            foot = trunk[3] + Vector((0, 0, -.7 + q * 4.0))
            grow(foot, Vector((cos(a), sin(a), .62)).normalized(), 1.42 - q * .62, .090 - q * .03, 2)
        else:
            foot = trunk[2].lerp(trunk[3], min(1, .25 + q))
            grow(foot, Vector((cos(a) * .86, sin(a) * .86, (.42, 1.15, .70)[k % 3])).normalized(), (1.35, 1.90, 1.62)[k % 3] + .25 * rng.random(), .115, 3 if k % 2 == 0 else 2)
    if upright:
        wood.tube([trunk[3], trunk[3] + Vector((.05, .02, 2.4)), trunk[3] + Vector((0, .05, 4.3))], [.155, .09, .02], max(3, sides - 2), 1.)
        grow(trunk[3] + Vector((0, 0, 3.3)), Vector((0, 0, 1)), 1.0, .06, 2)
    else:
        wood.tube([trunk[3], trunk[3] + Vector((.06, -.05, 1.2)) + lean], [.155, .115], max(3, sides - 2), 1.)
        grow(trunk[3] + Vector((.06, -.05, 1.15)) + lean, Vector((lean.x, lean.y, 1)).normalized(), 1.80, .11, 3)
        for m in (0, 1, 2):
            a = 1.1 + m * 2.2
            grow(trunk[3] + Vector((.05, -.04, .35 + m * .35)) + lean * .5, Vector((cos(a), sin(a), .42)).normalized(), 1.35, .075, 2)

    every = [e for _, e, _ in forks[0]]
    middle = sum(every, Vector()) / len(every)
    extent = max((e - middle).length for e in every)
    middle.z -= extent * .18

    # Sprays leave the wood where buds would, darker toward the heart.
    nodes = forks[level]
    count, wide = ((3, .56), (3, .98), (3, 1.72))[level]
    for start, end, d in nodes:
        for k in range(count):
            foot = start.lerp(end, (.98, .55, .22)[k % 3])
            w = wide * rng.uniform(.80, 1.22) * (.90 if upright else 1.)
            out = foot - middle
            out = out.normalized() if out.length > .01 else Vector((0, 0, 1))
            axis = (d * (.9 if k % 3 == 0 else .35) + out * .75 + Vector((rng.uniform(-.7, .7), rng.uniform(-.7, .7), rng.uniform(-.25, .45)))).normalized()
            face = (out * .5 + Vector((rng.uniform(-.7, .7), rng.uniform(-.7, .7), .75))).normalized()
            side = axis.cross(face)
            if side.length < .1:
                side = axis.cross(Vector((.3, .9, .1)))
            side.normalize()
            reach = min(1.15, (foot + axis * w - middle).length / extent)
            shade = .30 + .72 * reach ** 1.6 + .13 * rng.random() + .10 * max(-1, min(1, (foot.z - middle.z) / extent))
            n = out * .80 + face * .30 + Vector((0, 0, .18))
            leaf.card(foot - axis * w * .10, axis * 2 * w, side * w, n, (shade * .72, shade * 1.10), kind, (-.18 * w, -.26 * w, .12 * w), 2 if level == 0 else 1)
    # A small dark heart per limb closes the view through the crown.
    for start, end, d in forks[2]:
        c = start.lerp(end, .9)
        if (c - middle).length < extent * .72:
            mass(core, middle.lerp(c, .8), extent * (.17, .19, .24)[level], .9, rng, 1, .30)
    # Winter: bare sprays continue every limb.
    reach = (.80, 1.45, 2.5)[level]
    for k, (start, end, d) in enumerate(nodes):
        for m in range((1, 2, 2)[level]):
            a = m * 1.571 + rng.uniform(-.5, .5)
            side = d.cross(Vector((cos(a), sin(a), .2))).normalized()
            span = reach * rng.uniform(.8, 1.2)
            face = side.cross(d)
            twig.card(start.lerp(end, .9 if m == 0 else .5), d * span, side * span * .5, Vector((face.x, face.y, rng.uniform(.0, .30))), (.95, 1.20), 'bare', (0, -.10 * span, .03 * span))
    if level == 0:
        for p in every[::5]:
            r = .040
            points = [p + Vector(v) * r for v in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1.3), (0, 0, -1.3))]
            lights.add(points, [q - p for q in points], [1.] * 6, [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]])
    print(kind, variant, level, 'height', round(max(e.z for e in every), 2), 'width', round(extent * 2, 2), 'nodes', len(nodes))
    return {'wood': wood, 'twig': twig, 'leaf': leaf, 'core': core, **({'lights': lights} if level == 0 else {})}


def spruce(variant, level):
    rng = Random(variant * 71 + 5)
    wood, leaf, core = Part(), Part(), Part()
    height = 8.8
    wood.tube([Vector((0, 0, 0)), Vector((0, 0, .5)), Vector((0, 0, height))], [.27, .2, .02], (8, 5, 3)[level], .95)
    whorls, around, segments = ((17, 9, 3), (11, 7, 2), (6, 6, 1))[level]
    # Shaded heart of the tree, well inside the needles.
    n = (8, 6, 5)[level]
    ring = lambda z, r: [Vector((cos(k * 2 * pi / n) * r, sin(k * 2 * pi / n) * r, z)) for k in range(n)]
    points = ring(.9, .85) + ring(4.2, .60) + ring(8.2, .06)
    core.add(points, [Vector((p.x, p.y, .3)) for p in points], [.26] * n + [.32] * n + [.42] * n, [[r * n + k, r * n + (k + 1) % n, (r + 1) * n + (k + 1) % n, (r + 1) * n + k] for r in (0, 1) for k in range(n)])
    for t in range(whorls):
        q = t / whorls
        z = .75 + q * 7.75
        reach = 2.45 * (1 - q) ** .84 + .24
        spin = rng.random() * 6.28
        count = around if q < .7 else around - 2
        for k in range(count):
            a = spin + k * 2 * pi / count + rng.uniform(-.18, .18)
            r = reach * rng.uniform(.80, 1.14)
            out, side = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
            rise = .34 * q - .05 + rng.uniform(-.06, .06)
            droop = (.30 + .34 * (1 - q)) * r
            tone = .70 + .24 * q + .16 * rng.random()
            wide = r * (.40, .52, .66)[level] + .06
            leaf.card(Vector((0, 0, z + r * .12)) + out * r * .04, (out + Vector((0, 0, rise))) * r, side * wide, out * .60 + Vector((0, 0, .82)),
                      (tone * .50, tone * 1.16), 'spruce', (-wide * .46, -droop * .62, .04 * r), segments)
    # Leader and its upright shoots.
    for k in range((3, 2, 1)[level]):
        a = k * pi / 3
        leaf.card(Vector((0, 0, 7.7)), Vector((0, 0, 1.45)), Vector((cos(a), sin(a), 0)) * .34, Vector((sin(a), -cos(a), .6)), (.8, 1.2), 'spruce')
    return {'wood': wood, 'leaf': leaf, 'core': core}


for kind in ('elm', 'ginkgo', 'spruce'):
    for variant in (0, 1):
        for level in (0, 1, 2):
            parts = spruce(variant, level) if kind == 'spruce' else broadleaf(kind, variant, level)
            for part, data in parts.items():
                obj = data.object(f'{kind}.{variant}.{level}.{part}', part)
                obj.location = (('elm', 'ginkgo', 'spruce').index(kind) * 22 + variant * 9, level * -11, 0)
                print(obj.name, sum(len(p.vertices) - 2 for p in obj.data.polygons))
export('flora', sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else root / 'art/editable/flora.blend')
