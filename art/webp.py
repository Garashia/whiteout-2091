"""Store the textures of a GLB as WebP (EXT_texture_webp) without touching the rest.

What was a JPEG becomes a WebP of the same look. Drawings (PNG), such as eyes, hair and the face, stay lossless;
above a megapixel (cloth and skin) they are kept at quality 95 with a lossless alpha.
Usage: python3 art/webp.py web/assets/NAME.glb …     (Pillow; before art/squeeze.mjs)
"""
import io
import json
import struct
import sys
from pathlib import Path
from PIL import Image


def convert(path):
    path = Path(path)
    data = path.read_bytes()
    size = struct.unpack_from('<I', data, 12)[0]
    doc, blob = json.loads(data[20:20 + size]), data[28 + size:]
    owned = {im['bufferView']: im for im in doc.get('images', []) if im.get('mimeType') != 'image/webp'}
    if not owned:
        return
    out, offset = [], 0
    for index, view in enumerate(doc['bufferViews']):
        start = view.get('byteOffset', 0)
        raw = blob[start:start + view['byteLength']]
        if index in owned:
            picture, best = Image.open(io.BytesIO(raw)), io.BytesIO()
            if owned[index]['mimeType'] == 'image/jpeg':
                picture.save(best, 'WEBP', quality=84, method=6, use_sharp_yuv=True)
            elif picture.width * picture.height > 1 << 20:
                picture.save(best, 'WEBP', quality=95, method=6, exact=True, use_sharp_yuv=True)
            else:
                picture.save(best, 'WEBP', lossless=True, quality=100, method=6, exact=True)
            raw, owned[index]['mimeType'] = best.getvalue(), 'image/webp'
        view['byteOffset'], view['byteLength'] = offset, len(raw)
        raw += b'\0' * (-len(raw) % 4)
        out.append(raw)
        offset += len(raw)
    for texture in doc.get('textures', []):
        if 'source' in texture:
            texture.setdefault('extensions', {})['EXT_texture_webp'] = {'source': texture.pop('source')}
    for key in ('extensionsUsed', 'extensionsRequired'):
        doc[key] = sorted({*doc.get(key, []), 'EXT_texture_webp'})
    doc['buffers'][0]['byteLength'] = offset
    head = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
    head += b' ' * (-len(head) % 4)
    body = b''.join(out)
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(body)) + struct.pack('<I4s', len(head), b'JSON') + head
                     + struct.pack('<I4s', len(body), b'BIN\0') + body)
    print(f'{path.name}: {len(data) / 1024:.0f} -> {path.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    for name in sys.argv[1:]:
        convert(name)
