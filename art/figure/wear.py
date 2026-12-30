"""What people wear. Every outfit is a function of a build and returns sheets; the patterns are shared by the visitor and by the town.

A design is read from across the street first: one clear outline, two large colours and one small bright one. Then come
the lines a costume painter draws, piping, seams, straps, and only last the weave.
"""
import numpy as np
from .core import *
from .cloth import Top, Trousers, boots, hands, Sheet, Form, finish, emit, orient, hem, GRID, trunk_weights, b_neck, hood_down
from . import folds as fold

SMALL = lambda sheets: [setattr(s, 'UV', np.full(s.P.shape[:2] + (2,), 3.5 / 2048)) or s for s in sheets]


# ---------------------------------------------------------------- collars and fronts
def rolled(t, zone=None, high=62., kind='rib', out=9.):
    """A roll neck."""
    t.collar([(-2, -10), (1, 6), (3, high * .55), (3, high * .9), (6, high), (out + 2, high * .96), (out + 5, high * .55), (out + 5, high * .18), (out + 1, high * .08), (out - 3, high * .16)], zone, kind, n=48, neck=.8, rows=16, W=None)


def crew(t, zone=None, high=16., kind='rib'):
    t.collar([(-1, -9), (4.5, -5), (4, high * .5), (2.5, high), (-2.5, high * .9), (-4, high * .3)], zone, kind, n=48, neck=.3)


def stand(t, zone=None, kind=None, high=58., thick=5., lean=6., piping=0., wrap=None):
    """A collar that stands."""
    s = t.collar([(-1, -9), (3, 4), (3 + lean * .5, high * .55), (3 + lean, high - 3), (1 + lean, high), (-thick * .6 + lean, high - 3), (-thick + lean * .4, high * .5), (-thick, 0)], zone, kind, n=64, neck=.55, wrap=wrap,
                 shade=lambda g, uu: np.broadcast_to(np.interp(g, [0, .06, .45, .60, 1], [.6, .9, 1, .8, .4]), (len(g), len(uu))))
    if piping:
        s.borders += [('t', high * 1.0, piping, 1., 2)]
    return s


def fall(t, stand=34., leaf=62., zone=None, kind=None, point=26., piping=0., back=1.0, neck=.45, wrap=False, out=1.0):
    """A collar that stands up and falls over, longer towards its two points in front."""
    front = lambda uu: smoothstep(.30, .02, np.minimum(uu, 1 - uu))
    pr = [(-3, -8), (1.5, stand * .35), (3, stand * .8), (6.5, stand), (11, stand * .97), (14 * out, stand * .72), (18 * out, stand - leaf * .55), (22 * out, stand - leaf * .92), (22.5 * out, stand - leaf), (19 * out, stand - leaf + 1)]
    s = t.collar(pr, zone, kind, n=64, neck=neck, rows=24, wrap=wrap, bend=lambda uu: (1 + .30 * front(uu), 1 + 0 * uu, point * .30 * front(uu), -point * .55 * front(uu)),
                 shade=lambda g, uu: np.broadcast_to(np.interp(g, [0, .25, .42, .5, .95, 1], [.45, .62, .95, 1, 1, .7]), (len(g), len(uu))))
    s.borders += [('b', 3.2, 2.4, .8, 1), ('lr', 1.4, 2.4, .8, 1), ('b', 9, 1.3, .30, 1)]
    if piping:
        s.borders += [('b', 4 + piping / 2, piping, 1., 2), ('lr', 1 + piping / 2, piping, 1., 2)]
    return s


