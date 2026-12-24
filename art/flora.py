"""Blender: elm, ginkgo and Ezo spruce in three levels of detail.

Names are SPECIES.VARIANT.LEVEL.PART, where PART is wood, leaf or lights.
Leaves are real sprigs around a dark inner mass, lit as one rounded crown.
Usage: blender -b --factory-startup -P art/flora.py -- [out.blend]
"""
import sys
from math import cos, sin, pi
from pathlib import Path
from random import Random
sys.path.insert(0, str(Path(__file__).resolve().parent))
from forge import bpy, bmesh, Vector, reset, export, root

reset()
paint = {}
for part in ('wood', 'leaf', 'lights'):
    m = paint[part] = bpy.data.materials.new(part)
    m.use_nodes = True
    tint = m.node_tree.nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Color'
    m.node_tree.links.new(tint.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    m.use_backface_culling = part != 'leaf'


class Part:
    def __init__(self):
        self.verts, self.faces, self.normals, self.tones = [], [], [], []

    def add(self, points, normals, tones, faces):
        base = len(self.verts)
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
    rng = Random(len(kind) * 97 + variant * 31)
    wood, leaf, lights = Part(), Part(), Part()
    upright = kind == 'ginkgo'
    sides = (8, 5, 3)[level]
    lean = Vector((rng.uniform(-.12, .12), rng.uniform(-.12, .12), 0))
    trunk = [Vector((0, 0, 0)), Vector((0, 0, .35)) + lean * .1, Vector((0, 0, 1.4)) + lean * .6, Vector((0, 0, 2.6)) + lean]
    wood.tube(trunk, [.36, .24, .19, .16], sides, .9)
    if level == 0:
        for k in range(5):     # Root flare.
            a = k * 2 * pi / 5 + .4
            wood.tube([Vector((cos(a) * .12, sin(a) * .12, .42)), Vector((cos(a) * .34, sin(a) * .34, .10)), Vector((cos(a) * .52, sin(a) * .52, -.05))], [.10, .09, .03], 4, .8)
    tips, ends = [], []
    depth = (4, 2, 1)[level]

    def grow(start, direction, length, radius, order):
        # Each limb bends up toward the light on its way out.
        points, p, d = [start], start.copy(), direction.copy()
        steps = 3 if level == 0 and order > 1 else 2
        for _ in range(steps):
            d = (d + Vector((rng.uniform(-.20, .20), rng.uniform(-.20, .20), .16 if not upright else .24))).normalized()
            p = p + d * length / steps
            points.append(p.copy())
        radii = [radius * (1 - .42 * i / steps) for i in range(steps + 1)]
        if order == 0:
            radii[-1] = radius * .2
        wood.tube(points, radii, max(3, sides - (depth - order) * 2), 1.)
        if order == 0:
            tips.append(points[-1])
            return
        spin = rng.random() * 6.28
        kids = 3 if order > 1 else 2 + (level == 0)
        for k in range(kids):
            a = spin + k * 2.399
            t = 1 if k == 0 else rng.uniform(.45, .95)
            at = points[-2].lerp(points[-1], t) if t > .5 or steps < 3 else points[1].lerp(points[2], t * 2)
            spread = rng.uniform(.36, .62) * (.62 if upright else 1.)
            side = Vector((cos(a), sin(a), 0))
            grow(at, (d * .82 + side * spread).normalized(), length * rng.uniform(.62, .82), radius * .55, order - 1)

    limbs = 5
    for k in range(limbs):
        a = k * 2 * pi / limbs + rng.uniform(-.3, .3)
        out = .34 if upright else .74
        z = 1.75 + k * .20
        grow(trunk[2].lerp(trunk[3], min(1, (z - 1.4) / 1.2)), Vector((cos(a) * out, sin(a) * out, 1)).normalized(), 1.40 + .18 * rng.random(), .105, depth - (0 if level else 1))
    grow(trunk[3], Vector((0, 0, 1)), 1.7 if not upright else 2.3, .13, depth - (0 if level else 1))

    # Crown: overlapping rounded masses with sprigs over the surface.
    clumps = []
    count = 11 if not upright else 10
    for k in range(count):
        q, a = (k + .5) / count, k * 2.399 + variant
        if upright:
            reach, z, size = 1.02 * sin(pi * (.18 + q * .74)), 2.7 + q * 4.6, 1.12 - q * .42
        else:
            reach, z, size = 1.95 * sin(pi * (.30 + q * .62)), 3.0 + q * 3.1, 1.28 - q * .34
        clumps.append((Vector((cos(a) * reach, sin(a) * reach, z)) + lean, size * rng.uniform(.9, 1.12)))
    middle = Vector((0, 0, 4.7 if not upright else 4.9)) + lean
    if level == 2:
        clumps = clumps[::3]
        for c, size in clumps:
            mass(leaf, middle.lerp(c, .72), size * 1.62, 1.0 if upright else .80, rng, 2, .92)
    else:
        for c, size in clumps:
            mass(leaf, c, size * (.74 if level == 0 else .94), .86, rng, 1, .56 if level == 0 else .82)
        per = (88, 16)[level]
        wide = (.235, .46)[level]
        for c, size in clumps:
            for _ in range(per):
                z = rng.uniform(-.75, 1)
                a, r = rng.random() * 6.283, (1 - z * z) ** .5
                d = Vector((cos(a) * r, sin(a) * r, z * .86))
                p = c + d * size * rng.uniform(.80, 1.18)
                axis = (d + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1.1, .5)))).normalized()
                side = axis.cross(d + Vector((.01, .02, .03))).normalized()
                w = wide * rng.uniform(.7, 1.3)
                fold = d * w * .30
                tone = min(1.12, .58 + .34 * ((p.z - 2.6) / 4) + .20 * rng.random() + .10 * z)
                n = ((p - middle).normalized() * .62 + d * .55 + Vector((0, 0, .12)))
                leaf.add([p - axis * w, p + side * w * .62 + fold, p + axis * w * 1.15, p - side * w * .62 + fold], [n] * 4,
                         [tone * .8, tone, tone * 1.08, tone], [[0, 1, 2], [0, 2, 3]])
    if level == 0:
        for p in tips[::3]:
            r = .052
            points = [p + Vector(v) * r for v in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1.3), (0, 0, -1.3))]
            lights.add(points, [q - p for q in points], [1.] * 6, [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]])
    return {'wood': wood, 'leaf': leaf, **({'lights': lights} if level == 0 else {})}


