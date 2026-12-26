"""Blender: furniture, shop fittings and stock for the station building.

Every prop stands on the origin with its front toward -Y (+Z in the game).
Dimensions follow the real article: 720 mm table, 1500 mm gondola, 2100 mm
lift door. Usage: blender -b --factory-startup -P art/fittings.py
"""
import sys
from math import sin, cos, pi, radians
from pathlib import Path
from random import Random
sys.path.insert(0, str(Path(__file__).resolve().parent))
from forge import bpy, Vector, Matrix, Forge, reset, export, root

WHITE, WARM, INK, IRON = 0xf1efea, 0xe6dfd2, 0x22262b, 0x33373c
STEEL, OAK, WALNUT, BRASS = 0xffffff, 0xc79a66, 0x7d553a, 0xc9a45c
KRAFT, LEATHER = 0xb98d5c, 0x6d4630
made = []


class prop:
    """`with prop('name') as f:` collects one article."""

    def __init__(self, name, crease=50, group='shell', canopy=None):
        self.name, self.crease, self.group, self.canopy = name, crease, group, canopy

    def __enter__(self):
        self.f = Forge()
        self.f.group, self.f.canopy = self.group, self.canopy
        return self.f

    def __exit__(self, *error):
        if error[0]:
            return False
        objs = self.f.objects(self.name, soft=True, crease=self.crease)
        made.append((self.name, sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs)))


def arc(x, y, r, a, b, n=8):
    return [(x + r * cos(a + (b - a) * k / n), y + r * sin(a + (b - a) * k / n)) for k in range(n + 1)]


def oval(cx, cy, w, h, n=14, power=2.):
    out = []
    for k in range(n):
        a = 2 * pi * k / n
        c, s = cos(a), sin(a)
        out.append((cx + w / 2 * abs(c) ** (2 / power) * (1 if c >= 0 else -1), cy + h / 2 * abs(s) ** (2 / power) * (1 if s >= 0 else -1)))
    return out


# -- Stock --------------------------------------------------------------------
PACK = [0xb04a42, 0xe7e2d4, 0x3b5f80, 0xdcb765, 0x587f5e, 0xf4f2ec, 0x7d6484, 0xcf8c50, 0x3b3f46, 0xafc4ce, 0xd2aaa2, 0x86997a, 0xf0ebe0, 0x9a8a78]
SOFT = [0xe9e2d6, 0xd7c5ae, 0xb7a58f, 0x8d9aa3, 0x5b6b7a, 0x2f3a48, 0x9b6a58, 0xc9b9b4, 0x7a7f6a, 0xf2efe9, 0x3a3a3c, 0xa84f45]


def bottle(f, x, y, z, h, r, tint, cap, kind='enamel'):
    f.lathe(x, y, z, [(0, 0), (r * .94, 0), (r, h * .03), (r, h * .60), (r * .80, h * .70), (r * .36, h * .80), (r * .34, h * .90)], tint, kind, 10)
    f.lathe(x, y, z + h * .89, [(r * .42, 0), (r * .42, h * .10), (0, h * .11)], cap, 'enamel', 8)


def jar(f, x, y, z, h, r, tint, lid):
    f.lathe(x, y, z, [(0, 0), (r * .92, 0), (r, h * .08), (r, h * .72), (r * .86, h * .82)], tint, 'enamel', 12)
    f.lathe(x, y, z + h * .80, [(r * .92, 0), (r * .92, h * .19), (0, h * .20)], lid, 'enamel', 12)


def disc(f, x, y, z, r, tint, flat=1.):
    f.poly([(x + r * cos(2 * pi * k / 20), y, z + r * flat * sin(2 * pi * k / 20)) for k in range(20)], tint, 'enamel')


def printed(f, x, y, z, w, h, tint, other, design):
    """Front of a packet: brand bar, emblem, lines of text, a corner flash."""
    rng2 = Random(design)       # One design for every facing of a product.
    ink = rng2.choice([0xffffff, 0x22262b, 0xf4e7c4])
    look = rng2.randrange(4)
    if look == 0:
        f.box(x, y - .0012, z + h * .70, w * .98, .001, h * .16, ink, 'enamel')
        disc(f, x, y - .0030, z + h * .46, min(w, h) * .20, rng2.choice(PACK))
    elif look == 1:
        f.box(x - w * .30, y - .0012, z + h * .06, w * .20, .001, h * .88, other, 'enamel')
        disc(f, x + w * .12, y - .0030, z + h * .58, min(w, h) * .24, ink)
        disc(f, x + w * .12, y - .0036, z + h * .58, min(w, h) * .15, rng2.choice(PACK))
    elif look == 2:
        for k in range(4):
            f.box(x, y - .0012, z + h * (.12 + .10 * k), w * .96, .001, h * .045, (ink, other)[k % 2], 'enamel')
    else:
        disc(f, x, y - .0022, z + h * .34, min(w * .42, h * .42), other, .7)
        disc(f, x - w * .10, y - .0030, z + h * .36, min(w * .15, h * .22), ink)
    for k in range(rng2.randint(1, 3)):
        f.box(x + rng2.uniform(-.06, .06) * w, y - .0034, z + h * (.80 - .085 * k), w * rng2.uniform(.34, .70), .001, max(.0045, h * .038), ink if look != 0 else tint, 'enamel')


def goods(f, rng, x0, x1, y, z, depth, high, style='mixed'):
    """One shelf of stock, two or three deep, in repeated facings."""
    x = x0 + .02
    while x < x1 - .06:
        kind = rng.choice({'mixed': 'bbboojt', 'drink': 'oooot', 'jar': 'jjjb', 'box': 'bbbt', 'gift': 'bbbf'}[style])
        tint, other = rng.choice(PACK), rng.choice(PACK)
        faces, design = rng.randint(2, 4), rng2.random()
        if kind in 'bf':
            w, h, d = rng.uniform(.08, .19), rng.uniform(.10, high), rng.uniform(.05, .12)
            if kind == 'f':
                w, h, d = rng.uniform(.18, .26), rng.uniform(.04, .08), .16
            for _ in range(faces):
                if x + w > x1:
                    break
                for row in range(max(1, int(depth / (d + .01)))):
                    if row and h > high * .6 and row > 1:
                        break
                    piles = max(1, int(high / h)) if kind == 'f' else 1
                    for p in range(min(piles, 3)):
                        yy = y - depth / 2 + d / 2 + row * (d + .008)
                        f.box(x + w / 2, yy, z + p * h, w - .006, d, h - .002, tint, 'enamel')
                        if row == 0:
                            f.box(x + w / 2, yy - d / 2 - .0008, z + p * h + h * .28, w * .74, .0016, h * .38, other, 'enamel')
                            printed(f, x + w / 2, yy - d / 2 - .0012, z + p * h, w, h, tint, other, design)
                x += w + .004
        else:
            r, band = rng.uniform(.028, .045), rng2.randrange(3)
            h = min(high, rng.uniform(.16, .28) if kind == 'o' else rng.uniform(.09, .15))
            for _ in range(faces + 1):
                if x + 2 * r > x1:
                    break
                for row in range(2):
                    yy = y - depth / 2 + r + row * (2 * r + .01)
                    (bottle if kind == 'o' else jar)(f, x + r, yy, z, h, r, tint, other)
                    if row == 0:    # Paper label, its band and a few words.
                        paper = (0xf6f1e4, other, 0x22262b)[band]
                        f.lathe(x + r, yy, z + h * .16, [(r * 1.012, 0), (r * 1.012, h * .36)], paper, 'enamel', 14)
                        f.lathe(x + r, yy, z + h * .42, [(r * 1.022, 0), (r * 1.022, h * .06)], tint if band else other, 'enamel', 14)
                        disc(f, x + r, yy - r * 1.05, z + h * .32, r * .40, tint if band else other)
                        f.box(x + r, yy - r * 1.05, z + h * .20, r * 1.0, .001, .005, 0x22262b if band == 0 else 0xf6f1e4, 'enamel')
                x += 2 * r + .005
        x += rng.uniform(.006, .03)


def garment(f, x, z, tint, rng, long=.72, sleeve=.52, matrix=None):
    """Hung shirt or coat, facing along X. z is the hanger height."""
    ph, w = rng.uniform(0, 6), rng.uniform(.40, .47)
    fall = rng.uniform(.8, 1.2)

    def side(s):
        def at(u, v):
            y = (u - .5) * w * (1 + .10 * v)
            drop = -v * long - .10 * abs(u - .5) * 2 * (1 - v) ** 3 * 1.0
            belly = .016 + .010 * v + .010 * fall * v * sin(u * 15 + ph + s) + .006 * sin(u * 31 + ph)
            return (x + s * belly * (1 - (2 * u - 1) ** 6), y, z + drop)
        return at
    f.sheet(side(1), 10, 6, .003, tint, 'cloth')
    f.sheet(side(-1), 10, 6, .003, tint, 'cloth')
    for s in (-1, 1):
        y = s * w / 2
        f.tube([(x, y * .96, z - .11), (x + .006, y * 1.10, z - .20), (x, y * 1.10, z - .11 - sleeve * .6), (x - .008, y * 1.04, z - .11 - sleeve)],
               [.030, .036, .032, .026], tint, 'cloth', 8)
    f.tube([(x, -.20, z - .085), (x, -.03, z - .005), (x, 0, z + .01), (x, .03, z - .005), (x, .20, z - .085)], .006, OAK, 'plank', 6)
    f.tube([(x, 0, z + .01), (x, 0, z + .055), (x, .018, z + .085), (x, .034, z + .068)], .0024, STEEL, 'steel', 6)


def folded(f, x, y, z, tint, rng, w=.30, d=.24, h=.042):
    def at(u, v):
        edge = (1 - abs(2 * u - 1) ** 6) * (1 - abs(2 * v - 1) ** 8)
        return (x + (u - .5) * w, y + (v - .5) * d, z + h * (.35 + .65 * edge) + .002 * sin(u * 9 + x * 40))
    f.sheet(at, 6, 5, .004, tint, 'cloth')
    f.rbox(x, y, z, w * .985, d * .985, h * .62, tint, 'cloth', .016)


