"""The cutting table: garments as sheets laid over a build.

Every sheet is made once, finely, with its folds and hems. A figure close to the reader takes every second row and
column of it, one across the street every fourth, one far away every eighth; the light always comes from the fine one.
"""
import numpy as np
from scipy.interpolate import CubicSpline, RegularGridInterpolator
from scipy.ndimage import gaussian_filter1d
from .core import *
from .body import RINGS
from .face import paint, facing, ZONE, KIND
from . import folds as fold

SIZE = 2.4          # metres of cloth that one unit of a sheet's coordinates stands for
GRID = 8            # rows and columns come in eights, so that the coarsest model still has all corners


class Sheet:
    """A grid of points nr x nc. `wrap` closes it round; faces where `mask` is false are left out."""

    def __init__(self, P, zone='top', kind='twill', shade=1., wrap=True, W=None, edge=.85, mask=None, UV=None, N=None, least=8, flip=None):
        self.P = np.asarray(P, float)
        self.nr, self.nc = self.P.shape[:2]
        g = (self.nr, self.nc)
        self.shade = np.broadcast_to(np.asarray(shade, float), g).copy()
        self.zone, self.kind, self.wrap, self.edge = zone, kind, wrap, edge
        self.mask = np.ones(g, bool) if mask is None else mask
        self.W = {k: np.broadcast_to(np.asarray(v, float), g).copy() for k, v in (W or {'Chest': 1.}).items()}
        self.UV, self.N, self.least = UV, N, least
        self.flip = flip
        self.fold = None                                             # (strokes, mm round, mm long, U, V): painted at the picture's own resolution
        self.marks, self.borders, self.stamps = [], [], []
        self.loose = False                                           # hangs from the trunk and has to give way to the legs (web/figure.js)
        self.zones = None                                            # rows of another colour: [(row0, row1, zone, kind)]

    def extent(self):
        """Millimetres round and down, on average, at every column and row; a closed sheet has its first column twice."""
        P = self.P
        Q = np.concatenate([P, P[:, :1]], 1) if self.wrap else P
        x = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=1), axis=-1).mean(0))]
        y = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1).mean(1))]
        return x, y

    def faces(self, rows, cols):
        """Faces between picked rows and columns, as places in the picked grid."""
        i = np.arange(len(rows) * len(cols)).reshape(len(rows), len(cols))
        Q = np.stack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]], -1)
        m = self.mask[np.ix_(rows[:-1], cols[:-1])]
        return tris(Q[m]) if m.any() else np.zeros((0, 3), int)

    def pick(self, step):
        r = np.arange(0, self.nr, min(step, max(self.nr - 1, 1)))
        c = np.arange(0, self.nc, step)
        if r[-1] != self.nr - 1:
            r = np.r_[r, self.nr - 1]
        if self.wrap:
            c = np.r_[c, self.nc]
        elif c[-1] != self.nc - 1:
            c = np.r_[c, self.nc - 1]
        return r, c

    def emit(self, step):
        """The sheet at a level of detail, as a Part. Its shared normals must have been worked out before."""
        r, c = self.pick(step)
        cut = sorted({q for z in self.zones or [] for q in z[:2] if 0 < q < self.nr - 1})
        r = np.unique(np.r_[r, A(cut, int)]) if cut else r
        out = []
        # A row where the cloth changes belongs to both sides; one row for both would run through every colour between them.
        for lo, hi in zip([0, *cut], [*cut, self.nr - 1]):
            rr = r[(r >= lo) & (r <= hi)]
            zone, kind = self.zone, self.kind
            for r0, r1, z, k in self.zones or []:
                if r0 <= lo and hi <= r1:
                    zone, kind = z, k
            I = np.ix_(rr, c % self.nc)
            F = self.faces(rr, c)
            V, N = self.P[I].reshape(-1, 3), self.N[I].reshape(-1, 3)
            n = len(V)
            uv = np.zeros((n, 2)) if self.UV is None else self.UV[np.ix_(rr, c if self.UV.shape[1] > self.nc else c % self.nc)].reshape(-1, 2)
            # The fourth byte of cloth holds two things: the width of the ink line in one half of its range, and in which half, whether it hangs loose.
            edge = self.edge / 2 + .5 * self.loose if KIND[kind] < 10 or KIND[kind] == 14 or KIND[kind] > 15 else self.edge
            C = paint(zone, kind, np.clip(self.shade[I], 0, 1).ravel(), edge, n)
            out.append(Part(V, facing(V, F, N) if len(F) else F, N, uv, C, {k: w[I].ravel() for k, w in self.W.items()}))
        return Part.join(out) if len(out) > 1 else out[0]


class Hung(list):
    """The sheets of a coat, a shirt or a skirt."""

    def append(self, s):
        s.loose = True
        super().append(s)


def atlas(sheets, px=1024):
    """Lay all sheets flat on one picture of SIZE metres and draw on it. R: folds, G: ink lines, B: paint in the trim colour. Sets the places in the picture."""
    from scipy.ndimage import map_coordinates
    im = np.zeros((px, px, 3)); im[..., 0] = 1
    todo = []
    for s in sheets:
        if s.UV is not None:
            continue
        x, y = s.extent()
        if (x[-1] * y[-1] < 2500 and not s.marks and not s.borders and not s.stamps) or s.kind in ('line',):
            s.UV = np.full(s.P.shape[:2] + (2,), 3.5 / px)
            continue
        todo.append((s, x, y))
    todo.sort(key=lambda q: -q[2][-1])
    mm, gap = SIZE * 1000 / px, 3
    ox, oy, shelf = 10, 1, 0
    for s, x, y in todo:
        w, h = x[-1] / mm, y[-1] / mm
        if ox + w + gap > px:
            ox, oy, shelf = 1, oy + shelf + gap, 0
        assert ox + w < px and oy + h < px, f'the picture is too small for {s.zone} {s.kind}: {w:.0f} x {h:.0f} at {oy:.0f}'
        X, Y = np.meshgrid(ox + x / mm, oy + y / mm)
        s.UV = np.stack([X, Y], -1) / px
        shelf = max(shelf, h)
        if s.fold:
            strokes, rm, lm, U, V = s.fold
            x0, x1, y0, y1 = int(ox) - 1, min(int(np.ceil(ox + w)) + 2, px), int(oy) - 1, min(int(np.ceil(oy + h)) + 2, px)
            gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(max(y0, 0), y1) + .5)
            c = np.interp((gx - ox) * mm, x, np.arange(len(x)))
            r = np.interp((gy - oy) * mm, y, np.arange(len(y)))
            Ue = np.concatenate([U, U[:, :1] + 1.], 1) if s.wrap else U
            Ve = np.concatenate([V, V[:, :1]], 1) if s.wrap else V
            u, v = (map_coordinates(q, [r, c], order=1, mode='nearest') for q in (Ue, Ve))
            _, sh = fold.folds(u, v, strokes, rm, lm, drawn=True)
            im[max(y0, 0):y1, x0:x1, 0] = np.minimum(im[max(y0, 0):y1, x0:x1, 0], sh)
        col, row = (lambda q: ox + np.interp(q, np.arange(len(x)), x) / mm), (lambda q: oy + np.interp(q, np.arange(len(y)), y) / mm)
        for q, a, b, ch in s.marks:                                      # drawn on the cloth: points (column, row), width in mm, strength, 1 ink or 2 paint
            q = np.asarray(q, float)
            draw(im[..., ch], np.stack([col(q[:, 0]), row(q[:, 1])], -1), a / mm, b)
        for sides, inset, a, b, ch in s.borders:                         # along the edges of the sheet: t, b, l, r; inset and width in mm
            i = inset / mm
            box = dict(t=[(ox, oy + i), (ox + w, oy + i)], b=[(ox, oy + h - i), (ox + w, oy + h - i)], l=[(ox + i, oy), (ox + i, oy + h)], r=[(ox + w - i, oy), (ox + w - i, oy + h)])
            for e in sides:
                draw(im[..., ch], A(box[e], float), a / mm, b)
        for f in s.stamps:                                               # a picture of one's own: f(mm across, mm down, width, height) -> (channel, strength)
            x0, x1, y0, y1 = int(ox), min(int(np.ceil(ox + w)), px), int(oy), min(int(np.ceil(oy + h)), px)
            gx, gy = np.meshgrid(np.arange(x0, x1) + .5, np.arange(y0, y1) + .5)
            ch, v = f((gx - ox) * mm, (gy - oy) * mm, x[-1], y[-1])
            im[y0:y1, x0:x1, ch] = np.maximum(im[y0:y1, x0:x1, ch], v)
        ox += w + gap
    return im


def draw(im, p, w, strength):
    for a, b in zip(p[:-1], p[1:]):
        lo, hi = np.floor(np.minimum(a, b) - w - 1).astype(int), np.ceil(np.maximum(a, b) + w + 1).astype(int)
        lo, hi = np.maximum(lo, 0), np.minimum(hi, [im.shape[1], im.shape[0]])
        if (hi <= lo).any():
            continue
        gx, gy = np.meshgrid(np.arange(lo[0], hi[0]) + .5, np.arange(lo[1], hi[1]) + .5)
        d = b - a
        k = np.clip(((gx - a[0]) * d[0] + (gy - a[1]) * d[1]) / max(d @ d, 1e-9), 0, 1)
        e = np.hypot(gx - a[0] - k * d[0], gy - a[1] - k * d[1])
        v = im[lo[1]:hi[1], lo[0]:hi[0]]
        np.maximum(v, strength * np.clip(w / 2 + .5 - e, 0, 1), out=v)


