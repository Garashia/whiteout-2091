"""A head from lines a sculptor would draw: the profile, the line of the jaw, the turn of the cheek.

NET holds six meridians (profile, front corner, cheek, side, back corner, back) in fifteen rings that
lean with the jaw. A smooth surface runs through them; nose, lips and eye sockets are laid on top, and
a grid is pulled onto the openings of eyes and mouth. Lids, jaw, corners of the mouth and brows are
bones, so that one skeleton moves faces and bodies alike.
"""
import numpy as np
from scipy.interpolate import CubicSpline, griddata
from scipy.ndimage import gaussian_filter, map_coordinates
from .core import *

C = A([0, 8., 1560.])
EYE = A([39.4, 1538.5])         # middle of the left eye
MZ, TIP, BROWZ = 1486.5, 1507.5, 1567.
# One hand draws everybody in this town. Its rules, measured on models whose style we liked (see README): from the eyes to
# the chin 1, to the nose .39, to the mouth .62; eyes large and wide apart; a round forehead that stands forward of the
# eyes by a centimetre; full flat cheeks that run straight to a small pointed chin; a nose that is nothing but its tip.
# rings from the crown to the top of the neck; every entry x, y, z
NET = A([
    [(0, 2, 1669), (5, 4, 1669), (9, 9, 1669), (10, 14, 1669), (7, 21, 1669), (0, 25, 1669)],
    [(0, -20, 1665.5), (13, -16, 1665.5), (24, -4, 1665.5), (30, 14, 1665.5), (23, 36, 1665.5), (0, 47, 1665.5)],
    [(0, -54, 1652), (27, -47, 1652), (45, -28, 1652), (57, 14, 1652), (43, 57, 1652), (0, 77, 1652)],
    [(0, -76, 1631), (36, -66, 1631), (58, -40, 1631), (71.5, 14, 1631), (56, 71, 1630), (0, 96, 1629)],
    [(0, -85.5, 1608), (40, -75, 1608), (65, -47, 1607), (78, 13, 1606), (61.5, 77, 1604), (0, 104, 1603)],
    [(0, -86.5, 1588), (41, -76, 1588), (67, -49, 1587), (79.5, 11, 1585), (61.5, 77, 1582), (0, 104, 1580)],
    [(0, -82, 1568), (41, -72, 1568), (66.5, -48, 1567), (78.5, 9, 1565), (58.5, 72, 1561), (0, 99, 1558)],
    [(0, -77, 1550), (40.5, -67, 1550), (65.5, -45, 1549), (77, 8, 1548), (54.5, 66, 1543), (0, 91, 1539)],
    [(0, -76.5, 1533), (40, -65.5, 1533), (64, -43, 1532), (74.5, 7, 1531), (50.5, 60, 1526), (0, 82, 1521)],
    [(0, -78.5, 1517), (38.5, -67.5, 1517), (61, -42, 1517), (70.5, 6.5, 1516), (47, 54.5, 1511), (0, 73.5, 1505)],
    [(0, -80, 1502), (36.5, -67.5, 1502.5), (57.5, -40, 1503.5), (64.5, 6, 1502.5), (43.5, 50, 1497), (0, 66, 1491)],
    [(0, -79.0, 1488), (32.5, -66.5, 1489), (52.5, -38, 1491), (58, 6.5, 1490.5), (41, 47, 1485), (0, 60, 1478)],
    [(0, -76.5, 1475.5), (25.0, -62.8, 1476.6), (43.5, -34, 1480), (51.5, 8.5, 1480), (38, 45, 1474), (0, 56.5, 1467)],
    [(0, -71.5, 1464.5), (19.0, -58.6, 1465.6), (35.5, -30, 1470), (45.5, 12, 1470.5), (35.5, 43, 1464.5), (0, 54, 1457.5)],
    [(0, -62, 1456.5), (14.0, -50, 1457.4), (28, -20, 1461.8), (41, 16, 1461.5), (34, 42, 1455.5), (0, 52, 1449)],
    [(0, -42, 1455.5), (13.4, -32, 1456), (26.5, -9, 1457.6), (37.5, 19, 1454), (33, 41.5, 1448.5), (0, 51, 1443)],
    [(0, -20, 1449), (13.5, -14.5, 1449.5), (26, -1, 1449.5), (36, 20.5, 1447), (32, 41.5, 1442.5), (0, 50.5, 1437.5)]], float)

