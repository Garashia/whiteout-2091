"""Blender: the city's brick and stone landmarks, with real reveals and roofs.

Prefixes: museum, archive, brewery, warehouse, civic, glasshouse. Every front
looks along -Y (game +Z); web/heritage.js turns and furnishes them. Materials
are the kinds of web/kit.js, so walls share the city's scanned finishes.
Writes web/assets/heritage/NAME.glb and an editable document for each.
Usage: blender -b --factory-startup -P art/heritage.py
"""
import sys
from math import sin, cos, pi, atan2, hypot
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from forge import Forge, Matrix, arch, rect, reset, export, root

BRICK, BRICK_DARK, TUFF, TERRACOTTA, TILE = 0x94503c, 0x6f3a2c, 0xb3aa99, 0xc6b491, 0x8b6a4d
SLATE, COPPER, IRON, WHITE, OAK, LEAD = 0x454c53, 0x6d9482, 0x2c3134, 0xe4dfd2, 0x5b4030, 0x6b7176
LAMP, ROOM = 0xffd9a4, 0xffd2a0
CYAN, AMBER, MINT, ROSE = 0x35e6ff, 0xffa23c, 0x6effb8, 0xff4f9d      # Tubes of 2091: dark glass by day, lit at night.


def pointed(x, y, w, h, steps=7, k=.80):
    """Two-centred gothic opening."""
    spring, r = y + h - w * k, w * (k * k + .25)
    ring = [(x - w / 2, y), (x + w / 2, y)]
    top = atan2(w * k, r - w / 2)
    side = [(x + w / 2 - r + r * cos(top * i / steps), spring + r * sin(top * i / steps)) for i in range(steps + 1)]
    return ring + side + [(2 * x - a, b) for a, b in reversed(side[:-1])]


def outline(o, grow=0, foot=0):
    x, z, w, h, head = o['x'], o['z'], o['w'], o['h'], o.get('head', 0)
    x, z, w, h = x, z - foot, w + 2 * grow, h + grow + foot
    if head == 'point':
        return pointed(x, z, w, h)
    if head == 'round':
        return arch(x, z, w, h, 12)
    return arch(x, z, w, h, 8, head + (grow * .3 if head else 0)) if head else rect(x, z, w, h)


