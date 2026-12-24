"""Blender: model leafy twigs and render them into the foliage atlas.

Quadrants: elm (top left), ginkgo (top right), Ezo spruce (bottom left) and
bare winter twigs (bottom right). Neutral colour, tinted by season in game.
Usage: blender -b --factory-startup -P art/foliage.py
"""
import sys, tempfile
from math import sin, cos, pi, hypot
from pathlib import Path
from random import Random
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from forge import bpy, Vector, reset, root

SIZE = 512
temp = Path(tempfile.mkdtemp())


def scene():
    reset()
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 40
    s.cycles.use_denoising = False
    s.render.film_transparent = True
    s.render.resolution_x = s.render.resolution_y = SIZE
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'Standard'
    s.world = bpy.data.worlds.new('sky')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .82
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.data.angle = 1.3, .4
    sun.rotation_euler = (.5, .35, 0)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type, cam.data.ortho_scale = 'ORTHO', 1.
    cam.location = (0, 0, 5)
    for o in (sun, cam):
        s.collection.objects.link(o)
    s.camera = cam
    return s


def skin(name, color, rough=.7, translucent=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    return m


class Sprig:
    def __init__(self, seed):
        self.rng = Random(seed)
        self.verts, self.faces, self.slot = [], [], []

    def leaf(self, base, heading, size, outline, tilt, roll, slot, ribs=0):
        """Fan of triangles along a cupped midrib."""
        c, s = cos(heading), sin(heading)
        start = len(self.verts)
        for u, v in outline:
            z = tilt * v + roll * u - .55 * abs(u) * abs(u) + (.03 * sin(v * 22) * abs(u) if ribs else 0)
            x, y, z = u * size, v * size, z * size
            self.verts.append((base[0] + x * c + y * s, base[1] - x * s + y * c, base[2] + z))
        n = len(outline)
        mid = len(self.verts)
        self.verts.append((base[0] + .45 * size * s, base[1] + .45 * size * c, base[2] + tilt * .45 * size))
        for k in range(n):
            self.faces.append((start + k, start + (k + 1) % n, mid))
            self.slot.append(slot)

    def stem(self, a, b, ra, rb, slot=0):
        d = Vector(b) - Vector(a)
        side = Vector((-d.y, d.x, 0))
        if side.length < 1e-6:
            return
        side.normalize()
        s = len(self.verts)
        up = Vector((0, 0, 1))
        for p, r in ((a, ra), (b, rb)):
            p = Vector(p)
            for v in (-side * r, up * r, side * r):
                self.verts.append(tuple(p + v))
        self.faces += [(s, s + 1, s + 4, s + 3), (s + 1, s + 2, s + 5, s + 4)]
        self.slot += [slot, slot]

    def object(self, materials):
        mesh = bpy.data.meshes.new('sprig')
        mesh.from_pydata(self.verts, [], self.faces)
        for m in materials:
            mesh.materials.append(m)
        for p, i in zip(mesh.polygons, self.slot):
            p.material_index = i
        o = bpy.data.objects.new('sprig', mesh)
        bpy.context.scene.collection.objects.link(o)


def ovate(teeth=9):
    """Elm: lopsided base, double teeth, drawn-out tip."""
    right = []
    for k in range(teeth + 1):
        t = k / teeth
        w = .34 * sin(pi * t ** .80) ** .8 * (1 - .25 * t)
        right.append((w * .90, t))
        if k < teeth:
            right.append((w * 1.07 + .012, t + .55 / teeth))
    left = [(-x * .94, y + .03 * (1 - y)) for x, y in reversed(right)]
    return [(0, 0), *right[1:-1], (0, 1.08), *left[1:-1]]


def fan():
    """Ginkgo: a cleft fan on a slender stalk."""
    arc = [(sin(a) * (.62 + .025 * sin(a * 23)) * (1 - .22 * np.exp(-(a / .10) ** 2)), .42 + cos(a) * .60 * (1 - .30 * np.exp(-(a / .10) ** 2))) for a in np.linspace(1.18, -1.18, 23)]
    return [(.012, 0), (.016, .38), *arc, (-.016, .38), (-.012, 0)]


def render(name, sprig, colors):
    sprig.object([skin(str(i), c) for i, c in enumerate(colors)])
    s = bpy.context.scene
    # Root at the bottom centre, everything inside the frame.
    foot = min(v[1] for v in sprig.verts)
    span = max(max(abs(v[0]) for v in sprig.verts) * 2, max(v[1] for v in sprig.verts) - foot) * 1.015
    s.camera.data.ortho_scale = span
    s.camera.location.y = foot + span * .498
    print(name, 'frame', round(span, 3))
    s.render.filepath = str(temp / (name + '.png'))
    bpy.ops.render.render(write_still=True)


wood = (.16, .12, .09)
shades = [(.62, .66, .50), (.70, .73, .55), (.52, .58, .44), (.76, .76, .58), (.58, .60, .42)]

scene()
s = Sprig(4)
rng, shape = s.rng, ovate()


def spray(at, heading, length, order):
    p, n = Vector(at), int(length / .034)
    for k in range(n):
        q = p + Vector((sin(heading), cos(heading), 0)) * length / n
        s.stem(p, q, .0042 * (1 - k / n) + .0014, .0042 * (1 - (k + 1) / n) + .0014)
        side = 1 if (k // 2) % 2 else -1
        if order and k in (2, 4, 6, 8, 10):
            spray(q, heading + side * rng.uniform(.65, .95), length * rng.uniform(.42, .60) * (1 - k / n * .5), order - 1)
        else:
            side = 1 if k % 2 else -1
            s.leaf((q.x, q.y, q.z + rng.uniform(-.01, .05)), heading + side * rng.uniform(.7, 1.15), rng.uniform(.070, .105), shape, rng.uniform(-.5, .5), rng.uniform(-.5, .5), 1 + rng.randrange(5), 1)
        heading += rng.uniform(-.09, .09)
        p = q
    s.leaf((p.x, p.y, p.z + .03), heading, .095, shape, .1, 0, 1 + rng.randrange(5), 1)


spray((0, -.47, 0), 0, .80, 2)
spray((-.02, -.44, -.03), -.62, .56, 1)
spray((.02, -.44, -.03), .62, .56, 1)
render('elm', s, [wood, *shades])

scene()
s = Sprig(9)
rng, shape = s.rng, fan()
for heading, length in ((0, .88), (-.27, .80), (.29, .78), (-.56, .70), (.58, .70), (-.84, .56), (.86, .56), (-1.12, .40), (1.14, .40)):
    p, n = Vector((0, -.47, 0)), 9
    for k in range(n):
        q = p + Vector((sin(heading), cos(heading), 0)) * length / n
        s.stem(p, q, .005, .004)
        if k > 0:
            for m in range(rng.randrange(4, 7)):     # Rosettes on short shoots.
                s.leaf((q.x, q.y, q.z + rng.uniform(0, .07)), rng.uniform(-pi, pi) * .82 + heading, rng.uniform(.068, .094), shape, rng.uniform(-.3, .6), rng.uniform(-.4, .4), 1 + rng.randrange(5), 1)
        heading += rng.uniform(-.06, .06)
        p = q
render('ginkgo', s, [wood, *[(r * 1.06, g, b * .86) for r, g, b in shades]])

scene()
s = Sprig(17)
rng = s.rng


def bough(at, heading, length, order, droop=0):
    p, n = Vector(at), max(5, int(length / .012))
    for k in range(n):
        q = p + Vector((sin(heading), cos(heading), 0)) * length / n
        t = k / n
        s.stem(p, q, .0040 * (1 - t) + .0012, .0040 * (1 - t) + .0011)
        for side in (-1, 1):
            for m in range(2):
                a = heading + side * rng.uniform(.55, 1.15)
                r = rng.uniform(.020, .032) * (1 - .35 * t)
                e = q + Vector((sin(a) * r, cos(a) * r, rng.uniform(-.004, .014)))
                s.stem(q, e, .0019, .0006, 1 + rng.randrange(4))
        if order and k % 5 == 2 and t < .93:
            reach = (.40 if order == 2 else .15) * (1 - t) ** .75 * rng.uniform(.82, 1.1) + .025
            for side in (-1, 1):
                bough(q, heading + side * rng.uniform(.72, .92), reach, order - 1)
        p = q


bough((0, -.49, 0), 0, .96, 2)
render('spruce', s, [(.22, .15, .10), (.46, .54, .48), (.56, .63, .55), (.38, .47, .43), (.66, .72, .62)])

scene()
s = Sprig(29)
rng = s.rng


def bare(at, heading, length, r, order):
    p, n = Vector(at), 6
    for k in range(n):
        heading += rng.uniform(-.13, .13)
        q = p + Vector((sin(heading), cos(heading), 0)) * length / n
        s.stem(p, q, r * (1 - k / n * .55), r * (1 - (k + 1) / n * .55), 0)
        if order and k > 0:
            side = 1 if (k + order) % 2 else -1
            bare(q, heading + side * rng.uniform(.42, .85), length * rng.uniform(.42, .66) * (1 - k / n * .35), r * .52, order - 1)
        p = q


for heading, length in ((0, .86), (-.42, .70), (.44, .72), (-.85, .48), (.88, .46)):
    bare((0, -.48, 0), heading, length, .0078, 3)
render('bare', s, [(.60, .57, .54)])

atlas = np.zeros((SIZE * 2, SIZE * 2, 4), np.float32)
from PIL import Image
for name, (gx, gy) in {'elm': (0, 0), 'ginkgo': (1, 0), 'spruce': (0, 1), 'bare': (1, 1)}.items():
    tile = np.asarray(Image.open(temp / (name + '.png')).convert('RGBA'), np.float32) / 255
    rgb, alpha = tile[..., :3], tile[..., 3:]
    print(name, 'coverage', round(float(alpha.mean()), 3), 'mean', (rgb * alpha).sum((0, 1)) / alpha.sum())
    # Bleed colour outward, so smaller mips have no dark rim.
    flat, weight = rgb * alpha, alpha.copy()
    for step in (1, 2, 4, 8, 16, 32, 64):
        for axis in (0, 1):
            for d in (-step, step):
                flat = flat + np.roll(flat, d, axis) * .5
                weight = weight + np.roll(weight, d, axis) * .5
    fill = flat / np.maximum(weight, 1e-6)
    out = np.where(alpha > .4, rgb, fill)
    atlas[gy * SIZE:(gy + 1) * SIZE, gx * SIZE:(gx + 1) * SIZE] = np.concatenate([out, alpha], -1)
path = root / 'web/assets/surfaces/foliage.webp'
Image.fromarray((np.clip(atlas, 0, 1) * 255).astype(np.uint8), 'RGBA').save(path, quality=86, method=6, exact=True)
print('foliage atlas', path.stat().st_size // 1024, 'KB')
