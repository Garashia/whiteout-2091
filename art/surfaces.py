"""Tileable colour, normal and roughness maps for the procedural materials.

Every surface starts as a height field in metres, laid out like the real
thing: English-bond brick, tooled Sapporo tuff, standing-seam copper and so
on. Output per material: NAME.webp (colour, occlusion multiplied in) and
NAME_n.webp (normal x, normal y, roughness).
Usage: python3 art/surfaces.py [output_dir]     (NumPy and Pillow)
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / 'web/assets/surfaces'
out.mkdir(parents=True, exist_ok=True)


def smooth(t):
    return t * t * (3 - 2 * t)


def step(a, b, v):
    return smooth(np.clip((v - a) / (b - a), 0, 1))


class Surface:
    def __init__(self, name, width, height, n, seed):
        self.name, self.w, self.h, self.n = name, width, height, n
        self.rng = np.random.default_rng(seed)
        y, x = np.mgrid[0:n, 0:n]
        self.x, self.y = (x + .5) / n * width, (y + .5) / n * height

    def noise(self, cx, cy=None, octaves=1, gain=.5):
        """Periodic value noise with cx by cy cells over the tile, about -1..1."""
        cy = cy or cx
        total, amp, norm = 0, 1, 0
        for _ in range(octaves):
            g = self.rng.random((cy, cx)) * 2 - 1
            u, v = self.x / self.w * cx, self.y / self.h * cy
            i, j = np.floor(u).astype(int), np.floor(v).astype(int)
            fu, fv = smooth(u - i), smooth(v - j)
            at = lambda a, b: g[(j + b) % cy, (i + a) % cx]
            total = total + amp * ((at(0, 0) * (1 - fu) + at(1, 0) * fu) * (1 - fv) + (at(0, 1) * (1 - fu) + at(1, 1) * fu) * fv)
            norm += amp
            amp *= gain
            cx, cy = min(cx * 2, self.n), min(cy * 2, self.n)
        return total / norm

    def cells(self, cx, cy=None, jitter=.9):
        """Worley distances F1, F2 and a stable random value per cell."""
        cy = cy or cx
        px, py, val = (self.rng.random((cy, cx)) for _ in range(3))
        u, v = self.x / self.w * cx, self.y / self.h * cy
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        f1, f2, tag = np.full_like(u, 9.), np.full_like(u, 9.), np.zeros_like(u)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                ci, cj = (i + a) % cx, (j + b) % cy
                d = np.hypot(i + a + .5 + (px[cj, ci] - .5) * jitter - u, j + b + .5 + (py[cj, ci] - .5) * jitter - v)
                near = d < f1
                f2 = np.where(near, f1, np.minimum(f2, d))
                tag = np.where(near, val[cj, ci], tag)
                f1 = np.where(near, d, f1)
        return f1, f2, tag

    def bond(self, rows, joint, wobble=.0012):
        """rows: [(unit length, offset)...] per course. Returns distance to the
        joint, unit index randoms and local coordinates."""
        course = self.h / len(rows)
        y = self.y + self.noise(24, 48) * wobble
        r = np.clip(np.floor(y / course).astype(int), 0, len(rows) - 1)
        fy = y - r * course
        length, offset = np.array([q[0] for q in rows])[r], np.array([q[1] for q in rows])[r]
        x = self.x + offset + self.noise(48, 24) * wobble
        c = np.floor(x / length)
        fx = x - c * length
        count = np.round(self.w / length).astype(int)
        key = (c.astype(int) % count) * 131 + r * 977
        table = self.rng.random((8192, 4))
        rnd = table[key % 8192]
        edge = np.minimum(np.minimum(fx, length - fx), np.minimum(fy, course - fy)) - joint / 2
        return edge, rnd, fx / length, fy / course

    def save(self, color, height, rough, strength=1., occlusion=.6, quality=84):
        px, py = self.w / self.n, self.h / self.n
        dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * px) * strength
        dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / (2 * py) * strength
        k = 1 / np.sqrt(dx * dx + dy * dy + 1)
        blurred = np.real(np.fft.ifft2(np.fft.fft2(height) * np.exp(-((np.fft.fftfreq(self.n)[None, :] ** 2 + np.fft.fftfreq(self.n)[:, None] ** 2) * self.n ** 2 / 1400))))
        low = np.clip((blurred - height) / (np.std(height) * 2.2 + 1e-9), 0, 1)
        if color.ndim == 2:
            color = color[..., None].repeat(3, -1)
        color = np.clip(color * (1 - occlusion * low[..., None]), 0, 1)
        srgb = np.where(color <= .0031308, color * 12.92, 1.055 * color ** (1 / 2.4) - .055)
        # Image rows run down, texture v runs up.
        Image.fromarray((srgb[::-1] * 255).astype(np.uint8)).save(out / f'{self.name}.webp', quality=quality, method=6)
        n = np.stack([.5 - .5 * dx * k, .5 - .5 * dy * k, np.clip(rough, .02, 1)], -1)
        Image.fromarray((np.clip(n[::-1], 0, 1) * 255).astype(np.uint8)).save(out / f'{self.name}_n.webp', quality=quality + 4, method=6)
        size = sum((out / f'{self.name}{s}.webp').stat().st_size for s in ('', '_n')) / 1024
        print(f'{self.name:10} {self.w}x{self.h} m  mean {color.mean((0, 1)).round(3)}  {size:.0f} KB')


def tint(hexes, t):
    """Blend through a list of sRGB colours by t in 0..1, returned linear."""
    c = np.array([[(h >> s & 255) / 255 for s in (16, 8, 0)] for h in hexes])
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    t = np.clip(t, 0, .9999) * (len(hexes) - 1)
    i = t.astype(int)
    f = (t - i)[..., None]
    return c[i] * (1 - f) + c[i + 1] * f


def lay(a, b, m):
    return a * (1 - m[..., None]) + b * m[..., None]


# English bond: stretcher and header courses, hand-struck lime mortar.
s = Surface('brick', 1.76, 1.68, 1024, 11)
edge, rnd, u, v = s.bond([(.22, .0) if k % 2 == 0 else (.11, .055) for k in range(24)], .011, .0022)
chip = s.noise(90, 90, 3)
face = step(-.0015, .0035, edge + chip * .0016)
pits = np.clip(s.noise(260, 260, 2) - .35, 0, 1)
height = face * (.0075 + (rnd[..., 1] - .5) * .003 + (u - .5) * (rnd[..., 2] - .5) * .003) + s.noise(40, 40, 4) * .0009 * face - pits * .0022 * face + (1 - face) * s.noise(200, 200, 2) * .0008
clay = tint([0x5e2f26, 0x7f3f30, 0x94503c, 0xa35f45, 0x8a4a3a, 0x6b3d36], rnd[..., 0]) * (1 + .16 * s.noise(60, 60, 4) + .10 * s.noise(8, 8, 3))[..., None]
burnt = (rnd[..., 3] > .93)[..., None]
clay = np.where(burnt, clay * .55, clay)
mortar = tint([0x8b8378, 0xa39a8c, 0x928a7e], .5 + .5 * s.noise(30, 30, 4))
bloom = np.clip(s.noise(5, 7, 6) - .10, 0, 1) * .34
s.save(lay(lay(mortar, clay, face), tint([0xb9b0a6, 0xc8c0b6], .5 + 0 * u), bloom), height, .90 - .10 * face + .05 * s.noise(80, 80, 2), 1.1)

# Sapporo tuff: pick-dressed blocks with drafted margins.
s = Surface('tuff', 3.6, 2.4, 1024, 23)
edge, rnd, u, v = s.bond([(.9, .45 * (k % 2)) for k in range(8)], .007, .001)
face = step(-.001, .004, edge)
margin = step(.020, .034, edge)
chisel = np.sin((s.x * 1.0 + s.y * 2.0 + s.noise(20, 14, 2) * .05) * 2 * np.pi * 10 / .6) * .5 + .5
tool = (chisel ** 3) * (.5 + .5 * s.noise(60, 40, 2)) * margin
height = face * (.006 + (rnd[..., 1] - .5) * .003) - tool * .0030 + s.noise(120, 80, 4) * .0012 * face - np.clip(s.noise(150, 110, 2) - .42, 0, 1) * .006
stone = tint([0x8d8a80, 0x9d998d, 0xaaa496, 0x959084], rnd[..., 0]) * (1 + .13 * s.noise(24, 16, 5) + .10 * s.noise(200, 140, 2))[..., None]
s.save(lay(tint([0x6f6b63, 0x7b766d], .5 + .5 * s.noise(30)), stone, face), height, .93 - .05 * face, 1.0, .5)

# Scratch-face tile of the 1920s university buildings.
s = Surface('scratch', 1.82, 1.68, 1024, 31)
edge, rnd, u, v = s.bond([(.2275, .11375 * (k % 2)) for k in range(24)], .009, .001)
face = step(-.001, .002, edge)
row = np.floor(s.y / .07)
grooves = np.sin((s.y * 2 * np.pi / .0082) + s.noise(14, 60, 2) * 1.5) * .5 + .5
height = face * (.005 - .0021 * grooves ** 2 * (.6 + .4 * s.noise(90, 30, 2)) + (rnd[..., 1] - .5) * .0012)
clay = tint([0x6d5236, 0x84643f, 0x94754d, 0x7b5c3d, 0x9c8058, 0x5f4a35], rnd[..., 0]) * (1 + .14 * s.noise(40, 70, 3) - .22 * grooves * face)[..., None]
s.save(lay(tint([0x8a8174, 0x978d80], .5 + .5 * s.noise(30)), clay, face), height, .82 - .16 * face, 1.0)

# Natural slate, thick butts and uneven tails.
s = Surface('slate', 2.4, 2.4, 1024, 41)
edge, rnd, u, v = s.bond([(.24, .12 * (k % 2)) for k in range(12)], .004, .001)
tail = step(0, .014, v * .2 - .003 * rnd[..., 2] + s.noise(90, 60, 2) * .002)
gap = step(-.001, .002, np.minimum(u, 1 - u) * .24 - .002)
cleft = s.noise(14, 60, 5)
height = ((1 - v) * .010 + (rnd[..., 1] - .5) * .003 + cleft * .0016) * gap * tail
slate = tint([0x3a4048, 0x474e57, 0x555a62, 0x4b4a52, 0x3f4a4c], rnd[..., 0]) * (1 + .16 * cleft + .08 * s.noise(200, 200, 2))[..., None]
lichen = np.clip(s.noise(9, 9, 5) - .28, 0, 1)
s.save(lay(lay(np.full((1024, 1024, 3), .012), slate, gap * tail), tint([0x7d8068, 0x8f8e7c], .5 + 0 * u), lichen * .6), height, .62 + .12 * cleft, 1.0)

# Standing-seam copper under a century of verdigris.
s = Surface('copper', 1.8, 1.8, 512, 53)
fx = np.mod(s.x, .45)
seam = np.exp(-((np.minimum(fx, .45 - fx)) / .010) ** 2)
lap = np.exp(-((np.mod(s.y + .6 * (np.floor(s.x / .45) % 2), 1.8 / 2)) / .008) ** 2)
drum = s.noise(4, 3, 2) * .004
height = seam * .028 + lap * .004 + drum
run = s.noise(60, 3, 4)
patina = tint([0x4d7f73, 0x5f9486, 0x76a899, 0x8dbbab, 0x68998b], .5 + .5 * run + .15 * s.noise(9, 9, 4))
bare = np.clip(s.noise(34, 4, 4) - .30, 0, 1) * 1.3 + seam * .25
s.save(lay(patina, tint([0x4a342a, 0x5b4335], .5 + .5 * s.noise(20)), np.clip(bare, 0, .75)), height, .70 + .16 * run, 1.0, .35)

# Board-marked concrete with tie holes, also used for render and precast.
s = Surface('concrete', 3.6, 3.6, 1024, 61)
panel = np.minimum(np.minimum(np.mod(s.x, 1.8), 1.8 - np.mod(s.x, 1.8)), np.minimum(np.mod(s.y, .9), .9 - np.mod(s.y, .9)))
groove = np.exp(-(panel / .0035) ** 2)
tx, ty = np.mod(s.x, .6) - .3, np.mod(s.y, .45) - .225
tie = step(.013, .010, np.hypot(tx, ty))
bubbles = np.clip(s.noise(330, 330) - .66, 0, 1) * 3
height = -groove * .002 - tie * .010 - bubbles * .0025 + s.noise(12, 12, 5) * .0016
grey = tint([0x8a8b8a, 0x979896, 0xa3a3a0, 0x919290], .5 + .42 * s.noise(5, 5, 6) + .1 * s.noise(120, 6, 3))
s.save(grey * (1 - .22 * groove - .5 * tie - .12 * bubbles)[..., None], height, .84 + .08 * s.noise(30, 30, 3), 1.0, .3)

# Smooth-faced steel paint with faint orange peel and dust.
s = Surface('paint', 1.6, 1.6, 512, 67)
height = s.noise(110, 110, 2) * .00018 + s.noise(9, 9, 3) * .0008
s.save(np.full((512, 512), .80) * (1 + .055 * s.noise(7, 7, 6) - .05 * np.clip(s.noise(40, 3, 3), 0, 1)), height, .46 + .13 * s.noise(9, 9, 5), 1.0, .2)

# Oak boards.
s = Surface('oak', 2.4, 1.2, 1024, 71)
edge, rnd, u, v = s.bond([(1.2, .37 * (k % 4)) if k % 2 else (2.4, .5 * (k % 3)) for k in range(12)], .0022, 0)
face = step(-.0004, .0016, edge)
shift = rnd[..., 1] * 9
ring = np.sin((s.y * 90 + shift * 7 + s.noise(5, 24, 3) * 2.4) * 2) * .5 + .5
grain = s.noise(12, 400, 2)
oak = tint([0x6e4a2c, 0x855c38, 0x9a6f46, 0x7a5231], rnd[..., 0]) * (1 - .22 * ring ** 4 + .14 * grain + .06 * s.noise(9, 9, 3))[..., None]
s.save(lay(np.full((1024, 1024, 3), .015), oak, face), face * .003 + (rnd[..., 2] - .5) * .0008 - ring ** 4 * .0002 + grain * .00012, .44 + .14 * ring ** 3 + .1 * grain, 1.0, .4)

# Granite setts for squares and the riverside walk.
s = Surface('sett', 2.4, 2.4, 1024, 83)
edge, rnd, u, v = s.bond([(.6, .3 * (k % 2)) for k in range(8)], .006, .0006)
face = step(-.001, .003, edge)
f1, f2, tag = s.cells(300)
speck = tag
flame = s.noise(170, 170, 3)
granite = tint([0x8d8b88, 0x9b9895, 0xa7a39d, 0x7f7e7d], rnd[..., 0]) * (.80 + .36 * speck + .10 * s.noise(6, 6, 4))[..., None]
gum = np.clip(s.noise(26, 26) - .78, 0, 1) * 3
s.save(lay(tint([0x4f4b45, 0x5e5952], .5 + .5 * s.noise(40)), granite * (1 - .4 * gum)[..., None], face), face * (.004 + (rnd[..., 1] - .5) * .0016) + flame * .0008, .74 + .12 * flame, 1.0, .5)

# Dense-graded asphalt: exposed aggregate, sealed cracks, oil and wear.
s = Surface('asphalt', 4.0, 4.0, 1024, 97)
f1, f2, tag = s.cells(260)
g1, g2, big = s.cells(120)
stones = np.maximum(step(.46, .18, f1) * (tag > .35), step(.40, .20, g1) * (big > .72))
wear = .5 + .5 * s.noise(4, 4, 4)
c1, c2, _ = s.cells(3, 3)
crack = step(.018, .004, (c2 - c1) + s.noise(40, 40, 3) * .02) * step(.1, .4, s.noise(4, 4, 2))
bitumen = tint([0x2c2d2f, 0x37383a, 0x434446], wear)
aggregate = tint([0x4c4b49, 0x6a6864, 0x7c7a75, 0x57595b], np.where(big > .72, big, tag))
s.save(lay(bitumen, aggregate, stones * (.30 + .5 * wear)) * (1 - .55 * crack)[..., None], stones * .0024 + s.noise(20, 20, 4) * .0014 - crack * .004, .86 - .10 * stones * wear, 1.0, .5)

# Wind-packed snow: broad sastrugi, fine crystals.
s = Surface('snow', 6.0, 6.0, 1024, 103)
wx = s.noise(5, 9, 4)
rip = np.sin((s.y * 6 / 6 + wx * .55 + s.noise(3, 3, 2) * .3) * 2 * np.pi * 3) * .5 + .5
grainy = s.noise(420, 420)
height = wx * .045 + rip ** 2 * .018 * (.5 + .5 * s.noise(4, 4, 2)) + s.noise(60, 90, 4) * .006 + grainy * .0011
s.save(tint([0xdde4ec, 0xeef2f6, 0xf8fafb], .55 + .35 * wx + .10 * grainy), height, .72 + .1 * grainy, 1.0, .10)

# Furrowed elm bark; fine enough to serve birch and ginkgo after tinting.
s = Surface('bark', .8, 1.6, 512, 113)
furrow = np.abs(s.noise(13, 3, 1) + .55 * s.noise(27, 7, 2)) + .16 * np.abs(s.noise(60, 16, 2))
plates = step(.03, .34, furrow)
fibre = s.noise(70, 9, 4)
s.save(tint([0x7f776e, 0x9a9187, 0xada498], .5 + .4 * fibre) * (.40 + .60 * plates)[..., None], plates * .014 + fibre * .003, .92 - .06 * plates, .7, .5)

# Park turf and leaf mould.
s = Surface('turf', 3.0, 3.0, 1024, 127)
blades = s.noise(300, 150, 2) * .5 + s.noise(150, 300, 2) * .5
clump = s.noise(22, 22, 4)
s.save(tint([0x5c6a34, 0x74844a, 0x8a9658, 0xa0a26c], .5 + .55 * blades + .3 * clump), blades * .010 + clump * .012, .95 + 0 * blades, .8, .55)

# Polished 600 mm granite for station halls: tight joints, crystals, a low sheen.
s = Surface('granite', 2.4, 2.4, 1024, 139)
edge, rnd, u, v = s.bond([(.6, 0)] * 4, .003, .0002)
face = step(-.0008, .0012, edge)
f1, f2, tag = s.cells(230)
g1, g2, big = s.cells(74)
cloud = s.noise(5, 5, 5)
grains = tint([0x8f8a83, 0xc6c1b8, 0xd8d3ca, 0xb3aca2, 0xe3dfd8], .5 * tag + .5 * np.where(big > .6, big, tag))
grains = grains * (np.where(tag > .93, .42, 1.) * (.93 + .10 * rnd[..., 0]) * (1 + .07 * cloud))[..., None]
s.save(lay(tint([0x6f6b65, 0x7a766f], .5 + .5 * s.noise(30)), grains, face), face * .0009 + (rnd[..., 1] - .5) * .00015 + s.noise(9, 9, 3) * .00016,
       .16 + .06 * tag + .05 * s.noise(7, 7, 4) + .5 * (1 - face), 1.0, .25)

# Fissured mineral-fibre ceiling board, 1200 x 600 mm, in a shadow-line grid.
s = Surface('board', 2.4, 2.4, 1024, 149)
edge, rnd, u, v = s.bond([(1.2, .6 * (k % 2)) for k in range(4)], .006, .0001)
face = step(-.002, .002, edge)
f1, f2, tag = s.cells(130, 90)
pits = step(.30, .10, f1) * (tag > .55)
s.save(lay(np.full((1024, 1024, 3), .42), tint([0xdedcd6, 0xe9e7e1, 0xf0eee9], .5 + .4 * s.noise(9, 9, 3)) * (1 - .30 * pits)[..., None], face), face * .003 - pits * .0010, .95 - 0 * face, .8, .3)

# Vertically brushed stainless steel for lift doors, skirts and counters.
s = Surface('hairline', 1.2, 1.2, 512, 151)
hair = .6 * s.noise(256, 3) + .4 * s.noise(170, 9)
s.save(tint([0xb9bbbc, 0xc9cacb, 0xd6d7d7], .5 + .35 * hair), hair * .00012, .30 + .10 * hair + .06 * s.noise(4, 4, 3), 1.0, .05)
