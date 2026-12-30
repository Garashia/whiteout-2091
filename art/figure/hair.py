"""Hair in locks. A lock leaves the parting, lies over the dome of the head, falls, and ends in a point.

Broad locks make the shape, middle ones break it, a few thin ones soften the outline. Every lock is an
arched ribbon whose edges sink into its neighbours, so one side is enough. Light falls mostly on the
shape of the whole head, not on each ribbon, or hair turns to noise.
"""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from .core import *
from .head import C, Head
from .face import paint, facing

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
    def ribbon(self, P, w, root=.35, peak=.40, lift=0., shade=1., arch=.15, zone='hair', tip=1., blunt=0., twist=0., N=None, bone=None, segs=None, across=None, rough=1.0, swing=1.0, wave=0., phase=0., curl=0., point=.72, full=1.55):
        """A lock along P (any number of points), w wide at its broadest, ending in a point. `wave` bends it sideways
        in an S from half way down, `curl` turns the last third in or out."""
        L = chord(P, 1.0)[-1]
        n = segs or {2: 14, 1: 9, 0: 5}[self.fine]
        n = max(4 if self.fine else 3, int(round(n * np.clip(L / 200, .5, 1.5))))
        m = across or ({2: 7, 1: 5, 0: 3}[self.fine] if w > 40 else 5 if self.fine == 2 and w > 12 else 3)
        P = resample(np.stack([gaussian_filter1d(resample(P, 80)[:, k], 2.2, mode='nearest') for k in range(3)], -1), n)
        t = np.linspace(0, 1, n)
        if N is not None and len(N) != n:
            N = unit(np.stack([np.interp(t, np.linspace(0, 1, len(N)), N[:, c]) for c in range(3)], -1))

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
        wide = np.where(t < peak, lerp(root, 1, np.sin(np.clip(t / peak, 0, 1) * np.pi / 2)), np.clip(1 - np.clip((t - peak) / (1 - peak), 0, 1) ** full, 0, 1) ** point)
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
        # Across: place on the sheet of strands. Down: height, so that the bands of light run round the whole head. The ink channel holds how near the point is.
        x0 = self.r.uniform(0, 1)
        uv = np.stack([np.clip((x0 * .55 + .02 + (u * .5 + .5) * w / 170), 0, 1)[None].repeat(n, 0), np.clip((1700 - V[:, 2].reshape(n, m)) / 420, 0, 1)], -1)
        # Light is lost at the roots and along the edges: that line is what separates one lock from the next.
        shade = shade * self.r.uniform(.86, 1.05)
        sh = shade * (.84 + .16 * smoothstep(0, .16, np.repeat(t, m))) * (1 - .34 * np.tile(np.abs(u), n) ** 5)
        W = self.bind(V, bone, swing)
        part = Part(V, F, Nn, uv.reshape(-1, 2), paint(zone, 'hair', sh, np.repeat(smoothstep(.60, 1, t) * tip, m), len(V)), W)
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
    def fall(self, start, a, z, a2=None, turn=1588., out=(0, 0), lift=0., flick=0., hook=0., n=70, tuck=0., prof=None, by=None):
        """From the place `start` (seen from the top) over the dome to azimuth `a`, then down to height `z`.
        out: how far it stands off the head line at the ear and at the end; flick turns the tip outwards, hook sideways."""
        s = self.s
        a2 = a if a2 is None else a2
        p0 = s.over(start)[0] if start is not None else s.at(a, min(turn, 1588.) + 4)[0]   # no start: it grows from under the other layers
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
        aa = lerp(a, a2, smoothstep(0, 1, q) if by is None else smoothstep(turn, by, zz))   # `by`: the height at which it has swung round, for hair put behind the ear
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
        keys = ('a2', 'turn', 'out', 'flick', 'hook', 'tuck', 'prof', 'by')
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
        q.setdefault('bone', {'Head': 1.0}); q.setdefault('tip', .12)
        return self.ribbon(P, w, swing=0, **q)

    def cap(self, hairline=None, shade=.62, back=1462, temple=1545., front=1613., off=2.2, zone='hair', side=1512.):
        """The close layer on the scalp, so that no skin shows between the locks."""
        f = self.face
        na, nr = {2: (40, 11), 1: (28, 8), 0: (14, 5)}[self.fine]
        a = np.linspace(-180, 180, na, endpoint=False)
        aa = np.abs(a)
        low = curve([0, 18, 38, 55, 72, 92, 112, 140, 180], [front, front, front - 13, front - 41, temple, side + 22, side - 10, back + 6, back], aa)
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
            rows.append(P + u * (np.minimum(off + 3 * (1 - t), np.maximum(-e * .8, 0))[:, None] * smoothstep(1.02, .72, t) + .7))
        V = np.vstack([np.array(rows).reshape(-1, 3), np.array(rows)[0].mean(0)])
        F = np.vstack([tris(quads(nr, na, True)), [((i + 1) % na, i, nr * na) for i in range(na)]])
        N = normals(V, F)
        s = np.sign((N * (V - C)).sum(1).mean())
        F = F if s > 0 else F[:, ::-1]
        N = N * s
        uv = np.stack([np.r_[np.tile(np.abs(np.linspace(-1, 1, na)), nr), 0], np.clip((1700 - V[:, 2]) / 420, 0, 1)], -1)
        self.parts.append(Part(V, F, N, uv, paint(zone, 'hair', np.r_[np.repeat(lerp(shade, shade * .85, np.linspace(0, 1, nr)), na), shade], 0, len(V)), {'Head': np.ones(len(V))}))

    def wisps(self, n, a0, a1, z0, z1, w=(2.2, 4.0), start=(6, 30), **k):
        """Single thin strands that leave the outline."""
        if self.fine < 1:
            return
        for i in range(n if self.fine == 2 else n // 2):
            a = lerp(a0, a1, (i + .5) / n) + self.jig(6)
            self.lock((start[0] + self.jig(14), start[1] + self.jig(16)), a, self.r.uniform(z0, z1), self.r.uniform(*w), lift=self.r.uniform(8, 13), flick=self.r.uniform(-4, 12), hook=self.jig(14), root=.6, out=(self.r.uniform(2, 7), self.r.uniform(0, 9)), **k)

    def build(self):
        for p in self.parts:                                              # hair that lies on the skin goes into a collar, not round it
            if any((p.W.get(b, 0) > 0).any() for b in ('HairL', 'HairR', 'HairB', 'Chest') if b in p.W):
                p.V = clear(p.V)
        return Part.join(self.parts)


# ---------------------------------------------------- styles
def clear(V):
    """Hair hangs over a collar and rests on the shoulders, never inside them: below the jaw no point may stand closer to the neck than a coat does."""
    x, y, z = V[:, 0], V[:, 1] - 22., V[:, 2]
    r, a = np.hypot(x, y), np.arctan2(x, -y)                              # 0 = in front
    c = np.cos(a)
    H = [1290, 1335, 1365, 1385, 1405, 1430, 1475, 1510, 1525]
    side = curve(H, [172, 154, 126, 102, 92, 84, 74, 52, 0], z)
    front = curve(H, [122, 104, 88, 80, 76, 70, 50, 20, 0], z)
    back = curve(H, [120, 116, 110, 104, 98, 90, 78, 50, 0], z)
    ry = np.where(c > 0, front, back)
    m = 1 / np.sqrt((np.sin(a) / np.maximum(side, 1)) ** 2 + (c / np.maximum(ry, 1)) ** 2)
    out = np.clip((m + 14 - r) * .62, 0, 44)                                # layers keep their order
    k = (r + out) / np.maximum(r, 1)
    return np.stack([x * k, y * k + 22, z], -1)


def parting(x0, x1=None, y0=-42, y1=52):
    """Places along a parting from the forehead to the whorl."""
    x1 = x0 * .4 if x1 is None else x1
    return lambda t: (float(lerp(x0, x1, t)), float(lerp(y0, y1, t)))


side = lambda a: 1 if a > 0 else -1
SLIM = dict(volume=.30, top=7, back=10, side=-1)


def curtain(h, p, a0, a1, n, z, w, lift=0., prof=(2, -6, 0, 6), zone='hair', step=14, shade=.96, tuck=.2, **k):
    """A layer of broad clean panels from azimuth a0 round the back to a1."""
    for i in range(n):
        a = lerp(a0, a1, i / max(n - 1, 1))
        a = (a + 180) % 360 - 180
        t = .30 + .7 * smoothstep(50, 150, abs(a))
        h.lock(None if zone != 'hair' else p(t), a + h.jig(2), z + step * (i % 2) + h.jig(4), w, turn=1560. if zone != 'hair' else 1588., lift=lift + .8 * (i % 2), prof=prof, tuck=tuck, zone=zone, shade=shade, tip=k.get('tip', 1.), hook=7 * (-1) ** i,
               peak=k.get('peak', .62), root=.62, point=k.get('point', .60), wave=k.get('wave', 3), phase=i * 2.1, split=(-1) ** i * .7 if k.get('split', 1) else 0, curl=k.get('curl', 0), blunt=k.get('blunt', 0))


def swept(h, x=17, low=0.):
    """Fringe from a parting on her left, combed to her right: every lock leaves the parting and ends in a point of its own."""
    q = parting(x, x - 1, -40, -8)
    for t, a, b, z, w, o in ((.10, 13, -4, 1566, 22, 4.6), (.30, 10, -14, 1560, 25, 6.0), (.45, 6, -23, 1563, 24, 4.8), (.60, 1, -32, 1556, 27, 6.4), (.78, -7, -41, 1547, 29, 5.4), (.95, -19, -49, 1522, 32, 7.2),
                             (.10, 21, 28, 1572, 20, 4.6), (.35, 24, 38, 1558, 25, 6.0), (.65, 30, 47, 1532, 29, 5.4)):
        h.front(q(t), a, z - low, w, off=o, sweep=b - a, turn=1626, lift=2.8, arch=.22, root=.62, peak=.40, point=.72)
    for t, a, b, z, w in ((.2, 9, -9, 1553, 7), (.5, 2, -28, 1549, 7), (.8, -10, -45, 1530, 8), (.4, 23, 33, 1554, 7)):
        h.front(q(t), a, z - low, w, off=8.4, sweep=b - a, turn=1626, lift=4.8, arch=.26, peak=.5, point=.7)


def straight(h, z=1561., n=9, a=43, gaps=True):
    """A fringe cut straight above the lashes, a sawtooth of flat locks."""
    for i in range(n):
        b = lerp(-a, a, i / (n - 1))
        h.front((b * .22, -34 + 10 * (i % 2)), b, z - 5 * (abs(b) / a) ** 2 + h.jig(1.6), 118 / n * 1.9, off=5.0 + 1.6 * (i % 2), sweep=h.jig(1.5), turn=1626, lift=2.6 + .9 * (i % 2), arch=.15, root=.7, peak=.5, blunt=.74, point=.5)
    if gaps:
        for b in (-24, 9, 30):
            h.front((b * .22, -30), b, z - 9, 7, off=8.4, sweep=2, turn=1626, lift=4.6, arch=.2, peak=.6, point=.6)


def beside(h, a, z, w, zone='hair', lift=4., a2=None, prof=(5, -2, 0, 4), start=(0, -30), **k):
    """A long lock down the side of the face."""
    k.setdefault('peak', .60)
    h.lock((side(a) * abs(start[0]) or 0, start[1]) if zone == 'hair' else None, a, z, w, a2=a if a2 is None else a2, turn=1606 if zone == 'hair' else 1560, lift=lift, prof=prof, hook=-5 * side(a), root=.55, swing=.8, point=.56, zone=zone, **k)


def layers(h, p, a0, a1, n, z, w, lift=0., prof=(2, -6, 0, 6), step=26, shade=.97, tuck=.2, turn=1588., point=.86, curl=0., zone='hair', gap=0., tip=1.):
    """Layered lengths from azimuth a0 round the back to a1: broad and narrow locks take turns, each narrows from its middle on,
    ends in a point with a finer one on either side, and bends only once."""
    for i in range(n):
        t = i / max(n - 1, 1)
        a = (lerp(a0, a1, t) + 180) % 360 - 180
        if abs(a) < gap: continue
        big = 1.18 if i % 3 == 0 else .92 if i % 3 == 1 else .66
        up = .30 + .7 * smoothstep(50, 150, abs(a))
        sg = 1 if (i * 7) % 5 > 1 else -1
        k = dict(prof=prof, tuck=tuck, zone=zone, shade=shade * (1.03 if i % 3 == 2 else 1.), turn=turn, root=.62, peak=.42, point=point, tip=tip)
        zz = z + step * ((i * 2) % 3) / 2 + h.jig(6)
        st = None if zone != 'hair' else p(up)
        l = lift + (0, 1.0, 2.2)[i % 3]
        h.lock(st, a + h.jig(1.5), zz, w * big, lift=l, hook=9 * sg, curl=curl, **k)
        if h.fine and big > .7:
            for q, dz, ww in ((1, 20, .34), (-1, 34, .28)):
                h.lock(st, a + q * w * big * .17, zz + dz + h.jig(6), w * big * ww, lift=l + .8, a2=a + q * w * big * .24, hook=9 * sg + q * 11, curl=curl + 3, **{**k, 'peak': .6, 'root': .5})


def beside_face(h, s, zs, zone='hair'):
    """Locks before the ear that follow the cheek and turn in under it, long and short, thick and thin."""
    for a, a2, z, w, l, hk, cu in zs:
        h.lock((s * 6, -34) if zone == 'hair' else None, s * a, z, w, a2=s * a2, turn=1604 if zone == 'hair' else 1556, lift=l, prof=(1, -3, 1, 6), hook=-s * hk, curl=-cu, tuck=0., root=.45, peak=.40, point=.92, swing=.8, zone=zone)


def comb(h, x=15, low=0.):
    """The fringe: from a parting on her left every lock swings out in one bow and comes to a fine point; skin shows between them."""
    q = parting(x, x - 1, -40, -10)
    #      from   a    b    z     w    off
    for t, a, b, z, w, o in ((.05, 12, 4, 1556, 17, 5.0), (.18, 8, -8, 1552, 21, 6.4), (.32, 5, -17, 1557, 15, 4.8), (.45, 1, -26, 1548, 23, 6.8), (.60, -6, -34, 1553, 17, 5.2), (.75, -13, -43, 1538, 25, 7.2), (.92, -24, -51, 1519, 24, 8.4),
                             (.08, 17, 22, 1560, 15, 5.0), (.28, 21, 33, 1553, 21, 6.6), (.52, 27, 42, 1543, 18, 5.4), (.80, 34, 51, 1520, 24, 8.0)):
        h.front(q(t), a, z - low, w, off=o, sweep=b - a, turn=1628, lift=2.8, arch=.26, root=.52, peak=.36, point=.95)
    if h.fine:
        for t, a, b, z, w in ((.1, 10, -3, 1541, 5), (.4, 3, -23, 1538, 5.5), (.65, -9, -38, 1536, 6), (.2, 20, 28, 1545, 5)):
            h.front(q(t), a, z - low, w, off=9., sweep=b - a, turn=1628, lift=5.0, arch=.3, peak=.45, root=.4, point=.9)


def natural(f, fine=2, seed=3, length=1262., inner='tips'):
    """Long layered hair with a light fringe: the front follows the cheek and turns in at the jaw, the back falls to the shoulder blades
    in points, and the lilac layer underneath shows beside the neck."""
    h = Hair(f, fine, seed, volume=.72, top=10, back=13, side=3)
    h.cap(shade=.80)
    p = parting(15, 4)
    layers(h, p, 104, 256, 8, length - 8, 46, lift=-4.5, prof=(-8, -18, -14, -4), zone=inner, tuck=.42, turn=1560.)
    layers(h, p, 112, 248, 9, length, 50, lift=.4, prof=(2, -10, -8, 2), tuck=.32)
    layers(h, p, 70, 290, 12, length + 74, 46, lift=2.6, prof=(5, -7, -3, 8), tuck=.24, curl=-6, tip=.7)
    layers(h, p, 84, 276, 9, length + 186, 46, lift=5.6, prof=(6, -5, -2, 0), tuck=.22, curl=-9, shade=1.0, tip=.12)
    for s in (1, -1):
        beside_face(h, s, ((64, 60, 1386, 32, 3.0, 16, 4), (52, 47, 1428, 27, 4.6, 19, 7), (58, 55, 1346, 13, 5.6, 14, 2), (46, 42, 1458, 11, 6.4, 15, 6)))
        h.front((s * 9 + 6, -30), s * 40, 1500 if s > 0 else 1494, 26, off=8.6, sweep=s * 17, turn=1632, lift=3.4, arch=.24, root=.6, peak=.42, point=.9)          # fills the temple between fringe and side
    comb(h)
    return h.build()


def bangs(h, z=1555., low=6., n=8, a=46):
    """A fringe cut level above the lashes: broad and narrow locks side by side, each closing in a short point of its own."""
    for i in range(n):
        b = lerp(-a, a, i / (n - 1))
        w = (25, 19, 27, 21)[i % 4]
        h.front((b * .24 + 2, -34 + 9 * (i % 2)), b, z - low * (abs(b) / a) ** 2 + (0, 3, -1.5, 1.5)[i % 4], w, off=5.0 + 1.5 * (i % 2), sweep=2.4 * np.sign(b) + h.jig(1.), turn=1626, lift=2.6 + .9 * (i % 2), arch=.18, root=.62, peak=.5, full=4.2, point=.78)
    if h.fine:
        for b in (-37, -12, 5, 29):
            h.front((b * .24, -30), b, z - 7, 5, off=8.0, sweep=3 * np.sign(b), turn=1626, lift=4.6, arch=.25, peak=.55, point=.9)


CUT = dict(full=5.0, peak=.45, root=.62, point=.70)


def level(h, p, a0, a1, n, z, w, lift=0., prof=(3, 0, -4, 0), zone='hair', tuck=.1, curl=-6., tip=.5, shade=.97, turn=1588.):
    """A length cut level: locks side by side that keep their width to the end and turn in under the jaw."""
    for i in range(n):
        a = (lerp(a0, a1, i / max(n - 1, 1)) + 180) % 360 - 180
        st = None if zone != 'hair' else p(.30 + .7 * smoothstep(50, 150, abs(a)))
        h.lock(st, a + h.jig(1.5), z + (0, 4, -2, 6, 1)[i % 5], w * (1.15, .8, 1.0, .7, 1.05)[i % 5], lift=lift + (0, 1.4, .5, 2.0, .9)[i % 5], prof=prof, tuck=tuck, zone=zone, shade=shade * (1.03 if i % 5 in (1, 3) else 1.), turn=turn, tip=tip, curl=curl, hook=4 * (-1) ** i, **CUT)


def blunt(f, fine=2, seed=5, inner='tips'):
    """A bob cut level at the jaw, a little longer to the front, with a level fringe."""
    h = Hair(f, fine, seed, volume=.72, top=8, back=13, side=2)
    h.cap(shade=.80, back=1470)
    p = parting(3, 2)
    level(h, p, 74, 286, 11, 1432, 46, lift=-3.5, prof=(0, -8, -14, 0), zone=inner, tuck=.32, turn=1560., tip=1.)
    level(h, p, 60, 300, 15, 1441, 42, lift=.6, prof=(5, 1, -4, 0), tuck=.10)
    level(h, p, 84, 276, 9, 1470, 44, lift=4.2, prof=(6, 2, -2, 0), tuck=.08, curl=-8)
    for s in (1, -1):
        h.lock((s * 5, -30), s * 50, 1434, 31, a2=s * 48, turn=1604, lift=3.8, prof=(4, 2, 0, 0), tip=.5, curl=-3, **CUT)
        h.lock((s * 5, -32), s * 45, 1462, 13, a2=s * 43, turn=1604, lift=5.6, prof=(3, 2, 0, 0), tip=.4, root=.5, peak=.5, point=.9)
    bangs(h)
    return h.build()


def nape(h, zs=1444., n=7, w=4.5):
    """A few short strands below the hairline at the nape."""
    for i in range(n):
        a = lerp(134, 226, (i + .5) / n)
        c, s = -np.cos(np.radians(a)), np.sin(np.radians(a))
        z = np.linspace(1478, zs + 14 * abs(s) + (0, 7, 3)[i % 3], 12)
        ph = np.zeros(12)
        for _ in range(9):
            P = h.face.base(ph * 0 + a, ph)
            ph += (z - P[:, 2]) * .55
        P = np.where((np.hypot(P[:, 0], P[:, 1] - 18) < 39)[:, None], np.stack([39 * s + 0 * z, 18 + 39 * c + 0 * z, z], -1), P)
        P[:, 0] += 7 * smoothstep(.2, 1, np.linspace(0, 1, 12)) * (-1) ** i
        o = A([s, c, 0.])
        h.ribbon(P + o * 1.6, w * h.r.uniform(.8, 1.2), root=.8, peak=.3, point=.95, N=np.tile(o, (12, 1)), lift=.8, arch=.10, bone={'Head': 1.}, swing=0, shade=.9, tip=0)


def short(f, fine=2, seed=8, inner='tips'):
    """Short layers: points over the ears, close at the nape, a light fringe."""
    h = Hair(f, fine, seed, volume=.72, top=12, back=15, side=4)
    h.cap(shade=.80, back=1458)
    nape(h, 1440, 9, 7)
    p = parting(15, 4)
    layers(h, p, 104, 256, 8, 1448, 34, lift=-2, prof=(-4, -14, 0, 0), zone=inner, tuck=.62, turn=1560., step=14)
    layers(h, p, 70, 290, 12, 1470, 38, lift=1.4, prof=(6, -8, 0, 0), tuck=.42, step=20, curl=-7, tip=.4)
    layers(h, p, 82, 278, 10, 1516, 42, lift=5.0, prof=(7, -2, 0, 0), tuck=.25, step=22, curl=-9, tip=.12)
    for s in (1, -1):
        beside_face(h, s, ((64, 62, 1466, 28, 3.0, 9, 6), (52, 49, 1484, 24, 4.6, 11, 6), (47, 44, 1500, 11, 6.2, 9, 4)))
        h.front((s * 9 + 6, -30), s * 40, 1506 if s > 0 else 1500, 26, off=8.6, sweep=s * 17, turn=1632, lift=3.4, arch=.24, root=.6, peak=.42, point=.9)
    comb(h)
    return h.build()


def long(f, fine=2, seed=9, length=1108., inner='tips'):
    """Straight hair to the waist, locks cut level at the cheek, a level fringe."""
    h = Hair(f, fine, seed, volume=.66, top=9, back=12, side=2)
    h.cap(shade=.80)
    p = parting(3, 2)
    layers(h, p, 98, 262, 9, length - 6, 56, lift=-4.5, prof=(-6, -16, -12, 0), zone=inner, tuck=.42, turn=1560.)
    layers(h, p, 104, 256, 10, length, 58, lift=.6, prof=(2, -9, -6, 4), tuck=.30)
    layers(h, p, 74, 286, 12, length + 70, 50, lift=3.0, prof=(4, -7, -2, 8), tuck=.24, tip=.8)
    layers(h, p, 88, 272, 8, length + 200, 48, lift=6.0, prof=(5, -5, -1, 4), tuck=.22, curl=-5, tip=.12, shade=1.0)
    for s in (1, -1):
        beside_face(h, s, ((66, 63, length + 170, 30, 2.6, 8, 3), (59, 57, length + 250, 13, 4.6, 8, 3)))
        h.lock((s * 5, -28), s * 51, 1474, 33, a2=s * 48, turn=1604, lift=5.0, prof=(4, 3, 0, 0), tip=.5, curl=-2, **CUT)
    bangs(h)
    return h.build()


def gathered(h, knot, starts, w, shade=.98):
    """Hair combed over the head to a knot."""
    k = A(knot, )
    for st, wd in starts:
        a = h.s.over(st)[0] if len(st) == 2 else h.s.at(*st)[0]
        d0, d1 = unit(a - C), unit(k - C)
        g = np.arccos(np.clip(d0 @ d1, -1, 1))
        t = np.linspace(0, 1, 26)[:, None]
        d = (np.sin((1 - t) * g) * d0 + np.sin(t * g) * d1) / max(np.sin(g), 1e-3)
        e, _ = h.s.dome(C + d)
        P = C + d * (1 - e)[:, None]
        skin = h.face.base(*Head.ang(d))
        close = smoothstep(.34, .0, t) * smoothstep(1514, 1492, a[2])         # low behind, it rises from the neck and not from the air
        P = lerp(P, skin + d * 2.2, close)
        P = P - d * 7. * smoothstep(.30, .0, t) * (a[2] > 1512)                 # the root comes out from between the others
        P = lerp(P, np.tile(k, (26, 1)), smoothstep(.80, 1, t) * .9)
        h.ribbon(P, wd * w, root=.55 if a[2] < 1500 else .62, peak=.34, blunt=.42, arch=.12, shade=shade, bone={'Head': 1.}, swing=0, lift=1.2, tip=0)


def tail(h, knot, away, length, n=8, spread=26., w=46, bone='HairB', inner='tips', reach=40., bow=.0):
    """A tail of broad locks laid round a core: up and out of the tie, then down, fullest a third of the way, closing to a point."""
    k, away = A(knot), unit(A(away))
    flat = unit(away * [1, 1, 0])
    across = np.cross([0, 0, 1.], flat)
    t = np.linspace(0, 1, 26)
    core = k + away * (reach * (1 - np.exp(-t * 5)))[:, None] + flat * (12 * np.sin(t * 5.2) * t)[:, None] + A([0, 0, -1.]) * (length * np.clip(t - .03, 0, 1) ** 1.12)[:, None] + across * (bow * t ** 1.5)[:, None]
    T = unit(np.gradient(core, axis=0))
    S = np.tile(across, (26, 1))
    U = unit(np.cross(T, S))
    full = curve([0, .08, .35, .7, 1], [.34, .62, 1, .74, .10], t) * spread
    for i in range(n):
        g = 2 * np.pi * (i + .5) / n
        o = S * np.sin(g) + U * np.cos(g) * .82
        e = (1, .84, .93, .74)[i % 4]
        P = np.stack([np.interp(t * e, t, core[:, c]) for c in range(3)], -1) + o * full[:, None]
        low = np.cos(g) < -.35                                          # the coloured hair lies on the side towards the neck
        h.ribbon(P, w * h.r.uniform(.92, 1.1), root=.42, peak=.40, point=.84, zone=inner if low else 'hair', N=unit(o + T * 0), wave=3, phase=i * 1.3, lift=0, arch=.24)
        part = h.parts[-1]
        s = smoothstep(k[2] + 10, k[2] - length * .5, part.V[:, 2])
        part.W = {bone: s, 'Head': 1 - s}


def band(h, knot, away, r=13., zone='trim'):
    """The tie."""
    k, away = A(knot), unit(A(away))
    a = unit(np.cross(away, [0, 0, 1.])); b = np.cross(a, away)
    n, m = (18, 8) if h.fine == 2 else (10, 5)
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, n, endpoint=False), np.linspace(0, 2 * np.pi, m, endpoint=False), indexing='ij')
    d = a * np.cos(u)[..., None] + b * np.sin(u)[..., None]
    V = (k + d * (r + 4.2 * np.cos(v))[..., None] + away * (5.5 * np.sin(v))[..., None]).reshape(-1, 3)
    i = np.arange(n * m).reshape(n, m)
    q = np.stack([i, np.roll(i, -1, 0), np.roll(np.roll(i, -1, 0), -1, 1), np.roll(i, -1, 1)], -1).reshape(-1, 4)
    F = tris(q)
    N = unit((d * np.cos(v)[..., None] + away * np.sin(v)[..., None]).reshape(-1, 3))
    h.parts.append(Part(V, facing(V, F, N), N, None, paint(zone, 'knit', 1, .8, len(V)), {'Head': np.ones(len(V))}))


