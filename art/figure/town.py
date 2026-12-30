"""Everybody else: seven heads, thirteen heads of hair, eighteen sets of clothes.

The game puts a person together from one of each and mixes the colours, so a few hundred different people come out of
thirty-eight small models. Heads and hair are kept in the reference head's own millimetres; every set of clothes brings the bones
of the body it was cut for and says where on it a head belongs (`seat`), hats included.
"""
import numpy as np
from PIL import Image
from . import cloth, hair, rig
from .body import Build
from .cloth import GRID as GRID_, Sheet, Top, Trousers, boots, hands, hood_down, orient
from .core import *
from .extras import HEAD, lathe, ring, scarf, specs, tube
from .face import Face
from .hair import Hair, Scalp, band, bangs, beside_face, comb, gathered, layers, level, nape, parting
from .wear import bow, cords, crew, fall, lap, legs_under, pockets, ribbed, rolled, shirt, skirt, stand, tights

BODIES = dict(w=dict(sex='w'), m=dict(sex='m', tall=1745., head=.985), gm=dict(sex='m', tall=1640., head=1.0, stoop=20., belly=10., shoulder=.97), gw=dict(sex='w', tall=1500., head=1.05, stoop=22., waist=1.12, hips=1.06, bust=.8),
              c=dict(sex='w', tall=1050., head=1.42, shoulder=.94, hips=.94, waist=1.08, bust=0., limb=1.16, legs=.84, hand=1.18, sink=36.))


# ---------------------------------------------------------------- faces
# One hand draws them all: the same outline rules, other measures. Men: a longer lower face, narrower eyes under heavier brows, a nose with a bridge.
GUY = dict(eye_h=.90, eye_w=1.08, iris=12.4, brow_z=-3.2, brow_w=1.7, brow_tilt=.10, nose=.84, nose_w=1.12, bridge=2.2, chin=2.2, chin_w=1.10, jaw=1.03, neck=1.15, lip_w=15.0, smile=.5, crease=2.6, lash=.72, spikes=0.)
HEADS = {
    'girl': dict(brow_w=.8, eye_round=.0, eye_h=1.06, brow_z=.6),
    'lady': dict(brow_w=.85, eye_h=.94, eye_w=1.15, iris=12.9, eye_tilt=2.0, brow_z=-1.0, brow_tilt=.06, chin=.8, lip_w=14.6, nose=.9),
    'guy': GUY,
    'gent': {**GUY, 'eye_h': .80, 'iris': 11.8, 'brow_w': 1.9, 'chin': 3.0, 'jaw': 1.05, 'nose': .92, 'nose_w': 1.2, 'bridge': 2.6, 'neck': 1.20, 'eye_tilt': -.6, 'smile': .3},
    'granny': dict(eye_h=.74, eye_w=1.02, iris=11.8, brow_w=.8, brow_z=1.0, age=.8, sag=1.2, lash=.6, spikes=0., lip_w=13.6, smile=1.6, nose=.95, jaw=1.03),
    'grandpa': {**GUY, 'eye_h': .66, 'eye_w': 1.0, 'iris': 11.2, 'brow_w': 2.3, 'brow_tilt': -.12, 'age': 1.0, 'sag': 1.4, 'smile': 1.2, 'nose': 1.0, 'nose_w': 1.3, 'bridge': 2.4, 'ear': 1.12, 'neck': 1.10},
    'kid': dict(brow_w=.9, eye_h=1.14, eye_w=1.14, iris=13.9, nose=.7, chin=-2.0, wide=1.02, brow_z=2.0, lip_w=12.6, lash=.85, spikes=.6)}
PAINT = {'elder': dict(age=.75, blush=.7, lip=.18, lips='#c9867c'), 'man': dict(male=.55, blush=.35, lip=.06), 'grandpa': dict(male=.7, age=1., blush=.45, lip=.05), 'child': dict(blush=1.45, lip=.10)}
PLACES = {'elder': (1024, 0, 'granny'), 'man': (1536, 0, 'gent'), 'grandpa': (1024, 512, 'grandpa'), 'child': (1536, 512, 'kid')}


def faces(path):
    """One picture with all skins: the visitor's large, the others half as big."""
    im = np.ones((1024, 2048, 3))
    im[:, :1024] = Face(fine=2, brow_w=.8).picture(1024)
    for n, (x, y, h) in PLACES.items():
        im[y:y + 512, x:x + 512] = Face(fine=1, **HEADS[h]).picture(512, **PAINT[n])
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=92, method=6)


# ---------------------------------------------------------------- hair the visitor cannot ask for
def mash(f, fine=1, seed=21, inner='hair'):
    """Men's: round and soft on top, a full fringe down to the brows, short at the neck."""
    h = Hair(f, fine, seed, volume=.62, top=11, back=12, side=1)
    h.cap(shade=.80, back=1462, side=1514)
    nape(h, 1452, 9, 7)
    p = parting(9, 3)
    layers(h, p, 78, 282, 12, 1486, 36, lift=1.2, prof=(1, -8, 0, 0), tuck=.75, step=16, curl=-5, tip=.2)
    layers(h, p, 62, 298, 13, 1522, 40, lift=4.2, prof=(4, -4, 0, 0), tuck=.35, step=18, curl=-7, tip=.1)
    for s in (1, -1):
        beside_face(h, s, ((66, 65, 1510, 22, 2.4, 5, 4), (56, 54, 1524, 18, 4.0, 6, 4)))
    q = parting(8, 7, -40, -8)
    for t, a, b, z, w, o in ((.05, 6, 0, 1562, 20, 5.0), (.25, 2, -11, 1558, 25, 6.4), (.45, -3, -21, 1561, 21, 5.0), (.65, -10, -32, 1553, 26, 6.8), (.88, -20, -46, 1546, 28, 7.6),
                             (.15, 13, 14, 1560, 22, 5.2), (.42, 19, 27, 1556, 25, 6.4), (.78, 28, 42, 1548, 28, 7.2)):
        h.front(q(t), a, z, w, off=o, sweep=b - a, turn=1630, lift=3.2, arch=.26, root=.55, peak=.45, point=.85)
    for s in (1, -1):
        h.front((s * 9 + 4, -30), s * 47, 1530, 25, off=7.4, sweep=s * 12, turn=1632, lift=3.2, arch=.24, root=.6, peak=.42, point=.9)
    return h.build()


def sides(h, z=1488., n=11):
    """Men's sides and back: short locks that lie close and point down and back."""
    p = parting(12, 3)
    nape(h, 1450, 9, 7)
    layers(h, p, 74, 286, n, z, 34, lift=.6, prof=(-3, -9, 0, 0), tuck=.82, step=14, curl=-2, tip=.2)
    layers(h, p, 66, 294, n + 1, z + 40, 36, lift=2.8, prof=(1, -5, 0, 0), tuck=.45, step=16, curl=-4, tip=.1)
    for s in (1, -1):
        beside_face(h, s, ((69, 69, 1516, 17, 1.4, 3, 2), (62, 61, 1530, 15, 2.6, 4, 2)))


def part(f, fine=1, seed=22, inner='hair'):
    """Men's: parted at the side, combed up off the forehead and over; the temples clear."""
    h = Hair(f, fine, seed, volume=.46, top=8, back=9, side=-1)
    h.cap(shade=.80, back=1462, side=1514)
    sides(h)
    for t, a, b, z, w, o in ((.0, 17, 24, 1590, 18, 7.0), (.25, 22, 38, 1580, 22, 7.6), (.6, 30, 52, 1560, 24, 6.4)):
        h.front(parting(23, 22, -36, 0)(t), a, z, w, off=o, sweep=b - a, turn=1628, lift=3.2, arch=.26, root=.55, peak=.45, point=.86)
    # The large side: every lock rises from the parting, stands over the hairline and sweeps back down to the temple.
    for t, a, b, z, w, o in ((.0, 13, -13, 1589, 22, 11.0), (.2, 8, -27, 1581, 26, 12.0), (.42, 1, -39, 1571, 26, 10.6), (.66, -9, -50, 1558, 28, 9.4), (.92, -22, -60, 1541, 28, 7.6)):
        h.front(parting(22, 20, -38, 2)(t), a, z, w, off=o, sweep=b - a, turn=1630, lift=4.6, arch=.30, root=.55, peak=.44, point=.86)
    if fine:
        h.front((20, -36), 11, 1571, 6, off=13., sweep=-17, turn=1630, lift=6.0, arch=.3, peak=.5, point=.9)
    return h.build()


