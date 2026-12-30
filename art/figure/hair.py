"""Hair as one mass that comes apart only near its ends.

`layer` lays a single smooth sheet from the parting over the dome of the head and cuts its lower part into locks: broad, middle and
narrow ones, with wide gaps and narrow ones between them, each with a ridge along it (a triangle in section) and closing in a curved
blade. Two or three such layers lie one over the other, and the upper one throws its shadow on the lower. `ribbon` is a single
strand, for tails, buns and the few hairs that leave the outline.

What this avoids, because it is what makes modelled hair look bad: locks separate from the crown down (carved wood), all of one width
at one distance (a bamboo blind), a shape that keeps standing off the head below its widest place (a helmet), rounded ends (bananas),
and layers without shadow between them (plastic).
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
        self.parts, self.thick, self.layers = [], thick, []
        self.jig = lambda a: self.r.uniform(-a, a)

    # ------------------------------------------------ one lock
    def ribbon(self, P, w, root=.35, peak=.40, lift=0., shade=1., arch=.15, zone='hair', tip=1., blunt=0., twist=0., N=None, bone=None, segs=None, across=None, rough=1.0, swing=1.0, wave=0., phase=0., curl=0., point=.72, full=1.55, blade=0.):
        """A lock along P (any number of points), w wide at its broadest, ending in a point. `wave` bends it sideways
        in an S from half way down, `curl` turns the last third in or out."""
        L = chord(P, 1.0)[-1]
        n = segs or {2: 14, 1: 9, 0: 5}[self.fine]
        n = max(4 if self.fine else 3, int(round(n * np.clip(L / 200, .5, 1.5))))
        m = across or ({2: 7, 1: 5, 0: 3}[self.fine] if w > 40 else 5 if self.fine == 2 and w > 12 else 3)
        P = np.stack([gaussian_filter1d(resample(P, 80)[:, k], 2.2, mode='nearest') for k in range(3)], -1)
        P = P if blade else resample(P, n)
        t = np.linspace(0, 1, n)
        if blade:                                                             # more points where the tip bends
            t = lerp(t, 1 - (1 - t) ** 1.5, .7)
            P = np.stack([np.interp(t, np.linspace(0, 1, 160), resample(P, 160)[:, c]) for c in range(3)], -1)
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
        if blade:                                                             # a tip shaped like a blade: one edge runs on, the other curves in to meet it
            P = P + S * (blade * np.where(t > peak, w / 2 - wide, 0))[:, None]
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
        sh = shade * (.84 + .16 * smoothstep(0, .16, np.repeat(t, m))) * (1 - lerp(.22, .55, smoothstep(.15, .7, np.repeat(t, m))) * np.tile(np.abs(u), n) ** 7)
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

    def front(self, start, a, z, w, off=5., sweep=0., turn=1612., bow=1.4, tip_to=None, **q):
        """A lock of the fringe: over the hairline and down the forehead, `off` in front of the skin, swept sideways."""
        s = self.s
        sg = np.sign(sweep) * (abs(sweep) > 3)
        if q.setdefault('blade', .75 * sg) and self.fine: q.setdefault('segs', (0, 10, 15)[self.fine])
        if tip_to is None: tip_to = sg * min(8., abs(sweep) * .6)
        p0 = s.over(start)[0]
        zz = np.linspace(turn, z, 34)
        t = np.linspace(0, 1, 34)
        aa = lerp(a, a + sweep, t ** bow) + tip_to * smoothstep(.55, 1, t) ** 1.8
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

    # ------------------------------------------------ a whole layer
    def hang(self, prof=(), tuck=.2, lift=0.):
        """Where hair hangs, as a function of azimuth and height: down the dome to the ears, then `tuck` between straight down (0) and along the head
        (1), with `prof` = [(height, mm outwards)] for the shape of the outline."""
        zs, ds = zip(*sorted([*prof, (1604., 0.), (1700., 0.)])) if prof else ((1200., 1700.), (0., 0.))
        f = curve(zs, ds)

        def base(a, z):
            wide, own = self.s.at(a, np.maximum(z, 1545.)), self.s.at(a, np.maximum(z, 1465.))
            P = lerp(wide, own, tuck); P[:, 2] = z
            return P + unit((P - [0, 8, 0]) * [1, 1, 0]) * (f(z) + lift)[:, None]
        return base

    def brow(self, off=5., turn=1632., low=1505., lift=0.):
        """The same for a fringe: from the dome at the hairline to `off` in front of the forehead."""
        def base(a, z):
            a = (np.asarray(a, float) + 180) % 360 - 180
            ph = np.degrees(np.arctan2(z - C[2], 82.))
            for _ in range(9):
                skin = self.face.base(a, ph); ph = ph + (z - skin[:, 2]) * .6
            skin = skin + unit((skin - C) * [1, 1, .2]) * off
            P = lerp(self.s.at(a, z), skin, smoothstep(0, .72, (turn - z) / (turn - low))[:, None]); P[:, 2] = z
            return P + self.s.dome(P)[1] * lift
        return base

    def smooth(self, P):
        """The direction in which the mass of hair faces: outwards from the middle of the head, level where it hangs."""
        u = self.s.dome(P)[1]
        return unit(lerp(u, unit((P - [0, 14, 0]) * [1, 1, 0]), smoothstep(1510, 1430, P[:, 2])[:, None]))

    def layer(self, first, locks, base, start=None, turn=1588., gap=(120, 70, 150, 90, 130, 60, 160, 80), splits=None, drift=None, lift=0., ridge=.34, curl=0., zone='hair', tip=0., shade=1.,
              swing=1., bone=None, close=1.25, lap=1.2, blunt=0., rank=None, rows=None):
        """`first`: azimuth at which the layer begins (or: begins and ends, and the widths are shares); locks: [(degrees wide, height of the tip, degrees the tip swings, mm it curls outwards)], side by side.
        Between two locks the sheet opens `gap` mm above the lower of their tips (or at the height given in `splits`). `start(azimuth)`: where on the head that hair grows
        (seen from the top); without it the layer comes out from under another. `drift(azimuth, height)`: degrees by which all the hair
        leans there. `blunt`: share of its width a lock keeps to the end, for hair cut level. Layers of a higher `rank` (else: `lift`) throw their
        shadow on this one when the head is built; False: this one neither throws nor takes any."""
        n = len(locks)
        m, nd, nu, nl = {2: (7, 9, 5, 12), 1: (5, 6, 3, 9), 0: (3, 4, 2, 5)}[self.fine]
        nu = rows or nu
        first, last = first if np.ndim(first) else (first, first + sum(l[0] for l in locks))
        edge = first + np.r_[0, np.cumsum([l[0] for l in locks])] * (last - first) / sum(l[0] for l in locks)
        tips = [l[1] for l in locks]
        if splits is None:
            splits = [max(tips[max(i - 1, 0)], tips[min(i, n - 1)]) + gap[i % len(gap)] for i in range(n + 1)]
        drift = drift or (lambda a, z: 0 * z)
        u = np.linspace(-1, 1, m)
        deg = np.arange(360.); cover = np.full(360, np.inf)
        for i, l in enumerate(locks):
            zt, sweep, crl = l[1], l[2], l[3] if len(l) > 3 else curl
            a0, a1, s0, s1 = edge[i] - lap, edge[i + 1] + lap, splits[i], splits[i + 1]
            hi, lo = min(max(s0, s1), turn - 4), min(s0, s1)
            z = np.r_[np.linspace(turn, hi, nu, endpoint=False), lerp(hi, zt, np.linspace(0, 1, nl + 1) ** .92)]
            k = len(z)
            g0, g1 = np.clip((s0 - z) / (s0 - zt), 0, 1), np.clip((s1 - z) / (s1 - zt), 0, 1)
            # The edge on the side to which the tip swings runs down and turns late, the other leans over early: a curved blade.
            e0, e1 = (g0 ** (close * 1.25), g1 ** (close * .82)) if sweep < 0 else (g0 ** (close * .82), g1 ** (close * 1.25))
            e0, e1 = e0 * (1 - blunt), e1 * (1 - blunt)
            to = (edge[i] + edge[i + 1]) / 2 + sweep
            sway = -.20 * sweep * np.sin(np.pi * np.clip((hi + 30 - z) / (hi + 30 - zt), 0, 1)) ** 2                # against the swing first: an S
            L, R = lerp(a0, to, e0) + sway, lerp(a1, to, e1) + sway
            if not blunt: L[-1] = R[-1] = to
            az = L[:, None] + (R - L)[:, None] * (u + 1) / 2
            az = az + drift(az.ravel(), np.repeat(z, m)).reshape(az.shape)
            P = base(az.ravel(), np.repeat(z, m)).reshape(k, m, 3)
            open_ = smoothstep(hi + 22, lerp(hi, lo, .6) - 22, z)
            nd_ = 0
            if start is not None:
                org = a0 + (a1 - a0) * (u + 1) / 2
                p0 = self.s.over(np.array([start(q) for q in org])); p1 = P[0]
                d0, d1 = unit(p0 - C), unit(p1 - C)
                w = np.arccos(np.clip((d0 * d1).sum(-1), -1, 1))[:, None]
                t = np.linspace(0, 1, nd + 1)[:-1, None, None]
                d = (np.sin((1 - t) * w) * d0 + np.sin(t * w) * d1) / np.maximum(np.sin(w), 1e-3)
                e, _ = self.s.dome(C + d.reshape(-1, 3))
                D = C + d * (1 - e).reshape(nd, m)[..., None]
                D = D + d * ((np.linalg.norm(p1 - C, axis=-1) - np.linalg.norm(self.s.at(az[0], np.full(m, turn)) - C, axis=-1))[None] * smoothstep(0, 1, t[..., 0]))[..., None]
                P = np.concatenate([D, P]); open_ = np.r_[np.zeros(nd), open_]; nd_ = nd
            r = len(P)
            N0 = self.smooth(P.reshape(-1, 3)).reshape(r, m, 3)
            half = np.linalg.norm(P[:, -1] - P[:, 0], axis=-1) / 2
            c = self.r.uniform(-.4, .4)
            roof = 1 - np.where(u < c, (c - u) / (c + 1), (u - c) / (1 - c)) ** 1.15
            down = np.r_[np.zeros(nd_), smoothstep(hi, zt, z)]
            V = P + N0 * (lift + (np.minimum(half * ridge * 2, 15.)[:, None] * roof - 1.6 * np.abs(u) ** 3) * open_[:, None] + (crl * down ** 1.7)[:, None])[..., None]
            V = V.reshape(-1, 3)
            F = tris(quads(r, m)); own = normals(V, F); flat = N0.reshape(-1, 3)
            if (own * flat).sum() < 0: F, own = F[:, ::-1], -own
            q = np.repeat(open_, m)
            Nn = unit(lerp(flat, own, .72 * q[:, None]))
            org = np.tile(a0 + (a1 - a0) * (u + 1) / 2, r)
            uv = np.stack([.01 + .98 * np.abs((org / 75) % 2 - 1), np.clip((1700 - V[:, 2]) / 420, 0, 1)], -1)
            sh = shade * (1 + self.r.uniform(-.06, .04) * q) * (1 - .55 * q * np.tile(np.abs(u), r) ** 7)
            if nd_: sh = sh * np.repeat(np.r_[lerp(.80, 1, smoothstep(0, .30, np.linspace(0, 1, nd, endpoint=False))), np.ones(k)], m)
            self.parts.append(Part(V, F, Nn, uv, paint(zone, 'hair', sh, tip * np.repeat(np.r_[np.zeros(nd_), smoothstep(hi + 10, zt, z)], m), len(V)), self.bind(V, bone, swing)))
            for j in range(k):
                x0, x1 = az[j, 0], az[j, -1]
                cover = np.where(((deg - x0) % 360) <= max(x1 - x0, .5), np.minimum(cover, z[j]), cover)
        if rank is not False: self.layers.append((lift if rank is None else rank, self.parts[-n:], np.where(np.isfinite(cover), cover, 4000.)))

    def build(self):
        for rank, parts, _ in self.layers:                                # what hangs over throws its shadow on what lies below
            for other, _, cover in self.layers:
                if other > rank:
                    for p in parts:
                        x = np.degrees(np.arctan2(p.V[:, 0], 8 - p.V[:, 1])) % 360
                        p.C[:, 1] *= lerp(.46, 1, smoothstep(-3, 30, np.interp(x, np.arange(361.), np.r_[cover, cover[:1]]) - p.V[:, 2]))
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
def rooted(x=14, back=54, y=-42):
    """Where hair of a given azimuth grows: along a parting from (x, y) at the forehead to the whorl. In front it leaves the parting's foremost end."""
    q = parting(x, x * .3, y, back)
    return lambda a: q(.20 + .80 * smoothstep(35, 150, abs((a + 180) % 360 - 180)))


