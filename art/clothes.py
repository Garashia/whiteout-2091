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
    bodice(s, TOP, KNIT, .90, room=room, wrinkle=.005, puff=cable, n=66 if aran else 44, rows=28 if aran else 20)
    hem(s, TOP, RIB, .880, .930, lambda z: (.030 + loose, .027 + loose), .006)
    for side in SIDES:
        sleeve(s, side, TOP, KNIT, room=lambda x: .012 + loose + .009 * ease(.3, .48, x), puff=(lambda x, u: .003 * max(0, sin(u * 2 * pi * 5))) if aran else None)
        cuff(s, side, TOP, RIB, .490, .545, .006, .005)
    high_neck(s, TOP, RIB, fold=aran)


def shirt(s, tie=False, zone=INNER, low=.92):
    room = lambda z: (.013, .011)
    bodice(s, zone, TWILL, low, room=room)
    for side in SIDES:
        sleeve(s, side, zone, TWILL, room=lambda x: .009)
        cuff(s, side, zone, TWILL, .505, .545, .004, .003)
    shirt_collar(s, zone)
    placket(s, zone, TWILL, room, 1.31, low, wide=.022, out=.002)
    buttons(s, TRIM, room, [z for z in (1.27, 1.19, 1.11, 1.03, .96) if z > low + .02], r=.0055, out=.004)
    if tie:
        necktie(s, room)


def necktie(s, room):
    rows = []
    for z, w in ((1.318, .010), (1.296, .0125), (1.285, .008), (1.20, .015), (1.10, .021), (1.02, .024), (.990, .002)):
        rows.append([on_torso(dx * w, z, room(z), o)[0] for dx, o in ((-1, .001), (-.6, .006), (0, .008), (.6, .006), (1, .001))])
    s.loft(rows, ACCENT, TWILL, closed=False)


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
    s.loft([[Vector((p.x * .93, p.y * .93 + .004, p.z + .004)) for p in r] for r in rings], INNER if fur else zone, WOOL, closed=False, flip=True)
    if fur:
        s.tube([p + Vector((0, 0, .004)) for p in rings[0]], [.017 + .004 * sin(i * 3.1) for i in range(20)], INNER, WOOL, sides=8)


def long_coat(s, low=.46, belt=False, collar=True, inner=True):
    room = lambda z: (.026 + .004 * ease(1.2, 1., z), .024)
    if inner:
        shirt_collar(s)
        necktie(s, lambda z: (.012, .011)) if inner == 'tie' else None
        rows = [[on_torso(dx * lerp(.055, .012, k / 6), lerp(1.318, 1.09, k / 6), (.012, .011), .001)[0] for dx in (-1, -.5, 0, .5, 1)] for k in range(7)]
        s.loft(rows, INNER, TWILL, closed=False)
    bodice(s, TOP, WOOL, .93, room=room)
    flared(s, TOP, WOOL, .945, low, .027, .040)
    for side in SIDES:
        sleeve(s, side, TOP, WOOL, room=lambda x: .017)
        cuff(s, side, TOP, WOOL, .500, .543, .018)
        flap_pocket(s, TOP, WOOL, room, side * .088, .965, slant=-side * .12)
    if collar:
        lapels(s, TOP, WOOL, room)
    placket(s, TOP, WOOL, room, 1.105, .93)
    buttons(s, TRIM, room, [1.075, 1.005], r=.011)
    if belt:
        hem(s, TOP, WOOL, 1.015, 1.055, lambda z: (.032, .030), .005)
        p, r, u, n = on_torso(.02, 1.035, (.034, .032), .010)
        s.box(p, (.046, .052, .008), METAL, PLAIN, None, r, u, .2)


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
        s.tube([c + r * d for d in (-.021, -.012, 0, .012, .021)], [.003, .0062, .0072, .0062, .003], METAL, LEATHER, sides=7)


