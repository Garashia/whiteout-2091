"""Pictures shared by all heads: strands of hair (light, order of strands) and the atlas of faces."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, gaussian_filter
from .core import *


def strands(path, w=1024, h=256, seed=4):
    """What a brush leaves in hair, repeated sideways. R: tone of fine strands. G: the teeth that cut the bands of light. B: dark lines between bundles."""
    r = np.random.default_rng(seed)
    x = np.arange(w)
    wrap = lambda a, s: gaussian_filter1d(a, s, mode='wrap')
    norm = lambda a: (a - a.min()) / (a.max() - a.min())
    y = np.linspace(0, 1, h)[:, None]
    tone = norm(.5 * norm(wrap(r.normal(size=w), 3)) + .5 * norm(wrap(r.normal(size=w), 14)))
    # Teeth: saw-like, of uneven width and depth, in groups.
    teeth, c = np.zeros(w), 0
    while c < w:
        n = int(r.uniform(7, 26))
        d = r.uniform(.25, 1.0)
        k = np.linspace(0, 1, n, endpoint=False)
        up = r.uniform(.25, .75)
        teeth[np.arange(c, c + n) % w] = d * np.where(k < up, k / up, (1 - k) / (1 - up))
        c += n
    group = norm(wrap(r.normal(size=w), 30))
    teeth = np.clip(.68 * teeth + .32 * group, 0, 1)
    lines = np.zeros((h, w))
    for _ in range(34):
        c0, ww, a, b = r.uniform(0, w), r.uniform(.9, 2.4), r.uniform(-.4, .6), r.uniform(.4, 1.4)
        dx = (x[None] + 10 * np.sin(y * 3 + c0) - c0 + w / 2) % w - w / 2
        lines = np.maximum(lines, np.exp(-(dx / ww) ** 2) * smoothstep(a, a + .2, y) * smoothstep(b, b - .2, y) * r.uniform(.5, 1))
    # A: how high a lock carries its light: plateaus with short slopes between them.
    lie, c = np.zeros(w), 0
    while c < w:
        n = int(r.uniform(34, 95)); lie[np.arange(c, c + n) % w] = r.uniform(.02, 1); c += n
    im = np.stack([np.repeat(tone[None], h, 0), np.repeat(wrap(teeth, .8)[None], h, 0), lines, np.repeat(wrap(lie, 1.2)[None], h, 0)], -1)
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=90, method=6, exact=True)
