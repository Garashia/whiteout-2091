"""Blender: turn the stock of a shelf into one picture with depth.

Each shelf is photographed square from the front by Cycles: colour with its
contact shade, surface direction, and distance behind the front plane. The
stock meshes are then replaced by a single pane that carries its place in the
sheet, which web/relief.js reads as a height field. Frames and boards stay real.
Writes web/assets/surfaces/goods.webp, goods-n.webp and goods-d.webp.
Called from art/fittings.py.
"""
import tempfile
from dataclasses import dataclass
from math import pi
from pathlib import Path
import numpy as np
from PIL import Image
from forge import bpy, bmesh, root, material

WIDE, HIGH, SCALE = 2400, 2048, 420     # Pixels of the sheet and pixels to the metre; web/relief.js repeats them.


@dataclass
class Shelf:
    name: str
    half: float
    low: float
    high: float
    front: float
    depth: int
    x: int
    y: int
    both: bool = False      # A second pane on the back of an island.

    @property
    def pixels(self):
        return round(2 * self.half * SCALE), round((self.high - self.low) * SCALE)


def _surface(kind, shelf):
    """Emission that writes colour, direction or depth into the picture."""
    m = bpy.data.materials.new('bake ' + kind)
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links.new
    n.clear()
    out, glow, geo = n.new('ShaderNodeOutputMaterial'), n.new('ShaderNodeEmission'), n.new('ShaderNodeNewGeometry')
    link(glow.outputs[0], out.inputs[0])
    if kind == 'colour':
        tint, shade, near = n.new('ShaderNodeVertexColor'), n.new('ShaderNodeAmbientOcclusion'), n.new('ShaderNodeAmbientOcclusion')
        tint.layer_name = 'Color'
        shade.inputs['Distance'].default_value, near.inputs['Distance'].default_value = .30, .035
        shade.samples = near.samples = 1
        times, mix = n.new('ShaderNodeMath'), n.new('ShaderNodeMix')
        times.operation = 'MULTIPLY'
        link(shade.outputs['AO'], times.inputs[0])
        link(near.outputs['AO'], times.inputs[1])
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1
        colours = [s for s in mix.inputs if s.type == 'RGBA']
        link(tint.outputs['Color'], colours[0])
        ramp = n.new('ShaderNodeMapRange')      # Never quite black between the packets.
        ramp.inputs['To Min'].default_value = .16
        link(times.outputs[0], ramp.inputs['Value'])
        link(ramp.outputs[0], colours[1])
        link([s for s in mix.outputs if s.type == 'RGBA'][0], glow.inputs['Color'])
    elif kind == 'normal':
        half = n.new('ShaderNodeVectorMath')
        half.operation = 'MULTIPLY_ADD'
        half.inputs[1].default_value, half.inputs[2].default_value = (.5, .5, .5), (.5, .5, .5)
        link(geo.outputs['Normal'], half.inputs[0])
        link(half.outputs[0], glow.inputs['Color'])
    else:
        split, ramp = n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeMapRange')
        ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = shelf.front, shelf.front + shelf.depth / 100
        link(geo.outputs['Position'], split.inputs[0])
        link(split.outputs['Y'], ramp.inputs['Value'])
        link(ramp.outputs[0], glow.inputs['Color'])
    return m


def _picture(shelf, kind, samples):
    scene, layer = bpy.context.scene, bpy.context.view_layer
    w, h = shelf.pixels
    scene.render.engine = 'CYCLES'
    scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.max_bounces = samples, False, 0
    scene.cycles.pixel_filter_type, scene.cycles.filter_width = ('BOX' if kind == 'depth' else 'BLACKMAN_HARRIS'), 1.
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = w, h, 100
    settings = scene.render.image_settings
    settings.file_format, settings.color_depth = 'OPEN_EXR', '32'
    layer.material_override = _surface(kind, shelf)
    with tempfile.TemporaryDirectory() as folder:
        scene.render.filepath = str(Path(folder) / 'shelf.exr')
        bpy.ops.render.render(write_still=True)
        image = bpy.data.images.load(scene.render.filepath)
        data = np.empty(w * h * image.channels, np.float32)
        image.pixels.foreach_get(data)
        data = data.reshape(h, w, -1)[::-1, :, :3].copy()
        bpy.data.images.remove(image)
    layer.material_override = None
    return data


