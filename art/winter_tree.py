"""Leafless avenue tree with snow ridges and a festival-light spiral.

Called by architecture.py. Build in metres, Y up, and share its atlas.
"""
from math import cos, sin, pi
from random import Random
from mathutils import Vector


def build_tree(verts, face, mesh, wood, ice, warm, cyan):
    rng = Random(709)
    vary = rng.uniform
    up = Vector((0, 1, 0))

    def vertex(point):
        x, y, z = point
        verts.append((x, -z, y))
        return len(verts) - 1

    def outward(a):
        return Vector((cos(a), 0, sin(a)))

    # Keep each path's cross sections connected. Low-order twigs terminate
    # in a single point instead of carrying invisible end faces.
    def shoot(points, radii, heading, sides, frost=False):
        normal = outward(heading + pi / 2)
        rings = []
        snow = []
        for i, (p, r) in enumerate(zip(points, radii)):
            axis = (points[i + 1] - points[max(0, i - 1)]).normalized()
            crest = normal.cross(axis).normalized()
            tangent = axis.cross(crest)
            angles = [(2 * j - 1) * pi / sides for j in range(sides)]
            ring = [vertex(p + r * (crest * cos(a) + tangent * sin(a))) for a in angles]
            if rings:
                old = rings[-1]
                for j in range(sides):
                    face([old[j-1], old[j], ring[j], ring[j-1]], ice if frost and j == 1 else wood)
            rings.append(ring)
            if frost:
                # Elongated pillows collect on the upper surface of the bough.
                lift = r * vary(1.15, 1.85)
                row = [vertex(p + r * crest * .25 - tangent * r * 1.15),
                       vertex(p + crest * lift),
                       vertex(p + r * crest * .25 + tangent * r * 1.15)]
                if snow:
                    for j in range(2):
                        face([snow[j], snow[j+1], row[j+1], row[j]], ice)
                else:
                    face(row[::-1], ice)
                snow = row
        end = vertex(points[-1])
        for j in range(sides):
            face([ring[j-1], ring[j], end], wood)
        if snow:
            face(snow, ice)

    def bulb(p, size, uv):
        # Each LED uses a small octahedron, with no extra lamp draw calls.
        tips = [vertex(p - up * size * 1.25), vertex(p + up * size * 1.25)]
        belt = [vertex(p + size * outward(i * pi / 2)) for i in range(4)]
        for j in range(4):
            face([belt[j-1], belt[j], tips[0]], uv)
            face([belt[j], belt[j-1], tips[1]], uv)

    trunk = [Vector(p) for p in [
        (0, 0, 0), (.025, .33, -.013), (.056, 1.23, .025), (-.039, 2.14, .047),
        (-.04, 2.58, -.035), (.098, 3.04, -.11), (.13, 3.45, -.075),
        (.03, 3.94, .043), (-.167, 4.45, .107), (-.14, 4.87, .18),
        (-.08, 5.29, .144), (.04, 5.7, .096), (.011, 6.18, .25),
        (-.107, 6.56, .19), (-.031, 7.01, .31)]]
    thickness = [.292, .207, .182, .168, .15, .136, .118, .098, .088,
                 .069, .056, .039, .03, .017]
    shoot(trunk, thickness, 0, 7)
    for k in range(12):
        a = k * 2.19
        t = .4 + k * .233
        i = next(n for n in range(1, len(trunk)) if trunk[n].y > t)
        f = (t - trunk[i-1].y) / (trunk[i].y - trunk[i-1].y)
        center = trunk[i-1].lerp(trunk[i], f)
        r = thickness[i-1] * (1-f) + thickness[i] * f
        bulb(center + outward(a)*r, .047, warm if k % 4 else cyan)

    for branch in range(12):
        k = min(branch + 3, len(trunk) - 2)
        # A rotating phyllotaxis sequence avoids planar crowns and paired forks.
        angle = branch * 2.4 + vary(-.32, .32)
        spread = (2.22 - .105 * branch) * vary(.88, 1.15)
        rise = min(6.94 - trunk[k].y, vary(1.58, 2.67))
        limb = [trunk[k]]
        for along, high in [(.19, .16), (.49, .31), (.76, .58), (.88, .76), (1., 1.)]:
            direction = outward(angle + vary(-.13, .13))
            limb.append(limb[0] + direction * (along * spread) + up * (rise * high))
        base = .101 - branch * .0059
        shoot(limb, [base * s for s in (1, .85, .67, .39, .21)], angle, 4, frost=True)
        for j in (1, 2, 3, 4):
            point = limb[j-1].lerp(limb[j], .74) - up * (base * (.92 - j*.1))
            bulb(point, .044 if j < 3 else .036, cyan if branch % 4 == 1 else warm)

        for j, side in ((1, -1), (2, 1)):
            az = angle + side * vary(.51, 1.26)
            run = spread * vary(.39, .73)
            climb = rise * vary(.42, .87)
            origin = limb[j]
            fork = [origin,
                    origin + outward(az) * (.4 * run) + up * (.26 * climb),
                    origin + outward(az + .18) * (.72 * run) + up * (.69 * climb),
                    origin + outward(az + .07) * run + up * climb]
            shoot(fork, [base * .55, base * .35, base * .19], az, 3)
            for ix in (1, 2):
                turn = az + (-1 if ix == 1 else 1) * vary(.51, 1.3)
                tip = fork[ix] + outward(turn) * (.37 * run) + up * (.43 * climb)
                shoot([fork[ix], tip], [base * .17], turn, 3)
        for j in (3, 4):
            turn = angle + (-1 if j == 3 else 1) * vary(.51, 1.2)
            tip = limb[j] + outward(turn) * (.19 * spread) + up * (.26 * rise)
            shoot([limb[j], tip], [base * .24], turn, 3)
    return mesh('WinterTree')
