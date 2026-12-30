"""What goes on over the clothes: a hand-knitted beret, a scarf, round glasses, a canvas bag, headphones, and the hood of the cat parka, up or down.

Everything on the head is made in the reference head's millimetres and handed to the build at the end.
"""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from .core import *
from .cloth import Sheet, Top, orient, hood_down
from .hair import Scalp

HEAD = {'Head': 1.}


def tube(P, r, zone, kind, n=10, W=HEAD, flat=1., up=None, wrap=False, shade=1., edge=.8, ends=True, least=8):
    """A round cord along P. `r` may change along it, `flat` presses it across `up`."""
    P = np.asarray(P, float)
    m = len(P)
    T = unit(np.roll(P, -1, 0) - np.roll(P, 1, 0)) if wrap else unit(np.gradient(P, axis=0))
    U = np.broadcast_to(A([0, 0, 1.]) if up is None else np.asarray(up, float), P.shape)
    S = unit(np.cross(T, U)); U = unit(np.cross(S, T))
    a = 2 * np.pi * np.arange(n) / n
    r = np.broadcast_to(np.asarray(r, float), (m,)).copy()
    if ends and not wrap:
        P = np.vstack([P[:1], P, P[-1:]]); S = np.vstack([S[:1], S, S[-1:]]); U = np.vstack([U[:1], U, U[-1:]]); r = np.r_[.01, r, .01]
    G = P[:, None] + (S[:, None] * np.cos(a)[None, :, None] + U[:, None] * (np.sin(a) * flat)[None, :, None]) * r[:, None, None]
    if wrap:
        G = np.concatenate([G, G[:1]])
    s = Sheet(G, zone, kind, shade, True, None, edge, least=least)
    s.W = weigh(G, W)
    return s


def weigh(P, W):
    return {k: np.broadcast_to(v(P) if callable(v) else np.asarray(v, float), P.shape[:2]).copy() for k, v in W.items()}


def ring(c, r, n, m, zone, kind, axis=(1, 0, 0), thick=4., W=HEAD, least=8, **k):
    """A closed hoop."""
    ax = unit(A(axis, float)); a = unit(np.cross(ax, [0, 0, 1.])); b = np.cross(a, ax)
    t = 2 * np.pi * np.arange(n) / n
    return tube(A(c) + (a * np.cos(t)[:, None] + b * np.sin(t)[:, None]) * r, thick, zone, kind, m, W, up=ax, wrap=True, least=least, **k)


def lathe(c, axis, profile, zone, kind, n=32, W=HEAD, shade=None, least=8):
    """A turned part: (radius, height along the axis)."""
    ax = unit(A(axis, float)); a = unit(np.cross(ax, [0, 0, 1.])); b = np.cross(a, ax)
    t = 2 * np.pi * np.arange(n) / n
    d = a * np.cos(t)[:, None] + b * np.sin(t)[:, None]
    G = A(c) + d[None] * A([p[0] for p in profile])[:, None, None] + ax * A([p[1] for p in profile])[:, None, None]
    s = Sheet(G, zone, kind, 1. if shade is None else A(shade)[:, None], True, None, .8, least=least)
    s.W = weigh(G, W)
    return s


# ---------------------------------------------------------------- the beret
BERET = dict(front=1617., back=1578., tilt=13., band=25., fall=-118.)


