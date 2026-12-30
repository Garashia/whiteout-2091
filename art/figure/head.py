"""A head from level slices, so that its outline stays one calm line from every side.

Every height has a front, a width, a roundness and the place where it is widest; smooth curves join them. The roundness is what
makes a drawn face: at the forehead a slice is an oval, at the mouth it is nearer to a wide V with a soft tip. A lower face made of
ovals looks right from the front and puffy as soon as it turns, because the half that is turned away has no cheek left to show.
Two lines bound the face from half in front, where it is seen most: the line of the cheek, highest between eye and nostril, and the
line of the jaw, which climbs from the chin to the lobe and behind which the surface falls away to the neck. `contour.py` measures both.

Nose, lips and sockets are laid on top, and a grid is pulled onto the openings of eyes and mouth, one row of it running
along the jaw line. Lids, jaw, corners of the mouth and brows are bones, so that one skeleton moves faces and bodies alike.
"""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from .core import *

C = A([0, 8., 1560.])
EYE = A([39.4, 1538.5])         # middle of the left eye
MZ, TIP, BROWZ = 1485.6, 1508.6, 1567.
FOOT = 1454.5                    # the lowest point of the chin
# One hand draws everybody in this town. Its rules, measured on a model whose style we steer by (see README), always from the middle of
# the iris and never from the bone behind it: from the eyes to the chin 84 mm on a face 150 wide, to the nose .38 of that, to the mouth
# .61; eyes large and wide apart; a round forehead that stands forward of the eyes by a centimetre; a nose that is nothing but its tip.
Z = [1454.5, 1455.5, 1457.2, 1460, 1464, 1469, 1475, 1482, 1490, 1499, 1509, 1520, 1532, 1546, 1560, 1575, 1590, 1606, 1621, 1635, 1648, 1658, 1665, 1669]
# A grown-up's cheek runs in one nearly straight line from the cheekbone to the chin and is only rounded off at the very tip; the lower face draws
# back from the nose to the chin instead of bulging round the mouth. (Measured in millimetres against drawn faces of the kind wanted here:
# half as wide as the eyes are far from the chin a fifth of the way up, and the chin twelve behind the root of the nose.)
WIDTH = [0, 5.6, 9.4, 14.0, 20.0, 27.4, 35.8, 44.0, 51.2, 56.8, 61.2, 64.8, 68.2, 72.6, 76.6, 79.2, 80.0, 78.4, 74.2, 66.6, 54.6, 40.0, 24.6, 0]
FRONT = [-56, -63.4, -65.6, -66.8, -67.8, -69.8, -73.0, -76.6, -79.2, -81.0, -81.4, -79.2, -76.4, -75.8, -78.4, -82.0, -84.6, -83.6, -78.6, -69.4, -54.0, -37.0, -19.0, 11]
# A child's is short and round.
CHUBBY = [0, 7.2, 12.2, 18.0, 25.0, 33.0, 41.2, 48.8, 55.4, 60.8, 65.2, 68.8, 72.0, 75.6, 78.6, 80.4, 80.6, 78.6, 74.2, 66.6, 54.6, 40.0, 24.6, 0]
PLUMP = [-58, -66.6, -69.2, -70.8, -71.8, -73.8, -76.4, -79.6, -82.4, -83.6, -82.6, -79.4, -76.2, -75.8, -78.4, -82.0, -84.6, -83.6, -78.6, -69.4, -54.0, -37.0, -19.0, 11]
ROUND = [2.0, 2.0, 2.0, 1.95, 1.82, 1.70, 1.62, 1.58, 1.61, 1.72, 1.95, 2.26, 2.42, 2.46, 2.40, 2.38, 2.38, 2.36, 2.32, 2.28, 2.24, 2.24, 2.24, 2.24]        # 2 is an oval, below it the slice comes to a soft point in front, above it it is boxy
WIDEST = [-51, -51, -50.5, -49.5, -47.5, -45, -43, -41, -37, -32, -22.5, -14.5, -10, -2, 5, 9, 9, 9, 9, 9, 9, 9, 9, 9]                                     # how far back
BACK = [51, 51.2, 51.4, 51.8, 52.6, 54.2, 57.0, 60.6, 65.6, 72.0, 79.0, 85.6, 91.6, 96.4, 99.4, 101.6, 102.6, 101.0, 95.6, 86.4, 72.4, 57.4, 41.0, 11]
JAW = [(1454.5, -54), (1457.2, -48.5), (1460, -43.5), (1464, -38), (1469, -32.5), (1475, -27), (1482, -20), (1490, -11.5), (1499, -2), (1509, 10), (1520, 21), (1532, 28), (1560, 34)]       # how far back the jaw line lies
CORE = [(1436, 36.5), (1454, 37), (1468, 38.5), (1481, 41.5), (1493, 46.5), (1504, 54.0), (1515, 62.5), (1527, 69.5), (1537, 73.6)]                                       # half the width behind the jaw line: the neck, higher up the skull


