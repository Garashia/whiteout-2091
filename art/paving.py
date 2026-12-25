"""Paving, manhole covers and road lettering for the street shader.

Everything is laid out in metres as a height field first and lit in the browser.
Written as vertical strips of 512 px layers, which web/paving.js stacks into
one array texture:
  paving.webp    colour of each paving, square root of linear light
  paving_n.webp  normal x, normal y, roughness
  lids.webp / lids_n.webp   twelve covers, four to a layer
  marks.webp     coverage of letters (4 x 4 x 3 to a layer) and signs (2 x 2 x 3)
Usage: python3 art/paving.py [output_dir]     (NumPy, Pillow, Noto Sans CJK)
"""
import sys
from math import cos, pi, sin, tau
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from surface_kit import Surface, lay, step, tint

out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / 'web/assets/surfaces'
out.mkdir(parents=True, exist_ok=True)
N, FINE = 512, 1024
FONT = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
colours, details = [], []


def half(a):
    return (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4


def normals(height, px, py, strength=1.):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * px) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * py) * strength
    k = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return .5 - .5 * dx * k, .5 - .5 * dy * k


def layer(s, color, height, rough, strength=1., occlusion=.6):
    """Row 0 of a layer is v = 0: texture arrays are filled without a flip."""
    freq = np.fft.fftfreq(s.n)[None, :] ** 2 + np.fft.fftfreq(s.n)[:, None] ** 2
    blurred = np.real(np.fft.ifft2(np.fft.fft2(height) * np.exp(-freq * s.n ** 2 / 1400)))
    low = np.clip((blurred - height) / (np.std(height) * 2.2 + 1e-9), 0, 1)
    color = np.clip(color * (1 - occlusion * low[..., None]), 0, 1)
    nx, ny = normals(height, s.w / s.n, s.h / s.n, strength)
    colours.append(np.sqrt(half(color)))
    details.append(half(np.clip(np.stack([nx, ny, np.broadcast_to(rough, nx.shape)], -1), 0, 1)))
    print(f'{len(colours) - 1:2} {s.name:8} {s.w} x {s.h} m  mean {color.mean((0, 1)).round(3)}')


def grout(s, *hexes):
    return tint(hexes or [0x4a463f, 0x5d574e], .5 + .5 * s.noise(40, 40, 3))


# 0  Red clinker in herringbone, for the brick avenue and the brewery quarter.
s = Surface('herring', 1.6, 1.6, FINE, 201)
wob = s.noise(20, 20, 2) * .0012
u, v = (s.x + wob) / .1, (s.y - wob) / .1
i, j = np.floor(u).astype(int), np.floor(v).astype(int)
k = (i - j) % 4
left, low = i - (k == 1), j - (k == 2)
flat = k < 2
fx, fy = u - left, v - low
lx, ly = np.where(flat, 2., 1.), np.where(flat, 1., 2.)
edge = np.minimum(np.minimum(fx, lx - fx), np.minimum(fy, ly - fy)) * .1 - .0028
rnd = s.rng.random((4096, 4))[((left % 16) * 61 + (low % 16) * 977 + flat * 31) % 4096]
face = step(-.001, .005, edge + s.noise(90, 90, 2) * .001)
clay = tint([0x5d2c24, 0x7d3c2d, 0x96503a, 0xa9654a, 0x87483a, 0x6a3532], rnd[..., 0]) * (1 + .15 * s.noise(50, 50, 4) + .08 * s.noise(9, 9, 3))[..., None]
clay = np.where((rnd[..., 3] > .92)[..., None], clay * .5, clay)
layer(s, lay(grout(s, 0x5a5046, 0x786c5e), clay, face), face * (.006 + (rnd[..., 1] - .5) * .003) + s.noise(120, 120, 3) * .0006, .80 - .14 * face + .08 * s.noise(30, 30, 2))

# 1  Honed black basalt with mica, long narrow slabs.
s = Surface('basalt', 1.8, 1.8, FINE, 211)
edge, rnd, u, v = s.bond([(.9, .0), (.6, .2), (.9, .45), (.6, .4), (.9, .3), (.6, .1)], .004, .0002)
face = step(-.0008, .0016, edge)
f1, _, tag = s.cells(300)
stone = tint([0x1d1f24, 0x26292f, 0x30333a, 0x22242b], rnd[..., 0]) * (1 + .20 * s.noise(7, 7, 5) + .25 * (tag - .5))[..., None]
stone = np.where(((tag > .985) & (f1 < .42))[..., None], tint([0x9fb4c8, 0xd8d2c0], tag * 60 % 1), stone)
layer(s, lay(tint([0x0d0e10, 0x141518], tag), stone, face), face * (.0022 + (rnd[..., 1] - .5) * .0006) + s.noise(200, 200) * .00005, .30 + .10 * s.noise(8, 8, 4) + .45 * (1 - face), 1., .3)

# 2  Small granite setts laid in fans.
s = Surface('fan', 1.6, 1.6, FINE, 223)
r = .4
best, rho, phi, who = np.full_like(s.x, -9.), np.zeros_like(s.x), np.zeros_like(s.x), np.zeros(s.x.shape, int)
for row in range(-2, 7):
    for col in range(-2, 5):
        dx, dy = s.x - (col * 2 * r + r * (row % 2)), s.y - row * r
        d = np.hypot(dx, dy)
        m = (d < r) & (row > best)
        best, rho, phi, who = np.where(m, row, best), np.where(m, d, rho), np.where(m, np.arctan2(dx, -dy), phi), np.where(m, (row % 4) * 7 + (col % 2), who)
