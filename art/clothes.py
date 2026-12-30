"""The clothes themselves, cut from the patterns in tailor.py.

Each function sews one article onto a Suit. The visitor's wardrobe
(wardrobe.py) and the people of the city (people.py) share them.
"""
from tailor import *

SIDES = (-1, 1)


# -- Tops ----------------------------------------------------------------------
def knit(s, aran=False, loose=0.):
    room = lambda z: (.017 + loose + .015 * ease(1.05, .93, z), .015 + loose + .014 * ease(1.05, .93, z))
    cable = (lambda z, u: .0035 * max(0, sin(u * 2 * pi * 11)) * (.6 + .4 * sin(z * 190 + 3 * sin(u * 2 * pi * 11)))) if aran else None
    bodice(s, TOP, ARAN if aran else KNIT, .90, room=room, wrinkle=.005, puff=cable, n=66 if aran else 44, rows=28 if aran else 20)
    hem(s, TOP, RIB, .880, .930, lambda z: (.030 + loose, .027 + loose), .006)
    for side in SIDES:
        sleeve(s, side, TOP, ARAN if aran else KNIT, room=lambda x: .012 + loose + .009 * ease(.3, .48, x), puff=(lambda x, u: .003 * max(0, sin(u * 2 * pi * 5))) if aran else None)
        cuff(s, side, TOP, RIB, .490, .545, .006, .005)
    high_neck(s, TOP, RIB, fold=aran)


def shirt(s, tie=False, zone=INNER, low=.92, tuck=False):
    """`tuck`: worn inside the trousers or the skirt, full above the belt and drawn in under it."""
    low = .972 if tuck else low
    room = lambda z: (.013 + (.006 * ease(1.12, 1.045, z) - .017 * ease(1.040, 1.004, z) if tuck else 0), .011 + (.006 * ease(1.12, 1.045, z) - .015 * ease(1.040, 1.004, z) if tuck else 0))
    bodice(s, zone, SHIRTING, low, room=room)
    for side in SIDES:
        sleeve(s, side, zone, SHIRTING, room=lambda x: .009)
        cuff(s, side, zone, SHIRTING, .505, .545, .004, .003)
    shirt_collar(s, zone)
    placket(s, zone, SHIRTING, room, 1.31, low, wide=.022, out=.002)
    buttons(s, TRIM, room, [z for z in (1.27, 1.19, 1.11, 1.03, .96) if z > low + .03], r=.0055, out=.004)
    if tie:
        necktie(s, room)


def necktie(s, room):
    rows = []
    for z, w in ((1.318, .010), (1.296, .0125), (1.285, .008), (1.20, .015), (1.10, .021), (1.02, .024), (.990, .002)):
        rows.append([on_torso(dx * w, z, room(z), o)[0] for dx, o in ((-1, .004), (-.6, .009), (0, .011), (.6, .009), (1, .004))])
    s.loft(rows, ACCENT, SATIN, closed=False)


def cardigan(s):
    shirt(s)
    room = lambda z: (.026 + .012 * ease(1.05, .93, z), .023 + .014 * ease(1.05, .93, z))
    bodice(s, TOP, KNIT, .885, high=1.318, room=room, wrinkle=.005)
    hem(s, TOP, RIB, .865, .910, lambda z: (.037, .036), .005)
    for side in SIDES:
        sleeve(s, side, TOP, KNIT, reach=.525, room=lambda x: .017 + .005 * ease(.3, .48, x))
        cuff(s, side, TOP, RIB, .478, .528, .012, .005)
        for k in range(1):      # The V of the neck: ribbed bands from the shoulder to the top button.
            rows = []
            for q in range(9):
                z, x = lerp(1.315, 1.105, q / 8), side * lerp(.052, .006, q / 8)
                rows.append([on_torso(x + dx, z, room(z), o)[0] for dx, o in ((-.014, .000), (-.012, .006), (.012, .006), (.014, .000))])
            s.loft(rows, TOP, RIB, closed=False)
    placket(s, TOP, RIB, room, 1.115, .872, wide=.032, out=.005)
    buttons(s, METAL, room, [1.09, 1.035, .98, .925, .885], r=.008, out=.008)


def down_jacket(s, low=.875, hood=True):
    room = lambda z: (.034, .034)
    bodice(s, TOP, DOWN, low, room=room, puff=lambda z, u: .013 * (abs(sin((z - low) * pi / .064)) ** .6 - .7), rows=48, wrinkle=.003)
    hem(s, TRIM, RIB, low - .018, low + .022, lambda z: (.029, .028), .004)
    for side in SIDES:
        sleeve(s, side, TOP, DOWN, room=lambda x: .024, rows=44, puff=lambda x, u: .0105 * (abs(sin((x - .09) * pi / .062)) ** .6 - .7))
        cuff(s, side, TRIM, RIB, .505, .545, .010)
        p, r, u, n = on_torso(side * .088, low + .09, room(1), .016)
        s.box(p, (.006, .11, .006), TRIM, PLAIN, None, (r * cos(.25) + u * sin(.25) * -side).normalized(), (u * cos(.25) + r * sin(.25) * side).normalized())
    high_neck(s, TOP, DOWN, z0=1.300, z1=1.382, rx=.080, ry=.078, fold=False)
    placket(s, TRIM, PLAIN, room, 1.315, low, wide=.016, out=.013)
    if hood:
        hood_down(s, TOP, DOWN, fur=False)


def hood_down(s, zone, fabric, fur=False):
    """A hood lying on the back."""
    rings = []
    for k in range(9):
        t = k / 8
        ring = []
        for i in range(20):
            a = pi * i / 19
            r = lerp(.082, .128, sin(t * pi * .55))
            ring.append(Vector((cos(a) * r * 1.02, -.030 - sin(a) * r * .86 - .012 * sin(t * pi), 1.345 - .135 * t * (.25 + .75 * sin(a)) + .022 * sin(t * pi) * sin(a))))
        rings.append(ring)
    s.loft(rings, zone, fabric, closed=False)
    s.loft([[Vector((p.x * .93, p.y * .93 + .004, p.z + .004)) for p in r] for r in rings], INNER if fur else zone, BOA if fur else WOOL, closed=False, flip=True)
    if fur:
        s.tube([p + Vector((0, 0, .004)) for p in rings[0]], [.017 + .004 * sin(i * 3.1) for i in range(20)], INNER, BOA, sides=8)


def long_coat(s, low=.46, belt=False, collar=True, inner=True):
    room = lambda z: (.026 + .004 * ease(1.2, 1., z), .024)
    if inner:
        shirt_collar(s)
        shirt_front(s, room, 1.10, inner == 'tie')
    bodice(s, TOP, WOOL, .93, room=room)
    flared(s, TOP, WOOL, .945, low, .027, .040)
    for side in SIDES:
        sleeve(s, side, TOP, WOOL, room=lambda x: .017)
        cuff(s, side, TOP, WOOL, .500, .543, .018)
        flap_pocket(s, TOP, WOOL, room, side * .088, .965, slant=-side * .12)
    if collar:
        lapels(s, TOP, WOOL, room)
    placket(s, TOP, WOOL, room, 1.105, .93)
    buttons(s, TRIM, room, [1.080, .985] if belt else [1.075, 1.005], r=.011)
    if belt:
        hem(s, TOP, WOOL, 1.015, 1.055, lambda z: (.032, .030), .005)
        # The buckle is a bent wire with a tongue; the end of the belt runs on through a loop.
        p, r, u, n = on_torso(.004, 1.035, (.034, .032), .012)
        turn = [2 * pi * i / 32 for i in range(33)]
        square = lambda a, w, h: r * (copysign(abs(cos(a)) ** .42, cos(a)) * w) + u * (copysign(abs(sin(a)) ** .42, sin(a)) * h)
        s.tube([p + square(a, .023, .028) for a in turn], .0030, METAL, PLAIN, None, 8, (False, False))
        s.tube([p + r * q + n * d for q, d in ((-.023, .001), (-.010, .0045), (.012, .0045), (.025, .0015))], .0022, METAL, PLAIN, None, 8)
        for x in (.058, .066):
            q, r2, u2, n2 = on_torso(x, 1.035, (.034, .032), .009)
            s.box(q, (.007, .050, .006), TOP, WOOL, None, r2, u2, .5)


