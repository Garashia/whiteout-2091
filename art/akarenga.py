"""Blender: the former Hokkaido government office, inside and out.

Red brick on a tuff base, slate mansards, dormers and an octagonal lantern.
The plan follows docs/park-red.md: 61 m by 36 m, eaves of the tower at 25.8 m,
33 m to the copper crown. The front looks along -Y; web/heritage.js turns it
east, so x runs north and y runs west. Storey floors lie at .08, 3.23
(landing) and 6.38 m, which web/heritage.js repeats for the visitor's feet.
Writes web/assets/heritage/akarenga.glb (outside) and akarenga-hall.glb (inside,
fetched on the way in) with their editable documents.
Usage: blender -b --factory-startup -P art/akarenga.py
"""
import random
import sys
from math import sin, cos, pi, hypot
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from forge import Matrix, arch, rect, reset, export, root
import bmesh
from heritage import Works, outline, BRICK, BRICK_DARK, SLATE, COPPER, IRON, OAK, LEAD, LAMP, ROOM, CYAN, AMBER, ROSE

RED, TRIM = 0x804b3e, 0xcabfa9
SAGE, OCHRE, BLUE, ROSE_WALL = 0xaab79c, 0xd9bf8c, 0x94a9b2, 0xc59c86
PLASTER, CREAM, WALNUT, FLOOR, CARPET, GILT = 0xe9e0cb, 0xf3ecdc, 0x4e3222, 0x7c5234, 0x7d1f2b, 0xc39a50
H, T, F1, F2, MID = 14.0, .70, .08, 6.38, 3.23
CEIL1, CEIL2 = 5.98, 11.9
# Counter-clockwise from above, starting left of the front door.
PLAN = [(-6, -18.2), (6, -18.2), (6, -12.5), (17.5, -12.5), (17.5, -15.25), (27.5, -15.25), (27.5, -4), (30.5, -4), (30.5, 4), (27.5, 4),
        (27.5, 15.25), (17.5, 15.25), (17.5, 12.5), (6, 12.5), (6, 18.2), (-6, 18.2), (-6, 12.5), (-17.5, 12.5), (-17.5, 15.25), (-27.5, 15.25),
        (-27.5, 4), (-30.5, 4), (-30.5, -4), (-27.5, -4), (-27.5, -15.25), (-17.5, -15.25), (-17.5, -12.5), (-6, -12.5)]


def edges():
    """Every wall with its turn at the far end: +1 at an outer corner, -1 at an inner one."""
    n = len(PLAN)
    for k in range(n):
        a, b, c = PLAN[k], PLAN[(k + 1) % n], PLAN[(k + 2) % n]
        turn = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
        yield a, b, 1 if turn > 0 else -1


def star(x, y, r, inner=.42):
    """The five points of the Development Commission, one arm upwards."""
    return [(x + (r if k % 2 == 0 else r * inner) * cos(pi / 2 + k * pi / 5), y + (r if k % 2 == 0 else r * inner) * sin(pi / 2 + k * pi / 5)) for k in range(10)]


