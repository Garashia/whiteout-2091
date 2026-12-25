"""Blender: the city bus, the inside of the A17 tram and the expresses of 2091.

Lengths in metres, +X is the front, floors at z = 0 for trains. Mesh names are
PREFIX.GROUP.KIND; web/vehicles.js turns kinds into materials and paints `skin`
with the livery of each line. Usage: blender -b -P art/vehicles.py [-- SET...]
"""
import sys
from bisect import bisect_right
sys.path.insert(0, str(__import__('pathlib').Path(__file__).resolve().parent))
from forge import *

CREAM, WARM, STEEL, DARK, WHITE = 0xe9e4d8, 0xb98a5a, 0xc3c8cb, 0x23272c, 0xf4f4f1


def curve(points):
    """Smooth function through (z, value) points."""
    zs = [p[0] for p in points]

    def at(z):
        k = min(max(bisect_right(zs, z) - 1, 0), len(points) - 2)
        (a, va), (b, vb) = points[k], points[k + 1]
        t = min(1, max(0, (z - a) / (b - a)))
        before = points[k - 1] if k else points[k]
        after = points[k + 2] if k + 2 < len(points) else points[k + 1]
        ma = (vb - before[1]) / (b - before[0]) * (b - a) if b != before[0] else 0
        mb = (after[1] - va) / (after[0] - a) * (b - a) if after[0] != a else 0
        if (vb - va) * ma <= 0: ma = 0
        if (vb - va) * mb <= 0: mb = 0
        return va * (2 * t**3 - 3 * t * t + 1) + ma * (t**3 - 2 * t * t + t) + vb * (3 * t * t - 2 * t**3) + mb * (t**3 - t * t)
    return at


def breaks(lo, hi, extra, step):
    out = sorted({round(v, 4) for v in [lo, hi, *extra] if lo - 1e-6 <= v <= hi + 1e-6})
    full = []
    for a, b in zip(out, out[1:]):
        n = max(1, round((b - a) / step))
        full += [a + (b - a) * k / n for k in range(n)]
    return full + [out[-1]]


def skin(f, S, u, v, holes, tint, kind, out, step=(1.3, .3), r=.09, reveal=0, inner=None, edge=DARK, vs=()):
    """A wall that follows the surface S(u, v), with round-cornered openings.
    `out` is the rough outward direction; `reveal` lines each opening that deep."""
    us = breaks(*u, [e for h in holes for e in h[:2]], step[0])
    zs = breaks(*v, [e for h in holes for e in h[2:]] + list(vs), step[1])
    bm, made = bmesh.new(), {}
    out = Vector(out)

    def vert(a, b):
        key = (round(a, 4), round(b, 4))
        if key not in made:
            made[key] = bm.verts.new(S(a, b))
        return made[key]

    def face(points):
        q = bm.faces.new(points)
        q.normal_update()
        if q.normal.dot(out) < 0:
            q.normal_flip()
        q.smooth = True
    for a, b in zip(us, us[1:]):
        for c, d in zip(zs, zs[1:]):
            m, n = (a + b) / 2, (c + d) / 2
            if not any(h[0] < m < h[1] and h[2] < n < h[3] for h in holes):
                face([vert(a, c), vert(b, c), vert(b, d), vert(a, d)])
    for h in holes:
        rr = h[4] if len(h) > 4 else r
        ring = []
        for (cu, cv, a0) in ((h[1], h[3], 0), (h[0], h[3], 1), (h[0], h[2], 2), (h[1], h[2], 3)):
            su, sv = (1, -1)[a0 in (1, 2)], (1, -1)[a0 > 1]
            ou, ov = cu - su * rr, cv - sv * rr
            arc = [(ou + rr * cos(pi / 2 * (a0 + k / 4)), ov + rr * sin(pi / 2 * (a0 + k / 4))) for k in range(5)] if rr else [(cu, cv)]
            if rr:
                corner = bm.verts.new(S(cu, cv))
                pts = [bm.verts.new(S(*p)) for p in arc]
                for p, q in zip(pts, pts[1:]):
                    face([corner, p, q])
            ring += arc
        if reveal:
            n = out.normalized() * -reveal
            strip = bmesh.new()
            pts = [(Vector(S(*p)), Vector(S(*p)) + n) for p in ring]
            va = [(strip.verts.new(a), strip.verts.new(b)) for a, b in pts]
            mid = sum((a for a, _ in pts), Vector()) / len(pts)
            for (a, b), (c, d) in zip(va, va[1:] + va[:1]):
                q = strip.faces.new((a, b, d, c)); q.normal_update(); q.smooth = True
                if q.normal.dot(mid - a.co) < 0: q.normal_flip()
            f._add(strip, edge, inner or 'rubber')
    bm.normal_update()
    f._add(bm, tint, kind)


def pane(f, S, h, tint=0xb9d3da, kind='pane', step=.7):
    skin(f, S, h[:2], h[2:4], [], tint, kind, S.out, (step, .4))


class Side:
    """One long wall. half(z) is the half width; side +1 is +Y."""
    def __init__(self, half, side, inset=0):
        self.half, self.side, self.inset, self.out = half, side, inset, (0, side, 0)

    def __call__(self, x, z):
        return (x, self.side * (self.half(z) - self.inset), z)


def ring(half, zs):
    return [(half(z), z) for z in zs] + [(-half(z), z) for z in reversed(zs)]


# -- Seats and small things ----------------------------------------------------
def cushion(f, x, y, z, w, d, h, tint, kind='in-seat', tilt=0, r=.045):
    f.rbox(x, y, z, d, w, h, tint, kind, r=r, tilt=(0, tilt), steps=3)


