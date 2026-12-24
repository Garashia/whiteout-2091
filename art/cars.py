"""Blender: four parked cars, lofted from side and plan profiles.

White vertex colour marks the paint, which the game tints per car.
Usage: blender -b --factory-startup -P art/cars.py -- [out.blend]
"""
import sys
from math import cos, sin, pi
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from forge import bpy, bmesh, Matrix, reset, export, root, Forge

reset()
PAINT, GLASS, BLACK, CHROME = 0xffffff, 0x2a333c, 0x202226, 0xa9adb2


def lerp(table, x):
    """Piecewise smooth interpolation of [(x, value)...]."""
    if x <= table[0][0]:
        return table[0][1]
    for (a, p), (b, q) in zip(table, table[1:]):
        if x <= b:
            t = (x - a) / (b - a)
            return p + (q - p) * t * t * (3 - 2 * t) if abs(b - a) > .35 else p + (q - p) * t
    return table[-1][1]


def car(name, length, width, hood, roof, belt, cabin, plan, wheel, wheels, rails=False, taxi=False):
    """hood/roof/belt/plan are [(y, value)], y runs from nose (-) to tail (+).
    cabin holds glass stations (front low, front top, pillars..., rear top, rear low)."""
    f = Forge()
    front, fronttop, *pillars, reartop, rear = cabin
    ys = sorted({round(v, 3) for v in [-length / 2, -length / 2 + .05, -length / 2 + .16, -length / 2 + .42, wheels[0], front - .18, front, (front + fronttop) / 2, fronttop,
                *[p + s * .035 for p in pillars for s in (-1, 1)], reartop, (rear + reartop) / 2, rear, rear + .12, wheels[1], length / 2 - .32, length / 2 - .12, length / 2 - .04, length / 2]
                if -length / 2 <= v <= length / 2})
    bm = bmesh.new()
    color = bm.loops.layers.float_color.new('Color')
    rings = []
    for y in ys:
        half = lerp(plan, y) * width / 2
        shoulder, line = lerp(hood, y), lerp(belt, y)
        top = max(shoulder, lerp(roof, y)) if front <= y <= rear else shoulder
        inset = max(0, (top - shoulder)) * .34
        end = min(1, (length / 2 - abs(y)) / .16)
        low = .27 + .15 * (1 - end)
        crown = .045
        side = [(half * .82, low), (half * .985, low + .10), (half, .52), (half * .995, (.55 + line) / 2 + .05), (half * .965, min(line, shoulder)),
                (half * .925 if top > shoulder + .02 else half * .90, shoulder), (half * .925 - inset * .92, top - .075 if top > shoulder + .1 else shoulder + .004),
                (half * .925 - inset - .07, top - .012 if top > shoulder + .1 else shoulder + .012), (0, top + crown * end)]
        rings.append([bm.verts.new((s * x, y, z)) for s, pts in ((1, side), (-1, side[-2::-1])) for x, z in pts])
    n = len(rings[0])
    white, dark = (1, 1, 1, 1), (.018, .024, .032, 1)
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        mid = (ys[i] + ys[i + 1]) / 2
        for k in range(n):
            j = (k + 1) % n
            quad = [a[k], a[j], b[j], b[k]]
            face = bm.faces.new(quad)
            face.smooth = True
            m = min(k, n - 2 - k)       # Mirror index, 0 at the sill.
            pillar = any(abs(mid - p) < .036 for p in pillars)
            sideglass = m == 5 and front + .10 < mid < rear - .05 and not pillar
            screen = m in (6, 7) and (front < mid < fronttop or reartop < mid < rear)
            tint = dark if sideglass or screen else (.05, .05, .055, 1) if m == 0 or k == n - 1 else white
            for loop in face.loops:
                loop[color] = tint
    for ring in (rings[0], rings[-1]):
        face = bm.faces.new(ring)
        for loop in face.loops:
            loop[color] = white
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for e in bm.edges:
        if len(e.link_faces) == 2 and e.link_faces[0].normal.angle(e.link_faces[1].normal, 0) > .62:
            e.smooth = False
    mesh = bpy.data.meshes.new('body')
    bm.to_mesh(mesh)
    bm.free()
    f.groups[('shell', 'car')] = [mesh]
    nose, tail = -length / 2, length / 2
    hw = width / 2
    for y in wheels:
        for s in (-1, 1):
            x = s * (hw - .10)
            f.frame = Matrix.Translation((x + s * .035, y, wheel)) @ Matrix.Rotation(pi / 2 * s, 4, 'Y')
            f.lathe(0, 0, -.10, [(0, 0), (wheel - .03, 0), (wheel, .03), (wheel, .16), (wheel - .03, .19), (wheel * .66, .19)], BLACK, 'car', 14)
            f.lathe(0, 0, .065, [(wheel * .66, .03), (wheel * .60, .01), (.05, .035), (0, .04)], CHROME, 'car', 10, smooth=False)
            # Dark arch, slightly proud of the wing.
            f.lathe(0, 0, .0, [(wheel + .065, .04), (wheel + .065, .073), (0, .073)], 0x0b0c0e, 'car', 16)
            f.frame = Matrix()
    z = lerp(hood, nose + .16)
    for s in (-1, 1):
        f.box(s * (hw * .70), nose + .045, z - .20, hw * .36, .10, .12, 0xfff6de, 'car', .02)
        f.box(s * (hw * .74), tail - .035, lerp(hood, tail - .1) - .27, hw * .34, .09, .17, 0xb01620, 'car', .02)
        f.box(s * (hw + .075), front + .22, lerp(belt, front) + .02, .17, .11, .13, PAINT, 'car', .03)
        for p in (front + .55, pillars[0] + .26):
            f.box(s * (hw * .998), p + .30, lerp(belt, p) - .13, .03, .17, .03, CHROME, 'car')
        if rails:
            f.box(s * hw * .56, (fronttop + reartop) / 2, lerp(roof, 0) + .035, .04, (reartop - fronttop) * .86, .045, BLACK, 'car')
    f.box(0, nose + .012, .38, hw * 1.0, .05, .15, BLACK, 'car')
    f.box(0, nose + .012, z - .19, hw * .86, .04, .08, BLACK, 'car')
    f.box(0, nose - .012, .42, .33, .02, .165, 0xe9ebe6, 'car')
    f.box(0, tail + .004, .62, .33, .02, .165, 0xe9ebe6, 'car')
    for y in (nose + .02, tail - .02):
        f.box(0, y + (.10 if y < 0 else -.10), .27, hw * 1.72, .22, .11, 0x15171a, 'car', .03)
    if taxi:
        f.box(0, -.1, lerp(roof, 0) + .04, .46, .15, .14, 0xffe9a8, 'car', .04)
    made = f.objects(name)[0]
    made.name = made.data.name = name
    print(name, sum(len(p.vertices) - 2 for p in made.data.polygons))
    return made


