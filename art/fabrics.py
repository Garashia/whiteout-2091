"""Pictures for people and clothes (NumPy, Pillow).

fabrics.webp  sixteen cloths seen from close by, 512 x 512 each, one below the other, 12 cm of cloth a side
              R how high the yarn lies (which of two yarns is on top, in woven cloth),
              G and B the slope across and along, for web/cloth.js
faces.webp    the painted parts of the CC0 visitor's face on one sheet, the iris in
              grey so that a palette can colour it. Layout: FACE_TILES in tailor.py

Nothing here is a photograph: knits are laid loop by loop from plied yarn, woven cloth thread by thread
from its draft, felt and fur hair by hair, leather from the cells of the hide.

Usage: python3 art/fabrics.py [fabrics|faces]            (faces reads web/assets/shibu.glb)
"""
import io
import json
import struct
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parent.parent
out = root / 'web/assets/surfaces'
SIDE = 512                 # as stored
N = SIDE * 2               # as drawn
y, x = (np.mgrid[0:N, 0:N] + .5) / N
rng = np.random.default_rng(7)
clip = lambda a: np.clip(a, 0, 1)


def step(a, b, v):
    t = clip((v - a) / (b - a))
    return t * t * (3 - 2 * t)


def soft(a, r):
    """Blur that wraps round the edges; r in stored pixels."""
    f, k = np.fft.fft2(a), np.fft.fftfreq(N) * SIDE
    return np.real(np.fft.ifft2(f * np.exp(-(k[:, None] ** 2 + k[None] ** 2) * (r / SIDE) ** 2 * 19.7)))


def level(a, low=.5, high=99.5):
    p, q = np.percentile(a, [low, high])
    return clip((a - p) / (q - p + 1e-9))


def grain(r):
    return level(soft(rng.random((N, N)), r))


def hairs(count, length, width, bend=.6, lean=None, spread=np.pi, tone=(.35, 1.)):
    """Single hairs as soft bent strokes, the later ones on top. Lengths in tiles."""
    a = np.zeros((N, N), np.float32)
    steps = max(6, int(length * N * .8))
    p = rng.random((count, 2))
    way = rng.uniform(-spread, spread, count) + (rng.uniform(0, 2 * np.pi, count) if lean is None else lean)
    turn, size, top = rng.normal(0, bend, count) / steps, rng.uniform(.6, 1.3, count) * length / steps, rng.uniform(*tone, count)
    w = max(1, round(width * N))
    disc = [(i, j) for i in range(-w, w + 1) for j in range(-w, w + 1) if i * i + j * j <= w * w]
    order = np.argsort(top)
    p, way, turn, size, top = p[order], way[order], turn[order], size[order], top[order]
    for k in range(steps):
        p = p + np.stack([np.cos(way), np.sin(way)], 1) * size[:, None]
        way = way + turn
        h = top * (.55 + .45 * np.sin(np.pi * (k + .5) / steps))
        for i, j in disc:
            fall = 1 - .55 * (i * i + j * j) / (w * w + 1)
            iy, ix = ((p[:, 1] * N).astype(int) + i) % N, ((p[:, 0] * N).astype(int) + j) % N
            np.maximum.at(a, (iy, ix), (h * fall).astype(np.float32))
    return a


def yarn(d, along, plies=3, twist=1.):
    """A plied thread seen from above: d from -1 to 1 across it, `along` in turns."""
    body = np.sqrt(clip(1 - d * d))
    ply = np.abs(np.sin(np.pi * (along * twist * plies + d * .85)))
    return body * (.80 + .20 * ply ** .7), ply


