"""Build the game GLB from pixiv's CC0 beta Sendagaya Shibu VRM (Python 3)."""
import hashlib
import json
from pathlib import Path
import struct
import sys
from webp import convert

raw = Path(sys.argv[1]).read_bytes()
assert hashlib.sha1(b'blob %d\0' % len(raw) + raw).hexdigest() == '233c9070f7bc3e13d2e162774dacccf72baaf566'
size = struct.unpack_from('<I', raw, 12)[0]
doc = json.loads(raw[20:20+size])
data = raw[28+size:]
vrm = doc.pop('extensions')['VRM']
assert vrm['meta']['licenseName'] == 'CC0'
doc['asset']['extras'] = {'title': vrm['meta']['title'], 'license': 'CC0', 'author': 'pixiv Inc.'}
doc['extensionsUsed'].remove('VRM')
for bone in vrm['humanoid']['humanBones']:
    doc['nodes'][bone['node']]['extras'] = {'humanBone': bone['bone']}

# Keep only the blink target and unlit base colours, including alpha masks.
blink = next(g for g in vrm['blendShapeMaster']['blendShapeGroups'] if g['presetName'] == 'blink')
bind, = blink['binds']
face = doc['meshes'][bind['mesh']]
face['extras'] = {'targetNames': ['Blink']}
for p in face['primitives']:
    p['targets'] = [p['targets'][bind['index']]]
    p['extras']['targetNames'] = ['Blink']

def compact(key, refs):
    old = doc[key]
    used = sorted({obj[k] for obj, k in refs})
    doc[key] = [old[i] for i in used]
    for obj, k in refs:
        obj[k] = used.index(obj[k])

colors = []
for m in doc['materials']:
    for key in ('normalTexture', 'emissiveTexture', 'occlusionTexture'):
        m.pop(key, None)
    colors.append((m['pbrMetallicRoughness']['baseColorTexture'], 'index'))
compact('textures', colors)
compact('images', [(t, 'source') for t in doc['textures']])
refs = [(s, 'inverseBindMatrices') for s in doc['skins']]
for mesh in doc['meshes']:
    for p in mesh['primitives']:
        refs.append((p, 'indices'))
        for attrs in [p['attributes'], *p.get('targets', [])]:
            refs.extend((attrs, key) for key in attrs)
compact('accessors', refs)
compact('bufferViews', [(x, 'bufferView') for x in doc['images'] + doc['accessors']])
buf = bytearray()
for view in doc['bufferViews']:
    start = view['byteOffset']
    view['byteOffset'] = len(buf)
    buf.extend(data[start:start+view['byteLength']])
    buf.extend(bytes(-len(buf) % 4))
doc['buffers'] = [{'byteLength': len(buf)}]
info = json.dumps(doc, separators=(',', ':')).encode()
info += b' ' * (-len(info) % 4)
out = Path(__file__).resolve().parents[1] / 'web/assets/shibu.glb'
out.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, 28+len(info)+len(buf), len(info), b'JSON')
                + info + struct.pack('<I4s', len(buf), b'BIN\0') + buf)
convert(out)
