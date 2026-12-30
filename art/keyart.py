"""Turn a picture taken in the city into key art for the loading screen.

    python3 art/keyart.py PICTURE.png MASK.png web/assets/ui/art-1.webp [BLUR] [QUALITY]

MASK is white where the visitor stands. What lies behind goes out of focus by BLUR (1 = a portrait,
.3 = the building behind should be recognised), lights glow, flakes pass close to the lens.
"""
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from scipy.signal import fftconvolve

source, mask, out = sys.argv[1:4]
blur = float(sys.argv[4]) if len(sys.argv) > 4 else 1
quality = int(sys.argv[5]) if len(sys.argv) > 5 else 60
im = np.asarray(Image.open(source).convert('RGB'), float) / 255
m = np.asarray(Image.open(mask).convert('L'), float) / 255
H, W = m.shape
k = W / 1600
lin = im ** 2.2


def gb(a, s):
    return np.dstack([nd.gaussian_filter(a[..., c], s) for c in range(a.shape[2])]) if a.ndim == 3 else nd.gaussian_filter(a, s)


def bokeh(a, r):
    r = max(1, int(round(r)))
    y, x = np.mgrid[-r:r + 1, -r:r + 1]
    d = (np.hypot(x, y) <= r + .3).astype(float)
    d /= d.sum()
    wide = lambda c: np.pad(a[..., c], ((40, 40), (40, 40)), 'edge')
    return np.dstack([np.clip(fftconvolve(wide(c), d, 'same')[40:-40, 40:-40], 0, None) for c in range(3)])


# The hole where the visitor stands is filled from round about; bright points become discs.
hard = np.clip(nd.maximum_filter(m, int(7 * k) | 1), 0, 1)
w = 1 - hard
boost = lin * (1 + 7 * np.clip(lin.max(2, keepdims=True) - .45, 0, 1))
fill = gb(boost * w[..., None], 26 * k) / np.maximum(gb(w, 26 * k)[..., None], 1e-3)
bg = boost * w[..., None] + fill * hard[..., None]
y = np.linspace(0, 1, H)[:, None]
near = np.clip((y - .72) / .28, 0, 1)[..., None]  # The ground at the feet is as near as the visitor.
soft = bokeh(bg, 5.2 * blur * k)
soft = soft * (1 - near * .6) + bg * near * .6
a = np.clip(nd.gaussian_filter(m, .7 * k), 0, 1)[..., None]
pic = soft * (1 - a) + lin * a
pic += gb(np.clip(pic - .42, 0, None), 9 * k) * .42 + gb(np.clip(pic - .35, 0, None), 42 * k) * .38
pic += gb(bg, 16 * k) * a * (1 - gb(a, 9 * k)) * 1.1  # Light from behind creeps round the edge.

dice = random.Random(out)


def flakes(n, lo, hi, blurred, strength):
    layer = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(layer)
    for _ in range(n):
        x, v, r = dice.random() * W, dice.random() * H, (lo + (hi - lo) * dice.random() ** 2) * k
        d.ellipse((x - r, v - r * 1.08, x + r, v + r * 1.08), fill=int(255 * strength * (.45 + .55 * dice.random())))
    return np.asarray(layer.filter(ImageFilter.GaussianBlur(blurred * k)), float)[..., None] / 255


snow, body = np.array([.86, .92, 1.0]), 1 - a * .75
fine = flakes(300, .8, 2.3, .6, .8) * body
pic = pic * (1 - fine) + snow * fine * .8
pic += snow * flakes(70, 3, 8, 2.2, .34) * body * .7 + snow * flakes(13, 16, 44, 9, .17) * body * .8

# A filmic shoulder, cool shadows, warm lights, darker corners.
pic = np.clip(pic * 1.18, 0, None)
pic = pic * (1 + pic * .18) / (1 + pic * .55)
g = np.clip(pic, 0, 1) ** (1 / 2.2)
light = g.mean(2, keepdims=True)
g = light + (g - light) * 1.14
g += np.array([-.010, .002, .026]) * (1 - light) ** 2 + np.array([.028, .012, -.022]) * light
g = np.clip(g, 0, 1)
g = g * g * (3 - 2 * g) * .38 + g * .62
x = np.linspace(-1, 1, W)[None]
g *= 1 - .30 * np.clip(np.hypot(x * .85, y * 2 - 1) - .35, 0, 1)[..., None] ** 1.6
Image.fromarray((np.clip(g, 0, 1) * 255).astype('uint8')).save(out, quality=quality, method=6)