def shoot(shelves):
    scene = bpy.context.scene
    lens = bpy.data.cameras.new('Shelf camera')
    lens.type = 'ORTHO'
    camera = bpy.data.objects.new('Shelf camera', lens)
    bpy.context.collection.objects.link(camera)
    scene.camera = camera
    colour, normal, depth = np.full((HIGH, WIDE, 3), .5, np.float32), np.full((HIGH, WIDE, 3), .5, np.float32), np.ones((HIGH, WIDE), np.float32)
    everything = [o for o in bpy.data.objects if o.type == 'MESH']
    for shelf in shelves:
        w, h = shelf.pixels
        assert shelf.x + w <= WIDE and shelf.y + h <= HIGH, shelf.name
        for o in everything:
            o.hide_render = o.name.split('.')[0] != shelf.name or o.name.endswith(('.pane', '.glow'))
        camera.location, camera.rotation_euler = (0, -4, (shelf.low + shelf.high) / 2), (pi / 2, 0, 0)
        lens.ortho_scale, lens.clip_end = max(w, h) / SCALE, 10
        at = np.s_[shelf.y:shelf.y + h, shelf.x:shelf.x + w]
        colour[at] = _picture(shelf, 'colour', 64)
        normal[at] = _picture(shelf, 'normal', 16)
        depth[at] = _picture(shelf, 'depth', 1)[..., 0]
    for shelf in shelves:
        _pane(shelf, *shelf.pixels)
    for o in everything:
        o.hide_render = False
        if o.name.split('.')[1] == 'goods':
            bpy.data.objects.remove(o)
    bpy.data.objects.remove(camera)
    folder = root / 'web/assets/surfaces'
    srgb = np.where(colour <= .0031308, colour * 12.92, 1.055 * np.maximum(colour, 1e-6) ** (1 / 2.4) - .055)
    # Right, up and towards the viewer, as the page wants it.
    facing = np.stack([normal[..., 0], normal[..., 2], 1 - normal[..., 1]], -1)
    for name, data, options in (('goods', srgb, dict(quality=86)), ('goods-n', facing, dict(quality=86)), ('goods-d', depth, dict(lossless=True, quality=90))):
        pixels = np.round(np.clip(data, 0, 1) * 255).astype(np.uint8)
        path = folder / (name + '.webp')
        Image.fromarray(pixels).convert('RGB').save(path, method=6, **options)
        print(f'{path.name}: {path.stat().st_size // 1024} KB')


def _pane(shelf, w, h):
    """The pane keeps the corners of its picture as vertex colour, so the ray stays inside."""
    corners = [(-shelf.half, shelf.low), (shelf.half, shelf.low), (shelf.half, shelf.high), (-shelf.half, shelf.high)]
    u0, v0, u1, v1 = shelf.x / WIDE, shelf.y / HIGH, (shelf.x + w) / WIDE, (shelf.y + h) / HIGH
    bm = bmesh.new()
    uv, tint = bm.loops.layers.uv.new('UVMap'), bm.loops.layers.float_color.new('Color')
    for s in (1, -1) if shelf.both else (1,):
        f = bm.faces.new([bm.verts.new((x * s, shelf.front * s, z)) for x, z in corners])
        for loop, (u, v) in zip(f.loops, ((u0, v1), (u1, v1), (u1, v0), (u0, v0))):
            loop[uv].uv, loop[tint] = (u, 1 - v), (u0, v0, u1, v1)
    kind = f'relief{shelf.depth}'
    mesh = bpy.data.meshes.new(f'{shelf.name}.shell.{kind}')
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(material(kind))
    bpy.context.collection.objects.link(bpy.data.objects.new(mesh.name, mesh))