def grey(f, fine=1, seed=23, inner='hair'):
    """An old man's: thin, short, combed back from a high forehead."""
    h = Hair(f, fine, seed, volume=.12, top=2, back=3, side=-3)
    h.cap(shade=.90, back=1462, side=1512, front=1636., temple=1566.)
    sides(h, 1492, 10)
    p = parting(14, 6, -46, 20)
    for i, a in enumerate(np.linspace(-58, 58, 11)):
        st = h.s.at(a, 1630 - 16 * (abs(a) / 58) ** 2)[0]
        k = A([a * .55, 62 - .3 * abs(a), 1652 - .10 * abs(a)])
        d0, d1 = unit(st - hair.C), unit(k - hair.C)
        t = np.linspace(0, 1, 22)[:, None]; g = np.arccos(np.clip(d0 @ d1, -1, 1))
        d = (np.sin((1 - t) * g) * d0 + np.sin(t * g) * d1) / np.sin(g)
        e, _ = h.s.dome(hair.C + d)
        h.ribbon(hair.C + d * (1 - e)[:, None] + d * (3 * np.sin(np.pi * np.clip(t * 1.6, 0, 1)) - 5 * (1 - smoothstep(0, .15, t))), 24, root=.5, peak=.4, point=.8, arch=.16, bone={'Head': 1.}, swing=0, lift=1.6 + (i % 2), tip=0)
    # A moustache, brushed out to both sides: it covers the upper lip and moves with the corners of the mouth.
    for s in (1, -1):
        for z0, x1, z1, w in ((1500.5, 17.5, 1487.5, 9.5), (1498, 13.5, 1484.5, 8.5)):
            t = np.linspace(0, 1, 9)
            x, z = -1.2 + x1 * t, lerp(z0, z1, t ** 1.7)
            P, N = f.on_face(np.stack([x, z], -1), 2.0)
            h.ribbon(P * [s, 1, 1], w, root=.55, peak=.35, point=.8, arch=.22, N=N * [s, 1, 1], bone={'Head': .6, 'MouthL' if s > 0 else 'MouthR': .4}, swing=0, lift=.4, tip=0, segs=8)
    return h.build()


def perm(f, fine=1, seed=24, inner='hair'):
    """An old woman's: short, waved, brushed off the face, full at the back of the head."""
    h = Hair(f, fine, seed, volume=.66, top=10, back=13, side=6)
    h.cap(shade=.84, back=1462)
    nape(h, 1446, 9, 7)
    p = parting(16, 5)
    k = dict(tuck=.55, step=12, curl=-9, tip=.0)
    layers(h, p, 82, 278, 11, 1466, 36, lift=1.0, prof=(4, -9, 0, 0), **k)
    layers(h, p, 66, 294, 12, 1500, 38, lift=3.6, prof=(8, -4, 0, 0), **k)
    layers(h, p, 74, 286, 10, 1542, 40, lift=6.4, prof=(8, 0, 0, 0), **k)
    for a, a2, z, w, l, hk, cu in ((62, 66, 1492, 28, 3.6, -7, 8), (54, 61, 1520, 24, 5.4, -8, 8)):
        for s in (1, -1):
            h.lock((s * 8, -30), s * a, z, w, a2=s * a2, turn=1600, lift=l, prof=(6, 1, 0, 0), hook=-s * hk, curl=-cu, root=.5, peak=.45, point=.85, swing=0, wave=4, phase=1.)
    for t, a, b, z, w, o in ((.0, 12, -8, 1590, 22, 9.0), (.25, 7, -24, 1580, 26, 10.6), (.5, 0, -38, 1568, 27, 9.6), (.8, -13, -52, 1548, 29, 8.4), (.1, 20, 34, 1586, 22, 8.6), (.45, 26, 50, 1566, 27, 8.4)):
        h.front(parting(17, 15, -38, 0)(t), a, z, w, off=o, sweep=b - a, turn=1630, lift=4.6, arch=.30, root=.55, peak=.45, point=.84)
    return h.build()


def chignon(f, fine=1, seed=25, inner='tips'):
    """Combed back into a low knot, the fringe swept to one side: behind a counter."""
    h = Hair(f, fine, seed, volume=.28, top=5, back=2)
    h.cap(shade=.84, back=1457, side=1520, off=4.5)
    k = A([0, 96, 1512])
    gathered(h, k, [((a, z), 1) for a, z in ((60, 1592), (80, 1566), (100, 1536), (124, 1500), (150, 1474), (-150, 1474), (-124, 1500), (-100, 1536), (-80, 1566), (-60, 1592))] + [((x, y), 1) for x, y in ((-30, -20), (-10, -30), (14, -30), (32, -20), (-16, 20), (12, 22))], 50)
    out = unit(A([0, 1., -.12])); a = A([1., 0, 0]); b = np.cross(out, a)
    for i in range(7):
        t = np.linspace(0, 1, 22)[:, None]
        g = 2 * np.pi * i / 7 + t * 3.4
        rr = 30 * np.sqrt(np.clip(1 - (1.55 * t - .62) ** 2, .02, 1))
        n = a * np.cos(g) + b * np.sin(g)
        h.ribbon(k + n * rr + out * (2 + 36 * t), 27, root=.7, peak=.4, blunt=.5, arch=.2, N=unit(n * rr / 30 + out * (1.55 * t - .62)), segs=14 if fine else None, bone={'Head': 1.}, swing=0, tip=0)
    for s in (1, -1):
        beside_face(h, s, ((58, 55, 1478, 15, 2.8, 9, 5), (52, 49, 1500, 8, 4.4, 8, 4)))
    q = parting(17, 16, -40, -8)
    for t, a, b, z, w, o in ((.1, 13, -6, 1570, 20, 5.6), (.3, 9, -20, 1562, 24, 7.0), (.5, 3, -33, 1554, 24, 6.2), (.75, -7, -45, 1537, 27, 7.4), (.95, -20, -54, 1514, 27, 7.8), (.1, 21, 30, 1572, 18, 5.4), (.4, 25, 42, 1552, 23, 6.8), (.75, 32, 52, 1526, 24, 7.4)):
        h.front(q(t), a, z, w, off=o, sweep=b - a, turn=1628, lift=3.0, arch=.24, root=.58, peak=.40, point=.86)
    nape(h)
    return h.build()


def mop(f, fine=1, seed=26, inner='hair'):
    """A child's: a round bowl that has been slept on."""
    h = Hair(f, fine, seed, volume=.70, top=9, back=12, side=3)
    h.cap(shade=.80, back=1462)
    nape(h, 1448, 9, 6)
    p = parting(6, 3)
    layers(h, p, 84, 276, 11, 1472, 38, lift=1.0, prof=(3, -6, 0, 0), tuck=.45, step=14, curl=-8, tip=.2)
    layers(h, p, 64, 296, 12, 1500, 40, lift=3.6, prof=(6, -2, 0, 0), tuck=.25, step=18, curl=-7, tip=.1)
    for s in (1, -1):
        beside_face(h, s, ((62, 60, 1492, 26, 3.0, 8, 6), (53, 51, 1510, 18, 4.6, 9, 5)))
    bangs(h, 1560, 5, 7, 44)
    h.lock((3, 26), 170, 1640, 12, turn=1652, lift=9, flick=16, hook=12, root=.7, peak=.4, point=.9, swing=0)
    return h.build()


HAIRS = dict(natural=hair.natural, blunt=hair.blunt, short=hair.short, long=hair.long, pony=hair.pony, chignon=chignon, mash=mash, part=part, grey=grey, perm=perm, mop=mop)