def finish(sheets, out_from=None):
    """Normals over all sheets, shared where they meet. Outside is the side away from the middle of each piece unless a sheet knows better."""
    V, F, o = [], [], 0
    for s in sheets:
        if s.N is None:
            f = s.faces(np.arange(s.nr), np.arange(s.nc + 1) if s.wrap else np.arange(s.nc))
            if s.wrap:
                f = f // (s.nc + 1) * s.nc + f % (s.nc + 1) % s.nc
            P = s.P.reshape(-1, 3)
            n = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]])
            m = P[f].mean(1)
            mid = s.P.mean(1)[np.minimum(f[:, 0] // s.nc, s.nr - 1)] if s.wrap else None
            if s.flip is None and s.wrap:
                sign = np.sign((n * (m - mid)).sum())
            else:
                sign = -1 if s.flip else 1
            V.append(P); F.append((f if sign >= 0 else f[:, ::-1]) + o); o += len(P)
    if not V:
        return sheets
    V, F = np.vstack(V), np.vstack(F)
    _, k = np.unique(np.round(V * 50).astype(int), axis=0, return_inverse=True)
    k = k.reshape(-1)
    n = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])
    N = np.zeros((k.max() + 1, 3))
    for a in range(3):
        np.add.at(N, k[F[:, a]], n)
    N, o = unit(N)[k], 0
    for s in sheets:
        if s.N is None:
            s.N = N[o:o + s.nr * s.nc].reshape(s.P.shape); o += s.nr * s.nc
            bare = np.linalg.norm(s.N, axis=-1) < .5                      # points all of whose faces are left out: coarser models may still use them
            if bare.any() and not bare.all():
                from scipy.ndimage import distance_transform_edt
                near = distance_transform_edt(bare, return_distances=False, return_indices=True)
                s.N = s.N[tuple(near)]
    return sheets


def emit(sheets, step):
    return [s.emit(min(step, s.least)) for s in sheets]


# ---------------------------------------------------------------- the dress form
class Form:
    """The dummy as a function of ring (0 neck .. 10 seat) and turn (0 front, .25 left, .5 back)."""

    def __init__(self, b):
        self.b = b
        T = b.T
        full = np.concatenate([T, T[:, 5:0:-1] * [-1, 1, 1]], 1)
        P = np.concatenate([full, full[:, :1]], 1)
        P[:, -1] = P[:, 0]
        self.u = CubicSpline(np.linspace(0, 1, 13), P, axis=1, bc_type='periodic')
        self.zs = full[..., 2].mean(1)

    def __call__(self, s, u):
        """s (nr,) or (nr, nc), u (nc,)"""
        R = self.u(np.mod(u, 1.))                                       # rings x nc x 3
        f = CubicSpline(np.arange(11), R, axis=0, bc_type='natural')
        s = np.asarray(s, float)
        if s.ndim == 1:
            return f(np.clip(s, -.3, 10))
        return np.stack([f(np.clip(s[:, c], -.3, 10))[np.arange(len(s)), c] for c in range(R.shape[1])], 1)

    def ring_at(self, z):
        return np.interp(-np.asarray(z), -self.zs, np.arange(11))


def trunk_weights(b, P, legs=0.):
    """Hips, spine and chest by height; below the seat cloth follows the thighs by `legs`."""
    z = P[..., 2]
    J = b.J
    c = smoothstep(J['Spine'][2] + 50 * b.k, J['Chest'][2] + 45 * b.k, z)
    h = smoothstep(J['Spine'][2] + 30 * b.k, J['Hips'][2] + 5, z)
    W = {'Chest': c, 'Hips': (1 - c) * h, 'Spine': (1 - c) * (1 - h)}
    if legs:
        hip, knee = J['UpperLeg'][2], J['LowerLeg'][2]
        k = legs * smoothstep(hip + 25, hip - 150 * b.k, z)
        l = smoothstep(-55, 55, P[..., 0])
        low = smoothstep(knee + 50, knee - 90, z) * .75
        for q, w in (('Left', l), ('Right', 1 - l)):
            W[q + 'UpperLeg'], W[q + 'LowerLeg'] = k * w * (1 - low), k * w * low
        W['Hips'] = W['Hips'] * (1 - k)
    return W


def hem(P, n=GRID, depth=26., thick=3.5, end=True, N=None, C=None):
    """Rows that turn the edge of a tube inwards. Returns points and shade to add after the last row (or before the first)."""
    E, B = (P[-1], P[-1] - P[-3]) if end else (P[0], P[0] - P[2])
    B = unit(B)
    c = E.mean(0) if C is None else C
    out = E - c
    out -= (out * B).sum(-1, keepdims=True) * B
    out = unit(out)
    rows, sh = [], []
    for j in range(1, n + 1):
        a = j / n
        q = min(a * 2, 1) * np.pi
        rows.append(E - out * thick * (1 - np.cos(q)) * .5 + B * np.sin(q) * thick * .45 - B * depth * max(0, a * 2 - 1))
        sh.append(lerp(.9, .22, smoothstep(.15, .9, a)))
    if not end:
        rows, sh = rows[::-1], sh[::-1]
    return A(rows), A(sh)