WIDE = (1.30, .66, 1.05, .74, 1.42, .60, 1.15, .80, .95)                      # no two neighbours alike
OPEN = (.62, .34, .80, .46, .70, .28, .88, .52)


def layers(h, a0, a1, n, z, step=40., sweep=13., curl=8., ends=None, prof=(2, -6, -6, 4), tuck=.2, turn=1600., opened=1., start=None, seed=0, **k):
    """A layer of n locks from azimuth a0 round the back to a1 (0 in front, her left first). Broad locks reach `z`, narrow ones end up to `step` higher, all tips
    swing towards the face; `ends` is the height for the foremost lock on both sides. opened: how far up it comes apart (1: well, 0: only at the tips)."""
    rows = []
    for i in range(n):
        a, w = lerp(a0, a1, (i + .5) / n), WIDE[(i + seed) % 9]
        t = z + step * np.clip((1.42 - w) / .82, 0, 1) + h.jig(step * .12)
        if ends is not None and i in (0, n - 1):
            t, w = ends + (0 if i else 6), 1.15
        rows.append((w, t, (-1 if a < 180 else 1) * sweep * w, curl * (1.6 - .6 * w)))
    tips = [q[1] for q in rows]
    up = [max(tips[max(i - 1, 0)], tips[min(i, n - 1)]) for i in range(n + 1)]
    h.layer((a0, a1), rows, h.hang([(1560, prof[0] * .6), (1500, prof[0]), (1445, prof[1]), (1395, prof[2]), (1345, prof[3])], tuck), start=start, turn=turn,
            splits=[u + (turn - u) * min(1., OPEN[(i + seed) % 8] * opened + .08) for i, u in enumerate(up)], **k)