DEFAULT = dict(
    wide=1.0, jaw=1.0, jaw_low=0.0, chin=0.0, chin_w=1.0, chin_out=0.0, cheek=0.0, brow_out=0.0, crown=0.0, deep=1.0, hollow=0.0, back=1.0,
    nose=.82, nose_w=1.0, nose_up=0.0, nose_z=0.0, bridge=1.0, hump=0.0, wings=0.0, lips=1.0, lip_w=14.0, mouth_z=0.0, smile=1.1,
    eye_w=1.0, eye_h=1.0, eye_x=0.0, eye_z=0.0, eye_tilt=0.0, eye_round=0.0, lower=1.0, iris=11.4, iris_tall=1.22, crease=3.0, sag=0.0,
    brow_z=0.0, brow_w=1.0, brow_tilt=0.0, brow_len=1.0, brow_arch=1.0, brow_in=0.0, ear=1.0, age=0.0)

# The opening of the eye, inner corner first: both corners near mid height, a broad flat top, a full lower half, boxy outside.
UPPER = A([(-15.8, -4.2), (-13.6, 2.0), (-8.0, 6.2), (-.6, 8.7), (8.0, 9.4), (15.4, 7.8), (20.6, 3.4)])
LOWER = A([(-15.8, -4.2), (-12.6, -9.2), (-6.4, -12.9), (1.6, -14.0), (9.6, -11.8), (16.2, -5.4), (20.6, 3.4)])
LASH = A([(-18.8, -.6), (-13.6, 3.0), (-8.0, 6.0), (-.6, 8.3), (8.0, 8.9), (15.4, 7.2), (21.4, 2.6)])        # the lower edge of the band of lashes: it does not turn down into the corner
BROW = A([(21.0, 1562.4), (28, 1565.4), (37, 1568.6), (46, 1570.2), (54, 1569.9), (62, 1567.6)])