def duffle_coat(s, low=.60):
    room = lambda z: (.030, .028)
    bodice(s, TOP, WOOL, .93, room=room)
    flared(s, TOP, WOOL, .945, low, .031, .030)
    for side in SIDES:
        sleeve(s, side, TOP, WOOL, room=lambda x: .020)
        flap_pocket(s, TOP, WOOL, room, side * .088, .955, size=(.085, .034), patch=.095)
        hem_x = lambda x: .022
        cuff(s, side, TOP, WOOL, .525, .545, .021, .003)
    placket(s, TOP, WOOL, room, 1.32, .93, wide=.060)
    hood_down(s, TOP, WOOL)
    high_neck(s, TOP, WOOL, z0=1.300, z1=1.350, rx=.076, ry=.074, fold=False)
    for z in (1.26, 1.17, 1.08, .99):      # Horn toggles on leather loops.
        a, r, u, n = on_torso(-.040, z, room(z), .008)
        b = on_torso(.040, z, room(z), .008)[0]
        s.tube([on_torso(x, z, room(z), .008 + .002 * cos(x * 40))[0] for x in (-.045, -.02, 0, .02, .045)], .0022, TRIM, LEATHER, sides=5)
        for p in (a, b):
            s.box(p, (.026, .026, .004), TRIM, LEATHER, None, r, u, .4)
        c = on_torso(0, z, room(z), .013)[0]
        s.tube([c + r * d for d in (-.021, -.012, 0, .012, .021)], [.003, .0062, .0072, .0062, .003], METAL, PLAIN, sides=12)


def blouson(s, glow=True):
    """Neo Sapporo zip jacket: stand collar, raglan panels and a line of light."""
    room = lambda z: (.030, .029)
    bodice(s, TOP, SATIN, .89, room=room, wrinkle=.0055)
    hem(s, TRIM, RIB, .866, .914, lambda z: (.033, .033), .005)
    for side in SIDES:
        sleeve(s, side, TRIM, SATIN, room=lambda x: .021, wrinkle=.005)
        cuff(s, side, TRIM, RIB, .500, .545, .008, .005)
        for x in (.20, .215) if glow else ():
            cy, cz, ry, rz = along(ARM, x)
            s.tube([(-side * x, cy + cos(a) * (ry + .024), cz + sin(a) * (rz + .024)) for a in (2 * pi * i / 18 for i in range(19))], .0022, GLOW, PLAIN, sides=5, caps=(False, False))
        flap_pocket(s, TRIM, SATIN, room, side * .085, .985, size=(.070, .014), slant=side * .9)
    high_neck(s, TRIM, SATIN, z0=1.300, z1=1.374, rx=.074, ry=.072, fold=False)
    placket(s, TRIM, SATIN, room, 1.32, .875, wide=.014, out=.005)
    if glow:
        s.tube([on_torso(.012, lerp(1.31, .915, k / 14), room(1.), .004)[0] for k in range(15)], .0018, GLOW, PLAIN, sides=5)


def shirt_front(s, room, low, tie=False, zone=INNER):
    """What shows between the lapels: the shirt and the tie, laid on the closed front of the coat. Its edges run under the lapels."""
    lie = lambda z: tuple(q + .0045 for q in room(z))
    rows = []
    for k in range(10):
        z = lerp(1.322, low + .004, (k - 1) / 8) if k else 1.344
        half = lerp(.050, .004, ((1.318 - z) / (1.318 - low)) ** .8 if z < 1.318 else 0) + .008 * (1 - (max(0, k - 1) / 8) ** 3)
        rows.append([on_torso(q * half, z, lie(z), 0)[0] for q in (-1, -.6, -.2, .2, .6, 1)])
    s.loft(rows, zone, SHIRTING, closed=False)
    if tie:
        rows = []
        for z, w in ((1.322, .011), (1.300, .0135), (1.288, .0085), (1.21, .0140), (1.14, .0175), (low + .02, .0190), (low - .004, .0150)):
            rows.append([on_torso(q * min(w, lerp(.050, .004, max(0, (1.318 - z) / (1.318 - low)) ** .8) + .010), z, lie(z), o)[0] for q, o in ((-1, .0005), (-.6, .004), (0, .005), (.6, .004), (1, .0005))])
        s.loft(rows, ACCENT, SATIN, closed=False)
    else:
        buttons(s, zone, lie, [z for z in (1.265, 1.205, 1.145) if z > low + .03], r=.0048, out=.0015)


def jacket(s, tie=True, zone=TOP, vest=False, double=False):
    """Tailored jacket over a shirt."""
    room = lambda z: (.021 + .010 * ease(1.02, .90, z), .019 + .012 * ease(1.02, .90, z))
    shirt_collar(s)
    shirt_front(s, room, 1.055, tie)
    bodice(s, zone, TWILL, .84, room=room)
    for side in SIDES:
        sleeve(s, side, zone, TWILL, reach=.528, room=lambda x: .013)
        cuff(s, side, INNER, TWILL, .515, .547, .005, .003)
        flap_pocket(s, zone, TWILL, room, side * .082, .945, size=(.064, .024))
    lapels(s, zone, TWILL, room, low=1.055, wide=.050)
    placket(s, zone, TWILL, room, 1.06, .845, wide=.022)
    buttons(s, METAL if double else TRIM, room, [1.035, .965], r=.009)
    if double:
        for x in (-.034, .034):
            buttons(s, METAL, room, [1.035, .985, .935], x=x, r=.009, out=.004)


def apron(s, low=.52):
    """Shop apron over whatever is worn beneath."""
    room = lambda z: (.030, .026)
    rows = []
    for k in range(15):
        z = lerp(1.245, .94, k / 14)
        w = lerp(.072, .150, ease(1.16, 1.02, z))
        rows.append([on_torso(w * c, z, room(z), .003)[0] for c in (-1, -.75, -.5, -.25, 0, .25, .5, .75, 1)])
    s.loft(rows, ACCENT, TWILL, closed=False)
    rows = []
    for k in range(11):
        z = lerp(.968, low, k / 10)
        ring = []
        for c in range(17):
            a = pi / 2 + lerp(-1.45, 1.45, c / 16)
            w, b, f = along(TORSO, max(.88, z))
            q = .034 + .030 * k / 10 + .004 * sin(a * 9) * k / 10
            ring.append(Vector((cos(a) * (w + q), (b + f) / 2 + sin(a) * ((f - b) / 2 + q), z)))
        rows.append(ring)
    s.loft(rows, ACCENT, TWILL, hang, closed=False)
    hem(s, ACCENT, TWILL, .952, .984, lambda z: (.036, .036), .003)
    for side in SIDES:
        s.tube([on_torso(side * .066, 1.24, room(1.2), .003)[0], on_torso(side * .070, 1.29, room(1.2), .006)[0], Vector((side * .062, -.02, 1.335)), Vector((side * .03, -.075, 1.315))], .005, ACCENT, TWILL, sides=6)
    flap_pocket(s, ACCENT, TWILL, lambda z: (.040, .038), .0, .90, size=(.15, .010), patch=.10, w=hang)