def pony(f, fine=2, seed=11, inner='tips'):
    """A high tail; the fringe swept, a lock before each ear."""
    h = Hair(f, fine, seed, volume=.26, top=3, back=2)
    h.cap(shade=.84, back=1457, side=1520, off=4.5)
    k = A([0, 82, 1640])
    gathered(h, k, [((a, z), 1) for a, z in ((62, 1590), (84, 1560), (106, 1530), (130, 1490), (155, 1470), (180, 1462), (-155, 1470), (-130, 1490), (-106, 1530), (-84, 1560), (-62, 1590))] + [((x, -30), 1) for x in (-34, -12, 10, 32)], 50)
    tail(h, k + [0, 6, 2], (0, 1, .55), 390, n=10, spread=33, w=44, inner=inner, reach=44)
    band(h, k + [0, 8, 2], (0, 1, .45), 15)
    for s, z in ((1, 1452), (-1, 1420)):
        beside_face(h, s, ((57, 54, z, 23, 3.4, 14, 5), (51, 47, z + 34, 11, 5.2, 12, 4)))
        h.front((s * 9 + 6, -30), s * 42, 1512, 22, off=8.0, sweep=s * 16, turn=1632, lift=3.2, arch=.24, root=.6, peak=.42, point=.9)
    comb(h)
    nape(h)
    return h.build()