ring = np.floor(rho / .08).astype(int)
count = np.array([1, 7, 12, 18, 24])[ring]
turn = (phi / tau + .5) * count
stone_id = np.floor(turn)
ft, fr = turn - stone_id, rho / .08 - ring
arc = tau * np.maximum(rho, .02) / count
edge = np.where(ring == 0, .08 - rho, np.minimum(np.minimum(ft, 1 - ft) * arc, np.minimum(fr, 1 - fr) * .08)) - .004 + s.noise(70, 70, 2) * .0016
rnd = s.rng.random((8192, 4))[(who * 173 + ring * 37 + stone_id.astype(int) * 1009) % 8192]
face = step(-.001, .010, edge)
_, _, tag = s.cells(280)
stone = tint([0x8d8078, 0xa79588, 0xb8aea3, 0x8a8a8c, 0x9c8a7c, 0x77716d], rnd[..., 0]) * (.80 + .38 * tag)[..., None]
layer(s, lay(grout(s, 0x4b443a, 0x625a4d), stone, step(-.001, .003, edge)), face * (.009 + (rnd[..., 1] - .5) * .003) + s.noise(150, 150, 2) * .0006, .82 - .16 * face)

# 3  Seigaiha: overlapping waves in glazed tile for the riverside.
s = Surface('wave', 1.2, 1.2, FINE, 227)
r = .2
best, rho, who = np.full_like(s.x, -99.), np.zeros_like(s.x), np.zeros(s.x.shape, int)
for row in range(-3, 16):
    for col in range(-2, 5):
        d = np.hypot(s.x - (col * 2 * r + r * (row % 2)), s.y - row * r / 2)
        m = (d < r) & (row > best)
        best, rho, who = np.where(m, row, best), np.where(m, d, rho), np.where(m, (row % 12) * 5 + (col % 3), who)
band = np.floor(rho / r * 5).astype(int)
fb = rho / r * 5 - band
edge = np.minimum(fb, 1 - fb) * r / 5 - .0018
face = step(-.0006, .003, edge)
tone = s.rng.random((64, 2))[who % 64]
glaze = np.choose(np.clip(band, 0, 4)[..., None], [tint([0x2a5f86, 0x2f7394], tone[..., 0]), tint([0xdfe6e4, 0xeef1ec], tone[..., 1]), tint([0x1f7f8f, 0x2f9aa0, 0x2a6f9a], tone[..., 0]), tint([0xd6dfe0, 0xe9eeea], tone[..., 1]), tint([0x183f66, 0x1d4c78, 0x235a80], tone[..., 0])])
glaze = glaze * (1 + .07 * s.noise(60, 60, 3))[..., None]
layer(s, lay(grout(s, 0x7c8184, 0x8f9496), glaze, face), face * .0028 + s.noise(30, 30, 2) * .0003, .26 + .5 * (1 - face) + .08 * s.noise(14, 14, 3))

# 4  300 mm hexagons, the snow crystal of concrete pavers.
rise = .3 * 3 ** .5 / 2
s = Surface('hex', 1.8, rise * 8, FINE, 229)
far, near, who = np.full_like(s.x, 9.), np.full_like(s.x, 9.), np.zeros(s.x.shape, int)
row0, dists, ids = np.floor(s.y / rise).astype(int), [], []
for dr in (-1, 0, 1, 2):
    row = row0 + dr
    shift = (row % 2) * .15
    col0 = np.floor((s.x - shift) / .3).astype(int)
    for dc in (0, 1):
        dists.append(np.hypot(s.x - shift - (col0 + dc) * .3, s.y - row * rise)), ids.append((row % 8) * 6 + (col0 + dc) % 6)
order = np.sort(np.stack(dists), 0)
who = np.take_along_axis(np.stack(ids), np.argmin(np.stack(dists), 0)[None], 0)[0]
edge = (order[1] ** 2 - order[0] ** 2) / .6 - .004
rnd = s.rng.random((48, 4))[who]
face = step(-.001, .005, edge)
_, _, tag = s.cells(230)
stone = tint([0x8f979d, 0xa5abaf, 0xb7bbbd, 0x9aa1a6], rnd[..., 0]) * (.86 + .26 * tag)[..., None]
stone = np.where((rnd[..., 2] > .80)[..., None], tint([0x46525e, 0x55636f], rnd[..., 1]) * (.8 + .4 * tag)[..., None], stone)
layer(s, lay(grout(s), stone, face), face * (.004 + (rnd[..., 1] - .5) * .0012) + s.noise(200, 200, 2) * .0004, .74 + .06 * s.noise(20, 20, 2) - .06 * face)

# 5  Terrazzo tiles, 600 mm, brass strips: the shopping arcades.
s = Surface('terrazzo', 1.2, 1.2, FINE, 233)
fx, fy = np.mod(s.x, .6), np.mod(s.y, .6)
edge = np.minimum(np.minimum(fx, .6 - fx), np.minimum(fy, .6 - fy))
warm = (np.floor(s.x / .6) + np.floor(s.y / .6)) % 2
base = np.where(warm[..., None] > 0, tint([0xd9cfbd, 0xe2d9c8], .5 + .5 * s.noise(9, 9, 3)), tint([0xb9604a, 0xc26d55], .5 + .5 * s.noise(9, 9, 3)))
for cells, limit, palette in ((38, .34, [0x8c3f33, 0xf0e8d8, 0x3f5e5a, 0xd9a14e, 0x54504c]), (74, .30, [0xf4ecdd, 0x6d6a66, 0xb8573f, 0x35524f, 0xe2b566])):
    f1, f2, tag = s.cells(cells)
    chip = step(.02, .10, f2 - f1) * (f1 < limit + .16 * tag) * (tag > .30)
    base = lay(base, tint(palette, np.mod(tag * 7.3, 1)), chip)
