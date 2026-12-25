"""Blender: what rises out of the pavement.

Granite kerbs, their dropped and rounded pieces, light bollards,
benches, tree grates and the banks a snow plough leaves behind. Kerbs run along
+x with the road on the -y side. Placed by web/kerbs.js.
Usage: blender -b --factory-startup -P art/ground.py
"""
import random
import sys
from math import sin, cos, pi
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from forge import Forge, reset, export, root      # brings in bpy, which provides mathutils
from mathutils import Vector, noise

GRANITE, STEEL, IRON, TIMBER, CYAN, SNOW = 0xb9b5ae, 0x59626a, 0x3a3d40, 0x9a744e, 0x4fe9ff, 0xf2f6fa
HIGH, LOW, WIDE = .15, .025, .18
f = Forge()


def profile(h, wide=WIDE):
    """Section of a kerb stone, battered on the road side, (y, z) from the road."""
    c = min(.028, h * .6)
    return [(0, -.08), (wide, -.08), (wide, h - .006), (wide - .006, h), (c + .012, h), (.014, h - c * .35), (.010, h - c)]


def stone(at, h0, h1, tint):
    """One stone. at(t) gives the origin and the inward direction for t in 0..1."""
    rings = []
    steps = 4
    for k in range(steps + 1):
        t = k / steps
        (ox, oy), (nx, ny) = at(.0035 + t * .993)
        rings.append([(ox + nx * y, oy + ny * y, z) for y, z in profile(h0 + (h1 - h0) * t)])
    f.loft(rings, tint, 'granite')


def shade(k):
    v = .88 + .20 * random.Random(k).random()
    return sum(int(min(255, (GRANITE >> s & 255) * v)) << s for s in (16, 8, 0))


def straight(name, a, b):
    """One metre, stretched by the game; the shader draws the joints."""
    f.group = name
    f.loft([[(x, y, z) for y, z in profile(h)] for x, h in ((0, a), (1, b))], GRANITE, 'granite', caps=False)


def corner():
    """Quarter circle of 3 m about the origin; the ends drop to the crossings."""
    f.group = 'corner'
    heights = [LOW, HIGH, HIGH, HIGH, HIGH, LOW]
    for k in range(5):
        def at(t, k=k):
            a = (k + t) * pi / 10
            return (3 * cos(a), 3 * sin(a)), (-cos(a), -sin(a))
        stone(at, heights[k], heights[k + 1], shade('corner' + str(k)))


def bollard():
    f.group = 'bollard'
    f.lathe(0, 0, 0, [(.105, 0), (.105, .018), (.072, .035), (.060, .05), (.058, .66)], STEEL, 'steel', 20)
    f.lathe(0, 0, 0, [(.052, .66), (.052, .735)], CYAN, 'neon', 20)
    f.lathe(0, 0, 0, [(.058, .735), (.060, .745), (.060, .83), (.050, .862), (.026, .878), (0, .882)], STEEL, 'steel', 20)
    f.lathe(0, 0, 0, [(.0625, .22), (.0625, .27)], 0xd8dde0, 'steel', 20)


def bench():
    """2.4 m of larch on two granite blocks, lit from below."""
    f.group = 'bench'
    for x in (-.86, .86):
        f.rbox(x, 0, 0, .34, .46, .37, GRANITE, 'granite', .015, steps=2)
    for k in range(6):
        f.rbox(0, -.235 + k * .094, .385, 2.4, .080, .045, (TIMBER, 0x8b6644, 0xa57f58)[k % 3], 'timber', .008, steps=1)
    for y in (-.20, .20):
        f.box(0, y, .368, 2.28, .035, .018, STEEL, 'steel')
    f.box(0, -.12, .352, 1.30, .02, .015, CYAN, 'neon')
    f.box(0, .12, .352, 1.30, .02, .015, CYAN, 'neon')


def grate():
    """Cast-iron tree surround, 1.6 m square, in radial bars."""
    f.group = 'grate'
    for a in range(4):
        c, s = cos(a * pi / 2), sin(a * pi / 2)
        f.box(c * .77, s * .77, .0, .06 if a % 2 == 0 else 1.6, 1.6 if a % 2 == 0 else .06, .022, IRON, 'steel', .004)
    for k in range(48):
        a = k * pi / 24
        reach = .76 / max(abs(cos(a)), abs(sin(a)))
        f.beam((cos(a) * .36, sin(a) * .36, .010), (cos(a) * reach, sin(a) * reach, .010), .013 if k % 2 else .017, IRON, 'steel', 4)
    for r in (.36, .56, .74):
        f.tube([(cos(k * pi / 20) * r, sin(k * pi / 20) * r, .012) for k in range(40)], .014, IRON, 'steel', 4, closed=True)


def bank(name, seed, length, wide, high):
    """Ploughed snow: a slumped ridge, then the frozen lumps that rolled down it."""
    f.group = name
    rng = random.Random(seed)
    rings, n = [], 15
    for k in range(27):
        t = k / 26
        x = (t - .5) * length
        end = min(1, 4.2 * t, 4.2 * (1 - t)) ** .55
        ridge = high * end * (.78 + .42 * noise.noise(Vector((x * .55, seed, 3)))) + .01
        half = wide * (.42 + .58 * end) * (1 + .22 * noise.noise(Vector((x * .8, seed, 9))))
        ring = []
        for j in range(n):
            u = j / (n - 1) * 2 - 1
            rough = noise.fractal(Vector((x * 2.1, u * 2.4, seed)), 1, 2, 4) * .10 * end * (1 - u * u)
            ring.append((x, u * half + .04 * noise.noise(Vector((x * 1.7, u * 3, seed + 5))), max(-.03, ridge * (1 - abs(u) ** 1.7) * (1 - .22 * (u > .2) * u) + rough) - .03 * abs(u) ** 8))
        rings.append([*ring, (x, half * .9, -.08), (x, -half * .9, -.08)])
    f.loft(rings, SNOW, 'snow')
    for k in range(int(length * 5)):
        x, u = rng.uniform(-.44, .44) * length, rng.choice((-1, 1)) * rng.uniform(.35, 1.12)
        size = rng.uniform(.045, .15) * (1.15 - .4 * abs(u))
        z = max(0, high * .72 * (1 - min(1, abs(u)) ** 1.7))
        f.ball(x, u * wide * .92, z + size * .3, size, SNOW, 'snow', 1, (rng.uniform(.8, 1.4), rng.uniform(.7, 1.2), rng.uniform(.55, .9)), smooth=rng.random() > .5)


reset()
straight('run', HIGH, HIGH), straight('low', LOW, LOW)
straight('drop', HIGH, LOW), straight('rise', LOW, HIGH)
corner(), bollard(), bench(), grate()
bank('bank0', 3, 6.4, .62, .56), bank('bank1', 11, 4.6, .52, .40), bank('bank2', 23, 8.2, .74, .78)
made = f.objects('ground', soft=True, crease=35)
for o in made:
    print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons))
export('ground', root / 'art/editable/ground.blend')
