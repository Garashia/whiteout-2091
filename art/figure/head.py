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
EYE = A([33.2, 1545.0])
MZ = 1486.5                      # line of the lips
# The proportions are those of Japanese animation, not of cartoons from overseas: eyes low, tall and wide apart by one
# eye, the nose a point, a small mouth without fleshy lips, long above the mouth and short below it, full cheeks
# on a small chin, no ridge over the eyes, the mouth kept back in profile and the outer corners of the eyes far back.
# rings from the crown to the top of the neck; every entry x, y, z
NET = A([
    [(0, 2, 1668.6), (5, 4, 1668.6), (9, 9, 1668.6), (10, 14, 1668.6), (7, 21, 1668.6), (0, 25, 1668.6)],
    [(0, -18, 1665.5), (13, -14, 1665.5), (24, -3, 1665.5), (29, 14, 1665.5), (22, 34, 1665.5), (0, 44, 1665.5)],
    [(0, -46, 1652), (26, -39, 1652), (43, -23, 1652), (54, 14, 1652), (41, 54, 1652), (0, 72, 1652)],
    [(0, -67, 1631), (35, -58, 1631), (56, -35, 1631), (69, 15, 1631), (54, 68, 1630), (0, 92, 1629)],
    [(0, -79, 1607), (39, -70, 1607), (64, -42, 1606), (75.5, 15, 1605), (60, 75, 1603), (0, 101, 1602)],
    [(0, -83, 1585), (40, -74, 1585), (66, -45, 1584), (76, 13, 1582), (60, 75, 1580), (0, 102, 1578)],
    [(0, -82.5, 1565), (40, -73, 1565), (65.5, -44.5, 1564), (74.5, 10, 1562), (57.5, 71, 1559), (0, 98, 1556)],
    [(0, -81, 1547), (39.5, -71.5, 1546.5), (64.5, -44.5, 1545), (72, 8, 1545), (53.5, 65, 1541), (0, 91, 1537)],
    [(0, -80.5, 1529), (39, -71, 1528.5), (63, -44.5, 1527), (68.5, 6, 1528.5), (49, 58, 1524), (0, 81, 1519)],
    [(0, -80, 1511), (36.5, -69.5, 1510.5), (58.5, -43, 1510.5), (62.5, 4, 1514), (45, 52, 1509), (0, 71, 1503)],
    [(0, -78.5, 1494), (31, -66, 1494), (50, -39.5, 1496), (55, 4, 1500.5), (41.5, 47.5, 1495), (0, 63, 1489)],
    [(0, -76, 1478.5), (23.5, -61, 1479.5), (39, -35, 1484), (47.5, 7, 1489), (38.5, 45, 1483), (0, 57.5, 1476)],
    [(0, -72.5, 1465), (14, -57.5, 1467), (28.5, -30.5, 1474), (42.5, 11, 1479), (36, 43, 1472.5), (0, 54.5, 1466)],
    [(0, -62, 1455.5), (10.5, -46.5, 1459), (23, -20, 1466.5), (39.5, 15, 1469.5), (34.5, 42, 1463.5), (0, 52.5, 1457.5)],
    [(0, -38, 1457.5), (13, -27, 1459), (25, -8, 1461.5), (37.5, 18.5, 1460.5), (33.5, 41.5, 1455), (0, 51.5, 1449)],
    [(0, -20, 1450), (13.5, -14.5, 1450.5), (26, -1, 1451.5), (36.5, 20.5, 1451), (32.5, 41.5, 1446.5), (0, 51, 1441.5)]], float)

DEFAULT = dict(
    wide=1.0, jaw=1.0, jaw_low=0.0, chin=0.0, chin_w=1.0, chin_out=0.0, cheek=0.0, brow_out=0.0, crown=0.0, deep=1.0, hollow=0.0, back=1.0,
    nose=1.0, nose_w=1.0, nose_up=0.0, nose_z=0.0, bridge=1.0, hump=0.0, wings=0.0, lips=1.0, lip_w=13.5, mouth_z=0.0, smile=.9,
    eye_w=1.0, eye_h=1.0, eye_x=0.0, eye_z=0.0, eye_tilt=0.0, eye_round=0.0, lower=1.0, iris=11.0, iris_tall=1.20, crease=3.4, sag=0.0,
    brow_z=0.0, brow_w=1.0, brow_tilt=0.0, brow_len=1.0, brow_arch=1.0, brow_in=0.0, ear=1.0, age=0.0)

