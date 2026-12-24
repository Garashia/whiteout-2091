"""Blender: Teine, Maruyama and Moiwa west of the city.

The relief is ridged noise cut by slope-following gullies. A relief texture
keeps the fine valleys while the mesh itself stays small enough for phones.
Usage: blender -b --factory-startup -P art/mountains.py -- [out.blend]
"""
import sys
from math import pi
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import numpy as np
from forge import bpy, bmesh, reset, export, Forge

reset()
rng = np.random.default_rng(2091)
table = rng.random((256, 256, 2)) * 2 - 1


def corner(i, j):
    return table[i.astype(int) & 255, j.astype(int) & 255]


def gradient(x, y):
    """Gradient noise and its derivatives."""
    i, j = np.floor(x), np.floor(y)
    fx, fy = x - i, y - j
    u, v = fx ** 3 * (fx * (fx * 6 - 15) + 10), fy ** 3 * (fy * (fy * 6 - 15) + 10)
    total = 0
    for a in (0, 1):
        for b in (0, 1):
            g = corner(i + a, j + b)
            w = (u if a else 1 - u) * (v if b else 1 - v)
            total = total + w * (g[..., 0] * (fx - a) + g[..., 1] * (fy - b))
    return total


def gullies(x, y, dx, dy):
    """Cosine furrows running down the local slope, blended between cells."""
    i, j = np.floor(x), np.floor(y)
    value = weight = 0
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            g = corner(i + a, j + b) * .5
            px, py = x - i - a - g[..., 0], y - j - b - g[..., 1]
            w = np.exp(-2.2 * (px * px + py * py))
            value = value + np.cos((px * dy - py * dx) * 2 * pi) * w
            weight = weight + w
    return value / weight


W, H = 1536, 320
span = (.36 * pi, 1.60 * pi)
u = np.linspace(0, 1, W)[None, :].repeat(H, 0)
v = np.linspace(0, 1, H)[:, None].repeat(W, 1)
a, r = span[0] + (span[1] - span[0]) * u, 2450 + 2050 * v
x, y = np.cos(a) * r, np.sin(a) * r


def peak(angle, radius, height, width, power=1.):
    d = np.hypot(x - np.cos(angle * pi) * radius, y - np.sin(angle * pi) * radius) / width
    return height * np.exp(-(d ** (1.55 * power)))


ends = np.clip(np.sin(np.clip(u, 0, 1) * pi), 0, 1) ** .55
ridge = sum(.42 ** k * (1 - 2.1 * np.abs(gradient(x / (1250 / 2 ** k) + 7 * k, y / (1250 / 2 ** k) - 3 * k))) for k in range(5)) / 1.7
rise = np.clip((r - 2560) / 1500, 0, 1)
h = (70 * rise ** 1.2 + 170 * np.clip(ridge - .1, 0, 2) * rise ** 1.1) * ends
h = h + peak(.692, 3130, 390, 520) + peak(.665, 3500, 170, 520)                       # Moiwa and Mt. Jozankei side
h = h + peak(.975, 2900, 170, 340, 1.3)                                            # Maruyama
h = h + peak(1.293, 3560, 560, 720, .9) + peak(1.21, 3800, 210, 520) + peak(1.38, 3900, 240, 520)   # Teine
h = h + 34 * gradient(x / 260, y / 260) * rise

ds = (r * (span[1] - span[0]) / (W - 1), 2050 / (H - 1))


def slope(f):
    along = np.gradient(f, axis=1) / ds[0]
    out = np.gradient(f, axis=0) / ds[1]
    c, s = np.cos(a), np.sin(a)
    return out * c - along * s, out * s + along * c


carved = np.zeros_like(h)
for k in range(5):
    size = 210 / 1.9 ** k
    gx, gy = slope(h + carved)
    steep = np.hypot(gx, gy) + 1e-6
    drive = np.minimum(1, steep * 2.4)
    carved += 30 / 1.95 ** k * drive * (gullies(x / size, y / size, gx / steep * 1.15, gy / steep * 1.15) - .25)
h = h + carved
h = np.where(v < .05, -26 + (h + 26) * (v / .05), h)

gx, gy = slope(h)
length = np.sqrt(gx * gx + gy * gy + 1)