def stocking(columns=14, rows=20):
    """Stocking stitch. Every loop shows two leaning legs of thick plied yarn, longer than a row is high: the foot of each slips under the row below."""
    top = np.zeros((N, N))
    wander = (grain(26) - .5) * .12
    u, v = x * columns + wander, y * rows + (grain(22) - .5) * .16
    s = (u % 1 - .5) * 2
    leg, s = np.where(s < 0, -1, 1), np.abs(s)
    for k in (1, 0):
        t = (v % 1 + k) / 1.62                                # 0 at the shoulder of a leg, 1 at its hidden foot
        mid = .66 - .46 * t ** 1.15
        wide = .37 * (1 - .30 * np.abs(t * 2 - 1) ** 3)
        d = (s - mid) / wide
        body, _ = yarn(np.clip(d, -1, 1), t * 1.5 + leg * .25 + d * .1 * leg, 3, .9)
        lift = .62 + .38 * np.sin(np.pi * clip(t * .80 + .22))
        lift = lift * step(0, .10, t) ** .5 * (1 - .75 * step(.62, 1., t))
        top = np.maximum(top, np.where((np.abs(d) < 1) & (t < 1), body * lift, 0))
    return top


def aran():
    """A fisherman's sweater: a thick rope, a diamond of travelling stitches filled with moss stitch, and thin ropes between, on a ground of purl."""
    rows = 24

    def strand(d, wide, t, columns=2):
        """Stocking stitch on a band that wanders: d across it from -1 to 1, t along it in rows."""
        u = (np.clip(d, -1, 1) * .5 + .5) * columns
        q = np.abs((u % 1 - .5) * 2)
        body, _ = yarn(np.clip((q - .46) / .50, -1, 1), t + np.where(u % 1 < .5, .25, 0), 3, .8)
        loop = clip(np.sin(np.pi * ((t + q * .8) % 1))) ** .5
        return np.sqrt(clip(1 - d * d)) * (.52 + .48 * body * (.45 + .55 * loop))

    def rope(c, wide, turns, phase=0.):
        a, d = np.zeros((N, N)), (x - c + .5) % 1 - .5
        for k in (0, .5):
            w = 2 * np.pi * (y * turns + k + phase)
            mid, front = np.sin(w) * wide * .25, .5 + .5 * np.cos(w)
            a = np.maximum(a, strand((d - mid) / (wide * .27), wide, y * rows + k) * (.58 + .42 * front))
        return a
    ground = .16 * clip(np.sin(np.pi * ((y * rows * 2) % 1))) * (.7 + .3 * clip(np.sin(np.pi * ((x * 20 + np.floor(y * rows * 2) * .5) % 1))))
    a = np.maximum(ground, rope(.24, .30, 2))
    d = (x - .745 + .5) % 1 - .5
    z = np.abs(((y * 2) % 1) - .5) * 2 * .165
    for m in (-1, 1):
        a = np.maximum(a, .86 * strand((d - m * z) / .024, .05, y * rows, 1))
    moss = clip(1 - ((((x * 20) % 1 - .5) * 2) ** 2 + (((y * rows + np.floor(x * 20) % 2 * .5) % 1 - .5) * 2) ** 2)) ** .5
    a = np.maximum(a, .52 * moss * step(.0, .02, z - .026 - np.abs(d)))
    for c in (.495, .995):
        a = np.maximum(a, .78 * rope(c, .075, 6))
    return a


def ribbing(ribs=16, rows=22):
    """One plain, one purl: columns of small loops standing up, dark valleys between them."""
    u = x * ribs
    s = (u % 1 - .5) * 2
    leg = np.sign(s)
    v = y * rows + np.abs(s) * .75
    body, ply = yarn(np.clip((np.abs(s) - .30) / .34, -1, 1), v + leg * .2, 3, .8)
    loop = clip(np.sin(np.pi * (v % 1))) ** .55
    column = np.where(np.abs(s) < .66, body * (.55 + .45 * loop), 0)
    purl = .22 * clip(np.sin(np.pi * ((y * rows * 2 + .25) % 1))) * step(.62, .8, np.abs(s))
    return np.maximum(column * .9 + .08, purl)


