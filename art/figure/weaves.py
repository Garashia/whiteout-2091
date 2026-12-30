"""weaves.webp: fourteen cloths seen from close by, 12 cm a side, one below the other. R height, G and B slope."""
import numpy as np
from PIL import Image
from .core import smoothstep

N = 256
y, x = np.mgrid[0:N, 0:N] / N


def soft(a, r):
    f, k = np.fft.fft2(a), np.fft.fftfreq(N) * N
    return np.real(np.fft.ifft2(f * np.exp(-(k[:, None] ** 2 + k[None] ** 2) * (r / N) ** 2 * 19.7)))


def grain(r, seed=7):
    a = soft(np.random.default_rng(seed + int(r * 10)).random((N, N)), r)
    return (a - a.min()) / (np.ptp(a) + 1e-9)


def stitch(columns=16, rows=22):
    """Stocking stitch: two leaning halves to every loop."""
    u, v = x * columns, y * rows
    s = (u % 1 - .5) * 2
    v = (v + np.abs(s) * .8) % 1
    return np.clip(1 - (np.abs(np.abs(s) - .5) / .5) ** 2.2, 0, 1) * np.clip(1 - (np.abs(v - .5) / .5) ** 2.4, 0, 1)


def twill(n, slope=1):
    return .5 + .5 * np.sin(2 * np.pi * ((x * n + y * n * slope) % 1))


def rope(c, width, turn, phase=0., half=.5):
    """Two strands of stitches that change places every `turn` of the height."""
    out = np.zeros((N, N))
    d = (x - c + .5) % 1 - .5
    for s in (0, .5):
        a = 2 * np.pi * (y * turn + s + phase)
        mid, front = np.sin(a) * width * .27, .5 + .5 * np.cos(a)
        w = width * .27
        q = np.clip(1 - ((d - mid) / w) ** 2, 0, 1) ** .5 * (.55 + .45 * front)
        out = np.maximum(out, q)
    lean = np.cos(2 * np.pi * (y * turn + phase)) * .5
    return out * (.80 + .20 * np.abs(np.sin(np.pi * (y * 22 + d / width * 5 * (.6 + lean)))))


def ribs(n, sharp=.5):
    return np.clip(np.sin(np.pi * ((x * n) % 1)), 0, 1) ** sharp


def layers():
    k = stitch()
    purl = .20 + .12 * stitch(16, 34)
    aran = purl.copy()
    for c, w, t in ((.25, .30, 2), ):
        aran = np.maximum(aran, .25 + .75 * rope(c, w, t))
    # A diamond of travelling stitches beside the rope, and a narrow braid at its edge.
    d = (x - .72 + .5) % 1 - .5
    z = np.abs(((y * 2) % 1) - .5) * 2 * .17
    aran = np.maximum(aran, .2 + .62 * np.exp(-((np.abs(d) - z) / .018) ** 2))
    seed = .5 * np.exp(-(((x * 16) % 1 - .5) ** 2 + ((y * 16 + (np.floor(x * 16) % 2) * .5) % 1 - .5) ** 2) / .07) * (np.abs(d) < z - .02)
    aran = np.maximum(aran, .2 + seed)
    for c in (.49, .97):
        aran = np.maximum(aran, .2 + .6 * rope(c, .09, 6))
    cable = np.maximum(.22 + .25 * k, np.maximum(.2 + .8 * rope(.25, .26, 2), .2 + .8 * rope(.75, .26, 2, .5)))
    return [
        .30 + .20 * twill(40) + .10 * grain(1),                                                          # twill
        .15 + .60 * k + .10 * grain(1.),                                                                 # knit
        .35 + .32 * grain(1.6) + .28 * grain(5),                                                         # wool
        .25 + .30 * twill(34) + .30 * grain(1.2) * (.5 + .5 * np.sin(2 * np.pi * x * 64)),               # denim
        .45 + .22 * grain(9) + .06 * grain(2),                                                           # down
        .42 + .16 * np.clip(grain(2.6) * 2 - .5, 0, 1) + .06 * grain(1),                                 # leather
        .45 + .06 * twill(60) + .10 * grain(7),                                                          # nylon
        .40 + .12 * grain(1.),                                                                           # cotton
        .30 + .40 * np.clip(grain(2.2) * 1.6 - .3, 0, 1) + .25 * grain(4.5),                             # fleece
        .32 + .22 * twill(36) + .10 * grain(1.4),                                                        # check
        .12 + .70 * ribs(8, .55) * (.80 + .20 * k),                                                      # rib
        cable, aran,
        .10 + .75 * ribs(26, .8) * (.9 + .1 * grain(1.5))]                                               # corduroy


def write(path):
    rows = []
    for h, deep in zip(layers(), (1, 2.6, 1.6, 1.4, 1.2, 1.1, .6, .6, 2, 1, 4.2, 4.6, 4.6, 2.4)):
        gx, gy = np.roll(h, -1, 1) - np.roll(h, 1, 1), np.roll(h, -1, 0) - np.roll(h, 1, 0)
        rows.append(np.stack([h, .5 - gx * deep * .9, .5 + gy * deep * .9], -1))
    Image.fromarray((np.clip(np.concatenate(rows), 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=84, method=6)