# ---------------------------------------------------------------- hats: made on the reference head, their crown is what presses the hair (`hat` in web/figure.js)
def crown(face, low, high, off, zone, kind, n=48, bag=(), top=1690., shade=1., lean=.17, middle=(0, 12)):
    """A cap that follows the head: from the lower edge (height in front; it sinks behind by `lean`) up over the skull. `off`: distance from the scalp
    from below upwards, `bag`: [(share of the way up, extra)]."""
    s = Scalp(face, .30, top=4, back=5)
    a = np.linspace(-180, 180, n, endpoint=False)
    y = -np.cos(np.radians(a))
    rows = []
    m = 14
    for i in range(m):
        t = i / (m - 1)
        z = lerp(low, high, t) - lean * 88 * (1 + y) * (1 - .5 * t)
        P = s.at(a, z, float(np.interp(t, *zip(*off))))
        R = unit((P - [*middle, 0]) * [1, 1, 0])
        rows.append(P + R * float(np.interp(t, *zip(*bag)) if bag else 0))
    B = rows[-1]
    c = A([*middle, top])
    for t in np.linspace(0, 1, 8)[1:]:
        P = lerp(B, c, t)
        P[:, 2] = lerp(B[:, 2], c[2], np.sin(t * np.pi / 2))
        rows.append(P)
    inside = [rows[0] + unit((A([*middle, 0]) - rows[0]) * [1, 1, 0]) * q + [0, 0, dz] for q, dz in ((7, 12), (5, 3))]
    G = np.concatenate([np.stack(inside), np.stack(rows)])
    sh = np.r_[.35, .5, np.ones(len(rows)) * shade]
    q = Sheet(G, zone, kind, sh[:, None], True, HEAD, .9, least=8)
    return q, rows


def peak(face, z=1604., out=46., wide=62., drop=20., zone='accent', kind='wool', thick=3.):
    """The brim in front."""
    X, Y = np.meshgrid(np.linspace(-1, 1, 17), np.linspace(0, 1, 9))
    s = Scalp(face, .30, top=4, back=5)
    base = s.at(X[0] * wide, z - 4 * X[0] ** 2, 3.)
    d = unit(np.stack([X * .42, -np.ones(X.shape), 0 * X], -1))
    P = base[None] + d * (out * Y * np.clip(1 - X ** 2, 0, 1) ** .8)[..., None]
    P[..., 2] -= drop * Y ** 1.3 * np.clip(1 - X ** 2, 0, 1) ** .7 - 1.5
    out_ = []
    for dz, sh in ((thick, lerp(.8, 1., Y)), (0, .42 + 0 * Y)):
        q = Sheet(P + [0, 0, dz], zone, kind, sh, False, HEAD, .9, least=4)
        if dz:
            q.borders += [('b', 5, 1.6, .4, 1), ('lr', 5, 1.6, .4, 1)]
        out_.append(orient(q, np.broadcast_to(A([0, 0, 1. if dz else -1.]), P.shape)))
    return out_


def uniform_cap(face):
    """The peaked cap of the railway: a band, a wide plate leaning back, a shining peak, a badge."""
    c, rows = crown(face, 1601, 1640, [(0, 4), (1, 4)], 'top', 'twill', bag=[(0, 0), (.50, 1), (.76, 17), (1, 19)], top=1686, lean=.15)
    c.zones = [(0, 9, 'trim', 'twill')]
    c.marks += [([(0, 9.4), (c.nc, 9.4)], 2.0, .8, 2), ([(0, 2.6), (c.nc, 2.6)], 1.6, .6, 1)]
    P = peak(face, 1602, 44, 58, 24, 'trim', 'leather')
    b = lathe(rows[6][24 if len(rows[6]) == 48 else 0] * [0, 1, 1] + [0, -4, 6], (0, -1, .15), [(0.01, 3), (5, 2.6), (8, 1.4), (9, 0)], 'metal', 'metal', 16)
    return [c, *P, b]


def flat_cap(face):
    """A soft wool cap, its bag drawn down to the peak."""
    c, rows = crown(face, 1600, 1640, [(0, 3), (1, 5)], 'accent', 'wool', bag=[(0, 0), (.3, 9), (.7, 15), (1, 10)], top=1684, lean=.16)
    for k in range(8):
        c.marks.append(([(k * 6, 9 + j) for j in range(12)], 1.6, .45, 1))
    b = tube([rows[-1].mean(0) + [0, 0, -2], rows[-1].mean(0) + [0, 0, 3.5]], [7, 5.5], 'accent', 'wool', 10, HEAD, up=(0, 1, 0), least=4)
    return [c, b, *peak(face, 1603, 36, 52, 15, 'accent', 'wool', 4)]


def ball_cap(face):
    c, rows = crown(face, 1602, 1648, [(0, 3), (1, 7)], 'accent', 'twill', top=1696, lean=.10)
    for k in range(6):
        c.marks.append(([(k * 8 + 4, 3 + j) for j in range(18)], 1.6, .5, 1))
    c.marks.append(([(0, 4.5), (c.nc, 4.5)], 1.4, .35, 1))
    b = tube([rows[-1].mean(0) + [0, 0, -2], rows[-1].mean(0) + [0, 0, 3.]], [6, 4.5], 'accent', 'twill', 10, HEAD, up=(0, 1, 0), least=4)
    return [c, b, *peak(face, 1604, 56, 50, 18, 'accent', 'twill', 3)]


def beanie(face, ball=True):
    """Knitted, turned up once, a ball of wool on top."""
    c, rows = crown(face, 1594, 1650, [(0, 6), (1, 9)], 'accent', 'knit', bag=[(0, 5), (.40, 6), (.46, 0), (1, 2)], top=1706, lean=.20)
    c.zones = [(0, 8, 'accent', 'rib')]
    c.marks.append(([(0, 8), (c.nc, 8)], 2.2, .7, 1))
    out = [c]
    if ball:
        o = rows[-1].mean(0) + [0, 0, 14]
        prof = [(.01, -21), (8, -19.5), (15, -15), (19.5, -8), (21.5, 1), (20, 10), (15, 16.5), (8, 20), (.01, 21.5)]
        out.append(lathe(o, (0, .1, 1), prof, 'white', 'fleece', 24, shade=[.5, .6, .7, .85, .95, 1, 1, 1, 1], least=2))
    return out


HATS = dict(uniform=uniform_cap, flat=flat_cap, ball=ball_cap, beanie=beanie, specs=specs)


# ---------------------------------------------------------------- clothes
def below(sheets, z, k=1.):
    """Trousers under something longer: what lies above `z` is left out."""
    for s in sheets:
        s.mask[:np.argmax(s.P[..., 2].mean(1) < z * k)] = False
    return sheets


def tucked(c, t, z=1034.):
    """A shirt inside its trousers: nothing of it below the waistband."""
    c.trunk.mask[int(np.argmax(c.trunk.P[..., 2].mean(1) < z * c.b.k)):] = False
    for s in c.sheets:
        if s is not c.trunk and s.nc == c.trunk.nc and s.P[..., 2].max() < z * c.b.k:
            s.mask[:] = False
    return c


def forearms(b, start):
    """Bare arms below a short or rolled sleeve, from `start` (1 = the elbow) to the hand."""
    out = []
    t = np.linspace(start, 1.965, 17)
    a = 2 * np.pi * np.arange(24) / 24
    q = lambda j: np.where(t < 1, np.interp(t, *zip(*[(x[0], x[j]) for x in b.arm_t['up']])), np.interp(t - 1, *zip(*[(x[0], x[j]) for x in b.arm_t['fore']])))
    for n, s in (('Left', 1), ('Right', -1)):
        R = rot('y', s * b.m['arm'])
        ax, up = R @ A([s, 0, 0.]), R @ A([0, 0, 1.])
        c = b.J['UpperArm'] * [s, 1, 1] + ax * (np.minimum(t, 1) * b.m['upper'] + np.maximum(t - 1, 0) * b.m['fore'])[:, None]
        G = c[:, None] + (np.sin(a) * q(1)[:, None])[..., None] * A([0, -1., 0]) + (np.cos(a) * q(2)[:, None])[..., None] * up
        low = np.repeat(smoothstep(.84, 1.16, t)[:, None], 24, 1)
        out.append(orient(Sheet(G, 'skin', 'skin', np.repeat(lerp(.55, 1, smoothstep(start + .05, start + .25, t))[:, None], 24, 1), True, {n + 'UpperArm': 1 - low, n + 'LowerArm': low}, 0., least=4), unit(G - c[:, None])))
    return out