class Top:
    """A garment for the upper body: trunk with armholes, sleeves, a hem. Everything that sits on it asks it for places."""
    NC, HR0, HR1, HW = 96, 8, 32, 16                          # columns; rows of the armhole; half its width in columns

    def __init__(self, b, zone='top', kind='twill', hem_z=850., ease=((0, 6), (2, 8), (4, 12), (7, 16), (10, 14)), taper=.10, neck=.45, vee=0., flare=0., waves=(0, 0., 0.), loose=1.0, waist=0., seed=1,
                 open_=None, sleeve=((0, 12), (.25, 12), (1, 12), (1.95, 10)), cuff=1.0, armhole=1.0, legs=.8, folds=None, sleeve_folds=None, thick=3.5, sleeves=True, puff=0., drop=0., edge=.85, back_neck=0., arm_zone=None, arm_kind=None, step_in=None, sleeve_end=1.96, skirt=0., only=None, seams=True, low=None, high=None, quilt=None, pleats=None):
        self.b, self.form, self.zone, self.kind, self.edge = b, Form(b), zone, kind, edge
        self.seams, self.thick = seams, thick
        k = b.k
        nc = self.NC
        u = np.arange(nc) / nc
        self.uc = u
        c = np.cos(2 * np.pi * u)
        # Rows: shoulders, armhole, body.
        s0 = neck + vee * smoothstep(.55, 1, c) + back_neck * smoothstep(-.4, -1, c)
        top, bot = 1.72, 3.95 + (armhole - 1) * 1.5
        up = np.stack([lerp(s0, top, t) for t in np.linspace(0, 1, self.HR0 + 1)[:-1]])
        arm = np.linspace(top, bot, self.HR1 - self.HR0 + 1)
        zb = float(np.interp(bot, np.arange(11), self.form.zs))
        end = hem_z * k if hem_z > 20 else hem_z
        n = int(np.ceil((zb - end) / (15. * k) / GRID)) * GRID
        zz = np.linspace(zb, end, n + 1)[1:]
        seat = self.form.zs[10]
        sb = self.form.ring_at(np.maximum(zz, seat))
        S = np.vstack([up, np.repeat(np.r_[arm, sb][:, None], nc, 1)])
        P = self.form(S, u)
        below = np.r_[np.zeros(len(S) - n), np.maximum(seat - zz, 0)]
        cen = np.stack([0 * S[:, 0], P[..., 1].mean(1), 0 * S[:, 0]], -1)
        D = P - cen[:, None]
        D[..., 2] = 0
        R = np.linalg.norm(D, axis=-1)
        D = D / R[..., None]
        sm = S.mean(1)
        e = curve(*zip(*ease), sm) * k
        shoulder = smoothstep(2.6, 1.2, sm)[:, None]                 # on the shoulders cloth lies upwards, not outwards
        R = R + (e * (1 - .75 * shoulder[:, 0]))[:, None]
        P[..., 2] += e[:, None] * shoulder * .75
        # It hangs from chest and shoulder blades.
        z = P[..., 2].mean(1)
        for i in range(self.HR1 - 6, len(R)):
            R[i] = np.maximum(R[i], R[i - 1] - taper * (z[i - 1] - z[i]) - (.8 if waist and abs(sm[i] - 6.6) < .6 else 0))
        R *= (1 + flare * below / 400)[:, None]
        w_n, w_a, w_p = waves
        if w_n:
            wav = np.cos(2 * np.pi * (w_n * u + w_p) + .8 * np.sin(4 * np.pi * u)) + .35 * np.cos(2 * np.pi * ((w_n + 3) * u + 2.1 * w_p))
            R += w_a * k * wav * smoothstep(0, 330 * k, below)[:, None]
        if waist:
            i = np.argmin(np.abs(sm - 7.0))
            R -= (R[i] - (R[i].min() * .25 + (np.linalg.norm((self.form(A([7.0]), u)[0] - cen[i]) * [1, 1, 0], axis=-1) + 7 * k) * .75)) * waist * np.exp(-((sm - 7.0) / 1.15) ** 2)[:, None]
        R = np.concatenate([R[:self.HR1 - 6], gaussian_filter1d(R[self.HR1 - 8:], 1.6, axis=0, mode='nearest')[2:]])
        # Folds.
        V = np.clip((z[0] - z) / (z[0] - seat), 0, 1.6)
        UU, VV = np.meshgrid(u, V)
        strokes = fold.body(loose, seed, waist, skirt=skirt) if folds is None else folds
        mms = float(R.mean() * 6.3), float(z[0] - seat)
        H, _ = fold.folds(UU, VV, strokes, *mms)
        sh = np.ones(H.shape)
        R += H * k * .7
        if quilt:                                                     # down in chambers: (height of one, how far it swells)
            q_h, q_d = quilt
            R += q_d * k * (np.abs(np.sin(np.pi * (z - end) / (q_h * k))) ** .55 - .35)[:, None] * smoothstep(1.2, 2.4, sm)[:, None]
        if pleats:                                                    # knife pleats: (number, depth)
            p_n, p_d = pleats
            saw = np.mod(u * p_n, 1.)
            R += p_d * k * (smoothstep(0, .72, saw) - smoothstep(.80, 1., saw) - .5)[None] * smoothstep(-30, 260 * k, below + np.maximum(0, (1010 * k - z)) * .8)[:, None]
        P = cen[:, None] + D * R[..., None] + np.stack([0 * P[..., 2], 0 * P[..., 2], P[..., 2]], -1)
        P[..., 2] -= below[:, None]
        if drop:
            P[..., 2] += drop * k * np.cos(2 * np.pi * u)[None] * smoothstep(0, 1, below / max(below.max(), 1))[:, None]
        self.S, self.R0, self.cen, self.below = S, R, cen, below
        sh *= 1 - .10 * smoothstep(.55, 0, np.abs(np.sin(2 * np.pi * u)))[None] * 0
        sh *= 1 - .22 * np.exp(-((sm - 3.7) / 1.3) ** 2)[:, None] * np.exp(-((np.minimum(np.abs(u - .25), np.abs(u - .75))) / .055) ** 2)[None]     # under the arms
        # Opening down the front.
        self.open = open_
        wrap = open_ is None
        if open_:
            gap = curve(*zip(*open_), np.clip(sm + below / 90, 0, 16)) * k          # half the gap in mm along the rows
            half = np.stack([np.interp(g, np.r_[0, np.cumsum(np.linalg.norm(np.diff(P[i, :nc // 2], axis=0), axis=-1))], u[:nc // 2]) for i, g in enumerate(gap)])
            q = np.linspace(0, 1, nc + 1)
            ease_q = lambda h: np.where(q < .25, h + (1 - h / .25) * q, np.where(q > .75, 1 - h - (1 - h / .25) * (1 - q), q))
            U = np.stack([ease_q(h) for h in half])
            ext = np.concatenate([P, P[:, :1]], 1); exs = np.concatenate([sh, sh[:, :1]], 1)
            uu = np.r_[u, 1.]
            P = np.stack([CubicSpline(uu, ext[i], axis=0, bc_type='periodic' if np.allclose(ext[i, 0], ext[i, -1]) else 'not-a-knot')(U[i]) for i in range(len(P))])
            sh = np.stack([np.interp(U[i], uu, exs[i]) for i in range(len(P))])
            UU, VV = U, np.repeat(VV[:, :1], U.shape[1], 1)
            self.uc = q
        W = trunk_weights(b, P, legs)
        # Armholes.
        ncol = P.shape[1]
        mask = np.ones((len(P), ncol), bool)
        self.sheets, self.arms = Hung(), {}
        c0 = nc // 4
        for sg, mid in (('Left', c0), ('Right', 3 * c0)):
            a, bb = mid - self.HW // 2, mid + self.HW // 2
            mask[self.HR0:self.HR1, a:bb] = False
            self.arms[sg] = a, bb
        # The arm carries the cloth near it along.
        near = smoothstep(2.0, .0, np.maximum(np.maximum(self.HR0 - np.arange(len(P)), np.arange(len(P)) - self.HR1), 0) / 6)[:, None]
        for sg, (a, bb) in self.arms.items():
            i = np.arange(ncol)
            n2 = near * smoothstep(1.4, 0, np.maximum(np.maximum(a - i, i - bb), 0) / 6)[None]
            k_ = np.clip(n2, 0, 1)
            ws = .42 * k_ * smoothstep(3.6, 1.6, S.mean(1))[:, None]
            wa = .30 * k_
            for q in W:
                W[q] = W[q] * (1 - ws - wa)
            W[sg + 'Shoulder'], W[sg + 'UpperArm'] = ws, wa
        hp, hs = hem(P, thick=thick, C=np.r_[0, cen[-1][1], P[-1, :, 2].mean()])
        if high is not None:                                          # a skirt: nothing above the waistband
            mask[P[..., 2].mean(1) > high * k] = False
        if low is not None:
            mask[P[..., 2].mean(1) < low * k] = False
        if only:                                                     # worn under something: what nobody sees is left out
            c = np.minimum(np.arange(ncol), ncol - 1 - np.arange(ncol)) / ncol
            mask[:, c > only] = False
        self.P, self.W, self.mask = P, W, mask
        full = np.vstack([P, hp])
        shade = np.vstack([sh, hs[:, None] * sh[-1:]])
        ext = lambda w: np.vstack([w, np.repeat(w[-1:], len(hp), 0)])
        self.trunk = Sheet(full, zone, kind, shade, wrap, {q: ext(w) for q, w in W.items()}, edge, np.vstack([mask, np.repeat(mask[-1:], len(hp), 0)]))
        self.nh = len(hp)
        if not wrap:
            orient(self.trunk, (full - [0, 14, 0]) * [1, 1, 0], nc // 3)
        self.trunk.fold = strokes, *mms, ext(UU), np.vstack([VV, VV[-1:] + np.linspace(.01, .1, len(hp))[:, None]])
        if seams:
            self.trunk.borders.append(('b', 26 + 2 * thick, 1.6, .42, 1))
        self.sheets.append(self.trunk)
        if open_:
            self._edges(full, shade, W, len(hp), thick, zone, kind, edge, gap)
        if sleeves:
            for sg in ('Left', 'Right'):
                self.quilt = quilt
                self._sleeve(sg, sleeve, loose, seed, cuff, thick, puff, arm_zone or zone, arm_kind or kind, sleeve_folds, edge, sleeve_end)

    def _edges(self, full, shade, W, nh, thick, zone, kind, edge, gap):
        """Front edges turned under."""
        P = full[:len(full) - nh]
        for col, d in ((0, 1), (-1, -1)):
            E, I = P[:, col], P[:, col + 3 * d]
            t = unit(I - E)
            n = unit(np.cross(np.gradient(E, axis=0), t)) * d
            n = np.where((n * (E - [0, 14, 0])).sum(-1, keepdims=True) * 1 > 0, n, -n)
            rows = [E]
            sh = [shade[:len(E), col]]
            for j in range(1, 9):
                a = j / 8
                q = a * np.pi
                d2 = 0 * a
                rows.append(E - n * (thick * (1 - np.cos(q)) * .5 + d2 ** 2 / 150 + d2 * .10) - t * np.sin(q) * thick * .45 + t * d2)
                sh.append(shade[:len(E), col] * lerp(.95, .30, smoothstep(.2, .8, a)))
            G = np.stack(rows, 1)
            w = {q: np.repeat(v[:, [col]], 9, 1) for q, v in W.items()}
            q = orient(Sheet(G, zone, kind, np.stack(sh, 1), False, w, edge), np.repeat(n[:, None], 9, 1), 0, int(np.argmax(gap[:len(E) - 1])))              # judged where the front is widest open: shut, it has no sides
            q.mask[gap[:len(E)] < 3] = False                              # where the front is shut nobody sees its edge
            self.sheets.append(q)

    def _sleeve(self, sg, table, loose, seed, cuff, thick, puff, zone, kind, strokes, edge, end):
        b, k = self.b, self.b.k
        s = 1 if sg == 'Left' else -1
        a, bb = self.arms[sg]
        r0, r1 = self.HR0, self.HR1
        # The rim of the hole, starting at the top middle and going to the front first.
        m = (a + bb) // 2
        fr, bk = (a, bb) if s > 0 else (bb, a)
        d = -1 if s > 0 else 1
        idx = [(r0, c) for c in range(m, fr, d)] + [(r, fr) for r in range(r0, r1)] + [(r1, c) for c in range(fr, bk, -d)] + [(r, bk) for r in range(r1, r0, -1)] + [(r0, c) for c in range(bk, m, d)]
        idx = A(idx)
        def inner(r, c):
            return (r - 2 * (r == r0) + 2 * (r == r1), c - 2 * d * -1 * (c == fr) * 1 + 0)
        ro, co = idx.T
        r_in = ro + np.where(ro == r0, -3, 0) + np.where(ro == r1, 3, 0)
        c_in = co + np.where(co == fr, 3 * d, 0) + np.where(co == bk, -3 * d, 0)
        loop, ring_in = self.P[ro, co], self.P[r_in, c_in]
        J, m_ = b.J['UpperArm'] * [s, 1, 1], b.m
        Rm = rot('y', s * m_['arm'])
        ax, upv = Rm @ A([s, 0, 0.]), Rm @ A([0, 0, 1.])
        fw = A([0, -1., 0])
        L1, L2 = m_['upper'], m_['fore']
        nc = len(idx)
        rel = loop - J
        ang = np.unwrap(np.arctan2(rel @ fw, rel @ upv))
        ang -= 2 * np.pi * np.round(ang[0] / (2 * np.pi))
        even = np.linspace(0, 2 * np.pi, nc, endpoint=False)
        n = 48
        t = np.r_[np.linspace(.16, end, n)]
        et = curve(*zip(*table), np.clip(t, 0, 1.95)) * k
        up = lambda q: [np.interp(np.clip(t, 0, 1), *zip(*[(x[0], x[q]) for x in b.arm_t['up']])), np.interp(np.clip(t - 1, 0, 1), *zip(*[(x[0], x[q]) for x in b.arm_t['fore']]))]
        rf, ru = (np.where(t < 1, *up(q)) + et for q in (1, 2))
        rf, ru = gaussian_filter1d(rf, 1.5, mode='nearest'), gaussian_filter1d(ru, 1.5, mode='nearest')
        if puff:
            rf, ru = rf * (1 + puff * np.sin(np.pi * np.clip((t - .1) / 1.85, 0, 1)) ** .6), ru * (1 + puff * np.sin(np.pi * np.clip((t - .1) / 1.85, 0, 1)) ** .6)
        if self.quilt:
            q_h, q_d = self.quilt
            w_ = q_d * k * (np.abs(np.sin(np.pi * np.where(t < 1, t * L1, L1 + (t - 1) * L2) / (q_h * k))) ** .55 - .35) * smoothstep(.10, .35, t)
            rf, ru = rf + w_, ru + w_
        # Cloth hangs below the arm.
        q = lerp(ang[None], even[None], smoothstep(.1, .75, t)[:, None])
        cen = J + ax * (np.minimum(t, 1) * L1 + np.maximum(t - 1, 0) * L2)[:, None]
        UU, VV = np.broadcast_to(even / (2 * np.pi), (n, nc)), np.repeat((t / end)[:, None], nc, 1)
        strokes = fold.sleeve(loose, seed + (s < 0) * 7, cuff) if strokes is None else strokes
        mms = float((rf + ru).mean() * np.pi), L1 + L2
        H, _ = fold.folds(UU, VV, strokes, *mms)
        sh = np.ones(H.shape)
        H *= k * .7
        sag = np.sin(np.pi * np.clip(t / end, 0, 1)) * et * .25
        P = cen[:, None] + (np.sin(q) * (rf[:, None] + H))[..., None] * fw + (np.cos(q) * (ru[:, None] + H) - sag[:, None])[..., None] * upv
        # From the trunk over the rim into the tube without a kink.
        key = np.r_[-.10, 0, t[4:] + .10 * 0]
        C = np.concatenate([ring_in[None], loop[None], P[4:]])
        tt = np.r_[0, t]
        G = CubicSpline(np.r_[-.09, 0, t[4:]], C, axis=0)(tt)
        G[5:] = np.concatenate([P[4:]])
        G[1:1 + 24] = lerp(G[1:25], gaussian_filter1d(G, 1.0, axis=0, mode='nearest')[1:25], .6)
        G[0] = loop
        sh = np.vstack([self.trunk.shade[ro, co], sh])
        sh *= 1 - .30 * np.exp(-((np.r_[0, t] - .05) / .35) ** 2)[:, None] * np.exp(-((np.r_[even] - np.pi) / .9) ** 2)[None]
        # Rows in eights: rim + 48.
        ta = tt
        el = smoothstep(1 - .20, 1 + .20, ta)
        wa = smoothstep(.0, .24, ta)                                     # the first ring is the rim of the trunk's hole and moves with it
        W0 = {q: v[ro, co] for q, v in self.W.items()}
        W = {q: (1 - wa)[:, None] * v[None] for q, v in W0.items()}
        W[sg + 'UpperArm'] = W.get(sg + 'UpperArm', 0) + (wa * (1 - el))[:, None] * np.ones(nc)
        W[sg + 'LowerArm'] = (wa * el)[:, None] * np.ones(nc)
        hp, hs = hem(G, thick=thick, depth=34)
        ext = lambda w: np.vstack([w, np.repeat(w[-1:], len(hp), 0)])
        sheet = Sheet(np.vstack([G, hp]), zone, kind, np.vstack([sh, hs[:, None] * sh[-1:]]), True, {q: ext(w) for q, w in W.items()}, edge)
        sheet.t = tt
        vv = np.r_[0, t] / end
        sheet.fold = strokes, *mms, np.repeat(even[None] / (2 * np.pi), len(sheet.P), 0), np.repeat(np.r_[vv, vv[-1] + np.linspace(.01, .1, len(hp))][:, None], nc, 1)
        sheet.frame = cen, fw, upv, ax
        if self.seams:
            sheet.borders.append(('b', 34 + 2 * thick + 12, 1.6, .42, 1))
            sheet.borders.append(('t', 1.2, 2.2, .75, 1))
        setattr(self, 'sleeve' + sg[0], sheet)
        self.sheets.append(sheet)

    # -------------------------------------------- places on the garment
    def _maps(self):
        if not hasattr(self, '_z'):
            self._z = self.P[..., 2]
            self._n = None
        return self._z

    def at(self, U, Z, lift=0., N=None):
        """Points on the trunk by turn (0 front, + left, may be negative) and height in reference millimetres, `lift` outside it; with normals and weights."""
        z = self._maps()
        U, Z, lift = np.broadcast_arrays(np.asarray(U, float), np.asarray(Z, float) * self.b.k, np.asarray(lift, float) * self.b.k)
        g = U.shape
        u = np.mod(U.ravel(), 1.)
        ncol = self.P.shape[1]
        if self.trunk.wrap:
            c = u * ncol
        else:
            c = np.interp(u, self.uc, np.arange(ncol))
        i = np.floor(c).astype(int); f = c - i
        i0, i1 = i % ncol, ((i + 1) % ncol if self.trunk.wrap else np.minimum(i + 1, ncol - 1))
        zc = z[:, i0] * (1 - f) + z[:, i1] * f
        r = np.array([np.interp(-q, -zc[:, k], np.arange(len(z))) for k, q in enumerate(Z.ravel())])
        a = np.floor(r).astype(int); a = np.minimum(a, len(z) - 2); h = r - a

        def read(M):
            e = (1,) * (M.ndim - 2)
            f_, h_ = f.reshape(-1, *e), h.reshape(-1, *e)
            return (M[a, i0] * (1 - f_) + M[a, i1] * f_) * (1 - h_) + (M[a + 1, i0] * (1 - f_) + M[a + 1, i1] * f_) * h_
        if self._n is None:
            P = self.P
            du = np.roll(P, -1, 1) - np.roll(P, 1, 1) if self.trunk.wrap else np.gradient(P, axis=1)
            dv = np.gradient(P, axis=0)
            n = unit(np.cross(du, dv))
            n *= np.sign((n * (P - [0, 14, 0]) * [1, 1, 0]).sum())
            self._n = gaussian_filter1d(gaussian_filter1d(n, 1.5, axis=0), 1.5, axis=1, mode='wrap')
        N = unit(read(self._n))
        P = read(self.P) + N * lift.ravel()[:, None]
        W = {q: read(w).reshape(g) for q, w in self.W.items()}
        return P.reshape(g + (3,)), N.reshape(g + (3,)), W

    def patch(self, u0, u1, z0, z1, lift=3., zone=None, kind=None, n=(8, 8), shape=None, shade=1., edge=.9, lines=True, flat=False):
        """A piece sewn on: pocket, flap, badge, placket. u0, u1 in mm round from the front middle at that height."""
        nr, nc = n
        a, c = np.linspace(0, 1, nr + 1), np.linspace(0, 1, nc + 1)
        X, Y = np.meshgrid(c, a)
        x, z = lerp(u0, u1, X), lerp(z0, z1, Y)
        if shape:
            x, z = shape(X, Y, x, z)
        r = float(np.interp(-np.mean([z0, z1]) * self.b.k, -self.P[..., 2].mean(1), np.linalg.norm(np.diff(np.concatenate([self.P, self.P[:, :1]], 1), axis=1), axis=-1).sum(1)))
        rim = np.minimum(np.minimum(X, 1 - X) * abs(u1 - u0), np.minimum(Y, 1 - Y) * abs(z1 - z0))
        l = lift * lerp(.42, 1, smoothstep(-.01, max(lift * .8, 2.), rim)) + .3
        if flat:
            l = np.full(x.shape, float(lift))
        P, N, W = self.at(x * self.b.k / r, z, l)
        s = Sheet(P, zone or self.zone, kind or self.kind, shade * lerp(.62, 1, smoothstep(0, 5, rim)), False, W, edge, least=4 if min(n) > 4 else 4)
        s.flip = np.sign((np.cross(P[1, 0] - P[0, 0], P[0, 1] - P[0, 0]) * N[0, 0]).sum()) > 0
        s.flip = bool(s.flip) ^ True ^ True
        if lines:
            s.borders += [('tblr', 1.0, 2.2, .75, 1), ('tblr', 6.5, 1.3, .32, 1)]
        self.sheets.append(orient(s, N))
        return s

    def lapels(self, brk, top, wide, notch=(.80, .60), out=1.0, zone=None, kind=None, lift=(2., 7.), piping=0.):
        """Two lapels that lie on the front from the breaking height up to the seam of the collar. wide: greatest width in mm; notch: (height share, width share) where the step is cut."""
        got = []
        t = np.linspace(0, 1, 17)
        w = PchipInterpolator([0, .12, .45, notch[0], 1.0], [2, wide * .30, wide * .80, wide * out, wide * notch[1]])(t)
        X = np.r_[0, .05, .16, .34, .54, .74, .90, 1.0, 1.0]
        L = lift[0] + (lift[1] - lift[0]) * smoothstep(0, .16, X); L[0] = .6; L[-2] = lift[1] - .4; L[-1] = 1.
        for s in (1, -1):
            z = lerp(top, brk, t)[:, None] + 0 * X
            w_ = w[::-1][:, None]
            # The upper edge rises outwards: the point of the lapel.
            z = z + (X * w_) * .30 * smoothstep(.35, 0, t)[:, None]
            x = s * X * w_
            r = np.interp(-z.mean(1) * self.b.k, -self.P[..., 2].mean(1), np.linalg.norm(np.diff(self.P, axis=1), axis=-1).sum(1))
            P, N, W = self.at(np.clip(x * self.b.k / r[:, None], -1, 1) + (0 if s > 0 else 1 - 1e-6), z, L)
            q = Sheet(P, zone or self.zone, kind or self.kind, np.broadcast_to(A([.72, .92, 1, 1, 1, 1, 1, .95, .6]), z.shape), False, W, .95, least=4)
            side = lift[1] - 1.4                                       # the last two columns are the thickness of the cloth
            q.borders += [('t', 1.0, 2.4, .8, 1), ('r', side + .4, 2.4, .8, 1), ('r', side + 8, 1.3, .30, 1), ('t', 8, 1.3, .30, 1)]
            if piping:
                q.borders += [('t', 2 + piping / 2, piping, 1., 2), ('r', side + 1 + piping / 2, piping, 1., 2)]
            self.sheets.append(orient(q, N)); got.append(q)
        return got

    def belt(self, z, width, lift=5., zone='trim', kind='leather', tilt=0., n=GRID, u=None, shade=1.):
        """A band all round at a height."""
        nc = self.NC
        uu = np.arange(nc) / nc if u is None else np.linspace(*u, nc + 1)
        prof = [(-1.0, .0), (-1.0, .7), (-.85, 1), (-.4, 1.05), (0, 1.08), (.4, 1.05), (.85, 1), (1.0, .7), (1.0, 0.)]
        Z = A([[z + p * width / 2 + tilt * np.cos(2 * np.pi * q) for q in uu] for p, _ in prof])
        P, N, W = self.at(np.broadcast_to(uu, Z.shape), Z, A([l for _, l in prof])[:, None] * lift)
        s = Sheet(P, zone, kind, shade * A([.6, .9, 1, 1, 1, 1, 1, .9, .6])[:, None], u is None, W, .9)
        self.sheets.append(orient(s, N))
        return s

    def buckle(self, x, z, w, h, lift, zone='metal', inner='trim'):
        """A frame of metal on a belt, with the leather seen through it and a tongue."""
        n0 = len(self.sheets)
        self.patch(x - w / 2, x + w / 2, z + h / 2, z - h / 2, lift + 2.2, zone, 'metal', (2, 4), flat=True, lines=False)
        self.patch(x - w / 2 + 5, x + w / 2 - 5, z + h / 2 - 5, z - h / 2 + 5, lift + 4.6, inner, 'leather', (2, 4), flat=True, lines=False, shade=.8)
        self.patch(x - w * .30, x + w / 2 - 3, z + 1.8, z - 1.8, lift + 6.4, zone, 'metal', (2, 4), flat=True, lines=False)
        for s in self.sheets[n0:]:
            s.least = 2; s.edge = .3

    def band(self, side, at, width, lift=3., zone='trim', kind='leather', tilt=0., buckle=False, shade=1.):
        """A strap round a sleeve; `at` 0 armhole .. 1.95 wrist."""
        S = getattr(self, 'sleeve' + side)
        n = len(S.t)
        r = lambda t: np.interp(t, S.t, np.arange(n))
        L = np.linalg.norm(S.P[n - 1].mean(0) - S.P[n - 9].mean(0)) / (S.t[-1] - S.t[-9])                    # mm to one unit of t
        rows, sh = [], []
        for p, l, q in ((-1, .1, .6), (-1, 1, .9), (0, 1.1, 1), (1, 1, .9), (1, .1, .6)):
            i = r(at + p * width / 2 / L); a = int(min(np.floor(i), n - 2)); f = i - a
            R = S.P[a] * (1 - f) + S.P[a + 1] * f
            ax = unit(S.P[min(a + 1, n - 1)].mean(0) - S.P[max(a - 1, 0)].mean(0))
            o = R - R.mean(0); o = unit(o - (o @ ax)[:, None] * ax)
            rows.append(R + o * lift * l); sh.append(q * shade)
        i = int(round(r(at)))
        W = {q: np.broadcast_to(v[i], (5, S.nc)) for q, v in S.W.items()}
        s = Sheet(A(rows), zone, kind, A(sh)[:, None], True, W, .8)
        self.sheets.append(s)
        if buckle:
            c = np.arange(5, 12)
            G = A([lerp(R[c].mean(0), R[c], 1.0) + (R[c] - R.mean(0)) * .05 for R in (rows[1], rows[3])])
            d = unit(G[1] - G[0]) * 2.5
            q = Sheet(np.stack([G[0] - d, G[1] + d]), 'metal', 'metal', 1., False, {k: v[:2, c] for k, v in W.items()}, .4, least=2)
            self.sheets.append(orient(q, np.broadcast_to(unit(G.mean(0) - A(rows).mean((0, 1))), q.P.shape)))
        return s

    def piping(self, wide=4., hem=True, cuffs=True):
        """A line of the trim colour along hem and cuffs."""
        d = self.thick
        if hem:
            self.trunk.borders.append(('b', 26 + d + wide, wide, 1., 2))
        for q in 'LR' if cuffs and hasattr(self, 'sleeveL') else '':
            getattr(self, 'sleeve' + q).borders.append(('b', 34 + d + wide, wide, 1., 2))

    def line(self, pts, width=1.2, lift=.8, zone='ink', kind='line', shade=.35, n=24, tube=False, edge=0.):
        """A seam, zip or cord along points (mm round from the front middle, height)."""
        p = spline(A(pts, float), n + 1, power=1) if len(pts) > 2 else lerp(A(pts[0], float), A(pts[1], float), np.linspace(0, 1, n + 1)[:, None])
        T = unit(np.gradient(p, axis=0))
        S = np.stack([-T[:, 1], T[:, 0]], -1)
        prof = [-1, 1] if not tube else [-1, -.7, 0, .7, 1]
        lf = [lift, lift] if not tube else [0, lift * .7, lift, lift * .7, 0]
        X = np.stack([p + S * width / 2 * q for q in prof], 1)
        z = X[..., 1]
        circ = np.interp(-z.mean(1) * self.b.k, -self.P[..., 2].mean(1), np.linalg.norm(np.diff(np.concatenate([self.P, self.P[:, :1]], 1), axis=1), axis=-1).sum(1))
        P, N, W = self.at(X[..., 0] * self.b.k / circ[:, None], z, np.broadcast_to(A(lf, float), z.shape))
        s = Sheet(P, zone, kind, shade, False, W, edge, N=N if not tube else None)
        s.least = 8
        self.sheets.append(orient(s, N))
        return s

    def button(self, x, z, r=9., lift=4., zone='trim', kind='metal', holes=True):
        n = 12
        a = np.arange(n) / n * 2 * np.pi
        circ = float(np.interp(-z * self.b.k, -self.P[..., 2].mean(1), np.linalg.norm(np.diff(np.concatenate([self.P, self.P[:, :1]], 1), axis=1), axis=-1).sum(1)))
        rho = A([1, .97, .80, .62, 0.])[:, None] * r
        X, Z = x + rho * np.cos(a), z + rho * np.sin(a)
        P, N, W = self.at(X * self.b.k / circ, Z, A([0, .8, 1, .72, .72])[:, None] * lift + .5)
        s = Sheet(P, zone, kind, A([.6, .9, 1, .8, .85])[:, None], True, W, .5)
        s.least = 1
        s.N = unit(N + unit(np.stack([np.cos(a), 0 * a, np.sin(a)], -1))[None] * A([1, .8, .3, -.2, 0])[:, None, None])
        self.sheets.append(s)
        return s

    # -------------------------------------------- necks
    def neckline(self, n=64, lift=0., row=0, u=None):
        """The first row as a loop, with outward and upward directions."""
        P = self.P[row]
        if self.trunk.wrap:
            Q = np.vstack([P, P[:1]])
            f = CubicSpline(np.linspace(0, 1, len(Q)), Q, axis=0, bc_type='periodic')
            uu = np.arange(n) / n if u is None else u
        else:
            f = CubicSpline(np.linspace(0, 1, len(P)), P, axis=0)
            uu = np.linspace(0, 1, n + 1) if u is None else u
        L = f(uu)
        out = unit((L - [0, L[:, 1].mean() + 4, 0]) * [1, 1, 0])
        return L, out, uu

    def collar(self, profile, zone=None, kind=None, n=64, W=None, u=None, shade=None, row=0, edge=.85, bend=None, wrap=None, neck=.5, rows=None):
        """A piece standing on the neckline. profile: (out mm, up mm) from the seam on; `bend(uu)` may scale or shift per column and returns (k_out, k_up, d_out, d_up)."""
        L, out, uu = self.neckline(n, u=u, row=row)
        pr = A(profile, float)
        m = rows or GRID * max(1, int(np.ceil(len(pr) / GRID)))
        pr = np.stack([PchipInterpolator(chord(pr, 1), pr[:, q])(np.linspace(0, chord(pr, 1)[-1], m + 1)) for q in (0, 1)], -1) if len(pr) > 2 else lerp(pr[0], pr[1], np.linspace(0, 1, m + 1)[:, None])
        k = self.b.k
        if bend:
            ko, ku, do, du = (np.broadcast_to(q, uu.shape) for q in bend(uu))
        else:
            ko = ku = 1.; do = du = 0.
        g = np.linspace(0, 1, m + 1)[:, None]
        ow = np.broadcast_to(out, (m + 1,) + out.shape)
        G = L[None] + out[None] * ((pr[:, :1] * ko + do * g) * k)[..., None] + A([0, 0, 1.]) * ((pr[:, 1:] * ku + du * g) * k)[..., None]
        z = G[..., 2]
        nk = b_neck(self.b, G) * neck
        w = {'Chest': 1 - nk, 'Neck': nk} if W is None else W
        s = Sheet(G, zone or self.zone, kind or self.kind, 1. if shade is None else (shade(g, uu) if callable(shade) else shade), self.trunk.wrap if wrap is None else wrap, w, edge)
        if not s.wrap:
            orient(s, ow)
        self.sheets.append(s)
        return s


from scipy.interpolate import PchipInterpolator


def hood_down(t, zone=None, kind=None, lining='inner', size=1.0, stand=1.0):
    """A hood that lies on the back: a deep bag behind, a soft roll round the front."""
    back = lambda uu: smoothstep(.16, .42, np.minimum(uu, 1 - uu))
    pr = [(-3, -8), (0, 14), (3, 26), (9, 34), (20, 36), (34, 28), (46, 6), (52, -26), (47, -58), (34, -84), (18, -98), (6, -104)]
    s = t.collar(pr, zone, kind, n=64, neck=.35, rows=32, bend=lambda uu: (lerp(.42, 1.0, back(uu)) * size, lerp(.42, 1.0, back(uu)) * size * np.where(True, 1, 1), 0 * uu, lerp(6, 0, back(uu)) * stand),
                 shade=lambda g, uu: np.broadcast_to(np.interp(g, [0, .10, .22, .30, .9, 1], [.35, .5, .8, 1, 1, .7]), (len(g), len(uu))))
    s.zones = [(0, 9, lining, kind or t.kind)]
    s.fold = [([(.40, .42), (.48, .62), (.58, .72)], 9, 4.0), ([(.62, .40), (.56, .55), (.44, .60)], -8, 3.6), ([(.30, .45), (.36, .66), (.46, .84)], 8, 3.4), ([(.70, .45), (.64, .66), (.54, .86)], -8, 3.4)], *(lambda e: (float(e[0][-1]), float(e[1][-1])))(s.extent()), \
        np.repeat((np.arange(s.nc) / s.nc)[None], s.nr, 0), np.repeat(np.linspace(0, 1, s.nr)[:, None], s.nc, 1)
    return s


def b_neck(b, P):
    return smoothstep(b.J['Neck'][2] - 25, b.J['Neck'][2] + 45, P[..., 2])


def orient(s, N, j=None, i=None):
    """Make the faces of a sheet look the way of N, judged in the middle or at column j and row i."""
    i, j = max(s.nr // 2 - 1, 0) if i is None else i, max(s.nc // 2 - 1, 0) if j is None else j
    f = np.cross(s.P[i, j + 1] - s.P[i, j], s.P[i + 1, j] - s.P[i, j])
    s.flip = bool(f @ N[i, j] < 0)
    if s.wrap:
        s.wrap_out = True
    return s


# ---------------------------------------------------------------- legs and feet
class Trousers:
    """Two legs that share a seat."""
    NC = 48

    def __init__(self, b, zone='low', kind='twill', top=1040., hem_z=95., ease=((0, 5), (.15, 7), (.5, 8), (1, 12), (1.5, 12), (2, 12)), loose=1.0, stack=1.0, seed=3, edge=.85, thick=3., waistband=True, crease=0., flare=0., strokes=None):
        self.b, self.zone, self.kind = b, zone, kind
        k = b.k
        F = Form(b)
        hip, knee, ank = b.J['UpperLeg'], b.J['LowerLeg'], b.J['Foot']
        nc = self.NC
        crotch = F.zs[10] - 12 * k
        n1 = 24
        zt = np.linspace(top * k, crotch, n1 + 1)
        n2 = int(np.ceil((crotch - hem_z * k) / (17 * k) / GRID)) * GRID
        zl = np.linspace(crotch, hem_z * k, n2 + 1)[1:]
        e = curve(*zip(*ease))
        self.sheets = []
        for sg, s in (('Left', 1), ('Right', -1)):
            # Leg rings: 0 front, + outside.
            a = np.arange(nc) / nc * 2 * np.pi
            t = np.where(zl > knee[2], (hip[2] - zl) / (hip[2] - knee[2]), 1 + (knee[2] - zl) / (knee[2] - ank[2]))
            tab = lambda q: np.where(t < 1, np.interp(np.clip(t, 0, 1), *zip(*[(x[0], x[q]) for x in b.leg_t['up']])), np.interp(np.clip(t - 1, 0, 1), *zip(*[(x[0], x[q]) for x in b.leg_t['low']])))
            cx = np.interp(-zl, [-hip[2], -knee[2], -ank[2]], [hip[0], knee[0], ank[0]]) + tab(3)
            cy = np.interp(-zl, [-hip[2], -knee[2], -ank[2]], [hip[1], knee[1], ank[1]]) + tab(4)
            ee = e(np.clip(t, 0, 2)) * k + flare * k * smoothstep(1.0, 2, t)
            rx, ry = (gaussian_filter1d(tab(q) + ee, 2, mode='nearest') for q in (1, 2))
            low = np.stack([cx[:, None] + rx[:, None] * np.sin(a), cy[:, None] - ry[:, None] * np.cos(a), np.repeat(zl[:, None], nc, 1)], -1)
            # Above the crotch: outer half on the hips, inner half in the middle plane.
            up = []
            h = nc // 2
            for z in zt:
                r = float(F.ring_at(z))
                q = np.linspace(0, .5, h + 1)
                O = F(A([r]), q)[0]
                c = O.mean(0) * [0, 1, 1]
                O = O + unit((O - c) * [1, 1, 0]) * (e(0) * k)
                O[:, 2] = z
                I = lerp(O[-1], O[0], np.linspace(0, 1, h + 1)[1:-1, None])
                I[:, 0] = 0
                up.append(np.vstack([O, I]))
            up = A(up)
            P = np.concatenate([up, low])
            # Smooth over the join; the middle plane stays in the middle.
            G = gaussian_filter1d(P, 2.2, axis=0, mode='nearest')
            w = np.exp(-((np.arange(len(P)) - n1) / 7.) ** 2)[:, None, None]
            P = P * (1 - w) + G * w
            P[:n1 + 1, h:, 0] *= np.linspace(0, 1, n1 + 1)[:, None] ** 6 * 0
            P[:n1 + 1, 0, 0] = 0
            cen = np.concatenate([np.stack([0 * zt + hip[0] * .8, 0 * zt + 14, zt], -1), np.stack([cx, cy, zl], -1)])
            D = unit((P - cen[:, None]) * [1, 1, 0])
            V = (top * k - P[..., 2]) / (top * k - hem_z * k)
            lines = fold.leg(loose, seed + (s < 0) * 5, stack) if strokes is None else strokes
            mms = float((rx + ry).mean() * np.pi), float((top - hem_z) * k)
            H, _ = fold.folds(np.broadcast_to(np.arange(nc) / nc, V.shape), V, lines, *mms)
            sh = np.ones(H.shape)
            row = np.arange(len(P))[:, None]
            H = H * np.where((np.arange(nc) >= h) | (np.arange(nc) == 0), smoothstep(n1 - 1, n1 + 8, row), 1) * smoothstep(0, 5, row)
            if crease:
                H = H + crease * (np.exp(-(np.minimum(np.arange(nc), nc - np.arange(nc)) / 1.1) ** 2) + np.exp(-((np.arange(nc) - h) / 1.1) ** 2)) * smoothstep(n1 - 4, n1 + 6, row)
            P = P + D * (H * k * .7)[..., None]
            mask = np.ones(P.shape[:2], bool)
            mask[:n1, h:] = False
            z = P[..., 2]
            up_k = smoothstep(crotch + 95 * k, crotch - 55 * k, z) * lerp(.55, 1, smoothstep(0, 60, P[..., 0]))
            lo = smoothstep(knee[2] + 55 * k, knee[2] - 55 * k, z)
            sp_ = smoothstep(b.J['Spine'][2] - 5, b.J['Spine'][2] + 90 * k, z)
            sh *= 1 - .36 * np.exp(-((P[..., 2] - crotch + 30 * k) / (80 * k)) ** 2) * np.exp(-(P[..., 0] / (40 * k)) ** 2)
            hp, hs = hem(P, thick=thick)
            ext = lambda w: np.vstack([w, np.repeat(w[-1:], len(hp), 0)])
            W = {'Hips': ext((1 - up_k) * (1 - sp_)), 'Spine': ext((1 - up_k) * sp_), sg + 'UpperLeg': ext(up_k * (1 - lo)), sg + 'LowerLeg': ext(up_k * lo)}
            full, shade = np.vstack([P, hp]), np.vstack([sh, hs[:, None] * sh[-1:]])
            if s < 0:
                full = full * [-1, 1, 1]
            sheet = Sheet(full, zone, kind, shade, True, W, edge, np.vstack([mask, np.ones(hp.shape[:2], bool)]))
            sheet.fold = lines, *mms, np.repeat((np.arange(nc) / nc)[None], len(full), 0), np.vstack([V, V[-1:] + np.linspace(.005, .05, len(hp))[:, None]])
            sheet.flip = s < 0
            sheet.wrap_out = False
            setattr(self, 'leg' + sg[0], sheet)
            self.sheets.append(sheet)

    def side_line(self, u=.25, width=1.4, zone='ink', kind='line', shade=.35, r0=2, r1=None, lift=.7):
        """A seam or stripe down a leg."""
        for s in (self.legL, self.legR):
            n = s.nr - GRID if r1 is None else r1
            c = int(round(u * self.NC))
            P = s.P[r0:n, c]
            t = unit(s.P[r0:n, (c + 1) % self.NC] - s.P[r0:n, c - 1])
            out = unit(np.cross(np.gradient(P, axis=0), t))
            cen = s.P[r0:n].mean(1)
            out *= np.sign((out * (P - cen)).sum())
            m = (n - r0 - 1) // GRID * GRID + 1
            G = np.stack([P - t * width / 2 + out * lift, P + t * width / 2 + out * lift], 1)[:m]
            q = Sheet(G, zone, kind, shade, False, {k: np.repeat(w[r0:n, [c]], 2, 1)[:m] for k, w in s.W.items()}, 0., N=np.repeat(out[:m, None], 2, 1))
            self.sheets.append(q)


def boots(b, shaft=170., zone='shoe', kind='leather', sole='trim', heel=26., toe=1.0, laces=False, chunky=1.0, lace_zone='inner', long=1.0, slim=1.0, strap=0, platform=0., cuff=None):
    """A pair of boots or shoes. shaft: height of the upper edge above the ankle joint; low shoes have none (negative). The foot stands on the heel; between heel and ball the sole leaves the ground."""
    out = []
    k = b.k * (.86 if b.sex == 'w' else .98)                          # everything about a shoe is measured in its own size
    F = b.J['Foot']
    front = 11. + 4 * chunky + platform
    ground = lambda y: front + heel * smoothstep(-84, 22, y)              # top of the sole
    for sg, s in (('Left', 1), ('Right', -1)):
        # Rings fan from the toe over the instep up the leg: (y, z) of the middle, tilt, half width, half height above and below.
        R = [(-180 * long, 20, 0, 2, 2, 6), (-177 * long, 22, 0, 15, 10, 12), (-165 * long, 25, 0, 27, 18 * toe, 16), (-142 * long, 28, 0, 37, 25 * toe, 19), (-108, 31, 0, 42, 32, 22), (-74, 35, 4, 41, 41, 26), (-42, 40, 12, 37, 52, 31),
             (-14, 48, 26, 34, 58, 40), (6, 60, 44, 32, 56, 56), (18, 78, 64, 31, 50, 58), (22, 100, 80, 30, 45, 46), (22, 126, 90, 30, 42, 42)]
        top = 84 + shaft
        for z in np.linspace(150, top, max(2, int(round((top - 150) / 34)) + 1)) if top > 150 else []:
            t = 1 + (476 - z) / 392
            w = lambda q: float(np.interp(t - 1, *zip(*[(x[0], x[q] / k) for x in b.leg_t['low']])))
            R.append((3 + (20 - 3) * (476 - z) / 392 + w(4), z, 90, w(1) + 9 * slim, w(2) + 9 * slim, w(2) + 9 * slim))
        R = A([r for r in R if r[1] <= top + 1 or r[2] < 60], float)
        n = GRID * int(np.ceil(len(R) * 1.9 / GRID))
        Q = np.stack([PchipInterpolator(np.arange(len(R)), R[:, q])(np.linspace(0, len(R) - 1, n + 1)) for q in range(6)], -1)
        nc = 32
        a = np.arange(nc) / nc * 2 * np.pi                                 # 0 = above / shin
        G = []
        for y, z, tilt, w, hu, hd in Q:
            tl = np.radians(tilt)
            up = A([0, -np.sin(tl), np.cos(tl)])                             # towards the instep, then the shin
            c, sn = np.cos(a), np.sin(a)
            e = np.where(c > 0, 1.0, lerp(.55, 1.0, smoothstep(30, 85, tilt)))
            h = np.where(c > 0, hu, hd)
            X = np.sign(sn) * np.abs(sn) ** np.where(c > 0, 1.0, lerp(.6, 1., smoothstep(30, 85, tilt))) * w
            Yv = np.sign(c) * np.abs(c) ** e * h
            p = np.stack([X, 0 * X, 0 * X], -1) + A([0, y, z]) + Yv[:, None] * up
            # The big toe side is fuller and longer.
            p[:, 0] += 5 * smoothstep(-60, -150, y) * -1 + 3.5 * smoothstep(-60, -170, y) * (X < 0) * -1
            G.append(p)
        G = A(G)
        # Pressed onto the sloping sole.
        gz, low = ground(G[..., 1]), 7.
        G[..., 2] = np.where(G[..., 2] < 118, gz + np.maximum(G[..., 2] - low, 0) * (118 - gz) / (118 - low), G[..., 2])
        z0, y0 = G[..., 2].copy(), G[..., 1].copy()
        G = G * k + A([F[0], 0, 0])
        z = G[..., 2]
        shade = np.ones(G.shape[:2]) * (1 - .30 * smoothstep(16, 2, z0 - ground(y0)))
        hp, hs = hem(G, thick=5 * slim, depth=30)
        full = np.vstack([G, hp])
        shade = np.vstack([shade, np.repeat(hs[:, None], nc, 1)])
        f = np.clip(smoothstep((84 + 60) * k, (84 + 5) * k, full[..., 2]) + smoothstep(-20 * k, -60 * k, full[..., 1]), 0, 1)
        toe_w = smoothstep(-52 * k, -92 * k, full[..., 1]) * f
        W = {sg + 'LowerLeg': 1 - f, sg + 'Foot': f - toe_w, sg + 'Toes': toe_w}
        m = A([s, 1, 1])
        if s < 0:
            full = full * m
        sh = Sheet(full, zone, kind, shade, True, W, .9)
        # Creases where the ankle bends, a seam round the toe cap and one round the edge.
        at = lambda yy: float(np.interp(yy, Q[:, 0], np.arange(len(Q)))) if yy < 20 else float(np.argmin(np.abs(Q[:, 1] - yy)))
        L, mms = sh.extent()
        U, V = np.meshgrid(np.arange(nc) / nc, np.arange(len(full)) / (len(full) - 1.))
        r = lambda q: q / (len(full) - 1.)
        a1, a2 = r(at(-30)), r(np.argmin(np.abs(Q[:, 1] - 122)))
        sh.fold = [([(-.20, a1), (.0, a1 + .012), (.19, a1 - .004)], 7, 3.6), ([(.23, a2 - .02), (.06, a2 + .010), (-.12, a2)], 7, 3.8), ([(-.24, a2 + .05), (-.05, a2 + .075), (.10, a2 + .06)], 6, 3.0)], float(L[-1]), float(mms[-1]), U, V
        c0 = at(-120 * long)
        sh.marks.append(([(0, c0), (4, c0 - .5), (8, c0 - 2.2)], 1.6, .5, 1)); sh.marks.append(([(32, c0), (28, c0 - .5), (24, c0 - 2.2)], 1.6, .5, 1))
        sh.borders.append(('b', 34 + 5 * slim + 6, 1.6, .5, 1))
        sh.G = G
        out.append(sh)
        # Sole: an outline whose lower edge leaves the ground under the arch, and a heel.
        o = spline(A([(0, -186 * long), (19, -178 * long), (36, -150 * long), (43.5, -108), (38, -60), (29.5, -14), (29, 12), (30.5, 34), (22, 60), (0, 67), (-22, 60), (-29.5, 34), (-28, 12), (-28, -14), (-35, -60), (-43.5, -108), (-40, -152 * long), (-23, -181 * long)]), 48, closed=True, power=1) * [1 + .05 * (chunky - 1), 1 + .02 * chunky]
        y = o[:, 1]
        gy = ground(y)
        under = np.where(y < 0, lerp(0, gy - 7, smoothstep(-74, -58, y)), lerp(gy - 7, 0, smoothstep(13, 17, y)))
        under = np.where((y > -74) & (y < 17), under, 0) if heel > 12 else 0 * y
        slimmer = 1 - (.12 if heel > 30 else .04) * smoothstep(0, 16, y)                       # the heel narrows downwards
        rows = [np.stack([o[:, 0] * g, y * lerp(1, g, .5), hh], -1) for hh, g in ((gy + 5, .90), (gy + 3, .97), (gy, 1.0), (lerp(gy, under, .45), 1.0), (lerp(gy, under, .9), slimmer), (under, slimmer * .985), (under, slimmer * .8), (under, slimmer * .4), (under, 0 * y))]
        S = A(rows) * k + A([F[0] - 3 * k, 0, 0])
        if s < 0:
            S = S * m
        tw = smoothstep(-52 * k, -92 * k, S[..., 1])
        out.append(Sheet(S, sole, 'leather', A([.8, 1, 1, .9, .8, .5, .3, .3, .3])[:, None], True, {sg + 'Foot': 1 - tw, sg + 'Toes': tw}, .7, UV=np.full(S.shape[:2] + (2,), 3.5 / 2048)))
        near = lambda zz: int(np.argmin(np.abs(Q[:, 1] - zz) + 1e3 * (Q[:, 2] < 60)))
        for j in range(strap):                                                # bands round the ankle with a buckle outside
            r0 = near(118 + 52 * j)
            B, c = G[r0] * m, (G[r0] * m).mean(0)
            Bo = unit((B - c) * [1, 1, 0])
            pr = A([(1, -8), (4.5, -7), (4.5, 7), (1, 8)]) * k
            P = B[None] + Bo[None] * pr[:, :1, None] + A([0, 0, 1.]) * pr[:, 1:, None]
            ww = {q: np.broadcast_to(v[r0], P.shape[:2]) for q, v in W.items()}
            out.append(Sheet(P, 'trim', 'leather', A([.6, 1, 1, .6])[:, None], True, ww, .8, UV=np.full(P.shape[:2] + (2,), 3.5 / 2048), least=4))
            cc = np.arange(6, 11)
            pr = A([(4, -10), (7, -9), (7, 9), (4, 10)]) * k
            P = B[None, cc] + Bo[None, cc] * pr[:, :1, None] + A([0, 0, 1.]) * pr[:, 1:, None]
            q = Sheet(P, 'metal', 'metal', 1., False, {q_: np.broadcast_to(v[r0, cc], P.shape[:2]) for q_, v in W.items()}, .6, UV=np.full(P.shape[:2] + (2,), 3.5 / 2048), least=2)
            out.append(orient(q, np.broadcast_to(Bo[cc], P.shape)))
        if cuff:                                                              # fur or knit turned over the edge
            B, c = G[-1] * m, (G[-1] * m).mean(0)
            Bo = unit((B - c) * [1, 1, 0])
            pr = A([(-3, 4), (3, 9), (9, 4), (11, -10), (9, -26), (2, -32), (-1, -30), (-1, -20), (-1, 0)]) * k
            P = B[None] + Bo[None] * pr[:, :1, None] + A([0, 0, 1.]) * pr[:, 1:, None]
            out.append(Sheet(P, *cuff, A([.6, .95, 1, 1, .95, .6, .5, .5, .5])[:, None], True, {sg + 'LowerLeg': np.ones(P.shape[:2])}, .9))
        if laces:
            # Laces zigzag over the instep.
            rowsz = [r_ for r_ in range(len(G)) if -80 * k < G[r_, 0, 1] < 40 * k and G[r_, 0, 2] < min(top, 260) * k + 20]
            for j, r_ in enumerate(rowsz[2::2][:9]):
                w = np.linspace(-1, 1, 9)
                c = np.mod(np.round(w * 4).astype(int), nc)
                p = G[r_, c]
                out_ = unit(p - G[r_].mean(0))
                pr = [(-1, 0), (0, 1), (1, 0)]
                t = unit(np.gradient(G[:, 0], axis=0)[r_])
                L = np.stack([p + out_ * (2.2 + 2.2 * h) * k + t * (g * 2.4 * k) for g, h in pr], 0) * m
                ww = {q_: np.broadcast_to(v[r_, c], L.shape[:2]) for q_, v in W.items()}
                q = Sheet(L, lace_zone, 'cotton', 1., False, ww, .3, least=2)
                out.append(orient(q, np.broadcast_to(out_ * m, L.shape)))
    return out


# ---------------------------------------------------------------- hands
def hands(b, zone='skin', kind='skin', glove=0.):
    """Palm, fingers and thumb. In the hand's own frame x runs along it, -y is the thumb's side, z the back of the hand."""
    out = []
    m, hk = b.m, b.hk
    for sg, s in (('Left', 1), ('Right', -1)):
        R = rot('y', s * m['arm'])
        h = b.J['UpperArm'] * [s, 1, 1] + R @ A([s, 0, 0.]) * (m['upper'] + m['fore'])
        put = lambda q: h + (np.asarray(q) * [s, 1, 1]) @ R.T
        n = 24
        a = np.arange(n) / n * 2 * np.pi
        rings = A([(-30, 0, 24, 17, 0), (-10, 0, 24.5, 16.5, 0), (8, -1, 26, 16.5, 0), (26, -3, 31, 17, -1), (46, -1, 36, 16.5, -1.5), (66, 3, 38, 14.5, -1), (82, 5, 37.5, 12, 0), (94, 7, 35, 9.0, -1), (99, 7, 30, 5, -2)], float)
        t = np.linspace(0, len(rings) - 1, 17)
        Q = np.stack([PchipInterpolator(np.arange(len(rings)), rings[:, q])(t) for q in range(5)], -1)
        g = glove
        c, sn = np.cos(a), np.sin(a)
        P = np.stack([np.repeat(Q[:, :1], n, 1), Q[:, 1:2] + np.sign(c) * np.abs(c) ** .86 * (Q[:, 2:3] + g), Q[:, 4:5] + np.sign(sn) * np.abs(sn) ** .9 * (Q[:, 3:4] + g)], -1)
        P[..., 0] -= (np.abs(P[..., 1] - 2) / 38) ** 2 * 7 * smoothstep(60, 95, P[..., 0])     # knuckles in an arc
        P[..., 2] -= 3.5 * np.exp(-((P[..., 1] - 2) / 14) ** 2) * (P[..., 2] < 0) * -1 * smoothstep(20, 50, P[..., 0])  # hollow of the hand
        pal = put(P * hk)
        x = P[..., 0]
        w = smoothstep(-24, 6, x)
        N = None
        shp = Sheet(pal, zone, kind, 1 - .14 * np.clip(-sn, 0, 1)[None], True, {sg + 'Hand': w, sg + 'LowerArm': 1 - w}, .7)
        shp.UV = np.tile([.004, .004], P.shape[:2] + (1,)) if kind == 'skin' else None
        out.append(shp)
        for f, r0 in (('Index', 8.3), ('Middle', 8.6), ('Ring', 8.2), ('Little', 7.2), ('Thumb', 10.0)):
            p0, l0, l1 = m['fingers'][f]
            d = unit(A(l0[:3], float))
            bent = rot('y', 12) @ d if f != 'Thumb' else unit(d + [.35, .10, -.05])
            p0 = A(p0, float)
            back = 16 * hk if f != 'Thumb' else 14 * hk
            key = A([p0 - d * back, p0, p0 + d * l0[3] * .5, p0 + d * l0[3], p0 + d * l0[3] + bent * l1 * .5, p0 + d * l0[3] + bent * l1 * .82, p0 + d * l0[3] + bent * l1 * .96, p0 + d * l0[3] + bent * l1])
            rad = A([r0 * (1.0 if f != 'Thumb' else 1.5), r0 * (1.02 if f != 'Thumb' else 1.25), r0 * .93, r0 * .96, r0 * .84, r0 * .74, r0 * .48, .4]) * hk + g * .8
            tt = np.r_[0, np.cumsum(np.linalg.norm(np.diff(key, axis=0), axis=1))]
            q = np.r_[np.linspace(0, tt[-3], 13)[:-1], np.linspace(tt[-3], tt[-1], 5)]
            C = np.stack([PchipInterpolator(tt, key[:, i])(q) for i in range(3)], -1)
            r = PchipInterpolator(tt, rad)(q)
            nn = 16
            T = unit(np.gradient(C, axis=0))
            side = unit(np.cross(T, [0, 0, 1.]) if f != 'Thumb' else np.cross(T, [.2, -.5, .8]))
            upv = np.cross(side, T)
            aa = np.arange(nn) / nn * 2 * np.pi
            G = C[:, None] + (np.cos(aa)[None, :, None] * side[:, None] * 1.0 + np.sin(aa)[None, :, None] * upv[:, None] * .92) * r[:, None, None]
            mid, k1 = tt[3], tt[1]
            wb = smoothstep(mid - 7 * hk, mid + 7 * hk, q)
            wh = smoothstep(k1 + 6 * hk, k1 - 9 * hk, q)
            z = Sheet(put(G), zone, kind, (1 - .22 * smoothstep(k1 + 14, k1 - 6, q)[:, None]) * (1 - .14 * np.clip(-np.sin(aa), 0, 1)), True, {sg + 'Hand': wh[:, None], sg + f + 'A': ((1 - wh) * (1 - wb))[:, None], sg + f + 'B': ((1 - wh) * wb)[:, None]}, .55)
            z.UV = np.tile([.004, .004], G.shape[:2] + (1,)) if kind == 'skin' else None
            z.least = 4
            out.append(z)
    return out