brass = step(.0035, .0022, edge)
layer(s, lay(base, tint([0x9b7a3a, 0xb8954c], .5 + .5 * s.noise(60, 60)), brass), s.noise(6, 6, 2) * .0003 + brass * .0002, .24 + .08 * s.noise(10, 10, 3) + .06 * brass, 1., 0)

# 6  Larch decking along the water.
s = Surface('plank', 1.68, 1.68, FINE, 239)
edge, rnd, u, v = s.bond([(1.68, .56 * (k % 3)) for k in range(12)], .007, 0)
face = step(-.0005, .004, edge)
grain = s.noise(9, 380, 2)
ring = np.sin((s.y * 70 + rnd[..., 1] * 40 + s.noise(4, 24, 3) * 2.6) * 2) * .5 + .5
groove = .5 + .5 * np.cos(np.mod(s.y, .14) / .14 * tau * 7)
wood = tint([0x6f5a47, 0x84694f, 0x977c5f, 0x7b6a5a], rnd[..., 0]) * (1 - .20 * ring ** 4 + .16 * grain + .10 * s.noise(8, 8, 4))[..., None]
screw = step(.006, .004, np.hypot(np.abs(np.mod(s.x, .56) - .28), np.minimum(np.abs(np.mod(s.y, .14) - .035), np.abs(np.mod(s.y, .14) - .105))))
layer(s, lay(lay(np.full(wood.shape, .010), wood, face), tint([0x8f9294, 0x8f9294], u), screw), face * (.006 + .0012 * groove) + grain * .0004 - screw * .001, .72 + .08 * grain)

# 7  Pale flamed granite, 1200 x 600, the city's best pavement.
s = Surface('slab', 2.4, 2.4, FINE, 241)
edge, rnd, u, v = s.bond([(1.2, .6 * (k % 2)) for k in range(4)], .005, .0003)
face = step(-.001, .002, edge)
_, _, tag = s.cells(320)
_, _, big = s.cells(120)
stone = tint([0x9c9a97, 0xb0aca6, 0xbdb8b0, 0xa7a29b], rnd[..., 0]) * (.80 + .22 * tag + .18 * big + .06 * s.noise(5, 5, 4))[..., None]
layer(s, lay(grout(s, 0x55524d, 0x6a665f), stone, face), face * (.003 + (rnd[..., 1] - .5) * .001) + s.noise(170, 170, 3) * .0007, .70 + .10 * s.noise(90, 90, 2))

# 8  Bound gravel for campus and garden walks.
s = Surface('gravel', 2., 2., FINE, 251)
f1, f2, tag = s.cells(110)
g1, g2, big = s.cells(52)
pebble = np.where(big > .62, step(0, .25, g2 - g1), step(0, .3, f2 - f1) * .7)
tone = np.where(big > .62, big * 3.1 % 1, tag)
layer(s, lay(tint([0x6b5b45, 0x80705a], .5 + .5 * s.noise(12, 12, 4)), tint([0x8f7f68, 0xb3a58c, 0xcabfa8, 0x7d766c, 0xa58f74], tone), pebble * .85), pebble * .004 + s.noise(14, 14, 4) * .004, .90 - .08 * pebble)

# 9  Worn stone blocks of an old carriageway.
s = Surface('cobble', 1.6, 1.6, FINE, 257)
edge, rnd, u, v = s.bond([(1.6 / n, o) for n, o in ((7, 0), (8, .09), (6, .03), (8, .12), (7, .11), (6, .16), (8, .04), (7, .07), (6, .2), (8, .15))], .012, .004)
dome = step(-.002, .036, edge)
_, _, tag = s.cells(260)
stone = tint([0x5f6064, 0x76757a, 0x86817c, 0x6b6a6a, 0x8f8a86], rnd[..., 0]) * (.78 + .36 * tag + .10 * s.noise(12, 12, 3))[..., None]
moss = np.clip(s.noise(7, 7, 4) + .1, 0, 1)[..., None]
layer(s, lay(grout(s, 0x2f2b25, 0x453f35) * (1 - moss) + tint([0x39431f, 0x4d5a2b], u) * moss, stone, step(-.001, .004, edge)), dome * (.020 + (rnd[..., 1] - .5) * .006) + s.noise(110, 110, 3) * .0012, .80 - .34 * dome)

# 10  End-grain wood blocks: Kita 3-jo was paved like this in 1924.
s = Surface('block', 1.2, 1.2, FINE, 263)
edge, rnd, u, v = s.bond([(.15, .075 * (k % 2)) for k in range(12)], .003, .0004)
face = step(-.001, .003, edge)
cx, cy = (u - rnd[..., 1] * 1.6 + .3) * .15, (v - rnd[..., 2] * 1.6 + .3) * .1
rings = np.sin((np.hypot(cx, cy) + s.noise(24, 24, 2) * .002) * tau / .0058) * .5 + .5
wood = tint([0x4d3323, 0x664630, 0x7d5a3c, 0x5a3c28], rnd[..., 0]) * (1 - .30 * rings ** 2 + .12 * s.noise(60, 60, 3))[..., None]
layer(s, lay(grout(s, 0x1c1714, 0x2b241f), wood, face), face * (.004 + (rnd[..., 1] - .5) * .002) - rings ** 2 * .0004, .62 + .1 * rings)