def tie(t, z0=1360., z1=1085., w=26., lift=5.):
    """A necktie: the knot and the blade."""
    p = t.patch(-w * .5, w * .5, z0 - 26, z1, lift=lift, zone='accent', kind='nylon', n=(12, 4), shape=lambda X, Y, u, z: (u * lerp(.62, 1.3, Y), z + 18 * np.abs(2 * X - 1) * smoothstep(.86, 1, Y)))
    p.borders += [('lr', 1.2, 2.0, .6, 1)]
    t.patch(-12, 12, z0, z0 - 28, lift=lift + 4, zone='accent', kind='nylon', n=(4, 4), shape=lambda X, Y, u, z: (u * lerp(1.0, .7, Y), z))


def muffler(b, long=True, zone=None):
    """The scarf of extras.py, without the fringe that nobody sees from across the street."""
    s = scarf(b)
    s = s[:3] + s[-1:] if long else s[:2]
    return s


def strap(t, side, zone, kind, wide=34., lift=6.):
    """From the chest over the shoulder down to the bag: it lies on whatever the garment `t` is there. In planes across the shoulder a ray turns
    round a point inside and stops at the outermost cloth."""
    k = t.b.k
    tri, pts, wts = [], [], []
    for s in t.sheets:
        F = s.faces(np.arange(s.nr), np.r_[np.arange(s.nc), s.nc] if s.wrap else np.arange(s.nc))
        P = np.concatenate([s.P, s.P[:, :1]], 1) if s.wrap else s.P
        tri.append(P.reshape(-1, 3)[F]); pts.append(s.P[::2, ::2].reshape(-1, 3)); wts += [{n: float(w[i, j]) for n, w in s.W.items()} for i in range(0, s.nr, 2) for j in range(0, s.nc, 2)]
    tri, pts = np.concatenate(tri), np.concatenate(pts)
    a = np.radians(np.linspace(-66, 246, 44))                             # 0 straight ahead, 90 up, 180 behind
    ax, ay, az = t.b.J['UpperArm']
    o = A([ay - 20 * k, az - 52 * k])
    x0 = side * ax * np.interp(np.degrees(a), [-66, -40, 10, 60, 100, 180, 246], [1.0, .88, .81, .84, .81, .65, .67])
    X = np.linspace(-.5, .5, 5)
    G = np.zeros((len(a), 5, 3))
    for j, u in enumerate(X):
        for i in range(len(a)):
            x = x0[i] + u * wide * k
            near = tri[(tri[..., 0].min(1) <= x) & (tri[..., 0].max(1) >= x)]
            d = A([-np.cos(a[i]), np.sin(a[i])])
            best = 0.
            for m, n in ((0, 1), (1, 2), (2, 0)):                         # every triangle cut by the plane is a segment between two of its edges
                q0, q1 = near[:, m], near[:, n]
                f = np.divide(x - q0[:, 0], q1[:, 0] - q0[:, 0], out=np.full(len(q0), np.nan), where=np.abs(q1[:, 0] - q0[:, 0]) > 1e-9)
                c = (q0 + f[:, None] * (q1 - q0))[(f >= 0) & (f <= 1)][:, 1:] - o
                side_ = np.abs(c[:, 0] * d[1] - c[:, 1] * d[0])
                along = c @ d
                ok = (side_ < 9 * k) & (along > 0)
                best = max(best, float(along[ok].max(initial=0.)))
            G[i, j] = [x, *(o + d * best)]
    r = np.linalg.norm(G[..., 1:] - o, axis=-1)
    from scipy.ndimage import gaussian_filter
    r = np.maximum(gaussian_filter(r, (1.6, 1.)), r - 3 * k) + lift * k * A([.35, 1, 1, 1, .35]) * np.interp(np.arange(len(a)), [0, 3], [-1.2, 1])[:, None]
    G[..., 1:] = o + np.stack([-np.cos(a), np.sin(a)], -1)[:, None] * r[..., None]
    W = {}
    for i in range(len(a)):
        for j in range(5):
            for n, w in wts[int(np.argmin(((pts - G[i, j]) ** 2).sum(-1)))].items():
                W.setdefault(n, np.zeros(G.shape[:2]))[i, j] = w
    N = np.stack([0 * r, -np.cos(a)[:, None] + 0 * r, np.sin(a)[:, None] + 0 * r], -1)
    q = Sheet(G, zone, kind, np.broadcast_to(A([.7, 1, 1, 1, .7]), r.shape), False, W, .9, least=2)
    q.borders += [('lr', 1.4, 2.0, .5, 1)]
    return orient(q, N)


def backpack(t, zone='bag', kind='nylon'):
    """Two straps over the shoulders of the garment `t` and a rounded bag between the shoulder blades."""
    k = t.b.k
    a = 2 * np.pi * np.arange(40) / 40
    rows, sh = [], []
    high = t.b.J['UpperArm'][2] / k - 1342                                # a child's shoulders sit lower than its size says
    y0 = float(t.P[np.argmin(np.abs(t.P[..., 2].mean(1) - (1200 + high) * k)), :, 1].max()) / k - 6
    e = lambda q, p: np.sign(q) * np.abs(q) ** p
    for d, g, s in ((0, .90, .5), (4, .98, .75), (24, 1.0, 1), (62, .98, 1), (88, .92, 1), (102, .78, .97), (108, .5, .95), (110, .05, .95)):
        x, z = e(np.cos(a), .55) * 128 * g, e(np.sin(a), .55) * 172 * g
        rows.append(np.stack([x, y0 + d - 14 * np.maximum(z / 172, 0) ** 2 * (d / 100), 1178 + high + z], -1)); sh.append(s)
    q = Sheet(A(rows) * k, zone, kind, A(sh)[:, None], True, {'Chest': 1.}, .9, least=4)
    q.marks.append(([(0, 3.2), (40, 3.2)], 2.0, .5, 1))
    pocket = [np.stack([e(np.cos(a), .5) * 92 * g, 0 * a + y0 + d, 1100 + high + e(np.sin(a), .5) * 66 * g], -1) for d, g in ((90, 1.0), (116, .96), (124, .8), (126, .05))]
    straps = [strap(t, s, zone, kind) for s in (1, -1)]
    return [q, *straps, Sheet(A(pocket) * k, 'accent', kind, 1., True, {'Chest': 1.}, .9, least=4)]


def coat_man(b):
    """A chesterfield to the knee, open over a jacket and tie; pressed trousers, black shoes, a scarf left hanging."""
    k = shirt(b, 'inner', 'cotton', 1120, only=.12, neck=.32)
    fall(k, 28, 46, 'inner', 'cotton', point=20, neck=.35, out=1.2, close=12.)
    tie(k)
    c = Top(b, 'top', 'wool', 560, ease=((0, 9), (1.6, 9), (3, 13), (5, 16), (7, 17), (8.5, 20), (10, 22)), neck=.66, flare=.08, waves=(4, 7., .3), loose=.9, waist=.25, skirt=.7, seed=102, legs=.6,
            open_=((0, 60), (.9, 50), (2.2, 40), (4.6, 26), (6.2, 4), (7.0, .5), (16, .5)), sleeve=((0, 11), (1, 12), (1.95, 13)), thick=4.)
    c.lapels(1110, 1352, 78)
    fall(c, 32, 58, point=22)
    lap(c, x=36, top=1116, bottom=563, sway=8)
    for z in (1090, 1000, 910):
        c.button(18, z, 10, 7, 'trim', 'leather')
    pockets(c, 80, 172, 930, 885, slope=6)
    c.patch(58, 112, 1236, 1216, lift=4, n=(4, 4), shape=lambda X, Y, u, z: (u, z + 7 * X))
    t = Trousers(b, 'low', 'wool', ease=((0, 3), (.5, 5), (1, 9), (1.6, 11), (2, 12)), loose=.7, stack=.5, hem_z=74., crease=5.)
    return k.sheets + c.sheets + below(t.sheets, 740, b.k) + boots(b, 6., heel=22, slim=.6)