def shoe(f, x, y, z, tint, sole, turn=0, boot=False):
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
    plan = [(-.135, .030, .055), (-.11, .062, .075), (-.05, .064, .082), (.0, .058, .076), (.05, .070, .062), (.10, .074, .052), (.138, .040, .036)]
    rings = []
    for y0, w, h in plan:
        ring = []
        for k in range(12):
            a = 2 * pi * k / 12
            ring.append((w * .5 * cos(a), -y0, .018 + max(0, .5 + .5 * sin(a)) ** .8 * h))
        rings.append(ring)
    f.loft(rings, tint, 'enamel' if tint < 0x505050 else 'cloth', matrix=m)
    f.loft([[(p[0] * 1.06, p[1] * 1.02, 0) for p in map(lambda q: q, r)] and [(w * .54 * cos(2 * pi * k / 12), -y0 * 1.03, zz) for k in range(12) for zz in [0 if sin(2 * pi * k / 12) < 0 else .022]] for (y0, w, h), r in zip(plan, rings)], sole, 'body', matrix=m)
    top = .20 if boot else .012
    ring = lambda h, k: [(.029 * k * cos(2 * pi * j / 12), .085 + .040 * k * sin(2 * pi * j / 12), h) for j in range(12)]
    f.loft([ring(.066, 1.0), ring(.09 + top * .5, .95), ring(.092 + top, 1.02)], tint, 'enamel' if tint < 0x505050 else 'cloth', matrix=m)


def bag(f, x, y, z, tint, w=.30, h=.22, d=.12):
    f.loft([[(x + (px) * (1 - .12 * t), y + py * (1 - .45 * t * t), z + h * t) for px, py in oval(0, 0, w, d, 16, 4)] for t in (0, .06, .5, .92, 1)], tint, 'enamel')
    for s in (-1, 1):
        f.tube([(x + s2 * w * .26 * k, y + s * d * .24, z + h * .93 + hh) for s2, k, hh in ((-1, 1, 0), (-1, .98, .06), (-1, .72, .115), (0, 0, .135), (1, .72, .115), (1, .98, .06), (1, 1, 0))], .0055, tint, 'enamel', 6)
    f.rbox(x, y - d * .30, z + h * .78, .05, .006, .026, BRASS, 'brass', .002)


def loaf(f, x, y, z, w, d, h, tint, slash=True):
    rings = []
    for t in range(9):
        a = pi * t / 8
        k = max(.05, sin(a)) ** .55
        rings.append([(x + px * k, y - cos(a) * d / 2, z + max(0, py * k + h * .42)) for px, py in oval(0, 0, w, h, 12)])
    f.loft(rings, tint, 'body', shade=lambda c: .62 + .5 * min(1, max(0, (c.z - z) / h)))
    if slash:
        for k in (-.25, 0, .25):
            f.tube([(x - w * .28, y + d * (k - .05), z + h * .84), (x, y + d * k, z + h * .95), (x + w * .28, y + d * (k + .05), z + h * .84)], .006, 0xe6c38c, 'body', 5)


def books(f, rng, x0, x1, y, z, high, depth=.15):
    x = x0
    while x < x1 - .02:
        w, h, d = rng.uniform(.012, .036), rng.uniform(.70, .96) * high, rng.uniform(.8, 1) * depth
        n = rng.choice([1, 1, 2, 5])
        tint = rng.choice(SOFT + PACK)
        for _ in range(n):
            if x + w > x1:
                return
            f.box(x + w / 2, y - (depth - d) / 2, z, w - .0015, d, h, tint, 'body')
            if w > .014:            # Title and bands across the spine.
                front, ink = y - (depth - d) / 2 - d / 2 - .0006, 0xf2e9d2 if (tint >> 16) + (tint >> 8 & 255) + (tint & 255) < 420 else 0x2a2622
                f.box(x + w / 2, front, z + h * (.52 + .06 * (n % 3)), w * .42, .001, h * .30, ink, 'body')
                if n % 2:
                    f.box(x + w / 2, front, z + h * .12, w - .002, .001, .007, ink, 'body')
                    f.box(x + w / 2, front, z + h * .90, w - .002, .001, .006, ink, 'body')
            x += w
        if rng.random() < .09:
            x += .03


def shelf_frame(f, w, d, h, levels, tint=WHITE, back=True, kind='enamel'):
    for s in (-1, 1):
        f.rbox(s * (w / 2 - .015), 0, 0, .03, d, h, tint, kind, .004)
    f.rbox(0, -.01, 0, w, d - .02, .10, IRON, 'body', .004)
    if back:
        f.box(0, d / 2 - .01, .1, w - .05, .014, h - .1, tint, kind)
    for z in levels:
        f.rbox(0, 0, z - .026, w - .055, d - .03, .026, tint, kind, .004)
        f.rbox(0, -d / 2 + .010, z - .042, w - .06, .010, .042, 0xf7f5f0, 'enamel', .002)


# == Fixtures =================================================================
reset()
rng, rng2 = Random(2091), Random(38)

with prop('gondola') as f:                            # 1.8 x .90 x 1.45, both faces
    for s in (-1, 1):
        f.frame = Matrix.Rotation(0 if s < 0 else pi, 4, 'Z') @ Matrix.Translation((0, -.225, 0))
        shelf_frame(f, 1.8, .44, 1.45, [.18, .56, .90, 1.22])
        for z, h in ((.18, .28), (.56, .26), (.90, .24), (1.22, .19)):
            f.group = 'goods'
            goods(f, rng, -.86, .86, -.02, z, .32, h, 'mixed')
            f.group = 'detail'
            for k in range(7):
                f.box(-.72 + k * .24 + rng.uniform(-.03, .03), -.216, z - .036, .055, .002, .030, rng.choice([0xffffff, 0xffe37a, 0xffffff]), 'enamel')
            f.group = 'shell'
    f.frame = Matrix()
    f.rbox(0, 0, 1.45, 1.8, .06, .03, WHITE, 'enamel', .004)

with prop('wallshelf') as f:                          # 2.4 x .42 x 2.3
    shelf_frame(f, 2.4, .42, 2.30, [.16, .60, .98, 1.34, 1.70, 2.02], 0xe9e4da)
    for k, (z, h) in enumerate(((.16, .34), (.60, .28), (.98, .27), (1.34, .27), (1.70, .24), (2.02, .2))):
        f.group = 'goods'
        goods(f, rng, -1.14, 1.14, -.02, z, .30, h, ['mixed', 'jar', 'gift', 'box', 'mixed', 'box'][k])
        f.group = 'shell'
        f.box(0, -.155, z + (.37 if k < 5 else .25), 2.3, .014, .008, 0xfff1d6, 'glow')

with prop('chiller') as f:                            # 2.4 x .85 x 2.05 open multideck
    for s in (-1, 1):
        f.plate([(-.42, 0), (.42, 0), (.42, 2.05), (-.22, 2.05), (-.30, 1.86), (-.30, .52), (-.42, .42)], [], (s * 1.18, 0, 0), (0, 1, 0), (0, 0, 1), .05, 0xdcdfe0, 'enamel', .004)
    f.rbox(0, .395, 0, 2.32, .05, 2.05, 0xe7eaeb, 'enamel', .004)
    f.rbox(0, -.05, 0, 2.32, .72, .40, IRON, 'enamel', .02)
    f.rbox(0, -.02, 1.94, 2.32, .64, .11, 0xe7eaeb, 'enamel', .02)
    f.box(0, -.33, 1.925, 2.28, .03, .012, 0xf4fbff, 'glow')
    for z, d in ((.44, .62), (.80, .46), (1.12, .42), (1.44, .38), (1.70, .34)):
        y = .36 - d / 2
        f.rbox(0, y, z - .018, 2.30, d, .018, 0xf3f4f4, 'enamel', .003)
        f.box(0, y - d / 2 + .02, z - .024, 2.26, .02, .006, 0xf4fbff, 'glow')
        f.group = 'goods'
        goods(f, rng, -1.12, 1.12, y, z, d - .06, .23, 'drink' if z > 1 else 'gift')
        f.group = 'shell'

with prop('till') as f:                               # 2.0 x .75 x .95 cash desk
    f.rbox(0, 0, .08, 2.0, .72, .84, OAK, 'plank', .006)
    f.rbox(0, .02, 0, 1.92, .62, .08, IRON, 'body', .004)
    f.rbox(0, 0, .92, 2.06, .78, .04, WHITE, 'stone', .010, steps=2)
    for k in range(-9, 10):
        f.box(k * .10, -.366, .14, .035, .012, .74, WALNUT, 'plank')
    f.group = 'detail'
    # Terminal, cash drawer, card reader, tray, bags.
    f.rbox(.45, .08, .96, .40, .38, .09, INK, 'enamel', .01)
    f.beam((.45, .10, 1.05), (.45, .12, 1.18), .022, INK, 'enamel', 10)
    f.rbox(.45, .10, 1.16, .36, .025, .24, INK, 'enamel', .008, tilt=(-.32, 0))
    f.box(.45, .080, 1.175, .32, .004, .20, 0xcfe4f2, 'glow', tilt=(-.32, 0))
    f.rbox(.05, -.20, .96, .085, .17, .035, INK, 'enamel', .012, tilt=(.25, 0))
    f.box(.05, -.206, 1.000, .055, .07, .003, 0x9fd4ff, 'glow', tilt=(.25, 0))
    f.rbox(-.25, -.18, .96, .24, .18, .014, 0x6e4a33, 'enamel', .006)
    for k in range(4):
        f.rbox(-.72 + k * .035, .12, .96, .026, .20, .30, [KRAFT, WHITE, KRAFT, 0x2f4a5c][k], 'body', .002)
    bottle(f, -.45, -.22, .96, .17, .032, 0xf4f4f2, 0x3f84c4)