def recliner(f):
    """Two reclining seats facing +X, 1.02 m wide, origin on the floor."""
    f.group = 'inside'
    for s in (-1, 1):
        y = s * .245
        cushion(f, .02, y, .33, .445, .50, .13, WHITE)
        f.rbox(.27, y, .30, .06, .42, .10, WHITE, 'in-seat', r=.03, steps=2)
        cushion(f, -.265, y, .42, .43, .13, .64, WHITE, tilt=-.20)
        for m in (-1, 1):
            f.rbox(-.225, y + m * .185, .50, .10, .07, .50, WHITE, 'in-seat', r=.03, tilt=(0, -.20), steps=2)
        cushion(f, -.375, y, .98, .34, .11, .22, WHITE, tilt=-.12, r=.05)
        f.rbox(-.326, y, 1.03, .016, .30, .17, 0xf7f5ef, 'in-cloth', r=.007, tilt=(0, -.12))
        # Table, pocket and grab handle for whoever sits behind.
        f.rbox(-.392, y, .60, .022, .36, .24, 0xd9d2c4, 'in-wall', r=.01, tilt=(0, -.20))
        f.rbox(-.355, y, .42, .02, .34, .13, 0x4a4f55, 'in-cloth', r=.008, tilt=(0, -.20))
        f.tube([(-.41, y - .10, 1.16), (-.45, y - .08, 1.18), (-.45, y + .08, 1.18), (-.41, y + .10, 1.16)], .010, STEEL, 'in-metal', 7)
    for y in (-.50, 0, .50):
        f.rbox(-.02, y, .56, .40, .055, .045, WARM, 'in-wood', r=.014, steps=2)
        f.rbox(-.10, y, .20, .30, .035, .37, 0x565c62, 'in-metal', r=.012)
    f.rbox(-.02, 0, .10, .34, .62, .22, 0x565c62, 'in-metal', r=.02)
    f.rbox(-.02, 0, 0, .46, .78, .035, 0x3f444a, 'in-metal', r=.012)
    f.tube([(.20, -.42, .13), (.31, -.42, .10), (.31, .42, .10), (.20, .42, .13)], .012, STEEL, 'in-metal', 7)


def bench_seat(f, x, y, z, w, tint, turn=0, back=.52):
    """Bus and tram seat facing +X before turning."""
    keep = f.frame
    f.frame = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
    f.rbox(0, 0, .37, .44, w, .09, tint, 'in-seat', r=.035, steps=2)
    f.rbox(-.225, 0, .43, .08, w, back, tint, 'in-seat', r=.035, tilt=(0, -.14), steps=2)
    f.rbox(-.275, 0, .40, .03, w * .94, back + .02, 0x9aa1a6, 'in-wall', r=.014, tilt=(0, -.14))
    f.rbox(-.02, 0, 0, .30, max(.1, w * .3), .37, 0x6a7076, 'in-metal', r=.02)
    f.tube([(-.30, -w * .36, .92), (-.33, -w * .36, 1.0), (-.33, w * .36, 1.0), (-.30, w * .36, .92)], .013, 0xe0a83a, 'in-metal', 7)
    f.frame = keep


def pole(f, x, y, z0, z1, tint=0xe0a83a, button=True):
    f.tube([(x, y, z0), (x, y, z1)], .0165, tint, 'in-metal', 9)
    for z in (z0, z1 - .03):
        f.lathe(x, y, z, [(.034, 0), (.034, .02), (.02, .03)], STEEL, 'in-metal', 10)
    if button:
        f.rbox(x + .02, y, z0 + 1.12, .035, .055, .085, 0xf2f2ee, 'in-wall', r=.01)
        f.rbox(x + .041, y, z0 + 1.142, .008, .034, .038, 0xe03a34, 'in-lamp', r=.004)


def strap(f, x, y, z, turn=0):
    f.rbox(x, y, z - .22, .028, .008, .22, 0xefe9da, 'in-wall', r=.003)
    f.tube([(x + .055 * sin(a), y, z - .275 + .055 * cos(a)) for a in [2 * pi * k / 10 for k in range(10)]], .009, WHITE, 'in-wall', 6, closed=True)


def bogie(f, x, gauge=.72, wheel=.43, base=1.05, low=-1.02):
    f.group = 'shell'
    for s in (-1, 1):
        f.rbox(x, s * (gauge + .28), low + wheel - .06, 3.0, .16, .22, 0x3a3e43, 'dark', r=.03)
        for e in (-base, base):
            f.beam((x + e, s * (gauge - .04), low + wheel), (x + e, s * (gauge + .10), low + wheel), wheel, 0x6a6f75, 'steel', 22)
            f.rbox(x + e, s * (gauge + .33), low + wheel - .13, .26, .12, .26, 0x2c3035, 'dark', r=.03)
        f.rbox(x, s * (gauge + .30), low + wheel + .14, .42, .22, .26, 0x23262a, 'dark', r=.08)


# -- Expresses --------------------------------------------------------------------
LONG = 24.5
TRAIN = curve([(-.96, 1.30), (-.80, 1.48), (-.35, 1.64), (.30, 1.69), (.95, 1.69), (2.05, 1.645), (2.55, 1.53), (2.95, 1.33), (3.28, 1.02), (3.53, .62), (3.66, .28), (3.70, 0)])
PANES = [2.73 + 2.12 * k for k in range(5)]
DOOR = (-.725, .725, 0, 2.22, .10)


def windows():
    return [(m * c - .82, m * c + .82, .90, 1.93, .16) for c in PANES for m in (-1, 1)]


