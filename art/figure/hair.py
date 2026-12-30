"""Hair in locks. A lock leaves the parting, lies over the dome of the head, falls, and ends in a point.

Broad locks make the shape, middle ones break it, a few thin ones soften the outline. Every lock is an
arched ribbon whose edges sink into its neighbours, so one side is enough. Light falls mostly on the
shape of the whole head, not on each ribbon, or hair turns to noise.
"""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from .core import *
from .head import C, Head
from .face import paint

AX = A([0, 8.])


class Scalp:
    """The skin of the head as a function of azimuth (0 front, + left) and height, and the dome of hair above it."""

    def __init__(self, head, volume=1.0, top=0., back=0., side=0.):
        self.head = head
        self.v = volume, top, back, side
        th = np.arange(-180, 180, 3.)
        ph = np.linspace(-62, 89.5, 160)
        P = head.base(*np.meshgrid(th, ph))
        self.th, self.ph = th, ph
        r = np.linalg.norm(P - C, axis=-1)
        r = r + self.lift(*np.meshgrid(th, ph))
        self.r = r
        d = Head.dir(*np.meshgrid(th, ph)) * r[..., None]
        self.rho, self.z = np.hypot(d[..., 0], d[..., 1]), d[..., 2] + C[2]

    def lift(self, th, ph):
        v, top, back, side = self.v
        c = np.cos(np.radians(th))
        up = smoothstep(-5, 60, ph)
        return v * (7 + 7 * up + 6 * smoothstep(.1, -1, c) * smoothstep(-25, 15, ph)) + top * up + back * smoothstep(0, -1, c) * bell(ph, 8, 38) + side * bell(c, 0, .75) * bell(ph, 5, 35)

    def _col(self, F, a):
        k = ((np.asarray(a, float) + 180) % 360) / 3
        i = np.floor(k).astype(int) % len(self.th)
        return lerp(F[:, i], F[:, (i + 1) % len(self.th)], k - np.floor(k))

    def at(self, a, z, lift=0.):
        """Points on the dome (above the jaw line) from azimuth and height."""
        a, z, lift = np.broadcast_arrays(*(np.atleast_1d(np.asarray(q, float)) for q in (a, z, lift)))
        R, Z = self._col(self.rho, a), self._col(self.z, a)
        o = np.empty(len(a))
        for k in range(len(a)):
            i = np.argmax(R[:, k] * (Z[:, k] > 1530))                      # widest point; below it use the lower branch
            o[k] = np.interp(z[k], np.maximum.accumulate(Z[:, k]), R[:, k])
        t = np.radians(a)
        o = o + lift
        return np.stack([np.sin(t) * o, AX[1] - np.cos(t) * o, z], -1)

    def over(self, xy, lift=0.):
        """The point of the dome above a place seen from the top."""
        xy = np.atleast_2d(np.asarray(xy, float))
        d = xy - AX
        a, rho = np.degrees(np.arctan2(d[:, 0], -d[:, 1])), np.hypot(d[:, 0], d[:, 1])
        R, Z = self._col(self.rho, a), self._col(self.z, a)
        z = A([np.interp(-rho[k], -R[60:, k], Z[60:, k]) for k in range(len(a))])
        P = np.column_stack([xy, z])
        return P + unit(P - C) * lift

    def dome(self, P):
        """Distance of points above the dome along the ray from the middle of the head."""
        d = np.asarray(P, float) - C
        r = np.linalg.norm(d, axis=-1)
        th, ph = Head.ang(d)
        i = np.clip((ph - self.ph[0]) / (self.ph[1] - self.ph[0]), 0, len(self.ph) - 1.001)
        a = self._col(self.r, th.ravel()).reshape(len(self.ph), -1)
        k = i.ravel().astype(int)
        n = np.arange(a.shape[1])
        return r - lerp(a[k, n], a[k + 1, n], i.ravel() - k).reshape(r.shape), unit(d)


