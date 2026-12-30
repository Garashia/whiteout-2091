"""Shima's hair: round and full to the jaw, two long loose tails from below it. A round white bird with a long tail has that outline too.

Built the way one draws hair: the mass first (a sheet over the dome that opens near its ends, `Hair.layer`), then locks with a thickness of
their own (`tuft`), big, middle and small in shares of about six to three to one, then a few hairs that cross the rest. Every tuft bends in an S,
is widest in its upper half, thins out for a long way and never runs parallel to its neighbour. Colour goes from milk tea to a rose at the tips.
"""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from .core import *
from .face import paint, facing
from .hair import Hair, combed, parting, rooted, side, UP
from .head import C


def tuft(h, P, w, thick=.34, N=None, root=.45, peak=.36, point=1.05, tip=(.45, 1.), blush=.9, zone='hair', shade=1., bone=None, swing=1., segs=16, round_=8, skew=None, twist=0., sheen=0., back=.40):
    """A closed lock along P: a lens in section with its ridge off the middle. tip: from where to where along it the colour of the ends comes in, `blush` how much of it."""
    r = h.r
    P = resample(P, 90)
    P = np.stack([gaussian_filter1d(P[:, k], 2.4, mode='nearest') for k in range(3)], -1)
    t = 1 - (1 - np.linspace(0, 1, segs)) ** 1.35                                              # closer rows towards the tip, where it bends most
    P = np.stack([np.interp(t, np.linspace(0, 1, 90), P[:, k]) for k in range(3)], -1)
    if N is None:
        _, d = h.s.dome(P)
        N = unit(lerp(d, unit((P - [0, 14, 0]) * [1, 1, 0]), smoothstep(1500, 1440, P[:, 2])[:, None]))
    elif len(N) != segs:
        N = unit(np.stack([np.interp(t, np.linspace(0, 1, len(N)), N[:, k]) for k in range(3)], -1))
    T, S, U = frames(P, N)
    if (U * N).sum() < 0: U = -U
    if twist:
        q = np.radians(twist) * t
        S, U = S * np.cos(q)[:, None] + U * np.sin(q)[:, None], U * np.cos(q)[:, None] - S * np.sin(q)[:, None]
    wide = np.where(t < peak, lerp(root, 1, np.sin(np.clip(t / peak, 0, 1) * np.pi / 2)), np.clip(1 - np.clip((t - peak) / (1 - peak), 0, 1) ** 1.55, 0, 1) ** point) * w / 2
    wide[-1] = .12
    k = r.uniform(-.38, .38) if skew is None else skew
    a = np.linspace(0, 2 * np.pi, round_, endpoint=False) + 1e-3
    x = np.cos(a); x = np.sign(x) * np.abs(x) ** .85
    ridge = 1 - np.where(x < k, (k - x) / (1 + k), (x - k) / (1 - k)) ** 1.5
    y = np.where(np.sin(a) > 0, ridge, -back * ridge)
    deep = np.minimum(wide * thick * 2, 14.) * np.sqrt(np.clip(wide * 2 / w, .05, 1)) ** .5
    V = P[:, None] + S[:, None] * (x[None] * wide[:, None])[..., None] + U[:, None] * (y[None] * deep[:, None])[..., None]
    V = V.reshape(-1, 3)
    F = tris(quads(segs, round_, True))
    own = normals(V, F)
    out = (S[:, None] * x[None, :, None] + U[:, None] * y[None, :, None]).reshape(-1, 3)
    if (own * out).sum() < 0: F, own = F[:, ::-1], -own
    up = np.tile(np.sin(a) > -.1, segs)[:, None]
    n = unit(own * np.where(up, .55, 1.) + np.repeat(U, round_, 0) * np.where(up, .75, 0))
    uv = np.stack([np.tile(np.clip(r.uniform(.05, .75) + (x * .5 + .5) * w / 150, 0, 1), segs), np.clip((1700 - V[:, 2] + sheen) / 420, 0, 1)], -1)
    sh = shade * r.uniform(.93, 1.05) * (1 - .34 * np.tile(np.abs(x), segs) ** 5) * np.where(up[:, 0], 1, .74) * np.repeat(lerp(.80, 1, smoothstep(0, .18, t)), round_)
    e = blush * np.repeat(smoothstep(*tip, t), round_)
    part = Part(V, F, n, uv, paint(zone, 'hair', sh, e, len(V)), bone(V) if callable(bone) else h.bind(V, bone, swing))
    h.parts.append(part)
    return part


def wave(P, N, amp, turns=1.2, phase=0., start=.15, curl=0.):
    """Bends a line in a flat spiral, more towards its end; curl takes the last part in (-) or out."""
    P = resample(P, 60); N = np.broadcast_to(N, (60, 3)) if np.ndim(N) == 1 else N
    t = np.linspace(0, 1, 60); T, S, U = frames(P, N)
    k = amp * smoothstep(start, .75, t); q = phase + t * turns * 2 * np.pi
    return P + S * (k * np.sin(q))[:, None] + U * (.55 * k * np.cos(q) + curl * smoothstep(.62, 1, t) ** 1.6)[:, None]