# ---- Twelve covers -------------------------------------------------------------
SIZE = 1024
IRON = (74, 76, 80)


class Lid:
    """Drawn like the casting: raised iron, and enamel poured between it."""

    def __init__(self, ground):
        self.ink = Image.new('RGB', (SIZE, SIZE), ground)
        self.top = Image.new('L', (SIZE, SIZE), 60)
        self.i, self.t = ImageDraw.Draw(self.ink), ImageDraw.Draw(self.top)

    @staticmethod
    def p(points):
        return [(512 + x * 512, 512 + y * 512) for x, y in points]

    def poly(self, points, colour, high=120, rim=9):
        q = self.p(points)
        # Enamel stays below the iron, or it would be polished bare.
        self.i.polygon(q, fill=colour), self.t.polygon(q, fill=min(high, 172))
        if rim:
            self.line(points + points[:1], rim)

    def line(self, points, width, colour=IRON, high=230):
        q = self.p(points)
        for d, c in ((self.i, colour), (self.t, high)):
            d.line(q, fill=c, width=int(width), joint='curve')
            for x, y in q:
                d.ellipse((x - width / 2, y - width / 2, x + width / 2, y + width / 2), fill=c)

    def disc(self, x, y, r, colour, high=120, rim=9, ry=None):
        n = 48
        self.poly([(x + cos(a * tau / n) * r, y + sin(a * tau / n) * (ry or r)) for a in range(n)], colour, high, rim)

    def finish(self, words):
        ring = lambda lo, hi, colour, high: (self._ring(self.i, lo, hi, colour), self._ring(self.t, lo, hi, high))
        ring(.735, 1.5, IRON, 90), ring(.735, .765, IRON, 230), ring(.945, 1.0, IRON, 230)
        font = ImageFont.truetype(FONT, 92, index=0)
        text = words + ' ◆ ' + words + ' ◆ '
        step_ = tau / len(text)
        for k, ch in enumerate(text):
            a = -pi / 2 + k * step_
            tile = Image.new('L', (140, 140), 0)
            ImageDraw.Draw(tile).text((70, 66), ch, 255, font, anchor='mm')
            tile = tile.rotate(-np.degrees(a) - 90, Image.BICUBIC)
            at = (int(512 + cos(a) * .855 * 512 - 70), int(512 + sin(a) * .855 * 512 - 70))
            self.top.paste(235, at, tile), self.ink.paste(IRON, at, tile)
        for a in (pi / 4, pi * 5 / 4):
            x, y = 512 + cos(a) * .965 * 512, 512 + sin(a) * .965 * 512
            self.t.ellipse((x - 16, y - 16, x + 16, y + 16), fill=0), self.i.ellipse((x - 16, y - 16, x + 16, y + 16), fill=(10, 10, 12))
        # Cast grip: fine studs wherever the relief is low.
        height = np.asarray(self.top.filter(ImageFilter.GaussianBlur(3.2)), float) / 255 * .005
        ink = (np.asarray(self.ink.filter(ImageFilter.GaussianBlur(1.2)), float) / 255) ** 2.2
        rng = np.random.default_rng(len(words) * 7 + int(ink.sum()) % 999)
        dirt = np.asarray(Image.fromarray((rng.random((32, 32)) * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.BICUBIC), float) / 255
        fine = np.asarray(Image.fromarray((rng.random((512, 512)) * 255).astype(np.uint8)).resize((SIZE, SIZE), Image.BICUBIC), float) / 255
        raised = np.asarray(self.top.filter(ImageFilter.GaussianBlur(2)), float) / 255 > .72
        ink = ink * (.74 + .34 * dirt + .12 * fine)[..., None]
        ink = np.where(raised[..., None], .16 + .16 * fine[..., None] * np.array([1, .98, .94]), ink)
        nx, ny = normals(height + fine * .00025, .66 / SIZE, .66 / SIZE)
        rough = np.where(raised, .36, .52) + .1 * dirt
        four = lambda a: half(half(a))
        # Stored bottom row first, like the paving.
        return np.sqrt(np.clip(four(ink), 0, 1))[::-1], np.clip(four(np.stack([nx, 1 - ny, rough], -1)), 0, 1)[::-1]

    @staticmethod
    def _ring(d, lo, hi, value):
        a, b = lo * 512, hi * 512
        r, w = b, int(b - a)
        d.ellipse((512 - r, 512 - r, 512 + r, 512 + r), outline=value, width=w)


def flake(l, x, y, r, w, colour=IRON, high=230):
    for k in range(6):
        a = k * tau / 6 + pi / 6
        l.line([(x, y), (x + cos(a) * r, y + sin(a) * r)], w, colour, high)
        for at, size in ((.45, .30), (.70, .22)):
            for side in (-1, 1):
                b = a + side * pi / 3
                bx, by = x + cos(a) * r * at, y + sin(a) * r * at
                l.line([(bx, by), (bx + cos(b) * r * size, by + sin(b) * r * size)], w * .8, colour, high)


def wave_rows(l, y0, colours_):
    for k, c in enumerate(colours_):
        y = y0 + k * .13
        pts = [(x / 20 - 1, y + .035 * sin(x / 20 * 14 + k * 1.7)) for x in range(41)]
        l.poly(pts + [(1, 1), (-1, 1)], c, 90, 0), l.line(pts, 9)


def leaf_fan(l, x, y, r, a0, colour):
    pts = [(x, y)] + [(x + cos(a0 + t) * r * (1 - .28 * (abs(t) < .08) + .05 * cos(t * 22)), y + sin(a0 + t) * r * (1 - .28 * (abs(t) < .08) + .05 * cos(t * 22))) for t in np.linspace(-1.05, 1.05, 31)]
    l.poly(pts, colour, 130, 8)
    for t in np.linspace(-.8, .8, 6):
        l.line([(x, y), (x + cos(a0 + t) * r * .8, y + sin(a0 + t) * r * .8)], 4, tuple(int(c * .7) for c in colour), 170)
    l.line([(x, y), (x - cos(a0) * r * .55, y - sin(a0) * r * .55 + .02)], 12)


def clock_tower():
    l = Lid((38, 78, 128))
    for x, y, r in ((-.5, -.35, .10), (.48, -.42, .12), (.55, .02, .07), (-.58, .05, .06)):
        flake(l, x, y, r, 7, (236, 242, 248), 200)
    l.poly([(-1, .42), (1, .42), (1, 1), (-1, 1)], (232, 238, 242), 100, 9)
    l.poly([(-.50, .02), (.50, .02), (.50, .50), (-.50, .50)], (238, 234, 218))
    l.poly([(-.58, .04), (-.40, -.16), (.40, -.16), (.58, .04)], (178, 44, 40))
    l.poly([(-.15, -.40), (.15, -.40), (.15, .04), (-.15, .04)], (244, 240, 226))
    l.poly([(-.21, -.38), (0, -.68), (.21, -.38)], (178, 44, 40))
    l.disc(0, -.20, .115, (250, 246, 232)), l.line([(0, -.20), (0, -.28)], 9), l.line([(0, -.20), (.055, -.17)], 9)
    for x in (-.38, -.22, .22, .38):
        l.poly([(x - .045, .14), (x + .045, .14), (x + .045, .32), (x - .045, .32)], (80, 96, 112), 60, 6)
    l.poly([(-.08, .16), (.08, .16), (.08, .50), (-.08, .50)], (74, 60, 50), 60, 7)
    return l.finish('さっぽろ時計台')


def crystal():
    l = Lid((22, 62, 118))
    l.disc(0, 0, .60, (34, 104, 168), 80), flake(l, 0, 0, .62, 26, (236, 246, 252), 235)
    l.poly([(cos(k * tau / 6) * .17, sin(k * tau / 6) * .17) for k in range(6)], (160, 214, 240), 170)
    for k in range(12):
        l.disc(cos(k * tau / 12) * .665, sin(k * tau / 12) * .665, .028, (236, 246, 252), 200, 0)
    return l.finish('雪のまち札幌')


def salmon():
    l = Lid((170, 208, 220))
    l.disc(.40, -.42, .15, (240, 168, 74)), wave_rows(l, .0, [(66, 142, 176), (44, 112, 156), (30, 86, 134), (22, 66, 110), (18, 52, 92)])
    for x, y, s, a, c in ((-.10, .02, .46, -.35, (228, 108, 84)), (.18, .42, .38, .18, (206, 212, 214))):
        turn = lambda q: [(x + s * (u * cos(a) - v * sin(a)), y + s * (u * sin(a) + v * cos(a))) for u, v in q]
        body = [(cos(t) * .95, sin(t) * .30 * (1 - .22 * cos(t))) for t in np.linspace(.35, tau - .35, 36)]
        l.poly(turn([(1.35, -.34), (1.22, 0), (1.35, .34), (.86, .10), (.86, -.10)]), c), l.poly(turn(body), c)
        l.poly(turn([(-.05, -.30), (.30, -.48), (.36, -.24)]), c), l.poly(turn([(-.1, .10), (.18, .28), (.20, .06)]), c, 160, 7)
        l.line(turn([(-.56, -.24), (-.48, 0), (-.56, .24)]), 9), l.disc(*turn([(-.72, -.06)])[0], .034, (20, 22, 26), 200, 0)
        for k in range(4):
            l.line(turn([(-.3 + k * .26, -.10), (-.22 + k * .26, 0), (-.3 + k * .26, .10)]), 5)
    return l.finish('豊平川の鮭')


def lilac():
    l = Lid((62, 112, 74))
    for a in (-2.6, -.55, 1.9, .9, -1.6):
        x, y = cos(a) * .36, sin(a) * .36
        pts = [(x + cos(a + t) * .33 * (1 - abs(t) / 4.2), y + sin(a + t) * .33 * (1 - abs(t) / 4.2)) for t in np.linspace(-pi, pi, 28)]
        l.poly(pts, (92, 152, 84)), l.line([(x - cos(a) * .1, y - sin(a) * .1), (x + cos(a) * .28, y + sin(a) * .28)], 6)
    rng = np.random.default_rng(8)
    for k in range(38):
        r, a = .46 * ((k + .5) / 38) ** .5, k * 2.39996
        x, y, turn = cos(a) * r, sin(a) * r * 1.05, rng.random() * 2
        c = [(170, 120, 206), (196, 152, 224), (146, 98, 188), (220, 188, 238)][k % 4]
        for q in range(4):
            b = turn + q * pi / 2
            l.disc(x + cos(b) * .045, y + sin(b) * .045, .038, c, 150, 5)
        l.disc(x, y, .014, (246, 220, 120), 220, 0)
    return l.finish('ライラック札幌')


def beer():
    l = Lid((128, 48, 36))
    for sx in (-1, 1):
        l.line([(sx * .52, .56), (sx * .60, .1), (sx * .44, -.48)], 9, (120, 88, 32))
        for k in range(7):
            l.disc(sx * (.58 - .015 * k * k * .5), .22 - k * .115, .052, (232, 184, 74), 170, 6, .075)
    l.line([(.26, -.12), (.44, -.10), (.44, .28), (.26, .32)], 46, (212, 224, 228)), l.poly([(-.28, -.24), (.28, -.24), (.25, .50), (-.25, .50)], (236, 164, 36))
    for x in (-.15, 0, .15):
        l.line([(x, -.10), (x * .92, .40)], 14, (252, 204, 92), 180)
    for x, y, r in ((-.24, -.26, .11), (-.08, -.34, .13), (.10, -.33, .12), (.25, -.25, .10), (0, -.24, .14)):
        l.disc(x, y, r, (250, 248, 238), 200, 8)
    return l.finish('開拓使の麦と泡')


def tv_tower():
    l = Lid((112, 178, 214))
    l.poly([(-1, .30), (1, .30), (1, 1), (-1, 1)], (84, 142, 66), 90)
    for s in (-1, 1):
        for k in range(3):
            l.disc(s * (.34 + k * .15), .26 - .03 * (k % 2), .11, (62, 116, 58), 140)
        l.line([(s * .03, -.52), (s * .10, -.12), (s * .27, .52)], 20, (206, 52, 40))
    for y0, y1, w0, w1 in ((-.10, .06, .10, .14), (.06, .26, .14, .19), (.26, .52, .19, .27)):
        l.line([(-w0, y0), (w1, y1)], 9, (206, 52, 40)), l.line([(w0, y0), (-w1, y1)], 9, (206, 52, 40)), l.line([(-w1, y1), (w1, y1)], 9, (206, 52, 40))
    l.poly([(-.17, -.20), (.17, -.20), (.13, -.08), (-.13, -.08)], (240, 238, 230)), l.poly([(-.10, -.42), (.10, -.42), (.10, -.30), (-.10, -.30)], (28, 30, 34)), l.line([(0, -.52), (0, -.70)], 12)
    return l.finish('大通公園の塔')


def tram():
    l = Lid((210, 196, 164))
    for s in (-1, 1):
        l.line([(s * .20, .44), (s * .56, .9)], 20, high=240)
    l.poly([(-.34, .46), (-.40, -.12), (-.30, -.42), (.30, -.42), (.40, -.12), (.34, .46)], (30, 128, 112))
    l.poly([(-.30, -.10), (-.23, -.30), (.23, -.30), (.30, -.10), (.29, .06), (-.29, .06)], (30, 42, 54), 80), l.line([(0, -.30), (0, .06)], 8)
    l.poly([(-.16, -.41), (.16, -.41), (.14, -.32), (-.14, -.32)], (246, 190, 74))
    for s in (-1, 1):
        l.disc(s * .24, .24, .055, (252, 244, 204), 220)
    l.poly([(-.37, .12), (.37, .12), (.36, .17), (-.36, .17)], (240, 238, 226), 180, 5), l.poly([(-.30, .36), (.30, .36), (.28, .48), (-.28, .48)], (46, 50, 56))
    l.line([(-.16, -.42), (0, -.58), (.16, -.42)], 10), l.line([(-.9, -.60), (.9, -.60)], 8)
    return l.finish('市電環状線')


def ginkgo():
    l = Lid((56, 88, 62))
    for x, y, r, a, c in ((-.10, .22, .50, -1.75, (240, 190, 50)), (.30, .30, .36, -.5, (222, 158, 40)), (-.38, .06, .30, 2.7, (248, 212, 96)), (.02, .42, .26, 1.4, (232, 176, 44)), (.44, -.12, .24, -1.2, (246, 206, 82))):
        leaf_fan(l, x, y, r, a, c)
    return l.finish('北大の銀杏並木')


def tanuki():
    l = Lid((226, 142, 52))
    for s in (-1, 1):
        l.disc(s * .34, -.36, .15, (112, 72, 46)), l.disc(s * .34, -.34, .08, (62, 40, 30), 90, 0)
    l.disc(0, .04, .50, (150, 100, 64), 130, 10, .46), l.disc(0, .20, .30, (238, 220, 190), 150, 7, .24)
    for s in (-1, 1):
        l.poly([(s * .06, -.12), (s * .30, -.20), (s * .44, .06), (s * .26, .16), (s * .10, .08)], (56, 38, 32), 100, 7)
        l.disc(s * .21, -.01, .065, (248, 246, 240), 200, 0), l.disc(s * .20, .0, .036, (16, 16, 18), 90, 0)
    l.disc(0, .13, .07, (28, 22, 22), 210, 0, .05), l.line([(-.12, .27), (0, .22), (.12, .27)], 9)
    l.poly([(-.10, -.62), (.12, -.64), (.02, -.42)], (92, 156, 74))
    return l.finish('狸小路商店街')


def maglev():
    l = Lid((26, 32, 54))
    for k in range(7):
        a = pi + (k + .5) * pi / 7
        l.line([(cos(a) * .24, .10 + sin(a) * .24), (cos(a) * .72, .10 + sin(a) * .72)], 8, (64, 214, 232), 170)
    l.poly([(-.40, .40), (-.36, .02), (-.18, -.26), (.18, -.26), (.36, .02), (.40, .40)], (232, 238, 242))
    l.poly([(-.22, .02), (-.12, -.18), (.12, -.18), (.22, .02), (.10, .10), (-.10, .10)], (20, 26, 36), 80)
    for s in (-1, 1):
        l.poly([(s * .20, .20), (s * .36, .14), (s * .37, .20), (s * .22, .27)], (90, 236, 250), 220, 5)
    l.line([(-.46, .46), (.46, .46)], 22, (64, 214, 232)), l.line([(-.62, .56), (.62, .56)], 14)
    return l.finish('ネオ札幌超電導')


def red_brick():
    l = Lid((132, 176, 204))
    l.poly([(-1, .40), (1, .40), (1, 1), (-1, 1)], (76, 126, 70), 90)
    l.poly([(-.62, -.02), (.62, -.02), (.62, .44), (-.62, .44)], (168, 66, 46)), l.poly([(-.66, .0), (-.56, -.14), (.56, -.14), (.66, 0)], (70, 78, 86))
    l.poly([(-.18, -.20), (.18, -.20), (.18, .44), (-.18, .44)], (182, 76, 52)), l.poly([(-.24, -.18), (0, -.36), (.24, -.18)], (70, 78, 86))
    l.poly([(-.13, -.34), (.13, -.34), (.13, -.26), (-.13, -.26)], (238, 228, 206))
    l.poly([(cos(t) * .16, -.34 + sin(t) * .22) for t in np.linspace(pi, tau, 16)], (74, 118, 108)), l.line([(0, -.56), (0, -.70)], 10)
    for x in (-.50, -.36, -.24, .24, .36, .50):
        for y in (.06, .25):
            l.poly([(x - .035, y), (x + .035, y), (x + .035, y + .12), (x - .035, y + .12)], (240, 228, 196), 70, 4)
    l.poly([(-.07, .20), (.07, .20), (.07, .44), (-.07, .44)], (66, 42, 34), 70, 6)
    return l.finish('赤れんが庁舎')


def ramen():
    l = Lid((42, 34, 58))
    for x in (-.22, 0, .22):
        l.line([(x + .04 * sin(t * 5), -.62 + t * .26) for t in np.linspace(0, 1, 9)], 13, (222, 222, 230), 170)
    l.poly([(-.58, .0)] + [(cos(t) * .56, .02 + sin(t) * .54) for t in np.linspace(pi, 0, 20)] + [(.58, 0)], (196, 40, 44))
    l.disc(0, .0, .58, (238, 226, 200), 170, 10, .20), l.disc(0, .0, .50, (212, 132, 52), 110, 7, .155)
    for k in range(6):
        l.line([(-.36 + .10 * k + .04 * sin(t * 6 + k), -.07 + t * .15) for t in np.linspace(0, 1, 8)], 9, (246, 212, 120), 170)
    l.disc(-.24, -.03, .11, (250, 246, 236), 200, 6, .06), l.disc(-.24, -.03, .055, (244, 150, 40), 210, 0, .032)
    l.poly([(.18, -.24), (.40, -.20), (.36, .02), (.16, -.02)], (30, 46, 38), 190, 5), l.disc(.04, .05, .10, (222, 156, 132), 200, 6, .05)
    for k in range(9):
        x = -.40 + k * .10
        l.line([(x, .26), (x + .05, .32), (x + .10, .26)], 8, (246, 206, 92), 200)
    l.line([(.10, -.44), (.62, -.10)], 13, (180, 96, 52)), l.line([(.18, -.50), (.68, -.16)], 13, (180, 96, 52))
    return l.finish('すすきの夜の味')


# web/paving.js names them in this order.
lids = [f() for f in (clock_tower, crystal, salmon, lilac, beer, tv_tower, tram, ginkgo, tanuki, maglev, red_brick, ramen)]


def quads(images):
    return np.concatenate([np.concatenate([np.concatenate(images[k:k + 2], 1), np.concatenate(images[k + 2:k + 4], 1)], 0) for k in range(0, len(images), 4)], 0)


# ---- Letters and signs -----------------------------------------------------------
WORDS = '0123456789北南東西大通条丁目止まれバス専用市電赤んが時計台公園狸小路すきの創成川優先雪札幌駅歩行者自転車'
LETTERS = ''.join(dict.fromkeys(WORDS))


def mask(draw, n):
    im = Image.new('L', (n * 4, n * 4), 0)
    draw(ImageDraw.Draw(im), n * 4)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(4.4)).resize((n, n), Image.BOX))


