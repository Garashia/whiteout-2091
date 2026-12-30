"""Builds: where the joints are, and the form that clothes are cut on.

The form is only a tailor's dummy. It is never put into a file; garments, a head and hands are.
TORSO nets hold seven meridians (front middle, front, front side, side, back side, back, back middle)
in rings from the neck to the seat. Arms and legs are tables of radii along the bone.
"""
import copy
import numpy as np
from scipy.interpolate import CubicSpline
from .core import *

# name of ring, then x, y, z per meridian (left half)
WOMAN = A([
    [(0, -15, 1377), (30, -8, 1383), (47, 8, 1392), (53, 28, 1398), (45, 56, 1401), (26, 72, 1402), (0, 77, 1402)],        # 0 root of the neck
    [(0, -29, 1362), (46, -21, 1367), (80, 2, 1377), (92, 32, 1382), (78, 68, 1384), (44, 86, 1385), (0, 90, 1385)],       # 1 collar bone
    [(0, -46, 1336), (58, -44, 1338), (118, -14, 1356), (143, 27, 1367), (118, 74, 1363), (62, 98, 1354), (0, 101, 1352)],  # 2 shoulders
    [(0, -66, 1298), (62, -67, 1296), (120, -34, 1294), (150, 22, 1296), (122, 78, 1298), (64, 104, 1300), (0, 104, 1300)],  # 3 above the armpit
    [(0, -84, 1254), (62, -92, 1248), (112, -52, 1246), (137, 16, 1246), (112, 74, 1248), (60, 100, 1250), (0, 99, 1250)],   # 4 chest
    [(0, -86, 1216), (60, -92, 1212), (106, -53, 1208), (131, 12, 1206), (106, 68, 1206), (58, 93, 1206), (0, 91, 1206)],    # 5
    [(0, -74, 1164), (56, -72, 1162), (100, -41, 1160), (122, 10, 1158), (98, 60, 1156), (54, 82, 1156), (0, 79, 1156)],     # 6 ribs
    [(0, -66, 1080), (52, -62, 1080), (93, -36, 1080), (112, 9, 1080), (90, 54, 1080), (50, 73, 1080), (0, 70, 1080)],       # 7 waist
    [(0, -73, 1000), (62, -66, 1000), (114, -36, 1000), (139, 14, 1000), (113, 66, 1000), (62, 90, 1000), (0, 86, 1000)],    # 8 hip bone
    [(0, -72, 915), (70, -66, 915), (131, -36, 915), (160, 14, 915), (132, 76, 915), (76, 109, 915), (0, 100, 915)],         # 9 hips
    [(0, -62, 850), (74, -62, 850), (133, -36, 850), (161, 12, 850), (134, 74, 850), (78, 104, 850), (0, 92, 850)]], float)  # 10 seat
MAN = A([
    [(0, -16, 1377), (35, -8, 1384), (55, 10, 1394), (62, 31, 1401), (53, 62, 1404), (30, 80, 1405), (0, 85, 1405)],
    [(0, -33, 1361), (52, -24, 1366), (92, 2, 1378), (106, 34, 1385), (90, 74, 1387), (50, 96, 1388), (0, 101, 1388)],
    [(0, -56, 1333), (68, -54, 1335), (137, -20, 1348), (166, 28, 1360), (136, 82, 1357), (70, 110, 1355), (0, 113, 1353)],
    [(0, -80, 1294), (72, -83, 1292), (142, -44, 1290), (176, 22, 1294), (142, 88, 1298), (74, 116, 1300), (0, 115, 1300)],
    [(0, -92, 1250), (72, -97, 1246), (134, -56, 1244), (164, 18, 1246), (134, 84, 1248), (70, 112, 1250), (0, 110, 1250)],
    [(0, -92, 1206), (68, -94, 1204), (126, -54, 1202), (154, 16, 1202), (126, 78, 1202), (66, 104, 1204), (0, 101, 1204)],
    [(0, -86, 1150), (64, -84, 1150), (117, -48, 1150), (143, 14, 1150), (117, 70, 1150), (62, 94, 1150), (0, 90, 1150)],
    [(0, -80, 1070), (60, -76, 1070), (109, -43, 1070), (133, 14, 1070), (108, 64, 1070), (58, 86, 1070), (0, 82, 1070)],
    [(0, -80, 1000), (62, -75, 1000), (113, -42, 1000), (138, 14, 1000), (113, 68, 1000), (62, 93, 1000), (0, 89, 1000)],
    [(0, -76, 925), (68, -71, 925), (122, -40, 925), (149, 13, 925), (122, 74, 925), (72, 105, 925), (0, 98, 925)],
    [(0, -64, 855), (70, -64, 855), (124, -38, 855), (150, 11, 855), (125, 72, 855), (74, 101, 855), (0, 91, 855)]], float)