class Works(Forge):
    trim, trim_kind, frame_tint, thick, lining = TERRACOTTA, 'stone', WHITE, .55, None
    inset = (0, 0)

    def box(self, x, y, z, w, d, h, tint, kind='body', bevel=0, turn=0, tilt=(0, 0)):
        # Only blocks large enough to catch the light get rounded edges.
        super().box(x, y, z, w, d, h, tint, kind, bevel if min(w, d, h) > .34 else 0, turn, tilt)

    def side(self, x0, y0, x1, y1, build):
        """Run `build` with x along the wall, -y outside and z up."""
        keep = self.frame
        self.frame = keep @ Matrix.Translation((x0, y0, 0)) @ Matrix.Rotation(atan2(y1 - y0, x1 - x0), 4, 'Z')
        build(hypot(x1 - x0, y1 - y0))
        self.frame = keep

    def wall(self, x0, y0, x1, y1, z0, h, openings, tint, kind='brick', top=None):
        """Masonry with cut openings. `top` replaces the flat upper edge: [(x, z)...] right to left."""
        def build(length):
            shape = [(0, z0), (length, z0), *(top or [(length, z0 + h), (0, z0 + h)])]
            self.group = 'shell'
            self.plate(shape, [outline(o) for o in openings], (0, 0, 0), (1, 0, 0), (0, 0, 1), self.thick, tint, kind)
            if self.lining:
                self.group = 'inside'
                near, far = self.inset      # The lining stops inside the walls it meets.
                self.plate([(length - min(max(x, near), length - far), z) for x, z in reversed(shape)], [[(length - x, z) for x, z in reversed(outline(o))] for o in openings], (length, self.thick + .05, 0), (-1, 0, 0), (0, 0, 1), .05, *self.lining)
            for o in openings:
                self.opening(o)
                if self.lining and o.get('style', 'sash') in ('sash', 'leaded'):
                    self.glazing(length, o)
        self.side(x0, y0, x1, y1, build)

    def glazing(self, length, o):
        """The same sash seen from the room: panes of sky behind dark bars."""
        self.group = 'inside'
        ring = [(length - x, z) for x, z in reversed(outline(o))]
        back, x = self.thick - .16, length - o['x']
        self.plate(ring, [], (length, back, 0), (-1, 0, 0), (0, 0, 1), .02, 0x9fb4c4, 'glass')
        core = {**o, 'w': o['w'] - .16, 'h': o['h'] - .16, 'z': o['z'] + .08}
        self.plate(ring, [[(length - a, z) for a, z in reversed(outline(core))]], (length, back + .05, 0), (-1, 0, 0), (0, 0, 1), .07, 0x4a3a2c, 'in-plank')
        nx, ny = o.get('panes', (2, 3))
        for k in range(1, nx):
            u = 2 * k / nx - 1
            self.box(o['x'] + u * o['w'] / 2, back + .05, o['z'], .05, .05, o['h'] - (abs(u) ** 2) * o['w'] * .42, 0x4a3a2c, 'in-plank')
        for k in range(1, ny):
            self.box(o['x'], back + .05, o['z'] + (o['h'] - .3) * k / ny, o['w'] - .1, .05, .05, 0x4a3a2c, 'in-plank')

    def opening(self, o):
        x, z, w, h, style = o['x'], o['z'], o['w'], o['h'], o.get('style', 'sash')
        deep = o.get('deep', .30)
        ring, head = outline(o), o.get('head', 0)
        self.group = 'shell'
        if style in ('sash', 'leaded', 'blind', 'door'):
            kind, tint = {'sash': ('window', ROOM), 'leaded': ('window', 0xf2b974), 'blind': ('brick', BRICK_DARK), 'door': ('plank', OAK)}[style]
            self.plate(ring, [], (0, deep, 0), (1, 0, 0), (0, 0, 1), .03, o.get('glass', tint), kind)
        if o.get('surround', 1):
            s = o.get('band', .20)
            self.plate(outline(o, s, .0), [outline(o, .0, .5)] if style == 'void' else [ring], (0, -.07, 0), (1, 0, 0), (0, 0, 1), .16, self.trim, self.trim_kind)
            if head:
                self.box(x, -.06, z + h - .04, .30, .20, s + .20, self.trim, self.trim_kind, .015)
        if o.get('sill', style in ('sash', 'leaded')):
            self.box(x, -.02, z - .17, w + .5, .42, .17, self.trim, self.trim_kind, .02)
        if style in ('void', 'blind'):
            return
        self.group = 'detail'
        f, d = .075, deep - .05
        inner = {**o, 'w': w - 2 * f, 'h': h - 2 * f, 'z': z + f}
        tint = o.get('frame', self.frame_tint)
        self.plate(ring, [outline(inner)], (0, d, 0), (1, 0, 0), (0, 0, 1), .10, tint, 'body')
        rise = 0 if not head else w / 2 if head == 'round' else w * .8 if head == 'point' else head
        if style == 'door':
            self.box(x, d - .01, z, .05, .03, h - rise * .5, 0x241a14, 'body')
            for m in (-1, 1):
                for q in range(3):
                    self.box(x + m * w * .25, d + .02, z + .25 + q * h * .28, w * .36, .05, h * .22, 0x4a3326, 'plank', .012)
                self.beam((x + m * .16, d - .06, z + h * .38), (x + m * .16, d - .06, z + h * .52), .03, 0xb08d4f, 'brass')
            return
        nx, ny = o.get('panes', (2, 3))
        for k in range(1, nx):
            px = x - w / 2 + w * k / nx
            off = abs(px - x) / (w / 2)
            top = h - (rise * (1 - (1 - off * off) ** .5) if head == 'round' else rise * off * off if head != 'point' else rise * off)
            self.box(px, d + .03, z, .055 if nx < 4 else .04, .06, top, tint)
        for k in range(1, ny):
            pz = z + (h - rise) * k / ny
            self.box(x, d + .03, pz - .025, w - f, .055, .05 if k != ny // 2 or ny < 3 else .09, tint)
        if rise > .2:
            self.box(x, d + .03, z + h - rise - .04, w - f, .07, .08, tint)

    def ledge(self, x0, y0, x1, y1, z, steps, tint=None, kind=None, dentil=0):
        """Moulding round a rectangle: [(height, projection)...] from the bottom."""
        self.group = 'shell'
        tint, kind = tint or self.trim, kind or self.trim_kind
        for h, out in steps:
            for a, b, w, d in (((x0 + x1) / 2, y0 - out / 2, x1 - x0 + 2 * out, out), ((x0 + x1) / 2, y1 + out / 2, x1 - x0 + 2 * out, out),
                               (x0 - out / 2, (y0 + y1) / 2, out, y1 - y0), (x1 + out / 2, (y0 + y1) / 2, out, y1 - y0)):
                self.box(a, b, z, w, d, h, tint, kind, min(.03, h * .2))
            z += h
        if dentil:
            self.group = 'detail'
            out = steps[-1][1] * .72
            for a0, b0, a1, b1 in ((x0, y0, x1, y0), (x1, y0, x1, y1), (x1, y1, x0, y1), (x0, y1, x0, y0)):
                length = hypot(a1 - a0, b1 - b0)
                n = int(length / dentil)
                self.side(a0, b0, a1, b1, lambda _: [self.box((k + .5) * length / n, -out / 2, z - steps[-1][0] - .16, dentil * .5, out, .16, tint, kind) for k in range(n)])

    def pilaster(self, x, z0, z1, w, out, cap=.5, tint=None, kind='brick'):
        """In wall coordinates."""
        self.group = 'shell'
        self.box(x, -out / 2, z0, w, out, z1 - z0, tint, kind, .02)
        self.box(x, -out / 2 - .04, z1 - cap, w + .14, out + .10, cap * .5, self.trim, self.trim_kind, .02)
        self.box(x, -out / 2 - .02, z0, w + .10, out + .06, .5, self.trim, self.trim_kind, .02)

    def quoins(self, x, y, sx, sy, z0, z1, step=.62):
        """Alternating corner stones; sx, sy point into the wall."""
        self.group = 'shell'
        n = int((z1 - z0) / step)
        for k in range(n):
            a, b = (.72, .42) if k % 2 else (.42, .72)
            self.box(x + sx * (a / 2 - .05), y + sy * (b / 2 - .05), z0 + k * step + .015, a, b, step - .03, self.trim, self.trim_kind, .025)

    def gable(self, x0, x1, y0, y1, z, rise, tint=SLATE, over=.55, kind='slate', skylights=0):
        """Ridge along y."""
        self.group = 'shell'
        mid, half = (x0 + x1) / 2, (x1 - x0) / 2
        slope = rise / half
        for s in (-1, 1):
            a, b = mid + s * (half + over), z - over * slope
            t = .16
            quad = [(a, y0 - over, b), (a, y1 + over, b), (mid, y1 + over, z + rise), (mid, y0 - over, z + rise)]
            if s > 0:
                self.poly(quad, tint, kind)
                self.poly([(p[0], p[1], p[2] - t) for p in reversed(quad)], OAK, 'plank')
            else:
                self.poly(list(reversed(quad)), tint, kind)
                self.poly([(p[0], p[1], p[2] - t) for p in quad], OAK, 'plank')
            # Barge boards at both ends and the gutter.
            for y in (y0 - over, y1 + over):
                self.beam((a, y, b - t / 2), (mid, y, z + rise - t / 2), .20, self.trim, 'body')
            self.group = 'detail'
            self.tube([(a + s * .07, y0 - over, b - .10), (a + s * .07, y1 + over, b - .10)], .075, LEAD, 'copper', 8)
            for y in (y0 + .6, y1 - .6):
                self.tube([(a + s * .05, y, b - .12), (mid + s * (half + .10), y, b - .7), (mid + s * (half + .10), y, .3)], .05, LEAD, 'copper', 6)
            self.group = 'shell'
            for k in range(skylights):
                y = y0 + (y1 - y0) * (k + .5) / skylights
                for u, w, c, kd, lift in ((.45, 2.0, 0x59626a, 'metal', .06), (.45, 1.8, 0xdfe9ee, 'glass', .09)):
                    q0, q1 = u, u + .24
                    p = lambda q: mid + s * half * (1 - q)
                    e = lambda q: z + rise * q + lift
                    ring = [(p(q0), y - w / 2, e(q0)), (p(q0), y + w / 2, e(q0)), (p(q1), y + w / 2, e(q1)), (p(q1), y - w / 2, e(q1))]
                    self.poly(ring if s > 0 else list(reversed(ring)), c, kd)
        self.box(mid, (y0 + y1) / 2, z + rise - .06, .34, y1 - y0 + 2 * over, .16, LEAD, 'copper', .04)

    def hip(self, x0, x1, y0, y1, z, rise, tint=SLATE, kind='slate', over=.7, flat=0):
        """Hipped roof; `flat` leaves a deck of that half depth (mansard)."""
        self.group = 'shell'
        x0, x1, y0, y1 = x0 - over, x1 + over, y0 - over, y1 + over
        hx, hy = (x1 - x0) / 2, (y1 - y0) / 2
        run = min(hx, hy) - flat
        a, b, c, d = x0 + run, x1 - run, y0 + run, y1 - run
        top = z + rise
        low = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
        high = [(a, c, top), (b, c, top), (b, d, top), (a, d, top)]
        for k in range(4):
            j = (k + 1) % 4
            ring = [low[k], low[j], high[j], high[k]]
            ring = [p for i, p in enumerate(ring) if all(hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-3 for q in ring[:i])]
            self.poly(ring, tint, kind)
            self.beam(low[k], high[k], .13, LEAD, 'copper', 6)
        if flat:
            self.box((a + b) / 2, (c + d) / 2, top - .08, b - a, d - c, .12, LEAD, 'copper')
        elif hx > hy:
            self.beam((a, (c + d) / 2, top), (b, (c + d) / 2, top), .15, LEAD, 'copper', 6)
        else:
            self.beam(((a + b) / 2, c, top), ((a + b) / 2, d, top), .15, LEAD, 'copper', 6)
        self.box((x0 + x1) / 2, (y0 + y1) / 2, z - .22, x1 - x0, y1 - y0, .22, self.trim, self.trim_kind, .03)

    def strip(self, x0, y0, x1, y1, z, tint, out=.12):
        """Neon tube in a steel channel round a rectangle, tucked under its cornice."""
        self.group = 'shell'
        for a, b, w, d in (((x0 + x1) / 2, y0 - out, x1 - x0 + 2 * out, .07), ((x0 + x1) / 2, y1 + out, x1 - x0 + 2 * out, .07),
                           (x0 - out, (y0 + y1) / 2, .07, y1 - y0 + 2 * out), (x1 + out, (y0 + y1) / 2, .07, y1 - y0 + 2 * out)):
            self.box(a, b, z, w, d, .09, tint, 'neon')
            self.box(a, b, z + .09, w + .05, d + .09, .05, IRON, 'metal')

    def contour(self, points, y, tint, r=.045):
        """Neon tube along a drawn line, in wall coordinates."""
        self.group = 'shell'
        self.tube([(x, y, z) for x, z in points], r, tint, 'neon', 6)

    def halo(self, x, y, z, r, tint, sides=32, turn=0, h=.12):
        self.group = 'shell'
        self.lathe(x, y, z, [(r, 0), (r + .10, .02), (r + .10, h - .02), (r, h)], tint, 'neon', sides, sides > 12, turn)

    def column(self, x, y, z, h, r, tint=None):
        self.group = 'shell'
        tint = tint or self.trim
        self.box(x, y, z, r * 2.9, r * 2.9, r * .5, tint, self.trim_kind, .02)
        self.lathe(x, y, z + r * .5, [(r * 1.35, 0), (r * 1.38, r * .18), (r * 1.12, r * .34), (r * 1.18, r * .5), (r, r * .62), (r * 1.01, h * .3), (r * .97, h * .55), (r * .86, h - r * 1.75),
                                       (r * 1.0, h - r * 1.68), (r * .9, h - r * 1.5), (r * 1.24, h - r * 1.05)], tint, self.trim_kind, 20)
        self.box(x, y, z + h - r * .58, r * 2.7, r * 2.7, r * .58, tint, self.trim_kind, .02)

    def cupola(self, x, y, z, r, tint=COPPER, ribs=8, lantern=True):
        """Ribbed copper dome with lantern and finial."""
        self.group = 'shell'
        curve = [(r * cos(q * pi / 2 / 9) ** .92, r * 1.12 * sin(q * pi / 2 / 9)) for q in range(10)]
        self.lathe(x, y, z, [(r * 1.08, -.25), (r * 1.10, -.10), (r * 1.02, 0), *curve[1:-1], (r * .16, r * 1.12)], tint, 'copper', 32)
        for k in range(ribs):
            a = (k + .5) * 2 * pi / ribs
            self.tube([(x + (p + .03) * cos(a), y + (p + .03) * sin(a), z + q) for p, q in curve[:-1]], .07, LEAD, 'copper', 5)
        if lantern:
            top = z + r * 1.10
            self.lathe(x, y, top, [(r * .27, 0), (r * .27, .22), (r * .20, .26), (r * .20, 1.25), (r * .28, 1.32), (r * .24, 1.45), (r * .12, 1.95), (.05, 2.35), (.04, 3.5), (0, 3.55)], tint, 'copper', 12)
            self.ball(x, y, top + 2.75, .14, 0xc7a557, 'brass')

    def steps(self, x, y, w, n, z, tread=.36, tint=0xa9a49a):
        """Flight rising toward +y; its top edge lies at y."""
        self.group = 'shell'
        for k in range(n):
            deep = tread * (n - k)
            self.box(x, y - deep / 2, z * k / n, w + (n - k) * .5, deep, z / n, tint, 'stone', .02)


def windows(length, pitch, row, margin=0):
    """Repeat one opening along a wall."""
    n = max(1, int((length - 2 * margin) / pitch + .01))
    step = (length - 2 * margin) / n
    return [{**row, 'x': margin + (k + .5) * step} for k in range(n)], step


def museum():
    """Former Faculty of Science: scratch tile, terracotta and gothic arches."""
    f = Works()
    f.trim, f.frame_tint = 0xc3b08c, 0x3c4a42
    H, floors = 15.4, [(1.55, 2.55, .35), (5.85, 2.75, 0), (10.25, 2.95, 'point')]

    def range_(x0, y0, x1, y1, pitch=3.4, skip=lambda a, k: False, h=H):
        def dress(length):
            n = max(1, round(length / pitch))
            step = length / n
            for k in range(n + 1):
                x = min(length - .45, max(.45, k * step))
                f.pilaster(x, 0, h - .9, .62, .34, tint=TILE, kind='scratch')
            for k in range(n):
                f.group = 'detail'
                for z in (4.75, 9.15):      # Spandrel panels between the floors.
                    f.box((k + .5) * step, -.03, z, step - 1.25, .10, .72, f.trim, 'stone', .02)
                    f.box((k + .5) * step, -.10, z + .20, .34, .08, .34, f.trim, 'stone', .03, 0)
        length = hypot(x1 - x0, y1 - y0)
        n = max(1, round(length / pitch))
        holes = []
        for q, (z, tall, head) in enumerate(floors):
            for k in range(n):
                for m in (-.56, .56):
                    if not skip((k + .5) * length / n, q):
                        holes.append(dict(x=(k + .5) * length / n + m, z=z, w=.92, h=tall, head='point' if head == 'point' else 0, panes=(1, 3), band=.10, sill=0))
        f.wall(x0, y0, x1, y1, 0, h, holes, TILE, 'scratch')
        f.side(x0, y0, x1, y1, dress)

    range_(-34, -5, -7.5, -5); range_(7.5, -5, 34, -5)
    range_(34, -5, 34, 27); range_(-34, 27, -34, -5)
    range_(34, 27, 24, 27); range_(-24, 27, -34, 27)
    range_(24, 27, 24, 12); range_(-24, 12, -24, 27)
    range_(24, 12, -24, 12)
    f.group = 'shell'
    for x0, x1, y0, y1 in ((-34, 34, -5, 12), (-34, -24, 12, 27), (24, 34, 12, 27)):
        f.box((x0 + x1) / 2, (y0 + y1) / 2, 0, x1 - x0 + .5, y1 - y0 + .5, 1.05, 0x9b9385, 'stone', .04)
        f.box((x0 + x1) / 2, (y0 + y1) / 2, H - .75, x1 - x0 - .6, y1 - y0 - .6, .22, 0x6d6c68, 'panel')
        f.ledge(x0, y0, x1, y1, H - .85, [(.20, .16), (.28, .34), (.14, .42)], dentil=.62)
        f.ledge(x0 + .3, y0 + .3, x1 - .3, y1 - .3, H - .23, [(.75, .30), (.16, .38)])
    # Central block, a storey higher, with three tall windows over the porch.
    tall = [dict(x=x, z=6.6, w=2.3, h=9.6, head='point', panes=(3, 6), band=.30) for x in (3.2, 7.5, 11.8)]
    doors = [dict(x=x, z=1.2, w=2.3, h=4.3, head='round', style='door' if x == 7.5 else 'leaded', band=.34, panes=(4, 4), sill=0, glass=OAK if x == 7.5 else ROOM) for x in (3.2, 7.5, 11.8)]
    f.wall(-7.5, -8.4, 7.5, -8.4, 0, 20.2, tall + doors, TILE, 'scratch')
    for a, b in (((7.5, -8.4), (7.5, 6)), ((-7.5, 6), (-7.5, -8.4))):
        f.wall(*a, *b, 0, 20.2, [dict(x=7.2 + m, z=16.0, w=.92, h=2.6, head='point', panes=(1, 3), band=.10, sill=0) for m in (-4.3, -3.1, -.6, .6, 3.1, 4.3)], TILE, 'scratch')
    f.wall(7.5, 6, -7.5, 6, H - 1, 5.8, [], TILE, 'scratch')

    def front(length):
        for x in (.62, 5.35, 9.65, 14.38):
            f.pilaster(x, 0, 19.0, .9, .55, .7, TILE, 'scratch')
            f.group = 'shell'
            f.box(x, -.28, 19.0, .82, .60, 2.3, f.trim, 'stone', .04)
            f.lathe(x, -.28, 21.3, [(.42, 0), (.30, .25), (.10, 1.3), (0, 1.45)], f.trim, 'stone', 4, False, pi / 4)
        f.box(7.5, -.12, 5.75, 14.6, .30, .55, f.trim, 'stone', .03)
        f.group = 'detail'
        for x in (5.35, 9.65):
            f.box(x, -.82, 3.1, .10, .5, .08, IRON, 'metal')
            f.box(x, -1.05, 2.6, .30, .30, .62, LAMP, 'glow', .02)
            f.lathe(x, -1.05, 3.2, [(.24, 0), (.05, .24), (0, .3)], IRON, 'metal', 4, False, pi / 4)
    f.side(-7.5, -8.4, 7.5, -8.4, front)
    f.ledge(-7.5, -8.4, 7.5, 6, 18.9, [(.22, .18), (.30, .40), (.16, .50)], dentil=.6)
    f.ledge(-7.2, -8.1, 7.2, 5.7, 19.58, [(.95, .30), (.18, .40)])
    f.group = 'shell'
    f.box(0, -1.2, 19.2, 14.4, 14.0, .2, 0x6d6c68, 'panel')
    f.box(0, -1.2, 0, 15.4, 15.0, 1.2, 0x9b9385, 'stone', .04)
    f.steps(0, -8.6, 9.6, 7, 1.2)
    for m in (-1, 1):
        f.box(m * 7.0, -9.9, 0, 1.2, 2.8, 1.35, f.trim, 'stone', .04)
    for a, b, c, d in ((-34, 34, -5, 12), (-34, -24, 12, 27), (24, 34, 12, 27)):
        f.strip(a, c, b, d, H - 1.02, CYAN)
    f.strip(-7.5, -8.4, 7.5, 6, 18.72, CYAN, .62)
    f.side(-7.5, -8.4, 7.5, -8.4, lambda _: [f.contour(pointed(x, 6.6, 3.0, 9.98)[2:], -.20, CYAN) for x in (3.2, 7.5, 11.8)])
    # Roof plant, chimneys and the glass lid of the stair hall.
    f.gable(-3.4, 3.4, -4, 3.5, 19.5, 1.6, 0xdfe9ee, .15, 'glass')
    f.group = 'shell'
    for x, y in ((-29, 3), (-17, 5), (17, 5), (29, 3), (-29, 20), (29, 20)):
        f.box(x, y, H - .6, 1.5, 1.0, 2.9, TILE, 'scratch', .03)
        f.box(x, y, H + 2.3, 1.75, 1.25, .22, f.trim, 'stone', .03)
    return f


def archive():
    """Former court of appeal: Sapporo tuff, two storeys and a round porch."""
    f = Works()
    f.trim, f.frame_tint, f.thick = 0xc4bcab, 0xd9d4c6, .7
    wide, deep, H = 31, 11.5, 11.6
    base = dict(w=1.35, h=2.75, head=0, panes=(2, 4), band=.22)
    upper = dict(w=1.35, h=2.9, head='round', panes=(2, 3), band=.22)

    def face(x0, y0, x1, y1, free=lambda x: True):
        length = hypot(x1 - x0, y1 - y0)
        low, step = windows(length, 3.3, {**base, 'z': 1.9}, 1.1)
        high, _ = windows(length, 3.3, {**upper, 'z': 7.0}, 1.1)
        f.wall(x0, y0, x1, y1, 0, H, [o for o in low + high if free(o['x'])], TUFF, 'stone')

        def dress(_):
            f.group = 'shell'
            f.box(length / 2, -.08, 5.75, length, .22, .34, f.trim, 'stone', .03)
            f.box(length / 2, -.05, 6.35, length, .14, .16, f.trim, 'stone', .02)
            f.group = 'detail'
            for o in low:
                if free(o['x']):
                    f.box(o['x'], -.10, 4.86, 2.0, .26, .16, f.trim, 'stone', .02)
        f.side(x0, y0, x1, y1, dress)
    face(-wide, -deep, -6.5, -deep); face(6.5, -deep, wide, -deep)
    face(wide, -deep, wide, deep); face(wide, deep, -wide, deep); face(-wide, deep, -wide, -deep)
    for sx in (-1, 1):
        for sy in (-1, 1):
            f.quoins(sx * wide, sy * deep, -sx, -sy, .95, H - .9)
    f.group = 'shell'
    f.box(0, 0, 0, wide * 2 + .5, deep * 2 + .5, .95, 0x948d80, 'stone', .05)
    f.ledge(-wide, -deep, wide, deep, H - .75, [(.22, .18), (.26, .46), (.16, .62)], dentil=.55)
    f.hip(-wide, wide, -deep, deep, H + .06, 4.6)
    f.strip(-wide, -deep, wide, deep, H - .92, AMBER)
    # Entrance pavilion under a segmental pediment, with the scales of justice.
    p = -deep - 1.9
    arches = [dict(x=6.5, z=.95, w=3.0, h=4.3, head='round', style='void', band=.42, sill=0)]
    trio = [dict(x=6.5 + m * 3.1, z=6.9, w=1.7, h=3.5, head='round', panes=(2, 4), band=.26) for m in (-1, 0, 1)]
    sides = [dict(x=6.5 + m * 4.1, z=2.0, w=1.2, h=2.6, panes=(2, 3), band=.2) for m in (-1, 1)]
    crown = [(13, 13.0), *[(13 - 13 * k / 12, 13.0 + 1.9 * sin(pi * k / 12)) for k in range(1, 12)], (0, 13.0)]
    f.wall(-6.5, p, 6.5, p, 0, 13, arches + trio + sides, TUFF, 'stone', crown)
    f.wall(6.5, p, 6.5, 0, 0, 13, [], TUFF, 'stone'); f.wall(-6.5, 0, -6.5, p, 0, 13, [], TUFF, 'stone')
    f.group = 'shell'
    for k in range(12):
        a, b = 6.5 - 13 * k / 12, 6.5 - 13 * (k + 1) / 12
        za, zb = 13.0 + 1.9 * sin(pi * k / 12), 13.0 + 1.9 * sin(pi * (k + 1) / 12)
        f.beam((a, p - .12, za + .1), (b, p - .12, zb + .1), .42, f.trim, 'stone')
        f.poly([(a, p - .3, za + .12), (a, 2, za + .12), (b, 2, zb + .12), (b, p - .3, zb + .12)], COPPER, 'copper')
    f.ledge(-6.5, p, 6.5, 0, 12.2, [(.2, .16), (.26, .40), (.14, .5)], dentil=.5)
    for sx in (-1, 1):
        f.quoins(sx * 6.5, p, -sx, 1, .95, 12.0)
    f.lathe(0, p - .02, 13.0, [(0, 0), (.78, .02), (.92, .10), (.92, .16), (.80, .20), (.74, .12), (0, .13)], f.trim, 'stone', 28)
    # Vestibule doors behind the arch, then the half-round porch.
    f.plate(rect(0, .95, 3.4, 4.2), [], (0, p + 1.6, 0), (1, 0, 0), (0, 0, 1), .06, ROOM, 'window')
    f.group = 'detail'
    for m in (-1, 1):
        f.box(m * .82, p + 1.5, .95, 1.5, .08, 2.7, OAK, 'plank', .01)
        f.box(m * .82, p + 1.44, 2.0, .95, .04, 1.3, ROOM, 'window')
        f.beam((m * .18, p + 1.40, 1.9), (m * .18, p + 1.40, 2.6), .03, 0xb08d4f, 'brass')
    f.group = 'shell'
    n = 9
    for k in range(n):
        a = pi * k / (n - 1)
        if k in (3, 4, 5):
            continue
        f.column(4.3 * cos(a), p - 3.2 * sin(a) - .1, .95, 3.9, .24)
    half = [(4.9 * cos(pi * k / 20), 3.8 * sin(pi * k / 20)) for k in range(21)]
    f.plate([(x, y) for x, y in half], [], (0, p, 5.25), (1, 0, 0), (0, -1, 0), .42, f.trim, 'stone', .02)
    f.plate([(x * .95, y * .95) for x, y in half], [], (0, p, 5.27), (1, 0, 0), (0, -1, 0), .06, COPPER, 'copper')
    f.plate([(x * 1.08, y * 1.10) for x, y in half], [], (0, p, .02), (1, 0, 0), (0, -1, 0), .96, 0xa9a49a, 'stone', .02)
    f.steps(0, p - 4.1, 4.4, 5, .95)
    f.group = 'shell'
    f.tube([(x * 1.02, p - y * 1.02, 5.18) for x, y in half], .045, AMBER, 'neon', 6)
    f.tube([(6.4 - 12.8 * k / 24, p - .36, 12.98 + 1.86 * sin(pi * k / 24)) for k in range(25)], .045, AMBER, 'neon', 6)
    f.group = 'detail'
    for m in (-1, 1):
        f.box(m * 2.35, p - .35, 3.3, .26, .26, .5, LAMP, 'glow', .02)
        f.box(m * 2.35, p - .22, 3.85, .07, .4, .07, IRON, 'metal')
    # Dormers and chimneys.
    for x in (-20, -10, 10, 20):
        f.group = 'shell'
        f.wall(x - 1.1, -deep + 2.4, x + 1.1, -deep + 2.4, H + .8, 1.9, [dict(x=1.1, z=H + 1.0, w=1.2, h=1.3, head=.25, panes=(2, 2), band=.12)], 0xc9c2b2, 'body', [(2.2, H + 2.6), (1.1, H + 3.4), (0, H + 2.6)])
        f.gable(x - 1.1, x + 1.1, -deep + 2.4, -deep + 7, H + 2.6, .8, over=.2)
    for x in (-25, 25):
        f.group = 'shell'
        f.box(x, 3, H + 1.5, 1.2, 1.6, 4.4, BRICK, 'brick', .03)
        f.box(x, 3, H + 5.9, 1.5, 1.9, .25, f.trim, 'stone', .03)
    return f


def star(f, x, z, r, y, tint=0xb23a2c):
    """Five-pointed badge of the Kaitakushi, in wall coordinates."""
    ring = [(x + (r if k % 2 == 0 else r * .40) * sin(pi * k / 5), z + (r if k % 2 == 0 else r * .40) * cos(pi * k / 5)) for k in range(10)]
    f.plate(list(reversed(ring)), [], (0, y, 0), (1, 0, 0), (0, 0, 1), .10, tint, 'enamel', .02)


def shed(f, x0, x1, y0, y1, eaves, rise, front, back, tint=BRICK):
    """One gabled brick bay; `front`, `back` list the openings of its ends."""
    w = x1 - x0
    lift = .9      # The end walls stand above the roof as a stepped parapet.
    top = [(w, eaves + lift), (w - 1.3, eaves + lift), (w / 2 + 1.2, eaves + rise + lift), (w / 2 - 1.2, eaves + rise + lift), (1.3, eaves + lift), (0, eaves + lift)]
    for (a, b, c, d), holes in (((x0, y0, x1, y0), front), ((x1, y1, x0, y1), back)):
        f.wall(a, b, c, d, 0, eaves, holes, tint, 'brick', top)

        def cope(_):
            f.group = 'shell'
            for (px, pz), (qx, qz) in zip(top, top[1:]):
                f.beam((px, f.thick / 2, pz + .08), (qx, f.thick / 2, qz + .08), .62, f.trim, 'stone')
            f.box(w / 2, -.05, 5.95, w, .16, .30, f.trim, 'stone', .02)
            f.box(w / 2, -.05, eaves - .15, w, .16, .26, f.trim, 'stone', .02)
            for x in (.45, w - .45):
                f.pilaster(x, 0, eaves + .3, .9, .28, .5, tint, 'brick')
            f.group = 'detail'       # Corbel course below the coping.
            n = int(w / .62)
            for k in range(n):
                x = (k + .5) * w / n
                z = eaves + lift if x < 1.3 or x > w - 1.3 else eaves + lift + rise * min(1, (min(x, w - x) - 1.3) / (w / 2 - 2.5))
                f.box(x, -.07, z - .62, .30, .16, .34, tint, 'brick')
        f.side(a, b, c, d, cope)
    f.gable(x0, x1, y0 + f.thick, y1 - f.thick, eaves, rise, over=.0, skylights=5)


def brewery():
    """Brick brewery hall: three gables, copper-era star, 54 m chimney."""
    f = Works()
    f.trim, f.frame_tint, f.thick = 0xcfc5b0, 0x39453f, 1.0
    f.lining = (0xa5644c, 'in-brick')
    L, D, eaves, rise = 29, 24, 11.6, 6.4
    unit = 2 * L / 3
    small = dict(w=1.55, h=3.0, head=.42, panes=(3, 4), band=.24)
    for k in range(3):
        x0 = -L + k * unit
        side = [{**small, 'x': unit / 2 + m * 3.6, 'z': 1.6} for m in (-1.85, -.92, .92, 1.85)] if k == 1 else [{**small, 'x': unit / 2 + m * 2.9, 'z': 1.6} for m in (-2, -1, 0, 1, 2)]
        upper = [{**small, 'x': unit / 2 + m * 2.9, 'z': 7.2} for m in (-2, -1, 0, 1, 2)]
        eye = [dict(x=unit / 2, z=12.7, w=2.1, h=2.1 if k == 1 else 3.0, head=1.049 if k == 1 else 'round', panes=(3, 3), band=.3, sill=0)]
        if k == 1:
            side = [o for o in side if abs(o['x'] - unit / 2) > 4.6]
            side.append(dict(x=unit / 2, z=.08, w=7.6, h=5.4, head=1.2, style='void', band=.42, sill=0))
            eye = []
        back = [{**small, 'x': unit / 2 + m * 2.9, 'z': z} for z in (1.6, 7.2) for m in (-2, -1, 0, 1, 2)]
        shed(f, x0, x0 + unit, -D, D, eaves, rise, side + upper + eye, back)
    f.side(-L, -D, L, -D, lambda _: (setattr(f, 'group', 'shell'), star(f, L, 15.1, 1.55, -.04), f.plate(arch(L, 13.1, 4.2, 4.0, 24, 2.0), [arch(L, 13.35, 3.7, 3.5, 24, 1.75)], (0, -.02, 0), (1, 0, 0), (0, 0, 1), .14, f.trim, 'stone')))
    for s in (-1, 1):
        rows = [{**small, 'x': 24 + m * 4.4, 'z': z} for z in (1.6, 7.2) for m in (-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5)]
        a = (L, -D, L, D) if s > 0 else (-L, D, -L, -D)
        f.wall(*a, 0, eaves, [{**o, 'x': o['x'] * 48 / 48} for o in rows if 1.5 < o['x'] < 46.5], BRICK, 'brick')
        f.side(*a, lambda n: [f.pilaster(k * n / 11 if 0 < k < 11 else (.45 if k == 0 else n - .45), 0, eaves - .1, .8, .30, .5, BRICK) for k in range(12)])
        f.side(*a, lambda n: (setattr(f, 'group', 'shell'), f.box(n / 2, -.05, 5.95, n, .16, .30, f.trim, 'stone', .02), f.box(n / 2, -.14, eaves - .3, n, .34, .34, f.trim, 'stone', .02)))
    # Plank doors folded back beside the entrance, and their lantern brackets.
    f.group = 'shell'
    f.box(0, 0, 0, 2 * L + .4, 2 * D + .4, .06, 0x8b8378, 'stone')
    for m in (-1, 1):
        f.group = 'detail'
        f.box(m * 4.95, -D - .20, .08, 1.9, .12, 4.3, OAK, 'plank', .02)
        for z in (.8, 3.6):
            f.box(m * 4.95, -D - .28, z, 1.8, .05, .12, IRON, 'metal')
        f.box(m * 6.5, -D - .75, 3.7, .30, .30, .55, LAMP, 'glow', .02)
        f.tube([(m * 6.5, -D, 4.7), (m * 6.5, -D - .75, 4.75), (m * 6.5, -D - .75, 4.25)], .03, IRON, 'metal', 6)
    for k in range(3):       # A tube follows each stepped gable; the middle one frames the star.
        x0 = -L + k * unit
        f.side(x0, -D, x0 + unit, -D, lambda w: f.contour([(.5, eaves + .55), (1.5, eaves + .55), (w / 2 - 1.2, eaves + rise + .5), (w / 2 + 1.2, eaves + rise + .5), (w - 1.5, eaves + .55), (w - .5, eaves + .55)], -.12, AMBER))
    f.side(-L, -D, L, -D, lambda _: f.contour([(L + (1.78 if k % 2 == 0 else .78) * sin(pi * k / 5), 15.1 + (1.78 if k % 2 == 0 else .78) * cos(pi * k / 5)) for k in range(11)], -.10, 0xff4a38))
    # Iron columns and roof trusses of the hall.
    f.group = 'inside'
    for x in (-unit / 2, unit / 2):
        for k in range(7):
            y = -D + 5.2 + k * 6.27
            f.lathe(x, y, .08, [(.30, 0), (.30, .25), (.17, .42), (.15, 5.0), (.14, 10.2), (.26, 10.7), (.30, 10.9)], IRON, 'in-enamel', 16)
        f.box(x, 0, 10.95, .36, 2 * D - 2, .55, IRON, 'in-enamel', .03)
    for c in range(3):
        mid = -L + (c + .5) * unit
        for k in range(8):
            y = -D + 2.0 + k * 6.28
            for m in (-1, 1):
                f.beam((mid + m * (unit / 2 - .2), y, eaves - .2), (mid, y, eaves + rise - .55), .30, 0x6d4a32, 'in-plank')
                f.beam((mid + m * 4.6, y, eaves - .1), (mid + m * 4.6, y, eaves + 3.0), .20, 0x6d4a32, 'in-plank')
                f.beam((mid + m * 4.6, y, eaves + .1), (mid, y, eaves + 3.4), .18, 0x6d4a32, 'in-plank')
            f.beam((mid - unit / 2 + .2, y, eaves - .15), (mid + unit / 2 - .2, y, eaves - .15), .32, 0x6d4a32, 'in-plank')
            f.beam((mid, y, eaves - .1), (mid, y, eaves + rise - .6), .20, IRON, 'in-enamel')
        for m in (-1, 1):
            quad = [(mid + m * (unit / 2 - .3), -D + 1, eaves - .05), (mid + m * (unit / 2 - .3), D - 1, eaves - .05), (mid, D - 1, eaves + rise - .28), (mid, -D + 1, eaves + rise - .28)]
            f.poly(quad if m < 0 else list(reversed(quad)), 0x8a6245, 'in-plank')
    # The chimney stands clear of the east wall (behind, to the left).
    f.group = 'shell'
    cx, cy = -24, 28
    f.box(cx, cy, 0, 7.4, 7.4, 1.2, f.trim, 'stone', .06)
    f.box(cx, cy, 1.2, 6.6, 6.6, 6.2, BRICK, 'brick', .05)
    f.box(cx, cy, 7.4, 7.2, 7.2, .5, f.trim, 'stone', .06)
    f.lathe(cx, cy, 7.9, [(3.0, 0), (3.0, .8), (2.75, 1.0), (1.95, 40.6)], BRICK, 'brick', 8, False, pi / 8)
    f.lathe(cx, cy, 48.5, [(1.95, 0), (2.25, .35), (2.25, .9), (2.05, 1.05), (2.05, 2.6), (2.45, 3.1), (2.60, 3.9), (2.60, 4.7), (2.30, 5.0), (1.55, 5.0), (1.55, 3.4), (0, 3.4)], BRICK_DARK, 'brick', 8, False, pi / 8)
    for z in (14, 21, 28, 35, 42):
        r = 2.75 - .8 * (z - 8.9) / 39.6
        f.lathe(cx, cy, z, [(r + .05, 0), (r + .08, .02), (r + .08, .22), (r + .05, .24)], IRON, 'metal', 8, False, pi / 8)
    # Plasma stack: rings between the iron hoops and a lit throat.
    for z in (17.5, 24.5, 31.5, 38.5, 45.5):
        f.halo(cx, cy, z, 2.75 - .8 * (z - 8.9) / 39.6 + .02, CYAN, 8, pi / 8, .30)
    f.halo(cx, cy, 53.45, 2.28, CYAN, 8, pi / 8, .14)
    f.lathe(cx, cy, 52.2, [(1.50, 0), (1.50, .9), (0, 1.0)], CYAN, 'neon', 8, False, pi / 8)
    f.group = 'detail'
    for k in range(44):
        z = 8.6 + k * .9
        r = 2.75 - .8 * max(0, z - 8.9) / 39.6
        f.tube([(cx - .24, cy - r * .93, z), (cx - .24, cy - r * .93 - .22, z), (cx + .24, cy - r * .93 - .22, z), (cx + .24, cy - r * .93, z)], .015, IRON, 'metal', 4)
    f.group = 'shell'
    f.tube([(cx, cy, 52.8), (cx, cy, 56.4)], .035, 0xa58c55, 'brass', 6)
    return f


def warehouse():
    """Four stores in a row: blind arches, freight doors, one long canopy."""
    f = Works()
    f.trim, f.frame_tint, f.thick = 0xc9bea8, 0x39453f, .8
    L, D, eaves, rise = 35, 31, 9.2, 4.9
    unit = 2 * L / 4
    for k in range(4):
        x0, c = -L + k * unit, unit / 2
        front = [dict(x=c, z=.10, w=3.6, h=3.9, head=.7, style='door', band=.3, sill=0)]
        front += [dict(x=c + m * 5.2, z=1.5, w=1.4, h=2.5, head=.4, panes=(2, 3), band=.22) for m in (-1, 1)]
        front += [dict(x=c + m * 4.4, z=6.6, w=1.4, h=2.2, head=.4, panes=(2, 3), band=.22) for m in (-1, 0, 1)]
        front += [dict(x=c, z=10.4, w=1.5, h=2.0, head='round', style='blind', band=.24, sill=0)]
        shed(f, x0, x0 + unit, -D, D, eaves, rise, front, [{**o, 'style': 'blind', 'sill': 0} for o in front], (BRICK, 0x8c4937, 0x9a5641, BRICK)[k])
    for a in ((L, -D, L, D), (-L, D, -L, -D)):
        rows = [dict(x=62 * (k + .5) / 13, z=z, w=1.4, h=h, head=.4, panes=(2, 3), band=.2, style='sash' if (k * 5 + int(z)) % 4 else 'blind') for k in range(13) for z, h in ((1.5, 2.5), (6.4, 1.9))]
        f.wall(*a, 0, eaves, rows, BRICK, 'brick')
        f.side(*a, lambda n: [f.pilaster(min(n - .45, max(.45, k * n / 13)), 0, eaves - .1, .7, .26, .5, BRICK) for k in range(14)])
        f.side(*a, lambda n: (setattr(f, 'group', 'shell'), f.box(n / 2, -.12, eaves - .3, n, .32, .34, f.trim, 'stone', .02)))
    f.group = 'shell'
    f.box(0, 0, 0, 2 * L + .5, 2 * D + .5, .55, 0x8f887b, 'stone', .04)
    f.box(0, -D - 1.1, 0, 2 * L, 2.4, .5, 0x9d968a, 'stone', .04)      # Loading dock.
    f.poly([(-L, -D - 2.7, 4.75), (L, -D - 2.7, 4.75), (L, -D, 5.45), (-L, -D, 5.45)], 0x4b5358, 'slate')
    f.poly([(L, -D - 2.7, 4.66), (-L, -D - 2.7, 4.66), (-L, -D, 5.36), (L, -D, 5.36)], OAK, 'plank')
    for k in range(13):
        x = -L + .4 + k * (2 * L - .8) / 12
        f.beam((x, -D - 2.6, 4.62), (x, -D, 5.32), .10, IRON, 'metal')
        f.beam((x, -D - 2.5, 4.62), (x, -D, 3.2), .07, IRON, 'metal')
    f.box(0, -D - 2.72, 4.60, 2 * L, .07, .22, IRON, 'metal')
    f.box(0, -D - 2.68, 4.53, 2 * L, .07, .07, AMBER, 'neon')
    f.group = 'detail'
    for k in range(4):
        x = -L + (k + .5) * unit
        for m in (-1, 1):
            f.box(x + m * 2.6, -D - .30, 3.55, .24, .24, .42, LAMP, 'glow', .02)
        f.beam((x, -D, 13.1), (x, -D - 1.5, 13.1), .12, IRON, 'metal')
        f.beam((x, -D - 1.4, 13.1), (x, -D - 1.4, 11.7), .02, IRON, 'metal')
    return f


def civic():
    """Public hall of the Taisho years: brick, white bands and two domes."""
    f = Works()
    f.trim, f.frame_tint, f.thick = 0xd3ccbc, 0xe8e3d6, .9
    f.lining = (0xd9cfb9, 'in-panel')
    W, D, H = 28, 22, 13.4
    one = dict(w=1.5, h=3.1, head=.4, panes=(2, 4), band=.26)
    two = dict(w=1.5, h=3.4, head='round', panes=(2, 4), band=.26)

    def stripes(length, z0=1.4, z1=H - 1.2, gap=()):
        """White courses between the openings."""
        f.group = 'shell'
        z = z0
        while z < z1:
            x = 0
            for a, b in sorted(gap) + [(length, length)]:
                if a - x > .25:
                    f.box((x + a) / 2, -.02, z, a - x, .09, .26, f.trim, 'stone', .01)
                x = max(x, b)
            z += 1.32

    def face(x0, y0, x1, y1, holes, h=H, top=None):
        length = hypot(x1 - x0, y1 - y0)
        f.wall(x0, y0, x1, y1, 0, h, holes, BRICK, 'brick', top)
        f.side(x0, y0, x1, y1, lambda _: stripes(length, z1=h - 1.2, gap=[(o['x'] - o['w'] / 2 - .34, o['x'] + o['w'] / 2 + .34) for o in holes if o['z'] < 6 or True]))
    # Front between the towers, sides and back.
    c = W
    front = [dict(x=17, z=.08, w=7.6, h=5.4, head=1.4, style='void', band=.42, sill=0)]
    front += [{**one, 'x': 17 + m, 'z': 1.7} for m in (-13.4, -10.4, -7.2, 7.2, 10.4, 13.4)]
    front += [{**two, 'x': 17 + m, 'z': 7.6} for m in (-13.4, -10.4, 10.4, 13.4)]
    front += [dict(x=17 + m, z=7.5, w=2.5, h=5.4, head='round', panes=(4, 6), band=.36, style='leaded') for m in (-5.6, 0, 5.6)]
    arcade = [(34, H), (25.5, H), (25.5, 15.2), *[(17 + 8.5 * cos(pi * k / 16), 15.2 + 3.6 * sin(pi * k / 16)) for k in range(1, 16)], (8.5, 15.2), (8.5, H), (0, H)]
    face(-17, -D, 17, -D, front, H, arcade)
    for x0, y0, x1, y1 in ((W, -12, W, D), (-W, D, -W, -12)):
        rows, _ = windows(34, 3.4, {**one, 'z': 1.7}, .8)
        high, _ = windows(34, 3.4, {**two, 'z': 7.6}, .8)
        face(x0, y0, x1, y1, rows + high)
    rows, _ = windows(56, 4.0, {**one, 'z': 1.7, 'style': 'blind', 'sill': 0}, 1)
    face(W, D, -W, D, rows)
    f.group = 'shell'
    f.box(0, 0, 0, 2 * W + .4, 2 * D + .4, .06, 0x8b8378, 'stone')
    f.ledge(-W, -D + 1, W, D, H - .8, [(.24, .18), (.28, .44), (.18, .60)], dentil=.6)
    f.hip(-W, W, -D + 1.4, D, H + .1, 7.4, flat=6)
    f.side(-17, -D, 17, -D, lambda _: f.contour([(17 + 8.05 * cos(pi * k / 24), 14.85 + 3.45 * sin(pi * k / 24)) for k in range(25)], -.16, ROSE))
    f.strip(-W, -D + 1, W, D, H - .97, CYAN)
    # Arched gable over the middle, with a round clock-like rose.
    f.side(-17, -D, 17, -D, lambda _: (setattr(f, 'group', 'shell'), [f.beam((17 + 8.6 * cos(pi * k / 16), .3, 15.3 + 3.7 * sin(pi * k / 16)), (17 + 8.6 * cos(pi * (k + 1) / 16), .3, 15.3 + 3.7 * sin(pi * (k + 1) / 16)), 1.1, f.trim, 'stone') for k in range(16)],
        f.box(17, -.12, 13.7, 17.4, .5, .42, f.trim, 'stone', .03), f.plate(arch(17, 14.7, 3.0, 3.0, 28, 1.49), [arch(17, 15.0, 2.4, 2.4, 28, 1.19)], (0, -.08, 0), (1, 0, 0), (0, 0, 1), .22, f.trim, 'stone'),
        f.plate(arch(17, 15.0, 2.4, 2.4, 28, 1.19), [], (0, .1, 0), (1, 0, 0), (0, 0, 1), .04, 0xf2b974, 'window')))
    for k in range(9):
        a0, a1 = pi * k / 9, pi * (k + 1) / 9
        f.poly([(8.6 * cos(a0), -D + .8, 15.3 + 3.7 * sin(a0)), (8.6 * cos(a0), -6, 15.3 + 3.7 * sin(a0)), (8.6 * cos(a1), -6, 15.3 + 3.7 * sin(a1)), (8.6 * cos(a1), -D + .8, 15.3 + 3.7 * sin(a1))], COPPER, 'copper')
    # Corner towers: brick shaft, belfry, drum and dome.
    for m in (-1, 1):
        x, y, r = m * 22, -17, 5.0
        lo = [dict(x=5, z=1.7, w=2.0, h=3.4, head=.5, panes=(3, 4), band=.3), dict(x=5, z=7.4, w=2.2, h=4.0, head='round', panes=(3, 4), band=.32)]
        hi = [dict(x=5 + q * 2.6, z=15.4, w=1.5, h=4.2, head='round', panes=(2, 4), band=.28) for q in (-1, 0, 1)]
        sides = [((x - r, y - r), (x + r, y - r), lo + hi), ((x + r, y - r), (x + r, y + r), (lo if m > 0 else []) + hi), ((x + r, y + r), (x - r, y + r), hi), ((x - r, y + r), (x - r, y - r), (lo if m < 0 else []) + hi)]
        keep, f.lining = f.lining, None
        for a, b, holes in sides:
            face(*a, *b, holes, 21.4)
        f.lining = keep
        for sx in (-1, 1):
            for sy in (-1, 1):
                f.quoins(x + sx * r, y + sy * r, -sx, -sy, .5, 20.4)
        f.ledge(x - r, y - r, x + r, y + r, 13.0, [(.22, .16), (.3, .36), (.16, .46)])
        f.ledge(x - r, y - r, x + r, y + r, 20.6, [(.24, .2), (.32, .5), (.2, .7)], dentil=.55)
        f.group = 'shell'
        f.box(x, y, 21.2, 2 * r, 2 * r, .3, LEAD, 'copper')
        for sx in (-1, 1):
            for sy in (-1, 1):
                f.lathe(x + sx * 4.3, y + sy * 4.3, 21.4, [(.42, 0), (.42, .7), (.55, .8), (.30, 1.0), (.46, 1.5), (.30, 1.95), (.05, 2.3), (0, 2.8)], f.trim, 'stone', 12)
        f.lathe(x, y, 21.5, [(4.3, 0), (4.3, .5), (4.0, .6), (4.0, 3.6), (4.25, 3.7), (4.45, 4.1), (4.45, 4.35)], f.trim, 'stone', 32)
        for k in range(8):
            a = k * pi / 4
            keep = f.frame
            f.frame = keep @ Matrix.Translation((x, y, 0)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -4.03, 0))
            f.group = 'shell'
            f.plate(arch(0, 22.5, 1.5, 2.2, 10), [], (0, -.02, 0), (1, 0, 0), (0, 0, 1), .06, ROOM, 'window')
            f.plate(arch(0, 22.35, 1.9, 2.55, 10), [arch(0, 22.5, 1.5, 2.2, 10)], (0, -.08, 0), (1, 0, 0), (0, 0, 1), .16, f.trim, 'stone')
            f.frame = keep
        f.halo(x, y, 25.62, 4.46, CYAN, 40)
        f.halo(x, y, 21.62, 4.32, CYAN, 40)
        f.cupola(x, y, 25.9, 4.25)
    # Portico: six columns, entablature and a balustraded balcony.
    f.group = 'shell'
    for x in (-9.2, -7.2, -4.7, 4.7, 7.2, 9.2):
        f.column(x, -D - 3.6, .30, 5.5, .36)
    f.box(0, -D - 2.1, 5.8, 20.4, 4.4, .75, f.trim, 'stone', .04)
    f.box(0, -D - 2.2, 6.55, 21.2, 4.9, .22, f.trim, 'stone', .05)
    f.box(0, -D - 2.3, 5.66, 19.6, 3.6, .14, 0xe7dfca, 'panel')
    f.box(0, -D - 2.4, 0, 21.0, 4.8, .06, 0xa9a49a, 'stone')
    for x in (-9.2, -7.2, -4.7, 4.7, 7.2, 9.2):
        f.box(x, -D - 3.6, 0, 1.2, 1.2, .32, f.trim, 'stone', .03)
    for a, b, n in (((-10.3, -D - 4.3), (10.3, -D - 4.3), 34), ((-10.3, -D - 4.3), (-10.3, -D - .4), 7), ((10.3, -D - 4.3), (10.3, -D - .4), 7)):
        f.group = 'shell'
        f.beam((*a, 7.72), (*b, 7.72), .26, f.trim, 'stone')
        f.beam((*a, 6.87), (*b, 6.87), .24, f.trim, 'stone')
        f.group = 'detail'
        for k in range(n + 1):
            q = k / n
            f.lathe(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, 6.95, [(.09, 0), (.06, .08), (.12, .28), (.05, .52), (.09, .66)], f.trim, 'stone', 8)
    for x in (-3.3, 3.3):
        f.group = 'detail'
        f.beam((x, -D - 2, 5.7), (x, -D - 2, 4.9), .03, IRON, 'metal')
        f.lathe(x, -D - 2, 4.35, [(.10, 0), (.28, .12), (.30, .42), (.10, .58)], LAMP, 'glow', 8, False)
    # Hall inside: coffered vault, galleries and the proscenium.
    f.group = 'inside'
    for k in range(13):
        y = -D + 1.6 + k * 2.75
        f.box(0, y, 12.55, 2 * W - 2.2, .34, .55, 0xcdbd9a, 'in-body', .04)
    for k in range(15):
        x = -W + 1.6 + k * 3.76
        f.box(x, -4.5, 12.6, .30, 2 * D - 10, .5, 0xcdbd9a, 'in-body', .04)
    f.box(0, -.0, 12.95, 2 * W - 1.9, 2 * D - 1.9, .10, 0xe5dcc6, 'in-body')
    for m in (-1, 1):       # Plaster over the backs of the towers, with a stair door each.
        f.box(m * 16.86, -16.4, .08, .16, 9.1, 12.85, 0xd9cfb9, 'in-panel')
        f.box(m * 21.95, -11.86, .08, 10.3, .16, 12.85, 0xd9cfb9, 'in-panel')
        for z, h in ((.08, .9), (11.9, .35)):
            f.box(m * 16.74, -16.4, z, .10, 9.2, h, 0x5a3a28, 'in-plank'); f.box(m * 21.95, -11.74, z, 10.4, .10, h, 0x5a3a28, 'in-plank')
        f.box(m * 21.0, -11.72, .08, 1.9, .10, 2.7, 0x5a3a28, 'in-plank'); f.box(m * 21.0, -11.66, .08, 1.55, .08, 2.5, 0x6a452f, 'in-plank')
        f.box(m * 21.0 + .6, -11.60, 1.1, .05, .05, .22, 0xb9975a, 'in-brass')
    for m in (-1, 1):       # Galleries on slim iron columns.
        f.box(m * 24.4, -5, 5.9, 5.2, 25, .32, 0xbda984, 'in-plank', .02)
        f.box(m * 21.85, -5, 6.2, .22, 25, 1.0, 0xe6dcc4, 'in-body', .03)
        for k in range(12):
            f.box(m * 21.72, -16.4 + k * 2.08, 6.38, .05, 1.5, .62, 0xb9975a, 'in-brass', .02)
        for k in range(6):
            f.lathe(m * 22.1, -16.4 + k * 4.6, .08, [(.22, 0), (.20, .3), (.11, .4), (.10, 5.2), (.24, 5.6), (.26, 5.8)], 0x3a4038, 'in-enamel', 12)
    f.plate([(-27, .1), (27, .1), (27, 12.9), (-27, 12.9)], [arch(0, 1.3, 32, 10.4, 20, 4.2)], (0, 9.2, 0), (1, 0, 0), (0, 0, 1), .5, 0xd9cdb2, 'in-body')
    f.plate(arch(0, 1.3, 33, 10.9, 20, 4.4), [arch(0, 1.3, 32, 10.4, 20, 4.2)], (0, 9.0, 0), (1, 0, 0), (0, 0, 1), .22, 0xb9975a, 'in-brass')
    # Organ: case, ranks of pipes stepping up to three towers.
    for x, w, h in ((0, 5.2, 8.4), (-9, 4.4, 7.4), (9, 4.4, 7.4)):
        f.box(x, 19.4, 1.3, w, 1.6, 2.4, 0x6a452f, 'in-plank', .04)
        f.box(x, 19.4, 1.3 + h + .6, w + .4, 1.7, .5, 0x6a452f, 'in-plank', .05)
        for m in (-1, 1):
            f.box(x + m * w / 2, 19.3, 1.3, .32, 1.7, h + .8, 0x6a452f, 'in-plank', .04)
        n = int(w / .40)
        for k in range(n):
            q = (k + .5) / n * 2 - 1
            z = 3.7 + h * .10 * abs(q)
            if k % 4 == 2:       # Every fourth pipe is a glass resonator with a lit core.
                a, b, top = x + q * (w / 2 - .25), 18.7 - .3 * (1 - q * q), h - 2.3 - 1.2 * abs(q)
                f.lathe(a, b, z, [(.03, 0), (.15, .55), (.17, .60), (.17, .72), (.15, .74)], 0xb9975a, 'in-brass', 12)
                f.lathe(a, b, z + .74, [(.055, 0), (.055, top - .9), (0, top - .85)], CYAN, 'in-glow', 8)
                f.lathe(a, b, z + .74, [(.135, 0), (.135, top - .8)], 0xbfe9f0, 'in-pane', 12)
                f.lathe(a, b, z + top - .08, [(.15, 0), (.17, .04), (.17, .14), (0, .15)], 0xb9975a, 'in-brass', 12)
                continue
            f.lathe(x + q * (w / 2 - .25), 18.7 - .3 * (1 - q * q), z, [(.03, 0), (.15, .55), (.15, h - 2.6 - 1.2 * abs(q)), (.13, h - 2.55 - 1.2 * abs(q)), (0, h - 2.6 - 1.2 * abs(q))], 0xc9c8c0, 'in-steel', 12)
    for m in (-1, 1):
        for k in range(8):
            x = m * (3.2 + k * .48)
            f.lathe(x, 19.0, 3.4, [(.03, 0), (.14, .5), (.14, 3.2 + .28 * k), (0, 3.2 + .28 * k)], 0xc9c8c0, 'in-steel', 12)
        f.box(m * 4.9, 19.4, 1.3, 4.2, 1.4, 2.1, 0x6a452f, 'in-plank', .04)
    f.box(0, 17.2, 1.3, 1.9, .9, 1.35, 0x5a3a28, 'in-plank', .04)
    f.box(0, 16.7, 2.0, 1.5, .35, .06, 0xf0ebdc, 'in-enamel')
    return f


