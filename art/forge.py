"""Shared modelling helpers for the Blender sets that use the game's shaders.

Materials here are names, not textures. The browser maps `brick`, `stone`,
`slate` and the rest to procedural shaders in web/kit.js and web/heritage.js;
vertex colour carries the tint. Coordinates are metres with Blender's Z up.
"""
from math import cos, sin, pi, radians, sqrt, atan2, hypot
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix, Vector
from pack import pack

root = Path(__file__).resolve().parent.parent


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def linear(c):
    """0xRRGGBB (sRGB) to a linear RGBA tuple."""
    out = []
    for shift in (16, 8, 0):
        v = (c >> shift & 255) / 255
        out.append(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4)
    return (*out, 1)


def material(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes['Principled BSDF']
    tint = m.node_tree.nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Color'
    m.node_tree.links.new(tint.outputs['Color'], shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = .2 if name in ('glass', 'window', 'pane') else .8
    if name in ('glow', 'neon'):
        m.node_tree.links.new(tint.outputs['Color'], shader.inputs['Emission Color'])
        shader.inputs['Emission Strength'].default_value = 1.5
    return m


class Forge:
    """Collects bmesh parts and joins them per group and material."""

    def __init__(self):
        self.groups = {}
        self.group = 'shell'
        self.frame = Matrix()
        self.canopy = None  # centre that leaf cards face away from, so a plant is lit as one body

    def _add(self, bm, tint, kind, matrix=None, shade=None):
        bm.transform(self.frame @ (matrix or Matrix()))
        if (self.frame @ (matrix or Matrix())).to_3x3().determinant() < 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        color = bm.loops.layers.float_color.new('Color')
        base = linear(tint)
        for f in bm.faces:
            for loop in f.loops:
                k = shade(loop.vert.co) if shade else 1
                loop[color] = (base[0] * k, base[1] * k, base[2] * k, 1)
        mesh = bpy.data.meshes.new('part')
        bm.to_mesh(mesh)
        bm.free()
        self.groups.setdefault((self.group, kind), []).append(mesh)

    # -- Solids -------------------------------------------------------------
    def box(self, x, y, z, w, d, h, tint, kind='body', bevel=0, turn=0, tilt=(0, 0)):
        """Centred on x/y, standing on z."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
        if bevel:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, w * .45, d * .45, h * .45), segments=1, affect='EDGES')
        self._add(bm, tint, kind, Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(turn, 4, 'Z')
                  @ Matrix.Rotation(tilt[0], 4, 'X') @ Matrix.Rotation(tilt[1], 4, 'Y'))

    def beam(self, a, b, r, tint, kind='body', sides=4, r2=None):
        a, b = Vector(a), Vector(b)
        axis = b - a
        if axis.length < 1e-4:
            return
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, segments=sides, radius1=r, radius2=r if r2 is None else r2, depth=axis.length,
                              cap_ends=True, matrix=Matrix.Rotation(pi / sides, 4, 'Z'))
        self._smooth(bm, sides)
        self._add(bm, tint, kind, Matrix.Translation((a + b) / 2) @ axis.to_track_quat('Z', 'Y').to_matrix().to_4x4())

    @staticmethod
    def _smooth(bm, sides):
        if sides > 7:
            for f in bm.faces:
                f.smooth = len(f.verts) == 4 and abs(f.normal.z) < .999

    def lathe(self, x, y, z, profile, tint, kind='body', sides=16, smooth=True, turn=0, squash=1):
        """Profile is [(radius, height)...] from bottom to top."""
        bm = bmesh.new()
        rings = []
        for r, h in profile:
            if r < 1e-4:
                rings.append([bm.verts.new((0, 0, h))])
            else:
                rings.append([bm.verts.new((r * cos(2 * pi * k / sides + turn), r * squash * sin(2 * pi * k / sides + turn), h)) for k in range(sides)])
        for low, high in zip(rings, rings[1:]):
            for k in range(sides):
                j = (k + 1) % sides
                loop = [low[k % len(low)], low[j % len(low)], high[j % len(high)], high[k % len(high)]]
                loop = [v for i, v in enumerate(loop) if v not in loop[:i]]
                if len(loop) > 2:
                    f = bm.faces.new(loop)
                    f.smooth = smooth
        if smooth:
            bm.normal_update()
            for e in bm.edges:
                if len(e.link_faces) == 2 and e.link_faces[0].normal.angle(e.link_faces[1].normal, 0) > radians(38):
                    e.smooth = False
        self._add(bm, tint, kind, Matrix.Translation((x, y, z)))

    def plate(self, outline, holes, origin, right, up, depth, tint, kind='body', bevel=0, steps=10):
        """Extrude a 2D outline with holes. Front face looks along right x up."""
        curve = bpy.data.curves.new('outline', 'CURVE')
        curve.dimensions = '2D'
        curve.fill_mode = 'BOTH'
        curve.extrude = depth / 2
        curve.bevel_depth = bevel
        curve.bevel_resolution = 0
        for ring in [outline, *holes]:
            s = curve.splines.new('POLY')
            s.points.add(len(ring) - 1)
            for p, q in zip(s.points, ring):
                p.co = (*q, 0, 1)
            s.use_cyclic_u = True
        obj = bpy.data.objects.new('outline', curve)
        bpy.context.collection.objects.link(obj)
        mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(obj)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        r, u = Vector(right).normalized(), Vector(up).normalized()
        n = r.cross(u)
        m = Matrix((r, u, n)).transposed().to_4x4()
        self._add(bm, tint, kind, Matrix.Translation(Vector(origin) - n * depth / 2) @ m)

    def poly(self, points, tint, kind='body', double=False):
        """Single flat face, counter-clockwise from outside."""
        bm = bmesh.new()
        bm.faces.new([bm.verts.new(p) for p in points])
        if double:
            bm.faces.new([bm.verts.new(p) for p in reversed(points)])
        self._add(bm, tint, kind)

    def ball(self, x, y, z, r, tint, kind='body', level=2, scale=(1, 1, 1), smooth=True):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=level, radius=r)
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
        for f in bm.faces:
            f.smooth = smooth
        self._add(bm, tint, kind, Matrix.Translation((x, y, z)))

    # -- Soft and round forms -----------------------------------------------
    def rbox(self, x, y, z, w, d, h, tint, kind='body', r=.008, turn=0, tilt=(0, 0), steps=1):
        """Box with rolled edges. Rounded normals come from `objects(soft=True)`."""
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1)
        bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
        r = min(r, w * .45, d * .45, h * .45)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=r, segments=steps, profile=.5, affect='EDGES')
        self._add(bm, tint, kind, Matrix.Translation((x, y, z + h / 2)) @ Matrix.Rotation(turn, 4, 'Z')
                  @ Matrix.Rotation(tilt[0], 4, 'X') @ Matrix.Rotation(tilt[1], 4, 'Y'))

    def tube(self, points, r, tint, kind='metal', sides=8, closed=False):
        """Round bar along a polyline; r is a number or one radius per point."""
        pts = [Vector(p) for p in points]
        n = len(pts)
        radius = r if isinstance(r, (list, tuple)) else [r] * n
        bm, rings, normal = bmesh.new(), [], None
        for k, p in enumerate(pts):
            a = pts[k - 1] if k or closed else p
            b = pts[(k + 1) % n] if k < n - 1 or closed else p
            t = (b - a).normalized()
            if normal is None:
                normal = t.orthogonal().normalized()
            normal = (normal - t * normal.dot(t)).normalized()
            side = t.cross(normal)
            rings.append([bm.verts.new(p + (normal * cos(2 * pi * i / sides) + side * sin(2 * pi * i / sides)) * radius[k]) for i in range(sides)])
        for k in range(n if closed else n - 1):
            a, b = rings[k], rings[(k + 1) % n]
            for i in range(sides):
                bm.faces.new((a[i], a[(i + 1) % sides], b[(i + 1) % sides], b[i])).smooth = True
        if not closed:
            bm.faces.new(rings[0][::-1])
            bm.faces.new(rings[-1])
        self._add(bm, tint, kind)

    def loft(self, rings, tint, kind='body', caps=True, matrix=None, shade=None):
        """Skin equal-length rings of points, each counter-clockwise about the path."""
        bm = bmesh.new()
        made = [[bm.verts.new(p) for p in ring] for ring in rings]
        n = len(made[0])
        for a, b in zip(made, made[1:]):
            for i in range(n):
                f = bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
                f.smooth = True
        if caps:
            bm.faces.new(made[0][::-1])
            bm.faces.new(made[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        self._add(bm, tint, kind, matrix, shade)

    def sheet(self, at, nu, nv, thick, tint, kind='body', matrix=None, shade=None):
        """Solid shell around the surface at(u, v), u and v in 0..1."""
        bm = bmesh.new()
        grid = [[Vector(at(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
        sides = []
        for s in (1, -1):
            layer = []
            for j in range(nv + 1):
                row = []
                for i in range(nu + 1):
                    du = grid[j][min(nu, i + 1)] - grid[j][max(0, i - 1)]
                    dv = grid[min(nv, j + 1)][i] - grid[max(0, j - 1)][i]
                    n = du.cross(dv)
                    n = n.normalized() if n.length > 1e-9 else Vector((0, 0, 1))
                    row.append(bm.verts.new(grid[j][i] + n * thick / 2 * s))
                layer.append(row)
            sides.append(layer)
        for s, layer in enumerate(sides):
            for j in range(nv):
                for i in range(nu):
                    q = (layer[j][i], layer[j][i + 1], layer[j + 1][i + 1], layer[j + 1][i])
                    bm.faces.new(q if s == 0 else q[::-1]).smooth = True
        top, low = sides
        rim = [(0, i) for i in range(nu)] + [(j, nu) for j in range(nv)] + [(nv, i) for i in range(nu, 0, -1)] + [(j, 0) for j in range(nv, 0, -1)]
        for (a, b), (c, d) in zip(rim, rim[1:] + rim[:1]):
            bm.faces.new((low[a][b], low[c][d], top[c][d], top[a][b]))
        self._add(bm, tint, kind, matrix, shade)

    def card(self, corners, uv, tint, kind='leafcard', normal=None):
        """Textured quad. `uv` holds u0, v0, u1, v1 of the atlas."""
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new(p) for p in corners])
        layer = bm.loops.layers.uv.new('UVMap')
        u0, v0, u1, v1 = uv
        for loop, c in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
            loop[layer].uv = c
        self._add(bm, tint, kind)

    # -- Output -------------------------------------------------------------
    def objects(self, prefix, at=(0, 0, 0), soft=False, crease=50):
        made = []
        for (group, kind), meshes in self.groups.items():
            bm = bmesh.new()
            for m in meshes:
                bm.from_mesh(m)
                bpy.data.meshes.remove(m)
            mesh = bpy.data.meshes.new(f'{prefix}.{group}.{kind}')
            if soft:
                bm.normal_update()
                for f in bm.faces:
                    f.smooth = True
                for e in bm.edges:
                    if len(e.link_faces) == 2 and e.link_faces[0].normal.angle(e.link_faces[1].normal, 0) > radians(crease):
                        e.smooth = False
            bm.to_mesh(mesh)
            bm.free()
            if self.canopy and kind.endswith(('leaf', 'leafcard')):
                centre = Vector(self.canopy)
                mesh.normals_split_custom_set([((mesh.vertices[l.vertex_index].co - centre).normalized() + Vector((0, 0, .8))).normalized() for l in mesh.loops])
            mesh.materials.append(material(kind))
            obj = bpy.data.objects.new(mesh.name, mesh)
            obj.location = at
            bpy.context.collection.objects.link(obj)
            if soft and not kind.endswith('leafcard'):
                w = obj.modifiers.new('Rounded edges', 'WEIGHTED_NORMAL')
                w.keep_sharp, w.weight = True, 90
            made.append(obj)
        self.groups = {}
        return made


def arch(x, y, w, h, steps=10, rise=None):
    """Closed ring: rectangular opening with a round (or segmental) head.
    x is the centre, y the sill and h the total height."""
    rise = w / 2 if rise is None else rise
    spring = y + h - rise
    ring = [(x - w / 2, y), (x + w / 2, y)]
    if rise <= 0:
        return ring + [(x + w / 2, y + h), (x - w / 2, y + h)]
    radius = (w * w / 4 + rise * rise) / (2 * rise)
    half = atan2(w / 2, radius - rise)
    for k in range(steps + 1):
        a = half - 2 * half * k / steps
        ring.append((x + radius * sin(a), spring - (radius - rise) + radius * cos(a)))
    return ring


def rect(x, y, w, h):
    return [(x - w / 2, y), (x + w / 2, y), (x + w / 2, y + h), (x - w / 2, y + h)]


def export(name, blend=None, attributes=True):
    """Write web/assets/NAME.glb, and an editable document next to it."""
    out = root / 'web/assets' / (name + '.glb')
    out.parent.mkdir(parents=True, exist_ok=True)
    options = dict(filepath=str(out), export_format='GLB', export_apply=True, export_yup=True,
                   export_materials='EXPORT', export_animations=False)
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    if attributes and 'export_vertex_color' in props:
        options.update(export_vertex_color='NAME', export_vertex_color_name='Color', export_all_vertex_colors=False)
    bpy.ops.export_scene.gltf(**{k: v for k, v in options.items() if k in props})
    pack(out)
    if blend:
        Path(blend).parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    triangles = sum(len(p.vertices) - 2 for m in bpy.data.meshes if m.users for p in m.polygons)
    print(f'{name}: {len(bpy.data.objects)} objects, {triangles} triangles, {out.stat().st_size / 1024:.0f} KB')
