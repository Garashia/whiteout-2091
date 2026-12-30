"""Patterns for clothes, hair and people on the skeleton of the CC0 visitor.

Everything is cut in the rest pose: metres, Z up, the figure faces +Y and holds
its arms out along X. A garment is a closed piece of its own, laid over the
measurements in TORSO, and never shows a body underneath.

Vertex colour is data for web/people.js, not paint:
  R  colour zone (0..15): which entry of the wearer's palette
  G  shade: how much sky reaches the vertex
  B  fabric (0..15): layer of web/assets/surfaces/fabrics.webp
"""
from math import cos, sin, pi, radians, copysign, sqrt, hypot, exp
from pathlib import Path
from random import Random
import subprocess
import tempfile
import bpy
import bmesh
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

root = Path(__file__).resolve().parent.parent
BONES = ['Hips', 'Spine', 'Chest', 'UpperChest', 'Neck', 'Head'] + [s + b for s in 'LR' for b in
         ('_Shoulder', '_UpperArm', '_LowerArm', '_Hand', '_UpperLeg', '_LowerLeg', '_Foot', '_ToeBase')]
# Colour zones and fabrics by name.
SKIN, HAIR, TOP, LOW, TRIM, SHOE, ACCENT, INNER, METAL, GLOW, FACE = range(11)
PLAIN, KNIT, WOOL, TWILL, DENIM, DOWN, LEATHER, STRANDS, RIB, CHECK, BOA, SHIRTING, SATIN = range(13)      # as in art/fabrics.py
ARAN = 15


def full(b):
    return 'J_Bip_' + (b if '_' in b else 'C_' + b)


# Height: half width, back, front of the dressed figure.
TORSO = [(.80, .170, -.120, .120), (.86, .165, -.112, .122), (.92, .156, -.104, .124), (.98, .140, -.096, .122), (1.03, .122, -.084, .117), (1.08, .115, -.070, .113),
         (1.14, .119, -.066, .115), (1.20, .130, -.070, .112), (1.25, .134, -.074, .096), (1.285, .124, -.070, .074), (1.31, .094, -.064, .055), (1.335, .062, -.060, .040), (1.36, .050, -.054, .036)]
ARM = [(.09, .003, 1.247, .062, .070), (.13, .003, 1.252, .060, .066), (.18, .004, 1.259, .054, .057), (.25, .004, 1.262, .048, .050), (.33, .000, 1.262, .044, .045),
       (.42, .003, 1.262, .038, .038), (.50, .009, 1.262, .034, .032), (.545, .016, 1.261, .034, .030)]
LEG = [(.93, -.074, .004, .088, .108), (.86, -.078, .003, .086, .096), (.78, -.079, .003, .079, .086), (.68, -.074, .001, .068, .075), (.58, -.064, -.004, .057, .064), (.50, -.058, -.010, .052, .060),
       (.40, -.058, -.022, .050, .060), (.28, -.054, -.032, .044, .052), (.16, -.049, -.030, .040, .050), (.08, -.047, -.014, .042, .058)]


def along(table, t):
    """Smooth reading of a table by its first column, in either order."""
    rows = sorted(table)
    if t <= rows[0][0]:
        return rows[0][1:]
    for a, b in zip(rows, rows[1:]):
        if t <= b[0]:
            k = (t - a[0]) / (b[0] - a[0])
            k = k * k * (3 - 2 * k)
            return tuple(x + (y - x) * k for x, y in zip(a[1:], b[1:]))
    return rows[-1][1:]


def lerp(a, b, t):
    return a + (b - a) * t