def beret(face, seed=5):
    """Knitted as a hand would: 76 stitches of ribbing, a round that doubles them, a bag of soft wool, and a crown drawn together into a stalk.
    The ribbing sits level with the hairline and dips to her right; the bag is far too wide for the head, so it stands up a little over the
    left temple and sinks over the band on the right and behind. Nothing in it is flat or round."""
    r = np.random.default_rng(seed)
    h = Scalp(face, .42, top=5, back=8, side=1)
    n = 128
    a = np.linspace(-180, 180, n, endpoint=False)
    c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
    mid, half = (BERET['front'] + BERET['back']) / 2, (BERET['front'] - BERET['back']) / 2
    low = mid + half * c + BERET['tilt'] * s                                     # height of the lower edge at each azimuth
    R = np.stack([s, -c, 0 * s], -1)
    rib = .55 * np.cos(np.radians(a) * 38)
    # The band: turned under, up its outside, drawn in where the bag begins.
    rows = [h.at(a, low + dz, off) for dz, off in ((9, -1.5), (3, 1.5), (-1, 4.0), (1, 6.6), (7, 7.8), (14, 7.6), (20, 6.8), (BERET['band'], 5.6))]
    rows = [p + R * (rib * (i > 1))[:, None] for i, p in enumerate(rows)]
    B = rows[-1]
    droop = np.exp(-((((a - BERET['fall']) + 180) % 360 - 180) / 78.) ** 2)          # the side it falls to
    lean = np.exp(-((((a - 38.) + 180) % 360 - 180) / 60.) ** 2)                      # over the left temple it stands up instead
    top = A([-16., 34., 1705.])
    # From the band outwards, over the fullest line, and in to the crown.
    out = 11 + 29 * droop + 5 * lean
    sink = -9 + 36 * droop - 4 * lean                                            # over the brow the ribbing stays in sight
    K1 = B + R * (out * .62)[:, None] + A([0, 0, 1.]) * (1 - sink * .55)[:, None]
    K2 = B + R * out[:, None] + A([0, 0, 1.]) * (13 - sink * .70)[:, None]
    K3 = B + R * (out * .84)[:, None] + A([0, 0, 1.]) * (32 - sink * .48 + 5 * lean)[:, None]
    inw = lambda q, lift: lerp(B + R * (out * .55)[:, None], top, q) * [1, 1, 0] + A([0, 0, 1.]) * (lerp(B[:, 2] + 32 - sink * .48, top[2], q) + lift)[:, None]
    K4, K5, K6 = inw(.36, 13 + 4 * lean - 3 * droop), inw(.66, 10 - 2 * droop), inw(.90, 1.5)
    ctl = np.stack([B, K1, K2, K3, K4, K5, K6, np.tile(top - [0, 0, 1.5], (n, 1))])
    t = np.linspace(0, 1, 31)[1:]
    C = np.stack([spline(ctl[:, j], 61) for j in range(n)], 1)[::2][1:]
    # Gathers rise out of the band and die away; long soft folds hang on the low side; the crown is drawn into pleats.
    ph = np.cumsum(r.uniform(.6, 1.4, n)); ph = ph / ph[-1] * 2 * np.pi
    g1 = np.cos(ph * 31) * (1.7 * bell(t, .10, .11))[:, None]
    g2 = np.cos(ph * 9 + 1.1 + 1.2 * t[:, None]) * (4.0 * bell(t, .34, .20))[:, None] * (.25 + .95 * droop) + np.cos(ph * 5 + 4 - 1.5 * t[:, None]) * (2.4 * bell(t, .45, .24))[:, None]
    g3 = np.cos(np.radians(a) * 12 + t[:, None] * 2.6) * (1.5 * bell(t, .86, .10))[:, None]
    N = normals(C.reshape(-1, 3), quads(30, n, True)).reshape(C.shape)
    if (N * (C - [0, 20, 1600.])).sum() < 0:
        N = -N
    C = C + N * (g1 + g2 + g3)[..., None]
    G = np.concatenate([np.stack(rows), C])
    # The bag never goes inside the hair.
    e, u = h.dome(G.reshape(-1, 3))
    G = (G.reshape(-1, 3) + u * np.maximum(0, 4.5 - e)[:, None] * np.repeat(np.r_[np.zeros(8), smoothstep(0, .12, t)], n)[:, None]).reshape(G.shape)
    low_ = np.r_[.5, .6, .75, .95, 1, 1, .92, .62, lerp(.62, 1., smoothstep(.02, .16, t)) * lerp(1, .86, smoothstep(.86, 1, t))]
    sh = low_[:, None] + np.vstack([np.zeros((8, n)), .11 * g2 / 4 + .10 * g1 - .16 * droop * bell(t, .10, .09)[:, None]])
    s1 = Sheet(G, 'accent', 'knit', np.clip(sh, .2, 1), True, HEAD, .95, least=4)
    s1.zones = [(0, 7, 'accent', 'rib')]
    # Rounds of decreasing swirl towards the crown.
    for k in range(8):
        s1.marks.append(([(((k / 8 * n) + (i - 20) * .55) % n, i) for i in range(20, 38)], 1.6, .32, 1))
    s1.marks.append(([(0, 7.2), (n, 7.2)], 1.8, .55, 1))
    f = [([(u0, .22), (u0 + d * .4, .34), (u0 + d, .52)], w, .055) for u0, d, w in ((.10, .02, 9), (.17, -.02, 8), (.24, .03, 9), (.055, .015, 7), (.31, .02, 6), (.84, -.02, 6))]
    s1.fold = (f, 640., 260., np.repeat((np.arange(n) / n)[None], len(G), 0), np.repeat(np.linspace(0, 1, len(G))[:, None], n, 1))
    # The stalk: the last eight stitches, knitted on for a few rounds.
    q = top + [0, 0, -2]
    stalk = tube([q, q + [-.5, .6, 5], q + [-1.6, 1.4, 10], q + [-3.2, 1.6, 14]], [4.6, 3.6, 3.3, 2.9], 'accent', 'knit', 12, HEAD, up=(0, 1, 0), shade=.96, least=4)
    return [s1, stalk]