# The opening of the eye, inner corner first: low at the nose, highest over the inner third, a long slope to the outside,
# the lowest place of the lower lid beyond the middle, then a short steep rise.
UPPER = A([(-17.4, -5.2), (-15.4, 1.2), (-10.4, 7.0), (-2.6, 10.0), (6.6, 9.9), (14.2, 7.6), (19.6, 3.6)])
LOWER = A([(-17.4, -5.2), (-12.8, -8.2), (-5.0, -10.6), (4.4, -11.4), (12.2, -9.6), (17.4, -4.0), (19.6, 3.6)])
BROW = A([(14.5, 1567.6), (22, 1570.2), (32, 1572.8), (42, 1573.2), (50.5, 1570.6), (57, 1565.6)])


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
        return self.eye_y + .38 * dx + 32 - np.sqrt(np.maximum(1024 - dx ** 2 - .55 * dz ** 2, 60))

    def relief(self, P):
        q = self.p
        x, y, z = P[..., 0], P[..., 1], P[..., 2]
        a, f = np.abs(x), smoothstep(-22, -52, y)
        o = np.zeros_like(x)
        nz = z - q.nose_z
        # Only the tip stands out. The bridge is a faint line, there are no wings to speak of.
        tip = 1511.5 + q.nose_up
        kz = [1502.5, 1505, tip - 2.6, tip, tip + 4.2, 1524, 1536, 1549, 1564]
        h = curve(kz, [0, 1.4, 7.6, 11.2, 10.2, 6.6 * q.bridge, 3.9 * q.bridge, 2.0 * q.bridge, 0], nz) * q.nose + q.hump * bell(nz, 1530, 9)
        w = curve(kz, [5, 5.2, 4.6, 4.0, 4.0, 4.2, 5.0, 6.4, 8], nz) * q.nose_w
        o += h * np.exp(-(a / w) ** 1.7)
        o += (1.6 + 4.0 * q.wings) * q.nose * bell(a, 5.6 * q.nose_w, 3.4) * bell(nz, tip - 1.4, 3.6)
        # The mouth is a line. What swells above and below it is only just there.
        mz, k = MZ + q.mouth_z, q.lip_w / 13.5
        m = 1 - smoothstep(.5, 1.15, a / (13.5 * k))
        o += (.9 * bell(z, mz + 2.4, 2.4 * q.lips) + 1.5 * bell(z, mz - 3.0, 2.8 * q.lips)) * m * q.lips
        o -= .7 * bell(z, mz, .9) * (1 - smoothstep(.7, 1.2, a / (13.5 * k)))
        o -= 1.0 * bell(z, mz - 8.8, 3.2) * bell(a, 0, 10)
        o += .8 * bell(z, 1465 - q.chin, 5.5) * bell(a, 0, 9)
        # Cheek, the hollow of the socket, age.
        o += 1.2 * bell(a, 37, 15) * bell(z, 1512, 12)
        o -= 1.0 * bell(a, 17.5, 6) * bell(z, 1553 + q.eye_z, 9) * q.deep
        o += q.age * (1.0 * bell(a, 24, 5) * bell(z, 1497, 11) - 1.0 * bell(a - .42 * (1505 - z), 14.5, 2.6) * bell(z, 1494, 11) - 1.0 * bell(a, 34, 11) * bell(z, 1527, 4))
        o += q.age * 2.2 * bell(a, 41, 11) * bell(z, 1476, 8)
        out = P.copy()
        n = unit(np.stack([x * .35, np.full_like(x, -82), 0 * x], -1))
        return out + n * (o * f)[..., None]

    def socket(self, P):
        """Skin rests on the eyeball around the opening."""
        q = self.p
        x, z = np.abs(P[..., 0]), P[..., 2]
        cx, cz = EYE + [q.eye_x, q.eye_z]
        d = np.hypot((x - cx - .9) / (19.6 * q.eye_w), (z - cz - .4) / (13.6 * q.eye_h ** .7))
        m = smoothstep(1.62, 1.0, d) * smoothstep(-15, -40, P[..., 1])
        lid = self.ball(np.clip(x, cx - 22, cx + 23), np.clip(z, cz - 18, cz + 19)) - 1.9
        out = P.copy()
        out[..., 1] = lerp(P[..., 1], lid, m)
        # A soft fold over the upper lid.
        up = z - cz - 12.6 * q.eye_h - q.crease * .5
        out[..., 1] += m * .7 * bell(up, 0, 1.7) * bell(x, cx, 17, 4)
        return out

    def surf(self, th, ph):
        if not hasattr(self, 'eye_y'):
            P = self.relief(self.base(*self._at(A([EYE[0] + self.p.eye_x]), A([EYE[1] + self.p.eye_z]))))
            self.eye_y = P[0, 1] + 3.4 * self.p.deep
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
        self.up, self.lo = (spline(v * s @ R.T + c, 80, power=1) for v in (up, lo))
        x = np.linspace(-1, 1, 41)
        w = q.lip_w
        z = MZ + q.mouth_z + q.smile * np.abs(x) ** 2.0 - .35 * bell(x, 0, .18) + .2 * bell(np.abs(x), .36, .2)
        self.mouth_line = np.stack([x * w, z], -1)
        b = BROW.copy()
        m = b.mean(0)
        k = (b[:, 0] - 14.5) / 42
        b[:, 0] = 14.5 + q.brow_in + (b[:, 0] - 14.5) * q.brow_len
        b[:, 1] = 1567.6 + (b[:, 1] - 1567.6) * q.brow_arch + q.brow_z + q.brow_tilt * (k - .35)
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
        zs = np.concatenate([np.linspace(ez + 36, ez + 15.5, k(4)), np.linspace(ez + 11.5, ez - 10.8, eh + 1), np.linspace(ez - 14.5, 1520.5, k(4)),
                             np.linspace(1517.5, 1502.5, k(7)), np.linspace(1499, mz + 5.5, k(3)), np.linspace(mz + 2.2, mz - 2.2, mh + 1),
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
        rm = r0 + eh + 1 + k(5) + k(7) + k(3)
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
            W[n] = bell((x - s * 34) / 24, 0, 1, 4) * bell(z, 1573 + self.p.brow_z, 12) * (y < -20) * .8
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
