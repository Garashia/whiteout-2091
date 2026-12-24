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

    # -- Output -------------------------------------------------------------
    def objects(self, prefix, at=(0, 0, 0)):
        made = []
        for (group, kind), meshes in self.groups.items():
            bm = bmesh.new()
            for m in meshes:
                bm.from_mesh(m)
                bpy.data.meshes.remove(m)
            mesh = bpy.data.meshes.new(f'{prefix}.{group}.{kind}')
            bm.to_mesh(mesh)
            bm.free()
            mesh.materials.append(material(kind))
            obj = bpy.data.objects.new(mesh.name, mesh)
            obj.location = at
            bpy.context.collection.objects.link(obj)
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
    if blend:
        Path(blend).parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    triangles = sum(len(p.vertices) - 2 for m in bpy.data.meshes if m.users for p in m.polygons)
    print(f'{name}: {len(bpy.data.objects)} objects, {triangles} triangles, {out.stat().st_size / 1024:.0f} KB')
