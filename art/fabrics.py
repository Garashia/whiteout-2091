"""Pictures for people and clothes (NumPy, Pillow).

fabrics.webp  ten weaves, 256 x 256 each, one below the other, 12 cm of cloth a side
              R height, G and B slope, for web/people.js
faces.webp    the painted parts of the CC0 visitor's face on one sheet, the iris in
              grey so that a palette can colour it. Layout: FACE_TILES in tailor.py

Usage: python3 art/fabrics.py            (reads web/assets/shibu.glb)
"""
import io
import json
import struct
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parent.parent
out = root / 'web/assets/surfaces'
N = 256
y, x = np.mgrid[0:N, 0:N] / N
rng = np.random.default_rng(7)


def soft(a, r):
    """Blur that wraps round the edges."""
    f = np.fft.fft2(a)
    k = np.fft.fftfreq(N) * N
    g = np.exp(-(k[:, None] ** 2 + k[None] ** 2) * (r / N) ** 2 * 19.7)
    return np.real(np.fft.ifft2(f * g))


def grain(r):
    a = soft(rng.random((N, N)), r)
    return (a - a.min()) / (np.ptp(a) + 1e-9)


def knit(columns=14, rows=20, depth=1.):
    """Stocking stitch: V-shaped loops in columns."""
    u, v = x * columns, y * rows
    fx = np.abs(u % 1 - .5) * 2
    v = (v + fx * .75) % 1
    loop = np.clip(1 - np.abs(v - .5) * 2.1, 0, 1) ** .6
    return depth * loop * np.clip(np.sin(np.pi * (u % 1)) * 1.3 - np.exp(-((u % 1 - .5) / .06) ** 2) * .7, 0, 1)


def twill(n=46, slope=1):
    a = (x * n + y * n * slope) % 1
    return .5 + .5 * np.sin(2 * np.pi * a)


def fabrics():
    layers = [
        .5 + .1 * grain(1.),                                                                 # plain
        .15 + .6 * knit() + .12 * grain(1.),                                                  # knit
        .35 + .35 * grain(1.6) + .30 * grain(5),                                              # wool
        .30 + .35 * twill() + .15 * grain(1),                                                 # twill
        .25 + .40 * twill(30) + .35 * grain(1.2) * (.5 + .5 * np.sin(2 * np.pi * x * 64)),    # denim
        .45 + .30 * grain(9) + .08 * grain(2),                                                # down shell: small puckers
        .40 + .25 * np.clip(grain(2.6) * 2 - .5, 0, 1) + .1 * grain(1),                       # leather
        .30 + .45 * soft(np.repeat(rng.random((1, N)), N, 0), 1.2) / 1. + .25 * np.repeat(grain(4)[:1], N, 0),   # strands along v
        .15 + .75 * np.clip(np.sin(2 * np.pi * x * 16) * .5 + .5, 0, 1) ** .7 * (.85 + .15 * np.sin(2 * np.pi * y * 26)),   # rib
        .30 + .30 * twill(40) + .1 * grain(1),                                                # checked cloth; the check itself is drawn by the shader
    ]
    sheet = []
    for h in layers:
        h = np.clip(h, 0, 1)
        dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 1.6
        dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 1.6
        sheet.append(np.stack([h, np.clip(.5 + dx, 0, 1), np.clip(.5 + dy, 0, 1)], -1))
    im = Image.fromarray((np.concatenate(sheet) * 255).astype(np.uint8))
    im.save(out / 'fabrics.webp', quality=88, method=6)
    print('fabrics', im.size, (out / 'fabrics.webp').stat().st_size // 1024, 'KB')


def faces():
    raw = (root / 'web/assets/shibu.glb').read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    doc, blob = json.loads(raw[20:20 + size]), raw[28 + size:]
    pictures = {}
    for im in doc['images']:
        v = doc['bufferViews'][im['bufferView']]
        pictures[im['name']] = Image.open(io.BytesIO(blob[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGBA')
    from ast import literal_eval
    text = (root / 'art/tailor.py').read_text()
    tiles = literal_eval(text[text.index('FACE_TILES = ') + 13:].splitlines()[0])
    W, H = 1024, 512
    sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for part, (u, v, du, dv) in tiles.items():
        im = pictures[next(n for n in pictures if ('Face_00' if part == 'skin' else part) in n)]
        im = im.resize((round(du * W), round(dv * H)), Image.LANCZOS)
        a = np.asarray(im).astype(float)
        if part == 'EyeIris':
            grey = a[..., :3].max(-1, keepdims=True)
            a[..., :3] = np.clip(60 + (grey - 20) * 1.15, 0, 255)      # The palette brings the colour.
        if part in ('FaceBrow', 'FaceEyeline', 'FaceEyelash'):
            a[..., :3] = np.array([46, 32, 30]) + a[..., :3].mean(-1, keepdims=True) * .12
        im = Image.fromarray(a.astype(np.uint8), 'RGBA')
        # Colour runs on under the cut-out edge, so that small copies keep clean lashes.
        spread = im.copy()
        for r in (2, 4, 8):
            blur = im.filter(ImageFilter.GaussianBlur(r))
            spread = Image.composite(spread, blur, spread.getchannel('A').point(lambda q: 255 if q > 8 else 0))
        spread.putalpha(im.getchannel('A'))
        sheet.paste(spread, (round(u * W), round(v * H)))
    sheet.save(out / 'faces.webp', quality=92, method=6, exact=True)
    print('faces', sheet.size, (out / 'faces.webp').stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    fabrics()
    faces()
