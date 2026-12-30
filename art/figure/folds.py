"""Folds, drawn as a costume painter draws them: few, broad, each with one crisp side, starting where cloth is held.

A fold is a line on the unrolled cloth. Across the line the cloth rises softly from one side and falls away sharply
on the other, and that side lies in shadow. Heights are millimetres.
"""
import numpy as np
from scipy.interpolate import CubicSpline
from .core import *


def folds(U, V, strokes, round_mm, long_mm, wrap=True, drawn=False):
    """U in turns, V 0..1 down the piece. strokes: (points [(u, v), ...], width mm, height mm). Width < 0 puts the crisp side on the other hand.
    Returns height in mm and shade; `drawn` asks for the shade as ink: one hard edge along the crest, fading out on the other side."""
    H, S = np.zeros(U.shape), np.ones(U.shape)
    x, y = U * round_mm, V * long_mm
    for pts, w, h in strokes:
        p = np.asarray(pts, float) * [round_mm, long_mm]
        n = 14
        t = chord(p, 1.0)
        p = CubicSpline(t, p, axis=0, bc_type='natural')(np.linspace(0, t[-1], n)) if len(p) > 2 else lerp(p[0], p[1], np.linspace(0, 1, n)[:, None])
        side, w = np.sign(w), abs(w)
        for shift in ((-1, 0, 1) if wrap else (0,)):
            q = p + [shift * round_mm, 0]
            lo, hi = q.min(0) - 3.2 * w, q.max(0) + 3.2 * w
            near = (x > lo[0]) & (x < hi[0]) & (y > lo[1]) & (y < hi[1])
            if not near.any():
                continue
            X = np.stack([x[near], y[near]], -1)
            a, d = q[:-1], np.diff(q, axis=0)
            L = np.linalg.norm(d, axis=1)
            r = X[:, None] - a[None]
            k = np.clip((r * d).sum(-1) / L ** 2, 0, 1)
            e = r - k[..., None] * d
            m = np.linalg.norm(e, axis=-1)
            i = m.argmin(1)
            j = np.arange(len(X))
            s = m[j, i] * np.sign(d[i, 0] * r[j, i, 1] - d[i, 1] * r[j, i, 0]) * side
            along = (i + k[j, i]) / (n - 1)
            fade = np.clip(np.sin(np.pi * (.06 + .88 * along)), 0, 1) ** .8
            # Past the ends of the line nothing is left.
            fade *= np.where((along <= 0) | (along >= 1), np.exp(-(m[j, i] / (w * .5)) ** 2), 1)
            if drawn:
                w1 = w * (.35 + .65 * fade)
                ink = smoothstep(.8, -.8, s) * np.clip(1 + s / (w1 * 1.35), 0, 1) ** .8 * np.clip(fade * 1.25, 0, 1)
                S[near] = np.minimum(S[near], 1 - np.clip(h / 5.0, .35, 1.) * ink)
                continue
            up = np.where(s > 0, np.exp(-(s / w) ** 2), np.exp(-(s / (w * .42)) ** 2))
            dip = np.exp(-((s + w * .85) / (w * .42)) ** 2)
            H[near] += h * fade * (up - .45 * dip)
            S[near] *= 1 - np.clip(.40 * h / 6, 0, .42) * fade * dip
    return H, S


def sleeve(loose=1.0, seed=0, cuff=1.0):
    """u 0 = top of the arm, .25 = front, .5 = underneath, .75 = back; v 0 armhole, 1 wrist. The elbow bends forward."""
    r = np.random.default_rng(seed)
    j = lambda a: r.uniform(-a, a)
    k = loose
    return [
        ([(.52, .04), (.36, .13), (.20, .19)], 17 * k, 5.5 * k), ([(.55, .07), (.70, .15), (.86, .19)], -17 * k, 5 * k), ([(.45, .12), (.30, .23), (.18, .32)], 15 * k, 3.6 * k),
        ([(.62, .16), (.76, .27), (.92, .33 + j(.02))], -15 * k, 3.4 * k),
        ([(.16, .36 + j(.02)), (.30, .44), (.46, .46)], 15 * k, 5 * k), ([(.30, .50), (.12, .47), (-.06, .40 + j(.02))], -14 * k, 4.4 * k), ([(.30, .525), (.46, .53), (.62, .49)], 13 * k, 5 * k),
        ([(.27, .56), (.10, .60), (-.08, .57 + j(.02))], 14 * k, 4.6 * k), ([(.32, .58), (.48, .64), (.66, .66)], -14 * k, 4.2 * k), ([(.24, .64), (.08, .71), (-.10, .72)], 13 * k, 3.4 * k),
        ([(.40, .72), (.20, .79 + j(.02)), (.02, .78)], 13 * k * cuff, 4 * k * cuff), ([(.60, .78), (.78, .85), (.96, .84)], -13 * k * cuff, 4 * k * cuff), ([(.45, .87), (.25, .915), (.04, .89)], 11 * k * cuff, 4.2 * k * cuff), ([(.55, .90), (.74, .945), (.93, .93)], -11 * k * cuff, 3.8 * k * cuff)]


