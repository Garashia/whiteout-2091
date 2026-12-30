"""Enaga Shima, who keeps a coffee stand and is fond of long-tailed tits. Drawn for this game from nothing: the rest of the
town shares one hand, she is that hand taking all the time it wants.

What makes a face like hers is drawn before it is modelled: lashes, brows and lids are outlines on paper (`decal`), laid on
the skin afterwards. The eyes stand low and are taller than wide, the iris touches both lids, the lower face is short, and
the nose is a point. Hair is tufts with a thickness of their own over one smooth crown.
"""
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import Delaunay
from .core import *
from .face import Face, paint, ribbon, facing, KIND, ZONE
from .head import Head, Harmonic, EYE, MZ, TIP, BROWZ, C as HC

EX, EZ = 37.4, 1532.0                                   # middle of her left eye, seen from the front
# The opening: wider than it is tall, its upper line long and calm, highest a little inside the middle, the outer corner hardly
# lower than the inner one; below, the sides run in to a short level line.
UP = A([(-18.6, -5.4), (-17.0, .0), (-12.8, 5.4), (-5.8, 8.9), (2.6, 9.9), (11.4, 8.3), (18.0, 3.8), (21.8, -2.4)])
LOW = A([(-18.6, -5.4), (-15.4, -10.4), (-9.2, -13.4), (0.0, -14.4), (9.2, -13.7), (16.8, -9.6), (21.8, -2.4)])


def inside(poly, X):
    """Which points lie within an outline."""
    x, y = X[:, 0][:, None], X[:, 1][:, None]
    a, b = poly, np.roll(poly, -1, 0)
    c = ((a[:, 1] > y) != (b[:, 1] > y)) & (x < (b[:, 0] - a[:, 0]) * (y - a[:, 1]) / np.where(b[:, 1] == a[:, 1], 1e-9, b[:, 1] - a[:, 1]) + a[:, 0])
    return c.sum(1) % 2 == 1


def fill(poly, h):
    """Points and triangles of an outline: its own corners, and a net within for the bend of what it is laid on."""
    lo, hi = poly.min(0), poly.max(0)
    gx, gy = np.meshgrid(np.arange(lo[0], hi[0], h), np.arange(lo[1], hi[1], h * .87))
    gx = gx + (np.arange(len(gx)) % 2)[:, None] * h / 2
    G = np.stack([gx.ravel(), gy.ravel()], 1)
    G = G[inside(poly, G)]
    if len(G):
        G = G[np.linalg.norm(G[:, None] - poly[None], axis=-1).min(1) > h * .55]
    X = np.vstack([poly, G]) if len(G) else poly
    F = Delaunay(X + np.random.default_rng(1).normal(0, 1e-5, X.shape)).simplices
    return X, F[inside(poly, X[F].mean(1))]


def stroke(P, w, n=40):
    """An outline round a line that is `w(t)` thick, or as thick as given at each point."""
    P = np.asarray(P, float); P = spline(P, n) if len(P) > 2 else resample(P, n)
    t = np.linspace(0, 1, n)
    w = w(t) if callable(w) else np.interp(t, np.linspace(0, 1, len(np.atleast_1d(w))), np.atleast_1d(w))
    T = unit(np.gradient(P, axis=0)); S = np.stack([-T[:, 1], T[:, 0]], -1) * (np.maximum(w, .03) / 2)[:, None]
    return np.vstack([P + S, (P - S)[::-1]])


def melt(shapes, res=.05, soft=.09, keep=.022):
    """Several outlines as one: what overlaps becomes a single shape with a clean edge, as ink does on paper."""
    from skimage import draw, measure
    P = np.vstack(shapes); lo = P.min(0) - 1; n = np.ceil((P.max(0) + 1 - lo) / res).astype(int)
    m = np.zeros(n)
    for p in shapes:
        q = (np.asarray(p) - lo) / res
        m[draw.polygon(q[:, 0], q[:, 1], n)] = 1
    out = []
    for c in measure.find_contours(gaussian_filter(m, soft / res), .5):
        c = measure.approximate_polygon(c * res + lo, keep)[:-1]
        if len(c) > 3 and abs(np.cross(c, np.roll(c, -1, 0)).sum()) > .6:
            out.append(c)
    return out


