"""Everything that sits on a head: lids, eyes, lashes, brows, mouth, ears and the neck, and the paint of the skin."""
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.interpolate import PchipInterpolator
from .core import *
from .head import Head, EYE, MZ, TIP, BROWZ, C as HC

# Zones of colour (palette) and kinds of surface (shader); see web/figure.js.
ZONE = {k: i for i, k in enumerate(['skin', 'hair', 'top', 'low', 'trim', 'shoe', 'accent', 'inner', 'metal', 'glow', 'iris', 'tips', 'bag', 'ink', 'white', 'lip', 'iris2', 'liner', 'gleam', 'mid'])}
KIND = {k: i for i, k in enumerate(['twill', 'knit', 'wool', 'denim', 'down', 'leather', 'nylon', 'cotton', 'fleece', 'check', 'skin', 'hair', 'eye', 'line', 'metal', 'mouth', 'rib', 'cable', 'aran', 'cord', 'tights', 'stripe'])}


def paint(zone, kind, shade=1., edge=1., n=None):
    """The four vertex bytes: colour zone, baked shade, kind of surface, width of the ink line."""
    c = [(ZONE[zone] + .5) / 32, shade, (KIND[kind] + .5) / 32, edge]
    if n is None:
        return A(c)
    return np.stack([np.broadcast_to(np.asarray(q, float), (n,)) for q in c], 1)


def ribbon(P, N, w, n=None):
    """A flat strip along P: two rows of points, facing N, half width w."""
    T = unit(np.gradient(P, axis=0))
    S = unit(np.cross(N, T))
    w = np.broadcast_to(w, len(P))[:, None]
    V = np.stack([P - S * w, P + S * w], 1).reshape(-1, 3)
    return V, quads(len(P), 2), np.repeat(N, 2, 0)


def facing(V, F, N):
    """Turn faces so that they look the way of the given normals."""
    F = tris(F)
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    bad = (n * N[F].sum(1)).sum(1) < 0
    F = F.copy()
    F[bad] = F[bad][:, ::-1]
    return F