def twin(f, fine=2, seed=12, inner='tips'):
    """Two low tails over the shoulders."""
    h = Hair(f, fine, seed, volume=.34, top=4, back=3)
    h.cap(shade=.84, back=1457, off=4.5)
    for s in (1, -1):
        k = A([s * 70, 52, 1512])
        gathered(h, k, [((s * a, z), 1) for a, z in ((66, 1590), (88, 1570))] + [((s * x, y), 1) for x, y in ((14, -30), (10, -6), (8, 18), (6, 40), (4, 60))] + [((s * 178, z), .9) for z in (1640, 1606, 1572)] + [((s * 172, 1488), .7), ((s * 158, 1480), .6)], 46)
        tail(h, k + [s * 5, 0, -4], (s * .8, -.35, -.15), 330, n=8, spread=25, w=38, bone='HairL' if s > 0 else 'HairR', inner=inner, reach=26, bow=s * 8)
        band(h, k + [s * 7, 2, -5], (s * .8, .1, -.5), 12)
        beside_face(h, s, ((55, 52, 1440, 22, 3.6, 12, 4), (49, 46, 1470, 10, 5.4, 10, 4)))
    bangs(h)
    nape(h)
    return h.build()


def buns(f, fine=2, seed=13, inner='tips'):
    """Two buns high on the head, a swept fringe, long locks before the ears."""
    h = Hair(f, fine, seed, volume=.26, top=3, back=2)
    h.cap(shade=.84, back=1457, side=1520, off=4.5)
    for s in (1, -1):
        k = h.s.over((s * 50, 26))[0] + A([s * 8, 2, 6])
        gathered(h, k, [((s * a, z), 1) for a, z in ((62, 1590), (86, 1560), (110, 1524), (135, 1484), (158, 1470), (176, 1464))] + [((s * x, y), 1) for x, y in ((16, -32), (8, -8), (6, 20), (5, 46), (4, 66))], 48)
        up = unit(k - C)
        a = unit(np.cross(up, [0, 1., 0])); b = np.cross(up, a)
        n = {2: 9, 1: 6, 0: 4}[fine]
        for i in range(n):
            # Strands wound round the bun, each a broad band climbing to the top.
            t = np.linspace(0, 1, 22)[:, None]
            g = 2 * np.pi * i / n + t * 3.6
            rr = 27 * np.sqrt(np.clip(1 - (1.55 * t - .62) ** 2, .02, 1))
            P = k + (a * np.cos(g) + b * np.sin(g)) * rr + up * (4 + 40 * t)
            N = unit((a * np.cos(g) + b * np.sin(g)) * rr / 27 + up * (1.55 * t - .62))
            h.ribbon(P, 26, root=.7, peak=.4, blunt=.5, arch=.2, N=N, segs=22 if fine == 2 else None, bone={'Head': 1.}, swing=0, zone=inner if i % 4 == 2 else 'hair', tip=0)
        beside_face(h, s, ((57, 53, 1388, 24, 3.6, 15, 4), (51, 47, 1436, 11, 5.4, 13, 4)))
        beside_face(h, s, ((61, 57, 1352, 14, 1.2, 12, 3),), zone=inner)
        h.front((s * 9 + 6, -30), s * 42, 1512, 22, off=8.0, sweep=s * 16, turn=1632, lift=3.2, arch=.24, root=.6, peak=.42, point=.9)
    comb(h)
    nape(h)
    return h.build()


STYLES = dict(natural=natural, blunt=blunt, short=short, long=long, pony=pony, twin=twin, buns=buns)
CUTS = [n for n in STYLES if n != 'natural']       # what the barber can do for the visitor
