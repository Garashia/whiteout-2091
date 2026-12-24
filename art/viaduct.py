"""Blender: the four-track superconducting line on its portal frames.

One 120 m module along x, centred between the tracks. Prefixes: `span` for the
city, `bridge` for the tied arches over the canal, `depot` for the end of the
line. Usage: blender -b --factory-startup -P art/viaduct.py
"""
import sys
from math import sin, cos, pi
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from forge import Forge, arch, rect, reset, export, root

TRACKS, DECK = (-27.6, -8.4, 8.4, 27.6), 14.6
CONCRETE, PALE, STEEL, DARK, IRON = 0xa9aba8, 0xbfc1bd, 0xe3e6e4, 0x4a5156, 0x2f3539
CYAN, LAMP = 0x35e6ff, 0xf3ead6
SPANS = ((-60, -40), (-40, 0), (0, 40), (40, 60))


def section(f, x0, x1, ring, tint, kind='panel', bevel=0):
    """Extrude a cross-section, given as (y, z) seen from +x, along the line."""
    f.plate(ring, [], (x1, 0, 0), (0, 1, 0), (0, 0, 1), x1 - x0, tint, kind, bevel)


def girders(f, spans=SPANS):
    for c in TRACKS:
        for x0, x1 in spans:
            a, b = x0 + (.05 if x0 > -60 else 0), x1 - (.05 if x1 < 60 else 0)
            f.group = 'shell'
            section(f, a, b, [(c - 1.55, 12.6), (c + 1.55, 12.6), (c + 2.05, 14.05), (c + 3.5, 14.28), (c + 3.5, DECK), (c - 3.5, DECK), (c - 3.5, 14.28), (c - 2.05, 14.05)], CONCRETE, 'panel', .04)
            for m in (-1, 1):
                section(f, a, b, [(c + m * 3.42 - .09, DECK), (c + m * 3.42 + .09, DECK), (c + m * 3.42 + .09, 15.75), (c + m * 3.42 - .09, 15.75)], PALE, 'panel', .03)
                section(f, a, b, [(c + m * 3.42 - .16, 15.75), (c + m * 3.42 + .16, 15.75), (c + m * 3.42 + .16, 15.87), (c + m * 3.42 - .16, 15.87)], DARK, 'metal')
                # Guide walls carrying the propulsion coils.
                section(f, a, b, [(c + m * 2.12 - .15, DECK), (c + m * 2.12 + .15, DECK), (c + m * 2.12 + .15, 16.0), (c + m * 2.12 - .15, 16.0)], PALE, 'panel', .02)
            section(f, a, b, [(c - 1.3, DECK), (c + 1.3, DECK), (c + 1.15, 15.45), (c - 1.15, 15.45)], CONCRETE)
            section(f, a, b, [(c - .33, 15.45), (c + .33, 15.45), (c + .33, 15.72), (c - .33, 15.72)], 0x8d9296, 'steel')
            f.group = 'detail'
            for k in range(int((b - a) / 1.6)):
                x = a + .8 + k * (b - a - 1.6) / max(1, int((b - a) / 1.6) - 1)
                for m in (-1, 1):
                    f.box(x, c + m * 1.95, 15.05, 1.35, .05, .62, 0x5c656a, 'enamel')
            for x in (a + .02, b - .02):       # Expansion joint plates.
                f.box(x, c, DECK, .22, 6.6, .03, IRON, 'metal')
    # Glazed noise barriers on the two outer edges, and the line of light below them.
    for m in (-1, 1):
        y = m * (27.6 + 3.42)
        f.group = 'shell'
        f.box(0, y, 15.87, 120, .03, 1.75, 0xbfd6dc, 'pane')
        f.box(0, y, 17.62, 120, .12, .09, DARK, 'metal')
        f.box(0, y + m * .13, 14.34, 120, .05, .10, CYAN, 'neon')
        f.box(0, y + m * .11, 14.46, 120, .10, .04, DARK, 'metal')
        for k in range(30):
            f.box(-58 + k * 4, y, 15.87, .12, .16, 1.8, DARK, 'metal')
        f.group = 'detail'
        for k in range(15):
            f.box(-56 + k * 8, y + m * .12, 14.75, .5, .06, .28, DARK, 'enamel')


def frame(f, x):
    """Portal: four legs under one haunched cross-beam."""
    legs, half = (-22, -7, 7, 22), 1.0
    f.group = 'shell'
    low = [(-31, 12.38), (-31, 11.55)]
    for k, y in enumerate(legs):
        low += [(y - half - 2.6 * (1 - sin(pi / 2 * q / 6)), 10.75 - 2.4 * (1 - cos(pi / 2 * q / 6))) for q in range(7)]
        low += [(y - half, .3), (y + half, .3)]
        low += [(y + half + 2.6 * (1 - cos(pi / 2 * q / 6)), 8.35 + 2.4 * sin(pi / 2 * q / 6)) for q in range(7)]
    low += [(31, 11.55), (31, 12.38)]
    section(f, x - .85, x + .85, low, CONCRETE, 'panel', .10)
    for y in legs:
        f.box(x, y, 0, 2.5, 2.8, .34, PALE, 'granite', .04)
        for m in (-1, 1):       # Lamps wash the legs and light the way beneath.
            f.group = 'detail'
            f.box(x, y + m * 1.06, 3.2, .5, .10, .16, DARK, 'metal')
            f.box(x, y + m * 1.12, 3.14, .44, .08, .06, LAMP, 'glow')
        f.tube([(x + .95, y + .45, 12.3), (x + .95, y + .45, .5), (x + 1.25, y + .45, .35)], .07, 0x6f767a, 'copper', 8)
        for z in (2, 5, 8, 11):
            f.box(x + .93, y + .45, z, .10, .24, .05, IRON, 'metal')
        f.group = 'shell'
    for c in TRACKS:
        for m in (-1, 1):
            f.box(x, c + m * 1.0, 12.38, .9, .7, .24, IRON, 'metal')
    for y in (-14.5, 0, 14.5):
        f.box(x, y, 10.62, .24, 4.4, .12, DARK, 'metal')
        f.box(x, y, 10.56, .16, 4.2, .06, LAMP, 'glow')