with prop('table_round') as f:
    f.lathe(0, 0, 0, [(0, 0), (.235, 0), (.24, .010), (.225, .022), (.06, .036), (.032, .06), (.028, .68), (.10, .70), (0, .702)], IRON, 'metal', 32)
    f.lathe(0, 0, .702, [(0, 0), (.335, 0), (.348, .010), (.35, .022), (.342, .030), (0, .031)], OAK, 'plank', 48)

with prop('table_long') as f:                         # 1.8 x .75
    f.rbox(0, 0, .705, 1.8, .75, .036, OAK, 'plank', .010, steps=2)
    for s in (-1, 1):
        f.tube([(s * .72, -.30, 0), (s * .70, -.27, .66), (s * .70, .27, .66), (s * .72, .30, 0)], .018, IRON, 'metal', 10)
    f.beam((-.70, 0, .66), (.70, 0, .66), .016, IRON, 'metal', 8)


def shell_chair(f, tint, kind, leg):
    def seat(u, v):
        # v runs from the front lip up the backrest.
        x = (u - .5) * (.43 - .05 * max(0, v - .5))
        if v < .52:
            t = v / .52
            y, z = -.22 + .40 * t, .452 - .018 * sin(pi * t) - .010 * (1 - t) ** 3
        else:
            t = (v - .52) / .48
            y, z = .18 + .055 * sin(t * pi * .5) + .045 * t, .452 + .36 * t - .05 * (1 - t) * 0
            y += -.020 * sin(pi * t)
        dish = (2 * u - 1) ** 2
        return (x, y - .028 * dish * (v > .52) * min(1, (v - .52) * 5), z + .016 * dish * (v <= .60))
    f.sheet(seat, 10, 18, .011, tint, kind)
    for s in (-1, 1):
        f.tube([(s * .21, -.21, 0), (s * .165, -.15, .435), (s * .165, .13, .435), (s * .20, .24, 0)], .0095, leg, 'metal', 8)
    f.beam((-.165, -.13, .432), (.165, -.13, .432), .008, leg, 'metal', 8)
    f.beam((-.165, .11, .432), (.165, .11, .432), .008, leg, 'metal', 8)


with prop('chair_oak') as f:
    shell_chair(f, OAK, 'plank', IRON)
with prop('chair_grey') as f:
    shell_chair(f, 0x5f6b73, 'cloth', STEEL)

with prop('stool') as f:                              # counter stool, 650 mm seat
    f.lathe(0, 0, 0, [(0, 0), (.20, 0), (.205, .008), (.19, .018), (.03, .03), (.022, .05), (.022, .60), (0, .60)], IRON, 'metal', 28)
    f.lathe(0, 0, .60, [(0, 0), (.165, 0), (.178, .02), (.175, .05), (.13, .066), (0, .070)], LEATHER, 'enamel', 28)
    f.tube([(.15 * cos(2 * pi * k / 24), .15 * sin(2 * pi * k / 24), .22) for k in range(24)], .008, IRON, 'metal', 8, closed=True)
    for k in range(3):
        a = 2 * pi * k / 3
        f.beam((0, 0, .22), (.15 * cos(a), .15 * sin(a), .22), .006, IRON, 'metal', 6)

with prop('sofa') as f:                               # 1.9 x .82 lounge sofa
    for x in (-.78, .78):
        for y in (-.28, .28):
            f.lathe(x, y, 0, [(.016, 0), (.022, .15), (0, .15)], WALNUT, 'plank', 12)
    f.rbox(0, 0, .14, 1.86, .80, .13, 0x4d565c, 'cloth', .035, steps=3)
    for s in (-1, 1):
        def cushion(u, v, s=s):
            e = (1 - abs(2 * u - 1) ** 5) * (1 - abs(2 * v - 1) ** 5)
            return (s * .425 + (u - .5) * .83, -.085 + (v - .5) * .62, .315 + .115 * e ** .5)
        f.sheet(cushion, 14, 12, .012, 0x66727a, 'cloth')
        f.rbox(s * .425, -.085, .26, .82, .61, .10, 0x66727a, 'cloth', .04, steps=3)

        def back(u, v, s=s):
            e = (1 - abs(2 * u - 1) ** 5) * (1 - abs(2 * v - 1) ** 4)
            return (s * .425 + (u - .5) * .82, .26 - .10 * e ** .5 + .07 * v, .37 + v * .42)
        f.sheet(back, 14, 10, .012, 0x66727a, 'cloth')
        f.rbox(s * .93, 0, .14, .13, .80, .46, 0x4d565c, 'cloth', .045, steps=3)
    f.rbox(0, .34, .14, 1.86, .15, .66, 0x4d565c, 'cloth', .05, steps=3)

with prop('bench') as f:                              # 2.1 m upholstered back-to-back seat
    for x in (-.8, .8):
        f.rbox(x, 0, 0, .06, .62, .35, IRON, 'metal', .008)
    f.rbox(0, 0, .33, 2.1, 1.02, .05, WALNUT, 'plank', .012, steps=2)
    for s in (-1, 1):
        for k in range(3):
            def pad(u, v, s=s, k=k):
                e = (1 - abs(2 * u - 1) ** 6) * (1 - abs(2 * v - 1) ** 6)
                return ((k - 1) * .69 + (u - .5) * .67, s * (.29 + (v - .5) * .42 * s), .39 + .055 * e ** .5)
            f.sheet(pad, 12, 8, .010, 0x8a6f58, 'cloth')
            f.rbox((k - 1) * .69, s * .29, .375, .665, .415, .035, 0x8a6f58, 'cloth', .014, steps=2)
    f.rbox(0, 0, .38, 2.06, .10, .34, 0x74604f, 'cloth', .035, steps=3)