# -- Below the waist --------------------------------------------------------------
def pleated_skirt(s, low=.34, fabric=CHECK, pleats=24, spread=.100, depth=.016):
    flared(s, LOW, fabric, .990, low, .004, spread, pleats=pleats, depth=depth, n=pleats * 4, rows=12)
    hem(s, LOW, TWILL, .965, 1.005, lambda z: (.006, .005), .004)
    tights(s)


def long_skirt(s, low=.24, fabric=WOOL, spread=.085):
    flared(s, LOW, fabric, .990, low, .012, spread, wrinkle=.007, rows=18)
    hem(s, LOW, TWILL, .965, 1.005, lambda z: (.015, .014), .004)
    tights(s)


def tights(s):
    """Warm leggings, always worn under a skirt."""
    trousers(s, TRIM, KNIT, room=lambda z: .003, low=.075, belt=False, wrinkle=.0012, n=18)


def jeans(s, low=.075):
    trousers(s, LOW, DENIM, room=lambda z: .010 + .004 * ease(.45, .1, z) * (low < .1), low=low, wrinkle=.0036)
    for side in SIDES:
        rows = []
        for z in (.862, .840, .805, .778):
            cx, cy, rx, ry = along(LEG, z)
            rows.append([Vector((side * abs(cx) + cos(a) * (rx + .012), cy + sin(a) * (ry + .012), z)) for a in (-pi / 2 + d for d in (-.42, -.2, 0, .2, .42))])
        s.loft(rows, LOW, DENIM, closed=False)


def slacks(s, wide=False):
    trousers(s, LOW, WOOL if wide else TWILL, room=(lambda z: .014 + .034 * ease(.85, .15, z)) if wide else (lambda z: .013 + .010 * ease(.6, .1, z)), crease=.004, low=.062)


# -- Shoes ----------------------------------------------------------------------
def loafers(s):
    for side in SIDES:
        shoe(s, side, top=.078, sole=.018)


def laced(s):
    for side in SIDES:
        shoe(s, side, top=.086, sole=.020, laces=True)


def sneakers(s):
    for side in SIDES:
        shoe(s, side, top=.090, sole=.028, sole_zone=INNER, laces=True, fabric=TWILL, toe=.006, wide=.010)


def snow_boots(s, high=.25):
    for side in SIDES:
        shoe(s, side, top=.092, sole=.032, shaft=high, fur=True, toe=.008, wide=.012)


def long_boots(s):
    for side in SIDES:
        shoe(s, side, top=.090, sole=.024, shaft=.38)


# -- Around the neck, on the head, in the hand ---------------------------------------
def muffler(s, fringe=True, tail=.30):
    n = 30
    neck = lambda p: {BONES.index('Neck'): .45, BONES.index('UpperChest'): .55}
    for k, (r, z, th, tilt) in enumerate(((.082, 1.335, .030, .10), (.076, 1.368, .026, -.06))):
        ring = [(cos(a) * r, -.012 + sin(a) * r * .95, z + tilt * .1 * sin(a) + .004 * sin(a * 5 + k)) for a in (2 * pi * i / n for i in range(n + 1))]
        s.tube(ring, [th * (1 + .10 * sin(i * 1.9 + k)) for i in range(n + 1)], ACCENT, KNIT, neck, 10, (False, False))
    rows, chest = [], lambda p: None
    for k in range(12):
        z = lerp(1.335, 1.335 - tail, k / 11)
        p, r, u, nn = on_torso(.048 + .006 * sin(k * .7), min(1.30, z), (.034, .034), .012 + .008 * (k < 3))
        p.z = z
        rows.append([p + r * (.036 * c) + nn * (.013 * d) for c, d in ((-1, 0), (-.9, .8), (0, 1), (.9, .8), (1, 0), (.9, -.8), (0, -1), (-.9, -.8))])
    s.loft(rows, ACCENT, KNIT, caps=(True, True))
    for k in range(7 if fringe else 0):
        a = rows[-1][0].lerp(rows[-1][4], (k + .5) / 7)
        s.tube([a, a + Vector((.002 * (k - 3), .002, -.030)), a + Vector((.003 * (k - 3), .001, -.055))], [.0045, .0040, .0015], ACCENT, WOOL, sides=5)


def beanie(s, pompom=True, zone=ACCENT):
    rings = []
    for k in range(12):
        t = k / 11
        el = lerp(radians(12), radians(88), t)
        rings.append([skull(-2 * pi * i / 32, el + .10 * cos(2 * pi * i / 32) * (1 - t), .018 + .012 * sin(t * pi) + .0022 * cos(i * pi / 2)) for i in range(32)])
    s.loft(rings, zone, KNIT, stay, caps=(False, True))
    rings = [[skull(-2 * pi * i / 32, radians(e) + .10 * cos(2 * pi * i / 32), o) for i in range(32)] for e, o in ((1, .014), (2, .025), (10, .030), (19, .028), (21, .018))]
    s.loft(rings, zone, RIB, stay)
    if pompom:
        c = skull(0, pi / 2, .045)
        for k in range(26):
            a, b = 2.4 * k, 1 - 2 * (k + .5) / 26
            d = Vector((cos(a) * sqrt(1 - b * b), sin(a) * sqrt(1 - b * b), b))
            s.tube([c, c + d * .018, c + d * .033], [.010, .011, .003], INNER, WOOL, stay, 5)


def hair_reach(figure, rows, n):
    """How far the hair of the CC0 visitor stands out from the axis of the head, by height and azimuth (0 ahead, positive to her left)."""
    trees = []
    for o in bpy.data.objects:
        if o.type == 'MESH' and any('HAIR' in m.name.upper() for m in o.data.materials if m):
            keep = {k for k, m in enumerate(o.data.materials) if m and 'HAIR' in m.name.upper() and 'HAIR_02' not in m.name.upper()}
            faces = [p.vertices[:] for p in o.data.polygons if p.material_index in keep]
            trees.append(BVHTree.FromPolygons([o.matrix_world @ v.co for v in o.data.vertices], faces))
    out = []
    for z in rows:
        row = []
        for i in range(n):
            a = 2 * pi * i / n
            d, best = Vector((-sin(a), cos(a), 0)), .02
            for t in trees:
                hit = t.ray_cast(Vector((0, -.008, z)) + d * .4, -d, .4)[0]
                if hit:
                    best = max(best, (hit - Vector((0, -.008, z))).length)
            row.append(best)
        for _ in range(3):      # Single locks do not dent the wool.
            row = [max(row[i], (row[i - 1] + 2 * row[i] + row[(i + 1) % n]) / 4) for i in range(n)]
        out.append(row)
    return out


