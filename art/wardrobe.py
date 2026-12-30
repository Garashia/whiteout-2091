"""Blender: clothes the visitor can buy and wear, sewn on the visitor's own body.

Every outfit is one complete skinned mesh from collar to shoes; the uniform is only ever
replaced as a whole. Colours come from web/wardrobe.js.
Usage: blender -b --factory-startup -P art/wardrobe.py
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from clothes import *


def duffle(s): duffle_coat(s); pleated_skirt(s, low=.40, fabric=CHECK, pleats=20, spread=.040, depth=.010); tights(s); loafers(s)
def down(s): down_jacket(s); jeans(s); snow_boots(s, .24)
def trench(s): long_coat(s, low=.42, belt=True); slacks(s, wide=True); long_boots(s)
def aran(s): knit(s, aran=True); long_skirt(s, low=.22, fabric=WOOL, spread=.055); long_boots(s)
def neon(s): blouson(s); jeans(s); sneakers(s)
def cyber(s): cyber_suit(s)
def cardi(s): cardigan(s); long_skirt(s, low=.24, fabric=CHECK, spread=.052); tights(s); loafers(s)
def blazer(s): jacket(s, tie=False); scarf_tie(s); slacks(s); loafers(s)
def breeze(s): shirt(s, zone=TOP, tuck=True); long_skirt(s, low=.24, fabric=TWILL, spread=.062); tights(s); sneakers(s)
def scarf(s): muffler(s)
def beret_(s): beret(s)
def specs(s): glasses(s)
def tote(s): bag(s, 1, 'tote')
def phones(s): headphones(s)
def nekopa(s): cat_jacket(s); pleated_skirt(s, low=.47, fabric=CHECK, pleats=22, spread=.040, depth=.009); snow_boots(s, .20)
def nekohood(s): cat_hood_up(s)
def nekodown(s): cat_hood_down(s)


OUTFITS = [duffle, down, trench, aran, neon, cardi, blazer, breeze, cyber]
EXTRAS = [scarf, beret_, specs, tote, phones]
# The cat parka and its hood, which is worn up or lies on the back.
PARKA = [nekopa, nekohood, nekodown]

if __name__ == '__main__':
    figure = Figure()
    keep = {o.name for o in bpy.data.objects}
    arm = skeleton(figure)
    for k, sew in enumerate(OUTFITS + EXTRAS + PARKA):
        s = Suit(figure, seed=k + 21, q=.85)
        sew(s)
        s.settle()
        s.shade(rays=20)
        o = s.mesh(sew.__name__.strip('_'), arm)
        print(sew.__name__, sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles')
    for old in keep:
        bpy.data.objects.remove(bpy.data.objects[old])
    from skin import export
    export('wardrobe', root / 'art/editable/wardrobe.blend')