def woven(draft, threads, crimp=.5, slub=0., round_=1.):
    """Cloth from its draft: draft(i, j) is True where the upright thread i crosses over the lying thread j. Returns height, and which is on top."""
    bulge = (grain(3) - .5) * slub if slub else 0
    u, v = x * threads + (grain(14) - .5) * .25, y * threads + (grain(14) - .5) * .25
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = (u % 1 - .5) * 2, (v % 1 - .5) * 2
    warp = draft(i, j)
    # A float runs on beneath its neighbours: where the next crossing is the same, the thread stays up.
    up, down = np.where(b < 0, draft(i, j - 1), draft(i, j + 1)), np.where(a < 0, draft(i - 1, j), draft(i + 1, j))
    dive = lambda c, on: np.where(on, 1., np.sqrt(clip(1 - (np.abs(c) * .92) ** 3)))
    thread = lambda c, t: np.sqrt(clip(1 - (c * .94) ** 2)) ** round_ * (.90 + .10 * np.abs(np.sin(np.pi * (t * 2 + c * .8))))
    h = np.where(warp, thread(a, v) * dive(b, up), thread(b, u) * dive(a, ~down))
    h = h * (1 - crimp * .2) + bulge
    return h, warp


def hide(cells):
    """The grain of leather: rounded pebbles with fine creases between them."""
    def cell(n, seed):
        r = np.random.default_rng(seed).random((n, n, 2)) * .86 + .07
        u, v = x * n + (grain(20) - .5) * 1.2, y * n + (grain(20) - .5) * 1.2
        i, j = np.floor(u).astype(int), np.floor(v).astype(int)
        f1, f2 = np.full((N, N), 9.), np.full((N, N), 9.)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                q = r[(j + dj) % n, (i + di) % n]
                d = np.hypot(i + di + q[..., 0] - u, j + dj + q[..., 1] - v)
                f2 = np.where(d < f1, f1, np.minimum(f2, d))
                f1 = np.minimum(f1, d)
        return f2 - f1
    return .72 * step(0, .30, cell(cells, 3)) ** .7 + .20 * step(0, .34, cell(int(cells * 1.9), 5)) + .08 * grain(1.)


def pile(n=64):
    """For fur: every cell holds one hair. The height at a point is how far up a hair is still that thick, so `height > h` cuts tapering hairs."""
    a = np.zeros((N, N))
    r = rng.random((n, n, 3))
    clump = grain(16)
    u, v = x * n, y * n
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            q = r[(j + dj) % n, (i + di) % n]
            d = np.hypot(i + di + .15 + q[..., 0] * .7 - u, j + dj + .15 + q[..., 1] * .7 - v)
            a = np.maximum(a, (.45 + .55 * q[..., 2]) * (.62 + .38 * clump) * clip(1.12 - d / .62))
    return a


def curls(n=17):
    """Boa: locks of tightly curled hair, gathered in tufts."""
    r = rng.random((n, n, 3))
    u, v = x * n + (grain(9) - .5) * 1.1, y * n + (grain(9) - .5) * 1.1
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a = np.zeros((N, N))
    for di in (-1, 0, 1):
        for dj in (-1, 0, 1):
            q = r[(j + dj) % n, (i + di) % n]
            a = np.maximum(a, clip(1 - (np.hypot(i + di + q[..., 0] - u, j + dj + q[..., 1] - v) / (.85 + .3 * q[..., 2])) ** 2) * (.7 + .3 * q[..., 2]))
    return clip(a ** .7 * .55 + a * hairs(9000, .040, .0019, 5.5) * .62)


def crumple():
    """Creases of worn cloth: long bent folds that fade out at both ends, and the hollows between them."""
    fold = lambda count, size, r: soft(hairs(count, size, .004, .9), r)
    a = level(fold(26, .42, 15)) - .8 * level(fold(24, .40, 20)) + .40 * level(fold(60, .20, 9)) - .3 * level(fold(60, .20, 11))
    return level(a, .1, 99.9)