def parka_man(b):
    """A short padded jacket with a hood over a sweater, jeans, light running shoes, a pack on the back."""
    k = shirt(b, 'inner', 'knit', 1180, only=.13, neck=.42)
    crew(k, 'inner', 22)
    c = Top(b, 'top', 'nylon', 850, ease=((0, 13), (2, 15), (4, 25), (7, 38), (9, 30), (10, 16)), neck=.56, quilt=(96., 11.), loose=.8, seed=112, open_=((0, 30), (1.6, 34), (3.6, 20), (5.0, 1), (16, 1)),
            sleeve=((0, 17), (.5, 19), (1, 20), (1.7, 20), (1.95, 10)), thick=7.)
    z = c.P[..., 2].mean(1) / b.k
    for h in np.arange(850 + 96, 1290, 96):
        r = float(np.interp(-h, -z, np.arange(len(z)))); c.trunk.marks.append(([(0, r), (c.trunk.nc, r)], 2.4, .55, 1))
    ribbed(c, 40, .12, 'trim')
    hood_down(c, 'top', 'nylon', 'trim', 1.0)
    c.line([(0, 1190), (0, 1020), (0, 853)], width=11, lift=10, zone='trim', kind='nylon', shade=.9, tube=True, n=24)
    for s in (1, -1):
        c.line([(s * 86, 990), (s * 116, 915)], width=8, lift=9, zone='trim', kind='nylon', shade=1., tube=True, n=8)
    t = Trousers(b, 'low', 'denim', ease=((0, 5), (.5, 7), (1, 10), (1.6, 9), (2, 8)), loose=1., stack=1.0, hem_z=86.)
    pack = backpack(c)
    return pack + k.sheets + c.sheets + below(t.sheets, 960, b.k) + boots(b, 22., heel=20, chunky=1.6, laces=True, lace_zone='white', slim=1.0)


def grandpa(b):
    """A hand-knitted cardigan with leather buttons, a checked shirt, corduroys, rubber snow boots, a flat cap."""
    k = shirt(b, 'inner', 'check', 1130, only=.14, neck=.32)
    fall(k, 24, 46, 'inner', 'check', point=18, neck=.35, out=1.2, close=12.)
    c = Top(b, 'top', 'aran', 855, ease=((0, 9), (2, 11), (4, 18), (7, 26), (9, 20), (10, 14)), neck=.72, vee=1.2, loose=1.1, seed=121, open_=((0, 26), (2.4, 28), (4.4, 1), (16, 1)), sleeve=((0, 13), (.6, 16), (1, 17), (1.6, 19), (1.95, 8)), cuff=1.2, thick=6.)
    ribbed(c, 50, .16)
    lap(c, x=17, top=1212, bottom=858, sway=0)
    for z in (1180, 1095, 1010, 925):
        c.button(7, z, 11, 9, 'trim', 'leather')
    pockets(c, 60, 142, 990, 900, slope=0, lift=6)
    t = Trousers(b, 'low', 'cord', ease=((0, 5), (.5, 9), (1, 14), (1.6, 16), (2, 12)), loose=1.1, stack=1.0, hem_z=140.)
    return k.sheets + c.sheets + below(t.sheets, 960, b.k) + boots(b, 110., heel=14, chunky=1.6, slim=1.5, cuff=('trim', 'fleece'))


def staff(b):
    """The railway's winter coat: two rows of buttons, piped collar and cuffs, a belt at the back; gloves of white cotton."""
    k = shirt(b, 'inner', 'cotton', 1240, only=.11, neck=.32)
    fall(k, 26, 40, 'inner', 'cotton', point=16, neck=.35, out=1.1, close=12.)
    tie(k, 1360, 1180)
    c = Top(b, 'top', 'wool', 610, ease=((0, 9), (1.6, 9), (3, 12), (5, 14), (7, 12), (8.5, 17), (10, 20)), neck=.62, flare=.10, waves=(4, 7., .1), loose=.75, waist=.5, skirt=.7, seed=131, legs=.6,
            open_=((0, 58), (.9, 46), (2.0, 34), (3.6, 14), (4.6, .5), (16, .5)), sleeve=((0, 10), (1, 11), (1.95, 13)), thick=4.)
    c.lapels(1185, 1352, 76, piping=3.)
    fall(c, 32, 54, point=20, piping=3.)
    lap(c, x=64, top=1192, bottom=613, sway=6)
    for z in (1165, 1090, 1015, 940):
        for s in (1, -1):
            c.button(s * 46, z, 9.5, 10 if s > 0 else 6, 'metal', 'metal')
    pockets(c, 86, 176, 915, 868, slope=4)
    for q in 'LR':
        c.band(q, 1.78, 8, lift=2.5, zone='metal', kind='nylon'); c.band(q, 1.70, 5, lift=2.5, zone='metal', kind='nylon')
    c.patch(-150, -96, 1240, 1222, lift=5, zone='metal', kind='metal', n=(4, 4))
    t = Trousers(b, 'low', 'twill', ease=((0, 3), (.5, 5), (1, 9), (1.6, 11), (2, 11)), loose=.6, stack=.4, hem_z=74., crease=5.)
    return k.sheets + c.sheets + below(t.sheets, 790, b.k) + boots(b, 6., heel=22, slim=.6)


def keeper(b, z='inner'):
    """Sleeves rolled to the elbow, a long apron of waxed cotton with a pocket and leather straps, dark trousers."""
    c = Top(b, z, 'cotton', 905, ease=((0, 8), (2, 10), (4, 15), (7, 18), (9, 16), (10, 12)), neck=.50, loose=1.0, seed=141, waist=.35, sleeve=((0, 14), (.5, 17), (1, 18), (1.16, 20), (1.24, 14)), sleeve_end=1.26, cuff=1.0, thick=3.)
    fall(c, 28, 50, point=20, neck=.4, wrap=False, out=1.1, close=10.)
    c.line([(0, 1345), (0, 1200), (0, 1080)], width=18, lift=2., zone=z, kind='cotton', shade=.95, tube=True, n=16)
    a = Top(b, 'accent', 'denim', 500, ease=((0, 12), (3, 16), (4, 20), (7, 23), (8.5, 26), (10, 28)), taper=.02, sleeves=False, neck=.6, flare=.05, waves=(3, 6., .2), loose=.7, seed=142, high=1060, legs=.75, waist=.5)
    # The skirt of the apron goes two thirds round; behind, the trousers show.
    m = np.abs(((a.uc + .5) % 1) - .5) < .335
    a.trunk.mask &= m[None]
    for s in a.sheets[1:]:
        if s.nc == a.trunk.nc:
            s.mask &= m[None]
    a.patch(-104, 104, 1262, 1040, lift=6, n=(12, 12), shape=lambda X, Y, u, q: (u * lerp(.72, 1.25, Y ** 1.4), q))
    a.patch(-74, 74, 985, 850, lift=6, n=(8, 8))
    a.line([(0, 984), (0, 852)], width=2.4, lift=8, zone='ink', kind='line', shade=.5)
    for s in (1, -1):
        a.line([(s * 74, 1262), (s * 72, 1320), (s * 62, 1378)], width=16, lift=5, zone='trim', kind='leather', shade=1., tube=True, n=10)
    a.belt(1052, 22, lift=4, zone='accent', kind='denim')
    a.patch(-16, 16, 1050, 1000, lift=9, zone='accent', kind='denim', n=(6, 4), shape=lambda X, Y, u, q: (u * lerp(.6, 1.1, Y), q))
    t = Trousers(b, 'low', 'twill', ease=((0, 4), (.5, 6), (1, 10), (1.6, 11), (2, 10)), loose=.8, stack=.7, hem_z=78., top=1062.)
    tucked(c, t)
    return forearms(b, 1.0) + c.sheets + a.sheets + t.sheets + boots(b, 16., heel=20, chunky=1.4, laces=True, lace_zone='white', slim=.8)