# Drawn people are slighter than measured ones: narrow shoulders under a large head, long thin limbs.
SLIGHT = dict(w=[.86, .82, .80, .80, .86, .87, .86, .84, .87, .87, .86], m=[.90, .86, .83, .84, .87, .88, .87, .86, .90, .90, .88])
for _n, _k in ((WOMAN, SLIGHT['w']), (MAN, SLIGHT['m'])):
    _n[..., 0] *= A(_k)[:, None]
    _n[..., 1] = 14 + (_n[..., 1] - 14) * (A(_k)[:, None] * .5 + .47)
RINGS = dict(neck=0, collar=1, shoulder=2, pit=3, chest=4, under=5, ribs=6, waist=7, hipbone=8, hip=9, seat=10)

# along the bone 0..1.. : radius front-back, radius up-down, centre offset
ARM_W = dict(up=[(0, 31, 34), (.2, 31, 32), (.5, 28, 29), (.8, 26, 26), (1, 25, 25)], fore=[(0, 25, 25), (.25, 26, 25), (.6, 22, 20), (1, 18, 15)])
ARM_M = dict(up=[(0, 45, 49), (.2, 43, 46), (.5, 39, 40), (.8, 35, 35), (1, 34, 34)], fore=[(0, 35, 34), (.25, 36, 34), (.6, 30, 28), (1, 26, 20)])
# height share from hip joint to knee, knee to ankle: half width, half depth, centre x offset, centre y offset
LEG_W = dict(up=[(0, 66, 72, 0, 8), (.25, 61, 65, 0, 6), (.5, 53, 56, -1, 3), (.75, 44, 46, -1, 0), (1, 37, 40, 0, 0)], low=[(0, 37, 40, 0, 0), (.25, 38, 43, 1, 9), (.5, 34, 38, 1, 10), (.8, 25, 28, 0, 6), (1, 22, 28, 0, 4)])
LEG_M = dict(up=[(0, 76, 82, 0, 8), (.25, 72, 77, 0, 6), (.5, 64, 68, -1, 3), (.75, 54, 57, -1, 0), (1, 46, 50, 0, 0)], low=[(0, 46, 50, 0, 0), (.25, 48, 53, 1, 10), (.5, 43, 47, 1, 11), (.8, 32, 35, 0, 6), (1, 29, 36, 0, 4)])

JOINTS = dict(Hips=(0, 8, 905), Spine=(0, 12, 1000), Chest=(0, 16, 1130), Neck=(0, 30, 1392), Head=(0, 20, 1466),
              Jaw=(0, 6, 1516), LidL=(37, -60, 1538), LidR=(-37, -60, 1538), Eyes=(0, -52, 1538), MouthL=(14.5, -80, 1487.5), MouthR=(-14.5, -80, 1487.5), BrowL=(38, -66, 1571), BrowR=(-38, -66, 1571), HairL=(66, 10, 1530), HairR=(-66, 10, 1530), HairB=(0, 70, 1535),
              Shoulder=(20, 22, 1360), UpperArm=(111, 24, 1342), UpperLeg=(71, 12, 890), LowerLeg=(72, 3, 476), Foot=(73, 20, 84), Toes=(77, -56, 26))
# knuckle (along the hand, across towards the thumb = -y, up), first bone (direction, length), second bone
HAND = dict(Thumb=((26, -26, -10), (.72, -.62, -.30, 40), 40), Index=((88, -23, 0), (1, -.05, -.10, 41), 41), Middle=((91, -1, 1), (1, 0, -.10, 45), 46), Ring=((87, 18, -1), (1, .05, -.12, 41), 42), Little=((79, 34, -5), (1, .11, -.14, 32), 33))


