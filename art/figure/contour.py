"""How steady is the line of a face when it turns? Numbers, because eyes forgive too much.

A face that is right from the front can still fall apart at thirty degrees. So the outline is taken from many
directions and three things are measured on it: dents (how far the line lies inside its own convex hull),
wobble (how often its bend changes direction) and the roundness of the middle (a small radius means a ridge
runs down the face). The method follows the making-of notes of the owner's own figures, Akane and Suiren.

    python -m figure.contour [picture.png]
"""
import sys
import numpy as np
from scipy.ndimage import gaussian_filter1d
from .core import *
from . import head as H

TURNS = (0, 8, 15, 22, 30, 38, 45, 52, 60, 75, 90)
LOW, HIGH = 1457., 1532.                         # from the tip of the chin to below the eye


def cloud(surf, th=(-180, 180, 481), ph=(-80, 25, 316)):
    return surf(*np.meshgrid(np.linspace(*th), np.linspace(*ph)))


def outline(X, az, z0=1452., z1=1600., step=.75, face=None):
    """Heights, and how far the far side of the face reaches at each, seen by a camera turned az towards her left."""
    a = np.radians(az)
    s = -(X[..., 0] * np.cos(a) + X[..., 1] * np.sin(a))          # to the far side: her right cheek, which is where the face meets the sky
    if face is not None: s = np.where(face, s, -1e9)               # the neck is another line
    z = X[..., 2]
    zz = np.arange(z0, z1, step)
    a, b, p, q = z[:-1], z[1:], s[:-1], s[1:]
    out = np.empty(len(zz))
    for i, h in enumerate(zz):                                    # every meridian crossed at every height
        k = (a - h) * (b - h) <= 0
        k &= (p > -1e8) & (q > -1e8)
        t = (h - a[k]) / np.where(np.abs(b[k] - a[k]) < 1e-9, 1, b[k] - a[k])
        out[i] = (p[k] + (q[k] - p[k]) * t).max() if k.any() else -1e9
    return zz, out


def bend(z, s, soft=3.0):
    """Curvature (1/mm) along the line, smoothed over a few millimetres."""
    p = np.stack([s, z], 1)
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    l = np.arange(0, L[-1], .5)
    q = np.stack([gaussian_filter1d(np.interp(l, L, p[:, i]), soft / .5, mode='nearest') for i in (0, 1)], 1)
    d = np.gradient(q, .5, axis=0); dd = np.gradient(d, .5, axis=0)
    return q, (d[:, 0] * dd[:, 1] - d[:, 1] * dd[:, 0]) / (np.hypot(*d.T) ** 3 + 1e-9)


def dents(z, s, lo=LOW, hi=HIGH):
    """Greatest depth below the convex hull between chin and eye, and where."""
    from scipy.spatial import ConvexHull
    k = (z >= lo) & (z <= hi) & (s > -1e8)
    P = np.stack([s[k], z[k]], 1)
    hull = P[ConvexHull(np.r_[P, [[P[:, 0].min() - 80, lo], [P[:, 0].min() - 80, hi]]]).vertices[ConvexHull(np.r_[P, [[P[:, 0].min() - 80, lo], [P[:, 0].min() - 80, hi]]]).vertices < len(P)]]
    hull = hull[np.argsort(hull[:, 1])]
    e = np.interp(P[:, 1], hull[:, 1], hull[:, 0]) - P[:, 0]
    return float(e.max()), float(P[e.argmax(), 1])


def radius(X, z):
    """Radius of the middle of a level slice (mm), over ±12 mm."""
    f = np.abs(X[..., 0]) < 12
    k = (np.abs(X[..., 2] - z) < 1.2) & f & (X[..., 1] < -30)
    x, y = X[..., 0][k], X[..., 1][k]
    if len(x) < 8: return float('nan')
    c = np.polyfit(np.abs(x) ** 2, y, 1)[0]
    return float(1 / (2 * max(c, 1e-5)))


def report(head, surf=None, turns=TURNS, loud=True):
    X = cloud(surf or head.base)
    face = head.jaw_dist(X[..., 1], X[..., 2]) < np.where(X[..., 2] < 1505, 1.0, 99)
    rows = []
    for az in turns:
        z, s = outline(X, az, face=face)
        d, at = dents(z, s)
        k = (z >= LOW + 3) & (z <= HIGH)
        q, c = bend(z[k], s[k])
        c = c[8:-8]
        big = c[np.abs(c) > .003]
        rows.append((az, d, at, int((np.diff(np.sign(big)) != 0).sum()), float(np.abs(np.diff(c)).max() * 1000)))
        if loud: print('%3d deg  dent %.2f mm at %d   changes of bend %d   sharpest change %.1f' % rows[-1])
    r = {z: radius(X, z) for z in (1600, 1580, 1495, 1480, 1468, 1460)}
    if loud: print('radius of the middle: ' + '  '.join('%d: %.0f' % i for i in r.items()))
    return rows, r


if __name__ == '__main__':
    sys.path.insert(0, '.')
    f = H.Head()
    print('bare'); report(f)
    print('with nose, lips and sockets'); report(f, f.surf, (0, 15, 30, 38, 45, 60))