class Head:
    def __init__(self, NH=34, rows=1.0, eye=(12, 4), mouth=(10, 2), **p):
        self.p = q = type('P', (), {**DEFAULT, **p})
        self.NH, self.dense, self.eye, self.mouth = NH, rows, eye, mouth
        self.table()
        self.curves()
        self.grid()

    # ------------------------------------------------ the plain shape
    def net(self):
        p, N = self.p, NET.copy()
        x, y, z = N[..., 0], N[..., 1], N[..., 2]
        low = smoothstep(1532, 1470, z)                                  # 0 at the cheekbone, 1 at the jaw
        x *= p.wide
        x *= 1 + (p.jaw - 1) * low
        ang = bell(z, 1492, 16) * smoothstep(-50, -5, y) * smoothstep(60, 25, y)
        x += np.sign(x) * p.jaw_low * ang
        chin = smoothstep(1500, 1458, z) * smoothstep(25, -30, y)
        z -= p.chin * chin
        x *= 1 + (p.chin_w - 1) * bell(z, 1462, 16) * smoothstep(0, -40, y)
        y -= p.chin_out * bell(z, 1464 - p.chin, 13) * smoothstep(-25, -60, y)
        x += np.sign(x) * p.cheek * bell(z, 1512, 16) * smoothstep(5, -30, y)
        x -= np.sign(x) * p.hollow * bell(z, 1500, 14) * smoothstep(10, -30, y) * smoothstep(-75, -55, y)
        y -= p.brow_out * bell(z, 1580, 12) * smoothstep(-40, -70, y)
        z += p.crown * smoothstep(1585, 1668, z)
        y *= np.where(y > 8, p.back, 1)
        return N

    def table(self):
        N = self.net()
        full = np.concatenate([N, N[:, 4:0:-1] * [-1, 1, 1]], 1)
        u = A([0, 26, 57, 95, 137, 180, 223, 265, 303, 334, 360.])
        a = CubicSpline(u, np.concatenate([full, full[:, :1]], 1), axis=1, bc_type='periodic')(np.linspace(0, 360, 241)[:-1])
        s = chord(a[:, 0], .8) * .5 + chord(a[:, 60], .8) * .5
        D = CubicSpline(s, a, axis=0, bc_type='natural')(np.linspace(0, s[-1], 260))
        self.rings = CubicSpline(s, a, axis=0, bc_type='natural')
        self.last = D[-1]
        d = D.reshape(-1, 3) - C
        r = np.linalg.norm(d, axis=1)
        th, ph = self.ang(d)
        T = np.concatenate([th - 360, th, th + 360])
        k = np.abs(T) < 200
        self.dt = .5
        g = np.meshgrid(np.arange(-190, 190.1, self.dt), np.arange(-90, 90.1, self.dt))
        Q = np.stack([T, np.tile(ph, 3)], 1)[k]
        R = griddata(Q, np.tile(r, 3)[k], tuple(g), 'linear')
        R = np.where(np.isnan(R), griddata(Q, np.tile(r, 3)[k], tuple(g), 'nearest'), R)
        self.R = gaussian_filter(R, 3.0, mode='nearest')

    @staticmethod
    def ang(d):
        d = np.asarray(d, float)
        return np.degrees(np.arctan2(d[..., 0], -d[..., 1])), np.degrees(np.arcsin(np.clip(d[..., 2] / np.linalg.norm(d, axis=-1), -1, 1)))

    @staticmethod
    def dir(th, ph):
        t, f = np.radians(th), np.radians(ph)
        return np.stack([np.sin(t) * np.cos(f), -np.cos(t) * np.cos(f), np.sin(f)], -1)

    def base(self, th, ph):
        th, ph = np.broadcast_arrays(np.asarray(th, float), np.asarray(ph, float))
        r = map_coordinates(self.R, [(ph + 90) / self.dt, ((th + 180) % 360 + 10) / self.dt], order=3, mode='nearest')
        return C + self.dir(th, ph) * r[..., None]

    # ------------------------------------------------ nose, lips, sockets
    def ball(self, x, z):
        """Front of the eyeball (left eye): a flat dome turned a little outward."""
        q = self.p
        dx, dz = np.asarray(x) - EYE[0] - q.eye_x, np.asarray(z) - EYE[1] - q.eye_z
        return self.eye_y + .47 * dx + 40 - np.sqrt(np.maximum(1600 - dx ** 2 - .55 * dz ** 2, 60))

    def relief(self, P):
        q = self.p
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        a, f = np.abs(x), smoothstep(-22, -52, y)
        o = np.zeros_like(x)
        nz = z - q.nose_z
        # Nothing but a tip: a small sharp cone, turned up, on a bridge that only hints at itself.
        tip = TIP + q.nose_up
        kz = [tip - 9, tip - 6.6, tip - 3.0, tip, tip + 3.8, tip + 11, tip + 24, tip + 38, tip + 52]
        h = curve(kz, [0, 2.0, 11.5, 16.5, 13.2, 7.4 * q.bridge, 3.8 * q.bridge, 1.8 * q.bridge, 0], nz) * q.nose + q.hump * bell(nz, tip + 17, 9)
        w = curve(kz, [6.5, 6.4, 5.4, 4.3, 4.4, 4.8, 5.4, 6.6, 8], nz) * q.nose_w
        o += h * np.exp(-(a / w) ** 1.45)
        o += (1.2 + 4.5 * q.wings) * q.nose * bell(a, 6.0 * q.nose_w, 3.4) * bell(nz, tip - 2.6, 3.4)
        o -= 1.6 * bell(z, 1497.5, 4.5) * bell(a, 0, 5)
        # The mouth is a line. What swells above and below it is only just there.
        mz, k = MZ + q.mouth_z, q.lip_w / 14.5
        m = 1 - smoothstep(.5, 1.15, a / (14.5 * k))
        o += (1.1 * bell(z, mz + 2.2, 2.4 * q.lips) + 1.0 * bell(z, mz - 3.0, 2.8 * q.lips)) * m * q.lips
        o -= .7 * bell(z, mz, .9) * (1 - smoothstep(.7, 1.2, a / (14.5 * k)))
        o -= 1.6 * bell(z, mz - 9.5, 4.0) * bell(a, 0, 11)
        o += .7 * bell(z, 1466 - q.chin, 6) * bell(a, 0, 16)
        # Cheek, the hollow of the socket, age.
        o += 1.8 * bell(a, 36, 15) * bell(z, 1507, 12)
        o += q.age * (1.0 * bell(a, 24, 5) * bell(z, 1494, 11) - 1.0 * bell(a - .42 * (1502 - z), 15.5, 2.6) * bell(z, 1491, 11) - 1.0 * bell(a, 36, 11) * bell(z, 1520, 4))
        o += q.age * 2.2 * bell(a, 41, 11) * bell(z, 1476, 8)
        out = P.copy()
        n = unit(np.stack([x * .35, np.full_like(x, -82), 0 * x], -1))
        return out + n * (o * f)[..., None]

    def socket(self, P):
        """Skin rests on the eyeball around the opening."""
        q = self.p
        x, z = np.abs(P[..., 0]), P[..., 2]
        cx, cz = EYE + [q.eye_x, q.eye_z]
        d = np.hypot((x - cx - 1.1) / (21.0 * q.eye_w), (z - cz + 2.0) / (14.8 * q.eye_h ** .7))
        m = smoothstep(1.50, 1.0, d) * smoothstep(-15, -40, P[..., 1])
        lid = self.ball(np.clip(x, cx - 23, cx + 25), np.clip(z, cz - 19, cz + 20)) - 1.9
        out = P.copy()
        out[..., 1] = lerp(P[..., 1], lid, m)
        # A soft fold over the upper lid.
        up = z - cz - 15.0 * q.eye_h - q.crease * .5
        out[..., 1] += m * .7 * bell(up, 0, 1.7) * bell(x, cx, 17, 4)
        return out

    def surf(self, th, ph):
        if not hasattr(self, 'eye_y'):
            P = self.relief(self.base(*self._at(A([EYE[0] + self.p.eye_x]), A([EYE[1] + self.p.eye_z]))))
            self.eye_y = P[0, 1] + 3.0 * self.p.deep
        return self.socket(self.relief(self.base(th, ph)))

    def _at(self, x, z):
        th, ph = np.degrees(np.arctan2(x, 80.)), np.degrees(np.arctan2(z - C[2], 85.))
        for _ in range(12):
            P = self.base(th, ph)
            th = th + (x - P[..., 0]) * .65; ph = ph + (z - P[..., 2]) * .65
        return th, ph

    def solve_xz(self, xz, n=22):
        """Directions whose place on the face has the given x and z."""
        x, z = np.asarray(xz, float).T
        th, ph = np.degrees(np.arctan2(x, 80.)), np.degrees(np.arctan2(z - C[2], 88.))
        for _ in range(n):
            P = self.surf(th, ph)
            th = th + np.clip((x - P[..., 0]) * .55, -6, 6); ph = ph + np.clip((z - P[..., 2]) * .55, -6, 6)
        return th, ph

    def on_face(self, xz, lift=0.):
        """Points above the skin at front-view places."""
        xz = np.asarray(xz, float)
        th, ph = self.solve_xz(xz)
        e = .25
        P, U, V = self.surf(th, ph), self.surf(th + e, ph), self.surf(th, ph + e)
        n = unit(np.cross(U - P, V - P))
        n *= np.sign(((P - C) * n).sum(-1))[..., None]
        return P + n * np.broadcast_to(np.asarray(lift, float), len(xz))[:, None], n

    # ------------------------------------------------ openings
    def curves(self):
        q = self.p
        t = np.radians(q.eye_tilt)
        R = A([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])
        up, lo = UPPER.copy(), LOWER.copy()
        up[1:-1, 1] += q.eye_round * bell(up[1:-1, 0], 0, 9)
        up[4:, 1] -= q.sag * smoothstep(3, 15, up[4:, 0])
        s = [q.eye_w, q.eye_h]
        lo[:, 1] = lo[:, 1] * 1.0
        lo[1:-1, 1] *= q.lower
        c = EYE + [q.eye_x, q.eye_z]
        self.up, self.lo, self.lash_line = (spline(v * s @ R.T + c, 80, power=1) for v in (up, lo, LASH))
        x = np.linspace(-1, 1, 41)
        w = q.lip_w
        z = MZ + q.mouth_z + q.smile * np.abs(x) ** 2.0 - .35 * bell(x, 0, .18) + .2 * bell(np.abs(x), .36, .2)
        self.mouth_line = np.stack([x * w, z], -1)
        b = BROW.copy()
        m = b.mean(0)
        k = (b[:, 0] - 21.) / 41
        b[:, 0] = 21. + q.brow_in + (b[:, 0] - 21.) * q.brow_len
        b[:, 1] = BROWZ + (b[:, 1] - BROWZ) * q.brow_arch + q.brow_z + q.brow_tilt * (k - .35)
        self.brow = spline(b, 40, power=1)

    # ------------------------------------------------ the grid
    def grid(self):
        q, n = self.p, self.NH
        t = np.linspace(0, 1, n + 1)
        f = curve([0, .52, .66, .83, 1], [0, 47, 68, 112, 180], t)
        nc = self.nc = 2 * n
        th0 = self.th0 = np.r_[-f[::-1][:-1], 0, f[1:-1]]
        self.jm = n
        ew, eh = self.eye
        mw, mh = self.mouth
        k = lambda c: max(1, int(round(c * self.dense)))
        ez, mz = EYE[1] + q.eye_z, MZ + q.mouth_z
        # Heights on the front line. Openings keep whole numbers of rows.
        zs = np.concatenate([np.linspace(ez + 36, ez + 13.5, k(4)), np.linspace(ez + 9.4, ez - 13.6, eh + 1), np.linspace(ez - 16.6, TIP + 11, k(3)),
                             np.linspace(TIP + 8, TIP - 8, k(8)), np.linspace(TIP - 11.5, mz + 5.5, k(3)), np.linspace(mz + 2.2, mz - 2.2, mh + 1),
                             np.linspace(mz - 4.5, 1467 - q.chin, k(5)), [1462.5 - q.chin]])
        line = np.linspace(-88, 88, 800)
        P = self.base(0 * line, line)
        front = np.interp(zs, P[:, 2], line)
        ph = np.r_[np.linspace(87, front[0], k(10) + 1)[:-1], front]
        end = self.base(*self.ang(self.last - C)) - C
        eth, eph = self.ang(self.last - C)
        o = np.argsort(eth)
        eph = np.interp(th0, np.r_[eth[o] - 360, eth[o], eth[o] + 360], np.tile(eph[o], 3))
        tail = np.linspace(0, 1, k(4) + 1)[1:]
        ph = np.r_[ph, lerp(ph[-1], eph[n], tail)]
        g = (87 - ph) / (87 - ph[-1])
        PH = 87 - (87 - eph)[None] * g[:, None]
        # Around the face rows follow the front line; towards the back they lean with the jaw.
        TH = np.tile(th0, (len(ph), 1))
        nr = self.nr = len(ph)
        self.TH0, self.PH0 = TH, PH
        r0 = k(10) + k(4)
        P = self.surf(TH[r0 + eh // 2], PH[r0 + eh // 2])
        cx = EYE[0] + q.eye_x
        c0 = n + int(np.argmin(np.abs(P[n:n + n // 2 + 6, 0] - cx))) - ew // 2
        c0 = max(c0, n + 2)
        rm = r0 + eh + 1 + k(3) + k(8) + k(3)
        self.holes = {'L': (r0, c0, eh, ew), 'R': (r0, 2 * n - c0 - ew, eh, ew), 'M': (rm, n - mw // 2, mh, mw)}
        fixed, mask = np.zeros((nr, nc), bool), np.ones((nr - 1, nc), bool)
        fixed[:2] = fixed[-2:] = True
        for r, c, h, w in self.holes.values():
            fixed[r:r + h + 1, c:c + w + 1] = True
            mask[r:r + h, c:c + w] = False
        D = np.zeros((nr, nc, 2))
        self.rim = {}
        for name, (r, c, h, w) in self.holes.items():
            up = [(r + i, c) for i in range(h // 2, 0, -1)] + [(r, c + j) for j in range(w)] + [(r + i, c + w) for i in range(h // 2 + 1)]
            lo = [(r + i, c) for i in range(h // 2, h)] + [(r + h, c + j) for j in range(w)] + [(r + i, c + w) for i in range(h, h // 2 - 1, -1)]
            up, lo = A(up), A(lo)
            cu, cl = (self.mouth_line, self.mouth_line) if name == 'M' else (self.up, self.lo)
            for idx, cv in ((up, cu), (lo, cl)):
                pts = resample(cv, len(idx))
                if name == 'R':
                    pts = pts[::-1] * [-1, 1]
                a, b = self.solve_xz(pts)
                D[idx[:, 0], idx[:, 1], 0] = a - TH[idx[:, 0], idx[:, 1]]
                D[idx[:, 0], idx[:, 1], 1] = b - PH[idx[:, 0], idx[:, 1]]
            self.rim[name] = up, lo
        H = self.H = Harmonic(nr, nc, fixed)
        D = H.solve(D)
        self.TH, self.PH, self.mask = TH + D[..., 0], PH + D[..., 1], mask
        self.P = self.surf(self.TH, self.PH)
        self.fixed = fixed
        self.weights()

    # ------------------------------------------------ what moves with which bone
    def weights(self):
        H, P = self.H, self.P
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        a, W = np.abs(x), {}
        gap = np.interp(EYE[0] + self.p.eye_x, self.up[:, 0], self.up[:, 1]) - np.interp(EYE[0] + self.p.eye_x, self.lo[:, 0], self.lo[:, 1])
        self.gap = float(gap)
        for s, n in (('L', 'LidL'), ('R', 'LidR')):
            d = np.zeros((*H.shape, 1))
            up, lo = self.rim[s]
            sg = 1 if s == 'L' else -1
            U = P[up[:, 0], up[:, 1]]
            low = np.interp(U[:, 0] * sg, self.lo[:, 0], self.lo[:, 1])
            d[up[:, 0], up[:, 1], 0] = np.clip((U[:, 2] - low) / gap, 0, 1)
            w = H.solve(d)[..., 0]
            top = self.up[:, 1].max() + self.p.crease + 3.5
            W[n] = np.clip(w, 0, 1) * smoothstep(top + 3, top - 4.5, z) * (x * sg > 5)
        d = np.zeros((*H.shape, 1))
        up, lo = self.rim['M']
        d[lo[:, 0], lo[:, 1], 0] = 1
        for i in (0, -1):
            d[up[i, 0], up[i, 1], 0] = .45
        near = H.solve(d)[..., 0]
        mz = MZ + self.p.mouth_z
        far = smoothstep(10, -12, z - (mz + (y + 80) * .20)) * smoothstep(14, -40, y)
        self.jaw = W['Jaw'] = np.clip(lerp(near, far, smoothstep(.8, 2.2, np.hypot(a / (self.p.lip_w * .85), (z - mz) / 9))), 0, 1)
        W['Jaw'][-2:] *= .35
        W['Jaw'] = W['Jaw'] * smoothstep(1449, 1458, z)
        for s, n in ((1, 'MouthL'), (-1, 'MouthR')):
            W[n] = bell(np.hypot((x - s * self.p.lip_w) / 13, (z - mz - 1) / 12), 0, 1) * (y < -30) * .92
        for s, n in ((1, 'BrowL'), (-1, 'BrowR')):
            W[n] = bell((x - s * 38) / 26, 0, 1, 4) * bell(z, BROWZ + 3 + self.p.brow_z, 11) * (y < -20) * .8
        self.W = W

    def bones(self, W):
        """Rows of the face weights, with the rest left to the head and no more than four each."""
        n = len(next(iter(W.values())))
        names = list(W)
        M = np.stack([W[k] for k in names], 1)
        s = M.sum(1, keepdims=True)
        M = M / np.maximum(s, 1)
        out = {k: M[:, i] for i, k in enumerate(names)}
        out['Head'] = 1 - M.sum(1)
        return out

    @staticmethod
    def uv(th, ph):
        """Place in the picture, rows counted from the top; most of it goes to the front of the face."""
        a = np.abs(th) / 180
        return np.stack([.5 + np.sign(th) * curve([0, 72 / 180, 1], [0, .86, 1], a) * .5, 1 - curve([-90, -70, 45, 90], [0, .08, .90, 1], ph)], -1)