def campus(b):
    """A cropped duffle jacket, a long pleated skirt, thick socks and laced boots, a rucksack."""
    k = shirt(b, 'accent', 'knit', 1220, neck=.4)
    rolled(k, 'accent', 46)
    c = Top(b, 'top', 'wool', 800, ease=((0, 9), (1.6, 9), (3, 14), (5, 20), (7, 30), (10, 30)), neck=.58, flare=.06, waves=(4, 6., .3), loose=1.1, seed=151, open_=((0, 30), (1.0, 20), (2.4, .5), (16, .5)), sleeve=((0, 13), (1, 15), (1.95, 18)), thick=5.)
    hood_down(c, 'top', 'wool', 'low', 1.0)
    lap(c, x=34, top=1330, bottom=803, sway=4, lift=5.5)
    for z in (1258, 1150, 1042, 934):
        c.line([(-28, z + 1), (6, z + 5), (56, z + 1)], width=6.5, lift=11, zone='trim', kind='leather', shade=1., tube=True, n=8)
        c.line([(-16, z - 2), (6, z), (28, z + 2)], width=13, lift=19, zone='trim', kind='leather', shade=1., tube=True, n=8)
    pockets(c, 66, 172, 945, 850, slope=5, lift=7)
    s = skirt(b, 300, 'low', 'check', pleats=(22, 15.), flare=.22, band=None, top=900)
    pack = backpack(c)
    return k.sheets + c.sheets + s.sheets + tights(b, 'trim', 420) + boots(b, 100., heel=26, laces=True, lace_zone='accent', slim=.9) + pack


def shopper(b):
    """A wrapped coat with a wide shawl collar, tied; wide trousers, pointed boots."""
    k = shirt(b, 'accent', 'knit', 1200)
    rolled(k, 'accent', 48, out=7)
    c = Top(b, 'top', 'wool', 400, ease=((0, 11), (1.6, 11), (3, 17), (5, 20), (7, 15), (8.5, 22), (10, 28)), neck=.62, flare=.12, waves=(4, 14., .2), loose=1.1, waist=.9, skirt=1.1, seed=161, legs=.7, drop=0.,
            open_=((0, 56), (.9, 46), (2.2, 40), (4.2, 26), (5.8, 4), (6.4, .5), (16, .5)), sleeve=((0, 15), (1, 17), (1.95, 20)), thick=5.)
    c.lapels(1130, 1352, 88)
    fall(c, 40, 66, point=24)
    lap(c, x=70, top=1150, bottom=404, sway=26)
    c.belt(1066, 44, lift=8, zone='top', kind='wool')
    for x, z1, tl in ((34, 900, .1), (58, 930, .3)):
        c.line([(30, 1062), (x + 4, 985), (x, z1)], width=30, lift=9, zone='top', kind='wool', shade=.95, tube=True, n=12)
    c.patch(14, 50, 1084, 1046, lift=16, zone='top', kind='wool', n=(4, 4))
    pockets(c, 98, 142, 975, 860, slope=-26)
    t = Trousers(b, 'low', 'wool', ease=((0, 4), (.5, 10), (1, 24), (1.6, 34), (2, 42)), loose=.9, stack=.4, hem_z=70., crease=4.)
    return k.sheets + c.sheets + below(t.sheets, 560, b.k) + boots(b, 60., heel=40, slim=.6)


def clerk(b):
    """A counter's suit: collarless jacket, a silk scarf knotted at the throat, a straight skirt below the knee, court shoes."""
    k = shirt(b, 'inner', 'cotton', 1165, only=.12, neck=.36)
    crew(k, 'inner', 18, 'cotton')
    bow(k, 0, 1352, 40, 24, 'accent', tails=62, lift=10)
    c = Top(b, 'top', 'wool', 860, ease=((0, 7), (1.6, 7), (3, 10), (5, 11), (7, 9), (8.5, 15), (10, 14)), neck=.70, vee=.5, flare=.10, loose=.8, waist=.6, seed=171, open_=((0, 30), (2.2, 28), (4.6, 14), (6.0, 2), (7.0, .5), (8.6, 4), (10, 18), (12, 30)), sleeve=((0, 9), (1, 9), (1.95, 11)), thick=3.5)
    c.piping(3.)
    for z in (1150, 1100, 1050):
        c.button(6, z, 8, 6, 'metal', 'metal')
    c.patch(56, 108, 1222, 1204, lift=4, zone='trim', n=(4, 4))
    c.patch(60, 100, 1250, 1234, lift=5, zone='metal', kind='metal', n=(4, 4))
    pockets(c, 72, 156, 960, 930, slope=2)
    s = skirt(b, 430, 'low', 'wool', flare=.02, waves=(3, 4., .2), top=960, band=None, legs=.8)
    return k.sheets + c.sheets + s.sheets + tights(b, 'skin', 520) + boots(b, 2., heel=44, slim=.35)


def grandma(b):
    """A quilted waistcoat over a cardigan, a long tweed skirt, boots with a zip, a shawl."""
    k = Top(b, 'top', 'knit', 850, ease=((0, 7), (2, 9), (4, 15), (7, 20), (9, 18), (10, 12)), neck=.45, loose=1.1, seed=181, sleeve=((0, 12), (.6, 16), (1, 17), (1.6, 19), (1.95, 8)), cuff=1.1, thick=5.)
    ribbed(k, 44, .14)
    c = Top(b, 'accent', 'down', 800, ease=((0, 13), (2, 15), (4, 25), (7, 30), (10, 26)), neck=.55, vee=.6, quilt=(62., 9.), loose=.4, seed=182, sleeves=False, open_=((0, 22), (3, 18), (5, 2), (16, 2)), thick=8.)
    z = c.P[..., 2].mean(1) / b.k
    for h in np.arange(800 + 62, 1290, 62):
        r = float(np.interp(-h, -z, np.arange(len(z)))); c.trunk.marks.append(([(0, r), (c.trunk.nc, r)], 2.0, .5, 1))
    c.piping(5.)
    for zz in (1160, 1070, 980, 890):
        c.button(4, zz, 9, 8, 'trim', 'leather')
    pockets(c, 60, 140, 965, 880, slope=0, lift=6)
    s = skirt(b, 250, 'low', 'check', flare=.12, waves=(6, 16., .2), top=900, band=None, legs=.7)
    return k.sheets + c.sheets + s.sheets + tights(b, 'trim', 380) + boots(b, 90., heel=14, chunky=1.3, slim=1.2, cuff=('white', 'fleece')) + muffler(b, False)


def neighbour(b):
    """A thick patterned sweater, a long scarf, jeans turned up, snow boots."""
    c = Top(b, 'top', 'aran', 830, ease=((0, 10), (2, 12), (4, 19), (7, 36), (9, 28), (10, 18)), neck=.45, loose=1.2, seed=191, sleeve=((0, 15), (.6, 20), (1, 21), (1.6, 26), (1.95, 9)), cuff=1.2, thick=6., sleeve_end=2.04)
    ribbed(c, 50, .18)
    crew(c, None, 24)
    t = Trousers(b, 'low', 'denim', ease=((0, 6), (.5, 9), (1, 15), (1.6, 17), (2, 17)), loose=1., stack=.3, hem_z=205.)
    for s in t.sheets:
        s.zones = [(s.nr - GRID_ - 3, s.nr, 'white', 'denim')]
    return c.sheets + below(t.sheets, 930, b.k) + boots(b, 130., heel=16, chunky=1.6, slim=1.4, laces=True, lace_zone='accent', cuff=('white', 'fleece')) + muffler(b)