class Hall(Works):
    trim, trim_kind, frame_tint, thick = TRIM, 'stone', 0xe9e2d2, T
    lining = (PLASTER, 'in-plaster')
    only_inside = False

    def _add(self, bm, tint, kind, matrix=None, shade=None):
        if (self.group == 'inside') == self.only_inside:
            super()._add(bm, tint, kind, matrix, shade)
        else:
            bm.free()

    curtain = CARPET

    def glazing(self, length, o):
        super().glazing(length, o)
        flip = lambda ring: [(length - x, z) for x, z in reversed(ring)]
        self.group = 'inside'
        self.plate(flip(outline(o, .17, .05)), [flip(outline(o))], (length, self.thick + .11, 0), (-1, 0, 0), (0, 0, 1), .07, CREAM, 'in-plaster')
        x, w, top, sill = o['x'], o['w'], o['z'] + o['h'] + .26, o['z'] - .10
        self.box(x, self.thick + .10, sill, w + .56, .16, .07, CREAM, 'in-plaster', .02)
        self.beam((x - w / 2 - .38, self.thick + .24, top), (x + w / 2 + .38, self.thick + .24, top), .04, GILT, 'in-brass', 8)
        for m in (-1, 1):
            self.ball(x + m * (w / 2 + .40), self.thick + .24, top, .045, GILT, 'in-brass', 1)
            self.drape(x + m * (w / 2 + .30), self.thick + .24, sill - .34, top, m, w * .34)
            self.box(x + m * (w / 2 + .20), self.thick + .27, o['z'] + o['h'] * .36, .20, .13, .06, GILT, 'in-cloth')

    def drape(self, x, y, low, top, m, reach):
        """Curtain drawn to the side and gathered by a cord a third of the way up."""
        nu, tie = 12, (o := (top - low)) * .43 + low
        bm = bmesh.new()
        rows = [(top, reach, .035), (tie + o * .22, reach * .66, .035), (tie, .17, .026), (tie - .16, .22, .03), (low, .34, .035)]
        grid = [[bm.verts.new((x - m * wide * k / nu, y + amp * sin(k * 2.1), z)) for k in range(nu + 1)] for z, wide, amp in rows]
        for a, b in zip(grid, grid[1:]):
            for k in range(nu):
                q = (a[k], a[k + 1], b[k + 1], b[k])
                bm.faces.new(q if m < 0 else q[::-1]).smooth = True
        self._add(bm, self.curtain, 'in-cloth')

    # -- Outside --------------------------------------------------------------
    def band(self, z, steps, tint=None, kind=None, only=None, group='shell'):
        """Moulding round the whole outline, mitred by overlap at one side only."""
        for (x0, y0), (x1, y1), turn in edges():
            if only and not only((x0 + x1) / 2, (y0 + y1) / 2):
                continue

            def build(length, turn=turn):
                self.group = group
                at = z
                for h, out in steps:
                    far = length + turn * out
                    self.box(far / 2, -out / 2 + .02, at, far, out + .04, h, tint or self.trim, kind or self.trim_kind)
                    at += h
            self.side(x0, y0, x1, y1, build)

    def dormer(self, x, y, z, w=1.5, h=2.2, turn=0, deep=2.3):
        """Round-headed attic window with a copper hood, its face at y looking along -Y."""
        keep = self.frame
        self.frame = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
        self.group = 'shell'
        self.plate(arch(0, 0, w + .5, h + .22, 10), [], (0, .10, 0), (1, 0, 0), (0, 0, 1), deep, COPPER, 'copper')
        self.plate(arch(0, 0, w + .56, h + .28, 10), [arch(0, .30, w - .22, h - .36, 10)], (0, 0, 0), (1, 0, 0), (0, 0, 1), .16, self.trim, 'stone')
        self.plate(arch(0, .30, w - .22, h - .36, 10), [], (0, .09, 0), (1, 0, 0), (0, 0, 1), .03, ROOM, 'window')
        self.box(0, -.10, -.12, w + 1.0, .5, .20, self.trim, 'stone', .02)
        for m in (-1, 1):
            self.box(m * (w / 2 + .34), -.02, .06, .26, .26, h * .52, self.trim, 'stone', .02)
        self.box(0, -.08, h + .10, .30, .24, .42, self.trim, 'stone', .02)
        self.group = 'detail'
        self.box(0, .05, .30, .05, .05, h - .40, self.frame_tint)
        for q in (.36, .68):
            self.box(0, .05, .30 + (h - .36) * q, w - .22, .05, .05, self.frame_tint)
        self.frame = keep

    def mansard(self, x0, x1, y0, y1, z, rise, run=1.25, crown=1.1, cresting=True):
        """Steep slate slope, a lead curb, then a shallow cap."""
        self.group = 'shell'
        o = .45
        rings = [((x0 - o, y0 - o, x1 + o, y1 + o), z), ((x0 + run * .32, y0 + run * .32, x1 - run * .32, y1 - run * .32), z + rise * .42), ((x0 + run, y0 + run, x1 - run, y1 - run), z + rise)]
        cap = min(x1 - x0, y1 - y0) / 2 - run
        rings.append(((x0 + run + cap * .72, y0 + run + cap * .72, x1 - run - cap * .72, y1 - run - cap * .72), z + rise + crown))
        ring = lambda r, h: [(r[0], r[1], h), (r[2], r[1], h), (r[2], r[3], h), (r[0], r[3], h)]
        for k, ((a, za), (b, zb)) in enumerate(zip(rings, rings[1:])):
            low, high = ring(a, za), ring(b, zb)
            for i in range(4):
                j = (i + 1) % 4
                self.poly([low[i], low[j], high[j], high[i]], SLATE if k < 2 else 0x59636a, 'slate' if k < 2 else 'copper')
                self.beam(low[i], high[i], .10, LEAD, 'copper', 6)
        top, h = rings[-1]
        self.poly(ring(top, h), 0x59636a, 'copper')
        # Curb with its roll, gutter and lattice of iron on top.
        c, h = rings[2]
        for a, b in zip(ring(c, h), ring(c, h)[1:] + ring(c, h)[:1]):
            self.beam(a, b, .15, LEAD, 'copper', 8)
        e, h0 = rings[0]
        self.group = 'detail'
        for a, b in zip(ring(e, h0), ring(e, h0)[1:] + ring(e, h0)[:1]):
            self.tube([(a[0], a[1], a[2] + .02), (b[0], b[1], b[2] + .02)], .10, LEAD, 'copper', 8)
        if cresting:
            corners = ring(c, h)
            for a, b in zip(corners, corners[1:] + corners[:1]):
                length = hypot(b[0] - a[0], b[1] - a[1])
                n = max(2, round(length / .42))
                self.beam((a[0], a[1], h + .30), (b[0], b[1], h + .30), .022, IRON, 'metal')
                for k in range(n + 1):
                    q = k / n
                    x, y = a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q
                    self.beam((x, y, h + .10), (x, y, h + (.62 if k % 2 else .46)), .020, IRON, 'metal', 4, .006)

    def chimney(self, x, y, z0, z1, w=1.5, d=1.0):
        self.group = 'shell'
        self.box(x, y, z0, w, d, z1 - z0, RED, 'brick', .03)
        for z, g, h in ((z1 - 1.5, .10, .16), (z1 - .42, .16, .14), (z1 - .28, .26, .16), (z1 - .12, .36, .14)):
            self.box(x, y, z, w + g, d + g, h, self.trim, 'stone', .02)
        for m in (-1, 1):
            self.lathe(x + m * w * .24, y, z1, [(.17, 0), (.15, .10), (.13, .62), (.17, .66), (.17, .74), (.11, .74), (.10, .30)], 0x8f4a35, 'brick', 14)

    # -- Inside ---------------------------------------------------------------
    def dado(self, length, z, gaps, ends, start=T + .06):
        """Wainscot, chair rail, skirting and cornice on the room face of a wall."""
        self.group = 'inside'
        room = CEIL1 if z < 3 else CEIL2
        a, b = ends[0], length - ends[1]
        middle, run = (a + b) / 2, b - a + .10
        spans, x = [], a
        for g0, g1 in sorted(gaps):
            if g0 - x > .12:
                spans.append((x, g0))
            x = max(x, g1)
        if b - x > .12:
            spans.append((x, b))
        self.wainscot(spans, start, z)
        self.box(middle, start + .05, room - 1.02, run, .10, .07, GILT if z > 3 else CREAM, 'in-brass' if z > 3 else 'in-plaster')
        self.box(middle, start + .09, room - .22, run, .18, .10, CREAM, 'in-plaster')
        self.box(middle, start + .14, room - .12, run, .28, .14, CREAM, 'in-plaster')

    def wainscot(self, spans, start, z, s=1):
        """Panelled oak dado on the face at y=start; s=-1 for the face that looks the other way."""
        for p, q in spans:
            m, w = (p + q) / 2, q - p
            self.box(m, start + s * .03, z, w, .06, 1.16, WALNUT, 'in-plank')
            self.box(m, start + s * .055, z + 1.16, w, .11, .07, 0x5d3d29, 'in-plank')
            self.box(m, start + s * .06, z, w, .12, .20, 0x3e281b, 'in-plank')
            n = max(1, round(w / .82))
            for k in range(n):      # Raised panels.
                self.box(p + (k + .5) * w / n, start + s * .068, z + .32, w / n - .16, .024, .70, 0x5d3d29, 'in-plank')

    def rail(self, a, b, z, n=None):
        """Turned oak balustrade between two points at floor height z."""
        self.group = 'inside'
        length = hypot(b[0] - a[0], b[1] - a[1])
        n = n or max(2, round(length / .19))
        mid, turn = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), 0 if abs(b[0] - a[0]) > abs(b[1] - a[1]) else pi / 2
        self.box(*mid, z, length, .16, .10, WALNUT, 'in-plank', 0, turn)
        self.rbox(*mid, z + .98, length, .13, .085, 0x6b452d, 'in-plank', .03, turn)
        for k in range(n):
            q = (k + .5) / n
            self.lathe(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, z + .10, [(.030, 0), (.018, .13), (.037, .32), (.016, .60), (.026, .74), (.026, .88)], CREAM, 'in-plaster', 6)

    def newel(self, x, y, z, h=1.30, lit=True):
        self.group = 'inside'
        self.box(x, y, z, .26, .26, h - .16, WALNUT, 'in-plank', .02)
        self.box(x, y, z, .32, .32, .24, 0x3e281b, 'in-plank', .02)
        self.box(x, y, z + h - .16, .34, .34, .07, 0x6b452d, 'in-plank', .02)
        if lit:
            self.lathe(x, y, z + h - .09, [(.09, 0), (.05, .06), (.03, .30), (.05, .34)], GILT, 'in-brass', 12)
            self.ball(x, y, z + h + .40, .15, 0xffe0ae, 'in-glow', 1)

    def flight(self, x, w, y0, y1, z0, z1, n=20):
        """Closed-string stair rising from y0 to y1 with a pinned runner."""
        self.group = 'inside'
        dy, dz, s = (y1 - y0) / n, (z1 - z0) / n, 1 if y1 > y0 else -1
        for k in range(n):
            y, z = y0 + dy * (k + .5), z0 + dz * (k + 1)
            self.box(x, y, z - .045, w, abs(dy) + .04, .045, FLOOR, 'in-plank')
            self.box(x, y - dy / 2 + s * .012, z - dz, w, .024, dz - .045, CREAM, 'in-plaster')
            self.box(x, y, z, w * .58, abs(dy) + .04, .012, CARPET, 'in-cloth')
            self.box(x, y - dy / 2 - s * .012, z - dz + .012, w * .58, .014, dz, CARPET, 'in-cloth')
            self.box(x, y - dy / 2 + s * .02, z + .012, w * .62, .016, .016, GILT, 'in-brass')
        # Soffit and strings.
        run, rise = y1 - y0, z1 - z0
        soffit = [(x - w / 2, y0, z0 - .10), (x + w / 2, y0, z0 - .10), (x + w / 2, y1, z1 - .30), (x - w / 2, y1, z1 - .30)]
        self.poly(soffit if s < 0 else soffit[::-1], CREAM, 'in-plaster', True)
        for m in (-1, 1):
            px = x + m * w / 2
            prof = [(y0, z0 - .12), (y1, z1 - .34), (y1, z1 + .10), (y0, z0 + .26)]
            if s < 0:
                prof = prof[::-1]
            self.plate(prof, [], (px + .035, 0, 0), (0, 1, 0), (0, 0, 1), .07, WALNUT, 'in-plank')
            self.beam((px, y0, z0 + 1.02), (px, y1, z1 + .98), .055, 0x6b452d, 'in-plank', 8)
            count = round(abs(run) / .19)
            for k in range(count):
                q = (k + .5) / count
                self.lathe(px, y0 + run * q, z0 + rise * q + .16, [(.030, 0), (.018, .11), (.037, .30), (.016, .56), (.026, .70), (.026, .84)], CREAM, 'in-plaster', 6)

    def pillar(self, x, y, z, h):
        """Slender cast-iron column of the office floors, painted and gilded."""
        self.group = 'inside'
        self.box(x, y, z, .52, .52, .22, WALNUT, 'in-plank', .02)
        self.lathe(x, y, z + .22, [(.22, 0), (.23, .06), (.18, .12), (.20, .20), (.155, .26), (.150, h * .5), (.135, h - .92), (.17, h - .88), (.14, h - .82), (.16, h - .70), (.27, h - .42)], 0x55655c, 'in-enamel', 16)
        self.lathe(x, y, z + .22, [(.158, h * .30), (.170, h * .30 + .03), (.158, h * .30 + .06)], GILT, 'in-brass', 16)
        self.lathe(x, y, z + h - .70, [(.175, 0), (.185, .03), (.175, .06)], GILT, 'in-brass', 16)
        self.box(x, y, z + h - .20, .66, .66, .20, CREAM, 'in-plaster', .02)

    def arcade(self, x0, y0, x1, y1, z, top, holes, thick=.5, cap=True, tint=PLASTER, dado=True, back=None):
        """Interior wall with moulded arches, finished on both faces; `back` is the paint of the far one."""
        length = hypot(x1 - x0, y1 - y0)

        def build(_):
            self.group = 'inside'
            for k, paint in enumerate((tint, back) if back else (tint,)):
                deep = thick / 2 if back else thick
                self.plate([(0, z), (length, z), (length, top), (0, top)], [arch(o['x'], z, o['w'], o['h'], 14, o.get('rise')) for o in holes], (0, k * deep, 0), (1, 0, 0), (0, 0, 1), deep, paint, 'in-plaster')
            for o in holes:
                rise = o['w'] / 2 if o.get('rise') is None else o['rise']
                for y in (-.05, thick + .05):
                    n = (1, 0, 0) if y < 0 else (-1, 0, 0)
                    ring = lambda g, drop=0: [((a if y < 0 else -a), b) for a, b in arch(o['x'], z - drop, o['w'] + 2 * g, o['h'] + g + drop, 14, rise + (g if rise else 0))]
                    outer, inner = ring(.20), ring(0, .4)
                    if y > 0:
                        outer, inner = outer[::-1], inner[::-1]
                    self.plate(outer, [inner], (0, y, 0), n, (0, 0, 1), .05, CREAM, 'in-plaster')
                    if rise:
                        self.box(o['x'], y, z + o['h'] - .08, .26, .12, .44, CREAM, 'in-plaster', .02)
                        for m in (-1, 1):
                            self.box(o['x'] + m * (o['w'] / 2 + .10), y, z + o['h'] - rise - .10, .34, .14, .16, CREAM, 'in-plaster', .02)
            spans, x = [], .02
            for o in sorted(holes, key=lambda o: o['x']):
                if o['x'] - o['w'] / 2 - .22 - x > .15:
                    spans.append((x, o['x'] - o['w'] / 2 - .22))
                x = o['x'] + o['w'] / 2 + .22
            if length - x > .15:
                spans.append((x, length))
            if dado:
                self.wainscot(spans, 0, z, -1)
                self.wainscot(spans, thick, z)
            if cap:
                for y in (-.07, thick + .07):
                    self.box(length / 2, y, top - .20, length, .16, .20, CREAM, 'in-plaster')
        self.side(x0, y0, x1, y1, build)

    def ceiling(self, x0, x1, y0, y1, z, nx, ny, hole=None, field=0xd3cbb4):
        """Plaster ceiling with boxed beams in both directions and gilt fillets."""
        self.group = 'inside'
        outer = [(x0, -y1), (x1, -y1), (x1, -y0), (x0, -y0)]
        self.plate(outer, [hole] if hole else [], (0, 0, z), (1, 0, 0), (0, -1, 0), .06, field, 'in-plaster')
        for k in range(nx + 1):
            x = x0 + (x1 - x0) * k / nx
            cuts = [(y0, -3.7), (3.7, y1)] if hole and abs(x) < 3.6 else [(y0, y1)]
            for a, b in cuts:
                self.box(x, (a + b) / 2, z - .26, .30, b - a, .26, CREAM, 'in-plaster')
                self.box(x, (a + b) / 2, z - .285, .12, b - a, .03, GILT, 'in-brass')
        for k in range(ny + 1):
            y = y0 + (y1 - y0) * k / ny
            cuts = [(x0, -3.7), (3.7, x1)] if hole and abs(y) < 3.6 else [(x0, x1)]
            for a, b in cuts:
                self.box((a + b) / 2, y, z - .20, b - a, .24, .20, CREAM, 'in-plaster')

    # -- Furnishing -----------------------------------------------------------
    def chandelier(self, x, y, top, drop, r, n=8, tiers=1):
        """Brass ring of glass globes on a chain."""
        self.group = 'inside'
        z = top - drop
        self.lathe(x, y, top - .12, [(.06, 0), (.20, .05), (.22, .12)], GILT, 'in-brass', 14)
        self.beam((x, y, z + .2), (x, y, top - .1), .022, GILT, 'in-brass', 6)
        self.lathe(x, y, z - .34, [(0, 0), (.05, .03), (.09, .12), (.05, .20), (.12, .30), (.16, .36), (.07, .46), (.04, .62), (.07, .70), (.03, .78)], GILT, 'in-brass', 14)
        for t in range(tiers):
            rr, zz, m = r * (1 - .42 * t), z + .55 * t, max(4, n - 2 * t)
            self.tube([(x + rr * .62 * cos(k * pi / 14), y + rr * .62 * sin(k * pi / 14), zz) for k in range(28)], .018, GILT, 'in-brass', 6, True)
            for k in range(m):
                a = 2 * pi * (k + .5 * t) / m
                c, q = cos(a), sin(a)
                self.tube([(x + rr * g * c, y + rr * g * q, zz + h) for g, h in ((.06, .0), (.34, -.15), (.70, -.13), (.96, .02), (1, .12))], .016, GILT, 'in-brass', 6)
                self.lathe(x + rr * c, y + rr * q, zz + .12, [(.03, 0), (.075, .02), (.07, .05), (.05, .06)], GILT, 'in-brass', 10)
                self.ball(x + rr * c, y + rr * q, zz + .26, .105, 0xffe3b4, 'in-glow', 1)

    def frame_(self, x, y, z, w, h, turn, tint=GILT, mat=0xe6dcc4):
        """Moulded frame on a wall; its picture is lettering from web/akarenga.js."""
        keep = self.frame
        self.frame = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
        self.group = 'inside'
        kind = 'in-brass' if tint == GILT else 'in-plank'
        for g, out, d in ((.13, .02, .05), (.09, -.01, .03), (.045, .0, .055)):
            o, i = rect(0, -h / 2 - g, w + 2 * g, h + 2 * g), rect(0, -h / 2 - g + .05, w + 2 * g - .1, h + 2 * g - .1)
            self.plate(o, [i], (0, -d - out, 0), (1, 0, 0), (0, 0, 1), d + .02, tint, kind)
        self.box(0, .0, -h / 2 - .06, w + .12, .03, h + .12, mat, 'in-cloth')
        self.frame = keep

    def vitrine(self, x, y, z, w, d, turn, rng, style):
        """Oak table case with a glass lid and something worth looking at inside."""
        keep = self.frame
        self.frame = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
        self.group = 'inside'
        self.rbox(0, 0, .10, w - .10, d - .10, .72, WALNUT, 'in-plank', .012)
        self.box(0, 0, 0, w - .02, d - .02, .10, 0x3e281b, 'in-plank', .01)
        n = max(2, round(w / .7))
        for k in range(n):
            for m in (-1, 1):
                self.box(-w / 2 + (k + .5) * w / n, m * (d / 2 - .045), .20, w / n - .14, .02, .52, 0x5d3d29, 'in-plank', .008)
        self.rbox(0, 0, .82, w, d, .06, 0x5d3d29, 'in-plank', .015)
        self.box(0, 0, .88, w - .08, d - .08, .012, 0xd9d2c0, 'in-cloth')
        for a in (-1, 1):
            for b in (-1, 1):
                self.box(a * (w / 2 - .02), b * (d / 2 - .02), .88, .022, .022, .40, GILT, 'in-brass')
            self.box(0, a * (d / 2 - .02), 1.27, w, .022, .022, GILT, 'in-brass')
            self.box(a * (w / 2 - .02), 0, 1.27, .022, d, .022, GILT, 'in-brass')
        self.box(0, 0, .892, w - .05, d - .05, .385, 0xffffff, 'in-pane')
        x0 = -w / 2 + .28
        while x0 < w / 2 - .22:
            if style == 'paper':
                a = rng.uniform(-.12, .12)
                self.box(x0, .02, .895, .30, .40, .012, 0xe7d9b4, 'in-cloth', 0, a)
                for k in range(7):
                    self.box(x0 - .09 + k * .03, .02, .908, .006, rng.uniform(.18, .32), .001, 0x2b231c, 'in-cloth', 0, a)
                self.box(x0 + .08, -.12, .908, .035, .035, .002, 0xb23a2b, 'in-cloth', 0, a)
                x0 += .46
            elif style == 'brick':      # Pressed bricks from Shiroishi and Toyohira.
                self.rbox(x0, 0, .895, .225, .11, .06, rng.choice((0xa55138, 0x91442f, 0xb0603f)), 'in-brick', .006, rng.uniform(-.5, .5))
                if rng.random() < .6:
                    self.rbox(x0 + .02, .02, .955, .225, .11, .06, 0x9c4a38, 'in-brick', .006, rng.uniform(-.5, .5))
                x0 += .40
            else:                       # Brass survey instruments and jars.
                if rng.random() < .5:
                    self.lathe(x0, 0, .895, [(.10, 0), (.10, .02), (.03, .04), (.025, .12), (.07, .14), (.07, .16), (.0, .17)], GILT, 'in-brass', 18)
                    self.beam((x0 - .13, 0, 1.10), (x0 + .13, .02, 1.13), .042, GILT, 'in-brass', 12)
                    self.lathe(x0, 0, 1.05, [(.02, 0), (.02, .06)], GILT, 'in-brass', 8)
                else:
                    self.lathe(x0, 0, .895, [(.05, 0), (.095, .05), (.11, .13), (.07, .20), (.045, .23), (.055, .26)], rng.choice((0x4d6d6a, 0x8b5a3c, 0xdad3c2)), 'in-enamel', 20)
                x0 += .42
        self.frame = keep

    def desk(self, x, y, z, turn):
        """Pedestal desk of the commissioner with leather top, lamp and chair."""
        keep = self.frame
        self.frame = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
        self.group = 'inside'
        for m in (-1, 1):
            self.rbox(m * .78, 0, .06, .52, .90, .66, WALNUT, 'in-plank', .012)
            self.box(m * .78, 0, 0, .56, .94, .07, 0x3e281b, 'in-plank')
            for k in range(3):
                self.rbox(m * .78, .46, .10 + k * .205, .44, .02, .18, 0x5d3d29, 'in-plank', .006)
                self.lathe(m * .78, .485, .19 + k * .205 - .01, [(.0, 0), (.018, .006), (.018, .014), (0, .02)], GILT, 'in-brass', 8)
            self.rbox(m * .78, -.46, .12, .40, .02, .54, 0x5d3d29, 'in-plank', .008)
        self.box(0, -.40, .22, 1.06, .03, .50, WALNUT, 'in-plank')
        self.rbox(0, 0, .72, 2.20, 1.04, .06, 0x5d3d29, 'in-plank', .02, 0, (0, 0), 2)
        self.box(0, .02, .781, 1.86, .80, .004, 0x2f4a3b, 'in-cloth')
        self.lathe(-.72, -.18, .785, [(.10, 0), (.10, .02), (.02, .05), (.018, .34)], GILT, 'in-brass', 16)
        self.loft([[(-.72 + r * cos(k * pi / 10) * 1.7, -.18 + r * sin(k * pi / 10), .785 + h) for k in range(20)] for r, h in ((.03, .44), (.08, .42), (.10, .36), (.11, .30))], 0x2f7a55, 'in-glow', False)
        self.rbox(.30, .02, .785, .42, .30, .05, 0x7d1f2b, 'in-cloth', .01, .12)
        self.box(-.12, .10, .785, .30, .42, .006, 0xeee6d2, 'in-cloth', 0, -.08)
        # Buttoned chair behind it.
        self.lathe(0, .92, 0, [(.30, 0), (.30, .04), (.04, .09), (.035, .36), (.20, .40)], WALNUT, 'in-plank', 14)
        self.rbox(0, .92, .40, .60, .58, .14, 0x6c2a22, 'in-cloth', .05, 0, (0, 0), 3)
        self.rbox(0, 1.20, .50, .60, .13, .74, 0x6c2a22, 'in-cloth', .05, 0, (0, 0), 3)
        for m in (-1, 1):
            self.rbox(m * .32, .94, .52, .10, .54, .20, 0x6c2a22, 'in-cloth', .04, 0, (0, 0), 3)
            for k in range(3):
                self.ball(m * .15, 1.133, .72 + k * .18, .013, 0x4e1c17, 'in-cloth', 1)
        self.frame = keep

    def table(self, x, y, z, w, d, turn=0):
        """Library table with green-shaded lamps and six chairs."""
        keep = self.frame
        self.frame = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
        self.group = 'inside'
        self.rbox(0, 0, .70, w, d, .05, 0x6b452d, 'in-plank', .015, 0, (0, 0), 2)
        self.box(0, 0, .60, w - .16, d - .16, .10, WALNUT, 'in-plank')
        for a in (-1, 1):
            for b in (-1, 1):
                self.lathe(a * (w / 2 - .10), b * (d / 2 - .10), 0, [(.025, 0), (.032, .04), (.022, .10), (.040, .30), (.045, .46), (.030, .52), (.048, .56), (.048, .66)], WALNUT, 'in-plank', 10)
        for k in range(2):
            lx = (k - .5) * w * .5
            self.lathe(lx, 0, .75, [(.08, 0), (.08, .015), (.015, .04), (.013, .30)], GILT, 'in-brass', 12)
            self.loft([[(lx + r * cos(q * pi / 8) * 1.7, r * sin(q * pi / 8), .75 + h) for q in range(16)] for r, h in ((.02, .40), (.065, .38), (.085, .32), (.095, .26))], 0x2f7a55, 'in-glow', False)
        for k in range(3):
            for m in (-1, 1):
                self.chair((k - 1) * w * .31, m * (d / 2 + .28), 0, 0 if m > 0 else pi)
        self.frame = keep

    def chair(self, x, y, z, turn):
        keep = self.frame
        self.frame = keep @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, 'Z')
        self.rbox(0, 0, .42, .44, .42, .05, 0x6c2a22, 'in-cloth', .018, 0, (0, 0), 2)
        self.box(0, 0, .39, .44, .42, .035, WALNUT, 'in-plank')
        for a in (-1, 1):
            self.beam((a * .19, -.18, 0), (a * .19, -.18, .40), .036, WALNUT, 'in-plank', 8, .04)
            self.tube([(a * .19, .24, 0), (a * .19, .19, .42), (a * .19, .21, .68), (a * .18, .27, .94)], .019, WALNUT, 'in-plank', 8)
        for h in (.60, .76, .90):
            self.box(0, .20 + (h - .6) * .19, h, .36, .018, .07, 0x6b452d, 'in-plank', .006)
        self.frame = keep