def even(points, soft=3.0, lo=1380., hi=1700.):
    """A table as a curve without corners: broken lines would leave creases on the cheek."""
    z, v = np.asarray(points, float).T
    g = np.arange(lo, hi, .5)
    f = PchipInterpolator(z, v, extrapolate=False)(np.clip(g, z[0], z[-1]))
    s = gaussian_filter1d(f, soft / .5, mode='nearest')
    return lambda q: np.interp(q, g, s)


DEFAULT = dict(
    wide=1.0, jaw=1.0, jaw_low=0.0, chin=0.0, chin_w=1.0, chin_out=0.0, cheek=0.0, brow_out=0.0, crown=0.0, deep=1.0, hollow=0.0, back=1.0,
    nose=.82, nose_w=1.0, nose_up=0.0, nose_z=0.0, bridge=1.0, hump=0.0, wings=0.0, lips=1.0, lip_w=12.4, mouth_z=0.0, smile=.9,
    eye_w=1.06, eye_h=1.05, eye_x=.2, eye_z=0.0, eye_tilt=0.0, eye_round=0.0, lower=1.0, yaw=.66, ball=36., iris=12.6, iris_tall=1.14, crease=3.0, sag=0.0,
    brow_z=0.0, brow_w=1.0, brow_tilt=0.0, brow_len=1.0, brow_arch=1.0, brow_in=0.0, ear=1.0, age=0.0, neck=1.0, baby=0.0)

# The opening of the eye, inner corner first: a trapezium with soft corners, wide and nearly level above, its sides running in to a short level
# line below. (An almond or a circle here makes a doll that stares.)
UPPER = A([(-17.4, .4), (-13.8, 5.0), (-7.8, 9.0), (0, 10.8), (7.8, 11.0), (14.4, 9.2), (19.0, 5.2)])
LOWER = A([(-17.4, .4), (-15.0, -6.0), (-9.6, -11.4), (-.4, -12.6), (8.4, -12.2), (13.6, -8.0), (19.0, 5.2)])
LASH = A([(-18.2, -.2), (-13.8, 4.8), (-7.8, 8.7), (0, 10.4), (7.8, 10.6), (14.4, 8.8), (19.8, 4.6)])        # the lower edge of the band of lashes: it does not turn down into the corner
BROW = A([(21.0, 1562.4), (28, 1565.4), (37, 1568.6), (46, 1570.2), (54, 1569.9), (62, 1567.6)])


