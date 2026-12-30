"""What Shima wears. One clear shape seen from across the street: a round cream cape over a dark bell of a skirt, and behind it two long
dark ribbons with pale edges. A long-tailed tit is drawn like that, a white ball and a long tail, and nobody needs to be told.

Three colours and one spark: cream, charcoal, tan; the blue of haskap berries only at the throat, where it answers her eyes. The cape is
cut as it lies when the arms hang down and is then turned back into the pattern through its own weights, so that it hangs right in the game.
"""
import numpy as np
from .core import *
from .cloth import Top, Sheet, boots, hands, orient
from .wear import skirt, tights
from .extras import tube, lathe
from .face import paint, facing
from .head import C as HC

REST = 73.                                                  # degrees below the horizon at which arms hang in web/pose.js
one = lambda b: {b: 1.}


def unskin(b, P, W):
    """Where a point has to be cut so that the lowered arm brings it to P."""
    P = np.asarray(P, float); s = P.shape; P = P.reshape(-1, 3)
    M, t = np.tile(np.eye(3), (len(P), 1, 1)), np.zeros_like(P)
    for side, sg in (('Left', 1), ('Right', -1)):
        w = W.get(side + 'UpperArm')
        if w is None: continue
        w = np.broadcast_to(w, s[:-1]).reshape(-1); R = rot('y', sg * (REST - b.m['arm'])); J = b.J['UpperArm'] * [sg, 1, 1]
        M += w[:, None, None] * (R - np.eye(3)); t += w[:, None] * (J - R @ J)
    return np.linalg.solve(M, (P - t)[..., None])[..., 0].reshape(s)


# ---------------------------------------------------------------- down: trimmings and pompoms
def tufts(P, N, D, size, zone='white', bone=None, shade=1., seed=3, bend=.5, wide=.62):
    """Small tapering tufts, one at every point: N away from the body, D the way they lie. They are lit as the surface they stand on, so that
    down stays one quiet white mass and only its outline is ragged."""
    r = np.random.default_rng(seed); n = len(P)
    size = np.broadcast_to(size, n) * r.uniform(.72, 1.25, n); N = unit(N); D = unit(D + r.normal(0, .16, (n, 3)))
    S = unit(np.cross(D, N)); U = np.cross(S, D)
    t = A([0, .34, .70, 1.]); w = A([.80, 1., .62, .02]) * wide / 2
    c = P[:, None] + D[:, None] * (t[None, :, None] * size[:, None, None]) + U[:, None] * ((np.sin(t * 2.4) * .30 - t ** 2 * bend * .4)[None, :, None] * size[:, None, None])
    ring = A([[1, 0], [0, .55], [-1, 0], [0, -.35]])
    V = c[:, :, None] + (S[:, None, None] * ring[None, None, :, :1] + U[:, None, None] * ring[None, None, :, 1:]) * (w[None, :, None, None] * size[:, None, None, None])
    F = tris(quads(4, 4, True)); m = 16
    F = (F[None] + np.arange(n)[:, None, None] * m).reshape(-1, 3)
    V = V.reshape(-1, 3); Nn = np.repeat(N, m, 0)
    sh = shade * np.tile(np.repeat(A([.80, .95, 1., 1.]), 4), n) * np.repeat(r.uniform(.95, 1.03, n), m)
    W = {k: np.repeat(np.broadcast_to(v, n), m) for k, v in (bone or one('Head')).items()}
    return Part(V, facing(V, F, unit(np.repeat(U, m, 0) * np.tile(np.repeat([[0], [1], [0], [-1]], 1, 1), (n * 4, 1)) + np.repeat(S, m, 0) * np.tile(A([[1], [0], [-1], [0]]), (n * 4, 1)))), Nn, None, paint(zone, 'fleece', sh, .55, len(V)), W)