class Shima(Face):
    cast = 0.                                           # a nose this small throws no shadow

    def __init__(self, **p):
        q = {**dict(baby=.62, chin=-3.2, chin_w=1.0, cheek=.4, nose=.46, nose_w=.95, nose_z=-2.8, bridge=.35, lip_w=8.8, mouth_z=1.0, smile=1.75, lips=.8, eye_x=EX - EYE[0], eye_z=EZ - EYE[1],
                    ball=40., yaw=.45, iris=15.2, iris_tall=1.10, ear=.90, brow_z=0., back=1.0, crown=2.0, neck=.88, eye_w=1.0, eye_h=1.0), **p}
        self.fine, self.brow_h, self.lash, self.spikes = 2, 2.2, 1., 1.
        Head.__init__(self, NH=36, rows=1.0, eye=(16, 6), mouth=(14, 2), **q)

    def heights(self, k, ez, mz):
        eh, mh, tip = self.eye[1], self.mouth[1], TIP + self.p.nose_z
        return np.concatenate([np.linspace(ez + 37, ez + 15.6, k(4)), np.linspace(ez + 10.8, ez - 13.6, eh + 1), np.linspace(ez - 16.8, tip + 6.4, k(3)),
                               np.linspace(tip + 4.8, tip - 6, k(8)), np.linspace(tip - 8.5, mz + 5.5, k(3)), np.linspace(mz + 2.2, mz - 2.2, mh + 1),
                               np.linspace(mz - 4.5, self.z0 + 9.5, k(7)), [self.z0 + 6.4, self.z0 + 3.9, self.z0 + 2.0]])

    def curves(self):
        super().curves()
        c = A([EX, EZ])
        self.up, self.lo = spline(UP + c, 90, power=1), spline(LOW + c, 90, power=1)
        self.lash_line = self.up
        self.brow = spline(A([(21.5, 1558.4), (29, 1561.2), (37, 1562.6), (46, 1562.0), (55, 1558.2)]), 40, power=1)

    def relief(self, P):
        """Her nose and mouth: a point that hardly leaves the cheek, lips that are only a softness."""
        q = self.p
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        a, f = np.abs(x), smoothstep(-22, -52, y)
        tip = TIP + q.nose_z
        h = curve([tip - 9, tip - 6, tip - 2.4, tip + .4, tip + 4.4, tip + 11, tip + 20, tip + 34], [0, 1.4, 5.0, 6.4, 4.4, 2.0, .7, 0], z)
        w = curve([tip - 7, tip, tip + 10, tip + 34], [5.2, 4.2, 5.0, 8], z)
        o = h * np.exp(-(a / w) ** 1.5) * q.nose / .46
        mz = MZ + q.mouth_z
        m = 1 - smoothstep(.5, 1.25, a / q.lip_w)
        o += 2.6 * bell(z, mz + 5.5, 6.5) * bell(a, 0, 9)
        o += (.9 * bell(z, mz + 2.0, 2.0) + 1.6 * bell(z, mz - 3.2, 2.8)) * m
        o -= .6 * bell(z, mz, .9) * m + 1.0 * bell(z, mz - 8.0, 3.6) * bell(a, 0, 9)
        o += .8 * bell(z, 1469, 5.5) * bell(a, 0, 13)
        o += 1.1 * bell(a, 46, 16) * bell(z, 1505, 13)                                              # the soft of the cheek
        n = unit(np.stack([x * .35, np.full_like(x, -82), 0 * x], -1))
        return P + n * (o * f)[..., None]

    def socket(self, P):
        x, z = np.abs(P[..., 0]), P[..., 2]
        d = np.hypot((x - EX - 1.7) / 23.4, (z - EZ + 1.4) / 15.6)
        m = smoothstep(1.62, 1.0, d) * smoothstep(-15, -40, P[..., 1])
        lid = self.ball(np.clip(x, EX - 25, EX + 26), np.clip(z, EZ - 23, EZ + 22)) - 1.7
        out = P.copy()
        out[..., 1] = lerp(P[..., 1], lid, m)
        return out

    # ------------------------------------------------ bones
    HALF = .5                                           # lids carry half weights and their bones go twice the way, so that three of them can share a point

    def arch(self, x):
        """Where the lids meet when she laughs: an arc, high in the middle."""
        return EZ - 6.0 + 7.5 * np.clip(1 - ((x - EX - 1.7) / 20.7) ** 2, 0, 1) ** .8

    def weights(self):
        super().weights()
        H, P, W = self.H, self.P, self.W
        x, z = P[..., 0], P[..., 2]
        for s, sg in (('L', 1), ('R', -1)):
            up, lo = self.rim[s]
            top = self.up[:, 1].max()
            band = smoothstep(top + 13, top + 1, z) * (x * sg > 5)
            U = P[up[:, 0], up[:, 1]]; ux = U[:, 0] * sg
            for name, rim, v, m in (('Lid', up, U[:, 2] - np.interp(ux, self.lo[:, 0], self.lo[:, 1]), band), ('Wink', up, U[:, 2] - self.arch(ux), band)):
                d = np.zeros((*H.shape, 1)); d[rim[:, 0], rim[:, 1], 0] = np.clip(v / self.gap, 0, 1)
                W[name + s] = np.clip(H.solve(d)[..., 0], 0, 1) * m * self.HALF
            U = P[lo[:, 0], lo[:, 1]]; ux = U[:, 0] * sg
            d = np.zeros((*H.shape, 1)); d[lo[:, 0], lo[:, 1], 0] = np.clip((self.arch(ux) - U[:, 2]) / self.gap, 0, 1)
            W['Cheek' + s] = np.clip(H.solve(d)[..., 0], 0, 1) * smoothstep(EZ - 46, EZ - 20, z) * (x * sg > 5) * self.HALF

    def lid(self, xz, side='L'):
        """Weights of something drawn near the upper lid."""
        x = xz[:, 0]
        u, l = np.interp(x, self.up[:, 0], self.up[:, 1]), np.interp(x, self.lo[:, 0], self.lo[:, 1])
        return {'Lid' + side: np.clip((u - l) / self.gap, 0, 1) * self.HALF, 'Wink' + side: np.clip((u - self.arch(x)) / self.gap, 0, 1) * self.HALF}

    def under_lid(self, xz, side='L'):
        x = xz[:, 0]
        return {'Cheek' + side: np.clip((self.arch(x) - np.interp(x, self.lo[:, 0], self.lo[:, 1])) / self.gap, 0, 1) * self.HALF}

    # ------------------------------------------------ what is drawn
    def decal(self, poly, lift, zone='ink', kind='line', shade=.5, warm=0., bones=None, both=True, h=3.2):
        """An outline drawn on paper (millimetres, her left side), laid on the face. shade, warm, lift may depend on the place."""
        X, F = fill(np.asarray(poly, float), h)
        val = lambda f: np.broadcast_to(f(X) if callable(f) else f, len(X)).astype(float)
        V, N = self.on_face(X, val(lift))
        out = []
        for sg, s in ((1, 'L'), (-1, 'R')) if both else ((1, 'L'),):
            W = dict(bones(X, s)) if callable(bones) else dict(bones or {})
            W['Head'] = np.clip(1 - sum(W.values()), 0, 1) if W else np.ones(len(X))
            v, n = V * [sg, 1, 1], N * [sg, 1, 1]
            out.append(Part(v, facing(v, F, n), n, None, paint(zone, kind, val(shade), val(warm), len(X)), W))
        return out

    def lashes(self):
        """One stroke of the brush along the lid: thin at the nose, broad over the outer third, closed there by a short turn downwards. No
        wings, no second and third hairs: every hook more is make-up, and make-up is somebody else's drawing."""
        c, out = A([EX, EZ]), []
        U = lambda s: np.stack([np.interp(s, self._s(self.up), self.up[:, k]) for k in (0, 1)], -1)
        n = lambda s: unit(np.stack([lerp(-.50, .55, s), np.ones_like(s)], -1))
        s = np.linspace(0, 1, 60)
        thick = lambda q: curve([0, .10, .30, .55, .80, .95, 1], [.3, .9, 1.7, 2.4, 3.3, 3.1, 2.3], q)
        fwd = lambda X: 1.1 + .18 * np.clip(X[:, 1] - np.interp(X[:, 0], self.up[:, 0], self.up[:, 1]), 0, 8) + .10 * np.clip(X[:, 0] - EX - 16, 0, 12)
        taper = lambda w, e=.8: (lambda t: w * (1 - t) ** e + .04)
        line = lambda P, w, m=20: stroke(c + A(P, float), w, m)
        band = [np.vstack([U(s) + n(s) * -.3, (U(s) + n(s) * thick(s)[:, None])[::-1]]),
                line([(15.0, 8.4), (20.6, 4.6), (24.4, .4), (25.6, -2.2)], taper(3.4, .7)),
                line([(20.8, 2.4), (23.0, -2.2), (22.4, -5.4)], taper(2.0, .9))]
        for poly in melt(band):
            out += self.decal(poly, fwd, 'ink', 'line', .5, 0., self.lid, h=2.2)
        # The fold of the lid.
        q = np.linspace(.20, .80, 24)
        f = U(q) + n(q) * (thick(q) + curve([.20, .5, .80], [2.4, 3.0, 3.4], q))[:, None]
        out += self.decal(stroke(f, lambda t: .60 * np.sin(np.pi * np.clip(t, .02, .98)) ** .6), 1.0, 'mid', 'line', .62, 0., lambda X, s: {k: v * .55 for k, v in self.lid(X, s).items()})
        # Below: a short line under the outer half, and that is all.
        l = self._s(self.lo)
        L = lambda s: np.stack([np.interp(s, l, self.lo[:, k]) for k in (0, 1)], -1)
        q = np.linspace(.46, .93, 26)
        out += self.decal(stroke(L(q) + [0, -.2], lambda t: .85 * np.sin(np.pi * np.clip(t, .02, .98)) ** .8), .6, 'mid', 'line', .60, 0., self.under_lid)
        return out

    @staticmethod
    def _s(P):
        s = chord(P, 1.0); return s / s[-1]

    def brows(self):
        """Soft and a little worried: broad at the nose, gone at the temple. Drawn a second time, faintly, over the fringe."""
        poly = stroke(self.brow, lambda t: curve([0, .08, .35, .75, 1], [.9, 2.3, 2.6, 1.8, .1], t))
        return self.decal(poly, .7, 'mid', 'line', .72, 0., lambda X, s: {'Brow' + s: np.full(len(X), .9)})

    def eyes(self):
        """The white, as a shallow bowl behind the lids; iris and lights are painted on it by the shader from a picture."""
        out, (nx, nz) = [], (17, 13)
        X, T = np.meshgrid(np.linspace(EX - 22, EX + 25, nx), np.linspace(0, 1, nz))
        Z = lerp(np.interp(X, self.lo[:, 0], self.lo[:, 1]) - 2.6, np.interp(X, self.up[:, 0], self.up[:, 1]) + 2.4, T)
        Y = self.ball(X, Z) + .6
        for sg in (1, -1):
            V = np.stack([X * sg, Y, Z], -1).reshape(-1, 3)
            N = unit(np.stack([(X - EX) * .5 * sg, np.full_like(X, -30), (Z - EZ) * .5], -1).reshape(-1, 3))
            uv = np.stack([(X - EX - 1.0) * sg / self.p.iris, (Z - EZ + .6) / (self.p.iris * self.p.iris_tall)], -1).reshape(-1, 2)
            d = np.interp(X, self.up[:, 0], self.up[:, 1]) - Z
            out.append(Part(V, facing(V, quads(nz, nx), N), N, uv / 8 + .5, paint('iris', 'eye', smoothstep(-1, 9, d).ravel(), .25 if sg > 0 else .75, len(V)), {'Eyes': np.ones(len(V))}))
        return out

    def picture(self, size=1024, **k):
        """Her own make-up on the shared paint: a warm shadow at the outer corners, the small cushion below the eye, colour that
        lies high on the cheek and across the nose, and a nose that is one soft point."""
        T = super().picture(size, blush=0., lip=.12, lips='#d99a8c', **k)[::-1].copy()
        g = (np.arange(size) + .5) / size
        th, ph = self.from_uv(*np.meshgrid(g, g))
        P = self.surf(th[::2, ::2], ph[::2, ::2])
        from scipy.ndimage import zoom
        x, y, z = (zoom(P[..., i], 2, order=1) for i in range(3))
        ax, f = np.abs(x), smoothstep(-15, -45, y)
        def mix(col, m):
            nonlocal T
            m = np.clip(m * f, 0, 1)[..., None]; T = T * (1 - m) + T * srgb(col) * m
        lo = np.interp(ax, self.lo[:, 0], self.lo[:, 1]); up = np.interp(ax, self.up[:, 0], self.up[:, 1])
        across = smoothstep(EX - 21, EX - 14, ax) * smoothstep(EX + 27, EX + 17, ax)
        c = np.hypot((ax - 45) / 20.0, (z - 1508) / 11.0)
        mix('#f2c3ae', .30 * smoothstep(1.2, .0, c))                                                                                   # a cheek that has been outdoors: broad, faint, no edge
        tip = TIP + self.p.nose_z
        T += (.16 * bell(np.hypot((x + .4) / 1.7, (z - tip - 1.6) / 1.7), 0, 1) * f)[..., None]
        T = np.clip(T, 0, 1)[::-1]
        T[:max(8, size // 96), :max(8, size // 96)] = 1; T[-size // 32:] = 1
        return T

    def lids(self):
        out = super().lids()
        for p in out:
            p.C[:, 1] = lerp(1., .72, p.C[:, 1] < .7)
        return out


def skeleton(m):
    """The town's bones and a few that only she has: lids that meet in a laugh, and a second joint in each tail of hair."""
    from .rig import Rig
    r = Rig(m)
    def add(name, parent, p):
        r.k[name] = len(r.names); r.names.append(name); r.parent[name] = parent; r.at[name] = A(p, float); r.turn[name] = np.eye(3)
    for s, x in (('L', 1), ('R', -1)):
        add('Wink' + s, 'Head', (x * EX, -60, EZ)); add('Cheek' + s, 'Head', (x * EX, -60, EZ))
        r.at['Hair' + s] = A([x * 64, 58, 1462.])
        add('Hair' + s + '2', 'Hair' + s, (x * 104, -50, 1330))
    add('TailA', 'Hips', (0, 96, 1040)); add('TailB', 'TailA', (0, 165, 830))                                       # the long ribbons behind her
    return r


def iris(size=512):
    """The eye as it is painted: one square for the iris (alpha: where it is), one for the light that lies on it. Three flat tones with
    clean edges and one small light: an eye that looks at something, not a jewel that is looked at."""
    n = size * 2
    x, y = np.meshgrid((np.arange(n) + .5) / n * 2.4 - 1.2, 1.2 - (np.arange(n) + .5) / n * 2.4)
    aa = 2.4 / n * 1.6
    on = lambda d, soft=1.: np.clip(.5 - d / (2 * aa * soft), 0, 1)                                       # inside a signed distance
    col = np.zeros((n, n, 3))
    def lay(c, m):
        nonlocal col
        m = np.clip(m, 0, 1)[..., None]; col = col * (1 - m) + srgb(c) * m
    r = np.hypot(x, y)
    col[:] = srgb('#6377b4')
    lay('#8da4d2', on((1 - np.hypot(x / .98, (y - .22) / .98)) * .9, 14))                                   # the pale lower tone, a sickle
    lay('#c3cfe0', on((1 - np.hypot(x / .92, (y - .46) / 1.26)) * .9, 10) * .85)
    lay('#3f4c86', on(.02 + .34 * x * x - y, 16))                                                                 # the lid's shade; its edge follows the lid
    p = np.hypot(x / .33, (y - .08) / .43)
    lay('#26294e', on((p - 1) * .33, 8) * lerp(.80, 1., smoothstep(-.4, .1, y)))                          # the pupil sinks into it and is no target
    lay('#26294e', on(.40 + .26 * x * x - y, 16) * .85)
    w = lerp(.03, .10, smoothstep(-.9, .5, y))
    lay('#2d3361', smoothstep(1 - w - .05, 1 - w + .02, r) * lerp(.35, 1., smoothstep(-.9, .2, y)))
    alpha = on(r - 1)
    def oval(cx, cy, rx, ry, tilt=0.):
        t = np.radians(tilt); u, v = (x - cx) * np.cos(t) + (y - cy) * np.sin(t), -(x - cx) * np.sin(t) + (y - cy) * np.cos(t)
        return on((np.hypot(u / rx, v / ry) - 1) * min(rx, ry), 1.6)
    L = np.maximum(oval(-.34, .30, .150, .170, 12), oval(.34, -.40, .070, .060) * .8)
    a = np.concatenate([np.concatenate([col, alpha[..., None]], -1), np.stack([lerp(srgb('#fdfaf2')[i], 1., L) for i in range(3)] + [L * .96], -1)], 1)
    return a.reshape(size, 2, size * 2, 2, 4).mean((1, 3))