# ---------------------------------------------------------------- the others
def specs(face):
    """Round wire glasses."""
    out = []
    y = lambda x: -91.0 + .0036 * x * x
    for s in (1, -1):
        c = A([s * 36.5, 0, 1533.])
        t = 2 * np.pi * np.arange(48) / 48
        P = np.stack([c[0] + 26 * np.cos(t), y(c[0] + 26 * np.cos(t)), c[2] + 24.5 * np.sin(t)], -1)
        out.append(tube(P, .95, 'metal', 'metal', 8, up=(0, 1, 0), wrap=True, least=2))
        x = np.linspace(62, 80, 9)
        P = np.vstack([np.stack([s * x, y(x) + 0 * x, 1540 + 0 * x], -1)[:5], [(s * 77, -50, 1541), (s * 82, -10, 1543), (s * 81, 14, 1543), (s * 79, 24, 1532)]])
        out.append(tube(spline(P, 22), 1.3, 'metal', 'metal', 6, least=4))
        out.append(tube(np.stack([s * A([13.5, 11, 10]), A([-90, -85, -81]), A([1530, 1526, 1520.])], -1), .9, 'metal', 'metal', 6, least=4))
    t = np.linspace(-1, 1, 11)
    out.append(tube(np.stack([t * 11.5, -91.5 - 2.4 * (1 - t ** 2), 1536 + 4.2 * (1 - t ** 2)], -1), 1.2, 'metal', 'metal', 8, up=(0, 1, 0), least=2))
    return out


def phones(face):
    """Headphones: a padded band, turned cups, and a ring that glows."""
    out = []
    h = Scalp(face, .72, top=10, back=12, side=3)
    t = np.linspace(-1, 1, 45)
    g = t * np.radians(96)
    top = h.over((0, 6))[0][2] + 4
    P = np.stack([101 * np.sin(g) * lerp(1, .985, np.abs(t)), 8 + 0 * t, 1552 + (top - 1552) * np.cos(g) * lerp(1, 1.0, np.abs(t))], -1)
    e, u = h.dome(P); P = P + u * np.maximum(0, 6 - e)[:, None]
    w = lerp(9, 6.5, np.abs(t) ** 2)
    out.append(tube(P, w, 'accent', 'leather', 14, up=(0, 1, 0), flat=1.5, least=2))
    p = tube(P[8:-8] - u[8:-8] * 4.0, w[8:-8] * .92, 'trim', 'fleece', 12, up=(0, 1, 0), flat=1.4, least=4); out.append(p)
    for s in (1, -1):
        c = A([s * 86, 6, 1531]); ax = (s, -.10, .06)
        out.append(lathe(c, ax, [(18, 1), (27, -1), (33.5, 3), (35.5, 8), (34, 13), (29, 15)], 'trim', 'leather', 36, least=4))                                          # cushion
        out.append(lathe(c, ax, [(29, 14), (33, 15), (34.5, 20), (33, 26), (28.5, 29.5), (27.5, 29)], 'accent', 'leather', 36, least=4))
        out.append(lathe(c, ax, [(27.6, 28.6), (26.6, 30.6), (24.2, 30.8), (23.2, 29)], 'glow', 'nylon', 36, least=4))
        out.append(lathe(c, ax, [(23.4, 28.6), (22, 29.6), (12, 31.6), (.01, 32.2)], 'metal', 'metal', 36, least=4))
        out.append(tube(A([(s * 101, 8, 1552), (s * 107, 8, 1562), (s * 106, 8, 1574)]), 4.2, 'metal', 'metal', 8, up=(0, 1, 0), least=2))
    return out