def ease(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def body_file():
    """The visitor's file. The game's copy is packed, which Blender cannot read: art/squeeze.mjs opens it first."""
    path = root / 'web/assets/shibu.glb'
    if b'EXT_meshopt_compression' not in path.read_bytes()[:200000]:
        return path
    plain = Path(tempfile.mkdtemp()) / 'shibu.glb'
    subprocess.run(['node', str(root / 'art/squeeze.mjs'), '--open', str(path), str(plain)], check=True)
    return plain


class Figure:
    """The CC0 visitor: skeleton, face, hands, and weights to copy."""

    def __init__(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(body_file()))
        self.arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        self.body, self.face = bpy.data.objects['Body'], bpy.data.objects['Face']
        self.images = {i.name: i for i in bpy.data.images}
        self.at = {b: self.arm.matrix_world @ self.arm.data.bones[full(b)].head_local for b in BONES}
        parent = {}
        for b in self.arm.data.bones:      # Fingers, hair and cloth bones follow their nearest main bone.
            p = b
            while p and p.name not in [full(x) for x in BONES]:
                p = p.parent
            parent[b.name] = BONES.index(next(x for x in BONES if full(x) == p.name)) if p else 0
        names = [g.name for g in self.body.vertex_groups]
        self.weights, self.tree = [], KDTree(len(self.body.data.vertices))
        for v in self.body.data.vertices:
            w = {}
            for g in v.groups:
                if g.weight > .004:
                    k = parent[names[g.group]]
                    w[k] = w.get(k, 0) + g.weight
            self.weights.append(w)
            self.tree.insert(v.co, v.index)
        self.tree.balance()

    def limbs(self, hands=True, neck=True, ratio=1.):
        """Hands and throat, thinned out for people seen in passing."""
        bm = bmesh.new()
        bm.from_mesh(self.body.data)
        gone = []
        for f in bm.faces:
            c = f.calc_center_median()
            if f.material_index or not (hands and abs(c.x) > .515 or neck and 1.318 < c.z < 1.42 and abs(c.x) < .07):
                gone.append(f)
        bmesh.ops.delete(bm, geom=gone, context='FACES')
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        me = bpy.data.meshes.new('limbs')
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new('limbs', me)
        bpy.context.collection.objects.link(o)
        if ratio < 1:
            o.modifiers.new('Fewer', 'DECIMATE').ratio = ratio
        out = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(o)
        return out

    def follow(self, p, count=10):
        out = {}
        for co, i, d in self.tree.find_n(p, count):
            k = 1 / (d * d + 2e-5)
            for b, w in self.weights[i].items():
                out[b] = out.get(b, 0) + w * k
        return out


def hang(p, top=.93, low=.42, sway=.62):
    """Weights of cloth that hangs from the hips and is pushed by the thighs."""
    t = ease(top, low, p.z) * sway
    left = ease(-.085, .085, -p.x)
    return {BONES.index('Hips'): 1 - t, BONES.index('L_UpperLeg'): t * left, BONES.index('R_UpperLeg'): t * (1 - left)}


class Suit:
    """Pieces of one outfit. Each vertex keeps its place in the weave, zone, fabric and weights."""

    def __init__(self, figure, seed=1, q=1.):
        self.q = q          # Fineness of the cut: 1 for the visitor's own clothes, less for passers-by.
        self.f, self.rnd, self.bm = figure, Random(seed), bmesh.new()
        self.uv = self.bm.loops.layers.uv.new('UVMap')
        self.meta = []      # Per vertex: zone, fabric, weights or None, group for smoothing.
        self.face_uv = {}

    def vert(self, p, zone, fabric, w=None):
        v = self.bm.verts.new(p)
        self.meta.append([zone, fabric, w, 1.])
        return v

    def quad(self, vs, uvs, smooth=True):
        vs2 = [v for k, v in enumerate(vs) if v not in vs[:k]]
        if len(vs2) < 3:
            return
        try:
            f = self.bm.faces.new(vs2)
        except ValueError:
            return
        f.smooth = smooth
        keep = [uvs[vs.index(v)] for v in vs2]
        for loop, uv in zip(f.loops, keep):
            loop[self.uv].uv = uv

    def loft(self, rings, zone, fabric, w=None, closed=True, caps=(False, False), uvs=None, flip=False):
        """Skin over equal rings. `w` is a function of the point, or None to follow the figure."""
        n, first = len(rings[0]), len(self.bm.faces)
        made, v0 = [], 0.
        for k, ring in enumerate(rings):
            if k:
                v0 += sum((Vector(a) - Vector(b)).length for a, b in zip(ring, rings[k - 1])) / n
            u, us = 0., [0.]
            for i in range(1, n + (1 if closed else 0)):
                u += (Vector(ring[i % n]) - Vector(ring[i - 1])).length
                us.append(u)
            made.append(([self.vert(p, zone(k, i) if callable(zone) else zone, fabric, w(Vector(p)) if w else None) for i, p in enumerate(ring)], us, v0))
        # Round the body the cloth is measured from the front, so that any mismatch meets at the back. A piece of even width is knitted
        # with the same number of stitches all the way up: its pattern then closes without a seam. A flared one is cut to measure.
        half, long = 0, [us[-1] for _, us, _ in made]
        if closed and n >= 10 and min(long) > .12:
            half, mean = n // 2, sum(long) / len(long)
            if max(long) < min(long) * 1.45:
                share = [sum(us[i] / us[-1] for _, us, _ in made) / len(made) for i in range(n + 1)]
                wide = max(1, round(mean / .12)) * .12
                made = [(row, [q * wide for q in share], v) for row, _, v in made]
        for (a, ua, va), (b, ub, vb) in zip(made, made[1:]):
            for i in range(n if closed else n - 1):
                j = (i + 1) % n
                vs, uv = [a[i], a[j], b[j], b[i]], [(ua[i], va), (ua[i + 1], va), (ub[i + 1], vb), (ub[i], vb)]
                if uvs:
                    uv = [uvs(i / n, va), uvs((i + 1) / n, va), uvs((i + 1) / n, vb), uvs(i / n, vb)]
                elif half:
                    ba, bb = (2.4 - ua[-1], 2.4 - ub[-1]) if i >= half else (2.4, 2.4)
                    uv = [(uv[0][0] + ba, va), (uv[1][0] + ba, va), (uv[2][0] + bb, vb), (uv[3][0] + bb, vb)]
                self.quad(vs[::-1] if flip else vs, uv[::-1] if flip else uv)
        for on, (row, us, v) in zip(caps, (made[0], made[-1])):
            if on:
                c = self.vert(sum((x.co for x in row), Vector()) / n, *self.meta[-1][:2], w(row[0].co) if w else None)
                for i in range(n):
                    a, b = row[i], row[(i + 1) % n]
                    self.quad([b, a, c] if row is made[0][0] else [a, b, c], [(0, 0), (.02, 0), (.01, .02)])
        # Every piece faces away from its own middle, an open one away from the wearer.
        self.bm.faces.ensure_lookup_table()
        new, turn = [self.bm.faces[k] for k in range(first, len(self.bm.faces))], 0.
        mid = [sum((v.co for v in row), Vector()) / n for row, _, _ in made]
        owner = {v: k for k, (row, _, _) in enumerate(made) for v in row}
        for f in new:
            f.normal_update()
            k = owner.get(f.verts[0])
            if k is None:
                continue
            c = f.calc_center_median()
            m = mid[k].lerp(mid[owner.get(f.verts[-1], k)], .5) if closed else Vector((0, -.02, c.z - .02))
            turn += f.normal.dot(c - m) * f.calc_area()
        if (turn < 0) != flip:
            bmesh.ops.reverse_faces(self.bm, faces=new)
        return [m[0] for m in made]

    def tube(self, points, radius, zone, fabric=PLAIN, w=None, sides=8, caps=(True, True), squash=1.):
        pts, rings, normal = [Vector(p) for p in points], [], None
        for k, p in enumerate(pts):
            t = (pts[min(len(pts) - 1, k + 1)] - pts[max(0, k - 1)]).normalized()
            normal = (t.orthogonal() if normal is None else normal - t * normal.dot(t)).normalized()
            side, r = t.cross(normal), radius[k] if isinstance(radius, (list, tuple)) else radius
            rings.append([p + (normal * cos(2 * pi * i / sides) * squash + side * sin(2 * pi * i / sides)) * r for i in range(sides)])
        return self.loft(rings, zone, fabric, w, caps=caps)

    def box(self, at, size, zone, fabric=PLAIN, w=None, right=(1, 0, 0), up=(0, 0, 1), round_=.25):
        """Cushion-edged block: buttons, flaps, buckles, bags."""
        r, u = Vector(right).normalized(), Vector(up).normalized()
        n = r.cross(u).normalized()
        a, b, c = (s / 2 for s in size)
        e = min(a, b, c) * round_ * 2
        rings = []
        for d, inset in ((-c, e), (-c + e, 0), (c - e, 0), (c, e)):
            ring = []
            for k in range(16):
                t = 2 * pi * (k + .5) / 16
                x, y = cos(t), sin(t)
                q = max(abs(x), abs(y))
                q = lerp(q, 1, .22)
                ring.append(Vector(at) + r * (x / q * (a - inset)) + u * (y / q * (b - inset)) + n * d)
            rings.append(ring)
        return self.loft(rings, zone, fabric, w, caps=(True, True))

    # -- Finishing ----------------------------------------------------------
    def settle(self, rounds=2):
        """Weights for every vertex that follows the figure, eased over neighbours."""
        self.bm.verts.ensure_lookup_table()
        ws = [m[2] if m[2] is not None else self.f.follow(v.co) for v, m in zip(self.bm.verts, self.meta)]
        for _ in range(rounds):
            out = []
            for v, m, w in zip(self.bm.verts, self.meta, ws):
                if m[2] is not None or not v.link_edges:
                    out.append(w)
                    continue
                mix, near = {}, [e.other_vert(v).index for e in v.link_edges]
                for src, k in [(w, 1.)] + [(ws[i], .8 / len(near)) for i in near]:
                    s = sum(src.values()) or 1
                    for b, x in src.items():
                        mix[b] = mix.get(b, 0) + x / s * k
                out.append(mix)
            ws = out
        for m, w in zip(self.meta, ws):
            best = sorted(w.items(), key=lambda q: -q[1])[:4]
            s = sum(x for _, x in best) or 1
            m[2] = {b: x / s for b, x in best}

    def shade(self, others=(), rays=26, reach=.22):
        """Sky each vertex sees past the rest of the figure."""
        self.bm.normal_update()
        self.bm.verts.ensure_lookup_table()
        trees = [BVHTree.FromBMesh(self.bm), *others]
        rnd, dirs = Random(5), []
        while len(dirs) < rays:
            d = Vector([rnd.uniform(-1, 1) for _ in range(3)])
            if .1 < d.length < 1:
                dirs.append(d.normalized())
        hidden = set()
        for v, m in zip(self.bm.verts, self.meta):
            seen = total = close = 0.
            o = v.co + v.normal * .004
            for d in dirs:
                k = d.dot(v.normal)
                if k < 0:
                    d, k = -d, -k
                k *= .62 + .38 * d.z
                total += k
                hits = [t.ray_cast(o, d, reach)[3] for t in trees]
                near = min((h for h in hits if h is not None), default=None)
                seen += k if near is None else k * (near / reach) ** 1.3 * .8
                close += k if near is not None and near < .030 else 0
            m[3] = max(.16, min(1, seen / max(total, 1e-6)))
            if close > total * .55:
                hidden.add(v.index)
        # A point under a pocket or a button band is dark, but nobody sees it: what would be seen is its darkness bleeding out from under the
        # edge. It takes the light of its nearest neighbours in the open.
        for _ in range(3):
            lit = {}
            for k in hidden:
                near = [self.meta[e.other_vert(self.bm.verts[k]).index][3] for e in self.bm.verts[k].link_edges if e.other_vert(self.bm.verts[k]).index not in hidden]
                if near:
                    lit[k] = sum(near) / len(near) * .86
            for k, q in lit.items():
                self.meta[k][3] = q
                hidden.discard(k)

    def mesh(self, name, armature, crease=58):
        self.settle()
        self.bm.normal_update()
        for e in self.bm.edges:
            if len(e.link_faces) == 2 and e.link_faces[0].normal.angle(e.link_faces[1].normal, 0) > radians(crease):
                e.smooth = False
        me = bpy.data.meshes.new(name)
        self.bm.to_mesh(me)
        layer = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        for k, (zone, fabric, _, shade) in enumerate(self.meta):
            layer.data[k].color = ((zone + .5) / 16, shade, (fabric + .5) / 16, 1)
        o = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(o)
        groups = [o.vertex_groups.new(name=full(b)) for b in BONES]
        for k, m in enumerate(self.meta):
            for b, x in m[2].items():
                groups[b].add([k], x, 'REPLACE')
        o.parent = armature
        mod = o.modifiers.new('Skeleton', 'ARMATURE')
        mod.object = armature
        me.materials.append(bpy.data.materials.get('cloth') or cloth())
        return o


def cloth():
    m = bpy.data.materials.new('cloth')
    m.use_nodes = True
    return m


def skeleton(figure):
    """Only the bones that move people about."""
    data = bpy.data.armatures.new('Skeleton')
    o = bpy.data.objects.new('Skeleton', data)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    made = {}
    for b in BONES:
        old = figure.arm.data.bones[full(b)]
        e = data.edit_bones.new(full(b))
        e.head, e.tail, e.roll = old.head_local, old.head_local + Vector((0, 0, .05)), 0
        e.matrix = old.matrix_local
        made[full(b)] = e
        p = old.parent
        while p and p.name not in made:
            p = p.parent
        if p:
            e.parent = made[p.name]
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


# -- Cloth on the figure -----------------------------------------------------
def crease_noise(p, size, seed=0.):
    return noise.noise(Vector((p[0] * size[0] + seed, p[1] * size[1], p[2] * size[2] + seed * .7)))


def torso_ring(z, room=(0, 0), n=40, power=2.5, open_=0., shift=0.):
    """Round the body at height z. room = extra width and depth. Starts at the front centre."""
    w, back, front = along(TORSO, z)
    w, back, front = w + room[0], back - room[1], front + room[1]
    cy, d, ring = (back + front) / 2 + shift, (front - back) / 2, []
    for k in range(n):
        a = pi / 2 - open_ - (2 * pi - 2 * open_) * k / (n - 1 if open_ else n)
        c, s = cos(a), sin(a)
        ring.append(Vector((copysign(abs(c) ** (2 / power), c) * w, cy + copysign(abs(s) ** (2 / power), s) * d, z)))
    return ring


def on_torso(x, z, room=(0, 0), out=0., power=2.5, back=False, shift=0.):
    """Point and frame on the front (or back) of a garment."""
    def y(xx, zz):
        w, b, f = along(TORSO, zz)
        w, b, f = w + room[0], b - room[1], f + room[1]
        k = max(0., 1 - min(.985, abs(xx) / w) ** power) ** (1 / power)
        return (b + f) / 2 + shift + (f - b) / 2 * k * (-1 if back else 1)
    p = Vector((x, y(x, z), z))
    right = (Vector((x + .01, y(x + .01, z), z)) - Vector((x - .01, y(x - .01, z), z))).normalized()
    up = (Vector((x, y(x, z + .01), z + .01)) - Vector((x, y(x, z - .01), z - .01))).normalized()
    n = right.cross(up).normalized()
    if n.y * (-1 if back else 1) < 0:
        n = -n
    return p + n * out, right, up, n


def bodice(s, zone, fabric, low, high=1.335, room=lambda z: (.012, .012), rows=20, n=44, wrinkle=.0035, power=2.5, w=None, puff=None, shift=0.):
    """Front and back in one piece, from the hem up to the neck."""
    rows, n, rings = max(9, round(rows * s.q)), round(n * s.q), []
    for k in range(rows + 1):
        z = lerp(low, high, k / rows)
        ring = torso_ring(z, room(z), n, power, shift=shift)
        c = sum(ring, Vector()) / n
        for i, p in enumerate(ring):
            out = Vector((p.x - c.x, p.y - c.y, 0)).normalized()
            q = wrinkle * (crease_noise(p, (9, 9, 26), 3) + .7 * crease_noise(p, (16, 16, 11), 8)) * ease(high, high - .08, z)
            if puff:
                q += puff(z, i / n)
            ring[i] = p + out * q
        rings.append(ring)
    return s.loft(rings, zone, fabric, w)


def sleeve(s, side, zone, fabric, reach=.54, room=lambda x: .008, rows=22, n=20, wrinkle=.0032, puff=None, start=.085):
    rows, n, rings = round(rows * s.q), max(10, round(n * s.q)), []
    for k in range(rows + 1):
        x = lerp(start, reach, k / rows)
        cy, cz, ry, rz = along(ARM, x)
        r, ring = room(x), []
        for i in range(n):
            a = 2 * pi * i / n
            fold = wrinkle * (sin(x * 95 + 2.4 * sin(a + side)) * exp(-((x - .335) / .055) ** 2) + .8 * crease_noise((x, cos(a) * .05, sin(a) * .05), (40, 24, 24), side * 5))
            fold += wrinkle * .9 * sin(x * 120 + 3 * cos(a)) * exp(-((x - reach + .035) / .04) ** 2)
            q = 1 + (r + fold + (puff(x, i / n) if puff else 0)) / ((ry + rz) / 2)
            ring.append(Vector((-side * x, cy + cos(a) * ry * q, cz + sin(a) * rz * q)))
        rings.append(ring)
    return s.loft(rings, zone, fabric)


def band(s, ring_at, zone, fabric, height, thick=.004, n=44, w=None, steps=4):
    """Rolled strip: hems, cuffs, waistbands. ring_at(t, out) gives a ring of n points."""
    steps = max(2, round(steps * s.q))
    rings = [ring_at(0, 0)] + [ring_at(t / steps, thick) for t in range(steps + 1)] + [ring_at(1, 0)]
    return s.loft(rings, zone, fabric, w)


def cuff(s, side, zone, fabric, x0, x1, room, thick=.004, n=20):
    def ring(t, out):
        x = lerp(x0, x1, t)
        cy, cz, ry, rz = along(ARM, x)
        return [Vector((-side * x, cy + cos(2 * pi * i / n) * (ry + room + out), cz + sin(2 * pi * i / n) * (rz + room + out))) for i in range(n)]
    rings = [ring(0, -.002)] + [ring(t / 4, thick) for t in range(5)] + [ring(1, -.006)]
    s.loft(rings, zone, fabric)


def hem(s, zone, fabric, z0, z1, room, thick=.004, n=44, w=None, power=2.5):
    n = round(n * s.q)
    r = room if callable(room) else (lambda z: room)
    def ring(t, out):
        z = lerp(z0, z1, t)
        q = r(z)
        return torso_ring(z, (q[0] + out, q[1] + out), n, power)
    band(s, ring, zone, fabric, z1 - z0, thick, n, w)


def neck_ring(z, rx, ry, cy=-.012, n=28, dip=0.):
    return [Vector((cos(pi / 2 - 2 * pi * i / n) * rx, cy + sin(pi / 2 - 2 * pi * i / n) * ry, z - dip * (.5 + .5 * sin(pi / 2 - 2 * pi * i / n)))) for i in range(n)]


def high_neck(s, zone, fabric, z0=1.305, z1=1.375, rx=.058, ry=.058, fold=True):
    rings = [neck_ring(z0, rx + .03, ry + .018, -.010, dip=.012), neck_ring(z0 + .016, rx + .010, ry + .008, dip=.010), neck_ring(z1, rx, ry, dip=.006)]
    if fold:
        rings += [neck_ring(z1 + .007, rx + .006, ry + .006, dip=.006), neck_ring(z1, rx + .013, ry + .013, dip=.006), neck_ring(lerp(z0, z1, .42), rx + .015, ry + .015, dip=.010), neck_ring(lerp(z0, z1, .36), rx + .008, ry + .008, dip=.010)]
    else:
        rings += [neck_ring(z1 + .003, rx - .006, ry - .006, dip=.006)]
    s.loft(rings, zone, fabric)


def shirt_collar(s, zone=INNER, fabric=SHIRTING, room=0.):
    """Stand and two points, folded over."""
    n = 26
    rows = []
    for z, rx, ry, drop in ((1.318, .062, .058, 0), (1.358, .056, .055, 0), (1.361, .060, .059, 0), (1.327, .076 + room, .072 + room, .5), (1.315, .080 + room, .078 + room, 1)):
        row = []
        for i in range(n):
            a = pi / 2 - .10 - (2 * pi - .20) * i / (n - 1)
            front = max(0., sin(a)) ** 6
            row.append(Vector((cos(a) * rx * (1 + .16 * front * drop), -.012 + sin(a) * ry * (1 + .06 * front * drop), z - .012 * max(0, sin(a)) - .030 * front * drop)))
        rows.append(row)
    s.loft(rows, zone, fabric, closed=False)
    s.loft([[p + Vector((0, 0, -.0025)) for p in r] for r in rows[2:]], zone, fabric, closed=False, flip=True)


def lapels(s, zone, fabric, room, top=1.33, low=1.10, wide=.062, notch=True):
    """Tailored collar: a fall round the neck and two fronts turned back over the chest."""
    n = 24
    rows = []
    for z, rx, ry, k in ((1.312, .070, .064, 0), (1.350, .064, .060, 0), (1.353, .070, .066, .1), (1.322, .092, .084, .8), (1.300, .100, .092, 1)):
        rows.append([Vector((cos(a) * rx, -.014 + sin(a) * ry, z - .010 * max(0, sin(a)))) for a in (radians(62) - radians(304) * i / (n - 1) for i in range(n))])
    s.loft(rows, zone, fabric, closed=False)
    for side in (-1, 1):
        rings, m = [], 14
        for k in range(m + 1):
            t = k / m
            z = lerp(top - .012, low, t)
            inner = lerp(.050, .004, t ** .8)
            width = wide * (1 - t) ** .55 * (1.18 if notch and .05 < t < .30 else 1) * (.45 if notch and t < .06 else 1)
            row = []
            for q in range(5):
                x = inner + width * q / 4
                p, r, u, nn = on_torso(side * x, z, room(z), .007 + .006 * sin(pi * min(1, q / 3)) * (1 - t))
                row.append(p)
            for q in range(4, -1, -1):
                x = inner + width * q / 4
                row.append(on_torso(side * x, z, room(z), .003)[0])
            rings.append(row)
        s.loft(rings, zone, fabric, caps=(True, True))


def placket(s, zone, fabric, room, top, low, x=.0, wide=.034, w=None, out=.004):
    """The overlapping front edge of a coat or shirt."""
    rows = []
    for k in range(17):
        z = lerp(low, top, k / 16)
        rows.append([on_torso(x + dx, z, room(z), o)[0] for dx, o in ((-wide / 2, .0005), (-wide / 2, out), (0, out + .001), (wide / 2, out), (wide / 2, .0005))])
    s.loft(rows, zone, fabric, w, closed=False)


def buttons(s, zone, room, zs, x=0., r=.0085, w=None, out=.006, four=True):
    for z in zs:
        p, right, up, n = on_torso(x, z, room(z), out)
        rings = []
        m = 18 if s.q >= .8 else 7
        for d, q in ((-.002, 1), (.0012, 1), (.0024, .86), (.0014, .62), (.0014, .01))[:5 if s.q >= .8 else 3]:
            rings.append([p + n * d + (right * cos(2 * pi * i / m) + up * sin(2 * pi * i / m)) * r * q for i in range(m)])
        s.loft(rings, zone, PLAIN, w, caps=(False, s.q < .8))


def flap_pocket(s, zone, fabric, room, x, z, size=(.075, .030), slant=0., w=None, patch=None):
    p, right, up, n = on_torso(x, z, room(z), .003)
    r2 = (right * cos(slant) + up * sin(slant)).normalized()
    u2 = (up * cos(slant) - right * sin(slant)).normalized()
    if patch:
        q = p - u2 * (patch / 2 + size[1] * .2)
        q.y = on_torso(x, q.z, room(q.z), .002)[0].y
        s.box(q, (size[0] * .96, patch, .007), zone, fabric, w, r2, u2, .3)
    s.box(p + n * .002, (size[0], size[1], .008), zone, fabric, w, r2, u2, .35)


def flared(s, zone, fabric, waist, low, room, spread, rows=16, n=60, pleats=0, depth=.0, w=hang, slit=0., lean=0., wrinkle=.004, power=2.3):
    """Skirt or the tail of a coat: hangs from `waist`, opening by `spread` at `low`."""
    base_w, base_b, base_f = along(TORSO, max(.90, waist))
    rows, rings = round(rows * s.q), []
    n = n if pleats else round(n * s.q)
    for k in range(rows + 1):
        t = k / rows
        z = lerp(waist, low, t)
        w0, b0, f0 = along(TORSO, max(.86, z))
        rw, rd = max(w0, base_w * .98) + room + spread * t ** .9, max((f0 - b0) / 2, (base_f - base_b) / 2) + room + spread * .85 * t ** .9
        cy, ring = lerp((base_b + base_f) / 2, 0.002 + lean, min(1, t * 1.4)), []
        for i in range(n):
            a = pi / 2 - 2 * pi * i / n
            c, sn = cos(a), sin(a)
            q = 0.
            if pleats:
                f = (i / n * pleats) % 1
                q = depth * (.35 + .65 * t) * (f if f < .82 else (1 - f) / .18 * .82)      # A knife pleat: long face, sharp return.
            else:
                q = wrinkle * (1 + 2.2 * t) * (sin(a * 7 + 1.2 * sin(a * 3)) + .5 * sin(a * 13 + 1))
            ring.append(Vector((copysign(abs(c) ** (2 / power), c) * (rw + q), cy + copysign(abs(sn) ** (2 / power), sn) * (rd + q), z)))
        rings.append(ring)
    rings.append([p.lerp(Vector((0, .002 + lean, p.z)), .035) + Vector((0, 0, .002)) for p in rings[-1]])     # The turned hem.
    rings.append([p.lerp(Vector((0, .002 + lean, p.z)), .02) + Vector((0, 0, .05)) for p in rings[-1]])
    return s.loft(rings, zone, fabric, w)


def one_leg(w, side):
    """Hands the other leg's share to this leg's bone of the same name. Side 1 is the figure's left."""
    own, other = ('L_', 'R_') if side > 0 else ('R_', 'L_')
    out = {}
    for b, x in w.items():
        k = BONES.index(own + BONES[b][2:]) if BONES[b].startswith(other) else b
        out[k] = out.get(k, 0) + x
    return out


def trousers(s, zone, fabric, room=lambda z: .010, low=.075, belt=True, wrinkle=.003, crease=0., n=26):
    """Two legs that meet at the seat, and a waistband."""
    n, rows = round(n * s.q), round(30 * s.q)

    def seat(p, side):
        w, k = s.f.follow(p), ease(.80, .93, p.z)
        # Below the crotch a leg answers to its own bones only: the ankles all but touch, and a
        # vertex that also follows the other foot is pulled out into a long spike at every step.
        if p.z < .70:
            w = one_leg(w, side)
        total = sum(w.values())
        w = {b: x / total * (1 - k) for b, x in w.items()}
        w[0] = w.get(0, 0) + k
        return w
    for side in (1, -1):
        rings = []
        for k in range(rows + 1):
            z = lerp(1.0, low, k / rows)
            cx, cy, rx, ry = along(LEG, z)
            tuck = 1 - .17 * ease(.86, .97, z)
            rx, ry = rx * tuck, ry * tuck
            r, ring = room(z) * tuck ** 3, []
            for i in range(n):
                a = 2 * pi * i / n
                q = r + wrinkle * (sin(z * 105 + 2.2 * sin(a)) * exp(-((z - .50) / .06) ** 2) + 1.3 * sin(z * 90 + 2.6 * cos(a + side)) * exp(-((z - low - .05) / .05) ** 2) + .7 * crease_noise((cos(a) * .1, sin(a) * .1, z), (15, 15, 14), side * 3))
                if crease:
                    q += crease * max(0, abs(sin(a)) - .93) / .07
                x = cx * 1. + cos(a) * (rx + q)
                if z > .84:
                    x = min(x, -.0005)
                ring.append(Vector((side * x if side > 0 else -x, cy + sin(a) * (ry + q), z)))
            rings.append(ring)
        rings.append([p.lerp(Vector((sum(q.x for q in rings[-1]) / n, sum(q.y for q in rings[-1]) / n, p.z)), .12) for p in rings[-1]])
        s.loft(rings, zone, fabric, lambda p: seat(p, side))
    if belt:
        hem(s, zone, fabric, .955, 1.005, lambda z: (.010, .008), .004)
        for x in (-.10, -.05, .05, .10):
            p, r, u, nn = on_torso(x, .98, (.010, .008), -.001)
            s.box(p, (.009, .056, .004), zone, fabric, None, r, u)
        buttons(s, METAL, lambda z: (.010, .008), [.98], r=.0075, out=.007)


# -- Shoes -------------------------------------------------------------------
SOLE = [(-.074, .024), (-.060, .031), (-.030, .032), (.000, .032), (.040, .037), (.080, .040), (.110, .035), (.130, .023), (.139, .010)]


def shoe(s, side, zone=SHOE, fabric=LEATHER, top=.085, sole=.022, sole_zone=TRIM, toe=0., laces=False, shaft=None, shaft_fabric=None, fur=False, wide=.006, slip=False):
    cx, steps = -.047 * side, round(8 * s.q)
    foot = lambda p: {BONES.index('LR'[side < 0] + '_Foot'): 1 - ease(.055, .10, p.y), BONES.index('LR'[side < 0] + '_ToeBase'): ease(.055, .10, p.y)}
    n = round(30 * s.q)

    def outline(z, grow=0., shrink=1.):
        pts = [(y, w + grow) for y, w in SOLE]
        ring = [(cx + w * shrink * (1.06 if side < 0 else 1.), y * (1 + grow * 3)) for y, w in pts] + [(cx - w * shrink * (1.06 if side > 0 else 1.), y * (1 + grow * 3)) for y, w in pts[::-1]]
        # Even spacing round the outline.
        ring = [Vector((x, y, z)) for x, y in ring]
        total = [0.]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            total.append(total[-1] + (b - a).length)
        out, j = [], 0
        for i in range(n):
            t = total[-1] * i / n
            while total[j + 1] < t:
                j += 1
            out.append(ring[j].lerp(ring[(j + 1) % len(ring)], (t - total[j]) / max(1e-6, total[j + 1] - total[j])))
        return out
    s.loft([outline(.0, wide - .003), outline(.003, wide), outline(sole - .003, wide), outline(sole, wide - .002)], sole_zone, PLAIN, foot, caps=(True, False))
    rings = []
    for k in range(steps + 1):
        t = k / steps
        ring = outline(0, wide - .004)
        for i, p in enumerate(ring):
            # The upper closes over the toes and rises to the ankle.
            fore = ease(-.01, .125, p.y)
            height = lerp(top, .046 + toe, fore)
            c = Vector((cx, lerp(p.y, min(p.y, .035), t ** 1.6 * .9), 0))
            shrink = (t ** 2.3) * lerp(.10, .86, fore)
            q = Vector((lerp(p.x, cx, shrink), lerp(p.y, -.022 + (p.y + .022) * .52, t ** 2.6), sole + (height - sole) * sin(t * pi / 2) ** .9))
            ring[i] = q
        rings.append(ring)
    s.loft(rings, zone, fabric, foot)
    if laces:
        for k in range(4):
            y, z = .062 - k * .017, .058 + k * .010 + toe * .4
            s.tube([(cx - .015, y - .004, z - .004), (cx, y + .003, z + .003), (cx + .015, y - .004, z - .004)], .0024, INNER, PLAIN, foot, 6)
    if shaft:
        leg = lambda p: {BONES.index('LR'[side < 0] + '_Foot'): 1 - ease(.09, .17, p.z), BONES.index('LR'[side < 0] + '_LowerLeg'): ease(.09, .17, p.z)}
        rows = []
        for k in range(12):
            z = lerp(.062, shaft, k / 11)
            lx, ly, rx, ry = along(LEG, z)
            f = .0045 * sin(z * 130) * exp(-((z - .115) / .035) ** 2)
            r = (.021 if fur else .016) + .004 * ease(.12, shaft, z) + f
            rows.append([Vector(((lx if side > 0 else -lx) + cos(2 * pi * i / 22) * (rx + r), ly + sin(2 * pi * i / 22) * (ry + r), z)) for i in range(22)])
        inner = [Vector((p.x, p.y, p.z)).lerp(Vector((lx if side > 0 else -lx, ly, p.z)), .22) + Vector((0, 0, -.03)) for p in rows[-1]]
        rim = [p.lerp(Vector((lx if side > 0 else -lx, ly, p.z)), .07) + Vector((0, 0, .003)) for p in rows[-1]]
        s.loft(rows + [rim, inner], zone, shaft_fabric or fabric, leg)
        if fur:
            z, ring = shaft, []
            lx = lx if side > 0 else -lx
            ring = [(lx + cos(2 * pi * i / 18) * (rx + .026), ly + sin(2 * pi * i / 18) * (ry + .026), z + .004 * sin(i * 2.4)) for i in range(19)]
            s.tube(ring, [.013 + .0035 * sin(i * 3.9) for i in range(19)], INNER, BOA, leg, 8, (False, False))


# -- Head: hair, hats and the face --------------------------------------------
SKULL = (Vector((0, -.012, 1.492)), Vector((.0985, .1065, .108)))
stay = lambda p: {BONES.index('Head'): 1.}


def skull(az, el, out=0.):
    """Point over the skull. Azimuth 0 looks ahead (+Y), positive to the figure's left (-X)."""
    c, r = SKULL
    return c + Vector((-sin(az) * cos(el) * (r.x + out), cos(az) * cos(el) * (r.y + out), sin(el) * (r.z + out)))


def lock(s, path, width, thick=.006, zone=HAIR, steps=7, w=stay, tip=.12, fabric=STRANDS, bend=1.):
    """One tapering lock of hair over given points; its broad side faces out."""
    pts = [Vector(p) for p in path]
    if s.q < 1:
        steps = max(3, round(steps * .60))
    profile = ((-1, -.35), (-.62, .45), (0, 1), (.62, .45), (1, -.35), (0, -.55)) if s.q >= 1 else ((-1, -.35), (0, .9), (1, -.35))
    def at(t):       # Catmull-Rom through the guide points.
        x = t * (len(pts) - 1)
        i = min(len(pts) - 2, int(x))
        a, b, c, d = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        u = x - i
        return .5 * ((2 * b) + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
    rings, u0 = [], s.rnd.random()
    for k in range(steps + 1):
        t = k / steps
        p, q = at(t), at(min(1, t + .02)) - at(max(0, t - .02))
        q.normalize()
        out = p - Vector((0, SKULL[0].y, min(p.z, SKULL[0].z)))
        out = (out - q * out.dot(q)).normalized()
        side = q.cross(out).normalized()
        k1 = (.55 + .45 * sin(min(1, t * 1.9) * pi / 2)) * (1 - ease(.55, 1., t) * (1 - tip))
        ww, tt = width / 2 * k1, thick / 2 * (1 - .7 * ease(.6, 1, t))
        ring = []
        for c, d in profile:
            ring.append(p + side * ww * c + out * (tt * d * 2 - ww * .30 * c * c * bend))
        rings.append(ring)
    s.loft(rings, zone, fabric, w, closed=s.q >= 1, caps=(s.q >= 1, s.q >= 1), uvs=lambda u, v: (u0 + u * width * 2.2, v))


def scalp(s, front=radians(47), nape=radians(-30), zone=HAIR, out=.004, n=30):
    """Hair close to the head, so that no skin shows between the locks."""
    rings = []
    for k in range(11):
        t = k / 10
        ring = []
        for i in range(n):
            az = 2 * pi * i / n
            f = .5 + .5 * cos(az)
            ear = exp(-((abs(((az + pi) % (2 * pi)) - pi) - 1.62) / .30) ** 2)
            low = lerp(nape, front, f ** 1.5) + ear * radians(16)
            ring.append(skull(az, lerp(pi / 2 - .02, low, t), out * (1 - t * .5)))
        rings.append(ring)
    s.loft(rings, zone, STRANDS, stay, uvs=lambda u, v: (u * 1.3, v))


def comb(s, spec, crown=(0, radians(66)), seed=0):
    """Locks from the crown outwards. spec rows: azimuth range, count, end elevation or drop below, width, stand-off, sweep."""
    for (a0, a1, count, end, drop, width, out, sweep) in spec:
        for k in range(count):
            az = lerp(a0, a1, (k + .5) / count) + s.rnd.uniform(-.05, .05)
            jit = s.rnd.uniform(.86, 1.12)
            path = [skull(lerp(crown[0], az, .35), lerp(crown[1], pi / 2, .12), .004 + out * .35)]
            for t in (.38, .68, 1.):
                path.append(skull(az + sweep * t * t, lerp(radians(62), end, t), .005 + out * sin(t * pi * .72)))
            if drop:
                last = path[-1]
                dirn = Vector((last.x, last.y - SKULL[0].y, 0)).normalized()
                for t in (.5, 1.):
                    path.append(last + Vector((0, 0, -drop * t * jit)) + dirn * .010 * sin(t * 2.4) * (1 if drop > .05 else .4))
            lock(s, path, width * jit, .009, steps=7 if not drop else 9)


def broad(s, chest=.10, hips=.05):
    """Wider shoulders and straighter hips."""
    for v in s.bm.verts:
        x, z = v.co.x, v.co.z
        up = ease(1.02, 1.24, z) * ease(1.40, 1.33, z)
        k = min(1, abs(x) / .12)
        v.co.x += copysign(chest * .12 * up * k, x) - x * hips * ease(1.08, .95, z) * ease(.50, .80, z) * (abs(x) < .35)


def head_and_hands(s, figure, eye=(1., 1.), jaw=0., width=1., brow=1., hands=True, neck=True, brow_lift=0.):
    """The visitor's face, reshaped, with its painted parts moved onto one sheet (see FACE_TILES)."""
    me = figure.face.data
    uv = me.uv_layers.active.data
    names = [m.name for m in me.materials]
    index = {}

    def shape(co, part):
        p = co.copy()
        if part in ('EyeIris', 'EyeWhite', 'FaceEyeline', 'FaceEyelash', 'EyeHighlight') or part == 'skin' and p.y > .03:
            for sx in (-1, 1):
                c = Vector((sx * .040, .07, 1.446))
                d = Vector((p.x - c.x, p.z - c.z))
                k = 1 if part != 'skin' else ease(.055, .022, hypot(d.x, d.y * 1.5))
                if p.x * sx > 0:
                    p.z = c.z + (p.z - c.z) * lerp(1, eye[1], k)
                    p.x = c.x + (p.x - c.x) * lerp(1, eye[0], k)
        if part == 'FaceBrow':
            for sx in (-1, 1):
                if p.x * sx > 0:
                    p.z = 1.484 + (p.z - 1.484) * brow + brow_lift
        low = ease(1.43, 1.365, p.z) * ease(-.02, .05, p.y)
        p.z -= jaw * low
        p.x *= lerp(1, width, ease(1.50, 1.38, p.z))
        return p
    skip = ('FaceMouth', 'EyeExtra', 'EyeHighlight')
    for poly in me.polygons:
        n = names[poly.material_index]
        part = next((k for k in FACE_TILES if k in n), 'skin')
        if any(k in n for k in skip):
            continue
        u0, v0, du, dv = FACE_TILES[part]
        vs, uvs = [], []
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            key = (vi, part)
            if key not in index:
                index[key] = s.vert(shape(me.vertices[vi].co, part), FACE if part != 'skin' else SKIN, PLAIN if part != 'EyeIris' else KNIT, stay(None))
            vs.append(index[key])
            q = uv[li].uv
            uvs.append((u0 + (q.x % 1.0001) * du, 1 - v0 - (1 - q.y % 1.0001) * dv))     # Tiles count from the top of the sheet.
        s.quad(vs, [(10 + a, b) for a, b in uvs])      # u from 10 upwards reads the face sheet.
    if not hands and not neck:
        return
    limbs = figure.limbs(hands, neck, 1. if s.q >= 1 else .42)
    index = [s.vert(v.co.copy(), SKIN, PLAIN) for v in limbs.vertices]
    for poly in limbs.polygons:
        s.quad([index[i] for i in poly.vertices], [(9, 0)] * len(poly.vertices))                 # u = 9: plain skin.


# Name of the painted part: u, v, width, height on faces.webp.
FACE_TILES = {'skin': (0, 0, .5, 1), 'EyeIris': (.5, .75, .25, .25), 'EyeWhite': (.75, .75, .25, .25), 'FaceEyelash': (.5, .5, .25, .25), 'FaceEyeline': (.75, .5, .25, .25), 'FaceBrow': (.5, .25, .25, .25)}