class Hair:
    def __init__(self, face, fine=2, seed=1, volume=1.0, thick=1.0, **scalp):
        self.face, self.fine = face, fine
        self.s = Scalp(face, volume, **scalp)
        self.r = np.random.default_rng(seed)
        self.parts, self.thick = [], thick
        self.jig = lambda a: self.r.uniform(-a, a)

    # ------------------------------------------------ one lock
    def ribbon(self, P, w, root=.35, peak=.40, lift=0., shade=1., arch=.26, zone='hair', tip=0., blunt=0., twist=0., N=None, bone=None, segs=None, across=None, rough=1.0, swing=1.0, wave=0., phase=0., curl=0., point=.72):
        """A lock along P (any number of points), w wide at its broadest, ending in a point. `wave` bends it sideways
        in an S from half way down, `curl` turns the last third in or out."""
        L = chord(P, 1.0)[-1]
        n = segs or {2: 14, 1: 9, 0: 5}[self.fine]
        n = max(4 if self.fine else 3, int(round(n * np.clip(L / 200, .5, 1.5))))
        m = across or ({2: 7, 1: 5, 0: 3}[self.fine] if w > 40 else 5 if self.fine == 2 and w > 12 else 3)
        P = resample(np.stack([gaussian_filter1d(resample(P, 80)[:, k], 2.2, mode='nearest') for k in range(3)], -1), n)
        t = np.linspace(0, 1, n)

        def out(P):
            _, N = self.s.dome(P)
            hang = smoothstep(1500, 1440, P[:, 2])[:, None]
            return unit(lerp(N, unit((P - [0, 14, 0]) * [1, 1, 0]), hang))
        if wave or curl:
            N0 = out(P) if N is None else N
            T, S, U = frames(P, N0)
            q = smoothstep(.30, .75, t)
            P = P + S * (wave * q * np.sin(phase + t * 7.6))[:, None] + U * (.45 * wave * q * np.cos(phase + t * 7.6) + curl * smoothstep(.66, 1, t) ** 1.5)[:, None]
        if N is None:
            N = out(P)
        T, S, U = frames(P, N)
        if twist:
            q = np.radians(twist) * t ** 1.5
            S, U = S * np.cos(q)[:, None] + U * np.sin(q)[:, None], U * np.cos(q)[:, None] - S * np.sin(q)[:, None]
        wide = np.where(t < peak, lerp(root, 1, np.sin(np.clip(t / peak, 0, 1) * np.pi / 2)), np.clip(1 - np.clip((t - peak) / (1 - peak), 0, 1) ** 1.55, 0, 1) ** point)
        wide = np.maximum(wide, blunt * smoothstep(peak - .05, peak, t)) * w / 2
        wide[-1] = max(wide[-1], .2)
        u = np.linspace(-1, 1, m)
        # A plain arch with one shallow groove off the middle; the edges go down between the neighbours.
        g = self.r.uniform(-.35, .35)
        bump = 1 - np.abs(u) ** 2.4 - (.16 * rough * np.exp(-((u - g) / .22) ** 2) if m >= 7 else 0)
        h = np.minimum(wide * arch * 2 * lerp(1, 1.5, smoothstep(.35, .8, t)), 15 * self.thick)[:, None] * bump[None]
        V = P[:, None] + S[:, None] * (u[None, :, None] * wide[:, None, None]) + U[:, None] * (h + lift)[..., None]
        V = V.reshape(-1, 3)
        F = tris(quads(n, m))
        own = normals(V, F)
        if (own * np.repeat(U, m, 0)).sum() < 0:
            F, own = F[:, ::-1], -own
        low = np.repeat(smoothstep(.30, .75, t), m)[:, None]
        Nn = unit(own * (.40 + .45 * low) + np.repeat(N, m, 0) * (.85 - .30 * low))
        x0 = self.r.uniform(0, 1)
        uv = np.stack([np.clip((x0 * .55 + .02 + (u * .5 + .5) * w / 170), 0, 1)[None].repeat(n, 0), t[:, None].repeat(m, 1)], -1)
        # Light is lost at the roots and along the edges: that line is what separates one lock from the next.
        shade = shade * self.r.uniform(.86, 1.05)
        sh = shade * (.84 + .16 * smoothstep(0, .16, np.repeat(t, m))) * (1 - .34 * np.tile(np.abs(u), n) ** 5)
        W = self.bind(V, bone, swing)
        part = Part(V, F, Nn, uv.reshape(-1, 2), paint(zone, 'hair', sh, .8, len(V)), W)
        self.parts.append(part)
        return part

    def bind(self, V, bone=None, swing=1.0):
        """Locks hang on the head; low down they swing with a bone of their own and rest on the shoulders."""
        x, y, z = V.T
        n = len(V)
        low = smoothstep(1515, 1400, z) * swing
        if bone:
            return {bone: low, 'Head': 1 - low} if isinstance(bone, str) else {**bone}
        a = np.degrees(np.arctan2(x, -(y - 8)))
        l, r = smoothstep(12, 70, a) * smoothstep(175, 118, a), smoothstep(-12, -70, a) * smoothstep(-175, -118, a)
        b = np.clip(1 - l - r, 0, 1)
        rest = smoothstep(1400, 1330, z) * .55
        k = low * (1 - rest)
        return {'HairL': k * l, 'HairR': k * r, 'HairB': k * b, 'Chest': low * rest, 'Head': 1 - low}

    # ------------------------------------------------ paths
    def fall(self, start, a, z, a2=None, turn=1588., out=(0, 0), lift=0., flick=0., hook=0., n=70, tuck=0., prof=None):
        """From the place `start` (seen from the top) over the dome to azimuth `a`, then down to height `z`.
        out: how far it stands off the head line at the ear and at the end; flick turns the tip outwards, hook sideways."""
        s = self.s
        a2 = a if a2 is None else a2
        p0 = s.over(start)[0]
        turn = max(turn, z + 8)
        p1 = s.at(a, turn)[0]
        d0, d1 = unit(p0 - C), unit(p1 - C)
        w = np.arccos(np.clip(d0 @ d1, -1, 1))
        t = np.linspace(0, 1, n // 2)[:, None]
        d = (np.sin((1 - t) * w) * d0 + np.sin(t * w) * d1) / max(np.sin(w), 1e-3)
        e, _ = s.dome(C + d)
        dome = C + d * (1 - e)[:, None]
        q = np.linspace(0, 1, n)[1:]
        zz = lerp(turn, z, q)
        aa = lerp(a, a2, smoothstep(0, 1, q))
        k = smoothstep(1560, 1440, zz)
        # Below the ears hair hangs from the widest part instead of following the neck.
        wide = s.at(aa, np.maximum(zz, 1545.))
        own = s.at(aa, np.maximum(zz, 1465.))
        hang = lerp(own, wide, smoothstep(1500, 1540, np.maximum(zz, 1465.))[:, None] * 0 + (1 - tuck))
        P = hang.copy()
        P[:, 2] = zz
        rad = unit((P - [0, 8, 0]) * [1, 1, 0])
        P += rad * (lerp(out[0], out[1], k) * smoothstep(0, .4, q) + flick * smoothstep(.62, 1, q) ** 1.6)[:, None]
        if prof is not None:
            P += rad * curve([1300, 1345, 1395, 1445, 1500, 1550, 1600], [prof[3] * 1.2, prof[3], prof[2], prof[1], prof[0], prof[0] * .45, 0], np.clip(zz, 1300, 1600))[:, None]
        P += np.cross([0, 0, 1.], rad) * (hook * smoothstep(.45, 1, q) ** 1.4)[:, None]
        P = np.vstack([dome, P])
        e, u = s.dome(P)
        return P + u * lift

    def lock(self, start, a, z, w, **k):
        keys = ('a2', 'turn', 'out', 'flick', 'hook', 'tuck', 'prof')
        path = {q: k.pop(q) for q in keys if q in k}
        lift = k.pop('lift', 2.0)
        P = self.fall(start, a, z, lift=lift, **path)
        split = k.pop('split', 0)
        if split and self.fine:
            # A finer strand leaves the edge of the broad lock and ends lower or higher than it.
            sg = 1 if split > 0 else -1
            q = {**path, 'a2': path.get('a2', a) + sg * w * .23, 'hook': path.get('hook', 0) + sg * 9, 'flick': path.get('flick', 0) + 5}
            kk = {**k, 'peak': .62, 'root': .7, 'shade': k.get('shade', 1.) * 1.03}
            self.ribbon(self.fall(start, a + sg * w * .20, z - 16 * abs(split), lift=lift + 1.6, **q), w * .34, across=3, segs=11, **kk)
        return self.ribbon(P, w, **k)

    def front(self, start, a, z, w, off=5., sweep=0., turn=1612., k=None, **q):
        """A lock of the fringe: over the hairline and down the forehead, `off` in front of the skin, swept sideways."""
        s = self.s
        p0 = s.over(start)[0]
        zz = np.linspace(turn, z, 26)
        t = np.linspace(0, 1, 26)
        aa = lerp(a, a + sweep, t ** 1.4)
        skin = self.face.base(aa * 0, aa * 0)
        # Height over the skin: from the dome at the hairline to nearly nothing at the tip.
        dome = s.at(aa, zz)
        ph = np.degrees(np.arctan2(zz - C[2], 82.))
        for _ in range(8):
            skin = self.face.base(aa, ph)
            ph += (zz - skin[:, 2]) * .6
        skin = skin + unit((skin - C) * [1, 1, .2]) * off
        P = lerp(dome, skin, smoothstep(0, .75, t)[:, None])
        d0, d1 = unit(p0 - C), unit(P[0] - C)
        w0 = np.arccos(np.clip(d0 @ d1, -1, 1))
        u = np.linspace(0, 1, 22)[:-1, None]
        d = (np.sin((1 - u) * w0) * d0 + np.sin(u * w0) * d1) / max(np.sin(w0), 1e-3)
        e, _ = s.dome(C + d)
        P = np.vstack([C + d * (1 - e)[:, None], P])
        e, n = s.dome(P)
        P = P + n * q.pop('lift', 2.5)
        q.setdefault('bone', {'Head': 1.0})
        return self.ribbon(P, w, swing=0, **q)

    def cap(self, hairline=None, shade=.62, back=1462, temple=1545., front=1622., off=2.2, zone='hair', side=1512.):
        """The close layer on the scalp, so that no skin shows between the locks."""
        f = self.face
        na, nr = {2: (40, 11), 1: (28, 8), 0: (14, 5)}[self.fine]
        a = np.linspace(-180, 180, na, endpoint=False)
        aa = np.abs(a)
        low = curve([0, 18, 38, 55, 72, 92, 112, 140, 180], [front, front, front - 7, front - 30, temple, side + 22, side - 10, back + 6, back], aa)
        rows = []
        for i in range(nr):
            t = i / (nr - 1)
            top = 1668.
            ph1 = np.zeros(na)
            for _ in range(10):
                P = f.base(a, ph1)
                ph1 += (low - P[:, 2]) * .55
            ph = lerp(88.5, ph1, t ** .9)
            P = f.base(a, ph)
            e, u = self.s.dome(P)
            rows.append(P + u * (np.minimum(off + 3 * (1 - t), -e * .8)[:, None] * smoothstep(1.02, .85, t) + .3))
        V = np.vstack([np.array(rows).reshape(-1, 3), np.array(rows)[0].mean(0)])
        F = np.vstack([tris(quads(nr, na, True)), [((i + 1) % na, i, nr * na) for i in range(na)]])
        N = normals(V, F)
        s = np.sign((N * (V - C)).sum(1).mean())
        F = F if s > 0 else F[:, ::-1]
        N = N * s
        uv = np.stack([np.tile(np.abs(np.linspace(-1, 1, na)), nr), np.repeat(np.linspace(0, .45, nr), na)], -1)
        self.parts.append(Part(V, F, N, np.vstack([uv, [0, 0]]), paint(zone, 'hair', np.r_[np.repeat(lerp(shade, shade * .85, np.linspace(0, 1, nr)), na), shade], .9, len(V)), {'Head': np.ones(len(V))}))

    def wisps(self, n, a0, a1, z0, z1, w=(2.2, 4.0), start=(6, 30), **k):
        """Single thin strands that leave the outline."""
        if self.fine < 1:
            return
        for i in range(n if self.fine == 2 else n // 2):
            a = lerp(a0, a1, (i + .5) / n) + self.jig(6)
            self.lock((start[0] + self.jig(14), start[1] + self.jig(16)), a, self.r.uniform(z0, z1), self.r.uniform(*w), lift=self.r.uniform(8, 13), flick=self.r.uniform(-4, 12), hook=self.jig(14), root=.6, out=(self.r.uniform(2, 7), self.r.uniform(0, 9)), **k)

    def build(self):
        return Part.join(self.parts)


# ---------------------------------------------------- styles
def parting(x0, x1=None, y0=-42, y1=52):
    """Places along a parting from the forehead to the whorl."""
    x1 = x0 * .4 if x1 is None else x1
    return lambda t: (float(lerp(x0, x1, t)), float(lerp(y0, y1, t)))


def natural(f, fine=2, seed=3, length=1350., inner='tips'):
    """Long layers, full at the crown and the jaw, drawn in at the neck, the ends turned out; parted on her left,
    a swept fringe in a few clear locks, lilac underneath."""
    h = Hair(f, fine, seed, volume=1.15, top=8, back=8, side=4)
    h.cap()
    p = parting(17, 5)
    sg = lambda a: 1 if a > 0 else -1
    # The coloured layer lies against the neck and runs out a little longer than the rest.
    for i, a in enumerate((60, 82, 106, 131, 156, 180, -156, -131, -106, -82, -60)):
        h.lock(p(.95), a + h.jig(3), length - 12 + 16 * (i % 2) + 24 * bell(abs(a), 60, 18), 50, lift=-5, prof=(-4, -13, -4, 14), tuck=.34, shade=.92, zone=inner, wave=5, phase=i * 1.9, root=.5, peak=.62, split=(-1) ** i * .8)
    # The body of the hair, turned out at the ends.
    for i, (a, w) in enumerate(((67, 44), (90, 56), (114, 60), (138, 62), (163, 62), (-172, 62), (-147, 62), (-122, 60), (-97, 58), (-71, 46))):
        h.lock(p(.35 + .6 * smoothstep(60, 150, abs(a))), a + h.jig(2), length + 16 + 20 * (i % 2), w, lift=0, prof=(5, -8, 2, 26), tuck=.12, shade=.96, hook=9 * (-1) ** i, wave=5, phase=i * 2.3, peak=.60, split=(-1) ** (i // 2))
    # Two rows of layers: the lower one turns out at the neck, the upper one turns in at the jaw.
    for i, (t, a, z, w) in enumerate(((.12, 74, 1408, 46), (.34, 98, 1418, 60), (.60, 124, 1404, 66), (.86, 151, 1416, 68), (1, 178, 1402, 70), (.92, -154, 1416, 68), (.70, -127, 1404, 66), (.46, -101, 1418, 60), (.20, -76, 1406, 48))):
        h.lock(p(t), a, z, w, lift=4.2, prof=(9, -3, 24, 40), a2=a + 6 * sg(a) * (-1) ** i, hook=-10 * (-1) ** i, wave=4, phase=i * 1.7, peak=.56, root=.48, point=.66, split=(-1) ** i)
    for i, (t, a, z, w) in enumerate(((.24, 86, 1472, 50), (.50, 112, 1482, 58), (.78, 140, 1470, 60), (1, 167, 1482, 60), (1, -166, 1470, 60), (.80, -139, 1482, 60), (.58, -112, 1470, 58), (.32, -87, 1480, 50))):
        h.lock(p(t), a, z, w, lift=7.6, prof=(12, -8, -14, -14), a2=a - 5 * (-1) ** i, hook=8 * (-1) ** i, wave=3, phase=i * 2.1, curl=-9, root=.5, shade=1.02, peak=.50, point=.62, split=-(-1) ** i)
    # The fringe: broad locks swept to her right, two to her left, gaps between the points.
    q = parting(17, 16, -36, -8)
    for t, a, sw, z, w, o, c in ((.05, 11, -30, 1584, 36, 6.0, 0), (.25, 6, -40, 1572, 36, 8.0, 1), (.55, -3, -43, 1560, 34, 7.2, 1), (.85, -14, -40, 1546, 32, 9.0, 2),
                                 (.05, 21, 7, 1584, 26, 6.0, 0), (.40, 26, 15, 1567, 32, 8.0, 1), (.75, 33, 20, 1547, 28, 7.5, 1)):
        h.front(q(t), a, z, w, off=o, sweep=sw, turn=1627, lift=3.6 + c * .7, arch=.26, root=.5, peak=.44, point=.60)
    for a, sw, z, w in ((8, -30, 1566, 12), (-6, -36, 1551, 10), (3, -20, 1553, 9), (28, 20, 1556, 9), (0, -27, 1561, 5)):
        h.front(q(.3), a, z, w, off=10.5, sweep=sw, turn=1627, lift=6.4, arch=.30, peak=.42, point=.6)
    # Long locks beside the face, in at the jaw and out again.
    for a, a2, z, w, l, pr in ((41, 57, 1440, 34, 5.5, (6, -8, 6, 20)), (51, 67, 1376, 36, 2.5, (4, -9, 4, 28)), (-41, -58, 1436, 34, 5.5, (6, -8, 6, 20)), (-52, -68, 1370, 36, 2.5, (4, -9, 4, 28)), (-34, -54, 1506, 22, 7.5, (8, -6, 0, 0)), (36, 53, 1512, 20, 7.5, (8, -6, 0, 0))):
        h.lock(q(.6), a, z, w, a2=a2, turn=1610, lift=l, prof=pr, hook=7 * sg(a), wave=5, phase=a, peak=.56, root=.45, swing=.8, point=.62, split=sg(a) * .9)
    h.wisps(7, 64, 296, 1380, 1480, wave=9)
    return h.build()


STYLES = {'natural': natural}