# -- Clothing -------------------------------------------------------------------
with prop('rail') as f:                               # 1.5 m garment rail
    for s in (-1, 1):
        f.tube([(s * .75, -.26, .015), (s * .75, .26, .015)], .012, IRON, 'metal', 8)
        f.tube([(s * .75, 0, .015), (s * .75, 0, 1.42), (s * .73, 0, 1.46), (s * .69, 0, 1.475)], .012, IRON, 'metal', 10)
    f.beam((-.70, 0, 1.475), (.70, 0, 1.475), .012, IRON, 'metal', 10)
    run = [rng.choice(SOFT) for _ in range(5)]
    for k in range(17):
        garment(f, -.62 + k * .0775 + rng.uniform(-.008, .008), 1.40, run[k // 4], rng, .74 if k < 9 else .66)

with prop('rail_coats') as f:                         # wall rail, coats and a shelf above
    f.rbox(0, .20, 1.98, 1.8, .40, .035, OAK, 'plank', .008)
    f.beam((-.86, .16, 1.80), (.86, .16, 1.80), .014, BRASS, 'brass', 12)
    for x in (-.80, 0, .80):
        f.tube([(x, .39, 1.90), (x, .20, 1.90), (x, .16, 1.80)], .008, BRASS, 'brass', 8)
    f.frame = Matrix.Translation((0, .16, 0))
    run = [0x2f3a48, 0x8d7a62, 0x3a3a3c, 0x6e7566, 0xa0887a]
    for k in range(18):
        garment(f, -.76 + k * .089 + rng.uniform(-.01, .01), 1.725, run[k // 4], rng, 1.02, .58)
    f.frame = Matrix()
    f.group = 'detail'
    for k in range(6):
        for n in range(3):
            folded(f, -.72 + k * .288, .20, 2.015 + n * .042, rng.choice(SOFT), rng, .25, .28)
    f.group = 'shell'

with prop('torso', 60) as f:                          # tailor's dummy in a coat
    coat, shirt = 0x4a4f4c, 0xe8e3d8
    f.lathe(0, 0, 0, [(0, 0), (.16, 0), (.165, .012), (.14, .022), (.022, .035), (.014, .06), (.014, .80), (0, .8)], IRON, 'metal', 28)
    body = [(.225, .72, .74), (.222, .80, .72), (.205, .92, .70), (.186, 1.04, .70), (.190, 1.14, .72), (.206, 1.26, .72), (.212, 1.34, .66), (.196, 1.42, .58), (.130, 1.475, .62), (.066, 1.50, .92), (.060, 1.56, .95)]
    rings = [[(r * cos(2 * pi * k / 28), r * q * sin(2 * pi * k / 28) * (1 + .05 * sin(9 * 2 * pi * k / 28 + 1) * max(0, 1 - (z - .72) * 3)), z) for k in range(28)] for r, z, q in body]
    f.loft(rings, coat, 'cloth')
    f.lathe(0, 0, 1.55, [(.060, 0), (.058, .02), (.02, .03), (.012, .06), (0, .062)], OAK, 'plank', 20)
    for s in (-1, 1):
        f.tube([(s * .188, .0, 1.405), (s * .235, .004, 1.34), (s * .262, 0, 1.16), (s * .268, -.022, .98), (s * .258, -.05, .80)], [.050, .062, .055, .049, .043], coat, 'cloth', 14)
        # Lapels, collar and pockets.
        f.sheet(lambda u, v, s=s: (s * (.012 + .080 * u * (1 - .55 * abs(2 * v - 1))), -.128 - .012 * v + .030 * u, 1.16 + .27 * v), 4, 8, .006, 0x3d423f, 'cloth')
        f.rbox(s * .115, -.140, .93, .11, .010, .035, 0x3d423f, 'cloth', .003, tilt=(0, s * .10))
    f.sheet(lambda u, v: ((u - .5) * .085 * (.3 + v), -.133 - .010 * v + .02 * abs(u - .5), 1.18 + .24 * v), 4, 6, .003, shirt, 'cloth')
    f.tube([(.07 * cos(a), .062 * sin(a), 1.47 + .018 * sin(a)) for a in [pi * 1.5 + .5 + (2 * pi - 1) * k / 14 for k in range(15)]], .016, 0x3d423f, 'cloth', 8)
    for k in range(3):
        f.lathe(.012, -.146 + .001 * k, 1.13 - .10 * k, [(0, 0), (.009, 0), (.009, .004), (0, .005)], INK, 'enamel', 10)

with prop('stack_table') as f:                        # 1.6 x .9 display table with knitwear
    f.rbox(0, 0, .78, 1.6, .90, .045, OAK, 'plank', .008)
    f.rbox(0, 0, .22, 1.44, .74, .030, OAK, 'plank', .006)
    for x in (-.74, .74):
        for y in (-.39, .39):
            f.rbox(x, y, 0, .05, .05, .78, OAK, 'plank', .006)
    for i in range(4):
        for j in range(2):
            tint = rng.choice(SOFT)
            for n in range(rng.randint(3, 6)):
                folded(f, -.58 + i * .387, -.22 + j * .44, .825 + n * .043, tint, rng, .31, .34)
    for i in range(3):
        for n in range(4):
            folded(f, -.44 + i * .44, 0, .25 + n * .05, rng.choice(SOFT), rng, .38, .50, .05)

with prop('shoe_wall') as f:                          # 2.0 x .32 x 2.1
    f.box(0, .15, 0, 2.0, .02, 2.1, 0xd9cfc0, 'plank')
    for k, z in enumerate((.30, .66, 1.02, 1.38, 1.74)):
        f.rbox(0, -.01, z, 1.96, .30, .022, WALNUT, 'plank', .004)
        f.box(0, .10, z - .014, 1.9, .012, .008, 0xfff1d6, 'glow')
        for i in range(6):
            tint = rng.choice([0x2c2622, 0x6d4630, 0xe8e4dc, 0x3a4350, 0x8d6b4a, 0xa33f36, 0xc9c2b6])
            f.group = 'goods'
            for s in (-1, 1):
                shoe(f, -.80 + i * .32 + s * .046, .01, z + .022, tint, 0xe6e0d4 if tint > 0x505050 else 0x2a2420, s * .06, boot=k < 2 and i % 2 == 0)
            f.group = 'shell'

with prop('bag_shelf') as f:                          # 2.0 x .36 x 2.1
    f.box(0, .17, 0, 2.0, .02, 2.1, 0xcfc6b8, 'cloth')
    for k, z in enumerate((.42, .92, 1.40, 1.82)):
        f.rbox(0, 0, z, 1.96, .33, .030, 0xe8e2d6, 'stone', .004)
        f.box(0, .12, z - .010, 1.9, .012, .008, 0xfff1d6, 'glow')
        f.group = 'goods'
        for i in range(5):
            bag(f, -.78 + i * .39 + rng.uniform(-.02, .02), 0, z + .03, rng.choice([0x6d4630, 0x2c2c30, 0xb08a5e, 0x7e3430, 0xd8cdbb, 0x3d5247, 0x8a8f94]),
                rng.uniform(.24, .32), rng.uniform(.17, .25), rng.uniform(.09, .13))
        f.group = 'shell'

# -- Books, cosmetics, food -------------------------------------------------------
with prop('bookcase') as f:                           # 1.8 x .30 x 2.1
    shelf_frame(f, 1.8, .30, 2.12, [.14, .47, .80, 1.13, 1.46, 1.79], OAK, kind='plank')
    f.rbox(0, 0, 2.12, 1.82, .32, .03, OAK, 'plank', .004)
    f.group = 'goods'
    for z in (.14, .47, .80, 1.13, 1.46, 1.79):
        books(f, rng, -.86, .86, .03, z, .285, .19)

with prop('booktable') as f:                          # 1.8 x 1.0 island of face-up titles
    f.rbox(0, 0, 0, 1.70, .90, .62, WALNUT, 'plank', .006)
    f.rbox(0, 0, .62, 1.80, 1.0, .035, OAK, 'plank', .008)
    for i in range(8):
        for j in range(4):
            tint, h = rng.choice(SOFT + PACK), 0
            for n in range(rng.randint(2, 9)):
                t = rng.uniform(.014, .024)
                f.box(-.77 + i * .22 + rng.uniform(-.004, .004), -.375 + j * .25, .655 + h, .135, .19, t - .001, 0xf4f0e6, 'body')
                f.box(-.77 + i * .22, -.375 + j * .25, .655 + h + t - .002, .138, .193, .002, tint, 'enamel')
                h += t

with prop('cosmetic') as f:                           # 1.6 x .6 counter with testers and mirror
    f.rbox(0, 0, 0, 1.6, .58, .08, INK, 'body', .003)
    f.rbox(0, 0, .08, 1.6, .60, .74, 0xf3ece6, 'enamel', .010, steps=2)
    f.rbox(0, 0, .82, 1.64, .64, .03, 0xf7f4f1, 'stone', .008, steps=2)
    f.box(0, -.304, .16, 1.5, .006, .010, 0xffe9d6, 'glow')
    f.rbox(0, .20, .85, 1.5, .16, .10, 0xf7f1ec, 'enamel', .008)
    f.rbox(0, .25, .95, 1.5, .08, .10, 0xf7f1ec, 'enamel', .008)
    for row, (y, z) in enumerate(((-.02, .85), (.20, .95), (.25, 1.05))):
        x = -.70
        while x < .70:
            h, r = rng.uniform(.06, .13), rng.uniform(.012, .022)
            tint = rng.choice([0xd99a8f, 0xf3e3d6, 0xc7a6b8, 0xe9d9a8, 0x9c3d45, 0xf4f4f4])
            (bottle if rng.random() < .5 else jar)(f, x, y, z, h, r, tint, rng.choice([BRASS, 0xf4f4f4, INK]))
            x += rng.uniform(.045, .075)
    f.lathe(.52, .05, .85, [(0, 0), (.07, 0), (.07, .01), (.008, .02), (.008, .16), (0, .16)], BRASS, 'brass', 20)
    f.frame = Matrix.Translation((.52, .05, 1.13)) @ Matrix.Rotation(radians(78), 4, 'X')
    f.lathe(0, 0, -.006, [(0, 0), (.125, 0), (.13, .006), (.125, .012), (0, .012)], STEEL, 'steel', 36)
    f.frame = Matrix()

with prop('breads') as f:                             # 2.0 x .75 bakery table, two tiers
    f.rbox(0, 0, 0, 1.94, .69, .74, WALNUT, 'plank', .008)
    f.rbox(0, 0, .74, 2.0, .75, .035, OAK, 'plank', .010)
    f.rbox(0, .18, 1.02, 1.96, .36, .025, OAK, 'plank', .006)
    for x in (-.94, 0, .94):
        f.rbox(x, .18, .775, .03, .32, .245, OAK, 'plank', .004)
    crust = [0xb8763a, 0xa8652c, 0xc98d4a, 0x96552a]
    for i in range(6):
        x = -.82 + i * .328
        for level, y0, n in ((.775, -.19, 3), (1.045, .18, 2)):
            f.lathe(x, y0, level, [(0, 0), (.135, 0), (.150, .030), (.143, .030), (.130, .008), (0, .008)], 0xb58a55, 'plank', 20, squash=1.0)
            kind = rng.randrange(4)
            for k in range(n * 2):
                a = 2 * pi * k / (n * 2)
                if kind == 0:
                    loaf(f, x + .062 * cos(a), y0 + .062 * sin(a), level + .010 + .012 * (k % 2), .075, .105, .055, rng.choice(crust))
                elif kind == 1:
                    f.lathe(x + .068 * cos(a), y0 + .068 * sin(a), level + .01, [(0, 0), (.040, .002), (.047, .018), (.038, .038), (.018, .046), (0, .047)], rng.choice(crust), 'body', 12)
                elif kind == 2:
                    f.tube([(x + .068 * cos(a) + .036 * cos(b), y0 + .068 * sin(a) + .036 * sin(b), level + .028) for b in [2 * pi * q / 12 for q in range(12)]], .017, rng.choice(crust), 'body', 8, closed=True)
                else:
                    f.loft([[(x + .068 * cos(a) + (t - .5) * .11, y0 + .068 * sin(a) + py * (.35 + .65 * sin(pi * t)), level + .026 + pz * (.35 + .65 * sin(pi * t))) for py, pz in oval(0, 0, .055, .045, 8)] for t in (0, .2, .4, .6, .8, 1)], rng.choice(crust), 'body')
    f.sheet(lambda u, v: (-.99 + 1.98 * u, -.37 + .20 * v ** 2, .80 + .30 * v), 4, 8, .005, 0xdfeef2, 'pane')

with prop('cakecase') as f:                           # 1.8 x .72 x 1.2 patisserie case
    f.rbox(0, 0, 0, 1.8, .70, .42, 0x2f3338, 'enamel', .008)
    f.rbox(0, .02, .42, 1.76, .64, .03, STEEL, 'steel', .004)
    f.rbox(0, .33, .42, 1.8, .04, .74, STEEL, 'steel', .004)
    f.rbox(0, .08, 1.15, 1.8, .54, .035, 0x2f3338, 'enamel', .008)
    f.box(0, -.10, 1.143, 1.7, .03, .008, 0xfff3dc, 'glow')
    f.rbox(0, .10, .78, 1.72, .40, .010, 0xe4eef0, 'pane', .002)
    f.sheet(lambda u, v: (-.89 + 1.78 * u, -.33 + .16 * v ** 3, .46 + .69 * v), 2, 8, .008, 0xdfeef2, 'pane')
    for s in (-1, 1):
        f.box(s * .892, 0, .45, .008, .62, .70, 0xdfeef2, 'pane')
    for z, y, n in ((.452, -.06, 9), (.792, .08, 9)):
        for i in range(n):
            x = -.78 + i * 1.56 / (n - 1)
            tint = rng.choice([0xf6ead2, 0x5a3424, 0xe9a6a0, 0xc7d59a, 0xf3cf74])
            for j in range(3):
                yy = y - .12 + j * .12
                f.lathe(x, yy, z, [(0, 0), (.052, 0), (.055, .004), (0, .004)], WHITE, 'enamel', 14)
                if i % 2:
                    f.lathe(x, yy, z + .004, [(0, 0), (.036, 0), (.036, .045), (.030, .050), (0, .050)], tint, 'enamel', 14)
                    f.ball(x, yy, z + .062, .012, 0xb8202a, 'enamel', 2)
                else:
                    for t, (c, h) in enumerate(((0xe8c58c, .018), (tint, .012), (0xe8c58c, .014), (0xfaf4ea, .010))):
                        f.box(x, yy, z + .004 + [0, .018, .030, .044][t], .040, .085, h, c, 'body')

with prop('ramen_counter') as f:                      # 3.0 m open kitchen counter
    f.rbox(0, 0, 0, 3.0, .16, 1.04, 0x9a7650, 'plank', .006)
    for k in range(-14, 15):
        f.box(k * .104, -.085, .06, .04, .014, .94, WALNUT, 'plank')
    f.rbox(0, -.20, .98, 3.0, .50, .045, OAK, 'plank', .012, steps=2)
    f.rbox(0, .16, 1.10, 3.0, .24, .035, OAK, 'plank', .008)
    f.rbox(0, .04, 1.02, 3.0, .05, .10, WALNUT, 'plank', .004)
    f.group = 'detail'
    for i in range(4):
        x = -1.12 + i * .75
        f.lathe(x, -.22, 1.025, [(0, 0), (.045, 0), (.050, .012), (.095, .055), (.108, .078), (.102, .078), (.088, .052), (0, .050)], 0x8e2f28 if i % 2 else 0xefe9dc, 'enamel', 28)
        f.lathe(x, -.22, 1.078, [(0, 0), (.094, 0), (0, .001)], 0xb06f33, 'enamel', 24)
        f.lathe(x + .02, -.20, 1.080, [(0, .010), (.03, .006), (.05, 0)], 0xecd9a0, 'body', 12)
        f.ball(x - .04, -.25, 1.082, .020, 0xf7f2e6, 'enamel', 2, (1, 1, .5))
        f.rbox(x + .03, -.27, 1.080, .035, .05, .006, 0x24321f, 'body', .001)
        jar(f, x + .30, -.05, 1.025, .10, .026, [0x8a2a1e, 0x2c2622, 0xe8e4dc][i % 3], INK)
        f.lathe(x + .37, -.05, 1.025, [(.030, 0), (.034, .10), (0, .10)], WALNUT, 'plank', 14)
        for k in range(6):
            f.beam((x + .37 + rng.uniform(-.015, .015), -.05 + rng.uniform(-.015, .015), 1.08), (x + .37 + rng.uniform(-.025, .025), -.05 + rng.uniform(-.025, .025), 1.24), .0028, 0xd7b78a, 'plank', 5)

with prop('kitchen') as f:                            # 3.0 x .75 back bar with range hood
    f.rbox(0, .05, 0, 3.0, .68, .86, STEEL, 'steel', .008)
    f.box(0, .39, .86, 3.0, .02, 1.3, STEEL, 'steel')
    for k in range(3):
        x = -1.05 + k * .62
        f.lathe(x, .02, .86, [(0, 0), (.21, 0), (.22, .01), (.22, .40), (.228, .41), (.215, .41), (.21, .03), (0, .03)], STEEL, 'steel', 32)
        f.lathe(x, .02, 1.21, [(0, 0), (.21, 0), (0, .001)], 0xd6b98a, 'enamel', 24)
        for s in (-1, 1):
            f.tube([(x + s * .22, -.03, 1.16), (x + s * .265, -.03, 1.17), (x + s * .265, .07, 1.17), (x + s * .22, .07, 1.16)], .008, STEEL, 'steel', 8)
    f.plate([(-.40, 0), (.40, 0), (.24, .46), (-.24, .46)], [], (0, .04, 1.98), (0, 1, 0), (0, 0, 1), 3.0, STEEL, 'steel', .004)
    f.box(0, .04, 1.972, 2.7, .10, .010, 0xfff3dc, 'glow')
    f.rbox(.95, .24, 1.42, 1.0, .28, .022, STEEL, 'steel', .003)
    for k in range(6):
        f.lathe(.56 + k * .155, .24, 1.442, [(0, 0), (.06, 0), (.072, .06 + .02 * (k % 2)), (.066, .06 + .02 * (k % 2)), (0, .01)], [WHITE, 0x8e2f28][k % 2], 'enamel', 18)
        f.lathe(.60 + k * .14, .05, .86, [(0, 0), (.055, 0), (.055, .15), (0, .15)], STEEL, 'steel', 16)

with prop('noren', 70) as f:                          # 2.4 m split curtain at 2.15 m
    f.beam((-1.26, 0, 2.18), (1.26, 0, 2.18), .016, WALNUT, 'plank', 12)
    for k in range(5):
        x0 = -1.18 + k * .475
        f.sheet(lambda u, v, x0=x0, k=k: (x0 + .455 * u, .022 * sin(u * 10 + k) * v + .010 * sin(u * 23 + k * 2) * v, 2.18 - .56 * v), 14, 6, .004, 0xffffff, 'tinted')

with prop('booth') as f:                              # restaurant table for four with facing benches
    f.rbox(0, 0, .705, .75, 1.10, .036, OAK, 'plank', .010, steps=2)
    f.rbox(0, 0, 0, .10, .55, .70, IRON, 'metal', .010)
    for s in (-1, 1):
        f.rbox(s * .72, 0, .06, .48, 1.12, .28, WALNUT, 'plank', .010)
        f.rbox(s * .70, 0, .34, .48, 1.10, .11, 0x7a3b32, 'enamel', .040, steps=3)
        f.rbox(s * .955, 0, .34, .11, 1.10, .62, 0x7a3b32, 'enamel', .040, steps=3)
        f.rbox(s * 1.01, 0, 0, .05, 1.14, 1.02, WALNUT, 'plank', .010)
    f.group = 'detail'
    f.rbox(0, .42, .741, .30, .14, .10, WALNUT, 'plank', .006)
    for k in range(3):
        jar(f, -.09 + k * .09, .42, .75, .13, .026, [0x8a2a1e, 0x2c2622, 0xe8e4dc][k], INK)

# -- Public hall -------------------------------------------------------------------
with prop('bins') as f:                               # three-stream recycling point
    f.rbox(0, 0, 0, 1.44, .48, .06, INK, 'body', .003)
    for k, c in enumerate((0x3f7d5c, 0x3a6ea5, 0x8b8f92)):
        x = (k - 1) * .48
        f.rbox(x, 0, .06, .47, .48, .92, 0xdad9d5, 'enamel', .014, steps=2)
        f.rbox(x, -.236, .72, .40, .012, .16, c, 'enamel', .004)
        f.lathe(x, -.246, .60, [(0, 0), (.001, 0)], INK, 'enamel', 8)
        f.rbox(x, -.238, .52, .24 if k == 2 else .15, .012, .11 if k == 2 else .15, INK, 'body', .05 if k != 2 else .01, steps=3)

with prop('totem') as f:                              # double-sided 1.95 m information display
    f.rbox(0, 0, 0, .86, .36, .05, IRON, 'metal', .012, steps=2)
    f.rbox(0, 0, .05, .80, .13, 1.90, INK, 'enamel', .018, steps=2)
    for s in (-1, 1):
        f.box(0, s * .0665, .32, .72, .003, 1.52, 0x0b0e12, 'glass')

with prop('locker') as f:                             # 1.05 m bay of coin lockers
    f.rbox(0, .02, 0, 1.05, .56, .10, INK, 'body', .003)
    f.rbox(0, .02, .10, 1.05, .58, 1.82, 0xc9cccd, 'enamel', .006)
    for i in range(3):
        rows = [6, 4, 3][i]
        for j in range(rows):
            h = 1.78 / rows
            x, z = -.345 + i * .345, .12 + j * h
            f.rbox(x, -.275, z, .335, .022, h - .010, 0xe9e8e4, 'enamel', .006, steps=2)
            f.rbox(x + .115, -.290, z + h * .5 - .045, .045, .014, .09, INK, 'enamel', .005)
            f.box(x + .115, -.2975, z + h * .5 + .018, .018, .002, .010, 0x58e08a if rng.random() < .6 else 0xff5a42, 'glow')

with prop('vending') as f:                            # 1.0 x .73 x 1.83
    f.rbox(0, 0, 0, 1.0, .70, .07, INK, 'body', .003)
    f.rbox(0, .02, .07, 1.0, .68, 1.76, 0xeceeee, 'enamel', .018, steps=2)
    f.rbox(0, -.33, .78, .90, .03, .96, INK, 'enamel', .008)
    f.box(0, -.31, .80, .86, .01, .92, 0xf2f8ff, 'glow')
    for j in range(3):
        z = .84 + j * .30
        f.box(0, -.348, z - .035, .86, .010, .030, 0xf4f4f4, 'enamel')
        for i in range(10):
            bottle(f, -.387 + i * .086, -.352, z, .20 if j != 1 else .13, .029, rng.choice(PACK), rng.choice([WHITE, INK, 0xc8413a]))
            f.box(-.387 + i * .086, -.354, z - .028, .040, .003, .014, 0x9fd4ff, 'glow')
    f.box(0, -.402, .78, .90, .006, .96, 0xe6f2f8, 'pane')
    f.rbox(.33, -.33, .50, .20, .02, .24, INK, 'enamel', .006)
    f.rbox(.33, -.342, .64, .06, .006, .008, STEEL, 'steel', .001)
    f.box(.28, -.342, .54, .05, .003, .035, 0x8fe0ff, 'glow')
    f.rbox(-.10, -.33, .20, .58, .02, .20, INK, 'enamel', .012)
    f.rbox(-.10, -.342, .22, .54, .006, .15, 0x4d5358, 'glass', .004)

with prop('atm') as f:
    f.rbox(0, .05, 0, .82, .62, 1.62, 0xe6e9ea, 'enamel', .030, steps=3)
    f.rbox(0, -.24, .78, .70, .22, .07, 0x2f3b46, 'enamel', .012, tilt=(-.12, 0))
    f.rbox(0, -.255, .95, .56, .03, .42, INK, 'enamel', .010, tilt=(-.18, 0))
    f.box(0, -.277, .985, .48, .004, .35, 0xbfe3ff, 'glow', tilt=(-.18, 0))
    f.rbox(0, -.26, 1.42, .74, .03, .16, 0x2f6b4d, 'enamel', .008)
    for s in (-1, 1):
        f.rbox(s * .47, .0, .25, .03, .56, 1.25, 0xb9c0c4, 'pane', .004)

with prop('cone_sign') as f:                          # A-frame menu board
    for s in (-1, 1):
        f.frame = Matrix.Translation((0, s * .13, 0)) @ Matrix.Rotation(-s * .20, 4, 'X')
        f.rbox(0, 0, 0, .58, .028, 1.05, WALNUT, 'plank', .006)
        f.box(0, s * .0155, .12, .50, .003, .86, 0x232a27, 'body')
    f.frame = Matrix()

with prop('downlight') as f:                          # hangs from its origin
    f.lathe(0, 0, -.012, [(.062, .004), (.078, 0), (.080, .012), (.062, .012)], WHITE, 'enamel', 24)
    f.lathe(0, 0, .002, [(0, 0), (.060, 0), (0, .001)], 0xfff0d2, 'glow', 20)

with prop('pendant') as f:                            # 1.1 m drop from its origin
    f.beam((0, 0, 0), (0, 0, -1.02), .004, INK, 'enamel', 6)
    f.lathe(0, 0, -1.30, [(.17, 0), (.172, .006), (.150, .09), (.095, .17), (.040, .215), (.022, .25), (.018, .29), (0, .29)], 0x2f3338, 'enamel', 36)
    f.lathe(0, 0, -1.298, [(0, .020), (.05, .028), (.05, .07), (0, .08)], 0xffe2ae, 'glow', 18)

with prop('exitsign') as f:                           # running-man luminaire
    f.rbox(0, 0, -.34, .62, .055, .24, 0xe8ebe8, 'enamel', .008)
    f.tube([(-.2, 0, -.1), (-.2, 0, 0)], .006, WHITE, 'enamel', 6)
    f.tube([(.2, 0, -.1), (.2, 0, 0)], .006, WHITE, 'enamel', 6)
    for s in (-1, 1):
        f.box(0, s * .029, -.325, .58, .002, .21, 0x0d8f56, 'glow')

with prop('camera') as f:
    f.lathe(0, 0, -.05, [(.055, .05), (.060, .02), (.055, 0), (0, -.002)], WHITE, 'enamel', 20)
    f.ball(0, 0, -.052, .044, 0x15181c, 'glass', 2)

with prop('extinguisher') as f:                       # recessed hydrant cabinet front
    f.rbox(0, 0, .25, .75, .06, 1.35, 0xe9e6e0, 'enamel', .006)
    f.rbox(0, -.034, .29, .69, .010, 1.02, 0xe1ded7, 'enamel', .004)
    f.lathe(.0, -.02, 1.47, [(0, 0), (.001, 0)], 0xc22a22, 'enamel', 6)
    f.frame = Matrix.Translation((0, -.03, 1.47)) @ Matrix.Rotation(radians(90), 4, 'X')
    f.lathe(0, 0, 0, [(.052, 0), (.050, .03), (.030, .045), (0, .048)], 0xff3b2c, 'glow', 20)
    f.frame = Matrix()

# -- Planting ------------------------------------------------------------------------
with prop('planter') as f:                            # 1.2 m trough with a multi-stem shrub
    f.rbox(0, 0, 0, 1.2, .46, .50, 0x8f8b84, 'stone', .014, steps=2)
    f.box(0, 0, .47, 1.12, .38, .012, 0x3a2d22, 'body')
    for k in range(7):
        x = -.48 + k * .16
        top = (x + rng.uniform(-.12, .12), rng.uniform(-.08, .08), rng.uniform(1.05, 1.5))
        f.tube([(x, rng.uniform(-.05, .05), .47), ((x + top[0]) / 2 + .02, 0, .85), top], [.012, .009, .004], 0x6d5a47, 'body', 6)
    for k in range(64):
        a, tilt = rng.uniform(0, 2 * pi), rng.uniform(-.5, .8)
        c = Vector((rng.uniform(-.54, .54), rng.uniform(-.15, .15), rng.uniform(.62, 1.45)))
        s = rng.uniform(.36, .56)
        r = Vector((cos(a), sin(a), 0)) * s / 2
        u = Vector((-sin(a) * sin(tilt), cos(a) * sin(tilt), cos(tilt))) * s
        f.card([c - r - u * .3, c + r - u * .3, c + r + u * .7, c - r + u * .7], (.002, .502, .498, .998), 0xffffff)

with prop('tree_pot') as f:                           # 3.2 m ficus in a round planter
    f.lathe(0, 0, 0, [(0, 0), (.36, 0), (.40, .03), (.48, .58), (.485, .62), (.45, .62), (.44, .56), (0, .56)], 0xd9d5cd, 'stone', 40)
    f.lathe(0, 0, .56, [(0, .02), (.44, 0)], 0x3a2d22, 'body', 24)
    for k in range(3):
        a = k * 2.1
        f.tube([(.05 * cos(a), .05 * sin(a), .55), (.10 * cos(a + 1), .10 * sin(a + 1), 1.2), (.16 * cos(a + .4), .16 * sin(a + .4), 1.9), (.34 * cos(a), .34 * sin(a), 2.5)], [.030, .026, .021, .010], 0x8a7a66, 'body', 10)
    for k in range(120):
        a, b = rng.uniform(0, 2 * pi), rng.uniform(-1, 1)
        q = (1 - b * b) ** .5 * rng.uniform(.62, 1)
        c = Vector((cos(a) * q * .85, sin(a) * q * .85, 2.35 + b * .75))
        tilt, s = rng.uniform(-.4, .9), rng.uniform(.50, .78)
        t = a + pi / 2 + rng.uniform(-.7, .7)
        r = Vector((cos(t), sin(t), 0)) * s / 2
        u = Vector((-sin(t) * sin(tilt), cos(t) * sin(tilt), cos(tilt))) * s
        f.card([c - r - u * .4, c + r - u * .4, c + r + u * .6, c - r + u * .6], (.002, .502, .498, .998), 0xffffff)

with prop('flowers') as f:                            # florist's tiered buckets
    for i in range(5):
        for j in range(2):
            x, y, z = -.8 + i * .4, .12 - j * .42, .32 * (1 - j)
            if j == 0:
                f.rbox(x, y, 0, .38, .36, .32, OAK, 'plank', .006)
            f.lathe(x, y, z, [(0, 0), (.10, 0), (.135, .30), (.142, .31), (.13, .31), (0, .26)], 0xb9bdbd, 'steel', 20)
            tint = rng.choice([0xe8a9b7, 0xf4e6a8, 0xb23a48, 0xf5f2ea, 0xa58bc4, 0xf0a35e])
            for k in range(15):
                a, r = rng.uniform(0, 2 * pi), rng.uniform(0, .16)
                top = (x + r * cos(a), y + r * sin(a), z + rng.uniform(.44, .60))
                f.beam((x + r * .4 * cos(a), y + r * .4 * sin(a), z + .2), top, .0035, 0x4f7a42, 'body', 5)
                f.lathe(*top, [(0, -.012), (.024, -.004), (.036, .014), (.024, .022), (.012, .016), (0, .024)], tint, 'cloth', 9)
                f.sheet(lambda u, v, t=top, a=a: (t[0] + cos(a) * v * .07 - sin(a) * (u - .5) * .035 * sin(pi * v), t[1] + sin(a) * v * .07 + cos(a) * (u - .5) * .035 * sin(pi * v), t[2] - .10 + .05 * v), 2, 4, .002, 0x4f7a42, 'cloth')

# -- Lifts -------------------------------------------------------------------------------
with prop('lift_leaf') as f:                          # one .82 x 2.12 sliding panel
    f.rbox(0, 0, 0, .82, .036, 2.12, STEEL, 'steel', .003)

with prop('lift_frame') as f:                         # portal for a 1.6 m opening, 250 mm deep
    for s in (-1, 1):
        f.rbox(s * .875, 0, 0, .15, .26, 2.12, STEEL, 'steel', .006)
    f.rbox(0, 0, 2.12, 1.90, .26, .16, STEEL, 'steel', .006)
    f.box(0, 0, -.004, 1.60, .20, .012, 0xb9bcbd, 'steel')
    for k in (-.045, .045):
        f.box(0, k, .008, 1.60, .010, .003, INK, 'body')
    # Hall lantern and call station with raised, lit buttons.
    f.rbox(0, -.14, 2.40, .56, .03, .17, INK, 'enamel', .008)
    f.rbox(1.16, -.135, .92, .13, .012, .34, STEEL, 'steel', .005)
    f.frame = Matrix.Translation((1.16, -.141, 0)) @ Matrix.Rotation(radians(90), 4, 'X')
    for z in (1.04, 1.13):
        f.lathe(0, z, 0, [(.026, 0), (.026, .004), (.020, .006), (0, .006)], WHITE, 'enamel', 20)
        f.lathe(0, z, .0005, [(.029, 0), (.029, .003), (.026, .003)], 0xffb64a, 'glow', 20)
    f.frame = Matrix()

with prop('lift_cab') as f:                           # inside 2.8 x 2.6 x 2.45, door toward -Y
    wood = 0xa7774b
    f.rbox(0, 0, -.16, 3.0, 2.8, .155, IRON, 'body', .004)
    f.box(0, 0, -.006, 2.8, 2.6, .010, 0x8d8880, 'granite')
    f.box(0, .02, .003, 2.2, 2.0, .004, 0x3c4348, 'cloth')
    f.box(0, 1.33, 0, 2.86, .06, 2.5, INK, 'body')
    for s in (-1, 1):
        f.box(s * 1.43, 0, 0, .06, 2.72, 2.5, INK, 'body')
        for k in range(3):
            f.rbox(s * 1.392, -.86 + k * .86, .16, .016, .84, 2.20, wood, 'plank', .003)
        f.rbox(s * 1.11, -1.33, 0, .58, .06, 2.5, STEEL, 'steel', .003)
        f.rbox(s * 1.390, 0, 0, .020, 2.6, .15, STEEL, 'steel', .003)
        f.tube([(s * 1.385, -1.10, .90), (s * 1.325, -1.08, .90), (s * 1.325, 1.08, .90), (s * 1.385, 1.10, .90)], .019, STEEL, 'steel', 12)
    for k in range(3):
        f.rbox(-.92 + k * .92, 1.292, .16, .90, .016, .72, wood, 'plank', .003)
    f.rbox(0, 1.292, .98, 2.74, .014, 1.36, 0xeef2f3, 'mirror', .003)
    f.rbox(0, 1.290, 0, 2.78, .020, .15, STEEL, 'steel', .003)
    f.tube([(-1.12, 1.285, .90), (-1.10, 1.225, .90), (1.10, 1.225, .90), (1.12, 1.285, .90)], .019, STEEL, 'steel', 12)
    f.rbox(0, -1.33, 2.12, 1.64, .06, .38, STEEL, 'steel', .003)
    f.box(0, 0, 2.45, 2.86, 2.72, .05, WHITE, 'enamel')
    for s in (-1, 1):
        f.rbox(s * .62, 0, 2.41, 1.06, 2.2, .025, 0xfff6e6, 'glow', .006)
        f.rbox(s * 1.24, 0, 2.38, .16, 2.6, .07, WHITE, 'enamel', .01)
    f.rbox(0, 0, 2.40, .12, 2.4, .035, WHITE, 'enamel', .006)
    # Operating panels either side of the door.
    for s in (-1, 1):
        f.rbox(s * 1.11, -1.292, .55, .30, .014, 1.35, 0xd0d3d4, 'steel', .005)
        f.rbox(s * 1.11, -1.283, 1.56, .22, .006, .26, INK, 'enamel', .004)
        f.frame = Matrix.Translation((s * 1.11, -1.285, 0)) @ Matrix.Rotation(radians(-90), 4, 'X')
        for i in range(2):
            for j in range(5):
                c = ((i - .5) * .10, -(.84 + j * .105), 0)
                f.lathe(*c, [(.030, 0), (.030, .004), (.022, .007), (0, .007)], WHITE, 'enamel', 20)
                f.lathe(c[0], c[1], .0005, [(.034, 0), (.034, .003), (.030, .003)], 0xffc36a, 'glow', 20)
        f.frame = Matrix()

# -- Riverside garden. `summer` parts are put away in winter, `winter` parts in the other seasons.
ELM, YEW = (.002, .502, .498, .998), (.002, .002, .498, .498)
def tuft(f, c, a, tilt, s, uv, tint):
    r = Vector((cos(a), sin(a), 0)) * s / 2
    u = Vector((-sin(a) * sin(tilt), cos(a) * sin(tilt), cos(tilt))) * s
    c = Vector(c)
    f.card([c - r - u * .35, c + r - u * .35, c + r + u * .65, c - r + u * .65], uv, tint, 'green-leafcard')

with prop('lavender', group='summer', canopy=(0, 0, -.5)) as f:  # 1.9 m of planting, knee high
    # Narrow leaves one by one, then flower spikes. Stems and the finer leaves are only drawn nearby.
    for k in range(270):
        f.group = 'summer' if k < 100 else 'summernear'
        a, r = rng.uniform(0, 2 * pi), 1.02 * rng.random() ** .5
        w, h = (.026, rng.uniform(.26, .40)) if k < 100 else (.010, rng.uniform(.22, .44))
        t, lean = rng.uniform(0, 2 * pi), rng.uniform(.06, .22)
        o = Vector((r * cos(a), r * sin(a), 0))
        side, out = Vector((-sin(t), cos(t), 0)) * w, Vector((cos(t), sin(t), 0)) * lean
        f.poly([o - side * .6, o + side * .6, o + out * .4 + side + Vector((0, 0, h * .6)), o + out + Vector((0, 0, h)), o + out * .4 - side + Vector((0, 0, h * .6))],
               rng.choice([0x8fa676, 0x6f8c5e, 0xa9bb8c, 0x7d9a70]), 'leaf', double=True)
    for k in range(46):
        a, r = rng.uniform(0, 2 * pi), 1.0 * rng.random() ** .5
        x, y, h = r * cos(a), r * sin(a), rng.uniform(.42, .64)
        lean = .12 * r + rng.uniform(-.03, .05)
        top = Vector((x + lean * cos(a), y + lean * sin(a), h))
        f.group = 'summernear'
        f.beam((x, y, .1), top, .003, 0x7d9a66, 'body', 3)
        for q in range(9):
            b, e = q * 2.4, -.035 + q * .017
            f.lathe(top.x + .010 * cos(b), top.y + .010 * sin(b), top.z + e, [(0, -.008), (.011, .001), (0, .012)], rng.choice([0x7a59c4, 0x9274d8, 0x6446ac]), 'cloth', 4)
        f.group = 'summer'
        f.lathe(*top, [(0, -.045), (.013, -.01), (.012, .06), (0, .115)], rng.choice([0x6a4bb4, 0x7c5cc8, 0x5a3fa0]), 'cloth', 4)

with prop('roses', group='summer', canopy=(0, 0, -.1)) as f:                     # low shrub roses, 1.8 m across
    for k in range(210):
        a, r = rng.uniform(0, 2 * pi), .98 * rng.random() ** .5
        z = rng.uniform(.12, .56 - .22 * r)
        tuft(f, (r * cos(a), r * sin(a), z), rng.uniform(0, pi), rng.uniform(-.6, .9), rng.uniform(.17, .27), ELM, rng.choice([0x7cc060, 0x5f9f52, 0x9ad068, 0x4f8c48]))
    for k in range(24):
        a, r = rng.uniform(0, 2 * pi), .78 * rng.random() ** .5
        c = (r * cos(a) * 1.02, r * sin(a) * 1.02, .70 - .26 * r + rng.uniform(-.05, .05))
        tint = rng.choice([0xb02a4a, 0xc24468, 0x9c2038])
        f.lathe(*c, [(0, -.028), (.046, -.008), (.050, .018), (.032, .012), (.024, .030), (0, .022)], tint, 'cloth', 6, turn=a)

with prop('hedge', canopy=(0, 0, .3)) as f:                               # 2 m of clipped Japanese yew, 1.1 m high
    f.box(0, 0, 0, 2.0, .80, .98, 0x2c3f22, 'body')
    for k in range(520):
        side = rng.choice([-1, 1, -1, 1, 0])
        x = rng.uniform(-1, 1)
        if side:
            c, a, tilt = (x, side * rng.uniform(.44, .50), rng.uniform(.04, 1.0)), rng.uniform(-.35, .35), -side * rng.uniform(.15, .75)
        else:
            c, a, tilt = (x, rng.uniform(-.48, .48), rng.uniform(.98, 1.05)), rng.uniform(0, pi), rng.uniform(.75, 1.35) * rng.choice([-1, 1])
        tuft(f, c, a, tilt, rng.uniform(.13, .21), YEW, rng.choice([0x7fb064, 0x5c8c4e, 0x9cc474, 0x6d9f5c]))
with prop('hedge_snow', group='winter') as f:
    hump = lambda u, v: .10 + .09 * sin(pi * v) ** .6 + .02 * sin(u * 4 * pi + 1.3) + .015 * sin(u * 6 * pi + v * 5)
    f.sheet(lambda u, v: ((u - .5) * 2.0, (v - .5) * 1.12, .97 + hump(u, v) * min(1, 9 * v * (1 - v) + .1)), 24, 10, .03, 0xe9f1f7, 'snow')

# -- The barber's -------------------------------------------------------------
OXBLOOD, PIPING, CHROME, MARBLE, TOWEL = 0x6f2c27, 0x3f1714, 0xe2e6ea, 0xe9e4da, 0xf4f1ea


def hoop(x0, x1, y0, y1, z, r=.04, n=5):
    """A rounded rectangle lying flat, for the piping round a cushion."""
    out = []
    for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, pi / 2), (x0 + r, y0 + r, pi), (x1 - r, y0 + r, 3 * pi / 2)):
        out += [(x, y, z) for x, y in arc(cx, cy, r, a, a + pi / 2, n)]
    return out


with prop('barber_chair', crease=45) as f:            # pump chair, .55 m seat
    f.lathe(0, 0, 0, [(0, 0), (.30, 0), (.318, .012), (.314, .030), (.285, .046), (.17, .060), (.095, .086), (.074, .120), (0, .120)], CHROME, 'metal', 48)
    f.lathe(0, 0, .12, [(0, 0), (.064, 0), (.064, .19), (.078, .196), (.078, .228), (.050, .242), (.050, .315), (.095, .335), (.095, .36), (0, .36)], CHROME, 'metal', 36)
    f.tube([(.05, .02, .19), (.19, .03, .17), (.27, .03, .10)], .012, CHROME, 'metal', 12)
    f.rbox(.29, .03, .070, .075, .12, .026, INK, 'enamel', r=.01, steps=3)
    f.rbox(0, 0, .36, .55, .52, .065, CHROME, 'metal', r=.022, steps=3)
    f.rbox(0, -.012, .425, .545, .515, .115, OXBLOOD, 'enamel', r=.05, steps=5)
    f.tube(hoop(-.263, .263, -.260, .236, .5405, .05), .0055, PIPING, 'enamel', 8, closed=True)
    f.rbox(0, .262, .555, .50, .115, .545, OXBLOOD, 'enamel', r=.052, steps=5, tilt=(-.17, 0))
    f.rbox(0, .323, .575, .46, .045, .50, CHROME, 'metal', r=.02, steps=3, tilt=(-.17, 0))
    for k in range(3):                                # quilted rolls down the back
        x = (k - 1) * .150
        f.tube([(x - .066, .198, .63), (x - .066, .29, 1.05)], .004, PIPING, 'enamel', 8)
        f.tube([(x + .066, .198, .63), (x + .066, .29, 1.05)], .004, PIPING, 'enamel', 8)
    for side in (-1, 1):                              # headrest on two stems
        f.tube([(side * .055, .33, 1.07), (side * .055, .365, 1.19)], .009, CHROME, 'metal', 10)
    f.tube([(-.135, .352, 1.205), (-.10, .352, 1.205), (.10, .352, 1.205), (.135, .352, 1.205)], [.038, .058, .058, .038], OXBLOOD, 'enamel', 20)
    for side in (-1, 1):
        x = side * .315
        f.tube([(side * .268, .19, .40), (x, .22, .45), (x, .23, .665), (x, .19, .70), (x, -.19, .70), (x, -.225, .665), (x, -.22, .45), (side * .268, -.19, .40)], .017, CHROME, 'metal', 12)
        f.rbox(x, -.005, .708, .082, .40, .048, OXBLOOD, 'enamel', r=.022, steps=4)
        f.tube([(side * .15, -.24, .39), (side * .15, -.34, .28), (side * .15, -.44, .165)], .014, CHROME, 'metal', 10)
    f.rbox(0, -.455, .135, .40, .19, .026, CHROME, 'metal', r=.008, steps=2)
    for k in range(5):
        f.rbox(0, -.525 + k * .035, .160, .34, .011, .006, INK, 'enamel', r=.002)
    f.tube([(-.215, -.55, .150), (.215, -.55, .150)], .011, CHROME, 'metal', 10)

with prop('barber_vanity') as f:                      # 2.4 m dressing counter, back to the wall
    f.box(0, .03, 0, 2.34, .34, .08, INK, 'body')
    f.rbox(0, 0, .08, 2.40, .40, .70, WALNUT, 'plank', r=.012, steps=2)
    f.rbox(0, -.005, .78, 2.46, .45, .045, MARBLE, 'granite', r=.012, steps=3)
    for k in range(4):
        x = -.90 + k * .60
        for z, h in ((.11, .40), (.53, .22)):
            f.rbox(x, -.205, z, .56, .012, h, 0x8a5e40, 'plank', r=.004)
        f.tube([(x - .08, -.228, .66), (x + .08, -.228, .66)], .007, BRASS, 'metal', 10)
        f.tube([(x - .08, -.228, .45), (x + .08, -.228, .45)], .007, BRASS, 'metal', 10)
    for x, h, r, tint in ((-1.05, .20, .034, 0x2f6b73), (-.96, .25, .030, 0xc9a25a), (-.875, .16, .036, 0x8a3b2c), (.93, .22, .030, 0x39465e), (1.02, .17, .038, 0xe9e2d4)):
        bottle(f, x, .07, .825, h, r, tint, CHROME)
    f.lathe(-.66, .04, .825, [(0, 0), (.040, 0), (.046, .01), (.046, .13), (.043, .13), (.040, .012), (0, .012)], 0xbfe0ea, 'pane', 24)
    for k, tint in enumerate((INK, 0x8a3b2c, INK, 0x2f6b73)):
        a = k * 1.7
        f.beam((-.66 + .014 * cos(a), .04 + .014 * sin(a), .84), (-.66 + .040 * cos(a), .04 + .040 * sin(a), 1.02), .0045, tint, 'enamel', 6)
    for k in range(4):                                # folded towels
        f.rbox(.52, .02, .825 + k * .036, .30 - k * .008, .21, .036, TOWEL if k % 2 else 0xe6e0d6, 'cloth', r=.016, steps=3)
    for side in (-1, 1):                              # scissors laid open
        f.tube([(-.30, -.08 + side * .028, .830), (-.20, -.08, .831), (-.085, -.08 - side * .022, .830)], [.005, .0045, .0012], CHROME, 'metal', 8)
        f.tube([(-.30 + .019 * cos(2 * pi * k / 12), -.08 + side * .045 + .017 * sin(2 * pi * k / 12), .830) for k in range(12)], .0045, CHROME, 'metal', 8, closed=True)
    f.rbox(.04, -.09, .825, .17, .028, .008, INK, 'enamel', r=.003)
    for k in range(20):
        f.box(-.033 + k * .0077, -.066, .825, .003, .022, .006, INK, 'enamel')
    f.rbox(.25, -.03, .825, .055, .15, .048, 0x2a2f36, 'enamel', r=.02, steps=4)
    f.rbox(.25, -.115, .835, .045, .022, .022, CHROME, 'metal', r=.006)

with prop('barber_basin') as f:                       # shampoo basin on its cabinet
    f.rbox(0, .02, 0, .66, .46, .74, WALNUT, 'plank', r=.02, steps=2)
    f.lathe(0, -.01, .74, [(0, 0), (.20, 0), (.285, .045), (.31, .105), (.315, .125), (.295, .135), (.28, .125), (.255, .075), (.16, .035), (.028, .028), (0, .028)], 0xfbfaf6, 'enamel', 48, squash=.78)
    f.lathe(0, -.01, .768, [(0, 0), (.030, 0), (.030, .006), (0, .008)], CHROME, 'metal', 20)
    f.tube([(0, .20, .74), (0, .20, 1.00), (0, .17, 1.055), (0, .10, 1.065), (0, .055, 1.02), (0, .05, .975)], [.022, .019, .017, .017, .017, .019], CHROME, 'metal', 16)
    for side in (-1, 1):
        f.lathe(side * .11, .20, .84, [(0, 0), (.018, 0), (.024, .02), (.024, .045), (.012, .06), (0, .062)], CHROME, 'metal', 20)
    f.tube([(.11, .20, .86), (.24, .17, .80), (.27, .08, .95), (.25, .03, .99)], .0085, CHROME, 'metal', 10)
    f.tube([(.25, .03, .99), (.235, -.005, 1.012)], [.016, .030], CHROME, 'metal', 16)

with prop('towel_steamer') as f:                      # hot towels behind glass, on a trolley
    for x in (-.19, .19):
        for y in (-.15, .15):
            f.beam((x, y, .05), (x, y, .78), .013, CHROME, 'metal', 10)
            f.ball(x, y, .027, .027, INK, 'enamel', 2)
    f.rbox(0, 0, .28, .42, .34, .03, CHROME, 'metal', r=.01)
    f.rbox(0, 0, .76, .46, .38, .035, CHROME, 'metal', r=.012, steps=2)
    f.rbox(0, .03, .795, .44, .30, .36, 0xdfe3e6, 'enamel', r=.035, steps=4)
    f.box(0, -.122, .835, .36, .006, .27, 0x3a2418, 'body')
    for k, (x, z) in enumerate(((-.10, .875), (0, .875), (.10, .875), (-.05, .955), (.05, .955))):
        f.beam((x, -.10, z), (x, -.145, z), .044, TOWEL, 'cloth', 16)
    f.box(0, -.158, .835, .38, .004, .29, 0xcfe6ee, 'pane')
    f.tube([(x, -.162, .98 + y * .76) for x, y, _ in hoop(-.19, .19, -.19, .19, 0, .02, 3)], .008, CHROME, 'metal', 8, closed=True)
    f.tube([(.13, -.175, .93), (.13, -.175, 1.03)], .008, CHROME, 'metal', 10)
    f.ball(-.14, -.135, 1.135, .012, 0xff7a45, 'glow', 2)

# Stock on shelves is photographed from the front, with its depth, and leaves the
# file: web/relief.js marches through that picture instead of drawing every packet.
from relief import Shelf, shoot
shoot([  # name, half width, bottom, top, front plane, depth in centimetres, place in the sheet
    Shelf('shoe_wall', .98, .28, 2.08, -.150, 36, 0, 0), Shelf('bag_shelf', .98, .40, 2.09, -.160, 36, 832, 0),
    Shelf('bookcase', .868, .13, 2.10, -.135, 36, 1664, 0), Shelf('wallshelf', 1.168, .13, 2.28, -.185, 36, 0, 836),
    Shelf('chiller', 1.15, .42, 1.93, -.285, 64, 992, 836), Shelf('gondola', .868, .13, 1.45, -.415, 36, 992, 1480, both=True)])

names = [n for n, _ in made]
assert len(names) == len(set(names))
# Lighter copies for the middle distance (`shell1`) and the far end of a hall (`shell2`).
for o in list(bpy.data.objects):
    name, group, kind = o.name.split('.')
    tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if tris < 200 or group not in ('shell', 'detail') or kind.endswith('leafcard') or name.startswith('lift'):
        continue
    for level, ratio in ((1, .26), (2, .06)):
        if group == 'detail' and level == 2:
            continue
        copy = bpy.data.objects.new(f'{name}.{group}{level}.{kind}', o.data.copy())
        copy.data.name = copy.name
        bpy.context.collection.objects.link(copy)
        copy.modifiers.new('Fewer faces', 'DECIMATE').ratio = max(ratio, 40 / tris)
export('fittings', None)
# Lay the document out on a floor for editing; the game reads each mesh about its own origin.
for k, (name, tris) in enumerate(sorted(made, key=lambda m: -m[1])):
    print(f'  {name:14}{tris:7}')
for o in bpy.data.objects:
    k, level = names.index(o.name.split('.')[0]), o.name.split('.')[1][-1]
    o.location = ((k % 8) * 3.6 + (int(level) * 32 if level in '12' else 0), -(k // 8) * 3.2, 0)
bpy.ops.wm.save_as_mainfile(filepath=str(root / 'art/editable/fittings.blend'), compress=True)