def framing(h, zs, zone='hair', lift=.6, turn=1572., tip=.4, **k):
    """Before each ear a broad lock and a narrow one that follow the cheek and swing in under the jaw. zs: height of the tip on her left and right."""
    for s, z in zip((1, -1), zs):
        q = [(13, z, -9 * s, 0), (9, z + 46, -7 * s, 4)]
        h.layer((43, 58) if s > 0 else (302, 317), q if s > 0 else q[::-1], h.hang([(1560, 2), (1500, 2), (1445, -4), (1400, -3), (1345, 5)], tuck=.05), turn=turn, splits=[turn, z + 46 + .45 * (turn - z - 46), turn], lift=lift, zone=zone, tip=tip, swing=.8, close=1.45, **k)


def fringe(h, x, first, locks, splits, off=5., turn=1632., low=1505., lift=2.4, spread=.16, back=-6, **k):
    """A fringe in one piece from a parting at `x`, opening over the brows; it leans away from the parting the further down the more."""
    c = np.degrees(np.arctan2(x, 50.))
    q = parting(x, x - 1, -42, back)
    return h.layer(first, locks, h.brow(off, turn, low), start=lambda a: q(min(1., abs(a - c) / 50)), turn=turn, splits=splits, drift=lambda a, z: (a - c) * spread * smoothstep(0, 1, (turn - z) / (turn - low)) ** 1.2, lift=lift, swing=0, bone={'Head': 1.},
                   **{**dict(tip=.12, ridge=.26, close=1.7, rank=False), **k})