def trim(L, out, r, W, zone='white', step=13., seed=3, down=A([0, 0, -1.]), size=1.45):
    """A roll of down along a closed line: a soft core and three rows of tufts lying downwards round it."""
    n = len(L); d = np.linalg.norm(np.roll(L, -1, 0) - L, axis=1).sum()
    m = 8; a = np.arange(m) / m * 2 * np.pi
    G = L[:, None] + (out[:, None] * np.cos(a)[None, :, None] + A([0, 0, 1.]) * np.sin(a)[None, :, None]) * r * .72
    N = unit(out[:, None] * np.cos(a)[None, :, None] + A([0, 0, 1.]) * np.sin(a)[None, :, None] + 0 * G)
    V = G.reshape(-1, 3); F = tris(quads(n, m, True)); last = np.arange(m)
    F = np.vstack([F, tris(np.stack([(n - 1) * m + last, (n - 1) * m + np.roll(last, -1), np.roll(last, -1), last], 1))])
    core = Part(V, facing(V, F, N.reshape(-1, 3)), N.reshape(-1, 3), None, paint(zone, 'fleece', .98, .4, len(V)), {k: np.repeat(v, m) for k, v in W.items()})
    parts = [core]; k = int(d / step)
    for i, (h, lie) in enumerate(((.62, .55), (.05, .95), (-.55, 1.5))):
        u = (np.arange(k) + i / 3) / k * n; j = u.astype(int) % n; f = (u % 1)[:, None]
        at = lambda Q: Q[j] * (1 - f) + Q[(j + 1) % n] * f
        o = unit(at(out)); nn = unit(o * np.cos(h) + A([0, 0, 1.]) * np.sin(h))
        parts.append(tufts(at(L) + nn * r * .55, nn, unit(o + down * lie), r * size, zone, {q: (v[j] * (1 - f[:, 0]) + v[(j + 1) % n] * f[:, 0]) for q, v in W.items()}, seed=seed + i))
    return parts


def ball(c, r, W, zone='white', n=90, seed=5):
    """A pompom."""
    i = np.arange(n) + .5; ph = np.arccos(1 - 2 * i / n); th = np.pi * (1 + 5 ** .5) * i
    d = np.stack([np.cos(th) * np.sin(ph), np.sin(th) * np.sin(ph), np.cos(ph)], -1)
    from scipy.spatial import ConvexHull
    F = ConvexHull(d).simplices; V = A(c) + d * r * .82
    full = lambda m: {k: np.full(m, v) for k, v in W.items()}
    side = unit(np.cross(d, unit(d + A([.3, .5, .8]))) + d * .9 + A([0, 0, -.35]))
    return [Part(V, facing(V, F, d), d, None, paint(zone, 'fleece', .98, .4, n), full(n)), tufts(A(c) + d * r * .62, d, side, r * .62, zone, full(n), seed=seed, wide=.8)]


# ---------------------------------------------------------------- ribbons
def strip(path, across, width, zone, kind='nylon', W=None, thick=1.6, trim_=0., bow=0., shade=1., cut=0., nc=4):
    """A band with two faces along a path. cut: how deep the V at its end goes."""
    P = np.asarray(path, float); n = len(P); t = np.linspace(0, 1, n)
    T, X = unit(np.gradient(P, axis=0)), np.broadcast_to(np.asarray(across, float), P.shape)
    X = unit(X - T * (X * T).sum(-1, keepdims=True)); N = np.cross(T, X)
    w = np.broadcast_to(width(t) if callable(width) else width, n); q = np.linspace(-1, 1, nc + 1)
    G = P[:, None] + X[:, None] * (q[None] * w[:, None] / 2)[..., None] + N[:, None] * (bow * (1 - q ** 2))[None, :, None]
    if cut: G = G - T[:, None] * (cut * smoothstep(.70, 1, t)[:, None] * (1 - np.abs(q))[None])[..., None]
    out = []
    for s in (1, -1):
        S = Sheet(G + N[:, None] * s * thick / 2, zone, kind, shade if s > 0 else shade * .92, False, None, .8, least=2)
        S.W = {k: np.broadcast_to((v(G) if callable(v) else np.asarray(v, float)), G.shape[:2]).copy() for k, v in (W or one('Chest')).items()}
        if trim_: S.borders += [('lr', trim_ / 2, trim_, 1., 2)] + ([('b', trim_ / 2, trim_, 1., 2)] if cut else [])
        out.append(orient(S, np.broadcast_to((N * s)[:, None], G.shape)))
    return out