def furnish(f):
    """1F north: a hundred years of the building. 1F south: reading room.
    2F north: the commissioner's office. 2F south: documents and survey."""
    rng = random.Random(1888)
    f.group = 'inside'
    # Enclosed cupboard below the central flight.
    for m in (-1, 1):
        x = m * 1.64
        ring = [(-4.72, F1), (1.5, F1), (1.5, MID - .32), (-4.72, F1 + .02)]
        f.plate(ring, [], (x + .02, 0, 0), (0, 1, 0), (0, 0, 1), .05, WALNUT, 'in-plank')
        for k in range(4):
            y0 = -2.4 + k * .98
            low, high = F1 + .16, F1 + (y0 + 4.72) / 6.22 * 2.83 - .26
            if high > low + .1:
                rise = .86 / 6.22 * 2.83
                f.plate([(y0, low), (y0 + .86, low), (y0 + .86, high + rise), (y0, high)], [], (m * 1.70 + .012, 0, 0), (0, 1, 0), (0, 0, 1), .025, 0x5d3d29, 'in-plank')
    f.box(0, 1.47, F1, 3.30, .06, MID - .34 - F1, WALNUT, 'in-plank')
    for s in (-1, 1):
        f.box(s * .8, 1.51, F1 + .2, 1.3, .03, 2.2, 0x5d3d29, 'in-plank')
    # Runner through the hall and up the bridge.
    f.box(0, -11.6, F1, 2.6, 12.6, .012, CARPET, 'in-cloth')
    f.box(0, 11.0, F1, 2.6, 12.6, .012, CARPET, 'in-cloth')
    for m in (-1, 1):
        for y, l in ((-11.6, 12.6), (11.0, 12.6)):
            f.box(m * 1.22, y, F1 + .003, .06, l, .012, GILT, 'in-cloth')
    f.box(0, -11.2, F2, 6.4, 10.4, .014, 0x32493f, 'in-cloth')
    f.box(0, -11.2, F2 + .003, 5.9, 9.9, .014, 0x7a2530, 'in-cloth')
    f.box(0, -11.2, F2 + .006, 5.5, 9.5, .014, 0x32493f, 'in-cloth')
    # Lights.
    f.chandelier(0, 0, CEIL2 + 3.1, 4.6, 1.55, 14, 2)
    f.chandelier(0, 11.0, CEIL2 - .2, 4.9, 1.05, 10)
    for y in (-15.3, -10.6):
        f.chandelier(0, y, F2 - .56, .95, .52, 6)
    for y in (-14.4, -9.0):
        f.chandelier(0, y, CEIL2 - .2, 2.2, .85, 8)
    # Table cases and the plinth for the 1:50 model.
    for y, style in ((-10.2, 'brick'), (-4.0, 'paper'), (4.0, 'tools'), (10.2, 'paper')):
        f.vitrine(15.5, y, F1, 2.3, .95, pi / 2, rng, style)
        f.vitrine(-15.5, y, F2, 2.3, .95, pi / 2, rng, 'tools' if style == 'brick' else 'paper')
    for y in (-2.9, 2.9):
        f.vitrine(-9.2, y, F2, 2.3, .95, pi / 2, rng, 'paper')
    # Long carpets down the galleries.
    for z, s, tint in ((F1, 1, 0x3c4a39), (F1, -1, 0x5a2a26), (F2, 1, 0x5a2a26), (F2, -1, 0x2f4458)):
        for w, l, c, up in ((3.4, 21.6, tint, 0), (3.0, 21.2, 0xb79a62, .003), (2.88, 21.08, tint, .006)):
            f.box(s * 14.0 if z == F2 and s > 0 or z == F1 and s < 0 else s * 13.4, 0, z, w, l, .014 + up, c, 'in-cloth')
    f.group = 'inside'
    f.rbox(22.4, 0, F1, 1.9, 2.6, .80, WALNUT, 'in-plank', .02)
    f.box(22.4, 0, F1 + .80, 1.8, 2.5, .03, 0x54683f, 'in-cloth')
    f.box(22.4, 0, F1 + .83, 1.78, 2.48, .98, 0xffffff, 'in-pane')
    for a in (-1, 1):
        for b in (-1, 1):
            f.box(22.4 + a * .89, b * 1.24, F1 + .80, .024, .024, 1.02, GILT, 'in-brass')
        f.box(22.4, a * 1.24, F1 + 1.80, 1.80, .024, .024, GILT, 'in-brass')
        f.box(22.4 + a * .89, 0, F1 + 1.80, .024, 2.5, .024, GILT, 'in-brass')
    # Commissioner's office round the northern bay.
    f.group = 'inside'
    f.box(22.6, 0, F2, 8.0, 7.6, .014, 0x23304a, 'in-cloth')
    f.box(22.6, 0, F2 + .003, 7.4, 7.0, .014, GILT, 'in-cloth')
    f.box(22.6, 0, F2 + .006, 7.2, 6.8, .014, 0x2c3c5c, 'in-cloth')
    f.desk(25.0, 0, F2, -pi / 2)
    # Pictures between the windows of the pavilion ends; web/akarenga.js paints them.
    for s in (-1, 1):
        for z in (F1, F2):
            for m in (-1, 1):
                f.frame_(s * 18.27, m * 13.62, z + 2.55, 1.2, .82, s * pi / 2)