def crown(h):
    """The round upper part. Few and large: two layers, each a smooth bowl that comes apart only over the last hand's breadth. The upper one turns
    in under the jaw, with a narrow lock here and there that flicks out; the lower one shows as a quiet dark edge below it."""
    h.cap(shade=.80, back=1470)
    bowl = lambda k, d=0.: h.hang([(1590, 7 * k + d), (1555, 14 * k + d), (1515, 20 * k + d), (1480, 20 * k + d), (1450, 11 * k + d), (1415, -10 * k + d)], tuck=.10)
    h.layer((64, 296), [(26, 1424, -6, -6), (30, 1414, -8, -8), (15, 1424, -6, 3), (34, 1410, -3, -8), (15, 1424, 6, 3), (30, 1414, 8, -8), (26, 1424, 6, -6)],
            h.hang([(1540, 5), (1500, 6), (1465, -2), (1430, -16), (1405, -28)], tuck=.24), turn=1560., gap=(30, 24, 36, 28), close=2.3, lift=-3, ridge=.26, shade=.95)
    h.layer((46, 314), [(20, 1440, -5, -3), (44, 1432, -13, -12), (13, 1452, -12, 12), (46, 1430, -9, -13), (12, 1450, -5, 11), (48, 1428, 10, -13), (13, 1452, 11, 12), (43, 1432, 13, -12), (20, 1440, 5, -3)],
            bowl(1.0), start=rooted(9, 50), turn=1646., splits=[1600, 1496, 1486, 1500, 1480, 1494, 1482, 1502, 1492, 1600], lift=2.6, close=2.1, ridge=.32, rows=11)


def fringe(h, x=9):
    """A light fringe one can look through: one sheet from the parting that opens over the brows into blades with clear gaps, and a few middle and
    thin locks that rise out of the sheet and cross them; longer to the temples."""
    from .hair import fringe as sheet
    sheet(h, x, -58, [(18, 1508, -4, 0), (24, 1541, -10, 0), (11, 1553, -6, 0), (22, 1536, -6, 0), (15, 1551, 7, 0), (24, 1541, 10, 0), (18, 1509, 4, 0)],
          [1590, 1573, 1586, 1569, 1592, 1574, 1584, 1590], off=4.4, turn=1634., spread=.17, tip=0., ridge=.30, close=1.35, lap=.9)
    face = h.face
    def down(a0, a1, z, off, z0=1622., bow=1.4, hook=0.):
        k = np.linspace(0, 1, 50); zz = lerp(z0, z, k); aa = lerp(a0, a1, k ** bow) + hook * smoothstep(.45, 1, k) ** 1.6
        ph = np.degrees(np.arctan2(zz - C[2], 82.))
        for _ in range(9):
            skin = face.base(aa, ph); ph += (zz - skin[:, 2]) * .6
        o = unit((skin - C) * [1, 1, .2]); skin = skin + o * (off + 4 * np.sin(np.pi * k))[:, None]
        P = lerp(h.s.at(aa, zz), skin, smoothstep(0, .62, k)[:, None])
        return P + h.s.dome(P)[1] * lerp(-1.0, 3.8, smoothstep(0, .60, k))[:, None]
    stay = lambda V: {'Head': np.ones(len(V))}
    mid = dict(bone=stay, thick=.26, root=.04, peak=.52, segs=16, round_=6, tip=(.55, 1.), blush=0., back=.25)
    for a0, a1, z, w, hk in ((5, 1, 1530, 11, -6), (-20, -31, 1536, 11, -8), (28, 39, 1537, 11, 8)):
        tuft(h, down(a0, a1, z, 6.5, hook=hk), w, **mid)
    for a0, a1, z, w, hk in ((-9, -7, 1540, 5.5, 8),):
        tuft(h, down(a0, a1, z, 9., hook=hk, z0=1612.), w, **{**mid, 'thick': .4, 'segs': 13, 'round_': 5, 'peak': .4})


def temples(h):
    """The long locks that frame the cheeks and end below the jaw, in an S; with them a thinner one, no side like the other."""
    for s, dz in ((1, 0), (-1, 9)):
        for a, a2, z, w, hook, flick, lift, wv, ph in ((60, 54, 1376, 34, -14, -4, 4.5, 11, 0), (52, 50, 1424, 12, 12, 6, 7.0, 7, 2.2)):
            P = h.fall(None, s * a, z + dz, s * a2, turn=1596., out=(4, 6), flick=flick, hook=-s * hook, lift=lift)
            P = P + h.s.dome(P)[1] * lerp(-2, 0, smoothstep(0, .34, np.linspace(0, 1, len(P))))[:, None]
            _, n = h.s.dome(P); N = unit(lerp(n, unit((P - [0, 14, 0]) * [1, 1, 0]), smoothstep(1500, 1440, P[:, 2])[:, None]))
            tuft(h, wave(P, resample(N, 60), wv * s, .95, ph, start=.36, curl=-6), w, thick=.30, peak=.50, root=.10, segs=22, tip=(.62, .96), blush=0.)