class Build:
    """One body in millimetres: joints, dummy and hands. `k` scales the reference build of 1680 (woman) or 1690 (man) to the person."""

    def __init__(self, sex='w', tall=1680., head=1.0, shoulder=1.0, chest=1.0, waist=1.0, hips=1.0, limb=1.0, belly=0., bust=1.0, stoop=0., legs=1.0, arms=1.0, hand=1.0, arm=47., neck=1.0, sink=0.):
        self.sex = sex
        T = (WOMAN if sex == 'w' else MAN).copy()
        x, y, z = T[..., 0], T[..., 1], T[..., 2]
        rows = np.arange(len(T))[:, None]
        wx = np.interp(rows, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [neck, lerp(neck, shoulder, .6), shoulder, lerp(shoulder, chest, .5), chest, chest, lerp(chest, waist, .5), waist, lerp(waist, hips, .5), hips, hips])
        x *= wx
        y[:] = 14 + (y - 14) * lerp(1, wx, .8)
        if bust != 1:
            y -= 9 * (bust - 1) * bell(rows, 4.5, 1.2) * bell(np.abs(x), 58, 42) * (y < 0)
        y -= belly * bell(rows, 7.4, 2.0) * smoothstep(20, -50, y) * np.exp(-(x / 105) ** 2)
        J = {k: A(v, float) for k, v in JOINTS.items()}
        if sex == 'm':
            J['UpperArm'][:] = 139, 25, 1338
            J['UpperLeg'][0] = 77
        J['UpperArm'][0] *= shoulder
        J['UpperLeg'][0] *= lerp(1, hips, .6)
        J['LowerLeg'][0] *= lerp(1, hips, .4)
        # Longer or shorter legs move everything above them.
        dz = (legs - 1) * 880
        for n, p in J.items():
            if p[2] < 900:
                p[2] = 84 + (p[2] - 84) * (1 + dz / 806) if p[2] > 84 else p[2]
            else:
                p[2] += dz
        z += dz
        self.legs = dz
        self.k = k = tall / (1680 + dz)
        if stoop:
            lean = lambda P: np.stack([P[..., 0], P[..., 1] - stoop * smoothstep(1050, 1400, P[..., 2] - dz) ** 1.4, P[..., 2] - stoop * .32 * smoothstep(1050, 1400, P[..., 2] - dz)], -1)
            T = lean(T)
            J = {n: (A([p[0], *(p[1:] + A([-stoop * 1.02, -stoop * .34]))]) if p[2] > 1395 + dz else lean(p)) for n, p in J.items()}
        self.head_at = A([0, -stoop * 1.02, dz - stoop * .34]) * k                # shift of a head in reference millimetres
        self.head_k = head
        self.pivot = J['Neck'] * k                                                 # heads grow from the neck
        arm_t, leg_t = (ARM_W, LEG_W) if sex == 'w' else (ARM_M, LEG_M)
        self.arm_t = {s: [(t, a * limb * k, b * limb * k) for t, a, b in v] for s, v in arm_t.items()}
        self.leg_t = {s: [(t, a * limb * k, b * limb * k, c * k, d * k) for t, a, b, c, d in v] for s, v in leg_t.items()}
        self.T = T * k
        J = {n: p * k for n, p in J.items()}
        for n in ('Jaw', 'LidL', 'LidR', 'Eyes', 'MouthL', 'MouthR', 'BrowL', 'BrowR', 'HairL', 'HairR', 'HairB'):
            J[n] = self.pivot + (J[n] - self.pivot) * head - A([0, 0, sink * k])
        J['Head'] = J['Head'] - A([0, 0, sink * k * .5])
        self.sink = A([0, 0, sink * k])                                             # a large head on a small body sits lower on its neck
        self.J = J
        up, fore = (262, 232) if sex == 'w' else (276, 242)
        self.hk = hk = hand * k * (.90 if sex == 'w' else 1.0)
        self.m = dict(joints=J, arm=arm, upper=up * arms * k, fore=fore * arms * k,
                      fingers={f: (A(a) * hk, (*b[:3], b[3] * hk), c * hk) for f, (a, b, c) in HAND.items()})

    def place_head(self, V):
        """From the reference head to this body."""
        return self.pivot + (np.asarray(V) * self.k + self.head_at - self.pivot) * self.head_k - self.sink

    def skull(self):
        """Where the head's own millimetres begin in the game's metres, and how long one of them is: for the corrections in web/figure.js."""
        o, s = self.place_head(A([0, 0, 0.])), self.k * self.head_k
        return [round(float(v), 6) for v in (-o[0] / 1000, o[2] / 1000, o[1] / 1000, s / 1000)]

    def ring(self, name):
        return self.T[RINGS[name] if isinstance(name, str) else name]