def kid(b):
    """A padded jacket too large by one winter, thick trousers, snow boots, a pack, mittens."""
    c = Top(b, 'top', 'nylon', 800, ease=((0, 15), (2, 18), (4, 34), (7, 52), (9, 44), (10, 28)), neck=.46, quilt=(104., 14.), loose=.6, seed=201, sleeve=((0, 20), (.5, 25), (1, 27), (1.7, 28), (1.95, 13)), thick=8.)
    z = c.P[..., 2].mean(1) / b.k
    for h in np.arange(800 + 104, 1290, 104):
        r = float(np.interp(-h, -z, np.arange(len(z)))); c.trunk.marks.append(([(0, r), (c.trunk.nc, r)], 2.6, .55, 1))
    ribbed(c, 0, .12, 'trim')
    stand(c, 'top', 'nylon', 50, 10, 10)
    hood_down(c, 'top', 'nylon', 'accent', 1.0)
    c.line([(0, 1360), (0, 1100), (0, 803)], width=16, lift=13, zone='accent', kind='nylon', shade=.95, tube=True, n=24)
    for s in (1, -1):
        c.patch(s * 66, s * 160, 965, 868, lift=8, zone='accent', kind='nylon', n=(4, 6), shape=lambda X, Y, u, q: (u, q - 12 * X * (1 - Y)))
    t = Trousers(b, 'low', 'nylon', ease=((0, 10), (.5, 16), (1, 24), (1.6, 26), (2, 18)), loose=1.1, stack=1.0, hem_z=190.)
    pack = backpack(c)
    return pack + c.sheets + below(t.sheets, 930, b.k) + boots(b, 120., heel=10, chunky=1.8, slim=1.8, cuff=('accent', 'nylon'))


def rider(b):
    """The couriers of 2091: a hard-wearing blouson whose seams give light, a box on the back, trousers with a knee."""
    c = Top(b, 'top', 'nylon', 900, ease=((0, 9), (2, 11), (4, 18), (7, 26), (8.4, 22), (10, 12)), neck=.42, loose=1.0, seed=211, sleeve=((0, 14), (.5, 16), (1, 17), (1.7, 18), (1.95, 7)), cuff=1.0, thick=4.)
    ribbed(c, 40, .12, 'trim')
    stand(c, 'trim', 'nylon', 62, 7, 6)
    c.line([(6, 1360), (10, 1200), (8, 905)], width=6, lift=4, zone='metal', kind='metal', shade=1., tube=True, n=20)
    c.patch(-150, 150, 1330, 1236, lift=4, zone='trim', n=(8, 16), shape=lambda X, Y, u, z: (u, z - 16 * np.abs(2 * X - 1) * Y))
    for s in (1, -1):
        c.line([(s * 20, 1232), (s * 86, 1222), (s * 150, 1214)], width=5, lift=6, zone='glow', kind='nylon', shade=1., tube=True, n=12, edge=0.)
        c.patch(s * 44, s * 122, 1180, 1080, lift=8, n=(6, 6)); c.patch(s * 42, s * 124, 1188, 1160, lift=12, n=(4, 6))
    for q in 'LR':
        c.band(q, .60, 7, lift=3.5, zone='glow', kind='nylon'); c.band(q, .72, 34, lift=3, zone='trim', kind='nylon'); c.band(q, 1.86, 20, lift=4, zone='trim', kind='leather')
    t = Trousers(b, 'low', 'twill', ease=((0, 7), (.3, 11), (1, 17), (1.6, 18), (1.92, 14), (2, 8)), loose=1.2, stack=1.2, hem_z=150.)
    t.side_line(.25, 6., 'glow', 'nylon', 1., r0=26, lift=2.)
    pack = backpack(c)
    return pack + c.sheets + below(t.sheets, 1000, b.k) + boots(b, 90., heel=18, chunky=1.8, laces=True, lace_zone='trim', slim=1.3)


def summer_man(b):
    """A short-sleeved shirt and tie, light trousers, a jacket left at the office."""
    c = Top(b, 'inner', 'cotton', 905, ease=((0, 7), (2, 9), (4, 14), (7, 17), (9, 14), (10, 10)), neck=.45, loose=.9, waist=.4, seed=221, sleeve=((0, 13), (.5, 17), (.80, 21)), sleeve_end=.80, cuff=.6, thick=2.5)
    fall(c, 28, 50, point=20, neck=.38, wrap=False, out=1.1, close=10.)
    tie(c, 1358, 1075, 26, 5)
    c.patch(48, 112, 1240, 1160, lift=3, n=(6, 6))
    t = Trousers(b, 'low', 'twill', ease=((0, 4), (.5, 6), (1, 10), (1.6, 11), (2, 12)), loose=.7, stack=.5, hem_z=74., crease=5., top=1062.)
    tucked(c, t); c.belt(1046, 28, lift=9, zone='trim', kind='leather'); c.buckle(0, 1046, 30, 32, 12)
    return forearms(b, 0.55) + c.sheets + t.sheets + boots(b, 4., heel=22, slim=.5)


def summer_woman(b):
    """A linen dress of two pieces: a blouse with a small stand-up collar and a long gathered skirt, sandals, a straw bag."""
    c = Top(b, 'top', 'cotton', 940, ease=((0, 6), (2, 8), (4, 13), (6, 14), (7, 10), (10, 10)), neck=.55, vee=.35, loose=1.0, waist=.7, seed=231, sleeve=((0, 12), (.4, 26), (.8, 34), (1.10, 32), (1.22, 12)), sleeve_end=1.24, cuff=1.0, thick=2.5, puff=.06, low=1050)
    stand(c, None, None, 24, 3, 2, wrap=False)
    for z in (1318, 1278, 1238, 1198, 1158, 1118):
        c.button(0, z, 5.5, 3, 'trim', 'leather')
    s = skirt(b, 260, 'low', 'cotton', flare=.30, waves=(8, 30., .1), top=1075, band='accent', legs=.75)
    return forearms(b, 1.05) + c.sheets + s.sheets + tights(b, 'white', 380, 'cotton') + boots(b, 2., heel=16, chunky=1.0, slim=.45)


def summer_youth(b):
    """An open short-sleeved shirt over a T-shirt, wide shorts to the knee, high canvas shoes with socks, a cap."""
    k = Top(b, 'white', 'cotton', 850, ease=((0, 3), (4, 8), (10, 10)), neck=.44, sleeves=False, loose=.8, seed=4, only=.20, low=None)
    crew(k, 'white', 15)
    c = Top(b, 'top', 'stripe', 850, ease=((0, 9), (2, 12), (4, 20), (7, 30), (10, 30)), neck=.60, loose=1.1, seed=241, open_=((0, 30), (2, 44), (5, 46), (16, 56)), sleeve=((0, 15), (.5, 22), (.86, 30)), sleeve_end=.88, cuff=.7, thick=2.5)
    fall(c, 24, 56, point=18, neck=.4, wrap=False, out=1.1, close=10.)
    c.patch(74, 130, 1236, 1160, lift=3, n=(6, 6))
    t = Trousers(b, 'low', 'twill', ease=((0, 6), (.4, 14), (.8, 26), (1.2, 34)), loose=1., stack=.1, hem_z=470.)
    t2 = Trousers(b, 'white', 'rib', ease=((0, 1), (2, 2.5)), loose=.1, stack=.1, thick=1.5, hem_z=70.)
    legs = Trousers(b, 'skin', 'skin', ease=((0, 0), (2, 0)), loose=.01, stack=.01, thick=1.2, hem_z=62., strokes=[([(.0, .0), (.01, .0)], 1, .1)])
    return forearms(b, 0.6) + k.sheets + c.sheets + below(t.sheets, 1040, b.k) + below(legs.sheets, 560, b.k) + below(t2.sheets, 190, b.k) + boots(b, 40., heel=18, chunky=1.5, laces=True, lace_zone='white', slim=.9)


def summer_student(b):
    """A knitted vest over a striped blouse, a flowing midi skirt, loafers and socks."""
    k = Top(b, 'inner', 'cotton', 900, ease=((0, 5), (2, 7), (4, 11), (10, 10)), neck=.42, loose=1., seed=251, sleeve=((0, 12), (.4, 22), (.9, 24), (1.10, 11)), sleeve_end=1.12, cuff=.9, thick=2.5)
    fall(k, 22, 46, point=18, neck=.36, wrap=False, out=1.5, close=12.)
    c = Top(b, 'top', 'knit', 880, ease=((0, 9), (2, 11), (4, 17), (7, 20), (9, 18), (10, 13)), neck=.72, vee=1.5, loose=.9, seed=252, sleeves=False, thick=5.)
    ribbed(c, 44, 0)
    s = skirt(b, 360, 'low', 'cotton', flare=.30, waves=(7, 28., .3), top=930, band=None, legs=.75)
    return forearms(b, 0.95) + k.sheets + c.sheets + s.sheets + tights(b, 'white', 180, 'rib') + bare_legs(b, 440) + boots(b, 2., heel=22, slim=.45)


