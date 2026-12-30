"""What people wear. Every outfit is a function of a build and returns sheets; patterns are shared by the visitor and by the town."""
import numpy as np
from .core import *
from .cloth import Top, Trousers, boots, hands, Sheet, Form, finish, emit, orient, hem, GRID, trunk_weights, b_neck
from . import folds as fold

SKIN_PIT = {}


def rolled(t, zone=None, high=62., kind='rib', out=9.):
    """A roll neck."""
    t.collar([(-2, -10), (1, 6), (3, high * .55), (3, high * .9), (6, high), (out + 2, high * .96), (out + 5, high * .55), (out + 5, high * .18), (out + 1, high * .08), (out - 3, high * .16)], zone, kind, n=48, neck=.8, rows=16, W=None)


def crew(t, zone=None, high=16., kind='rib'):
    t.collar([(-1, -9), (4.5, -5), (4, high * .5), (2.5, high), (-2.5, high * .9), (-4, high * .3)], zone, kind, n=48, neck=.3)


def usual(b):
    """A long charcoal coat over an ivory roll neck, narrow trousers, ankle boots."""
    k = Top(b, 'inner', 'knit', 850, ease=((0, 4), (2, 6), (4, 7), (7, 9), (10, 8)), neck=.35, sleeves=False, loose=.6, seed=4)
    rolled(k)
    c = Top(b, 'top', 'wool', 470, ease=((0, 12), (2, 14), (4, 22), (7, 26), (10, 26)), neck=.55, flare=.16, waves=(5, 8., .4), loose=1.0, waist=.0, seed=2, legs=.55,
            open_=((0, 34), (3, 44), (7, 26), (10, 34), (16, 60)), sleeve=((0, 17), (.4, 17), (1, 16), (1.95, 15)), thick=5.)
    lapel(c)
    for s in (1, -1):
        c.patch(s * 95, s * 215, 905, 868, lift=4.5, n=(4, 8), shape=lambda X, Y, x, z, s=s: (x, z - 14 * X))
    c.belt_loops = None
    q = Trousers(b, 'low', 'twill', ease=((0, 4), (.15, 5), (.5, 5), (1, 8), (1.5, 9), (2, 10)), loose=.8, stack=.9)
    return k.sheets + c.sheets + q.sheets + boots(b, 95., heel=30, slim=.6)


def lapel(t, wide=62., drop=6.0, zone=None, kind=None):
    """Collar and lapels in one piece: a fall that narrows down the opening."""
    n = 64
    # Columns run round the neck and on down both edges of the opening; rows go over the fold to the outer edge.
    P, sh = t.P, t.S
    ncol = P.shape[1]
    down = int(np.argmin(np.abs(t.S.mean(1) - drop)))
    L = np.concatenate([P[down:0:-1, 0], P[0], P[1:down + 1, -1]])
    pick = np.linspace(0, len(L) - 1, 97)
    path = spline(L, 97)
    c = np.arange(97)
    mid = 48.
    a = np.abs(c - mid) / mid
    # Outwards along the cloth.
    out = unit((path - [0, 16, 0]) * [1, 1, .15])
    sideways = np.where((path[:, 0] >= 0)[:, None], 1, -1) * A([1., 0, 0])
    front = smoothstep(.42, .56, a)[:, None]
    fall = unit(lerp(out * .55 + A([0, 0, -1.]), sideways * 1.0 + A([0, .30, .12]), front))
    w = np.interp(a, [0, .30, .42, .455, .47, .62, .85, 1], [52, 56, 66, 70, wide * 1.02, wide * 1.12, wide * .62, 4]) * t.b.k
    up = np.interp(a, [0, .3, .45, .6, 1], [26, 24, 12, 4, 0]) * t.b.k
    rows, shade = [], []
    for h, f, r, q in ((0., .0, 0, .55), (.55, .0, 2.0, .7), (1.0, .02, 5.5, .95), (1.02, .16, 9.5, 1), (.75, .40, 10.5, 1), (.45, .70, 10, 1), (.2, .94, 9.0, 1), (.15, 1.0, 6.5, .9), (.15, .97, 3.0, .5)):
        rows.append(path + A([0, 0, 1.]) * (up * h)[:, None] + fall * (w * f)[:, None] + out * (r * t.b.k + 1.5 * front[:, 0] * 0)[:, None] if np.ndim(r) else path + A([0, 0, 1.]) * (up * h)[:, None] + fall * (w * f)[:, None] + out * r * t.b.k)
        shade.append(np.full(97, q))
    G = A(rows)
    W = {}
    ks = [k_ for k_ in t.W]
    for k_ in ks:
        v = t.W[k_]
        W[k_] = np.tile(np.interp(np.linspace(0, len(L) - 1, 97), np.arange(len(L)), np.concatenate([v[down:0:-1, 0], v[0], v[1:down + 1, -1]])), (len(G), 1))
    s = Sheet(G, zone or t.zone, kind or t.kind, A(shade), False, W, .95)
    t.sheets.append(orient(s, np.broadcast_to(out, G.shape)))
    return s


OUTFITS = dict(usual=usual)