def swept(h, x=14, low=0.):
    """The visitor's: a long lock between the eyes, two that part over them, two that run into the temples."""
    fringe(h, x, -56, [(20, 1498 - low, -4), (25, 1536 - low, -13), (26, 1508 - low, -10), (19, 1546 - low, 11), (24, 1500 - low, 5)], [1556, 1562, 1584, 1594, 1572, 1556])
    if h.fine:
        q = parting(x, x - 1, -42, -8)
        k = dict(turn=1632, segs=13, across=5, peak=.55, root=.45, arch=.30, off=8., lift=4.6)
        for t, a, b, z, w, e, c in ((.45, 7, -7, 1538, 14, -.8, -9), (.70, -16, -34, 1546, 8, -.7, -9), (.20, 15, 30, 1552, 11, .8, 9), (.85, 34, 50, 1530, 8, .7, 6)):
            h.front(q(t), a, z - low, w, sweep=b - a, blade=e, tip_to=c, **k)


def natural(f, fine=2, seed=3, length=1262., inner='tips'):
    """Long hair in three layers: the upper one ends round the jaw and longer beside the face, the lower one falls down the back, and the lilac hair
    lies underneath. Beside the neck nothing is longer than the shoulder allows."""
    h = Hair(f, fine, seed, volume=.72, top=11, back=12, side=1)
    h.cap(shade=.70)
    #  outline: full over the ears, close at the neck, open again on the shoulders
    ear = [(1575, 1), (1530, 3), (1490, 0)]
    h.layer((51, 309), [(19, 1448, -13, 5), (29, 1484, -17, 11), (16, 1430, -12, 5), (32, 1468, -18, 12), (18, 1420, -11, 6), (30, 1460, 12, 11), (17, 1432, 11, 5), (31, 1452, 18, 12), (18, 1424, 12, 6), (33, 1478, 17, 11)],
                    h.hang([(1575, 4), (1530, 7), (1490, 5), (1440, -2)], tuck=.24, lift=2.4), start=rooted(14), turn=1644., splits=[1596, 1632, 1548, 1606, 1636, 1556, 1624, 1566, 1528, 1580, 1610], tip=.10, close=1.55)
    # a narrow lock is short, a broad one long: long and narrow would be string
    h.layer((44, 316), [(24, 1350, -9, 3), (15, 1436, -13, 8), (27, 1398, -17, 7), (16, 1428, -12, 9), (31, 1372, -17, 6), (17, 1420, -12, 9), (33, 1362, -10, 7), (18, 1412, 11, 9), (31, 1352, 12, 6), (16, 1424, 13, 9), (30, 1376, 17, 7), (17, 1430, 12, 9), (26, 1394, 17, 7), (24, 1356, 9, 3)],
                  h.hang([*ear, (1430, -11), (1390, -9), (1340, 4)], tuck=.22), turn=1614., splits=[1520, 1528, 1506, 1484, 1512, 1470, 1500, 1456, 1484, 1450, 1494, 1466, 1504, 1526, 1520], tip=.62, close=1.5)
    h.layer(118, [(17, length + 58, -8, 5), (27, length + 14, -11, 9), (16, length - 22, -8, 5), (25, length + 34, -7, 10), (15, length - 8, 8, 5), (26, length + 22, 11, 10), (18, length + 50, 9, 5)], h.hang([(1530, 0), (1480, -5), (1430, -15), (1390, -13), (1340, 2), (1280, 8)], tuck=.26, lift=-3.),
                    turn=1560., gap=(120, 90, 150, 80, 140, 100), tip=1.)
    h.layer(58, [(20, 1410, -8, 4), (24, 1396, -11, 6), (18, 1384, -8, 5), (22, length + 40, -9, 6), (26, length - 6, -8, 4), (18, length + 24, 8, 6), (26, length - 24, 9, 4), (20, length + 34, 9, 6), (18, 1388, 8, 5), (24, 1400, 11, 6), (24, 1412, 8, 4)],
            h.hang([(1530, -4), (1480, -11), (1430, -21), (1390, -20), (1340, -6), (1280, 0)], tuck=.34, lift=-6.), turn=1552., gap=(80, 100, 70, 120, 90), zone=inner)
    swept(h)
    if h.fine:
        for a, z, w, hk, fl in ((52, 1430, 9, -9, 3), (-54, 1446, 9, 10, 3), (100, 1470, 6, -13, 9), (-128, 1452, 7, 12, 8)):                                # a few narrow ones that cross or leave the outline
            h.lock((side(a) * 8, -20 if abs(a) < 60 else 10), a, z, w, lift=4.5, flick=fl, hook=hk, root=.5, peak=.6, tip=.3, blade=.6 * side(hk))
    return h.build()