taxi = car('car.taxi', 4.40, 1.70, [(-2.2, .60), (-2.02, .74), (-1.0, .88), (1.4, .92), (2.05, .93), (2.2, .72)],
           [(-1.0, .88), (-.42, 1.44), (.4, 1.50), (1.02, 1.44), (1.7, .92)], [(-2.2, .52), (-1.9, .62), (0, .82), (2.2, .80)],
           (-1.0, -.42, .32, 1.02, 1.62), [(-2.2, .72), (-1.95, .93), (-1.3, 1), (1.3, 1), (1.95, .95), (2.2, .80)], .315, (-1.35, 1.32), taxi=True)
kei = car('car.kei', 3.40, 1.48, [(-1.7, .58), (-1.55, .78), (-1.05, .94), (1.2, .98), (1.6, 1.0), (1.7, .8)],
          [(-1.05, .94), (-.55, 1.62), (.2, 1.74), (1.35, 1.70), (1.60, 1.0)], [(-1.7, .52), (-1.4, .66), (0, .84), (1.7, .86)],
          (-1.05, -.55, .28, 1.36, 1.58), [(-1.7, .80), (-1.5, .95), (-1.0, 1), (1.3, 1), (1.6, .97), (1.7, .88)], .285, (-1.12, 1.14))
suv = car('car.suv', 4.60, 1.84, [(-2.3, .66), (-2.14, .92), (-1.0, 1.06), (1.6, 1.10), (2.15, 1.10), (2.3, .86)],
          [(-1.0, 1.06), (-.40, 1.62), (.5, 1.70), (1.60, 1.62), (2.12, 1.10)], [(-2.3, .56), (-2.0, .76), (0, .96), (2.3, .96)],
          (-1.0, -.40, .36, 1.22, 1.62, 2.10), [(-2.3, .76), (-2.05, .94), (-1.4, 1), (1.5, 1), (2.05, .97), (2.3, .84)], .36, (-1.42, 1.38), rails=True)
van = car('car.van', 4.70, 1.70, [(-2.35, .72), (-2.26, 1.02), (-1.86, 1.12), (2.1, 1.14), (2.3, 1.12), (2.35, .9)],
          [(-1.9, 1.12), (-1.32, 1.84), (-.6, 1.95), (2.1, 1.93), (2.3, 1.12)], [(-2.35, .60), (-2.0, .84), (0, .96), (2.35, .96)],
          (-1.9, -1.32, -.42, .86, 2.14, 2.29), [(-2.35, .84), (-2.2, .96), (-1.6, 1), (2.0, 1), (2.25, .98), (2.35, .92)], .325, (-1.45, 1.40))
for k, o in enumerate((taxi, kei, suv, van)):
    o.location.x = k * 3
export('cars', sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else root / 'art/editable/cars.blend')