def scarf(b):
    """Wound twice round the neck, one end down the front, with a fringe."""
    out = []
    k = b.k
    y0 = 24.
    g = np.linspace(0, 2 * np.pi, 72, endpoint=False)
    s, c = np.sin(g), np.cos(g)
    for j, (rx, rf, rb, z, dip, back, r, sq) in enumerate(((92, 92, 70, 1382, 26, 12, 24, 1.05), (82, 86, 62, 1409, 15, 10, 21, 1.0))):
        P = np.stack([rx * s, y0 - np.where(c > 0, rf, rb) * c, z - dip * np.maximum(c, 0) ** 1.5 + back * np.maximum(-c, 0) + 4 * np.sin(g * 2 + 1 + j)], -1) * k
        T = tube(P, r * k, 'accent', 'knit', 24, up=(0, 0, 1), flat=sq, wrap=True, least=4)
        a = 2 * np.pi * np.arange(24) / 24
        cen = np.concatenate([P, P[:1]])[:, None]
        gg = np.r_[g, 2 * np.pi][:, None]
        T.P = cen + (T.P - cen) * (1 + .10 * np.sin(a * 3 + gg * 2 + j) + .06 * np.sin(a * 5 - gg * 3))[..., None]
        T.shade = np.clip(.92 + .10 * np.sin(a * 3 + gg * 2 + j) + .22 * np.sin(a)[None] * (-1 if True else 1) * 0 + 0 * gg, .3, 1)
        T.W = {'Neck': np.full(T.P.shape[:2], .35), 'Chest': np.full(T.P.shape[:2], .65)}
        out.append(T)
    t = Top(b, 'accent', 'knit', 950, ease=((0, 16), (3, 24), (6, 26), (10, 24)), neck=.6, sleeves=False, loose=.2)
    m = len(t.sheets)
    for x0, x1, z0, z1, lift in ((30, 86, 1346, 1118, 10), (8, 58, 1340, 1210, 5)):
        p = t.patch(x0, x1, z0, z1, lift=lift, zone='accent', kind='knit', n=(16, 6), lines=False, shape=lambda X, Y, u, z: (u + 5 * np.sin(Y * 4) * X, z))
        p.borders += [('lr', 1.4, 2.0, .5, 1), ('b', 20, 2.0, .5, 1), ('b', 27, 9, 1., 2)]
        for i in range(9):
            u = lerp(x0 + 3, x1 - 3, i / 8)
            t.line([(u, z1 + 2), (u + (-1) ** i * 1.4, z1 - 13), (u + (-1) ** (i // 2) * 2.2, z1 - 27)], width=4.6, lift=lift * .6, zone='accent', kind='wool', shade=.95, tube=True, n=6)
    kn = t.patch(14, 74, 1366, 1322, lift=20, zone='accent', kind='knit', n=(6, 6), lines=False)
    kn.borders += [('lr', 1.4, 2.0, .5, 1)]
    return out + t.sheets[m:]


def tote(b):
    """A canvas bag from the left shoulder: two handles, a body that sags a little, a leather tag."""
    k = b.k
    out = []
    o = A([176., 66., 0.]); n = unit(A([.93, .36, 0])); w = unit(np.cross([0, 0, 1.], n))
    hang = {'Hips': lambda P: smoothstep(1150 * k, 1020 * k, P[..., 2]), 'Chest': lambda P: 1 - smoothstep(1150 * k, 1020 * k, P[..., 2])}
    a = 2 * np.pi * np.arange(48) / 48
    rows, sh = [], []
    for z, half, deep, s in ((1040, 146, 25, .5), (1052, 150, 30, .62), (1052, 153, 32, 1), (1044, 153, 33, 1), (980, 152, 40, 1), (900, 150, 46, 1), (820, 147, 46, .97), (782, 142, 42, .92), (770, 132, 34, .8), (768, 60, 14, .7)):
        e = lambda q, p: np.sign(q) * np.abs(q) ** p
        X, Y = e(np.cos(a), .42) * half, e(np.sin(a), .62) * deep
        sag = -10 * (1 - (X / half) ** 2) * (z > 1000)
        rows.append(o + w * X[:, None] + n * Y[:, None] + A([0, 0, 1.]) * (z + sag + 2.5 * np.cos(a * 4) * (900 < z < 1000))[:, None]); sh.append(s)
    body = Sheet(A(rows) * k, 'accent', 'cotton', A(sh)[:, None], True, None, .9, least=4)
    body.borders += [('t', 26, 2, .5, 1)]
    body.W = weigh(body.P, hang)
    out.append(body)
    for sd in (1, -1):
        P = []
        for t in np.linspace(0, 1, 27):
            x = lerp(-62, 62, t)
            # Up from the bag, over the shoulder close to the neck side of the arm, and down again.
            f = np.sin(np.pi * t)
            up = 1 - (1 - f) ** 2.2
            base = o + w * x + n * (30 * sd)
            P.append(lerp(base + [0, 0, 1000.], A([124 + 4 * sd, 20 + x * .26, 1366.]), up) if True else None)
        s = tube(A(P) * k, 9 * k, 'trim', 'leather', 8, up=n, flat=.28, least=2); s.W = weigh(s.P, hang)
        out.append(s)
    tag = o + n * 50
    G = A([[tag + w * x + A([0, 0, z]) for x in np.linspace(58, 104, 5)] for z in np.linspace(960, 926, 5)]) * k
    s = Sheet(G, 'trim', 'leather', 1., False, None, .9, least=4); s.W = weigh(G, hang); s.borders += [('tblr', 2, 1.2, .5, 1)]
    out.append(orient(s, np.broadcast_to(n, G.shape)))
    return out


def ear(c, up, face, size=1., W=HEAD, zone='top'):
    """A soft cat's ear: a hollow triangle with a rounded back and a pink front."""
    up, f = unit(A(up, float)), unit(A(face, float)); f = unit(f - up * (f @ up)); x = np.cross(up, f)
    a = 2 * np.pi * np.arange(24) / 24
    t = np.linspace(0, 1, 9)
    w = 36 * size * (1 - t ** 1.5) ** .85 + .3
    G = A([A(c) + up * (62 * size * q - 10 * (1 - q)) + (x * np.cos(a)[:, None] * ww - f * (np.maximum(np.sin(a), 0)[:, None] * ww * .52 - np.minimum(np.sin(a), 0)[:, None] * ww * -.10)) - f * 9 * q ** 2 for q, ww in zip(t, w)])
    s = Sheet(G, zone, 'fleece', 1., True, weigh(G, W), .95, least=4)
    u = np.linspace(-1, 1, 9)
    I = A([A(c) + up * (62 * size * q - 6) + x * (u * ww * .70)[:, None] + f * (ww * .13 + 1.6 - 3.5 * (1 - u ** 2) * (1 - q))[:, None] - f * 9 * q ** 2 for q, ww in zip(np.linspace(.06, .84, 8), np.interp(np.linspace(.06, .84, 8), t, w))])
    i = Sheet(I, 'inner', 'fleece', np.broadcast_to(lerp(.72, 1, np.linspace(0, 1, 8))[:, None], (8, 9)), False, weigh(I, W), .6, least=4)
    return [s, orient(i, np.broadcast_to(f, I.shape))]


def hood_up(face):
    """The parka's hood drawn over the head: a deep soft arch round the face, full behind."""
    nr, nc = 29, 49
    t = np.linspace(0, 1, nr)
    S = spline(A([(0, -66, 1692), (0, -20, 1709), (0, 40, 1706), (0, 98, 1668), (0, 131, 1604), (0, 138, 1540), (0, 128, 1460), (0, 108, 1372)]), nr)
    F = np.stack([curve([0, .5, 1], [84, 96, 60], t), curve([0, .5, 1], [-60, -10, 62], t), curve([0, .5, 1], [1386, 1372, 1366], t)], -1)
    G = []
    for i in range(nr):
        p = np.linspace(-1, 1, nc)
        al = (1 - np.abs(p)) * np.pi / 2
        h = np.sin(al) ** .92
        wide = lerp(F[i, 0], curve([0, .25, .6, 1], [121, 126, 122, 100], t[i]), smoothstep(0, .42, h))
        G.append(np.stack([np.sign(p) * wide * np.cos(al) ** .72, lerp(F[i, 1], S[i, 1], h), lerp(F[i, 2], S[i, 2], h)], -1))
    G = A(G)
    for q in range(2):
        G[:, 1:-1] = .5 * G[:, 1:-1] + .25 * (G[:, 2:] + G[:, :-2])
    fold_ = 3.0 * np.sin(t[:, None] * 17 + np.abs(np.linspace(-1, 1, nc)) * 5) * smoothstep(.55, .95, np.abs(np.linspace(-1, 1, nc))) * smoothstep(.12, .4, t)[:, None]
    cen = A([0, 30, 1540.]); d = unit(G - cen)
    G = G + d * fold_[..., None]
    W = {'Head': lambda P: smoothstep(1395, 1450, P[..., 2]), 'Neck': lambda P: 1 - smoothstep(1395, 1450, P[..., 2])}
    s = Sheet(G, 'top', 'fleece', np.clip(1 + fold_ * .05, .6, 1), False, weigh(G, W), .95, least=4)
    s.marks += [([(24, 0), (24, nr - 1)], 2., .6, 1)]
    orient(s, d)
    rim = tube(np.vstack([G[0] + d[0] * -1]), 6.5, 'trim', 'rib', 10, up=(0, 1, 0), least=2); rim.W = weigh(rim.P, W)
    # The lining stands a little inside, so that one looks into the hood and not through it.
    L = G + d * -7; L[0] = G[0] + d[0] * -3
    l = Sheet(L, 'inner', 'fleece', np.broadcast_to(lerp(.88, .45, smoothstep(0, .5, t))[:, None], (nr, nc)), False, weigh(L, W), .3, least=4)
    orient(l, -d)
    out = [s, rim, l]
    for q in (1, -1):
        out += ear((q * 66, 4, 1683), (q * .50, .02, .86), (q * .10, -1, .08), 1.0, HEAD)
    return out


def hood_back(b):
    """The same hood let down on the back, its ears still up."""
    from .wear import parka
    c = parka(b)
    s = hood_down(c, 'top', 'fleece', 'inner', 1.06)
    P = s.P
    out = [s]
    for q in (1, -1):
        # On the back of the bag, a hand's breadth apart, hanging with their pink side out.
        d = np.abs(P[..., 0] - q * 50 * b.k) + .6 * np.abs(P[..., 2] - 1352 * b.k) - .8 * P[..., 1]
        at = P.reshape(-1, 3)[np.argmin(d)]
        out += ear(at + A([0, -3, 6.]) * b.k, (q * .50, .42, -.76), (q * .10, 1, .42), .92 * b.k, {'Chest': 1.})
    return out


ON_HEAD = dict(beret=beret, specs=specs, phones=phones, nekohood=hood_up)
ON_BODY = dict(scarf=scarf, tote=tote, nekodown=hood_back)


def extras(b, face, which=None):
    """All of them as named lists of sheets in the body's own millimetres."""
    out = {}
    for n, f in ON_HEAD.items():
        if which is None or n in which:
            out[n] = f(face)
            for s in out[n]:
                s.P = b.place_head(s.P)
    for n, f in ON_BODY.items():
        if which is None or n in which:
            out[n] = f(b)
    return out
