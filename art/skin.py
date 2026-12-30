"""Write skinned figures as a small GLB: 28 bytes per vertex.

Bones carry translations only, as in the CC0 visitor, so one set of movements
drives everybody. Positions and texture places are stored as fractions; the
factors are in each mesh's extras (`span`, `cloth`) and web/people.js undoes them.
"""
import json
import struct
from pathlib import Path
import bpy
import numpy as np
from tailor import BONES, full, root

yup = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)


def export(name, blend=None, lods=()):
    """`lods`: triangles of the coarser models that art/pack.mjs adds for people further away."""
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    heads = {b.name: yup @ np.array(b.head_local) for b in arm.data.bones}
    order = [full(b) for b in BONES]
    views, accessors, blob = [], [], bytearray()

    def write(a, component, kind, normalized=False, target=34962, bounds=False):
        raw = a.tobytes()
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(raw), **({'target': target} if target else {})})
        if target == 34962:
            views[-1]['byteStride'] = a.shape[1] * a.itemsize
        blob.extend(raw + bytes(-len(raw) % 4))
        e = {'bufferView': len(views) - 1, 'componentType': component, 'count': len(a), 'type': kind}
        if normalized:
            e['normalized'] = True
        if bounds:
            e['min'], e['max'] = [int(v) for v in a[:, :3].min(0)], [int(v) for v in a[:, :3].max(0)]
        accessors.append(e)
        return len(accessors) - 1

    nodes, meshes, tri = [], [], 0
    for b in order:
        parent = arm.data.bones[b].parent
        t = heads[b] - (heads[parent.name] if parent else 0)
        nodes.append({'name': b, 'translation': [round(float(v), 6) for v in t]})
    for b in order:
        parent = arm.data.bones[b].parent
        if parent:
            nodes[order.index(parent.name)].setdefault('children', []).append(order.index(b))
    inverse = np.tile(np.eye(4, dtype=np.float32), (len(order), 1, 1))
    for k, b in enumerate(order):
        inverse[k, 3, :3] = -heads[b]            # Column-major.
    skin = {'joints': list(range(len(order))), 'skeleton': order.index(full('Hips')), 'inverseBindMatrices': write(inverse.reshape(-1, 16), 5126, 'MAT4', target=None)}
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        me = o.data
        me.calc_loop_triangles()
        n = len(me.vertices)
        co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ yup.T
        col = np.empty(n * 4); me.color_attributes['Color'].data.foreach_get('color', col); col = col.reshape(-1, 4)
        loops = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', loops)
        uv = np.empty(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        uv[:, 1] = np.where(uv[:, 0] >= 9.5, 1 - uv[:, 1], uv[:, 1])
        nor = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get('vector', nor); nor = nor.reshape(-1, 3) @ yup.T
        t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', t)
        span, cloth = float(np.abs(co).max()), 12.
        slot = [g.name for g in o.vertex_groups]
        joint, weight = np.zeros((n, 4), np.uint8), np.zeros((n, 4))
        for v in me.vertices:
            for k, g in enumerate(sorted(v.groups, key=lambda g: -g.weight)[:4]):
                joint[v.index, k], weight[v.index, k] = order.index(slot[g.group]), g.weight
        weight = np.round(weight / weight.sum(1, keepdims=True) * 255).astype(int)
        weight[:, 0] += 255 - weight.sum(1)
        pos = np.round(co[loops] / span * 32767).astype(np.int16)
        key = np.concatenate([loops[:, None], np.round(nor * 127), np.round(np.clip(uv, 0, cloth) / cloth * 65535)], 1).astype(int)
        uniq, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True)
        back = back.reshape(-1)
        v = loops[first]
        pad = lambda a, dtype: np.concatenate([a, np.zeros((len(a), 1))], 1).astype(dtype)
        attributes = {
            'POSITION': write(pad(pos[first], np.int16), 5122, 'VEC3', True, bounds=True),
            'NORMAL': write(pad(np.clip(uniq[:, 1:4], -127, 127), np.int8), 5120, 'VEC3', True),
            'TEXCOORD_0': write(uniq[:, 4:6].astype(np.uint16), 5123, 'VEC2', True),
            'COLOR_0': write(np.round(np.clip(col[v], 0, 1) * 255).astype(np.uint8), 5121, 'VEC4', True),
            'JOINTS_0': write(joint[v], 5121, 'VEC4'),
            'WEIGHTS_0': write(weight[v].astype(np.uint8), 5121, 'VEC4', True)}
        index = back[t]
        small = len(uniq) < 65536
        meshes.append({'name': o.name, 'extras': {'span': span, 'cloth': cloth, **({'lods': list(lods)} if lods else {})}, 'primitives': [{'attributes': attributes, 'material': 0,
                       'indices': write(index.astype(np.uint16 if small else np.uint32).reshape(-1, 1), 5123 if small else 5125, 'SCALAR', target=34963)}]})
        nodes.append({'name': o.name, 'mesh': len(meshes) - 1, 'skin': 0})
        tri += len(t) // 3
    doc = {'asset': {'version': '2.0', 'generator': 'whiteout-2091 art/skin.py', 'extras': {'license': 'CC0', 'note': 'Face, hands and skeleton: pixiv Inc., Sendagaya Shibu (CC0)'}},
           'scene': 0, 'scenes': [{'nodes': [order.index(full('Hips')), *range(len(order), len(nodes))]}], 'nodes': nodes, 'meshes': meshes, 'skins': [skin],
           'materials': [{'name': 'cloth', 'doubleSided': True}], 'accessors': accessors, 'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
           'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization']}
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    out = root / 'web/assets' / (name + '.glb')
    out.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28 + len(text) + len(blob), len(text), b'JSON') + text + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    if blend:
        Path(blend).parent.mkdir(parents=True, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
    print(f'{name}: {len(meshes)} figures, {tri} triangles, {out.stat().st_size // 1024} KB')