def carriage(f):
    """A car of 24.5 m with one door each side in the middle."""
    f.group = 'shell'
    L = LONG / 2
    for side in (-1, 1):
        S = Side(TRAIN, side)
        skin(f, S, (-L, L), (-.96, 2.55), [*windows(), DOOR], WHITE, 'skin', S.out, (1.2, .26), reveal=.10, vs=(-.80, -.35, .30, .95))
        for h in windows():
            pane(f, Side(TRAIN, side, .022), h)
        # Door pocket, threshold and the lamp above it.
        f.rbox(0, side * 1.60, -.055, 1.62, .30, .05, STEEL, 'steel', r=.01)
        f.rbox(0, side * 1.615, 2.30, .30, .06, .05, WHITE, 'lamp', r=.012)
        for m in (-1, 1):
            f.rbox(m * 1.16, side * 1.668, 1.72, .56, .03, .27, 0x0b0d10, 'visor', r=.02)
            f.tube([(m * .80, side * 1.70, .82), (m * .80, side * 1.735, .86), (m * .80, side * 1.70, 1.42), (m * .80, side * 1.66, 1.46)], .012, STEEL, 'steel', 7)
        for x in (-8.2, 8.2):
            f.rbox(x, side * 1.60, -.72, 3.4, .10, .42, 0x33373c, 'dark', r=.03)
    # Roof: one smooth vault, long shallow equipment fairings, aerials.
    def vault(x, a):
        z = 2.55 + (3.70 - 2.55) * (1 - abs(a)) ** .62 if abs(a) < 1 else 2.55
        return (x, (1 if a > 0 else -1) * TRAIN(z), z)
    skin(f, vault, (-L, L), (-1, 1), [], WHITE, 'skin', (0, 0, 1), (2.4, .1))
    for x in (-7.4, 0, 7.4):
        f.rbox(x, 0, 3.58, 4.6, 1.46, .17, 0xb4b9bd, 'panel', r=.07, steps=2)
        for k in range(9):
            f.box(x - 1.6 + k * .4, 0, 3.755, .20, 1.10, .012, 0x3a3e43, 'dark')
    for x in (-10.6, 10.6):
        f.lathe(x, .5, 3.60, [(.10, 0), (.07, .10), (.02, .30), (0, .31)], 0x3a3e43, 'dark', 10)
    f.box(0, 0, -.60, 23.8, 2.3, .55, 0x2a2d31, 'dark')
    for x in (-8.75, 8.75):
        bogie(f, x)
    # Gangway bellows reach to the next car.
    for m in (-1, 1):
        for k in range(5):
            x = m * (L + .02 + k * .085)
            f.plate([(p[0], p[1]) for p in ring(curve([(-.1, 1.18), (.2, 1.24), (2.2, 1.24), (2.6, 1.05), (2.78, .8)]), [-.1, .2, 1.2, 2.2, 2.6, 2.78])],
                    [[(p[0] * .82, p[1] * .92 + .06) for p in ring(curve([(-.1, 1.18), (.2, 1.24), (2.2, 1.24), (2.6, 1.05), (2.78, .8)]), [-.1, .2, 1.2, 2.2, 2.6, 2.78])]],
                    (x, 0, 0), (0, 1, 0), (0, 0, 1), .05, 0x1d2024, 'rubber')
        cap = [(-.96, 1.30), (-.35, 1.64), (.95, 1.69), (2.55, 1.53), (3.28, 1.02), (3.70, .02)]
        zs = [-.96, -.6, -.35, .3, .95, 1.6, 2.05, 2.55, 2.95, 3.28, 3.53, 3.66, 3.70]
        f.plate([(m * y, z) for y, z in ring(TRAIN, zs)][::1 if m > 0 else -1], [], (m * L, 0, 0), (0, m, 0), (0, 0, 1), .04, 0x4a4f55, 'dark')