def glasshouse():
    """Palm house: a tall middle and two wings of curved iron and glass."""
    f = Works()
    f.trim = 0xb9b1a2
    iron = 0xe9ebe4

    def vault(x0, x1, half, spring, rise, pitch, z0=.9):
        n = max(2, round((x1 - x0) / pitch))
        prof = [(-half, z0), (-half, spring), *[(-half * cos(pi * k / 14), spring + rise * sin(pi * k / 14)) for k in range(1, 14)], (half, spring), (half, z0)]
        for k in range(n + 1):
            x = x0 + (x1 - x0) * k / n
            f.group = 'shell'
            f.tube([(x, y, z) for y, z in prof], .085 if k % 2 == 0 else .05, iron, 'enamel', 6)
        for j, (y, z) in enumerate(prof):
            if j in (0, len(prof) - 1):
                continue
            f.group = 'shell' if j % 2 else 'detail'
            f.beam((x0, y, z), (x1, y, z), .06, iron, 'enamel')
        f.group = 'shell'
        for (a, b), (c, d) in zip(prof, prof[1:]):
            f.poly([(x0, a, b), (x0, c, d), (x1, c, d), (x1, a, b)], 0xcfe0dc, 'pane')
        return prof

    def end(x, prof, half, facing, door=False):
        f.group = 'shell'
        ring = [(y, z) for y, z in prof]
        f.poly([(x, y, z) for y, z in (ring if facing > 0 else reversed(ring))], 0xcfe0dc, 'pane')
        for k in range(1, round(2 * half / 1.6)):
            y = -half + k * 1.6
            top = max(z for (a, _), (c, _), z in ((p, q, p[1] + (q[1] - p[1]) * ((y - p[0]) / (q[0] - p[0]) if abs(q[0] - p[0]) > 1e-6 else 0)) for p, q in zip(prof, prof[1:]) if min(p[0], q[0]) - 1e-6 <= y <= max(p[0], q[0]) + 1e-6))
            f.beam((x, y, .9 if not door or abs(y) > 1.7 else 3.0), (x, y, top), .06, iron, 'enamel')
        for z in (3.0, 5.2, 7.4):
            f.beam((x, -half, z), (x, half, z), .08, iron, 'enamel')
    wing = vault(-26, -10, 8, 4.4, 5.2, 1.6); vault(10, 26, 8, 4.4, 5.2, 1.6)
    high = vault(-10, 10, 10, 9.5, 8.6, 1.67)
    end(-26, wing, 8, -1, True); end(26, wing, 8, 1, True); end(-10, high, 10, -1); end(10, high, 10, 1)
    # Lantern along the ridge of the palm house.
    f.box(0, 0, 17.9, 17, 2.6, .16, iron, 'enamel', .03)
    for k in range(9):
        for m in (-1, 1):
            f.box(-8 + k * 2, m * 1.2, 18.0, .10, .10, 1.3, iron, 'enamel')
    f.box(0, 1.2, 18.1, 16.6, .03, 1.1, 0xcfe0dc, 'pane'); f.box(0, -1.2, 18.1, 16.6, .03, 1.1, 0xcfe0dc, 'pane')
    for m in (-1, 1):
        f.poly([(-8.8, m * 1.6, 19.2), (8.8, m * 1.6, 19.2), (8.8, 0, 20.1), (-8.8, 0, 20.1)] if m < 0 else [(8.8, 1.6, 19.2), (-8.8, 1.6, 19.2), (-8.8, 0, 20.1), (8.8, 0, 20.1)], 0x9fb0ad, 'glass')
    f.beam((-9, 0, 20.12), (9, 0, 20.12), .12, iron, 'enamel')
    for x in (-9, 9):
        f.lathe(x, 0, 20.1, [(.08, 0), (.16, .15), (.05, .4), (.03, 1.6), (0, 1.7)], iron, 'enamel', 8)
    for x, half, spring, rise in ((-26, 8, 4.4, 5.2), (26, 8, 4.4, 5.2), (-10, 10, 9.5, 8.6), (10, 10, 9.5, 8.6)):
        f.group = 'shell'
        f.tube([(x + (.13 if x > 0 else -.13), -half * cos(pi * k / 20), spring + rise * sin(pi * k / 20)) for k in range(21)], .05, MINT, 'neon', 6)
    # Growing lamps for the polar night, hung between the ribs.
    f.group = 'detail'
    for x0, x1, y, z in ((-24, -11.5, 4.2, 6.6), (11.5, 24, 4.2, 6.6), (-8.5, 8.5, 5, 11.5)):
        for m in (-1, 1):
            f.box((x0 + x1) / 2, m * y, z, x1 - x0, .34, .10, IRON, 'metal')
            f.box((x0 + x1) / 2, m * y - .07, z - .05, x1 - x0 - .2, .07, .05, ROSE, 'neon')
            f.box((x0 + x1) / 2, m * y + .07, z - .05, x1 - x0 - .2, .07, .05, 0xdff2ff, 'neon')
            for k in range(4):
                x = x0 + (x1 - x0) * (k + .5) / 4
                f.beam((x, m * y, z + .1), (x, m * y, z + (2.0 if abs(y) < 4.5 else 5.0)), .02, IRON, 'metal')
    # Tuff plinth all round, open at both doors.
    for x0, x1, h in ((-26, -10, 8), (-10, 10, 10), (10, 26, 8)):
        for m in (-1, 1):
            f.box((x0 + x1) / 2, m * h, 0, x1 - x0 + .4, .45, .9, f.trim, 'stone', .03)
            f.box((x0 + x1) / 2, m * h, .9, x1 - x0 + .5, .55, .10, 0xcbc4b6, 'stone', .02)
    for x in (-26, 26):
        for m in (-1, 1):
            f.box(x, m * 4.85, 0, .45, 6.3, .9, f.trim, 'stone', .03)
            f.beam((x, m * 1.7, 0), (x, m * 1.7, 3.0), .12, iron, 'enamel')
            f.poly([(x, m * 1.7, .1), (x + (1.5 if x > 0 else -1.5), m * 1.9, .1), (x + (1.5 if x > 0 else -1.5), m * 1.9, 2.9), (x, m * 1.7, 2.9)], 0xcfe0dc, 'pane', True)
    for x in (-10, 10):
        for m in (-1, 1):
            f.box(x, m * 9, 0, .45, 2.4, .9, f.trim, 'stone', .03)
    return f


places = {'museum': museum, 'archive': archive, 'brewery': brewery, 'warehouse': warehouse, 'civic': civic, 'glasshouse': glasshouse}
if __name__ == '__main__':
    for name, build in places.items():
        reset()
        made = build().objects(name)
        print(name, sum(len(p.vertices) - 2 for o in made for p in o.data.polygons))
        export('heritage/' + name, root / 'art/editable/heritage' / (name + '.blend'))