def spruce(variant, level):
    rng = Random(variant * 71 + 5)
    wood, leaf = Part(), Part()
    height = 8.8
    wood.tube([Vector((0, 0, 0)), Vector((0, 0, .5)), Vector((0, 0, height))], [.27, .2, .02], (7, 5, 3)[level], .95)
    if level == 2:
        for t in range(4):
            q = t / 4
            z, r, rise = .9 + q * 7.2, 2.15 * (1 - q) ** .85 + .2, 2.6 - q * .7
            ring = [Vector((cos(k * pi / 3 + t) * r, sin(k * pi / 3 + t) * r, z)) for k in range(6)]
            apex = Vector((0, 0, z + rise))
            for k in range(6):
                a, b = ring[k], ring[(k + 1) % 6]
                n = [Vector((a.x, a.y, r * .7)), Vector((b.x, b.y, r * .7)), Vector(((a.x + b.x) / 2, (a.y + b.y) / 2, r))]
                leaf.add([a, b, apex], n, [.95, .95, .45], [[0, 1, 2]])
        return {'wood': wood, 'leaf': leaf}
    whorls, around = ((15, 9), (9, 7))[level]
    for t in range(whorls):
        q = t / whorls
        z = .85 + q * 7.7
        reach = 2.25 * (1 - q) ** .82 + .16
        spin = rng.random() * 6.28
        for k in range(around):
            a = spin + k * 2 * pi / around + rng.uniform(-.16, .16)
            r = reach * rng.uniform(.82, 1.12)
            out, side = Vector((cos(a), sin(a), 0)), Vector((-sin(a), cos(a), 0))
            droop = .26 + .34 * (1 - q)
            base, mid = Vector((0, 0, z + r * .30)), out * r * .55 + Vector((0, 0, z + r * .02))
            tip = out * r + Vector((0, 0, z - r * droop * .52))
            w = r * (.36 if level == 0 else .52)
            n = (out * .62 + Vector((0, 0, .80)))
            tone = .74 + .22 * q + .12 * rng.random()
            # Folded frond, spine high and hems low.
            hem = Vector((0, 0, -w * .52))
            leaf.add([base, mid, tip, out * r * .34 + side * w * .72 + hem * .7 + Vector((0, 0, z + r * .06)), out * r * .34 - side * w * .72 + hem * .7 + Vector((0, 0, z + r * .06)),
                      out * r * .74 + side * w * .64 + hem + Vector((0, 0, z - r * .12)), out * r * .74 - side * w * .64 + hem + Vector((0, 0, z - r * .12))],
                     [n, n, n, n + side * .5, n - side * .5, n + side * .5, n - side * .5], [tone * .36, tone * .86, tone * 1.14, tone * .8, tone * .8, tone, tone],
                     [[0, 3, 1], [0, 1, 4], [1, 3, 5], [1, 6, 4], [1, 5, 2], [1, 2, 6]])
            if level == 0:
                for s in (-1, 1):
                    for m in (.42, .66, .86):
                        p = base.lerp(mid, m * 1.7) if m < .5 else mid.lerp(tip, (m - .55) / .45)
                        e = p + side * s * w * (1.32 - m * .72) + out * r * .20 + Vector((0, 0, -w * .52))
                        leaf.add([p, p + out * r * .16 - Vector((0, 0, .04)), e], [n, n, n + side * s * .6], [tone * .7, tone * .9, tone * 1.18], [[0, 1, 2]])
    return {'wood': wood, 'leaf': leaf}


for kind in ('elm', 'ginkgo', 'spruce'):
    for variant in (0, 1):
        for level in (0, 1, 2):
            parts = spruce(variant, level) if kind == 'spruce' else broadleaf(kind, variant, level)
            for part, data in parts.items():
                obj = data.object(f'{kind}.{variant}.{level}.{part}', part)
                obj.location = (('elm', 'ginkgo', 'spruce').index(kind) * 22 + variant * 9, level * -11, 0)
                print(obj.name, sum(len(p.vertices) - 2 for p in obj.data.polygons))
export('flora', sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else root / 'art/editable/flora.blend')
