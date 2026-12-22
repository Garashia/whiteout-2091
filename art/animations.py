"""Author biomechanically grounded Blender Actions & NLA clips for Mio (courier.blend / courier.glb).

Clips exported to glTF 2.0 via NLA tracks:
  - Idle : 120 frames (4.00s @ 30fps) — natural contrapposto breathing, subtle weight shift & breeze
  - Walk :  36 frames (1.20s @ 30fps) — asymmetric 60/40 human walk with heel-strike & toe-off roll
  - Jog  :  24 frames (0.80s @ 30fps) — crisp winter courier street jog (~6.4 m/s game cruise)
  - Run  :  18 frames (0.60s @ 30fps) — athletic high-speed courier sprint with dynamic cloth wave
  - Jump :  24 frames (0.80s @ 30fps) — poised airborne courier pose with billowing hair & scarf
"""
from math import pi, sin, cos
import bpy
from mathutils import Quaternion, Vector


def _quat_from_game_euler(rx, ry, rz):
    """Convert Three.js local XYZ-like angles (rx=pitch, ry=yaw, rz=roll) to Blender local Quaternion.
    Under glTF Y-up export: X_b = X_g, Z_b = Y_g, -Y_b = Z_g.
    """
    qx = Quaternion((1.0, 0.0, 0.0), rx)
    qy = Quaternion((0.0, 0.0, 1.0), ry)
    qz = Quaternion((0.0, -1.0, 0.0), rz)
    # Match Three.js default Euler('XYZ') = Rx * Ry * Rz
    return qx @ qy @ qz


def _vec_from_game_pos(px, py, pz):
    """Convert Three.js position (x, y_up, z_back) to Blender (x, y_fwd, z_up)."""
    return Vector((px, -pz, py))


def _gait_leg(phase, mode):
    """Asymmetric human gait kinematics for one leg over normalized phase u in [0, 1).
    u = 0.00 : Heel strike (contact)
    u = 0.14 : Loading response (weight acceptance knee cushion)
    u = 0.32 : Mid-stance (body passes over support foot)
    u = 0.52 : Terminal stance / Toe-off push
    u = 0.74 : Mid-swing (peak knee flexion & ground clearance)
    u = 1.00 : Next heel strike
    Returns (thigh_rx, knee_rx, ankle_rx, toe_rx) in radians.
    """
    a = 2.0 * pi * phase
    if mode == 'walk':
        # Asymmetric stance/swing using 1st + 2nd harmonics
        thigh = 0.05 + 0.38 * cos(a) + 0.06 * sin(2.0 * a)
        # Loading-response knee dip around u~0.14 + crisp swing knee bend around u~0.73
        swing_lift = max(0.0, -sin(a - 0.18)) ** 1.35
        load_dip = max(0.0, sin(a + 0.35)) ** 2.2 * 0.16
        knee = -0.06 - load_dip - 0.82 * swing_lift
        # Heel-strike dorsiflexion (+0.16 at u~0) -> flat -> plantarflexion push-off (-0.28 at u~0.54)
        ankle_world = 0.15 * cos(a + 0.25) - 0.14 * max(0.0, sin(a - 0.35)) ** 1.6
        ankle = ankle_world - thigh - knee
        # Forefoot / toe bend during terminal stance push-off (u ~ 0.38..0.60)
        push = max(0.0, sin(pi * max(0.0, min(1.0, (phase - 0.34) / 0.28)))) ** 1.5
        toe = 0.34 * push
    elif mode == 'jog':
        thigh = 0.12 + 0.56 * cos(a) + 0.09 * sin(2.0 * a)
        swing_lift = max(0.0, -sin(a - 0.22)) ** 1.25
        load_dip = max(0.0, sin(a + 0.42)) ** 2.0 * 0.24
        knee = -0.12 - load_dip - 1.18 * swing_lift
        ankle_world = 0.14 * cos(a + 0.35) - 0.24 * max(0.0, sin(a - 0.25)) ** 1.4
        ankle = ankle_world - thigh - knee
        push = max(0.0, sin(pi * max(0.0, min(1.0, (phase - 0.28) / 0.30)))) ** 1.4
        toe = 0.44 * push
    else:  # 'run' (athletic sprint)
        thigh = 0.20 + 0.76 * cos(a) + 0.13 * sin(2.0 * a)
        swing_lift = max(0.0, -sin(a - 0.26)) ** 1.18
        load_dip = max(0.0, sin(a + 0.48)) ** 2.0 * 0.26
        knee = -0.15 - load_dip - 1.48 * swing_lift
        ankle_world = 0.12 * cos(a + 0.42) - 0.32 * max(0.0, sin(a - 0.20)) ** 1.3
        ankle = ankle_world - thigh - knee
        push = max(0.0, sin(pi * max(0.0, min(1.0, (phase - 0.24) / 0.30)))) ** 1.3
        toe = 0.54 * push
    return thigh, knee, ankle, toe