def bangs(h, z=1555., low=9., x=3, a=56, blunt=.30, **k):
    """A fringe cut nearly level above the lashes: broad and narrow locks, one short gap and one long one after the other."""
    w = (17, 11, 20, 9, 18, 12, 19, 10, 15)
    c = np.cumsum((0,) + w) / sum(w) * 2 * a - a
    m = (c[1:] + c[:-1]) / 2
    f = lambda q: z - low * (abs(q) / 44) ** 2
    fringe(h, x, (-a, a), [(w[i], f(m[i]) + (0, 5, -2, 7, 1, 4, -3, 6, 0)[i], (3 if m[i] > 8 else -3) * (1 + (i % 2)), 0) for i in range(9)],
           [f(q) + (30, 12, 26, 9, 30, 14, 24, 10, 28, 30)[i] for i, q in enumerate(c)], spread=.04, blunt=blunt, close=2.0, **k)


def blunt(f, fine=2, seed=5, inner='tips'):
    """A bob cut level at the jaw, a little longer to the front, with a level fringe."""
    h = Hair(f, fine, seed, volume=.72, top=9, back=13, side=1)
    h.cap(shade=.70, back=1470)
    layers(h, 62, 298, 9, 1428, 8, sweep=4, curl=-4, prof=(-3, -11, -16, 0), tuck=.36, turn=1560., opened=.55, lift=-4., zone=inner, tip=1., blunt=.62, close=2.4)
    layers(h, 46, 314, 11, 1437, 9, sweep=5, curl=-7, ends=1428, prof=(5, 2, -4, 0), tuck=.12, turn=1612., opened=.42, tip=.5, blunt=.55, close=2.4, seed=2)
    layers(h, 48, 312, 9, 1449, 12, sweep=4, curl=-3, prof=(6, 3, -3, 0), tuck=.11, turn=1636., opened=.62, start=rooted(3), lift=2.2, tip=.45, blunt=.48, close=2.3, seed=4)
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
        P[:, 0] += 3.5 * smoothstep(.2, 1, np.linspace(0, 1, 12)) * (-1) ** i
        o = A([s, c, 0.])
        h.ribbon(P + o * 1.6, w * h.r.uniform(.8, 1.2), root=.8, peak=.3, point=.95, N=np.tile(o, (12, 1)), lift=.8, arch=.10, bone={'Head': 1.}, swing=0, shade=.9, tip=0)