def tails(h, tie=(66, 50, 1458), out=(112, -34, 1396), end=(98, -96, 1120)):
    """Two loose tails from below the round part, over the front of the shoulders: they swell below the tie, draw together, swell once more and
    run out in curls that turn different ways."""
    for s in (1, -1):
        m = A([s, 1, 1]); a, o, e = A(tie) * m, A(out) * m, A(end) * m
        core = spline(A([a, lerp(a, o, .5) + [s * 13, 4, 8], o, lerp(o, e, .30) + [s * 13, -9, 2], lerp(o, e, .62) + [-s * 11, 1, 0], e + [s * 5, 0, 0], e + [s * 9, 4, -24 + 12 * (s < 0)]]), 80, power=1)
        t = np.linspace(0, 1, 80)
        T = unit(np.gradient(core, axis=0)); X = unit(np.cross(T, [0, -1., .15])); Y = np.cross(X, T)
        R = curve([0, .05, .20, .36, .54, .72, 1], [6, 14, 27, 26, 17, 21, 9], t)
        bone = lambda V, s=s: tail_bones(V, s)
        #        round the core, length, width, distance, turns, height and way of the last curl
        big = [(0, 1., 46, 1., .50, 22, 1), (52, .90, 40, 1., .55, 26, -1), (104, .97, 44, .96, .45, 20, 1), (158, .82, 38, 1., .60, 24, 1), (208, .94, 42, .92, .50, 20, -1), (260, .86, 40, 1., .48, 26, 1), (310, .78, 36, 1.04, .55, 28, -1)]
        mid = [(28, 1.05, 17, 1.12, .75, 26, -1), (130, .72, 15, 1.18, .80, 30, 1), (235, 1.02, 16, 1.10, .70, 24, -1), (335, .92, 15, 1.16, .85, 30, 1)]
        fine = [(80, .98, 6, 1.30, 1.0, 34, 1), (290, .84, 6, 1.34, .95, 34, -1)]
        for i, (g, far, w, r, turns, bow, way) in enumerate(big + mid + fine):
            u = t * far; at = lambda Q: np.stack([np.interp(u, t, Q[:, j]) for j in range(3)], -1)
            q = np.radians(g) * s + s * turns * 2 * np.pi * t
            d = at(X) * np.cos(q)[:, None] + at(Y) * np.sin(q)[:, None]
            c = unit(np.cross(at(T), d))
            k = smoothstep(.60, 1, t)
            P = at(core) + d * (np.interp(u, t, R) * r + bow * .55 * k ** 1.5)[:, None] + c * (way * bow * k ** 2)[:, None] + A([0, 0, 1.]) * (bow * .55 * smoothstep(.80, 1, t) ** 2)[:, None]
            under = np.sin(q[24]) < -.45 and w > 8
            tuft(h, P, w, thick=.36 if w > 8 else .5, N=d, root=.36, peak=.34, segs=30 if w > 8 else 24, round_=8 if w > 20 else 6 if w > 8 else 5, tip=(.44, .86), blush=1., bone=bone, shade=.93 if under else 1., sheen=170 if under else 0)


def tail_bones(V, s):
    side = 'L' if s > 0 else 'R'
    z = V[:, 2]
    a, b = smoothstep(1462, 1330, z), smoothstep(1330, 1170, z)
    return {'Head': 1 - a, 'Hair' + side: a * (1 - b), 'Hair' + side + '2': a * b, }


def stray(h):
    """Single hairs that leave the outline of the crown, so that it does not end like a helmet."""
    for x, y, a, z, w, off in ((9, 8, 27, 1650, 4.4, 5), (8, 44, 146, 1606, 4.6, 7), (5, 40, -118, 1568, 4.4, 8), (6, 26, -52, 1640, 4.2, 5)):
        P = h.fall((x, y), a, z - 70, a + 16 * side(a), turn=max(z - 20, 1590.), lift=0., flick=6)
        k = np.linspace(0, 1, len(P)); _, n = h.s.dome(P)
        tuft(h, P + n * lerp(-2., off, smoothstep(.15, .9, k))[:, None], w, thick=.45, root=.5, peak=.45, segs=14, round_=5, tip=(.7, 1.), blush=0., bone=lambda V: {'Head': np.ones(len(V))})


def hair(f, seed=21):
    h = Hair(f, 2, seed, volume=.92, top=13, back=13, side=4)
    crown(h); fringe(h); temples(h); tails(h); stray(h)
    return h.build()
