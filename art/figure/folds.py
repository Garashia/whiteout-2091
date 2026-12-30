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
                # A wedge: it opens quickly behind the held point and runs out to a hair. Its near side is crisp, the far one a little softer.
                q = np.clip(along, 0, 1)
                w1 = w * .95 * np.clip(q / .30, 0, 1) ** .7 * np.clip((1 - q) / .70, 0, 1) ** .85
                soft = np.maximum(w1 * .30, .9)
                ink = smoothstep(.9, -.9, s) * smoothstep(-w1 - soft, -w1 + soft, s) * (w1 > .5) * np.where((along <= 0) | (along >= 1), 0, 1)
                S[near] = np.minimum(S[near], 1 - np.clip(.30 + h / 9., .35, .85) * ink)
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
        ([(.50, .02), (.34, .12), (.16, .20)], 13 * k, 5.0 * k), ([(.54, .04), (.70, .15), (.88, .21)], -13 * k, 4.6 * k), ([(.46, .11), (.32, .26), (.22, .38)], 10 * k, 3.2 * k),
        ([(.30, .47), (.13, .43 + j(.01)), (-.06, .34)], -12 * k, 4.6 * k), ([(.31, .50), (.47, .47), (.66, .38)], 11 * k, 4.4 * k), ([(.28, .52), (.10, .57 + j(.01)), (-.08, .56)], 9 * k, 3.4 * k),
        ([(.33, .53), (.50, .60), (.70, .64)], -10 * k, 3.6 * k),
        ([(.52, .84), (.28, .905 + j(.01)), (.02, .87)], 9 * k * cuff, 3.6 * k * cuff), ([(.50, .80), (.74, .865), (.98, .82)], -8 * k * cuff, 3.0 * k * cuff)]


def leg(loose=1.0, seed=0, stack=1.0):
    """u 0 = front, .25 = outside, .5 = back, .75 = inside; v 0 hip, 1 hem. The knee bends back; cloth gathers behind it."""
    r = np.random.default_rng(seed)
    j = lambda a: r.uniform(-a, a)
    k, s = loose, stack
    return [
        ([(.76, .10), (.92, .17), (1.10, .18)], 13 * k, 4.6 * k), ([(.73, .13), (.86, .25), (.98, .33)], 11 * k, 3.4 * k), ([(.70, .12), (.56, .21), (.40, .24)], -13 * k, 4.4 * k),
        ([(.32, .46), (.18, .49 + j(.01)), (.02, .46)], -9 * k, 3.2 * k), ([(.30, .50), (.46, .53), (.66, .49)], 12 * k, 4.6 * k), ([(.70, .53), (.86, .555), (1.0, .54)], 8 * k, 2.8 * k),
        ([(.68, .56), (.50, .59), (.30, .56)], -9 * k, 3.6 * k),
        ([(.12, .86 + j(.01)), (.30, .90), (.50, .885)], 9 * k * s, 4 * k * s), ([(.90, .875), (.72, .92), (.52, .91)], -9 * k * s, 4 * k * s), ([(-.10, .925), (.10, .955), (.34, .94)], 8 * k * s, 4.4 * k * s)]


def body(loose=1.0, seed=0, waist=0., chest=1.0, hip=1.0, skirt=0.):
    """u 0 = front middle, .25 = left side, .5 = back; v 0 shoulder, 1 = the seat, on to 1.6 for coats. `waist`: how hard a belt gathers it; `skirt`: long folds that fall from there."""
    r = np.random.default_rng(seed)
    j = lambda a: r.uniform(-a, a)
    k = loose
    out = []
    for m in (lambda p: p, lambda p: [(1 - u, v) for u, v in p]):
        f = 1 if m([(0.1, 0)])[0][0] < .5 else -1
        q = lambda p, w, h: out.append((m([(u + j(.005), v + j(.008)) for u, v in p]), w * f, h))
        q([(.208, .27), (.155, .335), (.09, .35)], 11 * k * chest, 4.0 * k * chest)               # from the armpit over the front
        q([(.215, .31), (.180, .43), (.130, .53)], 10 * k * chest, 3.4 * k * chest)
        q([(.288, .27), (.345, .345), (.415, .365)], -11 * k * chest, 4.0 * k * chest)            # and the back
        q([(.282, .32), (.318, .46), (.370, .57)], -11 * k, 3.4 * k)
        if waist:
            for u, l, h in ((.07, .13, 3.0), (.14, .20, 4.0), (.215, .13, 3.4), (.30, .20, 4.0), (.385, .14, 3.4), (.455, .20, 3.8)):
                q([(u, .645), (u + .003, .645 - l * .5), (u + .014, .645 - l)], 7 * waist, h * waist)
                q([(u + .02, .665), (u + .022, .69 + l * .3), (u + .030, .67 + l * 1.3)], 8 * waist, h * waist)
        else:
            q([(.245, .50), (.20, .59), (.13, .64)], 9 * k, 2.8 * k)
            q([(.265, .52), (.31, .61), (.38, .66)], -9 * k, 2.8 * k)
        if skirt:
            for u, a, b, w in ((.085, .70, 1.05, 6), (.125, 1.62, .92, 10), (.185, .70, 1.22, 8), (.235, 1.62, .84, 12), (.300, .70, 1.12, 7), (.345, 1.62, .98, 11), (.405, .70, 1.25, 8), (.462, 1.62, .90, 10)):
                q([(u, a), (u + .004, lerp(a, b, .5)), (u + .007 * np.sign(a - b), b)], (w if a < b else -w) * skirt, 4.0 * skirt)
    return out