def short(f, fine=2, seed=8, inner='tips'):
    """Short layers: points over the ears, close at the nape, a light fringe."""
    h = Hair(f, fine, seed, volume=.72, top=12, back=15, side=1)
    h.cap(shade=.70, back=1458)
    nape(h, 1440, 9, 7)
    layers(h, 74, 286, 9, 1440, 22, sweep=9, curl=5, prof=(-4, -13, 0, 0), tuck=.60, turn=1556., lift=-3., zone=inner, tip=1.)
    layers(h, 45, 315, 13, 1466, 34, sweep=12, curl=7, ends=1452, prof=(4, -7, 0, 0), tuck=.42, turn=1604., tip=.4, seed=3)
    layers(h, 52, 308, 9, 1512, 34, sweep=16, curl=10, prof=(6, 0, 0, 0), tuck=.26, turn=1640., start=rooted(14), lift=3.0, tip=.12)
    swept(h)
    return h.build()


def long(f, fine=2, seed=9, length=1108., inner='tips'):
    """Straight hair to the waist, cut level at the cheek and again above the shoulder, a level fringe."""
    h = Hair(f, fine, seed, volume=.66, top=10, back=12, side=1)
    h.cap(shade=.70)
    hang = [(1530, 1), (1480, -4), (1430, -13), (1390, -12), (1340, 1), (1280, 8), (1180, 10)]
    h.layer((122, 238), [(26, length + 40, -7, 6), (15, length + 72, -8, 9), (30, length + 4, -8, 7), (16, length + 58, 7, 9), (31, length, 8, 7), (14, length + 66, 8, 9), (25, length + 34, 7, 6)], h.hang(hang, tuck=.28), turn=1560., lift=-2.6, tip=1., blunt=.18, close=1.6,
            splits=[1330, 1240, 1300, 1220, 1290, 1250, 1310, 1330])
    h.layer((62, 298), [(20, 1406, -6, 4), (24, 1396, -8, 5), (30, length + 60, -6, 4), (34, length + 18, -7, 4), (34, length + 30, 7, 4), (30, length + 56, 6, 4), (24, 1398, 8, 5), (20, 1408, 6, 4)], h.hang([(d, v - 5) for d, v in hang], tuck=.36), turn=1552., lift=-6., zone=inner,
            splits=[1500, 1450, 1430, 1300, 1270, 1290, 1430, 1450, 1500])
    layers(h, 45, 315, 13, 1398, 16, sweep=7, curl=1, ends=length + 226, prof=(4, -5, -5, 6), tuck=.20, turn=1610., opened=.6, tip=.5, blunt=.22, close=1.8, seed=2)
    layers(h, 47, 313, 9, 1452, 30, sweep=9, curl=5, ends=1470, prof=(6, 1, 0, 0), tuck=.20, turn=1640., opened=.8, start=rooted(3), lift=2.6, tip=.14, blunt=.16, close=1.7)
    bangs(h)
    return h.build()


UP = ([0, 18, 38, 55, 70, 82, 93, 106, 120, 138, 160, 180], [1613, 1613, 1601, 1576, 1556, 1545, 1549, 1534, 1503, 1475, 1463, 1460])      # hairline of hair that is tied up, by azimuth