def letter(ch):
    return mask(lambda d, n: d.text((n / 2, n * .47), ch, 255, ImageFont.truetype(FONT, int(n * .80), index=0), anchor='mm'), 128)


def shape(*parts):
    """Polygons and discs in 0..1, y down; a leading minus one cuts away."""
    def draw(d, n):
        for kind, data, value in parts:
            if kind == 'p':
                d.polygon([(x * n, y * n) for x, y in data], fill=value)
            elif kind == 'l':
                pts, w = data
                d.line([(x * n, y * n) for x, y in pts], fill=value, width=int(w * n), joint='curve')
            else:
                x, y, r, ry = (*data, data[2])[:4]
                d.ellipse(((x - r) * n, (y - ry) * n, (x + r) * n, (y + ry) * n), fill=value)
    return mask(draw, 256)


head = lambda x, y: ('p', [(x, y), (x - .16, y + .26), (x + .16, y + .26)], 255)
turn_l = [('l', ([(.5, .62), (.5, .52), (.36, .44)], .10), 255), ('p', [(.12, .40), (.36, .26), (.36, .56)], 255)]
turn_r = [('l', ([(.5, .95), (.5, .46), (.62, .36)], .11), 255), ('p', [(.92, .32), (.60, .12), (.62, .56)], 255)]
SIGNS = [
    shape(('l', ([(.5, .96), (.5, .3)], .11), 255), head(.5, .05)),
    shape(('l', ([(.5, .96), (.5, .3)], .11), 255), head(.5, .05), *turn_l),
    shape(*turn_r),
    # bicycle
    shape(*[p for x in (.25, .75) for p in (('d', (x, .64, .20), 255), ('d', (x, .64, .145), 0))],
          *[('l', (q, .05), 255) for q in ([(.25, .64), (.42, .38), (.68, .38), (.50, .64), (.25, .64)], [(.42, .38), (.50, .64)], [(.75, .64), (.64, .28), (.76, .26)], [(.34, .32), (.46, .32)], [(.40, .32), (.42, .38)])]),
    # paw
    shape(('d', (.5, .66, .22, .18), 255), *[('d', (x, y, .09, .12), 255) for x, y in ((.20, .46), (.39, .27), (.61, .27), (.80, .46))]),
    # ginkgo
    shape(('p', [(.5, .74)] + [(.5 + sin(t) * .46 * (1 - .3 * (abs(t) < .07)), .74 - cos(t) * .58 * (1 - .3 * (abs(t) < .07))) for t in np.linspace(-1.1, 1.1, 41)], 255), ('l', ([(.5, .70), (.53, .96)], .05), 255)),
    # raccoon dog
    shape(('d', (.22, .24, .13), 255), ('d', (.78, .24, .13), 255), ('d', (.5, .54, .40, .36), 255), ('p', [(.44, .42), (.24, .36), (.12, .60), (.32, .66)], 0), ('p', [(.56, .42), (.76, .36), (.88, .60), (.68, .66)], 0), ('d', (.31, .52, .06), 255), ('d', (.69, .52, .06), 255), ('d', (.5, .66, .07, .05), 0)),
    # clock tower
    shape(('p', [(.5, .03), (.32, .24), (.68, .24)], 255), ('p', [(.37, .26), (.63, .26), (.63, .54), (.37, .54)], 255), ('p', [(.18, .52), (.82, .52), (.94, .66), (.06, .66)], 255), ('p', [(.12, .69), (.88, .69), (.88, .95), (.12, .95)], 255), ('d', (.5, .39, .095), 0), ('l', ([(.5, .39), (.5, .33)], .025), 255), ('p', [(.44, .78), (.56, .78), (.56, .95), (.44, .95)], 0)),
    # television tower
    shape(('l', ([(.5, .02), (.5, .24)], .05), 255), ('p', [(.40, .22), (.60, .22), (.60, .34), (.40, .34)], 255), ('p', [(.33, .44), (.67, .44), (.62, .52), (.38, .52)], 255), *[('l', (q, .055), 255) for q in ([(.44, .30), (.40, .56), (.18, .96)], [(.56, .30), (.60, .56), (.82, .96)], [(.39, .58), (.70, .78)], [(.61, .58), (.30, .78)], [(.28, .79), (.72, .79)])]),
    # red brick office
    shape(('p', [(.5 + cos(t) * .16, .30 + sin(t) * .20) for t in np.linspace(pi, tau, 20)], 255), ('l', ([(.5, .02), (.5, .14)], .035), 255), ('p', [(.37, .32), (.63, .32), (.63, .42), (.37, .42)], 255), ('p', [(.10, .46), (.90, .46), (.96, .56), (.04, .56)], 255), ('p', [(.06, .59), (.94, .59), (.94, .92), (.06, .92)], 255), *[('p', [(x, .66), (x + .06, .66), (x + .06, .78), (x, .78)], 0) for x in (.14, .26, .68, .80)], ('p', [(.44, .70), (.56, .70), (.56, .92), (.44, .92)], 0)),
    # lantern of the night district
    shape(('l', ([(.5, .02), (.5, .12)], .05), 255), ('p', [(.32, .11), (.68, .11), (.68, .19), (.32, .19)], 255), ('d', (.5, .52, .36, .32), 255), ('p', [(.32, .85), (.68, .85), (.68, .93), (.32, .93)], 255), *[('l', ([(.16, y), (.84, y)], .022), 0) for y in (.36, .47, .58, .69)]),
    # water
    shape(*[('l', ([(x / 24, y + .055 * sin(x / 24 * 4 * pi)) for x in range(25)], .10), 255) for y in (.26, .50, .74)]),
]