def beret(s, n=72):
    """Knitted as a hand would: a ribbed band, a round of gathers, a bag of soft wool far too wide for the head, and a crown drawn together into
    a stalk. The band sits level with the top of the fringe and dips to her right; the bag stands up a little over her left temple and sinks over
    the band on the right and behind. Nothing in it is flat or round, which is what made the first one look like a plate."""
    levels = [1.500 + .004 * k for k in range(27)]
    reach = hair_reach(s.f, levels, n)
    rnd = Random(5)
    c = Vector((0, -.008, 0))
    turn = lambda i: 2 * pi * i / n
    away = lambda a, b: abs((a * 180 / pi - b + 180) % 360 - 180)

    def on(i, z, off):          # A point standing `off` outside the hair.
        k = max(0, min(len(levels) - 1.001, (z - levels[0]) / .004))
        a, b = reach[int(k)][i], reach[int(k) + 1][i]
        return c + Vector((-sin(turn(i)), cos(turn(i)), 0)) * (a + (b - a) * (k % 1) + off) + Vector((0, 0, z))
    low = [1.5630 + .0075 * cos(turn(i)) + .0085 * sin(turn(i)) for i in range(n)]
    rib = [.0007 * cos(turn(i) * 36) for i in range(n)]
    band = [[on(i, low[i] + dz, off + (rib[i] if k > 1 else 0)) for i in range(n)] for k, (dz, off) in enumerate(((.006, -.003), (.001, .001), (-.001, .0045), (.003, .0072), (.009, .0078), (.0155, .0068), (.0205, .0050)))]
    s.loft(band, ACCENT, RIB, stay)
    base = band[-1]
    droop = [exp(-(away(turn(i), 236) / 80) ** 2) for i in range(n)]       # The side it falls to: right and behind.
    lean = [exp(-(away(turn(i), 42) / 58) ** 2) for i in range(n)]         # Over the left temple it stands up instead.
    top = Vector((.015, -.030, 1.6560))
    ph, x = [], 0.
    for i in range(n):
        x += rnd.uniform(.6, 1.4)
        ph.append(x)
    ph = [p / x * 2 * pi for p in ph]
    columns = []
    for i in range(n):
        b, d, e = base[i], droop[i], lean[i]
        r = Vector((-sin(turn(i)), cos(turn(i)), 0))
        out, sink = .015 + .031 * d + .006 * e, -.008 + .034 * d - .004 * e
        up = lambda v: Vector((0, 0, v))
        rim = b.z + .034 - sink * .48
        inner = lambda q, lift: (b + r * out * .5).lerp(top, q) * 1 + up(lerp(rim, top.z, q) + lift - lerp(b.z, top.z, q))
        ctl = [b, b + r * out * .62 + up(.001 - sink * .55), b + r * out + up(.014 - sink * .70), b + r * out * .86 + up(.034 - sink * .48 + .006 * e),
               inner(.34, .013 + .004 * e - .003 * d), inner(.64, .010 - .002 * d), inner(.89, .0015), top + r * .004 - up(.002)]
        column = []
        for k in range(1, 27):
            t = k / 26 * (len(ctl) - 1)
            m = min(len(ctl) - 2, int(t))
            p0, p1, p2, p3, u = ctl[max(0, m - 1)], ctl[m], ctl[m + 1], ctl[min(len(ctl) - 1, m + 2)], t - m
            column.append(.5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
        columns.append(column)
    hump = lambda t, m, w: exp(-((t - m) / w) ** 2)
    rings = [base]
    for k in range(26):
        t, ring = (k + 1) / 26, []
        for i in range(n):
            p = columns[i][k]
            u = (columns[(i + 1) % n][k] - columns[i - 1][k]).normalized()
            v = (columns[i][min(25, k + 1)] - (columns[i][k - 1] if k else base[i])).normalized()
            q = v.cross(u).normalized()
            if q.dot(p - Vector((0, -.02, 1.585))) < 0:
                q = -q
            fold = .0017 * cos(ph[i] * 23) * hump(t, .11, .11) + (.25 + .95 * droop[i]) * .0045 * cos(ph[i] * 8 + 1.1 + 1.2 * t) * hump(t, .34, .20) \
                + .0026 * cos(ph[i] * 5 + 4 - 1.5 * t) * hump(t, .45, .24) + .0016 * cos(turn(i) * 12 + t * 2.6) * hump(t, .86, .10)
            ring.append(p + q * fold)
        rings.append(ring)
    s.loft(rings, ACCENT, KNIT, stay, caps=(False, True))
    s.tube([top - Vector((0, 0, .003)), top + Vector((.0005, 0, .005)), top + Vector((.002, -.001, .010)), top + Vector((.004, -.001, .014))], [.0046, .0037, .0033, .0024], ACCENT, KNIT, stay, 8)


def cap(s, zone=TOP, band=TRIM, badge=True, soft=False):
    """Peaked cap: station staff and drivers. `soft` makes a flat cap."""
    c = Vector((0, -.012, 1.548))
    lean = lambda p: Vector((p.x, p.y, p.z + (p.y + .012) * -.16))
    prof = ((.103, -.010), (.106, .022), (.128, .046), (.130, .056), (.100, .066), (.012, .070)) if not soft else ((.104, -.012), (.122, .010), (.124, .026), (.100, .044), (.050, .052), (.010, .053))
    rings = [[lean(c + Vector((cos(a) * r, sin(a) * r * 1.07 + (.010 if soft else 0), z))) for a in (2 * pi * i / 30 for i in range(30))] for r, z in prof]
    s.loft(rings, zone, WOOL if soft else TWILL, stay, caps=(False, True))
    if not soft:
        s.loft([[lean(c + Vector((cos(a) * r, sin(a) * r * 1.07, z))) for a in (2 * pi * i / 30 for i in range(30))] for r, z in ((.104, -.012), (.1075, -.010), (.1085, .018), (.106, .021))], band, RIB, stay)
    rows = []
    for k in range(5):
        t = k / 4
        rows.append([lean(c + Vector((cos(a) * (.104 + .046 * t * sin(a) ** .8), sin(a) * (.110 + .050 * t), -.008 - .024 * t * sin(a)))) for a in (lerp(.42, pi - .42, i / 14) for i in range(15))])
    s.loft([*rows, *[[p + Vector((0, -.001, -.004)) for p in r] for r in rows[::-1]]], band if not soft else zone, LEATHER if not soft else WOOL, stay, closed=False)
    if badge and not soft:
        p = lean(c + Vector((0, .118, .030)))
        s.box(p, (.024, .024, .006), METAL, PLAIN, stay, (1, 0, 0), (0, -.1, 1), .5)


def glasses(s, zone=TRIM):
    for sx in SIDES:
        c = Vector((sx * .040, .101, 1.443))
        ring = [c + Vector((cos(a) * .0265, -.45 * abs(cos(a) * .0265 + sx * .012) * .5, sin(a) * .0205)) for a in (2 * pi * i / 20 for i in range(21))]
        s.tube(ring, .0016, zone, PLAIN, stay, 5, (False, False))
        s.tube([c + Vector((sx * .026, -.008, .004)), Vector((sx * .092, .050, 1.448)), Vector((sx * .104, -.004, 1.450))], .0015, zone, PLAIN, stay, 5)
    s.tube([(-.015, .102, 1.446), (0, .106, 1.449), (.015, .102, 1.446)], .0016, zone, PLAIN, stay, 5)


def bag(s, side=1, kind='tote'):
    """Carried in the hand (side 1 is the figure's left). The rest pose holds the arm out along X."""
    hand = BONES.index('LR'[side < 0] + '_Hand')
    w = lambda p: {hand: 1.}
    # The arm hangs down in use: along the arm (X) is down, so a bag extends outwards here.
    x0, y, z = -side * .600, .022, 1.235
    if kind == 'tote':
        size = (.30, .27, .10)
    elif kind == 'case':
        size = (.36, .25, .085)
    else:
        size = (.23, .29, .10)
    c = Vector((x0 - side * (.085 + size[1] / 2), y, z))
    s.box(c, (size[0], size[1], size[2]), ACCENT if kind != 'case' else SHOE, LEATHER if kind == 'case' else TWILL, w, (0, 1, 0), (side, 0, 0), .22)
    for d in SIDES:
        off = Vector((0, 0, d * size[2] * .30))
        s.tube([Vector((x0 - side * .090, y - .055, z)) + off, Vector((x0 - side * .02, y - .045, z)) + off * .7, Vector((x0 + side * .000, y, z)) + off * .4, Vector((x0 - side * .02, y + .045, z)) + off * .7, Vector((x0 - side * .090, y + .055, z)) + off], .0052, SHOE, LEATHER, w, 6)
    if kind == 'case':
        s.box(c + Vector((side * .06, 0, size[2] / 2)), (.05, .026, .006), METAL, PLAIN, w, (0, 1, 0), (side, 0, 0))


def backpack(s, zone=ACCENT):
    back = lambda p: {BONES.index('UpperChest'): .55, BONES.index('Chest'): .45}
    s.box((0, -.175, 1.145), (.255, .37, .150), zone, TWILL, back, (-1, 0, 0), (0, 0, 1), .42)
    s.box((0, -.262, 1.085), (.200, .17, .050), zone, TWILL, back, (-1, 0, 0), (0, 0, 1), .45)
    s.box((0, -.290, 1.120), (.060, .010, .006), METAL, PLAIN, back, (-1, 0, 0), (0, 0, 1))
    s.box((0, -.180, 1.322), (.245, .055, .150), TRIM, TWILL, back, (-1, 0, 0), (0, 0, 1), .45)
    for side in SIDES:
        s.tube([(side * .070, -.105, 1.30), (side * .078, -.060, 1.342), (side * .080, .000, 1.345), on_torso(side * .082, 1.27, (.036, .036), .008)[0], on_torso(side * .092, 1.16, (.036, .036), .008)[0], (side * .150, .010, 1.06), (side * .110, -.110, 1.01)], .0125, TRIM, TWILL, None, 6, squash=.5)


def scarf_tie(s):
    """Small silk scarf of the department store's staff."""
    s.tube([(cos(a) * .066, -.012 + sin(a) * .066, 1.335 - .010 * sin(a)) for a in (2 * pi * i / 22 for i in range(23))], .0125, ACCENT, SATIN, lambda p: {BONES.index('Neck'): .5, BONES.index('UpperChest'): .5}, 8, (False, False))
    for d in SIDES:
        a = on_torso(.030, 1.305, (.022, .022), .012)[0]
        s.tube([a, a + Vector((d * .020 + .012, .010, .006)), a + Vector((d * .044 + .014, .006, -.018))], [.008, .015, .004], ACCENT, SATIN, None, 7, squash=.45)


def brooch(s):
    p, r, u, n = on_torso(-.075, 1.215, (.026, .024), .004)
    for k in range(6):
        d = r * cos(k * pi / 3) + u * sin(k * pi / 3)
        s.tube([p + n * .002, p + d * .016 + n * .002], [.0022, .0012], METAL, PLAIN, None, 5)
        for q in SIDES:
            e = r * cos(k * pi / 3 + q * .55) + u * sin(k * pi / 3 + q * .55)
            s.tube([p + d * .009 + n * .002, p + d * .009 + e * .007 + n * .002], .0011, METAL, PLAIN, None, 4)
    s.box(p + n * .003, (.007, .007, .004), GLOW, PLAIN, None, r, u, .5)


# -- Hair --------------------------------------------------------------------------
def hair_short(s, part=.4):
    scalp(s, front=radians(50))
    comb(s, [(-1.0, .55, 12, radians(24), 0, .024, .015, part), (.55, 1.25, 5, radians(16), 0, .024, .013, .25), (1.15, 2.2, 8, radians(-7), 0, .026, .008, .10), (-2.2, -1.0, 9, radians(-7), 0, .026, .008, -.10), (2.1, 4.2, 14, radians(-25), 0, .028, .010, .0)], crown=(.25, radians(70)))


def hair_crop(s):
    """Thinning and close-cut."""
    scalp(s, front=radians(56), out=.006)
    comb(s, [(1.05, 2.3, 9, radians(-6), 0, .022, .006, .08), (-2.3, -1.05, 9, radians(-6), 0, .022, .006, -.08), (2.2, 4.1, 13, radians(-24), 0, .024, .006, 0), (-.95, .95, 10, radians(47), 0, .022, .008, .5)], crown=(0, radians(75)))


def hair_bob(s, fringe=6, length=.06):
    scalp(s)
    comb(s, [(-.72, .72, 13, radians(fringe), 0, .023, .012, .06), (.70, 1.5, 6, radians(-10), length + .03, .032, .014, .0), (-1.5, -.70, 6, radians(-10), length + .03, .032, .014, 0), (1.45, 4.83, 20, radians(-26), length, .040, .016, 0)])


def hair_long(s, fringe=8, length=.27):
    scalp(s)
    comb(s, [(-.70, .15, 9, radians(fringe), 0, .024, .013, -.18), (.15, .72, 6, radians(fringe), 0, .024, .013, .2), (.70, 1.55, 6, radians(-12), length * .62, .032, .013, 0), (-1.55, -.70, 6, radians(-12), length * .62, .032, .013, 0), (1.5, 4.78, 20, radians(-24), length, .042, .014, 0)])


def hair_tail(s, fringe=9, high=True, length=.30):
    """Drawn back into a tail."""
    scalp(s, nape=radians(-28), out=.006)
    knot = skull(pi, radians(26 if high else -6), .030)
    comb(s, [(-.72, .72, 12, radians(fringe), 0, .023, .012, .10), (.74, 1.05, 2, radians(-14), .070, .018, .012, 0), (-1.05, -.74, 2, radians(-14), .070, .018, .012, 0)])
    for k in range(26):
        az = lerp(.62, 2 * pi - .62, (k + .5) / 26)
        el = lerp(radians(34), radians(-24), .5 - .5 * cos(az * 1.))
        a = skull(az, el, .006)
        m = skull(lerp(az, pi, .55), lerp(el, radians(26 if high else -6), .5), .012)
        lock(s, [a, m, knot], .034, .009, tip=.5, steps=6)
    s.tube([knot + Vector((0, .008, .003)), knot + Vector((0, -.012, .000))], .017, ACCENT, KNIT, stay, 10)
    for k in range(11):
        a = 2 * pi * k / 11
        d = Vector((cos(a), 0, sin(a)))
        lock(s, [knot + d * .006, knot + Vector((0, -.045, .006)) + d * .020, knot + Vector((0, -.066, -length * .45)) + d * .024, knot + Vector((0, -.050, -length)) + d * .010], .030, .012, steps=9)


def hair_bun(s, fringe=26):
    scalp(s, nape=radians(-28), out=.006)
    knot = skull(pi, radians(-2), .028)
    comb(s, [(-1.0, .25, 9, radians(fringe), 0, .026, .012, -.55), (.25, .9, 4, radians(fringe - 6), 0, .026, .012, .4)], crown=(.25, radians(62)))
    for k in range(26):
        az = lerp(.60, 2 * pi - .60, (k + .5) / 26)
        el = lerp(radians(36), radians(-22), .5 - .5 * cos(az))
        lock(s, [skull(az, el, .006), skull(lerp(az, pi, .55), lerp(el, radians(-2), .5), .010), knot], .034, .009, tip=.5, steps=6)
    for k in range(9):
        a = 2 * pi * k / 9
        c = [knot + Vector((cos(a + t * 2.2) * .030 * sin(.35 + t * 1.3), -.016 - .020 * cos(t * 1.6), sin(a + t * 2.2) * .030 * sin(.35 + t * 1.3))) for t in (0, .4, .8, 1.2, 1.6)]
        lock(s, c, .024, .012, tip=.6, steps=6)


def hair_perm(s):
    """Set waves of an older lady."""
    scalp(s, front=radians(44), out=.010)
    for ring, (el, n) in enumerate(((80, 4), (62, 9), (43, 13), (24, 14), (6, 13), (-12, 11))):
        for k in range(n):
            az = 2 * pi * (k + .5 * (ring % 2)) / n
            f = .5 + .5 * cos(az)
            if el < lerp(-30, 34, f ** 1.3):
                continue
            c = skull(az, radians(el), .010)
            out = (c - SKULL[0]).normalized()
            t = out.cross(Vector((0, 0, 1)) if abs(out.z) < .9 else Vector((1, 0, 0))).normalized()
            b = out.cross(t)
            pts = [c + (t * cos(a) + b * sin(a)) * lerp(.022, .010, a / 5.6) + out * .010 * a / 5.6 for a in (0, 1.4, 2.8, 4.2, 5.6)]
            lock(s, pts, .022, .013, tip=.5, steps=7)


def hair_braids(s):
    scalp(s)
    comb(s, [(-.72, .72, 12, radians(7), 0, .024, .012, .05), (.74, 2.9, 11, radians(-20), 0, .036, .010, .15), (-2.9, -.74, 11, radians(-20), 0, .036, .010, -.15)])
    for sx in SIDES:
        a = Vector((sx * .082, -.050, 1.405))
        for k in range(8):
            z = -.024 * k
            p = a + Vector((sx * (.018 + .010 * sin(k * .4)), .022 * ease(0, 5, k), z))
            q = (-1) ** k
            lock(s, [p + Vector((-.012 * q, 0, .014)), p + Vector((.004 * q, .010, 0)), p + Vector((.010 * q, 0, -.020))], .026, .018, tip=.6, steps=4)
        s.tube([a + Vector((sx * .026, .024, -.196)), a + Vector((sx * .026, .024, -.206))], .012, ACCENT, KNIT, stay, 8)
        lock(s, [a + Vector((sx * .026, .024, -.200)), a + Vector((sx * .027, .026, -.225)), a + Vector((sx * .026, .024, -.250))], .026, .016, steps=4)


def beard(s, full_=False):
    for k in range(9 if full_ else 6):
        x = lerp(-.020, .020, (k + .5) / (9 if full_ else 6))
        lock(s, [(x * .5, .1015, 1.4075), (x, .1005, 1.4035), (x * 1.25, .0975, 1.3985)], .008, .004, tip=.4, steps=3)
    if full_:
        for k in range(19):
            a = lerp(-1.45, 1.45, k / 18)
            p = Vector((sin(a) * .075, .012 + cos(a) * .076, 1.392 + .036 * abs(sin(a)) ** 2.))
            lock(s, [p + Vector((0, 0, .010)), p + Vector((sin(a) * .004, .005, -.012)), p + Vector((sin(a) * -.002, .002, -.036))], .019, .009, tip=.3, steps=4)


def headphones(s):
    """Over the ears, the band clear of the hair, with a ring of light on each cup."""
    mid = Vector((0, -.012, 1.462))
    arc = lambda t, r: mid + Vector((sin(t) * lerp(.140, r, cos(t) ** 2), 0, cos(t) * r))
    band = [arc(lerp(-1.36, 1.36, i / 34), .166) for i in range(35)]
    for dy in (-.008, .008):
        s.tube([p + Vector((0, dy, 0)) for p in band], .0050, ACCENT, LEATHER, stay, 8)
    s.tube(band[9:26], .0118, TRIM, LEATHER, stay, 10, squash=.62)
    for side in SIDES:
        c = Vector((side * .126, -.012, 1.446))

        def disk(out, ry, rz, n=30):
            return [c + Vector((side * out, cos(a) * ry, sin(a) * rz)) for a in (2 * pi * i / n for i in range(n))]

        s.loft([disk(-.010, .036, .045), disk(-.004, .047, .057), disk(.008, .048, .058), disk(.012, .041, .050)], TRIM, LEATHER, stay, caps=(True, False))
        s.loft([disk(.010, .042, .051), disk(.018, .046, .056), disk(.031, .043, .053), disk(.037, .030, .038)], ACCENT, PLAIN, stay, caps=(False, True))
        s.tube(disk(.0375, .023, .029) + disk(.0375, .023, .029)[:1], .0035, GLOW, PLAIN, stay, 6, (False, False))
        s.loft([disk(.036, .012, .015), disk(.041, .010, .013)], METAL, PLAIN, stay, caps=(False, True))
        top = arc(side * 1.36, .166)
        s.tube([top, top + Vector((side * .010, 0, -.020)), c + Vector((side * .030, 0, .044))], .0042, METAL, PLAIN, stay, 8)


def ball(s, at, r, zone, fabric, w, seed=0, n=16):
    """A pompom: a fleecy sphere."""
    rings = []
    for k in range(1, 8):
        a = pi * k / 8
        rings.append([at + Vector((cos(b) * sin(a), sin(b) * sin(a), cos(a))) * (r * (1 + .12 * noise.noise(Vector((b * 5, a * 5, seed))))) for b in (2 * pi * i / n for i in range(n))])
    s.loft(rings, zone, fabric, w, caps=(True, True))


def paw(s, x, z, room, size=1., w=None):
    """A paw print on the front: one broad pad and four beans, a little raised."""
    def pad(dx, dz, rx, rz, deep):
        p, right, up, n = on_torso(x + dx * size, z + dz * size, room(z + dz * size), .007)
        rings = [[p + n * out + right * (cos(a) * rx * size * k) + up * (sin(a) * rz * size * k) for a in (2 * pi * i / 16 for i in range(16))] for k, out in ((1., 0.), (.86, deep * .7), (.5, deep))]
        s.loft(rings, INNER, KNIT, w, caps=(False, True))

    pad(0, -.006, .020, .016, .006)
    for dx, dz, r in ((-.024, .012, .0082), (-.0085, .025, .0090), (.0085, .025, .0090), (.024, .012, .0082)):
        pad(dx, dz, r, r * 1.15, .005)


def cat_jacket(s):
    """A big fleece parka: sleeves past the wrists, paws on the pockets, pompoms on the strings."""
    room = lambda z: (.022 + .009 * ease(1.0, .86, z), .030 + .012 * ease(1.05, .80, z))
    # Below the waist it moves exactly as the skirt under it does, so that neither cuts the other.
    loose = lambda p: hang(p) if p.z < 1.0 else None
    bodice(s, TOP, WOOL, .800, room=room, wrinkle=.0055, rows=24, w=loose)
    hem(s, TRIM, RIB, .772, .826, lambda z: (.034, .040), .007, w=hang)
    for side in SIDES:
        sleeve(s, side, TOP, WOOL, reach=.585, room=lambda x: .016 + .014 * ease(.20, .50, x) + .006 * ease(.50, .58, x), rows=26)
        cuff(s, side, TOP, RIB, .555, .602, .022, .006)
        x = .575
        cy, cz, ry, rz = along(ARM, x)
        s.tube([(-side * x, cy + cos(a) * (ry + .030), cz + sin(a) * (rz + .030)) for a in (2 * pi * i / 20 for i in range(21))], .0042, TRIM, RIB, sides=6, caps=(False, False))
    high_neck(s, TOP, KNIT, z0=1.296, z1=1.338, rx=.070, ry=.068, fold=False)
    placket(s, TRIM, RIB, room, 1.318, .815, wide=.018, out=.006, w=loose)
    s.box(on_torso(0, 1.255, room(1.255), .016)[0], (.008, .026, .006), METAL, PLAIN, None, (1, 0, 0), (0, 0, 1), .4)
    for side in SIDES:
        x, z = side * .083, .918
        rows = [[on_torso(x + side * dx, zz, room(zz), o)[0] for dx, o in ((-.046, .001), (-.040, .006), (0, .0075), (.040, .006), (.046, .001))] for zz in (lerp(.862, .985, k / 6) for k in range(7))]
        s.loft(rows, TOP, WOOL, hang, closed=False)
        s.tube([on_torso(x + side * dx, .985, room(.985), .0085)[0] for dx in (-.046, -.02, .0, .02, .046)], .0042, TRIM, RIB, hang, 6)
        paw(s, x, .917, room, 1.05, hang)
        # Strings and pompoms, lying on the zip's two sides.
        front = lambda xx, zz: on_torso(xx, zz, room(zz), .013)[0]
        string = [front(side * lerp(.036, .048, k / 5), lerp(1.300, 1.170, k / 5)) for k in range(6)]
        s.tube(string, .0032, TRIM, WOOL, None, 6)
        ball(s, string[-1] + Vector((0, .006, -.015)), .018, INNER, BOA, None, side)


def ears(s, base, up, forward, size=1.):
    """One cat ear: a soft triangle with a pink middle."""
    up, forward = up.normalized(), forward.normalized()
    wide = up.cross(forward).normalized()
    front = wide.cross(up).normalized()
    if front.dot(forward) < 0:
        front = -front

    def slice_(t, w, d, out=0.):
        c = base + up * (.072 * size * t) + front * out
        return [c + wide * (cos(a) * w * size) + front * (sin(a) * d * size) for a in (2 * pi * i / 20 for i in range(20))]

    s.loft([slice_(t, w, d) for t, w, d in ((-.10, .044, .022), (.18, .038, .019), (.46, .028, .015), (.72, .017, .010), (.92, .008, .006), (1.0, .002, .002))], TOP, WOOL, stay, caps=(False, True))
    s.loft([slice_(t, w, .0022, d * size) for t, w, d in ((.12, .026, .0195), (.34, .021, .0170), (.58, .013, .0132), (.80, .002, .0092))], INNER, BOA, stay, caps=(True, True))


def cat_hood_up(s):
    """The parka's hood, up. The hair underneath is tucked away by web/avatar.js."""
    n = 48
    # z, radius to the front, side and back; `gap` is half the opening for the face, in radians.
    rows = [(1.296, .086, .104, .106, 0), (1.322, .086, .098, .106, 0), (1.348, .098, .106, .116, .30),
            (1.370, .110, .114, .128, .56), (1.394, .123, .126, .140, .80), (1.425, .130, .134, .151, .90),
            (1.460, .134, .139, .158, .97), (1.495, .135, .140, .160, .97), (1.530, .133, .138, .158, .90),
            (1.560, .127, .130, .150, .74), (1.585, .115, .116, .135, .50), (1.605, .096, .096, .113, .22),
            (1.623, .070, .070, .084, 0), (1.636, .042, .042, .050, 0), (1.643, .006, .006, .006, 0)]
    weight = lambda p: {BONES.index('Head'): ease(1.30, 1.40, p.z), BONES.index('UpperChest'): 1 - ease(1.30, 1.40, p.z)}

    def point(row, a, less=0.):
        z, front, side, back, _ = row
        f = cos(a)
        r = lerp(side, front if f > 0 else back, abs(f) ** 1.6) - less
        r *= 1 + .014 * noise.noise(Vector((a * 2.3, z * 40, abs(sin(a)))))
        r *= 1 + .022 * sin(a * 9) * ease(1.37, 1.30, z)
        return Vector((sin(a) * r, -.012 + cos(a) * r, z))

    def shell(less):
        return [[point(row, lerp(row[4], 2 * pi - row[4], i / n), less) for i in range(n + 1)] for row in rows]

    s.loft(shell(0.), TOP, WOOL, weight, closed=False)
    s.loft(shell(.006), INNER, BOA, weight, closed=False, flip=True)
    opening = [r for r in rows if r[4]]
    under = [point(rows[2], lerp(-.30, .30, i / 6), .003) for i in range(7)]
    crown = [point(rows[11], lerp(.22, -.22, i / 4), .003) for i in range(5)]
    edge = under[3:] + [point(r, r[4], .003) for r in opening] + crown + [point(r, -r[4], .003) for r in opening][::-1] + under[:4]
    s.tube(edge, .0105, TRIM, BOA, weight, 10, (False, False))
    for side in SIDES:
        ears(s, Vector((side * .074, -.008, 1.600)), Vector((side * .42, .04, .90)), Vector((0, 1, 0)), 1.08)


def cat_hood_down(s):
    """The same hood lying on the back, ears and all."""
    back = lambda x, z: on_torso(x, z, (.024, .024 + .012 * ease(1.33, 1.20, z)), 0., back=True)[0]
    w = lambda p: {BONES.index('UpperChest'): .8, BONES.index('Neck'): .2}
    shape = ((1.340, .072, .006), (1.318, .102, .026), (1.286, .118, .040), (1.248, .114, .044), (1.210, .094, .036), (1.175, .060, .022), (1.150, .020, .006))
    n = 24
    rows = []
    for z, half, deep in shape:
        outer = [back(half * u, z) + Vector((0, -deep * sqrt(max(0., 1 - u * u)) - .004, 0)) for u in (lerp(-1, 1, i / n) for i in range(n + 1))]
        inner = [back(half * u, z) + Vector((0, -.001, 0)) for u in (lerp(1, -1, i / n) for i in range(n + 1))]
        rows.append(outer + inner)
    s.loft(rows, TOP, WOOL, w, caps=(True, True))
    s.tube([back(.078 * u, 1.338) + Vector((0, -.006, .002 * (1 - u * u))) for u in (lerp(-1, 1, i / 16) for i in range(17))], .0075, TRIM, BOA, w, 10)
    for side in SIDES:
        base = back(side * .062, 1.232) + Vector((0, -.042, 0))
        ears_at = len(s.meta)
        ears(s, base, Vector((side * .55, -.02, -.83)), Vector((0, -1, -.05)), .86)
        for m in s.meta[ears_at:]:
            m[2] = w(None)


# -- Neo Sapporo armour --------------------------------------------------------------
def outward(s, first, away):
    """Turns the faces made since `first` so that they look along `away(centre)`."""
    s.bm.faces.ensure_lookup_table()
    new = [s.bm.faces[k] for k in range(first, len(s.bm.faces))]
    for f in new:
        f.normal_update()
    if sum(f.normal.dot(away(f.calc_center_median())) * f.calc_area() for f in new) < 0:
        bmesh.ops.reverse_faces(s.bm, faces=new)


def panel(s, outline, room, high, zone, fabric=LEATHER, back=False, lit=True):
    """A raised plate on the body: `outline` is a ring of (x, z), with a line of light round it."""
    cx, cz = (sum(q[k] for q in outline) / len(outline) for k in (0, 1))
    fine = [(lerp(a[0], b[0], k / 4), lerp(a[1], b[1], k / 4)) for a, b in zip(outline, outline[1:] + outline[:1]) for k in range(4)]
    ring = lambda k, out: [on_torso(cx + (x - cx) * k, cz + (z - cz) * k, room, out, back=back)[0] for x, z in fine]
    first = len(s.bm.faces)
    s.loft([ring(1., .001), ring(.96, high * .8), ring(.88, high), ring(.5, high * 1.12), ring(.06, high * 1.15)], zone, fabric, caps=(False, True))
    face = on_torso(cx, cz, room, 0, back=back)[3]
    outward(s, first, lambda c: face)
    if lit:
        edge = ring(.84, high * 1.12 + .0012)
        s.tube(edge + edge[:1], .0026, GLOW, PLAIN, None, 6, (False, False))


def round_arm(s, side, x0, x1, room, zone, a0, a1, rows=5, n=18, fabric=LEATHER, lit=()):
    """A curved plate on the arm between two places along it; angles run round from the front."""
    def at(x, a, more=0.):
        cy, cz, ry, rz = along(ARM, x)
        return Vector((-side * x, cy + cos(a) * (ry + room + more), cz + sin(a) * (rz + room + more)))
    first = len(s.bm.faces)
    s.loft([[at(lerp(x0, x1, k / rows), lerp(a0, a1, i / n), .004 * sin(pi * k / rows)) for i in range(n + 1)] for k in range(rows + 1)], zone, fabric, closed=False)
    outward(s, first, lambda c: Vector((0, c.y - along(ARM, abs(c.x))[0], c.z - along(ARM, abs(c.x))[1])))
    for x in (x0, x1):
        s.tube([at(x, lerp(a0, a1, i / n), .0015) for i in range(n + 1)], .0038, TRIM, fabric, sides=6)
    for x in lit:
        s.tube([at(x, lerp(a0, a1, i / n), .007) for i in range(n + 1)], .0026, GLOW, PLAIN, sides=6)


def cyber_suit(s):
    """A short armoured jacket, slim cargo trousers and tall boots, all run through with blue light."""
    room = (.018, .018)
    slim = lambda z: room
    bodice(s, TOP, LEATHER, .878, room=slim, wrinkle=.004, rows=24)
    high_neck(s, TRIM, LEATHER, z0=1.298, z1=1.384, rx=.070, ry=.068, fold=False)
    s.tube(neck_ring(1.377, .0725, .0705, dip=.006) + neck_ring(1.377, .0725, .0705, dip=.006)[:1], .0026, GLOW, PLAIN, sides=6, caps=(False, False))
    placket(s, TRIM, LEATHER, slim, 1.315, .985, wide=.016, out=.006)
    s.tube([on_torso(0, lerp(1.31, .99, k / 16), room, .0095)[0] for k in range(17)], .0022, GLOW, PLAIN, sides=6)
    # Chest plates and the core between them.
    for side in SIDES:
        panel(s, [(side * .014, 1.236), (side * .082, 1.248), (side * .104, 1.196), (side * .066, 1.140), (side * .016, 1.166)], room, .016, ACCENT)
        panel(s, [(side * .030, 1.118), (side * .094, 1.108), (side * .082, 1.038), (side * .034, 1.048)], room, .010, TRIM)
        s.tube([on_torso(side * x, z, room, .004)[0] for x, z in ((.112, .90), (.104, .99), (.080, 1.035), (.092, 1.13), (.118, 1.20), (.096, 1.27))], .0024, GLOW, PLAIN, sides=6)
    p, right, up, nn = on_torso(0, 1.196, room, .020)
    ring = lambda r, out: [p + nn * out + right * (cos(a) * r) + up * (sin(a) * r) for a in (2 * pi * i / 24 for i in range(25))]
    s.tube(ring(.017, 0), .0042, METAL, PLAIN, sides=8, caps=(False, False))
    s.tube(ring(.009, .002), .0046, GLOW, PLAIN, sides=8, caps=(False, False))
    # On the back, a pack with its ring and a lit spine.
    panel(s, [(-.070, 1.262), (.070, 1.262), (.056, 1.100), (.016, 1.052), (-.016, 1.052), (-.056, 1.100)], room, .030, ACCENT, back=True)
    p, right, up, nn = on_torso(0, 1.185, room, .040, back=True)
    s.tube(ring(.032, 0), .0050, METAL, PLAIN, sides=8, caps=(False, False))
    s.tube(ring(.021, .003), .0044, GLOW, PLAIN, sides=8, caps=(False, False))
    for z in (1.028, 1.000, .972):
        s.box(on_torso(0, z, room, .010, back=True)[0], (.052, .016, .012), METAL, PLAIN, None, (1, 0, 0), (0, 0, 1), .4)
        s.box(on_torso(0, z, room, .017, back=True)[0], (.028, .006, .004), GLOW, PLAIN, None, (1, 0, 0), (0, 0, 1), .4)
    # Belt with a lit buckle and a pouch on each hip.
    hem(s, TRIM, LEATHER, .926, .970, lambda z: (.026, .026), .007)
    s.box(on_torso(0, .948, (.026, .026), .012)[0], (.052, .034, .012), METAL, PLAIN, None, (1, 0, 0), (0, 0, 1), .3)
    s.box(on_torso(0, .948, (.026, .026), .019)[0], (.030, .010, .004), GLOW, PLAIN, None, (1, 0, 0), (0, 0, 1), .4)
    for side in SIDES:
        p, right, up, nn = on_torso(side * .100, .912, (.026, .026), .016)
        s.box(p, (.050, .062, .026), ACCENT, LEATHER, hang, right, up, .45)
        s.box(p + up * .022 + nn * .012, (.052, .016, .008), TRIM, LEATHER, hang, right, up, .45)
    # Arms: layered shoulders, a gauntlet and a line down the outside.
    for side in SIDES:
        sleeve(s, side, TOP, LEATHER, reach=.515, room=lambda x: .013, wrinkle=.0038)
        round_arm(s, side, .092, .158, .030, ACCENT, -.10 * pi, 1.10 * pi, lit=(.146,))
        round_arm(s, side, .146, .212, .024, TRIM, .02 * pi, .98 * pi, lit=(.200,))
        round_arm(s, side, .372, .522, .019, ACCENT, -.5 * pi, 1.5 * pi, rows=10, n=28, lit=(.398, .500))
        cuff(s, side, TOP, RIB, .505, .540, .008, .004)

        def top(x, more):
            cy, cz, ry, rz = along(ARM, x)
            return Vector((-side * x, cy, cz + rz + more))

        s.tube([top(lerp(.215, .366, k / 8), .017) for k in range(9)], .0026, GLOW, PLAIN, sides=6)
        s.box(top(.455, .032), (.070, .030, .012), METAL, PLAIN, None, (1, 0, 0), (0, 1, 0), .35)
        s.box(top(.455, .040), (.048, .009, .004), GLOW, PLAIN, None, (1, 0, 0), (0, 1, 0), .4)
    # Legs.
    fit = lambda z: .012 + .006 * ease(.8, .5, z)
    trousers(s, LOW, TWILL, room=fit, low=.075, belt=False, wrinkle=.0026)
    for side in SIDES:
        def leg(z, a, more):
            cx, cy, rx, ry = along(LEG, z)
            return Vector((side * (abs(cx) + cos(a) * (rx + more)), cy + sin(a) * (ry + more), z))

        # What sits on this leg follows this leg alone (side 1 here is +X, the figure's right).
        own = lambda p: one_leg(s.f.follow(p), -side)
        s.tube([leg(lerp(.90, .34, k / 22), 0, fit(lerp(.90, .34, k / 22)) + .004) for k in range(23)], .0026, GLOW, PLAIN, own, 6)
        # A thigh pocket and a knee guard.
        first = len(s.bm.faces)
        s.loft([[leg(z, a, fit(z) + out) for a in (lerp(-.55, .55, i / 8) for i in range(9))] for z, out in ((.700, .002), (.694, .013), (.640, .016), (.600, .012), (.594, .002))], ACCENT, LEATHER, own, closed=False)
        outward(s, first, lambda c: Vector((c.x, 0, 0)))
        first = len(s.bm.faces)
        s.loft([[leg(z, a, fit(z) + out) for a in (lerp(pi / 2 - .9 * wide, pi / 2 + .9 * wide, i / 10) for i in range(11))] for z, wide, out in ((.548, .5, .002), (.530, .85, .018), (.492, 1., .024), (.454, .85, .018), (.434, .5, .002))], ACCENT, LEATHER, own, closed=False)
        outward(s, first, lambda c: Vector((0, 1, 0)))
        s.tube([leg(.492, a, fit(.492) + .027) for a in (lerp(pi / 2 - .62, pi / 2 + .62, i / 10) for i in range(11))], .0028, GLOW, PLAIN, own, 6)
        shoe(s, side, top=.092, sole=.036, shaft=.30, toe=.006, wide=.012)
        foot = lambda p: {BONES.index('LR'[side < 0] + '_Foot'): 1 - ease(.055, .10, p.y), BONES.index('LR'[side < 0] + '_ToeBase'): ease(.055, .10, p.y)}
        rim = [Vector((-.047 * side + k * (w + .0145), y, .020)) for k, run in ((1, SOLE), (-1, SOLE[::-1])) for y, w in run]
        s.tube(rim + rim[:1], .0030, GLOW, PLAIN, foot, 6, (False, False))
        cx, cy, rx, ry = along(LEG, .29)
        s.tube([Vector((side * (abs(cx) + cos(a) * (rx + .022)), cy + sin(a) * (ry + .022), .290)) for a in (2 * pi * i / 22 for i in range(23))], .0030, GLOW, PLAIN, own, 6, (False, False))