def combed(h, knot, twin=False, locks=17, amp=3.4, line=UP, shade=1.):
    """Hair drawn over the head to a knot: one sheet laid out in rays round that knot, so that every groove, stroke and band of light runs to it. It
    begins inside the skin at the hairline, lies in broad and narrow locks and tightens towards the tie. `twin`: only the half on the knot's side, up to a parting."""
    f, k, sd = h.face, A(knot), 1 if knot[0] > 0 else -1
    m, nr = {2: (5, 13), 1: (4, 9), 0: (3, 5)}[h.fine]
    if h.fine == 0: locks = 9
    kd = unit(k - C); a = unit(np.cross(kd, [0, 0, 1.])); b = np.cross(a, kd)
    w = np.array([(1.3, .62, 1.1, .74, 1.45, .55, .95)[i % 7] for i in range(locks)]) * h.r.uniform(.9, 1.1, locks)
    e = np.r_[0, np.cumsum(w)] / w.sum() * 2 * np.pi
    u = np.linspace(-1, 1, m)
    g = np.concatenate([lerp(e[i], e[i + 1], (u + 1) / 2) for i in range(locks)])
    U, n = np.tile(u, locks), locks * m
    q = np.radians(np.linspace(0, 178, 357))
    d = np.cos(q)[:, None, None] * kd + np.sin(q)[:, None, None] * (a * np.cos(g)[:, None] + b * np.sin(g)[:, None])
    skin = f.base(*Head.ang(d))
    az = np.abs(np.degrees(np.arctan2(skin[..., 0], 8 - skin[..., 1])))
    below = curve(*line, az) + np.repeat(h.r.uniform(-2, 2, locks), m) * (1 - np.abs(U)) - skin[..., 2]
    gone = (below > 16) | ((skin[..., 0] * sd < 0) if twin else False)
    stop = np.where(gone.any(0), gone.argmax(0), len(q) - 1)
    end = np.zeros(n)
    for c in range(n):                                                      # the last place on the ray that still bears hair, to a fraction of a step
        y = below[:stop[c] + 1, c]; o = np.flatnonzero(y <= 0)
        if not len(o): end[c] = q[1]; continue
        o = o[-1]
        if o + 1 <= stop[c] and y[min(o + 1, len(y) - 1)] > 0: end[c] = lerp(q[o], q[o + 1], -y[o] / (y[o + 1] - y[o]))
        else:
            x = skin[stop[c] - 1:stop[c] + 1, c, 0]; end[c] = lerp(q[stop[c] - 1], q[stop[c]], np.clip(x[0] / (x[0] - x[1] + 1e-9), 0, 1))
    parted = np.abs(np.array([np.interp(end[c], q, skin[:, c, 0]) for c in range(n)])) < 1.5 if twin else np.zeros(n, bool)
    t = 1 - (1 - np.linspace(0, 1, nr)) ** 1.25                             # closer rows towards the hairline, where the sheet curves in
    s = end * t[:, None]
    d = np.cos(s)[..., None] * kd + np.sin(s)[..., None] * (a * np.cos(g)[:, None] + b * np.sin(g)[:, None])
    ht, _ = h.s.dome(C + d); dome = C - d * ht[..., None]
    skin = f.base(*Head.ang(d))
    far, left = s * 92, (end - s) * 92                                        # millimetres from the knot, and to the end of the ray
    half = np.sin(s) * 92 * np.repeat(np.diff(e), m) / 2
    relief = (1 - np.abs(U) ** 1.7) * np.minimum(half * .42, amp) - 1.1 * np.abs(U) ** 5 * smoothstep(4, 16, half)
    over = ((dome - skin) * d).sum(-1) - amp + relief                           # above the skin: nowhere so little that it shows, except at the very end
    over = np.maximum(over, 1.5 + relief * .45)
    over = lerp(np.where(parted, 1.2, -1.5), over, 1 - (1 - np.clip(left / np.where(parted, 8., 14.), 0, 1)) ** 2.6)
    P = skin + d * over[..., None]
    P = lerp(P, k + (P - k) * .55, smoothstep(34, 6, far)[..., None])
    V = P.reshape(-1, 3)
    F = tris(quads(nr, n, True)); own = normals(V, F)
    if (own * d.reshape(-1, 3)).sum() < 0: F, own = F[:, ::-1], -own
    # Each lock ends in an edge of its own: neighbours share the place, not the light.
    N = unit(lerp(d.reshape(-1, 3), own, .62))
    uv = np.stack([.01 + .98 * np.abs((np.tile(g / (2 * np.pi), nr) * 4 + knot[0] * .01) % 2 - 1), np.clip((1700 - V[:, 2]) / 420, 0, 1)], -1)
    sh = shade * np.repeat(h.r.uniform(.93, 1.04, locks), m) * (1 - .50 * np.abs(U) ** 6 * smoothstep(1.5, 9, half)) * lerp(.72, 1, smoothstep(0, 16, left)) * lerp(.80, 1, smoothstep(8, 40, far))
    h.parts.append(Part(V, F, N, uv, paint('hair', 'hair', sh.ravel(), 0, len(V)), {'Head': np.ones(len(V))}))


