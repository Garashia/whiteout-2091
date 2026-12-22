"""Fit a continuous winter suit to the relay skeleton in Blender rest space."""
import json
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector


def add_suit(Joint, denim, sleeve, collar):
    source = json.loads(Path(__file__).with_name("relay-fit.json").read_text())
    names = source["bones"]
    rest = {}
    for name in names:
        part = bpy.data.objects["Relay" + name]
        rest[name] = part.location.copy()
        if part.parent:
            rest[name] += rest[part.parent.name[5:]]

    # The fitting cage uses a fraction of the reference model's full height.
    # Rotate the A-pose limbs around their joints before blending the shoulder.
    arm_maps = {}
    for side, sign in [('L', -1), ('R', 1)]:
        a, b, c = [Vector((sign*abs(x), y, z))/source["scale"] for x, y, z in source["arm"]]
        u, v = rest["Arm"+side], rest["Elbow"+side]
        w = Vector((sign*.229,.011,.844))
        for name, start, end, first, last in [
                ("Arm", a, b, u, v), ("Elbow", b, c, v, w)]:
            src, dst = end-start, last-first
            arm_maps[name+side] = (start, first, src.normalized(), src.rotation_difference(dst),
                                   dst.length/src.length)

    def arm_point(name, p):
        start, pivot, axis, rotation, length = arm_maps[name]
        along_t = axis.dot(p - start)
        along = along_t * axis
        radial = p - start - along
        r = radial.length
        base_r = r * 1.72
        if r > 1e-6:
            u = max(0.0, min(1.0, (along_t * length) / 0.29))
            is_upper = name.startswith("Arm")
            if is_upper:
                # Fade in smoothly past the deltoid/torso blend zone so the shoulder seam stays 100% flush
                t = max(0.0, min(1.0, (u - 0.12) / 0.26))
                fade = t * t * (3.0 - 2.0 * t)
                target_r = 0.056 - 0.008 * u
                smooth_r = base_r + 0.62 * fade * (target_r - base_r)
            else:
                target_r = 0.047 + 0.003 * np.sin(np.pi * u) - 0.005 * u
                smooth_r = base_r + 0.65 * (target_r - base_r)
            radial = radial * (smooth_r / r)
        else:
            radial = radial * 1.72
        return pivot + rotation @ (along * length + radial)

    # Height, lateral scale, displacement towards the midline, sagittal
    # centre in source coordinates, depth scale and forward offset.
    stations = np.array([
        [.120,.225,1.52,.060,.011,1.52,-.018],
        [.185,.346,1.71,.062,.011,1.71,-.009],
        [.220,.402,1.69,.058,.013,1.68,-.006],
        [.281,.510,1.59,.038,.030,1.59,.014],
        [.335,.603,1.64,.025,.036,1.64,.013],
        [.39,.700,1.71,.011,.035,1.71,.011],
        [.43,.765,1.76,.001,.031,1.82,.004],
        [.475,.847,1.81,0,.018,1.96,-.012],
        [.505,.9,1.84,0,.009,1.96,-.021],
        [.535,.947,1.79,0,.013,1.85,-.018],
        [.575,1.017,1.65,0,.026,1.58,-.009],
        [.610,1.072,1.53,0,.031,1.38,-.007],
        [.650,1.145,1.49,0,.04,1.34,0],
        [.700,1.233,1.59,0,.032,1.39,.002],
        [.746,1.323,1.65,0,.023,1.51,0],
        [.793,1.416,1.75,0,.014,1.61,-.003],
        [.820,1.46,1.75,0,.014,1.63,-.003],
    ])

    def adjusted(p):
        x, y, z = p
        h, sx, shift, centre, sy, dy = (float(np.interp(z, stations[:,0], a))
                                       for a in stations.T[1:])
        return Vector((x*sx - np.tanh(x*58)*shift, (y-centre)*sy + dy, h))

    suit = Joint("RelaySuit", (0, 0, 0))
    blends = []
    arm = []
    for row in source["nodes"]:
        point = Vector(row[:3])/source["scale"]
        weights = {names[i]:v/sum(row[4::2]) for i,v in zip(row[3::2], row[4::2])}
        base = adjusted(point)
        influence = 0
        for name, w in weights.items():
            if name in arm_maps:
                base += (arm_point(name,point) - adjusted(point))*w
                influence += w
        # The glove and boot collars overlap the ends of the fitted lining.
        if influence>.95 and base.z<.974:
            s = -1 if base.x<0 else 1
            u = min(1, max(0, (.974-base.z)/.082))
            base.x += (s*.229-base.x)*u*.32
            base.y += (.011-base.y)*u*.32
        if influence<.03:
            if base.z<.473:
                # Leave room for the rolled top of the boots.
                t = min(1,max(0,(.473-base.z)/.068))
                axis = Vector((.093 if base.x>0 else -.093,-.007,base.z))
                base = base.lerp(axis,.39*t*t*(3-2*t))
            elif 1.012 < base.z < 1.408:
                # Pull the inner layer under the outer seams at the waist.
                t = min(1,(base.z-1.012)/.057,(1.408-base.z)/.146)
                base.x *= 1-.14*t
                base.y *= 1-.32*t
            if 1.24 < base.z < 1.468 and base.y > 0 and abs(base.x) < 0.105:
                # Tuck inner lining cleanly behind the deep 3D V-neck sternum cleavage
                cx = max(0.0, 1.0 - (abs(base.x) / 0.105) ** 2)
                cz = min(1.0, (base.z - 1.24) / 0.045, (1.468 - base.z) / 0.025)
                base.y -= 0.042 * cx * max(0.0, cz)
        suit.vertices.append(base)
        blends.append(weights)
        arm.append(influence)

    for face in source["quads"]:
        middle = sum((suit.vertices[i] for i in face), Vector())*.25
        u = sum(arm[i] for i in face)*.25
        tile = denim if middle.z<1.08 and u<.24 else sleeve
        if u<.2 and middle.z>1.08 or middle.z>1.366:
            tile = collar
        uv = [(.5+1.43*suit.vertices[i].x, (suit.vertices[i].z-.18)*.74) for i in face]
        suit.face(face, tile, uv)
    suit.finish()
    suit.mesh.validate()
    armature = bpy.data.armatures.new("Relay fit")
    rig = bpy.data.objects.new("RelayFit",armature)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    for name in names:
        bone = armature.edit_bones.new("Fit"+name)
        bone.head = rest[name]
        parent = bpy.data.objects["Relay"+name].parent
        if parent:
            bone.parent = armature.edit_bones["Fit"+parent.name[5:]]
        tip = {"Pelvis":"Torso", "Torso":"Head", "Hip"+name[-1]:"Knee"+name[-1],
               "Arm"+name[-1]:"Elbow"+name[-1]}.get(name)
        if tip in rest:
            bone.tail = rest[tip]
        else:
            bone.tail = bone.head + Vector((0,0,.41 if name=="Torso" else -.26))
    bpy.ops.object.mode_set(mode='OBJECT')
    for name in names:
        group = suit.obj.vertex_groups.new(name="Fit"+name)
        for i, weights in enumerate(blends):
            if name in weights:
                group.add([i],weights[name],'REPLACE')
    sub = suit.obj.modifiers.new("Cloth limit surface",'SUBSURF')
    sub.levels = sub.render_levels = 1
    suit.obj.modifiers.new("Body",'ARMATURE').object = rig
    suit.obj.parent = rig
    rig.show_in_front = True
    armature.display_type = 'STICK'
    return suit