def lap(c, side=1, x=46., top=1172., bottom=523., piping=0., sway=14., lift=4.5):
    """The front that laps over."""
    p = c.patch(-2 * side, x * side, top, bottom, lift=lift, n=(max(8, int((top - bottom) / 16 // 4 * 4)), 4), lines=False, shape=lambda X, Y, u, z: (u + side * sway * smoothstep(.45, 1, Y) * X, z))
    p.borders += [('r', 1.4, 2.4, .85, 1), ('r', 7, 1.2, .3, 1)]
    if piping:
        p.borders += [('r', 3 + piping / 2, piping, 1., 2)]
    return p


def pockets(c, x0, x1, z0, z1, slope=16., piping=0., lift=5.5, zone=None, flap=True, **k):
    for s in (1, -1):
        q = c.patch(s * x0, s * x1, z0, z1, lift=lift, n=(4, 8), zone=zone, shape=lambda X, Y, u, z, s=s: (u, z - slope * X), **k)
        if piping:
            q.borders += [('b', 2 + piping / 2, piping, 1., 2)]


def ribbed(t, hem_=46., cuffs=.17, zone=None, kind='rib'):
    """Knitted bands at hem and wrists: the last rows of the sheets change their cloth."""
    z = zone or t.zone
    n = t.trunk.nr - GRID
    r = int(np.argmin(np.abs(t.P[..., 2].mean(1) - (t.P[-1, :, 2].mean() + hem_ * t.b.k))))
    if hem_:
        t.trunk.zones = [(r, t.trunk.nr, z, kind)]
        t.trunk.marks.append(([(0, r), (t.trunk.nc, r)], 2.0, .6, 1))
    for q in 'LR' if cuffs and hasattr(t, 'sleeveL') else '':
        s = getattr(t, 'sleeve' + q)
        i = int(np.argmin(np.abs(s.t - (1.95 - cuffs))))
        s.zones = [(i, s.nr, z, kind)]
        s.marks.append(([(0, i), (s.nc, i)], 2.0, .6, 1))


def skirt(b, hem_z, zone='low', kind='twill', flare=.30, pleats=None, waves=(5, 14., .2), top=1072., drop=0., legs=.55, seed=6, band='low', ease=None):
    """From the waist down."""
    s = Top(b, zone, kind, hem_z, ease=ease or ((0, 0), (6, 2), (7, 3), (8.5, 7), (10, 14)), sleeves=False, taper=.0, flare=flare, waves=waves if not pleats else (0, 0, 0), pleats=pleats, high=top, legs=legs, loose=.6, seed=seed, drop=drop, thick=2.5,
            folds=[f for f in fold.body(1., seed, 0, skirt=0 if pleats else 1.)[(0 if pleats else 12):] if pleats is None] or [([(.0, .0), (.01, .0)], 1, .1)])
    if band:
        n0 = len(s.sheets)
        s.belt(top - 14, 30, lift=3, zone=band, kind=kind)
    return s


def tights(b, zone='inner', up=700., kind='tights'):
    """Legs in tights, only as far up as a skirt lets one see."""
    q = Trousers(b, zone, kind, hem_z=62., ease=((0, 0), (2, 0)), loose=.01, stack=.01, thick=1.2, strokes=[([(.0, .0), (.01, .0)], 1, .1)])
    for s in q.sheets:
        s.mask[:np.argmax(s.P[..., 2].mean(1) < up)] = False
    return q.sheets


def legs_under(b, hem_z, zone='low', kind='twill', show=170., low=250., **k):
    """Trousers under a coat: only what is seen below and through its opening."""
    q = Trousers(b, zone, kind, ease=((0, 2), (.5, 3), (1, 4), (1.5, 3), (2, 2)), loose=.7, stack=.2, hem_z=low, **k)
    for s in q.sheets:
        s.mask[:np.argmax(s.P[..., 2].mean(1) < hem_z + show)] = False
    return q.sheets


def shirt(b, zone='inner', kind='cotton', deep=1180., only=.13, neck=.42, **k):
    """What shows of a shirt in the opening of a jacket."""
    return Top(b, zone, kind, 950, ease=((0, 1), (10, 1)), neck=neck, sleeves=False, loose=.5, seed=4, only=only, seams=False, low=deep, **k)


def bow(t, x, z, w=70., h=34., zone='accent', kind='nylon', tails=70., lift=9.):
    """A ribbon tied in a bow on the chest: two loops, two ends, a knot."""
    for s in (1, -1):
        q = t.patch(s * 2, s * w, z + h / 2, z - h / 2, lift=lift, zone=zone, kind=kind, n=(4, 6), shape=lambda X, Y, u, v: (u, z + (v - z) * lerp(.34, 1.0, np.sin(np.clip(X * 1.25, 0, 1) * np.pi / 2)) - 5 * X), lines=False)
        q.borders += [('tbr', 1.2, 2.0, .6, 1)]; q.marks.append(([(0, 2), (3, 1.8)], 2.2, .6, 1))
        q = t.patch(s * 1, s * 24, z - 4, z - tails, lift=lift * .6, zone=zone, kind=kind, n=(6, 2), shape=lambda X, Y, u, v, s=s: (u + s * 16 * Y, v + 7 * X * Y), lines=False)
        q.borders += [('lrb', 1.2, 2.0, .6, 1)]
    t.patch(-9, 9, z + 9, z - 9, lift=lift + 4, zone=zone, kind=kind, n=(4, 4), lines=False)


def cords(t, x=24., z0=1330., z1=1225., zone='trim', r=2.6):
    """Two drawstrings with metal ends."""
    for s in (1, -1):
        t.line([(s * x, z0), (s * (x + 4), lerp(z0, z1, .5)), (s * (x + 1), z1)], width=2 * r, lift=2 * r, zone=zone, kind='cotton', shade=1., tube=True, n=12)
        t.line([(s * (x + 1), z1), (s * (x + 1), z1 - 17)], width=2.6 * r, lift=2.5 * r, zone='metal', kind='metal', shade=1., tube=True, n=4)


# ---------------------------------------------------------------- the visitor's wardrobe
def usual(b):
    """What she came in: an ivory coat to the knee, belted, with dark piping; a navy roll neck, narrow trousers, high boots."""
    k = Top(b, 'inner', 'knit', 950, ease=((0, 1), (10, 1)), neck=.35, sleeves=False, loose=.6, seed=4, only=.11, seams=False, low=1190)
    rolled(k)
    c = Top(b, 'top', 'wool', 520, ease=((0, 7), (1.6, 7), (3, 11), (5, 13), (7, 11), (8.5, 18), (10, 24)), neck=.62, flare=.20, waves=(5, 14., .4), loose=1.0, waist=.9, skirt=1., seed=2, legs=.6,
            open_=((0, 34), (2.2, 40), (4.2, 26), (5.6, 5), (6.2, .5), (10, .5), (16, .5)), sleeve=((0, 9), (.4, 9), (1, 9), (1.6, 12), (1.95, 15)), thick=4.)
    c.lapels(1158, 1352, 84, piping=4.)
    fall(c, piping=4.)
    c.piping()
    for q in 'LR':
        c.band(q, 1.66, 24, buckle=True)
    lap(c, piping=4.)
    c.belt(1062, 40, lift=9)
    c.buckle(0, 1062, 52, 52, 10)
    pockets(c, 92, 190, 968, 918, piping=4.)
    for z in (1128, 1000, 925):
        for s in ((1, -1) if z > 1010 else (1,)):
            c.button(s * 34 if z > 1010 else 30, z, 10, 7 if s > 0 else 4, zone='metal')
    return k.sheets + c.sheets + legs_under(b, 520) + boots(b, 250., heel=36, slim=.75, strap=2)


def paw(cx, cy, r):
    """A paw, stamped in the trim colour: one large pad, four toes."""
    def f(x, y, w, h):
        X, Y = x - w * cx, y - h * cy
        e = lambda a, b, p, q: smoothstep(1.06, .94, np.hypot((X - a) / p, (Y - b) / q))
        v = np.maximum(e(0, r * .28, r * .62, r * .50), 0)
        for a, b in ((-.72, -.18), (-.27, -.62), (.27, -.62), (.72, -.18)):
            v = np.maximum(v, e(a * r, b * r, r * .22, r * .29))
        return 2, v
    return f


def nekopa(b):
    """The cat parka: wide, long in the sleeve, a pocket with a paw on it. Its hood is a piece of its own."""
    c = Top(b, 'top', 'fleece', 770, ease=((0, 9), (2, 11), (4, 18), (7, 40), (10, 34)), neck=.50, loose=1.25, seed=12, sleeve=((0, 16), (.5, 22), (1, 24), (1.6, 30), (1.78, 28), (1.95, 12)), sleeve_end=2.14, cuff=1.3, thick=5., folds=fold.body(1.2, 12, 0))
    ribbed(c, 48, .10, 'trim')
    c.collar([(-2, -9), (4, 2), (7, 12), (3, 18), (-4, 12)], 'top', 'fleece', n=48, neck=.3)
    p = c.patch(-118, 118, 1015, 868, lift=7, n=(12, 16), shape=lambda X, Y, u, z: (u * lerp(.72, 1, smoothstep(.0, .55, Y)), z))
    p.stamps.append(paw(.5, .54, 34))
    p.borders += [('b', 4, 5, 1., 2)]
    cords(c, 26, 1338, 1232, 'trim')
    q = Trousers(b, 'low', 'cotton', ease=((0, 6), (.5, 8), (1, 12), (1.5, 14), (1.9, 7), (2, 4)), loose=1., stack=1.1, hem_z=98.)
    for s in q.sheets:
        s.mask[:np.argmax(s.P[..., 2].mean(1) < 900)] = False
        s.zones = [(s.nr - GRID - 4, s.nr, 'trim', 'rib')]
    return c.sheets + q.sheets + boots(b, 50., heel=16, chunky=1.6, laces=True, lace_zone='white', slim=.9)


def cat_hood(face, up=True):
    """The parka's hood, drawn up over the head: a rounded cap of cloth with a soft edge and two ears. Given in the head's own millimetres."""
    n, m = 33, 33
    a = np.radians(np.linspace(-1, 1, m) * 180)
    out = []
    # Meridians from the front edge over the head to the nape: t runs round from the brow (0) to behind, columns run ear to ear.
    th = np.linspace(-1, 1, m) * np.pi * .5
    rows = []
    for t in np.linspace(0, 1, n):
        y0 = lerp(-70, 128, t ** 1.05)
        w = 112 * np.sqrt(np.clip(1 - ((y0 - 14) / 150) ** 2, .02, 1)) * lerp(.96, 1.0, np.sin(np.pi * t))
        top = 1570 + 138 * np.sqrt(np.clip(1 - ((y0 - 22) / 132) ** 2, 0, 1))
        low = lerp(1418, 1392, t)
        phi = np.linspace(-1, 1, m)
        ang = phi * np.pi * .5
        x = w * np.sign(phi) * np.abs(np.sin(ang)) ** .80
        arch = np.clip(1 - np.abs(phi) ** 2.6, 0, 1)
        z = lerp(low, top, arch ** .62)
        x = x * lerp(.70, 1, smoothstep(1390, 1520, z))
        rows.append(np.stack([x, np.full(m, y0) + 6 * np.abs(phi) ** 2 * (1 - t), z], -1))
    G = A(rows)
    G = np.stack([gaussian_filter1d(gaussian_filter1d(G[..., k], 1.4, axis=0, mode='nearest'), 1.0, axis=1, mode='nearest') for k in range(3)], -1)
    return G


from scipy.ndimage import gaussian_filter1d


def duffle(b):
    """A duffle coat with wooden toggles and a deep hood, over a pleated check skirt."""
    k = shirt(b, 'accent', 'knit', 1240, neck=.4)
    rolled(k, 'accent', 48)
    c = Top(b, 'top', 'wool', 640, ease=((0, 9), (1.6, 9), (3, 14), (5, 20), (7, 32), (10, 32)), neck=.58, flare=.10, waves=(4, 9., .3), loose=1.1, seed=21, legs=.6, skirt=.7,
            open_=((0, 30), (1.0, 20), (2.4, .5), (16, .5)), sleeve=((0, 13), (1, 15), (1.95, 19)), thick=5.)
    hood_down(c, 'top', 'wool', 'low', 1.05)
    lap(c, x=34, top=1330, bottom=643, sway=6, lift=5.5)
    for z in (1262, 1160, 1058, 956):
        for s in (1, -1):
            c.line([(s * 8 + 6, z), (s * 34 + 6, z + 5), (s * 62 + 6, z + 1)], width=6.5, lift=11, zone='trim', kind='leather', shade=1., tube=True, n=8)
            c.patch(s * 52 + 6, s * 84 + 6, z + 14, z - 12, lift=6, zone='trim', kind='leather', n=(4, 4))
        c.line([(-16, z - 2), (6, z), (28, z + 2)], width=13, lift=19, zone='accent', kind='leather', shade=1., tube=True, n=8)
    pockets(c, 70, 178, 900, 760, slope=5, lift=6)
    pockets(c, 66, 182, 912, 860, slope=5, lift=11)
    for q in 'LR':
        c.band(q, 1.70, 18, lift=2.5, zone='trim')
    s = skirt(b, 505, 'low', 'check', pleats=(26, 13.), flare=.10, band=None, ease=((0, 0), (7, 3), (10, 4)))
    s.trunk.mask[s.P.shape[0] and 0:np.argmax(s.P[..., 2].mean(1) < 690)] = False
    return k.sheets + c.sheets + s.sheets + tights(b, 'trim') + boots(b, 120., heel=26, laces=True, lace_zone='accent', slim=.9)


def down(b):
    """A light quilted jacket with a high collar, jeans, snow boots lined with fleece."""
    c = Top(b, 'top', 'down', 815, ease=((0, 14), (2, 16), (4, 26), (7, 40), (10, 28)), neck=.46, quilt=(84., 15.), loose=.5, seed=31, folds=[([(.21, .27), (.16, .34), (.09, .36)], 9, 3.), ([(.29, .27), (.34, .35), (.41, .37)], -9, 3.)] + [([(1 - u, v) for u, v in q], -w, h) for q, w, h in [([(.21, .27), (.16, .34), (.09, .36)], 9, 3.), ([(.29, .27), (.34, .35), (.41, .37)], -9, 3.)]],
            sleeve=((0, 18), (.5, 20), (1, 20), (1.7, 20), (1.95, 10)), sleeve_folds=[([(.30, .47), (.13, .43), (-.06, .36)], -9, 3.4), ([(.31, .50), (.47, .47), (.66, .40)], 9, 3.4)], thick=8.)
    z = c.P[..., 2].mean(1)
    for h in np.arange(815 + 84, 1290, 84):                                   # the seams of the chambers
        r = float(np.interp(-h, -z, np.arange(len(z))))
        c.trunk.marks.append(([(0, r), (c.trunk.nc, r)], 2.4, .55, 1))
    for q in 'LR':
        s = getattr(c, 'sleeve' + q)
        for d in np.arange(84, 480, 84):
            t = d / 262 if d < 262 else 1 + (d - 262) / 232
            r = float(np.interp(t, s.t, np.arange(len(s.t))))
            s.marks.append(([(0, r), (s.nc, r)], 2.4, .55, 1))
    ribbed(c, 0, .13, 'trim')
    stand(c, 'top', 'down', 74, 16, 12)
    c.line([(0, 1372), (0, 1100), (0, 818)], width=13, lift=12, zone='trim', kind='nylon', shade=.9, tube=True, n=32)
    c.line([(0, 1378), (0, 1356)], width=7, lift=17, zone='metal', kind='metal', shade=1., tube=True, n=4)
    for s in (1, -1):
        c.line([(s * 74, 985), (s * 104, 905)], width=8, lift=11, zone='accent', kind='nylon', shade=1., tube=True, n=8)
    c.patch(52, 92, 1238, 1212, lift=9, zone='accent', kind='nylon', n=(4, 4))
    q = Trousers(b, 'low', 'denim', ease=((0, 5), (.5, 6), (1, 8), (1.6, 8), (2, 8)), loose=1., stack=.6, hem_z=190.)
    for s in q.sheets:
        s.mask[:np.argmax(s.P[..., 2].mean(1) < 930)] = False
    return c.sheets + q.sheets + boots(b, 150., heel=16, chunky=1.7, slim=1.6, laces=True, cuff=('white', 'fleece'))


def trench(b):
    """The long belted coat: storm flap, straps on the shoulders, a wide skirt; wide trousers and boots."""
    k = shirt(b, 'accent', 'knit', 1200)
    rolled(k, 'accent', 40, out=6)
    c = Top(b, 'top', 'twill', 330, ease=((0, 9), (1.6, 9), (3, 14), (5, 16), (7, 13), (8.5, 20), (10, 26)), neck=.60, flare=.19, waves=(5, 20., .1), loose=1.0, waist=1., skirt=1.1, seed=41, legs=.7,
            open_=((0, 34), (2.2, 42), (4.2, 30), (5.8, 4), (6.4, .5), (16, .5)), sleeve=((0, 12), (1, 13), (1.95, 17)), thick=3.5)
    c.lapels(1140, 1352, 98)
    fall(c, 38, 72, point=34)
    lap(c, x=72, top=1160, bottom=334, sway=30)
    c.patch(18, 150, 1338, 1205, lift=7, n=(8, 8), shape=lambda X, Y, u, z: (u, z - 26 * X * Y + 18 * X * (1 - Y)))      # the storm flap over her left shoulder
    c.belt(1066, 46, lift=8, zone='top', kind='twill')
    c.buckle(0, 1066, 56, 58, 9.5)
    c.line([(38, 1052), (56, 980), (50, 900)], width=30, lift=8, zone='top', kind='twill', shade=.95, tube=True, n=12)
    for z in (1240, 1130, 985):
        for s in (1, -1):
            c.button(s * 56, z, 9.5, 11 if z > 1200 else 6, zone='trim')
    pockets(c, 104, 146, 975, 850, slope=-30)
    for q in 'LR':
        c.band(q, 1.66, 24, lift=3, zone='top', kind='twill', buckle=True)
    for s in (1, -1):
        c.line([(s * 60, 1379), (s * 92, 1372), (s * 118, 1360)], width=26, lift=6, zone='top', kind='twill', shade=1., tube=True, n=8)
    return k.sheets + c.sheets + legs_under(b, 330, show=240, low=195) + boots(b, 190., heel=40, slim=.8)


def cyber(b):
    """Blue lightning: a close dark suit, plates that stand away from it, and lines of light along their edges."""
    c = Top(b, 'low', 'nylon', 850, ease=((0, 4), (2, 4), (4, 5), (7, 4), (10, 6)), neck=.34, loose=.55, waist=.5, seed=51, sleeve=((0, 6), (.5, 6), (1, 5), (1.95, 4)), cuff=.5, thick=3.)
    stand(c, 'low', 'nylon', 66, 6, 4)
    plate = lambda *a, z='top', **k: c.patch(*a, zone=z, kind='leather', **k)
    V = lambda X: np.abs(2 * X - 1)
    plate(-118, 118, 1328, 1200, lift=15, n=(8, 16), shape=lambda X, Y, u, z: (u * lerp(1, .80, Y), z + 14 * (1 - V(X)) * -(1 - Y) - 10 * (1 - V(X)) * Y))
    for z0, w in ((1186, 84), (1140, 74)):
        plate(-w, w, z0, z0 - 36, lift=10, n=(4, 12), shape=lambda X, Y, u, z: (u, z - 10 * (1 - V(X))))
    for s in (1, -1):
        plate(s * 60, s * 170, 1020, 900, lift=12, n=(8, 8), shape=lambda X, Y, u, z, s=s: (u + s * 10 * Y, z - 26 * X * (1 - Y) + 30 * (1 - X) * Y))
        c.line([(s * 14, 1190), (s * 64, 1194), (s * 100, 1212)], width=4.5, lift=14, zone='glow', kind='nylon', shade=1., tube=True, n=8, edge=0.)
        c.line([(s * 120, 1300), (s * 118, 1240), (s * 98, 1206)], width=4., lift=13, zone='glow', kind='nylon', shade=1., tube=True, n=8, edge=0.)
        c.line([(s * 100, 1090), (s * 116, 1030), (s * 150, 885)], width=3.6, lift=7, zone='glow', kind='nylon', shade=1., tube=True, n=12, edge=0.)
        # behind
        w = 330.
        plate(s * (w - 96), s * (w - 8), 1326, 1170, lift=12, n=(8, 8), shape=lambda X, Y, u, z, s=s: (u + s * 20 * Y * (1 - X), z))
    c.belt(1052, 44, lift=8, zone='trim', kind='leather')
    c.patch(-34, 34, 1080, 1024, lift=15, zone='metal', kind='metal', n=(4, 4))
    c.patch(-13, 13, 1064, 1040, lift=19, zone='glow', kind='nylon', n=(2, 2), lines=False)
    circ = float(np.linalg.norm(np.diff(c.P[np.argmin(np.abs(c.P[..., 2].mean(1) - 1262))], axis=0), axis=-1).sum())
    c.patch(circ / 2 - 26, circ / 2 + 26, 1290, 1220, lift=20, zone='metal', kind='metal', n=(4, 4))
    c.patch(circ / 2 - 15, circ / 2 + 15, 1276, 1234, lift=24, zone='glow', kind='nylon', n=(2, 2), lines=False)
    for q in 'LR':
        c.band(q, .22, 92, lift=13, zone='top', shade=1.)
        c.band(q, .44, 6, lift=11, zone='glow', kind='nylon')
        c.band(q, 1.46, 104, lift=11, zone='top')
        c.band(q, 1.22, 6, lift=9, zone='glow', kind='nylon')
        c.band(q, 1.88, 16, lift=6, zone='trim')
    q = Trousers(b, 'low', 'nylon', ease=((0, 3), (.5, 3), (1, 4), (2, 3)), loose=.6, stack=.4, hem_z=250.)
    for s in q.sheets:
        s.mask[:np.argmax(s.P[..., 2].mean(1) < 940)] = False
    q.side_line(.25, 5., 'glow', 'nylon', 1., r0=22, lift=2.)
    B = boots(b, 300., heel=30, chunky=1.5, slim=1.0, zone='shoe', strap=1)
    knee = []
    for s in (q.legL, q.legR):
        z = s.P[..., 2].mean(1); r0, r1 = np.argmax(z < 545), np.argmax(z < 415)
        cc = np.arange(-9, 10) % 48
        rows = np.linspace(r0, r1, 9)
        G = A([lerp(s.P[int(r)], s.P[int(r) + 1], r - int(r))[cc] for r in rows]); cen = A([lerp(s.P[int(r)], s.P[int(r) + 1], r - int(r)).mean(0) for r in rows])[:, None]
        X, Y = np.meshgrid(np.linspace(0, 1, 19), np.linspace(0, 1, 9))
        rim = np.minimum(np.minimum(X, 1 - X) * 5, np.minimum(Y, 1 - Y) * 5)
        o = unit((G - cen) * [1, 1, 0])
        W = {k: A([v[int(r), cc] for r in rows]) for k, v in s.W.items()}
        p = Sheet(G + o * (4 + 12 * smoothstep(0, .5, rim))[..., None], 'top', 'leather', lerp(.65, 1, smoothstep(0, .4, rim)), False, W, .9, least=4)
        p.borders += [('tblr', 1.2, 2.2, .7, 1)]
        knee.append(orient(p, o))
    return c.sheets + q.sheets + B + knee


def aran(b):
    """A fisherman's sweater, a long wool skirt, ankle boots."""
    c = Top(b, 'top', 'aran', 865, ease=((0, 9), (2, 11), (4, 17), (7, 32), (9, 24), (10, 16)), neck=.42, loose=1.1, seed=61, sleeve=((0, 14), (.6, 18), (1, 18), (1.6, 22), (1.95, 9)), cuff=1.2, thick=6.)
    ribbed(c, 52, .19)
    rolled(c, None, 50, out=11)
    s = skirt(b, 285, 'low', 'wool', flare=.17, waves=(6, 26., .1), top=930, band=None, legs=.75)
    c.patch(96, 122, 905, 878, lift=6, zone='accent', kind='leather', n=(4, 4))
    return c.sheets + s.sheets + tights(b, 'trim', 420) + boots(b, 110., heel=34, slim=.8, laces=True, lace_zone='accent')


def cardi(b):
    """A soft cardigan with the top button undone, a blouse with a round collar, a pleated check skirt."""
    k = shirt(b, 'accent', 'cotton', 960, only=.16, neck=.30)
    c = Top(b, 'top', 'knit', 850, ease=((0, 8), (2, 9), (4, 15), (7, 26), (9, 22), (10, 14)), neck=.75, vee=1.5, loose=1.1, seed=71, open_=((0, 22), (3, 26), (4.6, .5), (16, .5)), sleeve=((0, 11), (.6, 15), (1, 16), (1.65, 20), (1.95, 8)), cuff=1.2, thick=5., sleeve_end=2.02)
    ribbed(c, 46, .16)
    fall(k, 20, 46, 'accent', 'cotton', point=12, neck=.3, wrap=False, out=1.5)
    bow(k, 0, 1348, 44, 24, 'trim', tails=54, lift=11)
    lap(c, x=16, top=1236, bottom=853, sway=0)
    for z in (1205, 1128, 1051, 974, 897):
        c.button(6, z, 8.5, 7, 'trim', 'leather')
    pockets(c, 52, 128, 985, 905, slope=0, lift=5)
    s = skirt(b, 520, 'low', 'check', pleats=(24, 16.), flare=.30, top=900, band=None)
    return k.sheets + c.sheets + s.sheets + tights(b, 'trim') + boots(b, 4., heel=24, slim=.5)


def neon(b):
    """A short blouson of 2091 whose seams give light, wide work trousers, thick white shoes."""
    k = shirt(b, 'inner', 'cotton', 1010, only=.12)
    crew(k, 'inner', 20)
    c = Top(b, 'top', 'nylon', 905, ease=((0, 13), (2, 16), (4, 26), (7, 46), (8.2, 34), (10, 14)), neck=.50, loose=1.3, seed=81, open_=((0, 20), (3, 26), (6, 28), (8.5, 24), (16, 24)), sleeve=((0, 20), (.5, 24), (1, 25), (1.6, 30), (1.80, 24), (1.95, 8)), cuff=1.4, thick=4.5)
    ribbed(c, 44, .12, 'trim')
    stand(c, 'trim', 'nylon', 54, 8, 9, wrap=False)
    for s in (1, -1):
        c.line([(s * 30, 1318), (s * 76, 1262), (s * 132, 1246)], width=5, lift=3.6, zone='glow', kind='nylon', shade=1., tube=True, n=16, edge=0.)
        c.line([(s * 74, 1040), (s * 108, 968)], width=5, lift=4, zone='glow', kind='nylon', shade=1., tube=True, n=8, edge=0.)
        c.line([(s * 6, 1330), (s * 6, 1130), (s * 6, 955)], width=5, lift=4, zone='metal', kind='metal', shade=1., tube=True, n=24)
    circ = float(np.linalg.norm(np.diff(c.P[np.argmin(np.abs(c.P[..., 2].mean(1) - 1200))], axis=0), axis=-1).sum())
    for d, z in ((0, 1262), (0, 1238)):
        c.line([(circ / 2 - 96, z + 18), (circ / 2, z), (circ / 2 + 96, z + 18)], width=5, lift=3.6, zone='glow', kind='nylon', shade=1., tube=True, n=16, edge=0.)
    c.patch(54, 98, 1212, 1184, lift=5, zone='accent', kind='nylon', n=(4, 4))
    for q in 'LR':
        c.band(q, .52, 5, lift=3, zone='glow', kind='nylon'); c.band(q, .64, 30, lift=2.5, zone='trim', kind='nylon')
    q = Trousers(b, 'low', 'twill', ease=((0, 8), (.3, 13), (1, 20), (1.6, 22), (1.92, 16), (2, 9)), loose=1.25, stack=1.3, hem_z=100.)
    for s in q.sheets:
        s.mask[:np.argmax(s.P[..., 2].mean(1) < 1010)] = False
    big = []
    for s in (q.legL, q.legR):
        z = s.P[..., 2].mean(1); r = np.linspace(np.argmax(z < 700), np.argmax(z < 545), 9); cc = np.arange(5, 20)
        G = A([lerp(s.P[int(v)], s.P[int(v) + 1], v - int(v))[cc] for v in r]); cen = A([lerp(s.P[int(v)], s.P[int(v) + 1], v - int(v)).mean(0) for v in r])[:, None]
        X, Y = np.meshgrid(np.linspace(0, 1, 15), np.linspace(0, 1, 9)); rim = np.minimum(np.minimum(X, 1 - X) * 6, np.minimum(Y, 1 - Y) * 6)
        o = unit((G - cen) * [1, 1, 0])
        p = Sheet(G + o * (3 + 7 * smoothstep(0, .6, rim))[..., None], 'low', 'twill', lerp(.7, 1, smoothstep(0, .4, rim)), False, {k_: A([v_[int(v), cc] for v in r]) for k_, v_ in s.W.items()}, .9, least=4)
        p.borders += [('tblr', 1.2, 2.2, .7, 1), ('tblr', 7, 1.3, .3, 1), ('t', 34, 2.2, .7, 1)]
        big.append(orient(p, o))
    return k.sheets + c.sheets + q.sheets + big + boots(b, 26., heel=20, chunky=1.9, laces=True, lace_zone='trim', slim=1.3)


def blazer(b):
    """A tailored jacket over a blouse with a soft ribbon, straight trousers, loafers."""
    k = shirt(b, 'inner', 'cotton', 1165, only=.11, neck=.30)
    fall(k, 24, 44, 'inner', 'cotton', point=16, neck=.35, out=1.2)
    bow(k, 0, 1335, 52, 30, 'accent', tails=96, lift=8)
    c = Top(b, 'top', 'wool', 825, ease=((0, 7), (1.6, 7), (3, 10), (5, 11), (7, 9), (8.5, 15), (10, 15)), neck=.68, flare=.12, loose=.9, waist=.55, seed=91, open_=((0, 36), (2.2, 42), (4.6, 28), (6.4, 5), (7.0, 1), (8, 4), (10, 26), (12, 46)), sleeve=((0, 9), (1, 9), (1.95, 11)), thick=3.5)
    c.lapels(1098, 1352, 80)
    fall(c, 30, 54, point=20)
    for z in (1078, ):
        c.button(8, z, 9.5, 6, 'metal', 'metal')
    pockets(c, 70, 160, 938, 900, slope=4)
    q = c.patch(56, 108, 1236, 1218, lift=4, n=(4, 4), shape=lambda X, Y, u, z: (u, z + 7 * X))
    for q in 'LR':
        s = getattr(c, 'sleeve' + q)
        for d in (1.66, 1.75, 1.84):
            pass
    t = Trousers(b, 'low', 'twill', ease=((0, 4), (.5, 6), (1, 10), (1.6, 12), (2, 13)), loose=.7, stack=.5, hem_z=72., crease=5.)
    for s in t.sheets:
        s.mask[:np.argmax(s.P[..., 2].mean(1) < 1060)] = False
    return k.sheets + c.sheets + t.sheets + boots(b, 6., heel=34, slim=.5)


def breeze(b):
    """A light blouse with full sleeves, a long skirt that moves, canvas shoes."""
    c = Top(b, 'top', 'cotton', 900, ease=((0, 6), (2, 8), (4, 13), (6, 14), (7, 10), (10, 10)), neck=.62, vee=.5, loose=1.1, waist=.7, seed=101, sleeve=((0, 12), (.4, 26), (1, 30), (1.55, 32), (1.80, 24), (1.95, 5)), cuff=1.3, thick=2.5, puff=.06, low=1050)
    fall(c, 16, 50, None, None, point=14, neck=.25, wrap=True, out=1.7)
    for z in (1322, 1282, 1242, 1202, 1162, 1122):
        c.button(0, z, 5.5, 3, 'trim', 'leather')
    c.line([(0, 1345), (0, 1200), (0, 1080)], width=16, lift=2., zone='top', kind='cotton', shade=.95, tube=True, n=16)
    ribbed(c, 0, .12, 'top', 'cotton')
    for q in 'LR':
        c.band(q, 1.84, 5, 2., 'trim', 'cotton')
    bow(c, 0, 1338, 42, 22, 'accent', tails=60, lift=8)
    s = skirt(b, 330, 'low', 'cotton', flare=.30, waves=(7, 34., .3), top=1075, band='accent', legs=.75)
    return c.sheets + s.sheets + tights(b, 'white', 420, 'cotton') + boots(b, 6., heel=16, chunky=1.2, laces=True, lace_zone='trim', slim=.6)


OUTFITS = dict(usual=usual, nekopa=nekopa, duffle=duffle, down=down, trench=trench, cyber=cyber, aran=aran, cardi=cardi, neon=neon, blazer=blazer, breeze=breeze)