def akarenga():
    f = Hall()
    low = dict(w=1.30, h=3.05, head=.20, panes=(2, 4), band=.15, z=1.55)
    high = dict(w=1.30, h=3.15, head=.26, panes=(2, 4), band=.17, z=7.75)
    pair = [low, high]

    # Walls. Windows sit on regular bays; both gables of each front have their own.
    ring = list(edges())
    for k, ((x0, y0), (x1, y1), turn) in enumerate(ring):
        f.inset = tuple(.4 if t > 0 else 0 for t in (ring[k - 1][2], turn))
        length, mid = hypot(x1 - x0, y1 - y0), ((x0 + x1) / 2, (y0 + y1) / 2)
        portal = abs(mid[0]) < .1
        holes, top = [], None
        if portal:
            holes = [dict(x=6, z=F1, w=4.6, h=5.35, head='round', style='void', band=.42, sill=0)]
            holes += [dict(x=6 + m * 4.35, z=1.55, w=1.05, h=3.05, head=.18, panes=(2, 4), band=.15) for m in (-1, 1)]
            holes += [dict(x=6 + m * 3.1, z=7.65, w=1.75, h=3.45, head='round', panes=(2, 4), band=.22) for m in (-1, 0, 1)]
            top = [(12, H), (12, H + .02), (6, H + 3.5), (0, H + .02), (0, H)]
        elif length > 9:
            n = 3 if length < 10.5 else 4
            xs = [(k + .5) * (length - 1.6) / n + .8 for k in range(n)]
            holes = [{**row, 'x': x} for x in xs for row in pair]
        elif length > 7.5:
            holes = [{**row, 'x': x} for x in (1.75, 4, 6.25) for row in pair]
        elif length > 5:
            holes = [{**row, 'x': length / 2 + .1, 'w': 1.15} for row in pair]
        room = 0 if abs(mid[0]) <= 6.1 else (1 if abs(mid[0]) < 17.4 else 2) * (1 if mid[0] > 0 else -1)
        f.lining = ({0: PLASTER, 1: SAGE, 2: BLUE, -1: OCHRE, -2: ROSE_WALL}[room], 'in-plaster')
        f.curtain = {0: CARPET, 1: 0x7a5a2c, 2: 0x2c3c5c, -1: 0x2f5143, -2: 0x7d1f2b}[room]
        f.wall(x0, y0, x1, y1, 0, H, holes, RED, 'brick', top)

        # At an inner corner of the plan the room runs on to the next partition.
        ends = tuple(.75 if t > 0 else -.08 for t in (ring[k - 1][2], turn))

        def dress(length, holes=holes, ends=ends):
            f.group = 'shell'
            # Brick corbels over the ground-floor heads and a sunk panel under each upper sill.
            for o in holes:
                if o['z'] > 7 and o.get('style') != 'void':
                    f.box(o['x'], -.03, 6.92, o['w'] + .2, .10, .52, BRICK_DARK, 'brick', .01)
            gaps0 = [(o['x'] - o['w'] / 2 - .02, o['x'] + o['w'] / 2 + .02) for o in holes if o.get('style') == 'void']
            f.dado(length, F1, gaps0, ends)
            f.dado(length, F2, [], ends)
        f.side(x0, y0, x1, y1, dress)
    for (x0, y0), (x1, y1), turn in edges():
        d0 = ((x1 - x0) / hypot(x1 - x0, y1 - y0), (y1 - y0) / hypot(x1 - x0, y1 - y0))
        inward = (-d0[1], d0[0])
        if turn > 0:
            f.quoins(x1, y1, -d0[0] + inward[0], -d0[1] + inward[1], .95, H - .9, .60)
        else:       # Fill the square where two walls meet at an inner corner.
            cx, cy = x1 + (d0[0] + inward[0]) * T / 2, y1 + (d0[1] + inward[1]) * T / 2
            f.group = 'shell'
            f.box(cx, cy, 0, T, T, H, RED, 'brick')
            f.group = 'inside'
            f.box(cx, cy, 0, T + .12, T + .12, H - .4, PLASTER, 'in-plaster')
            for z in (F1, F2):
                f.box(cx, cy, z, T + .24, T + .24, 1.20, WALNUT, 'in-plank')
    side = lambda x, y: abs(x) > .1 or abs(y) < 17
    f.band(0, [(.62, .16), (.30, .12)], 0x9d9486, only=side)
    f.band(.92, [(.14, .20)], only=side)
    for m in (-1, 1):       # The base stops at each side of the portals.
        for s in (-1, 1):
            f.group = 'shell'
            f.box(s * 4.32, m * 18.28, 0, 3.36, .20, .92, 0x9d9486, 'stone')
            f.box(s * 4.32, m * 18.30, .92, 3.36, .24, .14, TRIM, 'stone')
    f.band(5.98, [(.16, .10), (.26, .18), (.10, .24)])
    f.band(H - 1.05, [(.20, .10), (.26, .20), (.16, .34), (.28, .48), (.15, .58)])
    for (x0, y0), (x1, y1), turn in edges():        # Brackets below the cornice.
        def brackets(length):
            f.group = 'detail'
            n = max(2, round(length / .62))
            for k in range(n):
                f.box((k + .5) * length / n, -.20, H - .85, .20, .40, .36, TRIM, 'stone')
        f.side(x0, y0, x1, y1, brackets)
    # A lit line of 2091 rests on the string course and under the cornice.
    f.band(6.52, [(.05, .20)], IRON, 'metal')
    f.band(6.57, [(.05, .17)], CYAN, 'neon')

    # Roofs: wings, end pavilions with their bays, and the pedimented middle.
    for s in (-1, 1):
        a, b = sorted((s * 5.0, s * 19.0))
        f.mansard(a, b, -12.5, 12.5, H, 3.5, 1.2, 1.0)
        a, b = sorted((s * 17.5, s * 27.5))
        f.mansard(a, b, -15.25, 15.25, H, 5.0, 1.5, 1.2)
        a, b = sorted((s * 24.0, s * 30.5))
        f.mansard(a, b, -4, 4, H, 3.6, 1.1, .8)
        for m in (-1, 1):
            t = 0 if m < 0 else pi
            for x in (9.2, 14.2):
                f.dormer(s * x, m * 12.45, H + .35, 1.25, 1.9, t)
            for x in (20.1, 24.9):
                f.dormer(s * x, m * 15.2, H + .45, 1.45, 2.35, t)
            f.dormer(s * 27.45, m * 9.6, H + .45, 1.45, 2.35, s * pi / 2)
            f.chimney(s * 18.4, m * 8.2, H + 1, 22.6)
            f.chimney(s * 22.5, m * 3.0, H + 4, 23.6, 1.0, 1.7)
        f.dormer(s * 30.45, 0, H + .4, 1.6, 2.3, s * pi / 2)
    f.gable(-6, 6, -18.2, 18.2, H + .02, 3.5, SLATE, .35, 'slate')
    for m in (-1, 1):
        def pediment(_):
            f.group = 'shell'
            for s in (-1, 1):       # Raking cornice.
                for g, o, h in ((-.05, .34, .30), (.16, .50, .20)):
                    f.beam((6 + s * 6.5, -o / 2, H - .25 + g), (6, -o / 2, H + 3.52 + g), h * .72, TRIM, 'stone')
            f.plate(star(6, H + 1.35, .92), [], (0, -.16, 0), (1, 0, 0), (0, 0, 1), .20, 0xa3271f, 'enamel')
            f.contour([*star(6, H + 1.35, 1.10), star(6, H + 1.35, 1.10)[0]], -.10, ROSE, .035)
            # Balcony on consoles over the door.
            f.box(6, -.62, 6.30, 7.4, 1.30, .24, TRIM, 'stone', .03)
            f.box(6, -.66, 6.54, 7.6, 1.44, .10, TRIM, 'stone', .02)
            f.box(6, -1.28, 7.40, 7.5, .20, .14, TRIM, 'stone', .02)
            for x in (2.35, 9.65):
                f.box(x, -1.24, 6.64, .34, .34, .98, TRIM, 'stone', .03)
                f.box(x, -.62, 7.40, .18, 1.1, .14, TRIM, 'stone', .02)
            for x in (3.05, 5.0, 7.0, 8.95):
                f.plate([(0, 0), (1.05, .62), (1.05, .80), (0, .80)], [], (x + .16, 0, 5.52), (0, -1, 0), (0, 0, 1), .32, TRIM, 'stone', .02)
            # Clustered piers beside the arch.
            for s in (-1, 1):
                f.box(6 + s * 2.82, -.20, 0, .50, .44, 3.10, TRIM, 'stone', .03)
                f.box(6 + s * 2.82, -.24, 3.10, .66, .56, .26, TRIM, 'stone', .03)
                f.box(6 + s * 2.82, -.24, 0, .66, .56, .42, 0x9d9486, 'stone', .03)
            f.group = 'detail'
            for k in range(24):
                x = 2.62 + k * 6.76 / 23
                f.lathe(x, -1.28, 6.64, [(.07, 0), (.045, .08), (.095, .30), (.04, .56), (.07, .76)], TRIM, 'stone', 8)
            for s in (-1, 1):       # Lanterns.
                x = 6 + s * 3.45
                f.beam((x, 0, 3.75), (x, -.72, 3.75), .035, IRON, 'metal')
                f.tube([(x, 0, 3.25), (x, -.30, 3.35), (x, -.60, 3.70)], .022, IRON, 'metal', 6)
                f.box(x, -.72, 3.02, .30, .30, .52, LAMP, 'glow', .02)
                f.lathe(x, -.72, 3.54, [(.27, 0), (.06, .20), (.04, .30), (0, .34)], IRON, 'metal', 4, False, pi / 4)
                f.box(x, -.72, 2.96, .36, .36, .06, IRON, 'metal')
            # Fanlight over the open doors.
            f.group = 'shell'
            ring = arch(6, 3.13, 4.6, 2.30, 16)
            f.plate(ring, [arch(6, 3.13, 4.34, 2.17, 16)], (0, .30, 0), (1, 0, 0), (0, 0, 1), .14, 0x4a2f22, 'plank')
            f.plate(arch(6, 3.13, 4.4, 2.2, 16), [], (0, .36, 0), (1, 0, 0), (0, 0, 1), .02, 0xf1cf94, 'pane')
            f.box(6, .38, 3.05, 4.6, .16, .16, 0x4a2f22, 'plank')
            for k in range(1, 6):
                a = pi * k / 6
                f.beam((6 + .55 * cos(a), .37, 3.18 + .55 * sin(a)), (6 + 2.2 * cos(a), .37, 3.18 + 2.2 * sin(a)), .032, 0x4a2f22, 'plank')
            f.tube([(6 + .55 * cos(pi * k / 12), .37, 3.18 + .55 * sin(pi * k / 12)) for k in range(13)], .032, 0x4a2f22, 'plank', 6)
            f.contour([(6 + 2.50 * cos(pi * k / 24), 3.13 + 2.50 * sin(pi * k / 24)) for k in range(25)], -.13, AMBER, .035)
            # Leaves folded back against the reveals.
            for s in (-1, 1):
                f.box(6 + s * 2.24, 1.25, F1, .09, 1.7, 2.92, 0x5b3a28, 'plank', .01)
                for q in range(3):
                    f.box(6 + s * 2.18, 1.25, F1 + .22 + q * .90, .05, 1.36, .72, 0x6b4630, 'plank', .01)
                f.beam((6 + s * 2.10, .62, 1.0), (6 + s * 2.10, .62, 1.5), .025, 0xb08d4f, 'brass', 8)
        (f.side(-6, -18.2, 6, -18.2, pediment) if m < 0 else f.side(6, 18.2, -6, 18.2, pediment))

    # Octagonal lantern. Brick drum, eight louvred windows, copper crown.
    a0 = 4.55                               # Centre to face; faces look along the axes.
    width, corner = 2 * a0 * .41421, a0 / cos(pi / 8)
    keep, f.lining, f.thick = f.lining, None, .5
    base = f.frame
    for k in range(8):
        f.frame = base @ Matrix.Rotation(k * pi / 4, 4, 'Z')
        holes = [dict(x=width / 2, z=19.9, w=1.75, h=4.3, head='round', panes=(3, 5), band=.24, style='leaded')]
        f.wall(-width / 2, -a0, width / 2, -a0, H + .5, 25.2 - H - .5, holes, RED, 'brick')
        f.group = 'shell'
        f.box(0, -a0 - .06, 18.62, width + .10, .20, .30, TRIM, 'stone', .02)
        f.box(0, -a0 - .03, 19.45, width - .35, .10, .30, BRICK_DARK, 'brick', .01)
        f.group = 'detail'
        for q in range(5):
            f.box((q - 2) * width / 5, -a0 - .16, 24.72, .22, .34, .34, TRIM, 'stone')
    f.frame, f.lining, f.thick = base, keep, T
    f.group = 'shell'
    for k in range(8):
        a = pi / 8 + k * pi / 4
        x, y = (corner - .02) * cos(a), (corner - .02) * sin(a)
        f.box(x, y, H + .5, .52, .52, 25.0 - H - .5, TRIM, 'stone', .04, a)
        f.lathe(x * 1.05, y * 1.05, 26.35, [(.24, 0), (.24, .5), (.32, .56), (.20, .70), (.28, 1.0), (.16, 1.28), (.03, 1.60), (0, 1.9)], TRIM, 'stone', 10)
    k8 = lambda r: r / cos(pi / 8)
    f.lathe(0, 0, 25.0, [(k8(a0 + .05), 0), (k8(a0 + .30), .12), (k8(a0 + .34), .34), (k8(a0 + .62), .48), (k8(a0 + .68), .80), (k8(a0 + .30), .92), (k8(a0 + .30), 1.35), (k8(a0 + .38), 1.36), (k8(a0 + .38), 1.46), (0, 1.5)], TRIM, 'stone', 8, False, pi / 8)
    f.halo(0, 0, 25.86, k8(a0 + .70), CYAN, 8, pi / 8, .10)
    crown = [(4.55, 0), (4.62, .16), (4.40, .42), (4.28, 1.05), (3.98, 1.95), (3.46, 2.95), (2.72, 3.90), (1.86, 4.62), (1.30, 4.95), (1.22, 5.05)]
    f.lathe(0, 0, 26.40, [(k8(r), z) for r, z in crown], COPPER, 'copper', 8, False, pi / 8)
    for k in range(8):
        a = pi / 8 + k * pi / 4
        f.tube([(k8(r) * cos(a), k8(r) * sin(a), 26.40 + z + .02) for r, z in crown[1:]], .10, 0x557a6c, 'copper', 8)
        # Lucarnes on every other slope.
        if k % 2 == 0:
            f.dormer(4.35 * cos(k * pi / 4 - pi / 2), 4.35 * sin(k * pi / 4 - pi / 2), 26.95, .85, 1.25, k * pi / 4, 1.6)
    f.lathe(0, 0, 31.40, [(1.55, 0), (1.60, .10), (1.25, .20), (1.05, .24), (1.05, 1.30), (1.35, 1.40), (1.42, 1.52), (.95, 1.95), (.38, 2.35), (.16, 2.60)], COPPER, 'copper', 8, False, pi / 8)
    for k in range(8):
        a = k * pi / 4
        f.box(.99 * cos(a), .99 * sin(a), 31.74, .10, .48, .86, 0xffd9a4, 'window', 0, a)
    f.halo(0, 0, 31.62, 1.32, AMBER, 8, pi / 8, .08)
    f.lathe(0, 0, 33.95, [(.10, 0), (.055, .2), (.045, 4.4), (0, 4.45)], TRIM, 'metal', 10)
    f.ball(0, 0, 38.45, .16, 0xc7a557, 'brass')

    # -- Interior ---------------------------------------------------------------
    # Side walls of the stair hall: arches to the wings below, a gallery above.
    for s in (-1, 1):
        x = s * 5.5
        # Along +y on the north side, so its outer face looks into the hall.
        p, q = ((x, 11.8), (x, -11.8)) if s > 0 else ((x, -11.8), (x, 11.8))
        at = (lambda y: 11.8 - y) if s > 0 else (lambda y: y + 11.8)
        base_holes = [dict(x=at(-8.85), w=3.3, h=4.35), dict(x=at(-2.95), w=3.3, h=4.35), dict(x=at(2.95), w=2.1, h=2.55, rise=0), dict(x=at(8.85), w=3.3, h=4.35)]
        f.arcade(*p, *q, F1, F2 - .40, base_holes)
        f.arcade(*p, *q, F2, CEIL2, [dict(x=at(y), w=3.4, h=4.2) for y in (-8.85, -2.95, 2.95, 8.85)])
        for y in (-2.95, 2.95, 8.85):
            f.rail((x + s * .25, y - 1.7), (x + s * .25, y + 1.7), F2)
        # Edge of the upper floor, seen from the hall.
        f.group = 'inside'
        f.box(s * 5.44, 3.4, F2 - .46, .20, 16.8, .46, WALNUT, 'in-plank')
        f.box(s * 5.40, 3.4, F2 - .10, .30, 16.8, .10, GILT, 'in-brass')
    # Triple arch at the foot of the stair, on paired columns.
    f.arcade(-5.5, -6.85, 5.5, -6.85, F1, F2 - .40, [dict(x=5.5 + m * 3.5, w=2.75, h=4.55) for m in (-1, 0, 1)])
    for x in (-5.05, -1.75, 1.75, 5.05):
        for y in (-7.05, -6.15):
            f.group = 'inside'
            f.box(x, y, F1, .50, .34, .30, WALNUT, 'in-plank', .02)
            f.lathe(x, y, F1 + .30, [(.17, 0), (.18, .05), (.135, .12), (.140, .9), (.120, 2.55), (.15, 2.60), (.12, 2.68), (.21, 2.90)], 0x7b2f28, 'in-stone', 18)
            f.box(x, y, F1 + 3.20, .52, .36, .14, GILT, 'in-brass', .02)
    # The stair itself, its landing and the gallery edge above.
    f.flight(0, 3.35, -5.0, 1.5, F1, MID)
    for s in (-1, 1):
        f.flight(s * 3.78, 3.25, 1.5, -5.0, MID, F2)
    f.group = 'inside'
    f.box(0, 3.0, MID - .26, 10.98, 3.04, .26, FLOOR, 'in-plank')
    f.box(0, 3.0, MID - .30, 10.98, 3.10, .05, CREAM, 'in-plaster')
    f.box(0, 2.6, MID, 9.6, 1.5, .012, CARPET, 'in-cloth')
    f.rail((-5.46, 4.45), (5.46, 4.45), MID)
    f.rail((-2.05, -5.05), (2.05, -5.05), F2)
    for x, y, z in ((-1.72, -5.12, F1), (1.72, -5.12, F1), (-2.12, 1.42, MID), (2.12, 1.42, MID), (-5.30, 4.45, MID), (5.30, 4.45, MID), (-2.10, -5.05, F2), (2.10, -5.05, F2)):
        f.newel(x, y, z, 1.30, z != MID or abs(x) > 5)
    for x in (-5.1, -1.9, 1.9, 5.1):
        f.group = 'inside'
        f.lathe(x, 4.25, F1, [(.24, 0), (.24, .20), (.16, .28), (.15, 2.35), (.24, 2.58), (.24, 2.90)], CREAM, 'in-plaster', 14)
    # Bridge between the arcades and the front room, then all other ceilings.
    f.group = 'inside'
    f.box(0, -11.25, F2 - .34, 10.98, 12.4, .22, CREAM, 'in-plaster')
    f.box(0, -5.10, F2 - .46, 10.98, .22, .46, WALNUT, 'in-plank')
    for y in (-15.2, -12.2, -9.2):
        f.box(0, y, F2 - .60, 10.98, .34, .28, CREAM, 'in-plaster')
    octagon = [(k8(3.4) * cos(pi / 8 + k * pi / 4), k8(3.4) * sin(pi / 8 + k * pi / 4)) for k in range(8)]
    f.ceiling(-5.5, 5.5, -17.45, 17.45, CEIL2 + .02, 4, 10, octagon)
    f.group = 'inside'
    rim = [(k8(3.4), 0), (k8(3.4), 1.4), (k8(3.1), 1.9), (k8(2.2), 2.7), (k8(.7), 3.2)]
    for k in range(8):
        a, b = pi / 8 + k * pi / 4, pi / 8 + (k + 1) * pi / 4
        for n, ((r0, z0), (r1, z1)) in enumerate(zip(rim, rim[1:])):
            quad = [(r0 * cos(a), r0 * sin(a), CEIL2 + z0), (r0 * cos(b), r0 * sin(b), CEIL2 + z0), (r1 * cos(b), r1 * sin(b), CEIL2 + z1), (r1 * cos(a), r1 * sin(a), CEIL2 + z1)]
            f.poly(quad[::-1], CREAM if n == 0 else (0xffe2b0, 0xffd08a, 0x9fe6f2)[n - 1], 'in-plaster' if n == 0 else 'in-glow')
            f.beam(quad[0], quad[3], .055, WALNUT, 'in-plank')
            f.beam(quad[2], quad[3], .045, WALNUT, 'in-plank')
        f.beam((rim[0][0] * cos(a), rim[0][0] * sin(a), CEIL2 - .06), (rim[0][0] * cos(b), rim[0][0] * sin(b), CEIL2 - .06), .16, GILT, 'in-brass')
    f.poly([(.72 * cos(pi / 8 + k * pi / 4), .72 * sin(pi / 8 + k * pi / 4), CEIL2 + 3.2) for k in range(8)][::-1], 0x9fe6f2, 'in-glow')
    for s in (-1, 1):
        for z in (CEIL1, CEIL2):
            a, b = sorted((s * 6.4, s * 17.9))
            f.ceiling(a, b, -11.85, 11.85, z + .02, 4, 5)
            a, b = sorted((s * 17.9, s * 26.85))
            f.ceiling(a, b, -14.6, 14.6, z + .02, 3, 6)
            a, b = sorted((s * 26.85, s * 29.85))
            f.ceiling(a, b, -3.35, 3.35, z + .02, 1, 2)
        for z, h in ((F1, CEIL1 - F1 - .26), (F2, CEIL2 - F2 - .26)):
            for y in (-6.9, 0, 6.9):
                f.pillar(s * 11.9, y, z, h)
        # The galleries end in a wall with three arches; the pavilion rooms lie behind.
        for z, top in ((F1, CEIL1), (F2, CEIL2)):
            p, q = ((s * 17.6, 11.9), (s * 17.6, -11.9)) if s > 0 else ((s * 17.6, -11.9), (s * 17.6, 11.9))
            f.arcade(*p, *q, z, top, [dict(x=11.9 + y, w=w, h=h) for y, w, h in ((-7.4, 2.3, 3.3), (0, 3.4, 4.1), (7.4, 2.3, 3.3))], .4, tint=SAGE if s > 0 else OCHRE, back=BLUE if s > 0 else ROSE_WALL)
        # Marble chimneypieces with a mirror on the partition between the arches.
        for z in (F1, F2):
            for y in (-5.9, 5.9):
                f.group = 'inside'
                x = s * 6.02
                f.box(x + s * .16, y, z, .32, 1.86, 1.14, 0x6f7a72, 'in-stone', .02)
                f.box(x + s * .31, y, z + .06, .04, 1.06, .78, 0x15120f, 'in-enamel')
                f.box(x + s * .25, y, z + 1.14, .50, 2.10, .08, 0x86918a, 'in-stone', .02)
                f.box(x + s * .10, y, z + 1.42, .10, 1.50, 1.90, GILT, 'in-brass', .02)
                f.box(x + s * .16, y, z + 1.52, .02, 1.30, 1.70, 0xc9d4d8, 'in-mirror')
    return f


if __name__ == '__main__':
    for name, inside in (('akarenga', False), ('akarenga-hall', True)):
        if sys.argv[-1].startswith('akarenga') and sys.argv[-1] != name:
            continue
        reset()
        Hall.only_inside = inside
        part = akarenga()
        if inside:
            furnish(part)
        made = part.objects('akarenga')
        if inside:      # Pieces that repeat: a lustre hung from its rose, a library table.
            part.chandelier(0, 0, 0, 1.45, .55, 6)
            made += part.objects('lustre')
            part.table(0, 0, 0, 2.7, 1.15)
            made += part.objects('library')
        print(name, sum(len(p.vertices) - 2 for o in made for p in o.data.polygons))
        export('heritage/' + name, root / 'art/editable/heritage' / (name + '.blend'))