def knot(c, n, w, h, zone, W, kind='nylon', trim_=0., droop=.28, full=.50, tails=None):
    """A bow: two full loops, a knot, and what hangs from it."""
    c, n = A(c, float), unit(A(n, float)); z = unit(A([0, 0, 1.]) - n * n[2]); x = np.cross(n, z); out = []
    a = np.linspace(0, 1, 21)
    for s in (1, -1):
        for front, k, tilt in ((1, 1., 0.), (0, .82, -.34)):                                 # a second, smaller pair behind fills the bow
            u = np.sin(np.pi * a) ** .72
            P = c + (x * s * np.cos(tilt) + z * np.sin(tilt)) * (w * k * u)[:, None] + n * (h * full * k * np.sin(2 * np.pi * a) * u + (0 if front else -h * .22))[:, None] - z * (droop * h * k * u ** 2)[:, None]
            out += strip(P, z * np.cos(tilt) - x * s * np.sin(tilt) * .4, lambda t: h * k * lerp(.30, 1., np.sin(np.pi * t) ** .8), zone, kind, W, trim_=trim_, bow=0., shade=1. if front else .90)
    q = np.linspace(-.5, .5, 7)
    P = c + n[None] * (h * .30 * np.cos(q * np.pi) + 1)[:, None] + z * (q * h * .62)[:, None]
    out += strip(P, x, h * .44, zone, kind, W, bow=h * .07, shade=.96)
    return out


# ---------------------------------------------------------------- the cape
class Cape:
    NC, ROWS = 96, 34
    #          height, half width, front, back
    FORM = A([(1398, 47, -10, 74), (1386, 60, -24, 84), (1372, 92, -40, 95), (1352, 137, -58, 108), (1322, 172, -82, 122), (1282, 199, -108, 138), (1236, 219, -130, 151), (1190, 231, -145, 161), (1160, 235, -150, 165)], float)

    def __init__(self, b):
        self.b = b; k = b.k; dz = b.legs * k
        f = [PchipInterpolatorSafe(-self.FORM[:, 0], self.FORM[:, j]) for j in (1, 2, 3)]
        v = np.linspace(0, 1, self.ROWS); u = np.arange(self.NC) / self.NC
        U, V = np.meshgrid(u, v)
        self.f = f; self.k = k; self.dz = dz
        P = self.place(U, V); W = self.weigh(P)
        full = unskin(b, P, W)
        s = Sheet(np.concatenate([full, full[-1:] + (full[-1:].mean(1, keepdims=True) - full[-1:]) * .10]), 'white', 'wool', 1., True, None, .85, least=2)
        s.W = {q: np.concatenate([w, w[-1:]]) for q, w in W.items()}
        c = np.cos(2 * np.pi * self.N * U + self.phase(U)); s.shade[:-1] = 1 - .10 * smoothstep(.35, .95, -c) * smoothstep(.25, 1, V); s.shade[-1] = .4
        s.borders += [('b', 60, 1.6, .5, 1), ('t', 10, 1.6, .4, 1)]
        self.sheet = s

    N = 7
    phase = staticmethod(lambda u: .9 * np.sin(4 * np.pi * u) + .5 * np.sin(2 * np.pi * u + 1.))

    def place(self, U, V, lift=0.):
        """Points of the cape as it hangs. U round from the front middle to her left, V down."""
        z = lerp(self.FORM[0, 0], self.FORM[-1, 0], V ** 1.0)
        w, fr, bk = (f(-z) for f in self.f)
        t = 2 * np.pi * U; s, c = np.sin(t), np.cos(t)
        y = lerp(bk, fr, (1 + c) / 2); mid = (fr + bk) / 2; d = (bk - fr) / 2
        e = 2 / 2.25
        px, py = np.sign(s) * np.abs(s) ** e * w, mid - np.sign(c) * np.abs(c) ** e * d
        o = unit(np.stack([px / w ** 2, (py - mid) / d ** 2, 0 * px], -1))
        fold = (np.cos(2 * np.pi * self.N * U + self.phase(U)) * 7.5 + 2.5 * np.cos(2 * np.pi * (self.N * 2 - 3) * U + 1.3)) * smoothstep(.22, 1., V)
        z = z + (12 * np.cos(t) + 10 * np.cos(2 * t)) * smoothstep(.45, 1, V) * 1.                     # shorter in front and behind, longest over the arms
        P = np.stack([px, py, z], -1) + o * (fold + lift)[..., None]
        P = P * self.k; P[..., 2] += self.dz
        self.out = o
        return P

    def weigh(self, P):
        x, z = P[..., 0] / self.k, (P[..., 2] - self.dz) / self.k
        W = {}
        for side, sg in (('Left', 1), ('Right', -1)):
            W[side + 'UpperArm'] = .50 * smoothstep(60, 190, x * sg) * smoothstep(1372, 1270, z)
            W[side + 'Shoulder'] = .35 * smoothstep(40, 130, x * sg) * smoothstep(1392, 1350, z) * (1 - W[side + 'UpperArm'] / .5)
        W['Neck'] = .4 * smoothstep(1378, 1396, z)
        W['Chest'] = 1 - sum(W.values())
        return W

    def trim(self):
        u = np.arange(120) / 120; P = self.place(u[None], np.ones((1, 120)))[0]; W = {q: w[0] for q, w in self.weigh(P[None]).items()}; o = self.out[0]
        return trim(unskin(self.b, P, W) - [0, 0, 2.], o, 19. * self.k, W, step=11.)

    def patch(self, poly, lift=2.4, zone='low', h=.02, shade=1., kind='wool'):
        """An outline in (round, down) laid on the cape."""
        from .shima import fill
        X, F = fill(A(poly, float) * [6, 1], h * 6); X = X / [6, 1]
        P = self.place(X[None, :, 0], X[None, :, 1], lift)[0]; o = self.out[0]; W = {q: w[0] for q, w in self.weigh(P[None]).items()}
        V = unskin(self.b, P, W)
        return Part(V, facing(V, F, o), unit(o + [0, 0, .25]), None, paint(zone, kind, shade, .8, len(V)), W)

    def wings(self):
        """The dark wings of the bird, folded on her back: three rows of feathers each, drawn as flat shapes."""
        out = []
        for s in (1, -1):
            m = lambda P: [(q if s > 0 else 1 - q, v) for q, v in P]
            out.append(self.patch(m([(.30, .22), (.36, .16), (.42, .17), (.455, .26), (.478, .42), (.482, .60), (.470, .74), (.452, .66), (.440, .80), (.420, .68), (.402, .80), (.386, .64), (.364, .72), (.352, .56), (.328, .58), (.318, .42), (.300, .36)])))
            for line in ([(.330, .40), (.370, .47), (.415, .52), (.470, .55)], [(.318, .30), (.365, .32), (.415, .36), (.462, .42)]):
                from .shima import stroke
                out.append(self.patch([(x / 6, y) for x, y in stroke(A(m(line)) * [6, 1], lambda t: .016 * np.sin(np.pi * np.clip(t, .04, .96)) ** .5, 26)], 4.2, 'white', .03))
        return out