def blur(f, n):
    for axis in (0, 1):
        pad = [(n, n) if q == axis else (0, 0) for q in (0, 1)]
        c = np.cumsum(np.pad(f, pad, 'edge'), axis=axis)
        c = np.concatenate([np.zeros_like(np.take(c, [0], axis)), c], axis)
        size = f.shape[axis]
        f = (np.take(c, np.arange(2 * n + 1, 2 * n + 1 + size - 0) - 0, axis, mode='clip') - np.take(c, np.arange(size), axis)) / (2 * n + 1)
    return f


hollow = np.clip(.62 + (h - blur(h, 7)) / 26 + (h - blur(h, 22)) / 90, 0, 1)
pixels = np.stack([.5 - .5 * gx / length, .5 - .5 * gy / length, hollow, np.ones_like(h)], -1).astype(np.float32)
image = bpy.data.images.new('Relief', W, H)
image.colorspace_settings.name = 'Non-Color'
image.pixels.foreach_set(pixels.ravel())
image.file_format = 'JPEG'
target = Path(bpy.app.tempdir) / 'relief.jpg'
bpy.context.scene.render.image_settings.quality = 90
image.filepath_raw = str(target)
image.save(quality=90)
image = bpy.data.images.load(str(target))
image.colorspace_settings.name = 'Non-Color'
image.pack()

paint = bpy.data.materials.new('Relief')
paint.use_nodes = True
node = paint.node_tree.nodes.new('ShaderNodeTexImage')
node.image = image
node.extension = 'EXTEND'
paint.node_tree.links.new(node.outputs['Color'], paint.node_tree.nodes['Principled BSDF'].inputs['Base Color'])

# Regular grid, then let Blender spend triangles on the skyline and gullies.
step = 4
cols, rows = np.arange(0, W, step), np.arange(0, H, step)
cols[-1], rows[-1] = W - 1, H - 1
verts = [(x[j, i], -y[j, i], h[j, i]) for j in rows for i in cols]
n = len(cols)
faces = [(j * n + i, j * n + n + i, j * n + n + i + 1, j * n + i + 1) for j in range(len(rows) - 1) for i in range(n - 1)]
mesh = bpy.data.meshes.new('Range')
mesh.from_pydata(verts, [], faces)
layer = mesh.uv_layers.new(name='UVMap')
flat = [(i / (W - 1), j / (H - 1)) for j in rows for i in cols]
for loop in mesh.loops:
    layer.data[loop.index].uv = flat[loop.vertex_index]
mesh.materials.append(paint)
mesh.update()
if mesh.polygons[len(mesh.polygons) // 2].normal.z < 0:
    mesh.flip_normals()
obj = bpy.data.objects.new('Range', mesh)
bpy.context.collection.objects.link(obj)
for p in mesh.polygons:
    p.use_smooth = True
mod = obj.modifiers.new('Reduce', 'DECIMATE')
mod.ratio = .32

# Transmission masts on Teine, the ropeway summit house on Moiwa.
f = Forge()


def summit(angle, radius):
    j = int(round((radius - 2450) / 2050 * (H - 1)))
    i = int(round((angle * pi - span[0]) / (span[1] - span[0]) * (W - 1)))
    area = h[max(0, j - 14):j + 14, max(0, i - 14):i + 14]
    dj, di = np.unravel_index(np.argmax(area), area.shape)
    j, i = max(0, j - 14) + dj, max(0, i - 14) + di
    print('summit', angle, 'uv', i / (W - 1), j / (H - 1), 'height', h[j, i])
    return x[j, i], -y[j, i], h[j, i]


px, py, pz = summit(1.293, 3560)
for k, (dx, tall) in enumerate([(-52, 58), (-26, 74), (0, 88), (30, 66), (58, 50)]):
    for q in range(6):
        f.box(px + dx * .5, py + dx, pz - 4 + tall * q / 6, 4.4 - q * .5, 4.4 - q * .5, tall / 6, 0xb4483c if q % 2 else 0xe6e8ea, 'mast')
f.group = 'mast'
masts = f.objects('Masts')
masts[0].name = 'Masts'
f = Forge()
px, py, pz = summit(.692, 3130)
f.box(px, py, pz - 6, 46, 20, 15, 0xd9d2c4, 'house')
f.box(px, py, pz + 9, 50, 24, 3, 0xffd89a, 'house')
f.box(px + 10, py, pz + 12, 14, 14, 8, 0xe9e6dc, 'house')
house = f.objects('Summit')
house[0].name = 'Summit'
export('mountains', sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else root / 'art/editable/mountains.blend' if (root := Path(__file__).resolve().parent.parent) else None)
