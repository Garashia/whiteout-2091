"""All people of the game, from numbers to files.

    pip install numpy scipy pillow          (no Blender needed)
    python art/figures.py [hero] [worn] [cuts] [extras] [surfaces] [town]     everything without a name
    npm install --no-save meshoptimizer@1.3.0

Shapes come from art/figure: body (joints and a tailor's dummy), head and face, hair, cloth and wear (garments), extras,
town (everybody else). Models are written to a scratch folder and then thinned and packed by art/pack.mjs into web/assets.
"""
import json
import os
import subprocess
import sys
import tempfile
import time
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from figure import cloth, extras, hair, rig, strands, town, wear, weaves
from figure.body import Build
from figure.core import *
from figure.face import Face

ROOT = Path(__file__).resolve().parents[1]
ASSETS, SURF = ROOT / 'web/assets', ROOT / 'web/assets/surfaces'
RAW = Path(os.environ.get('RAW') or tempfile.mkdtemp(prefix='figures-'))
HERO = dict(fine=2, brow_w=.62, smile=1.7)


def picture(im, path, quality=86):
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=quality, method=6)


def save(file, figures, wishes):
    rig.write(RAW / f'{file}.glb', figures, wishes=wishes)
    return file


def dress(b, sheets, name, px, size=None):
    """Garments and hands as one part, their folds as one picture."""
    sheets = cloth.finish(sheets)
    im = cloth.atlas(sheets, px)
    if size and size != px:
        im = np.asarray(Image.fromarray((im * 255 + .5).astype(np.uint8)).resize((size, size), Image.LANCZOS)) / 255
    picture(im, SURF / f'fold-{name}.webp')
    return Part.join(cloth.emit(sheets, 2))


def head(b, face, pit=(-15, 1377), **k):
    P = Part.join(face.parts(pit=pit, **k))
    P.V = b.place_head(P.V)
    return P


def locks(b, face, style, **k):
    H = hair.STYLES[style](face, **k)
    H.V = b.place_head(H.V)
    return H


def hero():
    b, f = Build(), Face(**HERO)
    parts = {'head': head(b, f), 'hair': locks(b, f, 'natural'), 'dress': dress(b, wear.OUTFITS['usual'](b) + cloth.hands(b), 'usual', 2048)}
    return save('hero', {'hero': (rig.Rig(b.m), parts, {'skull': b.skull(), 'marks': f.marks()})}, {'head': dict(lods=[2600]), 'hair': dict(aim=13500, error=.002, lods=[3500]), 'dress': dict(aim=12500, error=.002, lods=[3000])})


def outfit(name):
    b = Build()
    return save(f'worn/{name}', {name: (rig.Rig(b.m), {'dress': dress(b, wear.OUTFITS[name](b) + cloth.hands(b), name, 2048)}, {})}, {'dress': dict(aim=12500, error=.002, lods=[3000])})


def cut(style):
    b = Build()
    return save(f'worn/cut-{style}', {style: (rig.Rig(b.m), {'hair': locks(b, Face(**HERO), style)}, {})}, {'hair': dict(aim=13500, error=.002, lods=[3500])})


def smalls():
    b, f = Build(), Face(**HERO)
    lists = extras.extras(b, f)
    every = cloth.finish([s for v in lists.values() for s in v])
    picture(cloth.atlas(every, 1024), SURF / 'fold-extras.webp')
    parts = {n: Part.join(cloth.emit(v, 2)) for n, v in lists.items()}
    return save('worn/extras', {'extras': (rig.Rig(b.m), parts, {})}, {n: dict(aim=int(min(len(p.F), 5200)), error=.002, lods=[max(260, len(p.F) // 6)]) for n, p in parts.items()})


def surfaces():
    f = Face(**HERO)
    weaves.write(SURF / 'weaves.webp')
    strands.strands(SURF / 'strands.webp')
    Image.fromarray((f.lift() * 255 + .5).astype(np.uint8)).save(SURF / 'lifts.webp', lossless=True, quality=100, method=6)
    town.faces(SURF / 'skins.webp')


def jobs(which):
    out = []
    if 'hero' in which:
        out += [(hero, ())]
    if 'worn' in which:
        out += [(outfit, (n,)) for n in wear.OUTFITS if n != 'usual']
    if 'cuts' in which:
        out += [(cut, (n,)) for n in hair.CUTS]
    if 'extras' in which:
        out += [(smalls, ())]
    if 'surfaces' in which:
        out += [(surfaces, ())]
    if 'town' in which:
        out += [(town.build, (*n, str(RAW), str(SURF))) for n in town.JOBS]
    return out


def run(job):
    f, a = job
    t = time.time()
    r = f(*a)
    print(f'{f.__name__} {" ".join(a[:2] if f is town.build else a[:1])} {time.time() - t:.0f}s', flush=True)
    return r


if __name__ == '__main__':
    which = sys.argv[1:] or ['hero', 'worn', 'cuts', 'extras', 'surfaces', 'town']
    (RAW / 'worn').mkdir(parents=True, exist_ok=True)
    (ASSETS / 'worn').mkdir(exist_ok=True)
    os.environ.setdefault('OMP_NUM_THREADS', '1')
    with Pool(min(4, os.cpu_count() or 1)) as pool:
        files = [r for r in pool.map(run, jobs(which), 1) if isinstance(r, str)]
    if 'town' in which:
        files += town.collect(RAW)
    subprocess.run(['node', ROOT / 'art/pack.mjs', *[p for f in files for p in (RAW / f'{f}.glb', ASSETS / f'{f}.glb')]], check=True, cwd=os.environ.get('NPM') or ROOT)