def PchipInterpolatorSafe(x, y):
    from scipy.interpolate import PchipInterpolator
    f = PchipInterpolator(x, y); return lambda q: f(np.clip(q, x[0], x[-1]))


# ---------------------------------------------------------------- everything
def dress(b):
    """Sheets that go on the picture of folds, and parts that do not need one."""
    k = b.k; parts = []
    blouse = Top(b, 'top', 'cotton', 1040, ease=((0, 5), (2, 6), (4, 8), (7, 6), (10, 8)), neck=.42, loose=.8, seed=31, waist=.4,
                 sleeve=((0, 9), (.5, 12), (1, 17), (1.55, 27), (1.80, 24), (1.92, 6), (1.95, 4)), sleeve_end=1.93, cuff=1.2, thick=2.4)
    for q in 'LR':
        s = getattr(blouse, 'sleeve' + q); i = int(np.argmin(np.abs(s.t - 1.80))); s.zones = [(i, s.nr, 'top', 'rib')]; s.marks.append(([(0, i), (s.nc, i)], 2.0, .6, 1))
    # A small frill stands round the throat above the cape.
    L, out, uu = blouse.neckline(96)
    wav = np.cos(2 * np.pi * 15 * uu)
    prof = [(0, 0), (3, 12), (5, 22), (10, 31), (16, 36)]
    G = np.stack([L + out * ((o + 3.2 * wav * (h / 36) ** 1.5) * k)[:, None] + A([0, 0, 1.]) * ((h + 1.6 * np.sin(2 * np.pi * 15 * uu) * (h / 36)) * k) for o, h in prof] if False else
                 [L + out * ((o + 3.2 * wav * (h / 36) ** 1.5) * k)[:, None] + np.outer((h + 1.6 * np.sin(2 * np.pi * 15 * uu) * (h / 36)) * k, [0, 0, 1.]) for o, h in prof])
    f = Sheet(G, 'white', 'cotton', A([.7, .9, 1, 1, 1])[:, None], True, {'Neck': .75, 'Chest': .25}, .8, least=2); f.borders += [('b', 1., 1.8, .7, 1)]; blouse.sheets.append(f)

    bell = skirt(b, 600, 'low', 'wool', flare=.62, waves=(8, 17., .2), top=1088, ease=((0, 0), (6, 2), (7, 3), (8, 14), (9, 30), (10, 46)), legs=.45, seed=33, band=None)
    bell.trunk.borders += [('b', 44, 5., 1., 2), ('b', 56, 2., 1., 2)]
    bell.belt(1066, 58, lift=4, zone='low', kind='wool')
    bell.sheets[-1].borders += [('tb', 5, 1.6, .5, 1)]
    for x in (-15, 15):
        for z in (1080, 1066, 1052): bell.button(x, z, 5.2, 8, zone='metal')
    frill = Top(b, 'white', 'cotton', 566, ease=((0, 0), (6, 0), (7, 0), (8, 6), (9, 20), (10, 34)), sleeves=False, taper=0., flare=.60, waves=(17, 11., .1), high=690, legs=.45, loose=.3, seed=34, folds=[([(.0, .0), (.01, .0)], 1, .1)])
    frill.trunk.borders += [('b', 9, 1.6, .5, 1)]
    legs = tights(b, 'inner', 720)
    feet = boots(b, 62., zone='shoe', heel=34, slim=.95, chunky=1.15, laces=True, lace_zone='trim')

    cape = Cape(b)
    # The bow at the throat, and two pompoms on cords from it.
    z0 = 1374 * k + b.legs * k; y0 = -44 * k
    throat = {'Chest': .85, 'Neck': .15}
    ribbon = knot((0, y0 - 10 * k, z0), (0, -1, .34), 62 * k, 44 * k, 'accent', throat)
    for s, l in ((1, 92), (-1, 112)):
        t = np.linspace(0, 1, 14); q = cape.place(A([[.5 / 60 * s % 1]]), A([[.5]]))
        zz = z0 - 8 * k - t * l * k; yy = np.interp(-(zz - b.legs * k) / k, -Cape.FORM[:, 0], Cape.FORM[:, 2]) * k - lerp(12, 8, t) * k
        P = np.stack([s * lerp(5, 25, t ** .8) * k, yy, zz], -1)
        ribbon.append(tube(P, 2.6 * k, 'accent', 'cotton', n=6, W={a: np.float64(w) for a, w in throat.items()}, least=2))
        parts += ball(P[-1] + [0, -9 * k, -9 * k], 17 * k, one('Chest'), seed=8 + s)
    # The long tail: a flat bow at the small of the back and two ribbons to below the hem.
    tail = knot((0, 84 * k, 1062 * k), (0, 1, .10), 74 * k, 50 * k, 'low', {'Spine': .6, 'Hips': .4}, trim_=5., kind='wool')
    a = lambda P: smoothstep(1040 * k, 840 * k, P[..., 2]); c = lambda P: smoothstep(830 * k, 520 * k, P[..., 2])
    for s, l in ((1, 640), (-1, 590)):
        t = np.linspace(0, 1, 40)
        P = np.stack([s * (10 + 40 * t ** .9 + 7 * np.sin(t * 6)), curve([0, .10, .30, .60, 1], [92, 112, 152, 196, 226], t) + 6 * np.sin(t * 7 + s), 1054 - l * t], -1) * k
        tail += strip(P, (1, 0, 0), lambda t: lerp(34, 60, smoothstep(0, .35, t)) * k, 'low', 'wool', {'Hips': lambda P: 1 - a(P), 'TailA': lambda P: a(P) * (1 - c(P)), 'TailB': lambda P: a(P) * c(P)}, trim_=5., bow=5 * k, cut=34 * k)
    # Down round the boots.
    for side, sg in (('Left', 1), ('Right', -1)):
        n = 40; q = np.arange(n) / n * 2 * np.pi; foot = b.J['Foot'] * [sg, 1, 1]
        o = np.stack([np.sin(q), -np.cos(q), 0 * q], -1); L = A([foot[0], 14 * k, 150 * k]) + o * A([39, 44, 0]) * k
        parts += trim(L, o, 13 * k, {side + 'LowerLeg': np.ones(n)}, step=9., seed=11 + sg)
    parts += cape.trim() + cape.wings()
    return blouse.sheets + bell.sheets + frill.sheets + legs + feet + [cape.sheet] + ribbon + tail + hands(b), parts


BODY = dict(tall=1600., head=1.13, shoulder=.92, chest=.96, waist=.92, hips=.98, limb=.90, legs=1.02, hand=.96, sink=9.)