def bare_legs(b, up):
    q = Trousers(b, 'skin', 'skin', ease=((0, -1), (2, -1.2)), loose=.01, stack=.01, thick=1.2, hem_z=62., strokes=[([(.0, .0), (.01, .0)], 1, .1)])
    return below(q.sheets, up, b.k)


def summer_kid(b):
    """A roomy T-shirt with a stripe, shorts over the knee, sports shoes, a cap, a pack."""
    c = Top(b, 'top', 'cotton', 830, ease=((0, 8), (2, 11), (4, 20), (7, 30), (10, 28)), neck=.44, loose=1.1, seed=261, sleeve=((0, 15), (.5, 24), (.90, 32)), sleeve_end=.92, cuff=.7, thick=3.)
    crew(c, 'accent', 15)
    z = c.P[..., 2].mean(1) / b.k
    r0, r1 = (int(np.argmin(np.abs(z - q))) for q in (1190, 1130))
    c.trunk.zones = [(r0, r1, 'accent', 'cotton')]
    t = Trousers(b, 'low', 'twill', ease=((0, 8), (.4, 18), (.8, 30), (1.2, 40)), loose=1., stack=.1, hem_z=430.)
    s = Trousers(b, 'white', 'rib', ease=((0, 1), (2, 3)), loose=.1, stack=.1, thick=1.5, hem_z=70.)
    pack = backpack(c)
    return forearms(b, 0.6) + pack + c.sheets + below(t.sheets, 1000, b.k) + bare_legs(b, 520) + below(s.sheets, 230, b.k) + boots(b, 8., heel=14, chunky=1.6, laces=True, lace_zone='white', slim=.9)


def summer_elder(b):
    """A fishing waistcoat with many pockets over a checked shirt, easy trousers, walking shoes, a flat cap."""
    k = Top(b, 'inner', 'check', 890, ease=((0, 7), (2, 9), (4, 14), (7, 17), (10, 12)), neck=.46, loose=1., seed=271, sleeve=((0, 13), (.5, 18), (1, 19), (1.18, 20), (1.26, 13)), sleeve_end=1.28, cuff=.9, thick=2.5)
    fall(k, 24, 48, point=18, neck=.38, wrap=False, out=1.1, close=10.)
    c = Top(b, 'top', 'twill', 860, ease=((0, 12), (2, 14), (4, 20), (7, 25), (10, 22)), neck=.68, vee=1.1, loose=.7, seed=272, sleeves=False, open_=((0, 30), (2.4, 34), (4.4, 10), (6, 6), (16, 10)), thick=3.)
    c.piping(3., hem=True)
    for z0, z1 in ((1200, 1110), (1010, 900)):
        pockets(c, 44, 122, z0, z1, slope=0, lift=6); pockets(c, 42, 124, z0 + 6, z0 - 26, slope=0, lift=10)
    t = Trousers(b, 'low', 'twill', ease=((0, 5), (.5, 9), (1, 14), (1.6, 15), (2, 14)), loose=1., stack=.8, hem_z=80.)
    return forearms(b, 1.05) + k.sheets + c.sheets + below(t.sheets, 960, b.k) + boots(b, 14., heel=14, chunky=1.4, laces=True, lace_zone='trim', slim=.9)


# name: (function, body, hat)
DRESS = dict(coat_man=(coat_man, 'm', 'specs'), parka_man=(parka_man, 'm', None), grandpa=(grandpa, 'gm', 'flat'), staff=(staff, 'm', 'uniform'), keeper=(keeper, 'm', None), campus=(campus, 'w', None), shopper=(shopper, 'w', None),
             clerk=(clerk, 'w', None), grandma=(grandma, 'gw', 'specs'), neighbour=(neighbour, 'w', 'beanie'), kid=(kid, 'c', 'beanie'), rider=(rider, 'w', None),
             summer_man=(summer_man, 'm', 'specs'), summer_woman=(summer_woman, 'w', None), summer_youth=(summer_youth, 'm', 'ball'), summer_student=(summer_student, 'w', None), summer_kid=(summer_kid, 'c', 'ball'), summer_elder=(summer_elder, 'gm', 'flat'))
COLD = [n for n in DRESS if not n.startswith('summer')]
WARM = [n for n in DRESS if n.startswith('summer')]


def dressed(name):
    """All sheets of one set of clothes, its hat and the hands with it."""
    f, body, hat = DRESS[name]
    b = Build(**BODIES[body])
    s = f(b) + hands(b)
    if hat:
        h = HATS[hat](Face(fine=1))
        for q in h:
            q.P = b.place_head(q.P)
        s = s + h
    return b, cloth.finish(s)


# Whose hair may meet which hat is decided in web/people.js; here every piece is made once.
FILES = {'people': (COLD, [*HEADS], [*HAIRS]), 'people-light': (WARM, [], [])}
JOBS = [*(('dress', n) for n in DRESS), *(('head', n) for n in HEADS), *(('hair', n) for n in HAIRS)]
REF = Build()                                                    # heads and hair stand on the visitor's bones until the game moves them


def build(kind, name, raw, surf):
    """One piece as a pickled part: `collect` puts them into two files."""
    import pickle
    if kind == 'dress':
        b, sheets = dressed(name)
        im = np.asarray(Image.fromarray((cloth.atlas(sheets, 1024) * 255 + .5).astype(np.uint8)).resize((768, 768), Image.LANCZOS))
        Image.fromarray(im).save(f'{surf}/fold-{name}.webp', quality=84, method=6)
        out = Part.join(cloth.emit(sheets, 2)), DRESS[name][1]
    elif kind == 'head':
        out = Part.join(Face(fine=1, **HEADS[name]).parts(pit=(-15, 1377))), 'w'
        out[0].V = REF.place_head(out[0].V)
    else:
        out = HAIRS[name](Face(fine=1), 1), 'w'
        out[0].V = REF.place_head(out[0].V)
    pickle.dump(out, open(f'{raw}/town-{kind}-{name}.pkl', 'wb'))


WISHES = {'dress': dict(aim=7000, error=.004, lods=[2400, 760]), 'head': dict(aim=4400, error=.002, lods=[1100, 340]), 'hair': dict(aim=4200, error=.004, lods=[1300, 420])}


def collect(raw):
    """Two files: the winter clothes with all heads and hair, and what is worn when the snow has gone."""
    import pickle
    for file, (dresses, heads, hairs) in FILES.items():
        figures, wishes, looks = {}, {}, {}
        for n in dresses:
            part, body = pickle.load(open(f'{raw}/town-dress-{n}.pkl', 'rb'))
            b = Build(**BODIES[body])
            # `seat`: from the visitor's head to this one: a scale and where the origin goes, in the game's metres.
            (x0, y0, z0, s0), (x, y, z, s) = REF.skull(), b.skull()
            q = s / s0
            figures[n] = rig.Rig(b.m), {'dress': part}, {'skull': b.skull(), 'seat': [round(v, 6) for v in (x - x0 * q, y - y0 * q, z - z0 * q, q)], 'hat': DRESS[n][2] or ''}
        for kind, names in (('head', heads), ('hair', hairs)):
            for n in names:
                looks[f'{kind}-{n}'] = pickle.load(open(f'{raw}/town-{kind}-{n}.pkl', 'rb'))[0]
                wishes[f'{kind}-{n}'] = WISHES[kind]
        if looks:                                                    # they all stand on one set of bones
            figures['look'] = rig.Rig(REF.m), looks, {}
        wishes['dress'] = WISHES['dress']
        rig.write(f'{raw}/{file}.glb', figures, wishes=wishes)
    return [*FILES]
