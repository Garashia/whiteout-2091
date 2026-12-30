"""Blender: the people who live in the city, on the CC0 visitor's skeleton.

Twelve figures for the cold months and six for the warm ones, each one skinned mesh. Colours come from the palette in
web/people.js, so one figure can appear in many outfits.
Usage: blender -b --factory-startup -P art/people.py [-- light]
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from clothes import *

FINE = .55


def office_man(s, f):
    long_coat(s, low=.50, inner='tie'); slacks(s); laced(s); bag(s, 1, 'case')
    head_and_hands(s, f, eye=(.96, .74), jaw=.010, width=1.05, brow=1.3, brow_lift=-.004); hair_short(s); broad(s)


def young_man(s, f):
    down_jacket(s); jeans(s); sneakers(s); backpack(s)
    head_and_hands(s, f, eye=(.97, .80), jaw=.007, width=1.03, brow=1.2, brow_lift=-.003); hair_short(s, part=-.35); broad(s)


def grandpa(s, f):
    knit(s, loose=.004); trousers(s, LOW, WOOL, room=lambda z: .011, low=.13); snow_boots(s, .17)
    head_and_hands(s, f, eye=(.94, .52), jaw=.010, width=1.06, brow=1.5, brow_lift=-.006); hair_crop(s); cap(s, ACCENT, soft=True); beard(s); broad(s)


def staff(s, f):
    jacket(s, double=True); slacks(s); laced(s); cap(s)
    head_and_hands(s, f, eye=(.96, .76), jaw=.009, width=1.04, brow=1.2, brow_lift=-.003); hair_crop(s); broad(s)


def shopkeeper(s, f):
    shirt(s); slacks(s); sneakers(s); apron(s)
    head_and_hands(s, f, eye=(.96, .72), jaw=.009, width=1.06, brow=1.4, brow_lift=-.004); hair_short(s, part=.2); beard(s, True); broad(s)


def student(s, f):
    duffle_coat(s); pleated_skirt(s, low=.44, fabric=TWILL, pleats=18, spread=.030, depth=.009); loafers(s); muffler(s, fringe=False); bag(s, 1, 'case')
    head_and_hands(s, f); hair_tail(s)


def shopper(s, f):
    long_coat(s, low=.42, belt=True); slacks(s, wide=True); long_boots(s); bag(s, 1, 'paper')
    head_and_hands(s, f, eye=(1, .92), jaw=.003); hair_long(s)


def clerk(s, f):
    jacket(s, tie=False); scarf_tie(s); long_skirt(s, low=.46, fabric=TWILL, spread=.050); loafers(s)
    head_and_hands(s, f, eye=(1, .92), jaw=.002); hair_bun(s)


def grandma(s, f):
    cardigan(s); long_skirt(s, low=.20); snow_boots(s, .15); bag(s, -1, 'tote')
    head_and_hands(s, f, eye=(.94, .56), jaw=.004, width=1.05, brow=.8); hair_perm(s); glasses(s)


def neighbour(s, f):
    knit(s, aran=False); jeans(s, low=.17); snow_boots(s, .24); muffler(s); beanie(s)
    head_and_hands(s, f, eye=(1, .95)); hair_bob(s, length=.05)


def child(s, f):
    down_jacket(s, low=.86); trousers(s, LOW, DOWN, room=lambda z: .020 - .012 * ease(.32, .20, z), low=.15, wrinkle=.006); snow_boots(s, .20); beanie(s); backpack(s)
    head_and_hands(s, f, eye=(1.02, 1.04)); hair_braids(s)


def rider(s, f):
    blouson(s); jeans(s); sneakers(s)
    head_and_hands(s, f, eye=(1, .9), jaw=.003); hair_bob(s, fringe=10, length=.02)


PEOPLE = [office_man, young_man, grandpa, staff, shopkeeper, student, shopper, clerk, grandma, neighbour, child, rider]


def summer_man(s, f):
    shirt(s, tuck=True, tie=True); slacks(s); laced(s); bag(s, 1, 'case')
    head_and_hands(s, f, eye=(.96, .74), jaw=.010, width=1.05, brow=1.3, brow_lift=-.004); hair_short(s); glasses(s); broad(s)


def summer_woman(s, f):
    knit(s); long_skirt(s, low=.24, fabric=TWILL, spread=.10); loafers(s); bag(s, 1, 'tote')
    head_and_hands(s, f, eye=(1, .92), jaw=.003); hair_long(s, fringe=9, length=.22)


def summer_youth(s, f):
    shirt(s, tuck=True, zone=TOP); jeans(s); sneakers(s); backpack(s)
    head_and_hands(s, f, eye=(.97, .80), jaw=.007, width=1.03, brow=1.2, brow_lift=-.003); hair_short(s, part=-.35); cap(s, ACCENT, badge=False); broad(s)


def summer_student(s, f):
    shirt(s, tuck=True, tie=True); pleated_skirt(s, low=.36, fabric=CHECK, pleats=20, spread=.060, depth=.012); loafers(s); bag(s, 1, 'case')
    head_and_hands(s, f); hair_bob(s, length=.05)


def summer_child(s, f):
    shirt(s, tuck=True, zone=TOP); jeans(s); sneakers(s); backpack(s)
    head_and_hands(s, f, eye=(1.02, 1.04)); hair_crop(s); cap(s, ACCENT, badge=False)


def summer_elder(s, f):
    shirt(s, tuck=True, zone=TOP); trousers(s, LOW, WOOL, room=lambda z: .011); sneakers(s)
    head_and_hands(s, f, eye=(.94, .52), jaw=.010, width=1.06, brow=1.5, brow_lift=-.006); hair_crop(s); cap(s, ACCENT, soft=True); beard(s); broad(s)


LIGHT = [summer_man, summer_woman, summer_youth, summer_student, summer_child, summer_elder]


def build(people, name):
    figure = Figure()
    keep = {o.name for o in bpy.data.objects}
    arm = skeleton(figure)
    for k, sew in enumerate(people):
        s = Suit(figure, seed=k + 2, q=FINE)
        sew(s, figure)
        s.shade(rays=20)
        o = s.mesh(sew.__name__, arm)
        print(sew.__name__, sum(len(p.vertices) - 2 for p in o.data.polygons), 'triangles')
    for old in keep:
        bpy.data.objects.remove(bpy.data.objects[old])
    from skin import export
    export(name, root / f'art/editable/{name}.blend', lods=(3600, 1100))


if __name__ == '__main__':
    build(*((LIGHT, 'people-light') if 'light' in sys.argv else (PEOPLE, 'people')))