def blouson(s, glow=True):
    """Neo Sapporo zip jacket: stand collar, raglan panels and a line of light."""
    room = lambda z: (.030, .029)
    bodice(s, TOP, PLAIN, .89, room=room, wrinkle=.0055)
    hem(s, TRIM, RIB, .868, .912, lambda z: (.025, .025), .005)
    for side in SIDES:
        sleeve(s, side, TRIM, PLAIN, room=lambda x: .021, wrinkle=.005)
        cuff(s, side, TRIM, RIB, .500, .545, .008, .005)
        for x in (.20, .215) if glow else ():
            cy, cz, ry, rz = along(ARM, x)
            s.tube([(-side * x, cy + cos(a) * (ry + .024), cz + sin(a) * (rz + .024)) for a in (2 * pi * i / 18 for i in range(19))], .0022, GLOW, PLAIN, sides=5, caps=(False, False))
        flap_pocket(s, TRIM, PLAIN, room, side * .085, .985, size=(.070, .014), slant=side * .9)
    high_neck(s, TRIM, PLAIN, z0=1.300, z1=1.374, rx=.074, ry=.072, fold=False)
    placket(s, TRIM, PLAIN, room, 1.32, .875, wide=.014, out=.005)
    if glow:
        s.tube([on_torso(.012, lerp(1.31, .915, k / 14), room(1.), .004)[0] for k in range(15)], .0018, GLOW, PLAIN, sides=5)


def jacket(s, tie=True, zone=TOP, vest=False, double=False):
    """Tailored jacket over a shirt."""
    room = lambda z: (.021 + .010 * ease(1.02, .90, z), .019 + .012 * ease(1.02, .90, z))
    shirt_collar(s)
    rows = [[on_torso(dx * lerp(.055, .010, k / 6), lerp(1.318, 1.06, k / 6), (.012, .011), .001)[0] for dx in (-1, -.5, 0, .5, 1)] for k in range(7)]
    s.loft(rows, INNER, TWILL, closed=False)
    if tie:
        necktie(s, lambda z: (.012, .011))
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
        z = lerp(.945, low, k / 10)
        ring = []
        for c in range(17):
            a = pi / 2 + lerp(-1.45, 1.45, c / 16)
            w, b, f = along(TORSO, max(.88, z))
            q = .034 + .030 * k / 10 + .004 * sin(a * 9) * k / 10
            ring.append(Vector((cos(a) * (w + q), (b + f) / 2 + sin(a) * ((f - b) / 2 + q), z)))
        rows.append(ring)
    s.loft(rows, ACCENT, TWILL, hang, closed=False)
    hem(s, ACCENT, TWILL, .955, .980, lambda z: (.031, .027), .003)
    for side in SIDES:
        s.tube([on_torso(side * .066, 1.24, room(1.2), .003)[0], on_torso(side * .070, 1.29, room(1.2), .006)[0], Vector((side * .062, -.02, 1.335)), Vector((side * .03, -.075, 1.315))], .005, ACCENT, TWILL, sides=6)
    flap_pocket(s, ACCENT, TWILL, lambda z: (.040, .038), .0, .90, size=(.15, .010), patch=.10, w=hang)


# -- Below the waist --------------------------------------------------------------
def pleated_skirt(s, low=.34, fabric=CHECK, pleats=24, spread=.100, depth=.016):
    flared(s, LOW, fabric, .990, low, .004, spread, pleats=pleats, depth=depth, n=pleats * 4, rows=12)
    hem(s, LOW, TWILL, .965, 1.005, lambda z: (.006, .005), .004)
    tights(s)


def long_skirt(s, low=.24, fabric=WOOL, spread=.085):
    flared(s, LOW, fabric, .990, low, .004, spread, wrinkle=.007, rows=18)
    hem(s, LOW, TWILL, .965, 1.005, lambda z: (.006, .005), .004)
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


def beret(s):
    c = Vector((.012, -.022, 1.585))
    rings = []
    for r, z in ((.094, -.030), (.100, -.018), (.132, -.004), (.138, .010), (.118, .030), (.070, .042), (.012, .045)):
        rings.append([c + Vector((cos(a) * r, sin(a) * r * .98, z + .10 * cos(a) * r - .16 * sin(a) * r * .6)) for a in (2 * pi * i / 30 for i in range(30))])
    s.loft(rings, ACCENT, WOOL, stay, caps=(False, True))
    s.tube([c + Vector((0, 0, .043)), c + Vector((.003, 0, .060))], .003, ACCENT, WOOL, stay, 6)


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
    s.tube([(cos(a) * .066, -.012 + sin(a) * .066, 1.335 - .010 * sin(a)) for a in (2 * pi * i / 22 for i in range(23))], .0125, ACCENT, PLAIN, lambda p: {BONES.index('Neck'): .5, BONES.index('UpperChest'): .5}, 8, (False, False))
    for d in SIDES:
        a = on_torso(.030, 1.305, (.022, .022), .012)[0]
        s.tube([a, a + Vector((d * .020 + .012, .010, .006)), a + Vector((d * .044 + .014, .006, -.018))], [.008, .015, .004], ACCENT, PLAIN, None, 7, squash=.45)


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