def saloon(f):
    """Inside of the car: a warm room with a low light, 1.54 m to each wall."""
    f.group = 'inside'
    L, e = LONG / 2 - .16, .10
    inner = curve([(0, 1.56), (.3, 1.57), (.95, 1.575), (1.95, 1.545), (2.12, 1.50), (2.34, 1.36), (2.50, 1.08), (2.56, .80)])
    holes = [(h[0] + .03, h[1] - .03, h[2] + .02, h[3] - .02, .14) for h in windows()]
    f.box(0, 0, -.04, 2 * L, 3.1, .045, 0x6b6257, 'in-carpet')
    f.box(0, 0, .004, 2 * L, .84, .006, 0xffffff, 'in-runner')
    f.box(0, 0, .004, 2.9, 3.08, .008, 0x8f887c, 'in-stone')
    for side in (-1, 1):
        S = Side(inner, side)
        flip = (0, -side, 0)
        skin(f, S, (-L, L), (0, .82), [(-.74, .74, 0, .82, 0)], 0xffffff, 'in-dado', flip, (2.4, .4))
        skin(f, S, (-L, L), (.82, 2.12), [*holes, (-.74, .74, .82, 2.12, 0)], CREAM, 'in-wall', flip, (1.2, .3), reveal=0)
        skin(f, S, (-.74, .74), (2.12, 2.24), [], CREAM, 'in-wall', flip)
        for x0, x1 in ((-L, -.74), (.74, L)):
            f.rbox((x0 + x1) / 2, side * 1.545, .845, x1 - x0, .07, .035, 0xffffff, 'in-wood', r=.012, steps=2)
        for h in holes:
            # A soft frame, the window table and a blind rolled up behind its bar.
            f.rbox((h[0] + h[1]) / 2, side * 1.50, 1.905, h[1] - h[0] - .08, .05, .05, 0xd8d2c4, 'in-wall', r=.02)
            f.rbox((h[0] + h[1]) / 2, side * 1.49, .775, .34, .13, .022, 0xffffff, 'in-wood', r=.01)
        # Luggage rack of glass and slim metal, with the reading light under it.
        for x0, x1 in ((-L + .25, -1.5), (1.5, L - .25)):
            m, w = (x0 + x1) / 2, x1 - x0
            f.box(m, side * 1.28, 2.035, w, .40, .012, 0xc9dadd, 'in-pane')
            f.tube([(x0, side * 1.075, 2.04), (x1, side * 1.075, 2.04)], .017, STEEL, 'in-metal', 8)
            f.rbox(m, side * 1.33, 2.012, w, .035, .02, 0xffe3b8, 'in-glow', r=.005)
            for k in range(6):
                x = x0 + (k + .5) * w / 6
                f.tube([(x, side * 1.075, 2.03), (x, side * 1.30, 2.0), (x, side * 1.53, 1.97)], .012, STEEL, 'in-metal', 6)
        for h in holes[::2]:
            f.rbox(h[0] - .23, side * 1.555, 1.62, .30, .012, .07, 0x2a2e33, 'in-body', r=.004)
        # Door frame with coat of wood, and the lining of the door pocket.
        for m in (-1, 1):
            f.rbox(m * .79, side * 1.50, 0, .10, .16, 2.24, 0xffffff, 'in-wood', r=.03, steps=2)
            f.tube([(m * .92, side * 1.44, .75), (m * .92, side * 1.40, .82), (m * .92, side * 1.40, 1.5), (m * .92, side * 1.44, 1.57)], .016, STEEL, 'in-metal', 8)
        f.rbox(0, side * 1.47, 2.235, 1.72, .14, .24, 0x24282d, 'in-body', r=.03)

    def ceiling(x, a):
        z = 2.12 + .44 * (1 - abs(a) ** 2.6)
        return (x, (1 if a >= 0 else -1) * inner(z) if abs(a) > .52 else a / .52 * inner(2.12 + .44 * (1 - .52 ** 2.6)), z)
    skin(f, ceiling, (-L, L), (-1, 1), [], 0xf1ede2, 'in-wall', (0, 0, -1), (2.4, .12))
    for side in (-1, 1):
        f.rbox(0, side * .66, 2.475, 2 * L - .3, .06, .035, 0xffe9c8, 'in-glow', r=.012)
    for k in range(48):
        x = -L + .3 + k * (2 * L - .6) / 47
        f.box(x, 0, 2.505, .055, 1.10, .03, 0xffffff, 'in-wood')
    # Glass screens between the doors and the seats, and the walls at both ends.
    for m in (-1, 1):
        for s in (-1, 1):
            f.rbox(m * 1.44, s * 1.03, 0, .05, 1.0, .92, 0xffffff, 'in-wood', r=.012)
            f.box(m * 1.44, s * 1.03, .92, .012, .98, 1.18, 0xc9dadd, 'in-pane')
            f.tube([(m * 1.44, s * .52, 0), (m * 1.44, s * .52, 2.5)], .019, STEEL, 'in-metal', 8)
            f.rbox(m * 1.44, s * 1.03, 2.09, .06, 1.02, .03, STEEL, 'in-metal', r=.01)
        x = m * (L - .02)
        f.plate([(m * y, z) for y, z in ring(inner, [0, .3, .95, 1.95, 2.12, 2.34, 2.5, 2.56])][::m], [rect(0, 0, .86, 2.02)[::1]], (x, 0, 0), (0, -m, 0), (0, 0, 1), .05, CREAM, 'in-wall')
        f.rbox(x + m * .02, 0, 0, .05, .90, 2.04, 0xffffff, 'in-wood', r=.012)
        f.box(x - m * .012, 0, .98, .012, .52, .86, 0x9fc0c8, 'in-body')
        f.rbox(x - m * .05, 0, 2.10, .05, .92, .24, 0x14171b, 'in-body', r=.012)
        for s in (-1, 1):
            f.rbox(x - m * .04, s * 1.02, 1.02, .02, .62, .80, 0xffffff, 'in-picture', r=.008)
        for s in (-1, 1):
            for z in (.02, .74, 1.42):
                f.rbox(x - m * .42, s * 1.16, z, .72, .74, .03, STEEL, 'in-metal', r=.01)
            f.tube([(x - m * .78, s * .81, 0), (x - m * .78, s * .81, 2.3)], .015, STEEL, 'in-metal', 8)
    f.group = 'detail'
    for k, (x, s, w, tint) in enumerate(((-9.3, 1, .56, 0x8a4a3a), (-6.2, -1, .44, 0x2f4a5c), (-3.1, 1, .50, 0x5a5f48), (4.4, -1, .60, 0x3a3f4a), (7.2, 1, .46, 0xa8763e), (9.9, -1, .54, 0x4b3a52))):
        f.rbox(x, s * 1.30, 2.052, w, .30, .22, tint, 'in-cloth', r=.05, steps=2)
        f.tube([(x - .09, s * 1.14, 2.20), (x - .07, s * 1.12, 2.26), (x + .07, s * 1.12, 2.26), (x + .09, s * 1.14, 2.20)], .010, 0x2a2624, 'in-cloth', 6)


def leaf(f):
    """One half of a sliding door, from its meeting edge at x = 0."""
    f.group = 'shell'
    S = Side(TRAIN, 1, -.004)
    h = (.13, .60, .86, 1.92, .14)
    skin(f, S, (0, .725), (.01, 2.21), [h], WHITE, 'skin', S.out, (.4, .3), reveal=.03)
    pane(f, Side(TRAIN, 1, .012), h)
    skin(f, Side(TRAIN, 1, .036), (0, .725), (.01, 2.21), [h], 0xd9d4c8, 'in-wall', (0, -1, 0), (.4, .3))
    f.box(.004, 1.655, .01, .012, .05, 2.2, 0x15171a, 'rubber')
    f.rbox(.085, 1.71, .98, .035, .018, .30, STEEL, 'steel', r=.007)