def _support_height(thigh, knee, ankle_rel):
    """Compute required Pelvis height so the lowest stance sole stays grounded on y=0."""
    foot = thigh + knee + ankle_rel
    return (0.395 * cos(thigh) - 0.014 * sin(thigh)
            + 0.407 * cos(thigh + knee) + 0.026 * sin(thigh + knee)
            + 0.103 * cos(foot) - 0.165 * sin(foot))


def _evaluate_clip(clip_name, u):
    """Evaluate all joint rotations (rx, ry, rz in Three.js convention) and Pelvis position at u in [0, 1]."""
    a = 2.0 * pi * u
    rots = {}
    pelvis_pos = (0.0, 0.903, 0.0)

    if clip_name == 'Idle':
        breath = sin(a)
        breath2 = sin(2.0 * a - 0.4)
        shift = sin(a + 0.7)
        # Relaxed feminine contrapposto stance: subtle hip shift & oblique tilt
        pelvis_pos = (0.012 * shift, 0.901 + 0.0025 * breath, 0.003 * cos(a))
        rots['RelayPelvis'] = (0.012 + 0.008 * breath, 0.055 + 0.018 * shift, -0.028 - 0.014 * shift)
        rots['RelayTorso'] = (-0.018 - 0.016 * breath, -0.085 - 0.022 * shift, 0.032 + 0.015 * shift)
        rots['RelayHead'] = (0.016 + 0.018 * sin(a - 0.6), 0.055 * sin(a + 0.4), -0.018 * shift)

        for idx, (s, suf) in enumerate([(-1, 'L'), (1, 'R')]):
            stance_bias = 0.035 if idx == 0 else -0.015
            thigh = 0.028 + stance_bias + 0.008 * s * shift
            knee = -0.055 - (0.035 if idx == 1 else 0.008) - 0.010 * breath
            ankle = -thigh - knee
            rots['RelayHip' + suf] = (thigh, -s * 0.11, s * 0.012 * shift)
            rots['RelayKnee' + suf] = (knee, 0.0, 0.0)
            rots['RelayAnkle' + suf] = (ankle, -s * 0.06, 0.0)
            rots['RelayToe' + suf] = (0.0, 0.0, 0.0)

            # Relaxed natural arms hanging softly beside hips with gentle breathing & wrist grace
            rots['RelayArm' + suf] = (-0.06 + s * 0.035 + 0.014 * sin(a - 0.4 * s), -s * 0.08, s * (0.095 + 0.012 * breath))
            rots['RelayElbow' + suf] = (0.24 + (0.11 if idx == 1 else 0.02) + 0.022 * sin(a - 0.8), 0.0, -s * 0.03)
            rots['RelayHand' + suf] = (0.05 + 0.025 * sin(a - 1.2), s * 0.06, -s * (0.08 + 0.02 * breath2))

        # Gentle winter breeze wave with ~75 deg lag from root -> tip!
        rots['RelayPony'] = (-0.075 + 0.032 * sin(a - 0.3), 0.02 * cos(a), 0.038 * cos(a - 0.2))
        rots['RelayPonyTip'] = (-0.04 + 0.058 * sin(a - 1.5), 0.0, 0.055 * cos(a - 1.3))
        rots['RelayScarf'] = (-0.10 + 0.036 * sin(a - 0.5), 0.0, -0.065 + 0.042 * sin(a - 0.4))
        rots['RelayScarfTip'] = (-0.05 + 0.068 * sin(a - 1.7), 0.0, 0.065 * sin(a - 1.6))
        for s, suf in [(-1, 'L'), (1, 'R')]:
            rots['RelayTail' + suf] = (-0.035 + 0.028 * sin(a - 0.4 + s * 0.3), 0.0, s * 0.045 + 0.03 * sin(a))
            rots['RelayTailTip' + suf] = (-0.02 + 0.052 * sin(a - 1.6 + s * 0.3), 0.0, 0.048 * sin(a - 1.3))

    elif clip_name in ('Walk', 'Jog', 'Run'):
        mode = clip_name.lower()
        # Left leg leads at u=0.5, Right leg leads at u=0.0
        thR, knR, akR, toR = _gait_leg(u % 1.0, mode)
        thL, knL, akL, toL = _gait_leg((u + 0.5) % 1.0, mode)

        sup = max(_support_height(thL, knL, akL), _support_height(thR, knR, akR))
        if mode == 'walk':
            bob = 0.016 * sin(2.0 * a - 0.35)
            lat = 0.022 * sin(a)
            p_rot_y = 0.095 * cos(a)
            p_rot_z = -0.042 * sin(a)
            t_lean = -0.075 - 0.016 * cos(2.0 * a)
            t_twist = -0.185 * cos(a)
            t_roll = 0.045 * sin(a)
            arm_amp, elb_base, elb_amp, arm_abd = 0.38, 0.28, 0.22, 0.095
            cloth_back, cloth_wave = -0.22, 0.085
            hip_y = max(0.835, sup) + bob
        elif mode == 'jog':
            # Flight bounce twice per cycle
            bob = 0.034 * sin(2.0 * a - 0.55) + 0.012
            lat = 0.018 * sin(a)
            p_rot_y = 0.125 * cos(a)
            p_rot_z = -0.048 * sin(a)
            t_lean = -0.145 - 0.024 * cos(2.0 * a)
            t_twist = -0.24 * cos(a)
            t_roll = 0.052 * sin(a)
            arm_amp, elb_base, elb_amp, arm_abd = 0.56, 0.72, 0.30, 0.115
            cloth_back, cloth_wave = -0.36, 0.14
            hip_y = max(0.825, sup * 0.985) + bob
        else:  # Run
            bob = 0.048 * sin(2.0 * a - 0.65) + 0.022
            lat = 0.015 * sin(a)
            p_rot_y = 0.16 * cos(a)
            p_rot_z = -0.055 * sin(a)
            t_lean = -0.225 - 0.032 * cos(2.0 * a)
            t_twist = -0.30 * cos(a)
            t_roll = 0.062 * sin(a)
            arm_amp, elb_base, elb_amp, arm_abd = 0.78, 0.96, 0.38, 0.135
            cloth_back, cloth_wave = -0.52, 0.20
            hip_y = max(0.810, sup * 0.97) + bob

        pelvis_pos = (lat, hip_y, 0.012 * sin(2.0 * a))
        rots['RelayPelvis'] = (0.025 * sin(2.0 * a), p_rot_y, p_rot_z)
        rots['RelayTorso'] = (t_lean, t_twist, t_roll)
        # Head stabilizes horizon while keeping slight lively counter-yaw
        rots['RelayHead'] = (-0.72 * t_lean + 0.018 * sin(2.0 * a), -0.42 * (p_rot_y + t_twist), -0.45 * t_roll)

        legs_data = [(-1, 'L', thL, knL, akL, toL), (1, 'R', thR, knR, akR, toR)]
        for s, suf, th, kn, ak, to in legs_data:
            rots['RelayHip' + suf] = (th, -s * 0.03, -s * 0.018 * sin(a))
            rots['RelayKnee' + suf] = (kn, 0.0, 0.0)
            rots['RelayAnkle' + suf] = (ak, 0.0, 0.0)
            rots['RelayToe' + suf] = (to, 0.0, 0.0)

            # Arms swing opposite to same-side leg! When Right leg is forward (cos(a)>0), Left arm swings forward.
            arm_phase = a if s < 0 else (a + pi)
            swing = cos(arm_phase)
            swing_lag = cos(arm_phase - 0.42)
            wrist_lag = cos(arm_phase - 0.95)

            arm_rx = -0.08 + arm_amp * swing
            arm_ry = -s * 0.06 - 0.08 * swing
            arm_rz = s * (arm_abd + 0.025 * max(0.0, -swing))
            elb_rx = elb_base + elb_amp * max(-0.35, swing_lag)
            hand_rx = 0.06 + 0.16 * wrist_lag
            hand_rz = -s * (0.07 + 0.05 * swing_lag)

            rots['RelayArm' + suf] = (arm_rx, arm_ry, arm_rz)
            rots['RelayElbow' + suf] = (elb_rx, 0.0, -s * 0.04)
            rots['RelayHand' + suf] = (hand_rx, s * 0.05, hand_rz)

        # Multi-link wave propagation on Ponytail, Scarf & Coat-Tails (2x vertical bounce + 1x lateral sway!)
        w2 = sin(2.0 * a - 0.8)
        w2_tip = sin(2.0 * a - 2.05)
        sw1 = sin(a - 0.5)
        sw1_tip = sin(a - 1.65)

        rots['RelayPony'] = (cloth_back * 0.85 + cloth_wave * w2, 0.06 * cos(a), -0.11 * sw1)
        rots['RelayPonyTip'] = (cloth_back * 0.38 + cloth_wave * 1.45 * w2_tip, 0.0, -0.15 * sw1_tip)

        rots['RelayScarf'] = (cloth_back + cloth_wave * w2, -0.07 * cos(a), -0.08 + 0.13 * sw1)
        rots['RelayScarfTip'] = (cloth_back * 0.45 + cloth_wave * 1.55 * w2_tip, 0.0, 0.18 * sw1_tip)

        for s, suf in [(-1, 'L'), (1, 'R')]:
            rots['RelayTail' + suf] = (cloth_back * 0.82 + s * 0.13 * cos(a) + cloth_wave * 0.8 * w2,
                                       0.0, s * (0.06 - cloth_back * 0.16) - 0.06 * sw1)
            rots['RelayTailTip' + suf] = (cloth_back * 0.35 + cloth_wave * 1.35 * w2_tip,
                                          0.0, s * 0.04 - 0.11 * sw1_tip)

    else:  # 'Jump' (poised athletic airborne loop)
        hover = sin(a)
        pelvis_pos = (0.0, 0.912 + 0.012 * hover, 0.0)
        rots['RelayPelvis'] = (-0.06, 0.08, -0.02)
        rots['RelayTorso'] = (-0.12 + 0.02 * hover, -0.10, 0.02)
        rots['RelayHead'] = (0.10 - 0.02 * hover, 0.04, 0.0)

        # Asymmetric dynamic airborne courier pose: Left knee tucked high, Right leg trailing gracefully
        rots['RelayHipL'] = (0.64 + 0.04 * hover, 0.05, -0.04)
        rots['RelayKneeL'] = (-1.12 - 0.05 * hover, 0.0, 0.0)
        rots['RelayAnkleL'] = (-0.22, 0.0, 0.0)
        rots['RelayToeL'] = (-0.14, 0.0, 0.0)

        rots['RelayHipR'] = (0.16 - 0.03 * hover, -0.05, 0.04)
        rots['RelayKneeR'] = (-0.58 + 0.04 * hover, 0.0, 0.0)
        rots['RelayAnkleR'] = (-0.32, 0.0, 0.0)
        rots['RelayToeR'] = (-0.18, 0.0, 0.0)

        rots['RelayArmL'] = (-0.28 + 0.05 * hover, 0.08, -0.22 - 0.03 * hover)
        rots['RelayElbowL'] = (0.64, 0.0, 0.04)
        rots['RelayHandL'] = (-0.10 + 0.06 * hover, -0.05, 0.10)

        rots['RelayArmR'] = (0.20 + 0.05 * hover, -0.08, 0.24 + 0.03 * hover)
        rots['RelayElbowR'] = (0.74, 0.0, -0.04)
        rots['RelayHandR'] = (-0.08 - 0.06 * hover, 0.05, -0.10)

        rots['RelayPony'] = (-0.22 + 0.08 * hover, 0.0, 0.06 * cos(a))
        rots['RelayPonyTip'] = (-0.18 + 0.14 * sin(a - 1.1), 0.0, 0.09 * cos(a - 1.0))
        rots['RelayScarf'] = (-0.34 + 0.10 * hover, 0.0, -0.10 + 0.08 * cos(a))
        rots['RelayScarfTip'] = (-0.24 + 0.16 * sin(a - 1.2), 0.0, 0.12 * cos(a - 1.1))
        for s, suf in [(-1, 'L'), (1, 'R')]:
            rots['RelayTail' + suf] = (-0.28 + 0.08 * hover, 0.0, s * 0.14)
            rots['RelayTailTip' + suf] = (-0.20 + 0.14 * sin(a - 1.1), 0.0, s * 0.08)

    return pelvis_pos, rots