def fabrics():
    fine = grain(1.)
    k, ribs, boa, skin, folds, stand, ropes = stocking(), ribbing(), curls(), hide(26), crumple(), pile(), aran()
    fuzz = hairs(5200, .055, .0010, 1.6)
    felt = hairs(15000, .070, .0011, 1.8)
    twill = woven(lambda i, j: (i + j) % 4 < 2, 64)
    jean = woven(lambda i, j: (i - j) % 4 < 3, 60, slub=.30)
    plain = woven(lambda i, j: (i + j) % 2 < 1, 64, slub=.22)
    nylon = woven(lambda i, j: (i + j) % 2 < 1, 88)
    rip = np.maximum(step(.90, .97, np.abs((x * 16 % 1) - .5) * 2), step(.90, .97, np.abs((y * 16 % 1) - .5) * 2))
    hair = soft(np.repeat(rng.random((1, N)), N, 0), .8)
    which = lambda h, warp, low=.06, high=.94: soft(np.where(warp, high, low), .7) * .82 + .18 * h
    # name: height for the slopes, what is stored in R, depth
    layers = [
        (soft(plain[0], .8) * .6 + .4 * fine, .35 + .3 * plain[0] + .15 * fine, 3.0),                 # plain
        (k * .92 + .07 * fuzz, clip(k * .92 + .08 * fuzz), 9.),                                       # knit
        (felt * .5 + grain(7) * .8, .18 + .62 * felt + .20 * grain(9), 5.2),                         # wool, milled
        (twill[0], which(*twill), 4.2),                                                              # twill
        (jean[0], which(*jean), 5.6),                                                                # denim
        (nylon[0] * .22 + rip * .16 + grain(9) * 2.6 + grain(20) * 5, .46 + .10 * nylon[0] + .10 * rip, 3.4),         # ripstop shell
        (skin, skin, 6.0),                                                                   # leather
        (level(hair) * .6 + .4 * np.repeat(grain(4)[:1], N, 0), .15 + .5 * level(hair) + .3 * np.repeat(grain(4)[:1], N, 0), 2.),   # strands along v
        (ribs + .05 * fuzz, clip(ribs + .07 * fuzz), 9.),                                   # rib
        (twill[0], which(*twill), 4.2),                                                              # checked cloth; the check itself is drawn by the shader
        (boa, .12 + .88 * boa, 9.),                                                                     # boa
        (plain[0], .30 + .45 * plain[0] + .20 * grain(5), 3.4),                                         # shirting, a little uneven
        (soft(np.repeat(rng.random((N, 1)), N, 1), .7) * .6, .5 + .2 * grain(12), 1.6),                 # satin: long floats, nearly smooth
        (stand, stand, 0.),                                                                        # hairs for the fur
        (folds, folds, 44.),                                                                 # creases, stretched over 60 cm
        (ropes + .05 * fuzz, clip(ropes * .95 + .07 * fuzz), 15.),                                        # ropes and diamonds of a fisherman's sweater
    ]
    sheet = []
    for h, r, deep in layers:
        h = soft(h, .35)
        dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * deep * .16, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * deep * .16
        tile = np.stack([clip(r), clip(.5 + dx), clip(.5 + dy)], -1)
        sheet.append(tile.reshape(SIDE, 2, SIDE, 2, 3).mean((1, 3)))
        print(len(sheet) - 1, 'R', round(float(tile[..., 0].mean()), 2), 'slope', round(float(np.hypot(dx, dy).mean()), 3), 'cut off', round(float((np.abs(dx) > .5).mean()), 4))
    im = Image.fromarray((np.concatenate(sheet) * 255 + .5).astype(np.uint8))
    im.save(out / 'fabrics.webp', quality=82, method=6)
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
    if 'faces' not in sys.argv:
        fabrics()
    if 'fabrics' not in sys.argv:
        faces()