def nose(f, kind):
    """Closed cross-sections carried forward to the tip."""
    f.group = 'shell'
    size = {'wedge': 9.2, 'stream': 7.2, 'cyber': 3.8}[kind]
    # half the car's outline from the keel over the shoulder to the crown
    lower = [-.96 + .13 * k for k in range(8)]
    zs = sorted({*[round(-.96 + (3.70 + .96) * (k / 30) ** 1.0, 3) for k in range(31)], 3.66})
    base = [(TRAIN(z), (z + .96) / 4.66) for z in zs]
    n = 46
    ts = [1 - (1 - k / n) ** (1.35 if kind == 'stream' else 1.2) for k in range(n + 1)]

    def shape(t):
        """width, keel, crown, squareness of the shoulder"""
        if kind == 'wedge':
            tip = max(0, (t - .93) / .07)
            return (1 - .50 * t ** 2.3) * sqrt(max(.0009, 1 - tip * tip)), -.96 + .52 * t ** 3 + .20 * tip ** 3, .52 + 3.18 * (1 - t ** 1.35) ** 1.25 + .16 * (1 - tip ** 2), 0
        if kind == 'stream':
            w = sqrt(max(.0004, 1 - t ** 2.7))
            return w, -.96 + 1.30 * t ** 3.4, .62 + 3.08 * max(0, 1 - t ** 1.9) ** .62, 0
        tip = max(0, (t - .80) / .20)
        return (1 - .10 * t * t) * (1 - .34 * tip ** 2.4), -.96 + .10 * t + .22 * tip ** 2.6, 3.70 - .55 * t ** 2.2 - .62 * tip ** 2.2, 0
    rings = []
    for t in ts:
        w, lo, hi, _ = shape(t)
        x = LONG / 2 + size * t
        half = [(y * w, lo + q * (hi - lo), q) for y, q in base]
        rings.append([(x, y, z, q) for y, z, q in half] + [(x, -y, z, q) for y, z, q in reversed(half)])

    # One smooth skin. Its texture coordinates are (share of the length, share of the
    # height), from which the browser draws the windscreen, the lamps and the lines.
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    rows = [[bm.verts.new(p[:3]) for p in ring_] for ring_ in rings]
    m = len(rows[0])
    for k in range(n):
        for i in range(m):
            j = (i + 1) % m
            pts, at = [], []
            for r, c in ((k, i), (k, j), (k + 1, j), (k + 1, i)):
                v = rows[r][c]
                if any((v.co - w.co).length < 1e-5 for w in pts): continue
                pts.append(v); at.append((ts[r], rings[r][c][3]))
            if len(pts) < 3: continue
            g = bm.faces.new(pts); g.smooth = True
            for loop, w in zip(g.loops, at): loop[uv].uv = w
    if kind == 'cyber':
        last, half = rows[-1], m // 2
        for i in range(half - 1):
            pts = [last[i], last[i + 1], last[m - 2 - i], last[m - 1 - i]]
            if (pts[1].co - pts[2].co).length < 1e-5: pts.pop(2)
            g = bm.faces.new(pts); g.smooth = True
            for loop in g.loops: loop[uv].uv = (1, rings[-1][last.index(loop.vert)][3])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if sum((g.calc_center_median() - Vector((LONG / 2 + 1, 0, 1.2))).dot(g.normal) for g in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    f._add(bm, WHITE, 'skin')
    f.box(LONG / 2 + size * .18, 0, -.72, size * .36, 2.2, .4, 0x2a2d31, 'dark')
    # The cab's first window line continues as a wiper and a pair of aerials.
    f.lathe(LONG / 2 + .6, 0, shape(.6 / size)[2] - .03, [(.11, 0), (.07, .10), (.02, .28), (0, .29)], 0x3a3e43, 'dark', 10)


# -- City bus --------------------------------------------------------------------
BUS = curve([(.24, 1.10), (.34, 1.20), (.70, 1.235), (1.10, 1.24), (2.40, 1.18), (2.62, 1.13), (2.82, 1.0), (2.95, .78), (3.03, .42), (3.05, 0)])
FRONT, REAR = 5.28, -5.28
BUS_DOORS = [(3.62, 4.72, .33, 2.34, .10), (-.72, .58, .33, 2.34, .10)]


def bus(f):
    f.group = 'shell'
    left = [(1.0 + 1.24 * k, 2.12 + 1.24 * k, 1.12, 2.24, .09) for k in range(2)] + [(-4.86 + 1.32 * k, -3.66 + 1.32 * k, 1.12 + (.24 if k < 2 else 0), 2.24, .09) for k in range(3)]
    right = [(-4.86 + 1.32 * k, -3.66 + 1.32 * k, 1.12 + (.24 if k < 2 else 0), 2.24, .09) for k in range(6)] + [(3.14, 4.72, .98, 2.24, .12)]
    wells = [(3.02, .56), (-2.72, .56)]

    def bow(z, y, front):
        """Front and rear are gently curved in plan and lean back a little."""
        lean = (.13 * max(0, z - .9) ** 1.3 if front else .06 * max(0, z - 1.2) ** 1.3)
        return (FRONT if front else -REAR) - .06 * (abs(y) / 1.24) ** 2 - .26 * (abs(y) / 1.24) ** 7 - lean

    def reach(x, z):
        """Stretch the last half metre of a flank or the roof to the edge of the face."""
        front, a = x > 0, abs(x)
        if a < 4.74: return x
        end = bow(z, 1.24, front)
        return (1 if front else -1) * (4.74 + (a - 4.74) / .26 * (end - 4.74))

    class Flank(Side):
        def __call__(self, x, z):
            return (reach(x, z), self.side * (self.half(z) - self.inset), z)
    for side, holes in ((1, left + BUS_DOORS), (-1, right)):
        S = Flank(BUS, side)
        skin(f, S, (-5.0, 5.0), (.24, 2.62), holes, WHITE, 'skin', S.out, (.9, .22), reveal=.06, vs=(.34, .70, 1.10))
        for h in holes:
            if h not in BUS_DOORS:
                pane(f, Side(BUS, side, .02), h)
        # Wheel arches with tyres standing in them.
        for x, r in wells:
            f.beam((x, side * 1.253, .50), (x, side * 1.238, .50), r + .045, 0x16181b, 'rubber', 36)
            f.beam((x, side * 1.262, .48), (x, side * 1.0, .48), r - .08, 0x1a1c1f, 'rubber', 32)
            f.beam((x, side * 1.270, .48), (x, side * 1.2, .48), r - .26, 0xb9bec3, 'steel', 24)
            f.beam((x, side * 1.285, .48), (x, side * 1.25, .48), .10, 0x5c6167, 'steel', 14)
            for k in range(8):
                a = k * pi / 4
                f.beam((x + .165 * cos(a), side * 1.282, .48 + .165 * sin(a)), (x + .165 * cos(a), side * 1.26, .48 + .165 * sin(a)), .018, 0x6a6f75, 'steel', 6)
        f.rbox(0, side * 1.235, .29, 8.9, .02, .045, 0x3a3e43, 'dark', r=.006)
    for front in (1, 0):
        m = 1 if front else -1

        def S(y, z, front=front, m=m):
            return (m * bow(z, y, front), min(1, BUS(z) / 1.24) * y, z)
        hole = (-1.12, 1.12, .98, 2.34, .12) if front else (-.92, .92, 1.30, 2.24, .12)
        skin(f, S, (-1.24, 1.24), (.24, 3.05), [hole], WHITE, 'skin', (m, 0, 0), (.12, .14), reveal=.05)

        def G(y, z, S=S, m=m):
            p = S(y, z); return (p[0] - m * .02, p[1], p[2])
        G.out = (m, 0, 0)
        pane(f, G, hole, step=.2)
        f.rbox(m * (bow(2.55, 0, front) + .0), 0, 2.42, .09, 1.90, .30, 0x0b0d10, 'visor', r=.03)
        for side in (-1, 1):
            lamp = 'lamp' if front else 'tail'
            f.rbox(m * (bow(.70, .92, front) - .006), side * .92, .62, .05, .36, .15, 0xffffff, lamp, r=.03, steps=2)
            f.rbox(m * (bow(.50, .92, front) - .006), side * .92, .48, .04, .30, .06, 0xff9a2e, 'amber', r=.015)
        f.rbox(m * (bow(.34, 0, front) - .01), 0, .25, .10, 2.05, .17, 0x33373c, 'dark', r=.05, steps=2)
        f.rbox(m * (bow(.56, 0, front) + .004), 0, .50, .02, .44, .22, 0xf0f2ee, 'panel', r=.006)
    for side in (-1, 1):
        f.tube([(4.98, side * 1.12, 2.36), (5.36, side * 1.30, 2.34), (5.42, side * 1.36, 2.10)], .022, 0x26292d, 'dark', 8)
        f.rbox(5.42, side * 1.36, 1.72, .07, .20, .40, 0x26292d, 'dark', r=.04, steps=2)
        f.box(5.382, side * 1.36, 1.75, .004, .16, .34, 0xaebfc8, 'mirror')

    def roof(x, a):
        z = 2.62 + .43 * (1 - abs(a)) ** .55
        return (reach(x, z), (1 if a > 0 else -1) * BUS(z), z)
    skin(f, roof, (-5.0, 5.0), (-1, 1), [], WHITE, 'skin', (0, 0, 1), (1.2, .08))
    f.rbox(-2.6, 0, 2.99, 2.6, 1.5, .20, 0xd8dcdf, 'panel', r=.07, steps=2)
    f.rbox(1.6, 0, 2.99, 1.6, 1.2, .14, 0xd8dcdf, 'panel', r=.06, steps=2)
    f.box(0, 0, .22, 10.0, 2.2, .06, 0x23262a, 'dark')

    # Inside: a low floor with the cockpit on the right, a step up behind the middle door.
    f.group = 'inside'
    top = .36
    f.box(1.15, 0, top - .03, 7.6, 2.36, .03, 0x8b9196, 'in-floor')
    f.box(-3.95, 0, top - .03, 2.55, 2.36, .27, 0x8b9196, 'in-floor')
    f.box(-2.68, 0, top + .24, .05, 2.36, .012, 0xe0b23a, 'in-body')
    for d in BUS_DOORS:
        f.box((d[0] + d[1]) / 2, 1.13, top - .03, d[1] - d[0], .16, .035, 0xe0b23a, 'in-body')
    for side, holes in ((1, left + BUS_DOORS), (-1, right)):
        S = Side(BUS, side, .065)
        skin(f, S, (REAR + .3, FRONT - .34), (.33, 2.36), holes, CREAM, 'in-wall', (0, -side, 0), (.9, .3))
        f.rbox(0, side * 1.09, 2.30, 9.7, .14, .20, 0xf0eee6, 'in-wall', r=.05, steps=2)
        f.rbox(-.4, side * .86, 2.50, 8.6, .09, .03, 0xfff2da, 'in-glow', r=.01)
        for x, r in wells:
            f.rbox(x, side * .98, top, 1.16, .40, .42, 0xb9bdb9, 'in-wall', r=.06, steps=2)
    skin(f, lambda x, a: (x, a * 1.12, 2.62 + .20 * (1 - a * a) - .02), (REAR + .24, FRONT - .55), (-1, 1), [], 0xf3f1ea, 'in-wall', (0, 0, -1), (1.2, .2))
    skin(f, lambda y, z: (REAR + .30, y, z), (-1.17, 1.17), (.33, 2.6), [(-.92, .92, 1.30, 2.24, .12)], CREAM, 'in-wall', (1, 0, 0), (.4, .4))
    seat = 0xffffff
    for x in (.95, 1.72, 2.50):
        bench_seat(f, x - .12, -.92, top + (.0 if x < 2.4 else 0), .46, seat)
    for x in (1.35, 2.15):
        bench_seat(f, x, .92, top, .46, seat)
    for x in (-3.05, -3.85):
        for s in (-1, 1):
            bench_seat(f, x, s * .73, top + .24, .84, seat)
    for y in (-.92, -.46, 0, .46, .92):
        bench_seat(f, -4.66, y, top + .24, .45, seat)
    bench_seat(f, -1.62, -.92, top, .46, 0xffffff)
    f.rbox(-1.62, .74, top, .9, .06, .85, 0xb9bdb9, 'in-wall', r=.02)
    for x, y in ((3.30, .62), (.75, .60), (-.88, .60), (-2.30, .42), (-2.30, -.42), (-3.45, .33), (-3.45, -.33), (1.05, -.60), (2.25, -.60), (-.85, -.60)):
        pole(f, x, y, top + (.24 if x < -2.6 else 0), 2.58)
    for s in (-1, 1):
        f.tube([(-4.5, s * .56, 2.14), (3.2, s * .56, 2.14)], .0165, 0xe0a83a, 'in-metal', 8)
        for k in range(9):
            strap(f, -3.0 + k * .62, s * .56, 2.14)
    # Cockpit.
    f.rbox(3.42, -.62, top, .06, 1.02, .95, 0x9aa1a6, 'in-wall', r=.02)
    f.box(3.42, -.62, top + .95, .014, 1.0, .85, 0xc9dadd, 'in-pane')
    bench_seat(f, 3.92, -.66, top + .10, .52, 0x4a5058, back=.72)
    f.rbox(4.62, -.60, top, .46, 1.10, .72, 0x2f3338, 'in-body', r=.08, steps=2)
    f.rbox(4.50, -.60, top + .70, .30, .70, .10, 0x24272b, 'in-body', r=.04, tilt=(0, .35), steps=2)
    f.box(4.43, -.60, top + .80, .015, .44, .12, 0x7ff0ff, 'in-lamp', tilt=(0, .5))
    wheel = [(4.32 + .10 * cos(a), -.66 + .22 * sin(a), top + .86 - .19 * cos(a)) for a in [2 * pi * k / 24 for k in range(24)]]
    f.tube(wheel, .014, 0x1c1e21, 'in-body', 7, closed=True)
    f.beam((4.32, -.66, top + .86), (4.50, -.66, top + .66), .025, 0x1c1e21, 'in-body', 8)
    for s in (-1, 1):
        f.beam((4.32, -.66, top + .86), (4.32, -.66 + s * .21, top + .87), .012, 0x1c1e21, 'in-body', 6)
    # Fare box by the front door.
    f.rbox(3.72, -.02, top, .30, .26, .92, 0xe6e8e6, 'in-wall', r=.03, steps=2)
    f.rbox(3.70, -.02, top + .92, .28, .24, .05, 0x2a6f8a, 'in-body', r=.015)
    f.rbox(3.585, -.02, top + .72, .012, .16, .11, 0x7ff0ff, 'in-lamp', r=.004)
    f.rbox(3.38, 0, 2.30, .06, .96, .24, 0x0b0d10, 'in-body', r=.02)


def busleaf(f):
    f.group = 'shell'
    S = Side(BUS, 1, -.002)
    h = (.05, .50, .52, 2.22, .07)
    skin(f, S, (0, .55), (.34, 2.33), [h], 0x2f3338, 'dark', S.out, (.3, .3), reveal=.03)
    pane(f, Side(BUS, 1, .012), h)
    skin(f, Side(BUS, 1, .035), (0, .55), (.34, 2.33), [h], 0x2f3338, 'in-body', (0, -1, 0), (.3, .3))
    f.tube([(.44, 1.12, .95), (.44, 1.08, 1.0), (.44, 1.08, 1.5), (.44, 1.12, 1.55)], .013, 0xe0a83a, 'in-metal', 7)


def busstop(f):
    """Shelter for a pavement: open to +Y (the road), 4.6 m long, heated bench, lit case."""
    f.group = 'shell'
    for x in (-2.1, 2.1):
        f.rbox(x, -.78, 0, .10, .10, 2.52, 0x3a3f45, 'dark', r=.02)
        f.rbox(x, -.10, 2.46, .08, 1.5, .10, 0x3a3f45, 'dark', r=.02)
    f.rbox(0, -.10, 2.55, 4.7, 1.62, .07, 0x3a3f45, 'dark', r=.03, steps=2)
    f.rbox(0, -.10, 2.525, 4.3, 1.30, .03, WARM, 'in-wood', r=.01)
    f.rbox(0, -.42, 2.50, 3.9, .07, .025, 0xffe6c0, 'in-glow', r=.008)
    for x in (-1.05, 1.05):
        f.box(x, -.80, .22, 2.0, .014, 2.16, 0xc9dadd, 'pane')
        f.rbox(x, -.80, .18, 2.0, .045, .045, 0x3a3f45, 'dark', r=.01)
    f.rbox(0, -.80, .18, .05, .05, 2.3, 0x3a3f45, 'dark', r=.012)
    f.box(-2.1, -.40, .30, .014, .68, 2.0, 0xc9dadd, 'pane')
    for k in range(5):
        f.rbox(-.55, -.60 + k * .092, .43, 2.6, .078, .032, WARM, 'in-wood', r=.01)
    for x in (-1.6, .5):
        f.rbox(x, -.42, 0, .07, .40, .43, 0x3a3f45, 'dark', r=.015)
    f.rbox(1.62, -.66, .72, .78, .09, 1.28, 0x2c3036, 'dark', r=.02)
    f.group = 'pole'
    f.lathe(0, 0, 0, [(.21, 0), (.21, .05), (.05, .09)], 0x8f959a, 'steel', 22)
    f.tube([(0, 0, .05), (0, 0, 2.92)], .034, 0xd9dcde, 'steel', 14)
    f.beam((0, -.028, 2.62), (0, .028, 2.62), .31, 0x2c3036, 'dark', 40)
    f.rbox(0, 0, 1.04, .44, .05, .78, 0x2c3036, 'dark', r=.015)
    f.rbox(0, 0, 2.02, .62, .05, .26, 0x2c3036, 'dark', r=.015)


# -- Inside of the S06 tram ---------------------------------------------------------
def tram(f):
    """Matches the window rhythm of art/tram.py: floor .50, ceiling 2.80, 2.54 wide."""
    f.group = 'inside'
    top, wide = .50, curve([(.5, 1.245), (1.3, 1.25), (2.3, 1.215), (2.55, 1.12), (2.72, .92), (2.80, .62)])
    holes = []
    for m in (-1, 1):
        for a, b, lo, hi in ((.45, 1.62, 1.376, 2.40), (1.74, 2.907, 1.376, 2.298), (4.53, 5.647, 1.376, 2.40)):
            holes.append((min(m * a, m * b), max(m * a, m * b), lo, hi, .08))
    doors = [(m * 3.72 - .635, m * 3.72 + .635, .52, 2.48, .06) for m in (-1, 1)]
    f.box(0, 0, top - .04, 12.1, 2.46, .04, 0x7d8286, 'in-floor')
    for side in (-1, 1):
        S = Side(wide, side)
        skin(f, S, (-6.02, 6.02), (top, 2.55), holes + doors, CREAM, 'in-wall', (0, -side, 0), (.8, .3), reveal=-.05, inner='in-body')
        for h in holes:
            pane(f, Side(wide, side, -.035), h, kind='in-pane')
        for d in doors:
            for m in (-1, 1):
                f.group = f'd{int(side > 0)}{int(d[0] > 0)}{int(m > 0)}'
                c = (d[0] + d[1]) / 2
                g = (c + m * .32 - .23, c + m * .32 + .23, .82, 2.36, .06)
                skin(f, Side(wide, side, -.02), (min(c, c + m * .635), max(c, c + m * .635)), (.52, 2.48), [g], 0xb8c4c6, 'in-body', (0, -side, 0), (.4, .3))
                pane(f, Side(wide, side, -.035), g, kind='in-pane')
                f.tube([(c + m * .56, side * 1.23, 1.0), (c + m * .56, side * 1.19, 1.05), (c + m * .56, side * 1.19, 1.55), (c + m * .56, side * 1.23, 1.6)], .012, 0xe0a83a, 'in-metal', 7)
            f.group = 'inside'
            f.box((d[0] + d[1]) / 2, side * 1.14, top, 1.27, .2, .006, 0xe0b23a, 'in-body')
        f.rbox(0, side * .80, 2.655, 11.6, .10, .03, 0xfff0d8, 'in-glow', r=.01)
        f.tube([(-5.7, side * .62, 2.24), (5.7, side * .62, 2.24)], .0165, 0xe0a83a, 'in-metal', 8)
        for k in range(17):
            strap(f, -5.2 + k * .65, side * .62, 2.24)
        for m in (-1, 1):
            for x in (m * 2.96, m * 4.46):
                pole(f, x, side * .88, top, 2.72)
    skin(f, lambda x, a: (x, a * wide(2.55 + .25 * (1 - abs(a) ** 3)) if abs(a) > .6 else a / .6 * .6 * wide(2.746), 2.55 + .25 * (1 - abs(a) ** 3)), (-6.02, 6.02), (-1, 1), [], 0xf3efe2, 'in-wall', (0, 0, -1), (1.2, .1))
    for k in range(19):
        f.box(-5.6 + k * .62, 0, 2.765, .05, .9, .03, 0xffffff, 'in-wood')
    # Longitudinal benches between the doors, forward pairs at the ends.
    for side in (-1, 1):
        for x in (-2.55, -1.95, -1.35, -.75, .75, 1.35, 1.95, 2.55):
            bench_seat(f, x, side * .985, top, .56, 0xffffff, turn=-side * pi / 2)
        for m in (-1, 1):
            f.rbox(m * 2.88, side * 1.0, top, .05, .48, .92, 0xffffff, 'in-wood', r=.015)
            bench_seat(f, m * 5.15, side * .98, top, .50, 0xffffff, turn=-side * pi / 2)
            bench_seat(f, m * 5.70, side * .98, top, .50, 0xffffff, turn=-side * pi / 2)
    # Bellows in the middle.
    for k in range(7):
        x = -.27 + k * .09
        f.plate([(y, z) for y, z in ring(curve([(.5, 1.27), (2.3, 1.24), (2.72, .95), (2.82, .6)]), [.5, 1.2, 2.3, 2.55, 2.72, 2.82])],
                [[(y * .93, .52 + (z - .5) * .955) for y, z in ring(curve([(.5, 1.27), (2.3, 1.24), (2.72, .95), (2.82, .6)]), [.5, 1.2, 2.3, 2.55, 2.72, 2.82])]], (x, 0, 0), (0, 1, 0), (0, 0, 1), .035, 0x3a4046 if k % 2 else 0x4a5157, 'in-body')
    # Glass screens to the cabs and the desks behind them.
    for m in (-1, 1):
        f.plate([(m * y, z) for y, z in ring(wide, [.5, 1.3, 2.3, 2.55, 2.72, 2.8])][::m], [rect(-.62, 1.32, .86, 1.12), rect(.62, 1.32, .86, 1.12)], (m * 6.02, 0, 0), (0, -m, 0), (0, 0, 1), .05, CREAM, 'in-wall')
        f.box(m * 6.02, 0, 1.32, .012, 2.2, 1.12, 0xc9dadd, 'in-pane')
        f.rbox(m * 6.62, 0, top, .5, 2.0, .92, 0x2f3338, 'in-body', r=.08, steps=2)
        f.rbox(m * 6.47, 0, 1.42, .05, 1.2, .16, 0x7ff0ff, 'in-lamp', r=.02)
        f.rbox(m * 5.94, 0, 2.47, .06, 1.06, .22, 0x0b0d10, 'in-body', r=.02)
        S = lambda y, z, m=m: (m * (7.02 - .10 * max(0, z - 1.2)), y, z)
        skin(f, S, (-1.22, 1.22), (top, 2.75), [(-1.06, 1.06, 1.18, 2.36, .10)], 0x4a5058, 'in-body', (-m, 0, 0), (.4, .3))


SETS = {'bus': [(bus, 'bus'), (busleaf, 'busleaf'), (busstop, 'stop')], 'tram': [(tram, 'tram')],
        'express': [(carriage, 'car'), (saloon, 'car'), (recliner, 'seat'), (leaf, 'leaf'), (lambda f: nose(f, 'wedge'), 'wedge'), (lambda f: nose(f, 'stream'), 'stream'), (lambda f: nose(f, 'cyber'), 'cyber')]}

if __name__ == '__main__':
    names = [n for n in sys.argv[sys.argv.index('--') + 1:] if n in SETS] if '--' in sys.argv else []
    for name in names or SETS:
        reset()
        for make, prefix in SETS[name]:
            f = Forge()
            make(f)
            made = f.objects(prefix, crease=40)
            print(prefix, sum(len(p.vertices) - 2 for o in made for p in o.data.polygons), 'triangles')
        export('vehicles/' + name, root / f'art/editable/vehicles/{name}.blend')