def add_animations():
    """Bake 5 seamless NLA animation clips onto all Relay* joints and reset rest pose cleanly."""
    bpy.context.scene.render.fps = 30
    clips = [
        ('Idle', 120, 4),
        ('Walk', 36, 2),
        ('Jog', 24, 2),
        ('Run', 18, 1),
        ('Jump', 24, 2),
    ]

    joint_names = [
        'RelayPelvis', 'RelayTorso', 'RelayHead',
        'RelayHipL', 'RelayKneeL', 'RelayAnkleL', 'RelayToeL',
        'RelayHipR', 'RelayKneeR', 'RelayAnkleR', 'RelayToeR',
        'RelayArmL', 'RelayElbowL', 'RelayHandL',
        'RelayArmR', 'RelayElbowR', 'RelayHandR',
        'RelayPony', 'RelayPonyTip',
        'RelayScarf', 'RelayScarfTip',
        'RelayTailL', 'RelayTailTipL',
        'RelayTailR', 'RelayTailTipR',
    ]
    objects = {name: bpy.data.objects[name] for name in joint_names if name in bpy.data.objects}
    rest_locations = {name: obj.location.copy() for name, obj in objects.items()}

    for name, obj in objects.items():
        obj.rotation_mode = 'QUATERNION'
        obj.animation_data_create()
        if name == 'RelayPelvis':
            rest_act = bpy.data.actions.new('Rest_RelayPelvis')
            rest_act.use_fake_user = True
            rest_p = rest_locations[name]
            for c in range(3):
                fc = rest_act.fcurves.new('location', index=c)
                kp = fc.keyframe_points.insert(0, rest_p[c])
                kp.interpolation = 'CONSTANT'
            rest_track = obj.animation_data.nla_tracks.new()
            rest_track.name = 'Rest'
            rest_strip = rest_track.strips.new('Rest', 0, rest_act)
            rest_strip.extrapolation = 'HOLD'

    cursor_frame = 10
    for clip_name, total_frames, step in clips:
        sample_frames = list(range(0, total_frames, step)) + [total_frames]
        # Pre-evaluate samples across the loop so frame total_frames matches frame 0 seamlessly
        evaluated = {}
        for f in sample_frames:
            u = (f / total_frames) % 1.0
            evaluated[f] = _evaluate_clip(clip_name, u)

        for name, obj in objects.items():
            act = bpy.data.actions.new(f"{clip_name}_{name}")
            act.use_fake_user = True

            # Rotation quaternion fcurves (w, x, y, z) with sign continuity across frames
            rot_curves = [act.fcurves.new('rotation_quaternion', index=c) for c in range(4)]
            prev_q = None
            for f in sample_frames:
                _, rots = evaluated[f]
                rx, ry, rz = rots.get(name, (0.0, 0.0, 0.0))
                q = _quat_from_game_euler(rx, ry, rz)
                if prev_q is not None and prev_q.dot(q) < 0.0:
                    q = -q
                prev_q = q
                for c in range(4):
                    kp = rot_curves[c].keyframe_points.insert(f + 1, q[c])
                    kp.interpolation = 'LINEAR'

            if name == 'RelayPelvis':
                loc_curves = [act.fcurves.new('location', index=c) for c in range(3)]
                for f in sample_frames:
                    p_game, _ = evaluated[f]
                    p_bl = _vec_from_game_pos(*p_game)
                    for c in range(3):
                        kp = loc_curves[c].keyframe_points.insert(f + 1, p_bl[c])
                        kp.interpolation = 'LINEAR'

            track = obj.animation_data.nla_tracks.new()
            track.name = clip_name
            strip = track.strips.new(clip_name, cursor_frame, act)
            strip.name = clip_name
            strip.blend_type = 'REPLACE'
            strip.extrapolation = 'NOTHING'

        cursor_frame += total_frames + 15

    # Reset all objects strictly to bind/rest pose at frame 0 (outside all strips)
    bpy.context.scene.frame_set(0)
    for name, obj in objects.items():
        obj.animation_data.action = None
        obj.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        obj.location = rest_locations[name]
    bpy.context.view_layer.update()

