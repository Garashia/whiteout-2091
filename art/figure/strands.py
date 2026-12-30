"""Pictures shared by all heads: strands of hair (light, order of strands) and the atlas of faces."""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter1d, gaussian_filter
from .core import *


def strands(path, w=512, h=512, seed=4):
    """R: light on fine strands gathered in small bundles. G: which strand, to break up the gleam. Repeats sideways."""
    r = np.random.default_rng(seed)
    x = np.arange(w)
    wrap = lambda a, s: gaussian_filter1d(a, s, mode='wrap')
    norm = lambda a: (a - a.min()) / (a.max() - a.min())
    fine, mid, wide = (norm(wrap(r.normal(size=w), s)) for s in (1.1, 3.2, 12))
    L = np.zeros((h, w))
    y = np.linspace(0, 1, h)
    for k in range(h):
        # Strands drift slowly sideways on their way down.
        d = 7 * np.sin(y[k] * 5.1) + 3 * np.sin(y[k] * 13)
        q = lambda a, m: np.interp((x + d * m) % w, x, a, period=w)
        L[k] = .46 * q(mid, 1) + .30 * q(fine, 1.2) + .24 * q(wide, .8)
    L = norm(L)
    # Dark partings between bundles.
    cut = np.zeros((h, w))
    for _ in range(46):
        c, ww, a, b = r.uniform(0, w), r.uniform(1.0, 2.6), r.uniform(-.2, .7), r.uniform(.5, 1.3)
        d = 7 * np.sin(y * 5.1) + 3 * np.sin(y * 13) + r.uniform(-6, 6) * y
        dx = (x[None] + d[:, None] - c + w / 2) % w - w / 2
        cut = np.maximum(cut, np.exp(-(dx / ww) ** 2) * (smoothstep(a, a + .15, y) * smoothstep(b, b - .15, y))[:, None] * r.uniform(.4, 1))
    R = np.clip(.30 + .62 * L - .42 * cut, 0, 1)
    G = np.stack([norm(wrap(r.normal(size=w), 2.0))] * h)
    for k in range(h):
        G[k] = np.interp((x + 7 * np.sin(y[k] * 5.1)) % w, x, G[k], period=w)
    im = np.stack([R, G, gaussian_filter(R, 6, mode='wrap')], -1)
    Image.fromarray((im * 255 + .5).astype(np.uint8)).save(path, quality=88, method=6)
