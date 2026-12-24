"""Shrink a GLB in place: 16-bit positions, 8-bit normals and colours.

Uses the core KHR_mesh_quantization extension, which three.js reads without a
decoder. Usage: python3 art/pack.py web/assets/NAME.glb ...     (NumPy)
"""
import json
import struct
import sys
from pathlib import Path
import numpy as np

TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def pack(path):
    path = Path(path)
    data = path.read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    doc = json.loads(data[20:20 + size])
    if 'KHR_mesh_quantization' in doc.get('extensionsUsed', []) or doc.get('skins') or doc.get('animations'):
        return
    blob = data[28 + size:]

    def read(index):
        a = doc['accessors'][index]
        v, n = doc['bufferViews'][a['bufferView']], WIDTH[a['type']]
        out = np.frombuffer(blob, TYPES[a['componentType']], a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
        if a.get('normalized'):
            out = out / np.iinfo(out.dtype).max
        return out

    accessors, views, chunks, offset = [], [], [], 0

    def write(array, kind, target, normalized=False, bounds=False):
        nonlocal offset
        width = array.shape[1] * array.itemsize
        stride = (width + 3) // 4 * 4 if target == 34962 else width
        if stride != width:
            array = np.pad(array, ((0, 0), (0, (stride - width) // array.itemsize)))
        raw = array.tobytes()
        raw += b'\0' * (-len(raw) % 4)
        view = {'buffer': 0, 'byteOffset': offset, 'byteLength': len(raw), 'target': target}
        if target == 34962:
            view['byteStride'] = stride
        views.append(view)
        chunks.append(raw)
        offset += len(raw)
        entry = {'bufferView': len(views) - 1, 'componentType': next(k for k, t in TYPES.items() if t == array.dtype.type), 'count': len(array), 'type': kind}
        if normalized:
            entry['normalized'] = True
        if bounds:
            entry['min'], entry['max'] = [int(v) for v in array[:, :3].min(0)], [int(v) for v in array[:, :3].max(0)]
        accessors.append(entry)
        return len(accessors) - 1

    owner = {}
    for node in doc['nodes']:
        if 'mesh' in node:
            assert node['mesh'] not in owner, 'shared mesh'
            owner[node['mesh']] = node
    for m, mesh in enumerate(doc['meshes']):
        span = max(float(np.abs(read(p['attributes']['POSITION'])).max()) for p in mesh['primitives']) or 1.
        node = owner[m]
        node['scale'] = [span * s for s in node.get('scale', [1, 1, 1])]
        for p in mesh['primitives']:
            index = read(p['indices']).astype(np.uint32)
            a = p['attributes']
            position = np.round(read(a['POSITION']) / span * 32767).astype(np.int16)
            out = {'POSITION': write(position, 'VEC3', 34962, True, True)}
            if 'NORMAL' in a:
                out['NORMAL'] = write(np.round(np.clip(read(a['NORMAL']), -1, 1) * 127).astype(np.int8), 'VEC3', 34962, True)
            if 'TEXCOORD_0' in a:
                uv = read(a['TEXCOORD_0'])
                inside = uv.min() >= 0 and uv.max() <= 1
                out['TEXCOORD_0'] = write(np.round(uv * 65535).astype(np.uint16), 'VEC2', 34962, True) if inside else write(uv.astype(np.float32), 'VEC2', 34962)
            if 'COLOR_0' in a:
                c = read(a['COLOR_0'])
                c = np.concatenate([c, np.ones((len(c), 4 - c.shape[1]))], 1)
                # 16 bits keep the dark end of linear colour free of steps.
                out['COLOR_0'] = write(np.round(np.clip(c, 0, 1) * 65535).astype(np.uint16), 'VEC4', 34962, True)
            p['attributes'] = out
            small = len(position) < 65536
            p['indices'] = write(index.astype(np.uint16 if small else np.uint32).reshape(-1, 1), 'SCALAR', 34963)
    for image in doc.get('images', []):
        if 'bufferView' in image:
            v = doc['bufferViews'][image['bufferView']]
            raw = bytes(blob[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])
            views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(raw)})
            raw += b'\0' * (-len(raw) % 4)
            chunks.append(raw)
            offset += len(raw)
            image['bufferView'] = len(views) - 1
    doc.update(accessors=accessors, bufferViews=views, buffers=[{'byteLength': offset}])
    for key in ('extensionsUsed', 'extensionsRequired'):
        doc[key] = sorted({*doc.get(key, []), 'KHR_mesh_quantization'})
    text = json.dumps(doc, separators=(',', ':')).encode()
    text += b' ' * (-len(text) % 4)
    body = b''.join(chunks)
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(body)) + struct.pack('<I4s', len(text), b'JSON') + text
                     + struct.pack('<I4s', len(body), b'BIN\0') + body)
    print(f'packed {path.name}: {len(data) // 1024} -> {path.stat().st_size // 1024} KB')


if __name__ == '__main__':
    for name in sys.argv[1:]:
        pack(name)