class Head:
    def __init__(self, NH=34, rows=1.0, eye=(12, 4), mouth=(10, 2), **p):
        self.p = q = type('P', (), {**DEFAULT, **p})
        self.NH, self.dense, self.eye, self.mouth = NH, rows, eye, mouth
        self.table()
        self.curves()
        self.grid()

    # ------------------------------------------------ the plain shape
    def slices(self):
        """Width, front, back and jaw line of every height for this person."""
        p, z = self.p, A(Z, float)
        W, Y, B = lerp(A(WIDTH, float), A(CHUBBY, float), p.baby), lerp(A(FRONT, float), A(PLUMP, float), p.baby), A(BACK, float)
        low = smoothstep(1532, 1478, z)
        W *= p.wide * (1 + (p.jaw - 1) * low) * (1 + (p.chin_w - 1) * bell(z, 1462, 14))
        W += p.jaw_low * bell(z, 1494, 13) + p.cheek * bell(z, 1513, 14) - p.hollow * bell(z, 1504, 13)
        Y -= p.chin_out * bell(z, 1465, 9) + p.brow_out * bell(z, 1580, 12)
        B = 8 + (B - 8) * p.back
        zz = z - p.chin * smoothstep(1504, 1462, z) + p.crown * smoothstep(1585, 1668, z)
        self.z0, self.z1 = zz[0], zz[-1]
        # The two poles close like a ball: roots are smooth where the widths themselves are not.
        g = np.linspace(0, 1, 1601)
        t = (zz - zz[0]) / (zz[-1] - zz[0])
        ball = np.sqrt(np.clip(1 - (2 * g - 1) ** 2, 1e-9, 1))
        tb = np.sqrt(np.clip(1 - (2 * t - 1) ** 2, 1e-9, 1))
        k = np.r_[W[1] / tb[1], W[1:-1] / tb[1:-1], W[-2] / tb[-2]]
        w = gaussian_filter1d(PchipInterpolator(t, k)(g), 1601 * 3.0 / (zz[-1] - zz[0]), mode='nearest') * ball
        zg = lerp(zz[0], zz[-1], g)
        self.wide_at = lambda q: np.interp(q, zg, w, left=0, right=0)
        soft = lambda v, m: (lambda s: lambda q: np.interp(q, zg, s))(gaussian_filter1d(PchipInterpolator(zz, v)(zg), 1601 * m / (zz[-1] - zz[0]), mode='nearest'))
        dome = lambda q: np.sqrt(np.clip(1 - np.clip((q - 1588) / (zz[-1] - 1588), 0, 1) ** 2, 1e-4, 1))
        mid, deep = soft((Y + B) / 2, 3.0), soft(np.r_[((B - Y) / 2)[:-1] / dome(zz[:-1]), (B - Y)[-2] / 2 / dome(zz[-2])], 2.6)
        self.front_at, self.back_at = (lambda q: mid(q) - deep(q) * dome(q)), (lambda q: mid(q) + deep(q) * dome(q))
        self.round_at, self.widest_at = soft(A(ROUND), 3.0), soft(A(WIDEST, float), 3.0)
        dz = -p.chin
        self.jaw_at = even([(a + dz * smoothstep(1504, 1462, a), b) for a, b in JAW])
        self.core_at = even(CORE, 4.0)
        self.over_at = even([(1454.5, 5.5), (1468, 7), (1484, 10), (1502, 14), (1517, 17), (1532, 18)])        # how soon the surface falls away behind the line

    def jaw_dist(self, y, z):
        """Millimetres behind (and below) the jaw line."""
        e = .5
        s = (self.jaw_at(z + e) - self.jaw_at(z - e)) / (2 * e)
        return (y - self.jaw_at(z)) / np.sqrt(1 + s * s)

    def half(self, y, z):
        """Half the width of the head at a depth and a height; 0 outside."""
        p = self.p
        w, f, b = self.wide_at(z), self.front_at(z), self.back_at(z)
        up = smoothstep(1505, 1545, z)                                                                     # 0 in the jaw, 1 in the skull
        m, n = self.widest_at(z), self.round_at(z)
        u = np.clip((m - y) / np.maximum(m - f, 1e-3), 0, 1)
        face = w * np.where(y > f, (1 - u ** n), 0) ** (1 / n)
        # The skull, and further down the neck, behind and inside the jaw.
        c = lerp(self.core_at(z) * lerp(p.wide, 1, .5) * lerp(p.neck, 1, smoothstep(1462, 1500, z)), w, up)
        yc = lerp(16.0, 9.0, smoothstep(1460, 1520, z)); yf = lerp(-19.0, f, up); 
        q = np.where(y < yc, (yc - y) / np.maximum(yc - yf, 1e-3), (y - yc) / np.maximum(b - yc, 1e-3))
        k = lerp(2.0, np.where(y < yc, 2.24, 2.16), up)
        core = c * np.clip(1 - np.clip(q, 0, 1) ** k, 0, 1) ** (1 / k)
        d, o = self.jaw_dist(y, z), self.over_at(z)
        fall = np.sqrt(np.clip(1 - np.clip(d / o, 0, 1) ** 2, 0, 1))
        return core + np.maximum(face - core, 0) * lerp(fall, np.where(y < yc, 1, 0), up)

    def table(self):
        """How far the surface lies from the middle of the head, in every direction."""
        self.slices()
        self.dt = .5
        T, F = np.meshgrid(np.arange(0, 180.1, self.dt), np.arange(-90, 90.1, self.dt))
        D = self.dir(T, F)
        def inside(r):
            P = C + D * r[..., None]
            return (np.maximum(np.abs(P[..., 0]), .02) < self.half(P[..., 1], P[..., 2])) & (P[..., 2] > 1430)
        # Outwards in steps to the first way out (under the jaw a ray could come in again through the neck), then halving.
        lo, on = np.full(T.shape, 24.), np.ones(T.shape, bool)
        for r in np.arange(24, 190, 2.):
            on &= inside(np.full(T.shape, r))
            lo[on] = r
        hi = lo + 2
        for _ in range(12):
            r = (lo + hi) / 2
            i = inside(r)
            lo, hi = np.where(i, r, lo), np.where(i, hi, r)
        R = (lo + hi) / 2
        R = np.concatenate([R[:, 20:0:-1], R, R[:, -2:-22:-1]], 1)                                        # a little past the middle on both sides
        self.R = gaussian_filter(R, 2.4, mode='nearest')
        # The jaw line, as directions; behind the ear it runs on into the nape.
        z = np.linspace(self.z0 + 2.2, 1517, 40)
        L = np.stack([self.wide_at(z), self.jaw_at(z), z], -1)
        L = np.vstack([[0, self.front_at(self.z0 + 1.6) + 4.5, self.z0 + .2], L, [(64, 48, 1511), (47, 66, 1503), (24, 77, 1498), (0, 80, 1496)]])
        t, f = self.ang(L - C)
        self.line = lambda th: curve(t, gaussian_filter1d(f, 1.0, mode='nearest'), np.abs((np.asarray(th) + 180) % 360 - 180))
        a = np.radians(np.linspace(0, 360, 241)[:-1])
        s, c = np.sin(a), np.cos(a)
        self.last = np.stack([37 * s, 16 - np.where(c > 0, 35.5, 35.5) * c, 1449 + 7.5 * c], -1)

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
        r = map_coordinates(self.R, [(ph + 90) / self.dt, (np.abs((th + 180) % 360 - 180) + 10) / self.dt], order=3, mode='nearest')
        return C + self.dir(th, ph) * r[..., None]

    # ------------------------------------------------ nose, lips, sockets
    def ball(self, x, z):
        """Front of the eyeball (left eye): a flat dome turned a little outward."""
        q = self.p
        dx, dz = np.asarray(x) - EYE[0] - q.eye_x, np.asarray(z) - EYE[1] - q.eye_z
        return self.eye_y + q.yaw * dx + q.ball - np.sqrt(np.maximum(q.ball ** 2 - dx ** 2 - .55 * dz ** 2, 60))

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
        o += 4.6 * bell(z, 1495, 7) * bell(a, 0, 8.5)                        # what carries the upper lip
        # The mouth is a line. What swells above and below it is only just there.
        mz, k = MZ + q.mouth_z, q.lip_w / 14.5
        m = 1 - smoothstep(.5, 1.15, a / (14.5 * k))
        o += (1.1 * bell(z, mz + 2.2, 2.4 * q.lips) + 2.4 * bell(z, mz - 3.6, 3.4 * q.lips)) * m * q.lips
        o -= .7 * bell(z, mz, .9) * (1 - smoothstep(.7, 1.2, a / (14.5 * k)))
        o -= 1.6 * bell(z, mz - 9.5, 4.0) * bell(a, 0, 11)
        o += .7 * bell(z, 1466 - q.chin, 5) * bell(a, 0, 16)
        # Cheek, the hollow of the socket, age.
        o += .7 * bell(a, 42, 19) * bell(z, 1511, 17)                       # its highest point lies between eye and nostril, not beside the mouth
        o += q.age * (1.0 * bell(a, 24, 5) * bell(z, 1500, 9) - 1.0 * bell(a - .42 * (1505 - z), 15.5, 2.6) * bell(z, 1497, 9) - 1.0 * bell(a, 36, 11) * bell(z, 1520, 4))
        o += q.age * 2.2 * bell(a, 38, 11) * bell(z, 1482, 8)
        out = P.copy()
        n = unit(np.stack([x * .35, np.full_like(x, -82), 0 * x], -1))
        return out + n * (o * f)[..., None]

    def socket(self, P):
        """Skin rests on the eyeball around the opening."""
        q = self.p
        x, z = np.abs(P[..., 0]), P[..., 2]
        cx, cz = EYE + [q.eye_x, q.eye_z]
        d = np.hypot((x - cx - 1.1) / (21.0 * q.eye_w), (z - cz + 2.0) / (14.8 * q.eye_h ** .7))
        m = smoothstep(1.85, 1.0, d) * smoothstep(-15, -40, P[..., 1])
        lid = self.ball(np.clip(x, cx - 23 * q.eye_w, cx + 25 * q.eye_w), np.clip(z, cz - 19 * q.eye_h, cz + 20 * q.eye_h)) - 1.9
        out = P.copy()
        out[..., 1] = lerp(P[..., 1], lid, m)
        # A soft fold over the upper lid.
        up = z - cz - 16.6 * q.eye_h - q.crease * .5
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
    def heights(self, k, ez, mz):
        """Heights of the rows on the front line. Openings keep whole numbers of rows."""
        eh, mh = self.eye[1], self.mouth[1]
        return np.concatenate([np.linspace(ez + 36, ez + 15.0, k(4)), np.linspace(ez + 11.0, ez - 12.8, eh + 1), np.linspace(ez - 16.2, TIP + 11, k(3)),
                               np.linspace(TIP + 8, TIP - 8, k(8)), np.linspace(TIP - 11.5, mz + 5.5, k(3)), np.linspace(mz + 2.2, mz - 2.2, mh + 1),
                               np.linspace(mz - 4.5, self.z0 + 9, k(5)), [self.z0 + 4.5]])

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
        zs = self.heights(k, ez, mz)
        line = np.linspace(float(self.line(0.)), 88, 800)                    # from the lowest point of the chin upwards
        P = self.base(0 * line, line)
        front = np.interp(zs, P[:, 2], line)
        ph = np.r_[np.linspace(87, front[0], k(10) + 1)[:-1], front]
        end = self.base(*self.ang(self.last - C)) - C
        eth, eph = self.ang(self.last - C)
        o = np.argsort(eth)
        eph = np.interp(th0, np.r_[eth[o] - 360, eth[o], eth[o] + 360], np.tile(eph[o], 3))
        jaw = self.line(th0)
        # Around the face rows follow the front line; towards the back they lean with the jaw, and one runs along it.
        g = (87 - ph) / (87 - jaw[n])
        PH = 87 - (87 - jaw)[None] * g[:, None]
        tail = np.linspace(0, 1, k(5) + 1)[:, None]
        self.jr = len(ph)
        PH = np.vstack([PH, lerp(jaw[None], eph[None], tail)])
        TH = np.tile(th0, (len(PH), 1))
        nr = self.nr = len(PH)
        self.TH0, self.PH0 = TH, PH
        r0 = k(10) + k(4)
        P = self.surf(TH[r0 + eh // 2], PH[r0 + eh // 2])
        cx = EYE[0] + q.eye_x
        c0 = n + int(np.argmin(np.abs(P[n:n + n // 2 + 6, 0] - cx))) - ew // 2
        c0 = max(c0, n + 2)
        rm = r0 + eh + 1 + k(3) + k(8) + k(3)
        self.holes = {'L': (r0, c0, eh, ew), 'R': (r0, 2 * n - c0 - ew, eh, ew), 'M': (rm, n - mw // 2, mh, mw)}
        fixed, mask = np.zeros((nr, nc), bool), np.ones((nr - 1, nc), bool)
        fixed[:2] = fixed[self.jr:] = True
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
        # A drawn mouth opens downwards: the upper line stays, the corners hardly move, the lower lip hangs in a round bow between them.
        d[lo[:, 0], lo[:, 1], 0] = lerp(.14, 1, np.clip(1 - (np.abs(P[lo[:, 0], lo[:, 1], 0]) / self.p.lip_w) ** 2.3, 0, 1) ** .55)
        for i in (0, -1):
            d[up[i, 0], up[i, 1], 0] = .14
        near = H.solve(d)[..., 0]
        mz = MZ + self.p.mouth_z
        far = smoothstep(10, -12, z - (mz + (y + 80) * .20)) * smoothstep(14, -40, y)
        self.jaw = W['Jaw'] = np.clip(lerp(near, far, smoothstep(.8, 2.2, np.hypot(a / (self.p.lip_w * .85), (z - mz) / 9))), 0, 1)
        W['Jaw'][-2:] *= .35
        W['Jaw'] = W['Jaw'] * smoothstep(1452, 1461, z)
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
