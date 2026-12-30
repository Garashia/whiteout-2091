"""Everything that sits on a head: lids, eyes, lashes, brows, mouth, ears and the neck, and the paint of the skin."""
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.interpolate import CubicSpline
from .core import *
from .head import Head, EYE, MZ, C as HC

# Zones of colour (palette) and kinds of surface (shader); see web/figure.js.
ZONE = {k: i for i, k in enumerate(['skin', 'hair', 'top', 'low', 'trim', 'shoe', 'accent', 'inner', 'metal', 'glow', 'iris', 'tips', 'bag', 'ink', 'white', 'lip'])}
KIND = {k: i for i, k in enumerate(['twill', 'knit', 'wool', 'denim', 'down', 'leather', 'nylon', 'cotton', 'fleece', 'check', 'skin', 'hair', 'eye', 'line', 'metal', 'mouth'])}


def paint(zone, kind, shade=1., edge=1., n=None):
    """The four vertex bytes: colour zone, baked shade, kind of surface, width of the ink line."""
    c = [(ZONE[zone] + .5) / 16, shade, (KIND[kind] + .5) / 16, edge]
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

    def __init__(self, fine=True, brow_h=2.5, lash=1.0, spikes=1, **p):
        size = dict(NH=32, rows=1.0, eye=(12, 4), mouth=(10, 2)) if fine == 2 else dict(NH=25, rows=.72, eye=(10, 4), mouth=(8, 2)) if fine else dict(NH=13, rows=.4, eye=(6, 2), mouth=(4, 2))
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
        Nb = unit(lerp(Nb, unit((B - [0, 12, 1548]) * [1.25, 1, .62]), .62))
        k = .93 * smoothstep(-5, -40, V[:, 1])
        N = unit(lerp(N, Nb, k[:, None]))
        W = self.bones({k: v.reshape(-1) for k, v in self.W.items()})
        z, y = V[:, 2], V[:, 1]
        # Below the jaw the light does not come in.
        under = smoothstep(-.25, -.85, N[:, 2]) * smoothstep(1490, 1470, z)
        c = paint('skin', 'skin', 1 - .55 * under, .8, len(V))
        c[self.holes_near(), 3] = 0
        skin = Part(V, F, N, self.uv(self.TH, self.PH).reshape(-1, 2), c, W)
        top = Part(np.vstack([P[0], P[0].mean(0)]), [(i, (i + 1) % self.nc, self.nc) for i in range(self.nc)], np.tile([0, 0, 1.], (self.nc + 1, 1)),
                   np.tile([.5, .01], (self.nc + 1, 1)), paint('skin', 'skin'), {'Head': np.ones(self.nc + 1)})
        top.F = facing(top.V, top.F, top.N)
        return [skin, top]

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
        x0, x1 = self.up[:, 0].min() - 1.5, self.up[:, 0].max() + 1.5
        z0, z1 = self.lo[:, 1].min() - 2.4, self.up[:, 1].max() + 2.0
        X, Z = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(z0, z1, nz))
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
        """Upper lashes: one heavy band that runs out in a point beyond the corner, a wedge that closes the corner from
        below, two short locks. Lower lid: a short line, and nothing at the inner half. `edge` carries the warmth."""
        out = []
        q = self.p
        U, L = self.up, self.lo
        s0 = chord(U, 1.0); s0 /= s0[-1]
        at = lambda s: np.stack([np.interp(s, s0, U[:, 0]), np.interp(s, s0, U[:, 1])], -1)
        ls = chord(L, 1.0); ls /= ls[-1]
        low = lambda s: np.stack([np.interp(s, ls, L[:, 0]), np.interp(s, ls, L[:, 1])], -1)
        n = {2: 21, 1: 13, 0: 6}[int(self.fine)]
        lash = self.lash

        def add(rows, lifts, bone_w, color, warm=0.):
            m, k = len(rows[0]), len(rows)
            X = np.stack(rows, 1).reshape(-1, 2)
            V, N = self.on_face(X, np.stack([np.broadcast_to(l, m) for l in lifts], 1).ravel())
            w = np.repeat(np.broadcast_to(bone_w, m), k)
            for sg, b in ((1, 'LidL'), (-1, 'LidR')):
                v, nn = V * [sg, 1, 1], N * [sg, 1, 1]
                out.append(Part(v, facing(v, quads(m, k), nn), nn, None, paint(*color, edge=np.repeat(np.broadcast_to(warm, m), k), n=len(v)), {b: w, 'Head': 1 - w}))

        def lock(root, ang, ln, wd, bend, w, lift=1.2, warm=.1, shade=.5, k=5):
            """A single pointed stroke."""
            t, a = np.linspace(0, 1, k), np.radians(ang)
            d, b = A([np.cos(a), np.sin(a)]), A([-np.sin(a), np.cos(a)])
            c = root + d * (ln * t)[:, None] + b * (bend * ln * t ** 2)[:, None]
            m = b * ((1 - t) ** .8 * wd + .03)[:, None]
            add([c - m, c + m], [lift + .22 * ln * t] * 2, w, ('ink', 'line', shade), warm + .3 * t)
        # The band. Its lower edge is the lid; past the corner it goes on in the direction of the lid, a little upwards.
        o = U[-1]
        end = unit(at(A([1.0]))[0] - at(A([.90]))[0])
        wing = 6.6 * lash
        s = np.linspace(0, 1, n) ** .92
        t = np.linspace(0, 1, 6)[1:]
        tip = o + unit(end + A([.55, .62])) * (wing * t)[:, None] + A([0, 1.1]) * (t * (1 - t))[:, None]
        under = np.vstack([at(s) + [0, -.45], tip + [0, -.15]])
        th = np.r_[curve([0, .07, .24, .50, .78, 1.0], [.5, 1.5, 3.3, 4.0, 4.4, 3.6], s), 3.6 * (1 - t) ** 1.1 + .04] * lash
        r = np.r_[s, 1 + t]
        up = unit(np.stack([lerp(-.30, .42, np.clip(r, 0, 1) ** 1.4), np.ones_like(r)], -1))
        w = np.r_[self.lid_weight(at(s)), np.full(5, float(self.lid_weight(U[-1:])[0]))]
        warm = .75 * smoothstep(.22, 0, r) + .62 * smoothstep(.86, 1.8, r)
        add([under, under + up * (th * .55)[:, None], under + up * th[:, None]], [np.full(n + 5, 1.1), np.full(n + 5, 2.0), np.full(n + 5, .7)], w, ('ink', 'line', .55), warm)
        wo = float(self.lid_weight(U[-1:])[0])
        if self.fine:
            # The wedge at the outer corner, wide above, a point below.
            k = np.linspace(0, 1, 5)
            c = o + A([[.3, 1.6], [.75, -.6], [.35, -3.0], [-.8, -5.2], [-2.6, -7.2]]) * lash
            m = A([1.35, 1.15, .82, .42, .04]) * lash
            add([c - np.stack([m, 0 * m], -1), c + np.stack([m, 0 * m], -1)], [1.0, 1.0], np.linspace(wo, 0, 5), ('ink', 'line', .5), .25 + .55 * k)
            # The inner corner: a short stroke towards the nose.
            lock(U[0] + [.6, .6], 206, 2.7 * lash, .48, .10, wo * .3, lift=.6, warm=.7, shade=.42, k=4)
            for r0, ang, ln, wd in ((.90, 40, 4.4, 1.0), (.76, 54, 3.0, .8), (.62, 66, 2.0, .6))[:self.spikes]:
                lock(at(A([r0]))[0] + A([.42, 1.]) * .72 * np.interp(r0, s, th[:n]), ang, ln * lash, wd * lash, .16, float(self.lid_weight(at(A([r0])))[0]))
            # The lower lid.
            s = np.linspace(.34, .80, 8)
            t = curve([.34, .5, .66, .8], [.04, .30, .36, .05], s) * lash
            add([low(s) - np.stack([0 * t, .35 + t], -1), low(s) + np.stack([0 * t, t - .35], -1)], [.45, .45], 0., ('ink', 'line', .40), .5)
            for r0, ang in ((.73, -62), (.82, -48)):
                lock(low(A([r0]))[0] - [0, .3], ang, 1.5 * lash, .30, -.12, 0., lift=.5, warm=.5, shade=.4, k=3)
            # The fold, clear of the band.
            s = np.linspace(.10, .99, 11)
            t = np.sin(np.linspace(.12, np.pi - .08, 11)) * .34 + .04
            Q = at(s) + np.stack([0 * s, np.interp(s, np.linspace(0, 1, n), th[:n]) + q.crease * curve([.1, .35, .75, .99], [.62, .80, .92, 1.0], s)], -1)
            add([Q - np.stack([0 * t, t], -1), Q + np.stack([0 * t, t], -1)], [.45, .45], self.lid_weight(Q) * .30, ('ink', 'line', .16), .8)
        return out

    def brows(self):
        n = {2: 13, 1: 9, 0: 4}[int(self.fine)]
        s = np.linspace(0, 1, n)
        c = resample(self.brow, n)
        h = curve([0, .10, .35, .68, .9, 1], [.55, .92, 1.0, .74, .42, .06], s) * self.brow_h * self.p.brow_w * .62
        T = unit(np.gradient(c, axis=0))
        m = np.stack([-T[:, 1], T[:, 0]], -1) * h[:, None]
        lean = A([1.6, 0]) * (1 - smoothstep(0, .14, s))[:, None]
        X = np.stack([c - m - lean * .2, c + m * .15, c + m + lean], 1).reshape(-1, 2)
        V, N = self.on_face(X, np.tile([.5, 1.0, .5], n))
        out = []
        for sg, b in ((1, 'BrowL'), (-1, 'BrowR')):
            v, nn = V * [sg, 1, 1], N * [sg, 1, 1]
            sh = np.repeat(lerp(.55, 1, smoothstep(0, .22, s)), 3)
            out.append(Part(v, facing(v, quads(n, 3), nn), nn, None, paint('hair', 'line', .62 * sh, 0, len(v)), {b: np.full(len(v), .8), 'Head': np.full(len(v), .2)}))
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
        sh = np.r_[np.full(n, .75), np.full(n, .5), np.full(n, .3), np.full(n + 1, .12)]
        N = np.tile([0, -1, 0.], (len(V), 1))
        out = [Part(V, F, N, None, paint('lip', 'mouth', sh, 0, len(V)), self.bones(W))]
        # The line between the lips.
        m = {2: 11, 1: 9, 0: 5}[int(self.fine)]
        L = resample(self.mouth_line, m)
        s = np.abs(np.linspace(-1, 1, m))
        t = curve([0, .35, .8, 1], [.26, .24, .36, .10], s) + .05
        V, N = self.on_face(np.stack([L - np.stack([0 * t, t * .5], -1), L + np.stack([0 * t, t], -1)], 1).reshape(-1, 2), .35)
        x = np.repeat(L[:, 0], 2)
        j = np.repeat(np.interp(np.abs(L[:, 0]), [0, self.p.lip_w * .8, self.p.lip_w], [0, .06, .45]), 2)
        cl, cr = (bell(np.hypot((x - sg * self.p.lip_w) / 13, 0), 0, 1) * .92 for sg in (1, -1))
        out.append(Part(V, facing(V, quads(m, 2), N), N, None, paint('ink', 'line', .36, 0, len(V)), self.bones({'Jaw': j, 'MouthL': cl, 'MouthR': cr})))
        if self.fine:
            y0 = q[np.argmin(np.abs(q[:, 0])), 1]
            mz = MZ + self.p.mouth_z
            for b, z0, z1, back, half in (('Head', mz + 1.0, mz + 8.5, 4.4, 12.5), ('Jaw', mz - .4, mz - 6.0, 6.4, 10.5)):
                x = np.linspace(-1, 1, 9) * half
                y = y0 + back + .038 * x ** 2
                V = np.stack([np.stack([x, y, 0 * x + z0 + .4 * np.sign(z1 - z0) * (x / half) ** 2], -1), np.stack([x, y + .3, 0 * x + z1], -1)], 1).reshape(-1, 3)
                N = np.tile([0, -1, 0.], (len(V), 1))
                out.append(Part(V, facing(V, quads(9, 2), N), N, None, paint('white', 'mouth', np.tile([.95, .45], 9) * np.repeat(1 - .5 * (np.abs(x) / half) ** 3, 2), 0, len(V)), {b: np.ones(len(V))}))
            X, T = np.meshgrid(np.linspace(-1, 1, 5), np.linspace(0, 1, 4))
            V = np.stack([X * 7 * np.sqrt(np.clip(T * 3 + .25, 0, 1)), y0 + 9 + 15 * T, mz - 3.0 + 4 * np.sin(T * 1.7) - 1.6 * X ** 2], -1).reshape(-1, 3)
            N = np.tile(unit([0, -.6, .8]), (len(V), 1))
            out.append(Part(V, facing(V, quads(4, 5), N), N, None, paint('lip', 'mouth', (1 - .6 * T).ravel(), 0, len(V)), {'Jaw': np.ones(len(V)) * .85, 'Head': np.ones(len(V)) * .15}))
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
    def neck(self, pit, width=1.0, collar=1.0):
        """From the last ring of the head to the pit of the throat and the shoulders; `pit` is that point (y, z)."""
        a = np.radians(self.th0)
        ring = self.P[-1]
        n = {2: 9, 1: 7, 0: 3}[int(self.fine)]
        py, pz = pit
        ends = []
        for t, w, f, b, drop in ((.35, 42.5, 40, 38, 0), (.70, 44, 41, 40, 1), (1.0, 52, 44, 46, 7), (1.22, 82, 52, 60, 16), (1.45, 108, 60, 70, 34)):
            z0 = lerp(1450, pz, t)
            cy = lerp(16.5, py + 44 * width, min(t, 1.0)) + max(0, t - 1) * 26
            s, c = np.sin(a), np.cos(a)
            w, f, b = w * width, f * width, b * width
            y = cy - np.where(c > 0, f, b) * c
            z = z0 + 0 * a + drop * (np.where(c > 0, -.9 * c, .9 * -c)) + 4 * (c < 0) * -c
            ends.append(np.stack([w * s, y, z], -1))
        R = np.stack([self.P[-2], ring, *ends])
        t = np.r_[-.12, 0, .35, .70, 1.0, 1.22, 1.45]
        G = CubicSpline(t, R, axis=0)(np.linspace(0, 1.45, n))
        V = G.reshape(-1, 3)
        F = tris(quads(n, self.nc, True))
        N = normals(V, F)
        if (N * (V - V.mean(0)) * [1, 1, 0]).sum() < 0:
            F, N = F[:, ::-1], -N
        N[:self.nc] = normals(self.P.reshape(-1, 3), quads(self.nr, self.nc, True, self.mask))[-self.nc:] * (1 if (normals(self.P.reshape(-1, 3), quads(self.nr, self.nc, True, self.mask))[0] @ [0, 0, 1]) > 0 else -1)
        z, y, x = V[:, 2], V[:, 1], np.abs(V[:, 0])
        h = smoothstep(1420, 1462, z)
        ch = smoothstep(pz + 16, pz - 18, z - .15 * (y - py))
        W = {'Head': h, 'Chest': ch * (1 - h)}
        W['Neck'] = np.clip(1 - W['Head'] - W['Chest'], 0, 1)
        shade = 1 - .80 * smoothstep(1408, 1424, z - .42 * y) * smoothstep(60, 20, y) - .1 * bell(z, pz, 6) * bell(x, 0, 6) * (y < py + 20)
        return [Part(V, F, N, np.tile([.5, .985], (len(V), 1)), paint('skin', 'skin', shade, .8, len(V)), W)]

    def parts(self, pit, **k):
        return [*self.skin(), *self.lids(), *self.eyes(), *self.lashes(), *self.brows(), *self.mouth_parts(), *self.ears(), *self.neck(pit, **k)]

    # ---------------------------------------------------- paint
    def picture(self, size=1024, blush=1.0, lips='#ec9f9a', lip=.62, age=0.0, stubble=0.0, freckles=0.0, male=0.0):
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
        warm, rose, brown = '#f6c6b6', '#f3a9a2', '#d6998a'
        mix(rose, .20 * blush * bell(np.hypot((ax - 43) / 15, (z - 1520) / 8.5), 0, 1) * f)
        mix(warm, .38 * bell(np.hypot((ax - cx - 4) / 18, (z - cz - 15) / 5), 0, 1) * f)                       # over the lids
        mix(rose, .55 * bell(np.hypot((ax - cx - 15.5) / 6.5, (z - cz + 7.5 - .55 * (ax - cx - 15.5)) / 2.6), 0, 1) * f)     # the red at the outer corners
        mix(rose, .30 * bell(z - cz + 15.2 - .014 * (ax - cx - 3) ** 2, 0, 1.25) * smoothstep(16, 7, np.abs(ax - cx - 3)) * f)     # the fold under the eye
        T += (.035 * bell(z - cz + 12.6 - .012 * (ax - cx - 3) ** 2, 0, 1.6) * smoothstep(15, 6, np.abs(ax - cx - 3)) * f)[..., None]
        mix(brown, .16 * male * bell(np.hypot((ax - 14.5) / 5, (z - 1556 - q.eye_z) / 9), 0, 1) * f)
        # The nose: a touch of light on the tip and a small shadow under it.
        nzv = z - q.nose_z
        tip = 1511.5 + q.nose_up
        T += (.10 * bell(np.hypot((x - .6) / 1.7, (nzv - tip - 2.6) / 2.2), 0, 1) * f)[..., None]
        mix('#d9a092', (.62 + .2 * male) * bell(np.hypot((x + .3) / 3.0, (nzv - tip + 3.7) / 1.15), 0, 1, 2.6) * f)
        if male or age:
            mix('#e0ac9c', .30 * max(male, age) * bell(np.hypot((x + 5.2) / 2.2, (nzv - tip - 6) / 9), 0, 1) * f)
        # The mouth: a breath of colour, a glint on the lower lip.
        k = q.lip_w / 13.5
        mx = ax / k
        bow = np.interp(mx, [0, 2.4, 4, 8, 12, 13.5], [2.7, 3.2, 2.9, 1.8, .5, .1]) * q.lips
        low = np.interp(mx, [0, 3.5, 7, 10.5, 13.5], [4.6, 4.4, 3.4, 1.6, .1]) * q.lips
        mid = np.interp(mx, np.linspace(0, 13.5, 21), self.mouth_line[20:, 1])
        m = smoothstep(.9, -.9, z - mid - bow) * smoothstep(-1.0, 1.1, z - mid + low) * smoothstep(13.8, 11.0, mx) * f
        self.lip_mask = m
        mix(lips, lip * m)
        T += (.13 * m * bell(np.hypot((x - .8) / 3.6, (z - mid + 2.5) / .85), 0, 1) * (lip > .3))[..., None]
        mix('#e2b0a2', .40 * bell(np.hypot(x / 5.5, (z - mz + 7.4 * q.lips ** .5) / 1.3), 0, 1) * f)
        # Scalp under the hair, ears and nape are plain; the hairline is soft.
        mix('#c99a8e', .55 * smoothstep(1604, 1628, z - .10 * ax))
        if age:
            line = lambda d, w=.8: np.exp(-(d / w) ** 2)
            nl = ax - np.interp(z, [1482, 1492, 1503, 1511], [21, 18.5, 14, 10])
            mix('#cf9a8b', .65 * age * line(nl, .9) * smoothstep(1481, 1488, z) * smoothstep(1513, 1506, z) * f)
            for zz, w in ((1596, 30), (1603, 34), (1610, 28)):
                mix('#cf9d8e', .5 * age * line(z - zz - 1.4 * np.cos(x / 12), .8) * smoothstep(w, w - 14, ax) * f)
            for dz in (-5, 0, 5):
                mix('#cf9d8e', .5 * age * line(z - (cz + dz * (ax - cx - 17) / 11 - 1), .55) * smoothstep(cx + 18, cx + 21, ax) * smoothstep(cx + 31, cx + 25, ax) * f)
            mix('#d2a08f', .55 * age * line(z - (cz - 16.5 + .010 * (ax - cx) ** 2), 1.0) * smoothstep(17, 9, np.abs(ax - cx)) * f)
        if stubble:
            b = smoothstep(1498, 1490, z + .10 * (ax - 20)) * smoothstep(1452, 1462, z + 8) * smoothstep(-5, -30, y) * (1 - m)
            b = np.maximum(b, bell(np.hypot(x / 15, (z - mz - 8) / 3.5), 0, 1, 4) * f)
            mix('#aeb2b8', stubble * gaussian_filter(b, size * .012))
        if freckles:
            r = np.random.default_rng(3)
            for _ in range(46):
                fx, fz = r.normal(0, 26), r.normal(1521, 6)
                mix('#c98d74', freckles * r.uniform(.3, .8) * smoothstep(1.2, .3, np.hypot(x - fx, z - fz)) * f)
        return np.clip(T, 0, 1.0)[::-1]

    def marks(self):
        """Places in the picture that make-up is drawn on: outlines in 0..1, v down."""
        def uv(xz):
            th, ph = self.solve_xz(np.asarray(xz, float))
            q = self.uv(th, ph)
            return np.round(q, 4).tolist()
        q = self.p
        mz, k = MZ + q.mouth_z, q.lip_w / 13.5
        x = np.linspace(-13.5, 13.5, 17)
        L = np.interp(x * k, self.mouth_line[:, 0], self.mouth_line[:, 1])
        top = L + np.interp(np.abs(x), [0, 2.4, 4, 8, 12, 13.5], [2.7, 3.2, 2.9, 1.8, .5, .1]) * q.lips
        bot = L - np.interp(np.abs(x), [0, 3.5, 7, 10.5, 13.5], [4.6, 4.4, 3.4, 1.6, .1]) * q.lips
        return {'upper': uv(resample(self.up, 13)), 'lower': uv(resample(self.lo, 13)), 'lipTop': uv(np.stack([x * k, top], -1)), 'lipLow': uv(np.stack([x * k, bot], -1)), 'lipMid': uv(np.stack([x * k, L], -1)),
                'cheek': uv([(43, 1520), (58, 1520), (43, 1510)]), 'brow': uv(resample(self.brow, 9)), 'nose': uv([(0, 1512), (0, 1541)])}