def pack(items, n):
    """n x n masks per channel, three channels per layer, first row at the bottom."""
    size, per = N // n, n * n * 3
    layers = np.zeros((-(-len(items) // per), N, N, 3), np.uint8)
    for k, im in enumerate(items):
        page, rest = divmod(k, per)
        channel, spot = divmod(rest, n * n)
        r, c = divmod(spot, n)
        layers[page, r * size:(r + 1) * size, c * size:(c + 1) * size, channel] = im[::-1]
    return layers


marks = np.concatenate([pack([letter(c) for c in LETTERS], 4), pack(SIGNS, 2)]).reshape(-1, N, 3)
byte = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
lid_colour, lid_detail = quads([a for a, _ in lids]), quads([b for _, b in lids])
byte(np.concatenate(colours)).save(out / 'paving.webp', quality=80, method=6)
byte(np.concatenate(details)).save(out / 'paving_n.webp', quality=78, method=6)
byte(lid_colour).save(out / 'lids.webp', quality=86, method=6)
byte(lid_detail).save(out / 'lids_n.webp', quality=80, method=6)
Image.fromarray(marks).save(out / 'marks.webp', lossless=True, method=6)
print(f'{len(LETTERS)} letters: {LETTERS}')
for name in ('paving', 'paving_n', 'lids', 'lids_n', 'marks'):
    f = out / f'{name}.webp'
    print(f'{name:9} {Image.open(f).size}  {f.stat().st_size / 1024:.0f} KB')
