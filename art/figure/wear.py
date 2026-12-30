"""What people wear. Every outfit is a function of a build and returns sheets; patterns are shared by the visitor and by the town."""
import numpy as np
from .core import *
from .cloth import Top, Trousers, boots, hands, Sheet, Form, finish, emit, orient, hem, GRID, trunk_weights, b_neck
from . import folds as fold

SKIN_PIT = {}


def rolled(t, zone=None, high=62., kind='rib', out=9.):
    """A roll neck."""
    t.collar([(-2, -10), (1, 6), (3, high * .55), (3, high * .9), (6, high), (out + 2, high * .96), (out + 5, high * .55), (out + 5, high * .18), (out + 1, high * .08), (out - 3, high * .16)], zone, kind, n=48, neck=.8, rows=16, W=None)


def crew(t, zone=None, high=16., kind='rib'):
    t.collar([(-1, -9), (4.5, -5), (4, high * .5), (2.5, high), (-2.5, high * .9), (-4, high * .3)], zone, kind, n=48, neck=.3)


def fall(t, stand=34., leaf=62., zone=None, kind=None, point=26., piping=0., back=1.0, neck=.45):
    """A collar that stands up and falls over, longer towards its two points in front."""
    front = lambda uu: smoothstep(.30, .02, np.minimum(uu, 1 - uu))
    pr = [(-3, -8), (1.5, stand * .35), (3, stand * .8), (6.5, stand), (11, stand * .97), (14, stand * .72), (18, stand - leaf * .55), (22, stand - leaf * .92), (22.5, stand - leaf), (19, stand - leaf + 1)]
    s = t.collar(pr, zone, kind, n=64, neck=neck, rows=24, wrap=False, bend=lambda uu: (1 + .30 * front(uu), 1 + 0 * uu, point * .30 * front(uu), -point * .55 * front(uu)),
                 shade=lambda g, uu: np.broadcast_to(np.interp(g, [0, .25, .42, .5, .95, 1], [.45, .62, .95, 1, 1, .7]), (len(g), len(uu))))
    s.borders += [('b', 3.2, 2.4, .8, 1), ('lr', 1.4, 2.4, .8, 1), ('b', 9, 1.3, .30, 1)]
    if piping:
        s.borders += [('b', 4 + piping / 2, piping, 1., 2), ('lr', 1 + piping / 2, piping, 1., 2)]
    return s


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
    return k.sheets + c.sheets + coat_front(c, b) + legs_under(b, 520) + boots(b, 250., heel=36, slim=.75, strap=2)


def coat_front(c, b, side=1, x=46., top=1172., bottom=523., piping=4.):
    """The front that laps over, two rows of buttons, belt, pockets, cuffs."""
    n0 = len(c.sheets)
    p = c.patch(-2 * side, x * side, top, bottom, lift=4.5, n=(40, 4), lines=False, shape=lambda X, Y, u, z: (u + side * 14 * smoothstep(.45, 1, Y) * X, z))
    p.borders += [('r', 1.4, 2.4, .85, 1), ('r', 3 + piping / 2, piping, 1., 2)]
    c.belt(1062, 40, lift=9, zone='trim', kind='leather')
    c.buckle(0, 1062, 52, 52, 10)
    for s in (1, -1):
        q = c.patch(s * 92, s * 190, 968, 918, lift=5.5, n=(4, 8), shape=lambda X, Y, u, z, s=s: (u, z - 16 * X))
        q.borders += [('b', 2 + piping / 2, piping, 1., 2)]
    for z in (1128, 1000, 925):
        for s in ((1, -1) if z > 1010 else (1,)):
            c.button(s * 34 * side if z > 1010 else 30 * side, z, 10, 7 if s == side or z < 1010 else 4, zone='metal')
    out, c.sheets = c.sheets[n0:], c.sheets[:n0]
    return out


def legs_under(b, hem_z, zone='low', kind='twill', show=170., **k):
    """Trousers under a coat: only what is seen below and through its opening."""
    q = Trousers(b, zone, kind, ease=((0, 2), (.5, 3), (1, 4), (1.5, 3), (2, 2)), loose=.7, stack=.2, hem_z=250., **k)
    for s in q.sheets:
        s.mask[:np.argmax(s.P[..., 2].mean(1) < hem_z + show)] = False
    return q.sheets


OUTFITS = dict(usual=usual)
