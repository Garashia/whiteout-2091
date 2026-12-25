"""Periodic height fields and colour helpers shared by surfaces.py and paving.py."""
import numpy as np
from PIL import Image


def smooth(t):
    return t * t * (3 - 2 * t)


def step(a, b, v):
    return smooth(np.clip((v - a) / (b - a), 0, 1))


class Surface:
    out = None  # folder for save()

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
        Image.fromarray((srgb[::-1] * 255).astype(np.uint8)).save(self.out / f'{self.name}.webp', quality=quality, method=6)
        n = np.stack([.5 - .5 * dx * k, .5 - .5 * dy * k, np.clip(rough, .02, 1)], -1)
        Image.fromarray((np.clip(n[::-1], 0, 1) * 255).astype(np.uint8)).save(self.out / f'{self.name}_n.webp', quality=quality + 4, method=6)
        size = sum((self.out / f'{self.name}{s}.webp').stat().st_size for s in ('', '_n')) / 1024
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
