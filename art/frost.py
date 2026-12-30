"""Ferns of frost on a window pane, for the corners of the interface's panels.

    python3 art/frost.py web/assets/ui/frost.webp
"""
import math
import random
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SIZE, OVER = 460, 3
R = random.Random(2091)
im = Image.new('L', (SIZE * OVER, SIZE * OVER), 0)
draw = ImageDraw.Draw(im)


def grow(x, y, a, length, width, depth, bend):
    """One stem with its needles; the longer needles are stems themselves."""
    step, n = 5 * OVER, int(length / 5)
    for k in range(n):
        t = k / max(1, n)
        nx, ny = x + math.cos(a) * step, y + math.sin(a) * step
        far = math.hypot(SIZE * OVER - nx, ny) / (SIZE * OVER)
        tone = int(235 * max(0, 1 - far * 1.05) ** .8 * (1 - t * .55))
        if tone < 6:
            return
        draw.line((x, y, nx, ny), fill=max(tone, 8), width=max(1, round(width * OVER * (1 - t * .7))))
        a += bend + (R.random() - .5) * .05
        x, y = nx, ny
        if depth and k % 2 == 0:
            for s in (-1, 1):
                if R.random() < .84:
                    reach = length * (.44 if depth > 1 else .30) * (1 - t) ** .8 * (.55 + R.random() * .6)
                    if reach > 7:
                        grow(x, y, a + s * (math.pi / 3 + (R.random() - .5) * .12), reach, width * .55, depth - 1, s * -.012)


edge = SIZE * OVER
for k in range(15):  # From the two sides that meet in the top right corner, inwards.
    t = R.random() ** 1.5
    if k % 2:
        grow(edge * (1 - t * .85), -4, math.pi / 2 + (R.random() - .35) * .9, (110 + R.random() * 190 * (1 - t)) * OVER / 2, 2.4, 3, (R.random() - .5) * .05)
    else:
        grow(edge + 4, edge * t * .85, math.pi + (R.random() - .65) * .9, (110 + R.random() * 190 * (1 - t)) * OVER / 2, 2.4, 3, (R.random() - .5) * .05)

# Light from the upper left on the raised ice, over a breath of mist.
a = np.asarray(im.filter(ImageFilter.GaussianBlur(1.1)).resize((SIZE, SIZE), Image.LANCZOS), float) / 255
mist = np.asarray(im.filter(ImageFilter.GaussianBlur(34)).resize((SIZE, SIZE), Image.LANCZOS), float) / 255
gy, gx = np.gradient(a)
light = np.clip(.72 - (gx + gy) * 1.9, .25, 1.25)
alpha = np.clip(a * light * .40 + mist * .34, 0, 1)
rgba = np.dstack([np.full_like(a, 236), np.full_like(a, 243), np.full_like(a, 250), alpha * 255]).astype('uint8')
Image.fromarray(rgba).save(sys.argv[1], quality=52, alpha_quality=62, method=6)