class Face(Head):
    """All parts of one head, in the reference head's own millimetres."""
    cast = 1.                                            # how far the nose stands out for the shadow it throws

    def __init__(self, fine=True, brow_h=2.6, lash=1.0, spikes=1.0, **p):
        size = dict(NH=32, rows=1.0, eye=(12, 4), mouth=(14, 2)) if fine == 2 else dict(NH=25, rows=.72, eye=(10, 4), mouth=(8, 2)) if fine else dict(NH=13, rows=.4, eye=(6, 2), mouth=(4, 2))
        super().__init__(**size, **p)
        self.fine, self.brow_h, self.lash, self.spikes = fine, brow_h, lash, spikes

    # ---------------------------------------------------- skin
    def skin(self):
        P = self.P
        V = P.reshape(-1, 3)
        F = tris(quads(self.nr, self.nc, True, self.mask))
        N = normals(V, F)
        if (N * (V - HC)).sum() < 0:
            F, N = F[:, ::-1], -N
        # In animation a face carries one large shadow and no small ones: light follows a plain rounded shape, not nose, lips or sockets.
        B = self.base(self.TH, self.PH).reshape(-1, 3)
        Nb = normals(B, F)
        Nb *= np.sign((Nb * N).sum(1))[:, None]
        Nb = unit(lerp(Nb, unit((B - [0, 12, 1548]) * [1.25, 1, .62]), .70))
        k = .93 * smoothstep(-5, -40, V[:, 1])
        N = unit(lerp(N, Nb, k[:, None]))
        W = self.bones({k: v.reshape(-1) for k, v in self.W.items()})
        z, y = V[:, 2], V[:, 1]
        c = paint('skin', 'skin', self.under(V), .8, len(V))
        c[self.holes_near(), 3] = 0
        skin = Part(V, F, N, self.uv(self.TH, self.PH).reshape(-1, 2), c, W)
        top = Part(np.vstack([P[0], P[0].mean(0)]), [(i, (i + 1) % self.nc, self.nc) for i in range(self.nc)], np.tile([0, 0, 1.], (self.nc + 1, 1)),
                   np.tile([.5, .01], (self.nc + 1, 1)), paint('skin', 'skin'), {'Head': np.ones(self.nc + 1)})
        top.F = facing(top.V, top.F, top.N)
        return [skin, top]

    def under(self, V):
        """Shade below the jaw: deepest under the chin, thinner the further down the neck one goes, none at the nape."""
        x, y, z = V.T
        return 1 - .70 * smoothstep(-1.5, 6, self.jaw_dist(y, np.minimum(z, 1532))) * smoothstep(1525, 1500, z) * lerp(.12, 1, smoothstep(1385, 1450, z)) * smoothstep(52, 8, y)

    def holes_near(self):
        m = np.zeros((self.nr, self.nc), bool)
        for r, c, h, w in self.holes.values():
            m[max(r - 1, 0):r + h + 2, c - 1:c + w + 2] = True
        return m.ravel()

    def loop(self, name):
        up, lo = self.rim[name]
        return np.vstack([up, lo[::-1][1:-1]]), len(up)

    def lids(self):
        """The thickness of the lids, down to the eyeball."""
        out = []
        for s, sg in (('L', 1), ('R', -1)):
            i, nu = self.loop(s)
            q = self.P[i[:, 0], i[:, 1]]
            c = q.mean(0)
            far = q + (q - c) * [.05, 0, .10]
            far[:, 1] = self.ball(far[:, 0] * sg, far[:, 2]) + .6
            n = len(q)
            V = np.vstack([q, far])
            w = {k: np.r_[v[i[:, 0], i[:, 1]], v[i[:, 0], i[:, 1]]] for k, v in self.W.items()}
            up = np.r_[np.ones(nu), np.zeros(n - nu)]
            sh = np.r_[lerp(1.0, .45, up), lerp(.92, .25, up)]
            N = np.tile(unit([.15 * sg, -1, 0]), (2 * n, 1))
            F = tris(quads(2, n, True))
            f = F[np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]) @ unit(A([0, -1, 0.])) != 9]
            out.append(Part(V, f, N, np.tile([.5, .985], (2 * n, 1)), paint('skin', 'skin', sh, 0, 2 * n), self.bones(w)))
        return out

    def eyes(self):
        """A dome of white; the shader draws iris, pupil and lights on it from the place alone."""
        out = []
        nx, nz = {2: (15, 9), 1: (11, 7), 0: (5, 3)}[int(self.fine)]
        q = self.p
        cx, cz = EYE[0] + q.eye_x, EYE[1] + q.eye_z
        x0, x1 = self.up[:, 0].min() - 2, self.up[:, 0].max() + 2
        X, T = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(0, 1, nz))
        Z = lerp(np.interp(X, self.lo[:, 0], self.lo[:, 1]) - 2.4, np.interp(X, self.up[:, 0], self.up[:, 1]) + 2.0, T)       # no wider than the opening, or white looks out behind the corner
        Y = self.ball(X, Z)
        for sg in (1, -1):
            V = np.stack([X * sg, Y, Z], -1).reshape(-1, 3)
            N = np.stack([(X - cx) * .5 * sg, np.full_like(X, -30), (Z - cz) * .5], -1).reshape(-1, 3)
            uv = np.stack([(X - cx - .2) * sg / q.iris, (Z - cz - .4) / (q.iris * q.iris_tall)], -1).reshape(-1, 2)
            # Depth under the upper lid, for the shadow it throws on the ball.
            d = np.interp(X, self.up[:, 0], self.up[:, 1]) - Z
            sh = smoothstep(-1, 9.5, d).ravel()
            F = facing(V, quads(nz, nx), N)
            n = len(V)
            # The eye lies a little behind the bone that draws it back when the lids close.
            out.append(Part(V, F, N, uv / 8 + .5, paint('iris', 'eye', sh, .25 if sg > 0 else .75, n), {'Eyes': np.ones(n)}))
        return out

    def lid_weight(self, xz):
        """How far points near the upper lid follow it down."""
        x = xz[:, 0]
        low, top = np.interp(x, self.lo[:, 0], self.lo[:, 1]), np.interp(x, self.up[:, 0], self.up[:, 1])
        edge = np.clip((top - low) / self.gap, 0, 1)
        return edge

    def lashes(self):
        """One dark band with points standing up from it, a touch of colour behind it, a wedge that closes the outer corner,
        `edge` carries the warmth of a stroke."""
        out = []
        q = self.p
        U, L = self.lash_line, self.lo
        s0 = chord(U, 1.0); s0 /= s0[-1]
        at = lambda s: np.stack([np.interp(s, s0, U[:, 0]), np.interp(s, s0, U[:, 1])], -1)
        ls = chord(L, 1.0); ls /= ls[-1]
        low = lambda s: np.stack([np.interp(s, ls, L[:, 0]), np.interp(s, ls, L[:, 1])], -1)
        lash, wo = self.lash, float(self.lid_weight(U[-1:])[0])

        def add(rows, lifts, bone_w, color, warm=0.):
            m, k = len(rows[0]), len(rows)
            X = np.stack(rows, 1).reshape(-1, 2)
            V, N = self.on_face(X, np.stack([np.broadcast_to(l, m) for l in lifts], 1).ravel())
            w = np.repeat(np.broadcast_to(bone_w, m), k)
            for sg, b in ((1, 'LidL'), (-1, 'LidR')):
                v, nn = V * [sg, 1, 1], N * [sg, 1, 1]
                out.append(Part(v, facing(v, quads(m, k), nn), nn, None, paint(*color, edge=np.repeat(np.broadcast_to(warm, m), k), n=len(v)), {b: w, 'Head': 1 - w}))
        # The band: thin at the nose, soon thick, thickest over the outer half.
        thick = lambda s: curve([0, .10, .26, .50, .80, 1.0], [.25, 2.2, 4.3, 5.9, 5.8, 4.2], s) * lash
        lean = lambda s: unit(np.stack([lerp(-.45, .62, np.clip(s, 0, 1) ** 1.2), np.ones_like(s)], -1))
        cols, tops = [], []
        base = np.linspace(0, 1, {2: 19, 1: 11, 0: 5}[int(self.fine)])
        pts = {2: ((.80, 44, 3.2), (.93, 33, 4.4)), 1: ((.90, 36, 4.2),), 0: ()}[int(self.fine)] if self.spikes else ()
        half = .042 if self.fine == 2 else .06
        for v in base:
            if all(abs(v - c) > half * 1.05 for c, *_ in pts):
                cols.append(v); tops.append(at(A([v]))[0] + lean(A([v]))[0] * thick(v))
        for c, a, l in pts:
            a, l = np.radians(a), l * lash * self.spikes
            root = at(A([c]))[0] + lean(A([c]))[0] * thick(c)
            for v, p in ((c - half, None), (c - half * .25, root + A([np.cos(a), np.sin(a)]) * l * .42 - lean(A([c]))[0] * 0), (c + half * .55, root + A([np.cos(a), np.sin(a)]) * l), (c + half, None)):
                cols.append(v); tops.append(at(A([v]))[0] + lean(A([v]))[0] * thick(v) * .94 if p is None else p)
        o = np.argsort(cols)
        cols, tops = A(cols)[o], A(tops)[o]
        under = at(cols) + [0, -.5]
        w = self.lid_weight(at(cols))
        # Past the corner the band runs out in a point.
        e = U[-1]
        t = np.linspace(0, 1, 5 if self.fine else 3)[1:]
        run = unit(A([1.0, .30])) * 7.4 * lash
        under = np.vstack([under, e + run * t[:, None] + A([0, -1.0]) * (t * (1 - t) * 2)[:, None]])
        tops = np.vstack([tops, e + run * t[:, None] + lean(A([1.]))[0] * ((1 - t) ** .9 * thick(1.) + .05)[:, None]])
        r = np.r_[cols, 1 + t]
        w = np.r_[w, np.full(len(t), wo)]
        n = len(r)
        warm = .75 * smoothstep(.34, 0, r)
        add([under, lerp(under, tops, .5), tops], [1.1, 2.1, 1.0], w, ('ink', 'line', .55), warm)
        if self.fine:
            # A touch of colour above the outer half, behind the points.
            s = np.r_[np.linspace(.40, 1, 9), 1.06, 1.12]
            c = np.where(s[:, None] <= 1, at(s), e + unit(A([1.0, .34])) * ((s - 1) * 40 * lash)[:, None])
            h = thick(np.minimum(s, 1))
            g = curve([.40, .62, .95, 1.06, 1.12], [.05, .8, 1.2, .7, .05], s) * lash
            up = lean(s)
            low_edge = c + up * (h * np.where(s <= 1, .85, .25))[:, None]
            add([low_edge, low_edge + up * (g + h * .15)[:, None]], [.8, .55], np.interp(s, r, w), ('liner', 'line', .5))
            # The outer corner: the band wraps round it and runs down beside the white, thick above, a point below.
            k = np.linspace(0, 1, 7)
            c = e + A([[-.2, 1.6], [1.1, -.6], [1.5, -3.2], [1.0, -5.9], [-.2, -8.3], [-1.9, -10.4], [-3.4, -11.7]]) * lash
            m = A([2.3, 2.2, 1.9, 1.5, 1.05, .6, .05]) * lash
            add([c - np.stack([m, 0 * m], -1), c + np.stack([m, 0 * m], -1)], [1.0, 1.0], np.linspace(wo, 0, 7), ('ink', 'line', .52), .05 + .45 * k)
            c = U[0] + A([[1.4, .9], [-.4, -.1], [-2.0, -1.1]]) * lash
            m = A([.55, .4, .03]) * lash
            add([c - np.stack([0 * m, m], -1), c + np.stack([0 * m, m], -1)], [.7, .7], wo * .3, ('ink', 'line', .40), .9)
            # The lower lid: warm where it holds the eye, a dark tick at its outer end, nothing in between.
            s = np.linspace(.66, .97, 9)
            t = curve([.66, .78, .90, .97], [.03, .16, .42, .46], s) * lash
            add([low(s) - np.stack([0 * t, .5 + t], -1), low(s) + np.stack([0 * t, t - .5], -1)], [.45, .45], 0., ('ink', 'line', .42), .55)
            c = low(A([.97]))[0] + A([[0, -.5], [1.5, -1.0], [3.4, -2.3]]) * lash
            t = A([.46, .42, .03]) * lash
            add([c - np.stack([0 * t, t], -1), c + np.stack([0 * t, t], -1)], [.45, .45], 0., ('ink', 'line', .42), .5)
            s = np.linspace(.14, .70, 13)
            t = np.sin(np.linspace(.12, np.pi - .12, 13)) * .30 + .04
            add([low(s) - np.stack([0 * t, .5 + t], -1), low(s) + np.stack([0 * t, t - .5], -1)], [.45, .45], 0., ('ink', 'line', .17), 1.)
            # The fold, clear of the band.
            s = np.linspace(.05, .80, 15)
            t = np.sin(np.linspace(.10, np.pi - .10, 15)) * .38 + .04
            Q = at(s) + lean(s) * (thick(s) + q.crease * curve([.05, .25, .56, .80], [.8, .9, .7, .42], s))[:, None]
            add([Q - np.stack([0 * t, t], -1), Q + np.stack([0 * t, t], -1)], [.45, .45], self.lid_weight(Q) * .30, ('ink', 'line', .30), .9)
        return out

    def brows(self):
        n = {2: 13, 1: 9, 0: 4}[int(self.fine)]
        s = np.linspace(0, 1, n)
        c = resample(self.brow, n)
        h = curve([0, .10, .35, .68, .9, 1], [.10, .75, 1.0, .85, .5, .05], s) * self.brow_h * self.p.brow_w * .62
        T = unit(np.gradient(c, axis=0))
        m = np.stack([-T[:, 1], T[:, 0]], -1) * h[:, None]
        lean = A([1.6, 0]) * (1 - smoothstep(0, .14, s))[:, None]
        X = np.stack([c - m - lean * .2, c + m * .15, c + m + lean], 1).reshape(-1, 2)
        V, N = self.on_face(X, np.tile([.5, 1.0, .5], n))
        out = []
        for sg, b in ((1, 'BrowL'), (-1, 'BrowR')):
            v, nn = V * [sg, 1, 1], N * [sg, 1, 1]
            sh = np.repeat(lerp(.55, 1, smoothstep(0, .22, s)), 3)
            out.append(Part(v, facing(v, quads(n, 3), nn), nn, None, paint('mid', 'line', .80 * sh, 0, len(v)), {b: np.full(len(v), .8), 'Head': np.full(len(v), .2)}))
        return out

    def mouth_parts(self):
        i, nu = self.loop('M')
        q = self.P[i[:, 0], i[:, 1]]
        n = len(q)
        w0 = {k: v[i[:, 0], i[:, 1]] for k, v in self.W.items()}
        up = np.r_[np.ones(nu), np.zeros(n - nu)]
        a = np.abs(q[:, 0]) / self.p.lip_w
        k = np.sqrt(np.clip(1 - a ** 2, 0, 1))
        dz = np.where(up > 0, 1.0, -1.0) * k
        r1 = q + np.stack([0 * k, 3.5 + 0 * k, dz * .4], -1)
        r2 = q + np.stack([q[:, 0] * .06, 8 + 0 * k, dz * 5], -1)
        r3 = q * [.9, 1, 1] + np.stack([0 * k, 26 + 0 * k, dz * 7], -1)
        V = np.vstack([q, r1, r2, r3, r3.mean(0) + [0, 8, 0]])
        F = np.vstack([tris(quads(4, n, True)), [(3 * n + j, 3 * n + (j + 1) % n, 4 * n) for j in range(n)]])
        W = {b: np.r_[np.tile(v, 4), 0] for b, v in w0.items()}
        sh = np.r_[np.full(n, .80), np.full(n, .55), np.full(n, .42), np.full(n + 1, .34)]
        N = np.tile([0, -1, 0.], (len(V), 1))
        out = [Part(V, F, N, None, paint('lip', 'mouth', sh, 0, len(V)), self.bones(W))]
        # The line between the lips.
        m = {2: 11, 1: 9, 0: 5}[int(self.fine)]
        L = resample(self.mouth_line, m)
        s = np.abs(np.linspace(-1, 1, m))
        t = curve([0, .3, .75, 1], [.30, .42, .40, .05], s) + .05
        V, N = self.on_face(np.stack([L - np.stack([0 * t, t * .5], -1), L + np.stack([0 * t, t], -1)], 1).reshape(-1, 2), .35)
        x = np.repeat(L[:, 0], 2)
        j = np.repeat(np.interp(np.abs(L[:, 0]), [0, self.p.lip_w * .8, self.p.lip_w], [0, .02, .14]), 2)
        cl, cr = (bell(np.hypot((x - sg * self.p.lip_w) / 13, 0), 0, 1) * .92 for sg in (1, -1))
        out.append(Part(V, facing(V, quads(m, 2), N), N, None, paint('lip', 'line', np.repeat(lerp(.42, .70, smoothstep(.35, .95, s)), 2), 0, len(V)), self.bones({'Jaw': j, 'MouthL': cl, 'MouthR': cr})))
        if self.fine:
            y0 = q[np.argmin(np.abs(q[:, 0])), 1]
            mz = MZ + self.p.mouth_z
            for b, z0, z1, back, half in (('Head', mz + 2.3, mz + 8.5, 4.4, 12.5), ('Jaw', mz - .4, mz - 6.0, 6.4, 10.5)):
                x = np.linspace(-1, 1, 9) * half
                y = y0 + back + .038 * x ** 2
                V = np.stack([np.stack([x, y, 0 * x + z0 + .4 * np.sign(z1 - z0) * (x / half) ** 2], -1), np.stack([x, y + .3, 0 * x + z1], -1)], 1).reshape(-1, 3)
                N = np.tile([0, -1, 0.], (len(V), 1))
                out.append(Part(V, facing(V, quads(9, 2), N), N, None, paint('white', 'mouth', np.tile([.95, .45], 9) * np.repeat(1 - .5 * (np.abs(x) / half) ** 3, 2), 0, len(V)), {b: np.ones(len(V))}))
            X, T = np.meshgrid(np.linspace(-1, 1, 5), np.linspace(0, 1, 4))
            V = np.stack([X * 7 * np.sqrt(np.clip(T * 3 + .25, 0, 1)), y0 + 9 + 15 * T, mz - 1.2 + 4 * np.sin(T * 1.7) - 1.6 * X ** 2], -1).reshape(-1, 3)
            N = np.tile(unit([0, -.6, .8]), (len(V), 1))
            out.append(Part(V, facing(V, quads(4, 5), N), N, None, paint('lip', 'mouth', (1 - .5 * T).ravel(), 0, len(V)), {'Jaw': np.ones(len(V)) * .62, 'Head': np.ones(len(V)) * .38}))
        return out

    # ---------------------------------------------------- ears
    def ears(self):
        """Rim, hollow and lobe over an outline, leaning back with the jaw."""
        k = self.p.ear * .86
        out = []
        na, nr = {2: (26, 7), 1: (18, 6), 0: (8, 3)}[int(self.fine)]
        O = spline(A([(0, 30), (12, 26), (19, 14), (18.5, 0), (14, -13), (7, -24), (0, -30), (-6.5, -27), (-8, -16), (-8, 0), (-9, 14), (-6, 25)]), na, closed=True, power=1) * k
        rho = np.linspace(0, 1, nr)
        P = O[None] * rho[:, None, None]
        a = np.arctan2(P[..., 1], P[..., 0])
        lobe = smoothstep(-10, -24, P[..., 1] / k)
        front = smoothstep(2, -7, P[..., 0] / k)
        h = 7.0 * smoothstep(.45, .92, rho)[:, None] * (1 - .55 * lobe) * (1 - .75 * front) - 2.6 * smoothstep(.78, 1.0, rho)[:, None]
        h = h + 3.0 * bell(np.hypot(P[..., 0] / k - 4, (P[..., 1] / k - 4) * .8), 11, 3.2) * (1 - lobe)          # the inner fold
        h = h + 3.2 * lobe
        shade = 1 - .55 * smoothstep(.62, .15, rho)[:, None] * (1 - lobe) - .18 * bell(rho, .72, .1)[:, None] * (1 - lobe)
        back = O * .55
        U = np.vstack([P.reshape(-1, 2), O * 1.0, back])
        H = np.r_[h.ravel(), np.full(na, h[-1].mean() - 2.6), np.full(na, -7.0)] * k
        S = np.r_[shade.ravel(), np.full(na, .7), np.full(na, .4)]
        F = np.vstack([tris(quads(nr, na, True)), tris(quads(3, na, True)) + (nr - 1) * na])
        # The ear's own plane: out from the head, turned a little forward, leaning back.
        s = self.base(A([97.]), A([-1.5]))[0] - [2.5, 0, 0]
        ex, ez = unit(A([.36, .92, -.14])), unit(A([.10, .19, .98]))
        ey = unit(np.cross(ez, ex)) * -1
        ey = ey if ey[0] > 0 else -ey
        V = s + A([1.0, 5, -3]) + U[:, :1] * ex + U[:, 1:] * ez + H[:, None] * ey
        N = normals(V, F)
        if (N[:nr * na] @ ey).mean() < 0:
            F, N = F[:, ::-1], -N
        for sg in (1, -1):
            v, nn = V * [sg, 1, 1], N * [sg, 1, 1]
            out.append(Part(v, F if sg > 0 else F[:, ::-1], nn, np.tile([.5, .985], (len(v), 1)), paint('skin', 'skin', S, .8, len(v)), {'Head': np.ones(len(v))}))
        return out

    # ---------------------------------------------------- neck
    def neck(self, pit, width=1.0, collar=1.0, bare=False):
        """From the last ring of the head to the pit of the throat; `pit` is that point (y, z). `bare` goes on to the collar bones, for clothes that show them."""
        a = np.radians(self.th0)
        ring = self.P[-1]
        n = {2: 9, 1: 7, 0: 3}[int(self.fine)]
        py, pz = pit
        ends, width = [], width * self.p.neck
        for t, w, f, b, drop in ((.35, 36.4, 35, 36, 0), (.70, 37.6, 36, 38, 1), (1.0, 46, 41, 44, 7), (1.22, 82, 52, 60, 16), (1.45, 108, 60, 70, 34)):
            z0 = lerp(1451, pz, t)
            cy = lerp(16.5, py + 44 * width / self.p.neck, min(t, 1.0)) + max(0, t - 1) * 26
            s, c = np.sin(a), np.cos(a)
            w, f, b = w * width, f * width, b * width
            y = cy - np.where(c > 0, f, b) * c
            z = z0 + 0 * a + drop * (np.where(c > 0, -.9 * c, .9 * -c)) + 4 * (c < 0) * -c
            ends.append(np.stack([w * s, y, z], -1))
        if not bare:
            n = max(3, n * 2 // 3)
        R = np.stack([self.P[-2], ring, *ends])
        t = np.r_[-.12, 0, .35, .70, 1.0, 1.22, 1.45]
        G = PchipInterpolator(t, R, axis=0)(np.linspace(0, 1.45 if bare else .92, n))
        V = G.reshape(-1, 3)
        F = tris(quads(n, self.nc, True))
        N = normals(V, F)
        if (N * (V - V.mean(0)) * [1, 1, 0]).sum() < 0:
            F, N = F[:, ::-1], -N
        N[:self.nc] = normals(self.P.reshape(-1, 3), quads(self.nr, self.nc, True, self.mask))[-self.nc:] * (1 if (normals(self.P.reshape(-1, 3), quads(self.nr, self.nc, True, self.mask))[0] @ [0, 0, 1]) > 0 else -1)
        z, y, x = V[:, 2], V[:, 1], np.abs(V[:, 0])
        h = smoothstep(1414, 1455, z)
        ch = smoothstep(pz + 16, pz - 18, z - .15 * (y - py))
        W = {'Head': h, 'Chest': ch * (1 - h)}
        W['Neck'] = np.clip(1 - W['Head'] - W['Chest'], 0, 1)
        shade = self.under(V) - .1 * bell(z, pz, 6) * bell(x, 0, 6) * (y < py + 20)
        return [Part(V, F, N, np.tile([.5, .985], (len(V), 1)), paint('skin', 'skin', shade, .8, len(V)), W)]

    def parts(self, pit, **k):
        return [*self.skin(), *self.lids(), *self.eyes(), *self.lashes(), *self.brows(), *self.mouth_parts(), *self.ears(), *self.neck(pit, **k)]

    # ---------------------------------------------------- paint
    def picture(self, size=1024, blush=1.0, fringe=1.0, lips='#e98f8b', lip=.14, age=0.0, stubble=0.0, freckles=0.0, male=0.0):
        """Tints to multiply a skin colour with. Evaluated at the place on the head of every texel."""
        s = size // 2
        U, Vv = np.meshgrid((np.arange(s) + .5) / s, (np.arange(s) + .5) / s)
        a = (U - .5) * 2
        g = np.linspace(0, 1, 600)
        th = np.sign(a) * np.interp(np.abs(a), curve([0, 72 / 180, 1], [0, .86, 1], g), g) * 180
        p = np.linspace(-90, 90, 900)
        ph = np.interp(Vv, curve([-90, -70, 45, 90], [0, .08, .90, 1], p), p)
        P = self.surf(th, ph)
        n = np.cross(np.gradient(P, axis=1), np.gradient(P, axis=0))
        n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
        n *= np.sign((n * (P - HC)).sum(-1))[..., None]
        from scipy.ndimage import zoom
        up = lambda f: zoom(f, 2, order=1)
        x, y, z, nz = (up(f) for f in (P[..., 0], P[..., 1], P[..., 2], n[..., 2]))
        ax, f = np.abs(x), smoothstep(-15, -45, y)
        T = np.ones(x.shape + (3,))
        q = self.p
        cx, cz, mz = EYE[0] + q.eye_x, EYE[1] + q.eye_z, MZ + q.mouth_z

        def mix(col, m):
            nonlocal T
            m = np.clip(m, 0, 1)[..., None]
            T = T * (1 - m) + T * srgb(col) * m
        # Painted, not lit: the shadow of the fringe, the lids, the cheeks with a few strokes, the side of the nose.
        warm, rose, brown = '#eebba6', '#f2a196', '#d08f7c'
        mix('#ddb0a2', .0 * fringe * smoothstep(1571, 1592, z + 3.5 * np.sin(ax / 7.)) * smoothstep(74, 60, ax) * f)
        e = np.hypot((ax - cx - 2.5) / 27, (z - cz - 2) / 21)
        mix(warm, .26 * smoothstep(1.0, .62, e) * smoothstep(cz - 6, cz + 9, z) * f)
        mix(warm, .12 * smoothstep(1.0, .70, np.hypot((ax - cx - 3) / 25, (z - cz) / 18.5)) * smoothstep(cz + 2, cz - 7, z) * f)
        mix(brown, .16 * bell(np.hypot((ax - cx - 17) / 8, (z - cz + 7 - .7 * (ax - cx - 17)) / 3.0), 0, 1) * f)
        ch = np.hypot((ax - 45) / 15.5, (z - 1507) / 9.5)
        mix(rose, .24 * blush * smoothstep(1.15, .10, ch) * f)
        hatch = np.abs(((ax * .86 + z * .50) / 3.3) % 1 - .5) * 2
        mix('#d98a7c', .05 * blush * smoothstep(.30, .06, hatch) * smoothstep(1.0, .45, ch) * f)
        T += (.16 * blush * smoothstep(1.35, .85, np.hypot(ax - 36.5, z - 1518.5)) * f)[..., None]
        # The nose: a small wedge of shade on one side, a short dark stroke under the tip.
        nzv, tip = z - q.nose_z, TIP + q.nose_up
        wedge = smoothstep(4.4, 1.6, np.abs(x + 2.0) + .55 * np.abs(nzv - tip + 1.0)) * smoothstep(1.2, -1.2, x)
        mix('#dda18f', (.10 + .5 * male) * wedge * f)
        mix('#b9705f', .55 * bell(np.hypot((x + .2) / 1.5, (nzv - tip + 4.6) / .8), 0, 1, 2.6) * f)
        T += (.10 * bell(np.hypot((x - .5) / 1.5, (nzv - tip - 1.6) / 2.0), 0, 1) * f)[..., None]
        if male or age:
            mix('#d9a08e', .40 * max(male, age) * bell(np.hypot((x + 5.0) / 1.7, (nzv - tip - 10) / 10), 0, 1) * f)
        # The mouth: colour gathers at the line and is gone a few millimetres away.
        k = q.lip_w / 14.5
        mx = ax / k
        bow = np.interp(mx, [0, 2.4, 4, 8, 12, 14.5], [2.2, 2.9, 2.7, 1.8, .7, .1]) * q.lips
        low = np.interp(mx, [0, 3.5, 7, 10.5, 14.5], [4.2, 4.0, 3.2, 1.7, .1]) * q.lips
        mid = np.interp(mx, np.linspace(0, 14.5, 21), self.mouth_line[20:, 1])
        d = np.where(z > mid, (z - mid) / np.maximum(bow, .1), (mid - z) / np.maximum(low, .1))
        m = smoothstep(1.12, .72, d) * smoothstep(14.6, 12.0, mx) * f
        self.lip_mask = m
        mix(lips, lip * m * lerp(1, .62, np.clip(d, 0, 1)))
        T += (.12 * m * bell(np.hypot((x - .8) / 3.4, (z - mid + 2.3) / .8), 0, 1) * (lip > .3))[..., None]
        mix('#dca595', .26 * bell(np.hypot(x / 5.0, (z - mz + 6.4 * q.lips ** .5) / 1.2), 0, 1) * f)
        # Scalp under the hair, ears and nape are plain; the hairline is soft.
        mix('#c99a8e', .35 * smoothstep(1622, 1640, z - .10 * ax))
        if age:
            line = lambda d, w=.8: np.exp(-(d / w) ** 2)
            nl = ax - np.interp(z, [1480, 1490, 1500, 1508], [22, 19.5, 15, 11])
            mix('#cf9a8b', .65 * age * line(nl, .9) * smoothstep(1485, 1491, z) * smoothstep(1512, 1506, z) * f)
            for zz, w in ((1596, 30), (1603, 34), (1610, 28)):
                mix('#cf9d8e', .5 * age * line(z - zz - 1.4 * np.cos(x / 12), .8) * smoothstep(w, w - 14, ax) * f)
            for dz in (-5, 0, 5):
                mix('#cf9d8e', .5 * age * line(z - (cz + dz * (ax - cx - 17) / 11 - 1), .55) * smoothstep(cx + 18, cx + 21, ax) * smoothstep(cx + 31, cx + 25, ax) * f)
            mix('#d2a08f', .55 * age * line(z - (cz - 16.5 + .010 * (ax - cx) ** 2), 1.0) * smoothstep(17, 9, np.abs(ax - cx)) * f)
        if stubble:
            b = smoothstep(1498, 1491, z + .10 * (ax - 20)) * smoothstep(1456, 1464, z + 8) * smoothstep(-5, -30, y) * (1 - m)
            b = np.maximum(b, bell(np.hypot(x / 15, (z - mz - 8) / 3.5), 0, 1, 4) * f)
            mix('#aeb2b8', stubble * gaussian_filter(b, size * .012))
        if freckles:
            r = np.random.default_rng(3)
            for _ in range(46):
                fx, fz = r.normal(0, 26), r.normal(1514, 6)
                mix('#c98d74', freckles * r.uniform(.3, .8) * smoothstep(1.2, .3, np.hypot(x - fx, z - fz)) * f)
        T = np.clip(T, 0, 1.0)[::-1]
        T[:max(8, size // 96), :max(8, size // 96)] = 1                  # a plain corner for hands
        T[-size // 32:] = 1                                              # and a plain strip for ears and neck
        return T

    def sweep(self, size=256, tall=.50, step=5.):
        """At which turn of the light each point of the face falls into shadow, 0 (light from ahead) to 1 (from behind), for a light that goes
        round to her left. Drawn faces have shadows with a shape: a short one beside the nose, then the far cheek, with a triangle of light left
        under the eye. The shapes come from a rounded face with a nose that throws its shadow; between two turns the edges glide (distance fields)."""
        from scipy.ndimage import distance_transform_edt, grey_dilation, label
        out, size = size, 512
        U, Vv = np.meshgrid((np.arange(size) + .5) / size, (np.arange(size) + .5) / size)
        th, ph = self.from_uv(U, Vv)
        B = self.base(th, ph)
        x, y, z = B[..., 0], B[..., 1], B[..., 2]
        # The nose that throws the shadow is broader and plainer than the one that is drawn.
        def nose(P):
            q, a = P[..., 2], np.abs(P[..., 0])
            h = curve([TIP - 13, TIP - 8, TIP - 1, TIP + 12, TIP + 30, TIP + 46], [0, 9, 19, 12.5, 5, 0], q) * self.cast * np.exp(-(a / curve([TIP - 12, TIP, TIP + 30], [8., 8.5, 6.5], q)) ** 2)
            return P + A([0, -1., 0]) * (h * smoothstep(-22, -52, P[..., 1]))[..., None]
        P = nose(B)
        # One rounded form, flat in front of the cheek so that a triangle of light stays there, and hardly turned down towards the jaw.
        N = unit((B - [0, 14, 1536]) * [1.30, 1., .16])
        bulge = bell(x, -34, 15) * bell(z, 1516, 13) * (y < -20)
        N = unit(N + np.stack([.62 * bulge, 0 * x, 0 * x], -1))
        T, F = np.meshgrid(np.linspace(-120, 120, 1500), np.linspace(-60, 60, 1100)); solid = nose(self.base(T, F)).reshape(-1, 3)
        turns, dist = np.arange(0, 181, step), []
        dark = np.zeros(x.shape, bool)
        patch = np.linalg.norm(np.cross(np.gradient(B, axis=1), np.gradient(B, axis=0)), axis=-1)      # square millimetres of one point of the map
        for t in turns:
            r = np.radians(t); L = unit(A([np.sin(r), -np.cos(r), tall])); s1 = unit(np.cross(L, [0, 0, 1.])); s2 = np.cross(s1, L)
            cell = lambda Q: (np.clip(((Q @ s1) + 130) / .8, 0, 324).astype(int), np.clip((((Q - HC) @ s2) + 130) / .8, 0, 324).astype(int))
            depth = np.full((325, 325), -1e9); np.maximum.at(depth, cell(solid), solid @ L)
            depth = np.where(depth < -1e8, grey_dilation(depth, 3), depth)
            thrown = (depth[cell(P)] > P @ L + 3.4) & (y < -42) & (((x + 3) / np.where(x < -3, 13, 8)) ** 2 + ((z - TIP) / np.where(z < TIP, 8, 26)) ** 2 < 1)   # the nose's own, never as far as the cheek
            dark |= (N @ L < .06) | thrown                                          # what the jaw hides from the light is told by the baked shade
            # A last small island of light under the eye would look like a plaster stuck to the cheek: it stays a bay of the lit side and goes out with it.
            spots, n = label(~dark)
            for k in range(1, n + 1):
                if patch[spots == k].sum() < 1100: dark |= spots == k
            m = gaussian_filter(dark.astype(float), size * .013, mode='nearest') > .5
            far = lambda q: distance_transform_edt(q) if q.any() else np.zeros(q.shape)
            dist.append(np.where(m, -far(m), far(~m)) if m.any() and not m.all() else np.full(m.shape, -99. if m.all() else 99.))
        D = np.minimum.accumulate(np.stack(dist), 0)
        k = np.argmax(D < 0, 0); never = ~(D < 0).any(0); k = np.where(k == 0, 1, k)
        a, b = np.take_along_axis(D, k[None] - 1, 0)[0], np.take_along_axis(D, k[None], 0)[0]
        t = (turns[k - 1] + step * np.clip(a / np.maximum(a - b, 1e-6), 0, 1)) / 180
        t = np.where(never, 1., np.where(D[0] < 0, 0., t))
        t = gaussian_filter(t, size * .008, mode='nearest')
        return t.reshape(out, size // out, out, size // out).mean((1, 3))

    @staticmethod
    def from_uv(U, Vv):
        a = (U - .5) * 2
        g = np.linspace(0, 1, 600)
        th = np.sign(a) * np.interp(np.abs(a), curve([0, 72 / 180, 1], [0, .86, 1], g), g) * 180
        p = np.linspace(-90, 90, 900)
        return th, np.interp(Vv, curve([-90, -70, 45, 90], [0, .08, .90, 1], p), p)

    def lift(self, size=256):
        """The map of the soft cheek, one for the whole town: r tells when a point falls into shadow as the light goes round (see `sweep`),
        g is the roundness of the cheek, b a plain fringe for faces that are too far away to look for their hair."""
        U, Vv = np.meshgrid((np.arange(size) + .5) / size, (np.arange(size) + .5) / size)
        th, ph = self.from_uv(U, Vv)
        P = self.base(th, ph)
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        ax = np.abs(x)
        c = smoothstep(1468, 1502, z) * smoothstep(1540, 1513, z) * smoothstep(12, 44, ax) * smoothstep(46, 6, y)
        c = np.maximum(c, .45 * smoothstep(1452.5, 1460, z) * smoothstep(1479, 1467, z) * smoothstep(-20, -44, y))
        b = smoothstep(1573, 1594, z + 3.5 * np.sin(ax / 7.)) * smoothstep(76, 58, ax) * smoothstep(-10, -40, y)
        o = np.stack([self.sweep(size), *(gaussian_filter(q, size * .011, mode='nearest') for q in (c, b))], -1)[::-1].copy()
        o[:max(6, size // 40), size // 2 - 3:size // 2 + 3, 1:] = 0
        o[-max(5, size // 50):, :, 1:] = 0                                            # the row that ears, neck and hands read
        return np.clip(o, 0, 1)

    def marks(self):
        """Places in the picture that make-up is drawn on: outlines in 0..1, v down."""
        def uv(xz):
            th, ph = self.solve_xz(np.asarray(xz, float))
            q = self.uv(th, ph)
            return np.round(q, 4).tolist()
        q = self.p
        mz, k = MZ + q.mouth_z, q.lip_w / 14.5
        x = np.linspace(-14.5, 14.5, 17)
        L = np.interp(x * k, self.mouth_line[:, 0], self.mouth_line[:, 1])
        top = L + np.interp(np.abs(x), [0, 2.4, 4, 8, 12, 14.5], [2.6, 3.2, 3.0, 2.0, .8, .1]) * q.lips
        bot = L - np.interp(np.abs(x), [0, 3.5, 7, 10.5, 14.5], [4.6, 4.4, 3.5, 1.9, .1]) * q.lips
        return {'upper': uv(resample(self.up, 13)), 'lower': uv(resample(self.lo, 13)), 'lipTop': uv(np.stack([x * k, top], -1)), 'lipLow': uv(np.stack([x * k, bot], -1)), 'lipMid': uv(np.stack([x * k, L], -1)),
                'cheek': uv([(44, 1511), (58, 1511), (44, 1501)]), 'brow': uv(resample(self.brow, 9)), 'nose': uv([(0, 1508), (0, 1537)])}