def wisps(h, list=((79, 1590, 73, 1488, 17), (87, 1580, 82, 1516, 8))):
    """Short hair before the ears, which no tie reaches: it breaks the edge between hair and cheek. (from azimuth, height; to azimuth, height; width)"""
    for sd in (1, -1):
        for a0, z0, a1, z1, w in list if h.fine else list[:1]:
            t = np.linspace(0, 1, 16)
            a, z = sd * lerp(a0, a1, t ** 1.6) + sd * 2.5 * np.sin(t * np.pi), lerp(z0, z1 + (0 if sd > 0 else 7), t)
            ph = 0 * t
            for _ in range(10): ph += (z - h.face.base(a, ph)[:, 2]) * .55
            P = h.face.base(a, ph); o = unit((P - [0, 14, 0]) * [1, 1, 0])
            h.ribbon(P + o * curve([0, .3, .6, 1], [-1.5, 1.2, 2.2, .8], t)[:, None], w, root=.5, peak=.42, point=.9, N=o, lift=.2, arch=.14, bone={'Head': 1.}, swing=0, shade=.95, tip=0)


def glossy(h, top):
    """A bun is a small round head of hair: it has a band of light of its own."""
    p = h.parts[-1]
    p.UV = np.stack([p.UV[:, 0], np.clip((58 + (top - p.V[:, 2]) * 1.15) / 420, 0, 1)], -1)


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
    h = Hair(f, fine, seed, volume=.40, top=5, back=5)
    k = A([0, 88, 1640])
    combed(h, k); wisps(h)
    tail(h, k + [0, 6, 2], (0, 1, .55), 390, n=10, spread=33, w=44, inner=inner, reach=44)
    band(h, k + [0, 8, 2], (0, 1, .45), 15)
    framing(h, (1440, 1412))
    swept(h)
    nape(h)
    return h.build()


def twin(f, fine=2, seed=12, inner='tips'):
    """Two low tails over the shoulders."""
    h = Hair(f, fine, seed, volume=.44, top=6, back=6)
    wisps(h)
    for s in (1, -1):
        k = A([s * 70, 52, 1512])
        combed(h, k, True, locks=13)
        tail(h, k + [s * 1, 0, -4], (s * .8, -.35, -.15), 330, n=8, spread=25, w=38, bone='HairL' if s > 0 else 'HairR', inner=inner, reach=26, bow=s * 8)
        band(h, k + [s * 2, 1, -4], (s * .8, .1, -.5), 12)
    framing(h, (1440, 1446))
    bangs(h)
    nape(h)
    return h.build()


def buns(f, fine=2, seed=13, inner='tips'):
    """Two buns high on the head, a swept fringe, long locks before the ears."""
    h = Hair(f, fine, seed, volume=.40, top=5, back=5)
    wisps(h)
    for s in (1, -1):
        k = h.s.over((s * 50, 26))[0] + A([s * 8, 2, 6])
        combed(h, k, True, locks=13)
        up = unit(k - C)
        a = unit(np.cross(up, [0, 1., 0])); b = np.cross(up, a)
        n = {2: 9, 1: 6, 0: 4}[fine]
        for i in range(n):
            # Strands wound round the bun, each a broad band climbing to the top.
            t = np.linspace(0, 1, 22)[:, None]
            g = 2 * np.pi * i / n + t * 3.6
            rr = 27 * np.sqrt(np.clip(1 - (1.55 * t - .62) ** 2, .02, 1))
            P = k + (a * np.cos(g) + b * np.sin(g)) * rr + up * (-5 + 40 * t)
            N = unit((a * np.cos(g) + b * np.sin(g)) * rr / 27 + up * (1.55 * t - .62))
            h.ribbon(P, 26, root=.7, peak=.4, blunt=.5, arch=.2, N=N, segs=22 if fine == 2 else None, bone={'Head': 1.}, swing=0, tip=0)
            glossy(h, k[2] + 34)
    framing(h, (1340, 1328), zone=inner, lift=-1.2)
    framing(h, (1384, 1376))
    swept(h)
    nape(h)
    return h.build()


STYLES = dict(natural=natural, blunt=blunt, short=short, long=long, pony=pony, twin=twin, buns=buns)
CUTS = [n for n in STYLES if n != 'natural']       # what the barber can do for the visitor