def span():
    f = Forge()
    girders(f)
    for x in (-40, 0, 40):
        frame(f, x)
    return f


def bridge():
    """Three tied arches carry the line over the canal without a pier in the water."""
    f = Forge()
    girders(f)
    for x in (-40, 40):
        frame(f, x)
    f.group = 'shell'
    rise = lambda x: 13.2 + 15 * (1 - (x / 40) ** 2)
    for k in range(11):        # Floor beams hang from the arches.
        x = -40 + k * 8
        if abs(x) < 40:
            f.box(x, 0, 11.75, .55, 65.6, .80, STEEL, 'enamel', .03)
    n = 28
    for y in (-32.3, 0, 32.3):
        pts = [(-40 + 80 * k / n, y, rise(-40 + 80 * k / n)) for k in range(n + 1)]
        for a, b in zip(pts, pts[1:]):
            f.beam(a, b, .95, STEEL, 'enamel')
        f.box(0, y, 12.55, 80, .6, .85, STEEL, 'enamel', .03)
        for m in (-1, 1):
            f.tube([(px, y + m * .52, pz) for px, _, pz in pts], .055, CYAN, 'neon', 6)
            f.box(m * 40, y, 10.9, 2.4, 1.5, 2.9, CONCRETE, 'panel', .06)
        for k in range(1, 10):
            x = -40 + k * 8
            f.beam((x, y, 13.3), (x, y, rise(x) - .4), .11, DARK, 'metal')
            f.group = 'detail'
            f.box(x, y, 13.3, .34, .34, .5, STEEL, 'enamel', .03)
            f.box(x, y, rise(x) - .95, .34, .34, .5, STEEL, 'enamel', .03)
            f.group = 'shell'
    for x in (-16, 0, 16):
        f.beam((x, -32.3, rise(x) + .1), (x, 32.3, rise(x) + .1), .55, STEEL, 'enamel')
    for x0, x1 in ((-16, 0), (0, 16)):
        for y0, y1 in ((-32.3, 0), (0, 32.3)):
            f.beam((x0, y0, rise(x0)), (x1, y1, rise(x1)), .26, STEEL, 'enamel')
            f.beam((x0, y1, rise(x0)), (x1, y0, rise(x1)), .26, STEEL, 'enamel')
    return f


def depot():
    """Car shed at the end of the line; its mouths face +x."""
    f = Forge()
    f.group = 'shell'
    front = [(-38, 0), (38, 0), (38, 25), *[(38 * cos(pi * k / 24), 25 + 6 * sin(pi * k / 24)) for k in range(1, 24)], (-38, 25)]
    holes = [arch(c, 14.62, 6.8, 6.6, 10, 1.6) for c in TRACKS] + [rect(y, .1, 9, 6.2) for y in (-27, -9, 9, 27)]
    f.plate(front, holes, (50, 0, 0), (0, 1, 0), (0, 0, 1), 1.2, CONCRETE, 'panel', .06)
    for y in (-27, -9, 9, 27):
        f.box(49.3, y, .1, .12, 9, 6.2, 0x59636a, 'sheet')
    for c in TRACKS:
        f.plate(arch(c, 14.5, 7.7, 7.2, 10, 1.8), [arch(c, 14.5, 6.8, 6.72, 10, 1.6)], (50.35, 0, 0), (0, 1, 0), (0, 0, 1), .4, DARK, 'metal')
        f.box(47, c, 14.6, 4, 7, 7.2, 0x0d1114, 'enamel')
    for m in (-1, 1):
        f.box(-5, m * 37.6, 0, 110, .8, 25, PALE, 'sheet')
        f.box(-5, m * 38.04, 21.2, 108, .08, 2.2, 0xffe0b0, 'window')
        for k in range(12):
            f.box(-58 + k * 9.8, m * 38.2, 0, .5, .5, 25, STEEL, 'enamel')
    f.box(-59.6, 0, 0, .8, 75, 25, PALE, 'sheet')
    for k in range(24):
        a, b = pi * k / 24, pi * (k + 1) / 24
        f.poly([(-60, 38.4 * cos(a), 25 + 6.2 * sin(a)), (51, 38.4 * cos(a), 25 + 6.2 * sin(a)), (51, 38.4 * cos(b), 25 + 6.2 * sin(b)), (-60, 38.4 * cos(b), 25 + 6.2 * sin(b))], 0x7c878d, 'sheet', True)
    f.box(50.2, 0, 22.9, .5, 40, .12, CYAN, 'neon')
    for x0, x1 in ((50, 60),):
        for c in TRACKS:
            section(f, x0, x1, [(c - 1.55, 12.6), (c + 1.55, 12.6), (c + 2.05, 14.05), (c + 3.5, 14.28), (c + 3.5, DECK), (c - 3.5, DECK), (c - 3.5, 14.28), (c - 2.05, 14.05)], CONCRETE)
            section(f, x0, x1, [(c - 1.3, DECK), (c + 1.3, DECK), (c + 1.15, 15.45), (c - 1.15, 15.45)], CONCRETE)
    return f


for build in (span, bridge, depot):
    reset()
    name = build.__name__
    made = build().objects(name)
    print(name, sum(len(p.vertices) - 2 for o in made for p in o.data.polygons))
    export('viaduct/' + name, root / 'art/editable/viaduct' / (name + '.blend'))
