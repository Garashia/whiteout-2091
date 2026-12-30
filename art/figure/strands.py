"""Pictures shared by all heads: strands of hair (light, order of strands) and the atlas of faces."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, gaussian_filter
from .core import *


def strands(path, w=1024, h=256, seed=4):
    """What a brush leaves in hair, repeated sideways. R: broad strokes, each with one firm and one soft edge. G: how far down each stroke
    carries the light. B: a few thin lines between bundles. A: a height of its own for every lock."""
    r = np.random.default_rng(seed)
    x = np.arange(w)
    wrap = lambda a, s: gaussian_filter1d(a, s, mode='wrap')
    y = np.linspace(0, 1, h)[:, None]

    def strokes(lo, hi, firm):
        """Strokes side by side: the tone jumps at one edge and runs out towards the other."""
        out, c = np.zeros(w), 0
        while c < w:
            n = int(r.uniform(lo, hi)); k = np.linspace(0, 1, n, endpoint=False); d = r.uniform(.35, 1.)
            if r.random() < .5: k = 1 - k
            out[np.arange(c, c + n) % w] = d * (1 - k) ** 1.3 + (1 - d) * .5
            c += n
        return wrap(out, firm)
    tone = np.clip(.70 * strokes(80, 230, 2.4) + .22 * strokes(30, 80, 1.8) + .08 * strokes(8, 18, .9), 0, 1)
    tone = (tone - tone.min()) / (tone.max() - tone.min())
    reach = .74 * strokes(50, 170, 1.6) + .26 * strokes(22, 50, 1.2)
    reach = (reach - reach.min()) / (reach.max() - reach.min())
    lines = np.zeros((h, w))
    for _ in range(18):
        c0, ww, a, b = r.uniform(0, w), r.uniform(.9, 1.8), r.uniform(-.2, .6), r.uniform(.5, 1.4)
        dx = (x[None] + 9 * np.sin(y * 3 + c0) - c0 + w / 2) % w - w / 2
        lines = np.maximum(lines, np.exp(-(dx / ww) ** 2) * smoothstep(a, a + .25, y) * smoothstep(b, b - .25, y) * r.uniform(.5, 1))
    lie, c = np.zeros(w), 0
    while c < w:
        n = int(r.uniform(40, 110)); lie[np.arange(c, c + n) % w] = r.uniform(.02, 1); c += n
    im = np.stack([np.repeat(tone[None], h, 0), np.repeat(reach[None], h, 0), lines, np.repeat(wrap(lie, 8)[None], h, 0)], -1)
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=90, method=6, exact=True)