def leg(loose=1.0, seed=0, stack=1.0):
    """u 0 = front, .25 = outside, .5 = back, .75 = inside; v 0 hip, 1 hem. The knee bends back; cloth gathers behind it."""
    r = np.random.default_rng(seed)
    j = lambda a: r.uniform(-a, a)
    k, s = loose, stack
    return [
        ([(.78, .10), (.92, .17), (1.06, .19)], 17 * k, 4.6 * k), ([(.74, .13), (.88, .23), (1.0, .28)], 16 * k, 3.6 * k), ([(.70, .12), (.58, .20), (.44, .23)], -17 * k, 4.6 * k), ([(.02, .05), (.12, .10), (.24, .10)], -15 * k, 3 * k),
        ([(.34, .40 + j(.02)), (.46, .46), (.62, .45)], 16 * k, 4.6 * k), ([(.66, .50), (.50, .52), (.33, .49)], -14 * k, 5 * k), ([(.36, .56), (.52, .56), (.68, .59)], 14 * k, 4.4 * k),
        ([(.30, .52), (.16, .56), (.02, .55)], -14 * k, 3.0 * k), ([(.72, .55), (.86, .58), (.99, .57)], 14 * k, 2.8 * k), ([(.62, .64), (.46, .68), (.28, .67)], 14 * k, 3.0 * k),
        ([(.10, .80 + j(.01)), (.28, .84), (.46, .83)], 13 * k * s, 4 * k * s), ([(.92, .83), (.74, .875), (.56, .87)], -13 * k * s, 4 * k * s), ([(-.06, .89), (.14, .925), (.36, .91)], 12 * k * s, 4.6 * k * s), ([(.98, .93), (.80, .96), (.58, .945)], -11 * k * s, 4.2 * k * s)]


def body(loose=1.0, seed=0, waist=0., chest=1.0, hip=1.0):
    """u 0 = front middle, .25 = left side, .5 = back; v 0 shoulder, 1 = the seat. `waist`: how hard a belt gathers it."""
    r = np.random.default_rng(seed)
    j = lambda a: r.uniform(-a, a)
    k = loose
    out = []
    for m in (lambda p: p, lambda p: [(1 - u, v) for u, v in p]):
        f = 1 if m([(0.1, 0)])[0][0] < .5 else -1
        q = lambda p, w, h: out.append((m([(u + j(.006), v + j(.012)) for u, v in p]), w * f, h))
        q([(.205, .27), (.15, .33), (.085, .35)], 16 * k * chest, 4.4 * k * chest)                # from the armpit over the front
        q([(.215, .32), (.17, .42), (.115, .49)], 17 * k * chest, 3.8 * k * chest)
        q([(.285, .27), (.34, .35), (.40, .38)], -17 * k * chest, 4.6 * k * chest)               # and the back
        q([(.28, .33), (.32, .45), (.375, .53)], -17 * k, 3.6 * k)
        q([(.245, .46), (.20, .56), (.14, .62)], 17 * k, 3.4 * k)
        q([(.265, .50), (.31, .60), (.37, .66)], -17 * k, 3.4 * k)
        if waist:
            for u, l, h in ((.05, .11, 3.6), (.115, .15, 4.6), (.18, .12, 4.0), (.25, .15, 4.6), (.315, .12, 3.8), (.38, .15, 4.6), (.45, .13, 4.0)):
                q([(u + .012, .64 - l), (u + .004, .64 - l * .4), (u, .645)], 11 * waist, h * waist)
                q([(u + .02, .665), (u + .024, .70), (u + .040, .67 + l * 1.5)], 13 * waist, h * waist)
        else:
            q([(.22, .72), (.16, .78), (.09, .79)], 18 * k * hip, 2.8 * k * hip)
            q([(.29, .73), (.35, .80), (.42, .81)], -18 * k * hip, 3.0 * k * hip)
    return out
