import {createCoatMotion} from './coat-motion.js';
import {toon} from './toon.js';

function createBustPhysics(torso) {
  const dict = torso.morphTargetDictionary;
  const inf = torso.morphTargetInfluences;
  if (!dict || !inf || dict.BustVerticalL === undefined || dict.BustVerticalR === undefined) {
    return () => {};
  }
  const idx = {
    vL: dict.BustVerticalL, xL: dict.BustLateralL, zL: dict.BustDepthL,
    vR: dict.BustVerticalR, xR: dict.BustLateralR, zR: dict.BustDepthR
  };
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)');

  // Coupled dual-breast 3D under-damped soft-tissue oscillators ("Yawaraka"-style 6-DOF solver).
  // Natural frequencies ~2.5-2.9 Hz with ~4% L/R organic asymmetry and plush low damping (zeta ~ 0.175).
  const L = {y: 0, vy: 0, x: 0, vx: 0, z: 0, vz: 0, wy: 16.8, wx: 15.6, wz: 17.6, zeta: 0.172};
  const R = {y: 0, vy: 0, x: 0, vx: 0, z: 0, vz: 0, wy: 17.5, wx: 16.3, wz: 18.4, zeta: 0.179};

  let init = false;
  let prevHipY = 0, prevHipVelY = 0;
  let prevHipX = 0, prevHipVelX = 0;
  let prevSpeed = 0;
  let prevFacing = 0, prevTurnRate = 0;
  let prevTwist = 0, prevTwistVel = 0;
  let wasGrounded = true;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const softCap = (v, limit = 1.24) => limit * Math.tanh(v / limit);

  return (dt, {worldHipY, localHipX, speed, grounded, facing, torsoTwist, breath, move, sprint, air}) => {
    if (reduced?.matches || !(dt > 0)) {
      inf[idx.vL] = inf[idx.xL] = inf[idx.zL] = 0;
      inf[idx.vR] = inf[idx.xR] = inf[idx.zR] = 0;
      return;
    }
    const stepDt = Math.min(dt, 0.05);
    if (!init || Math.abs(worldHipY - prevHipY) > 1.2) {
      init = true;
      prevHipY = worldHipY;
      prevHipVelY = 0;
      prevHipX = localHipX;
      prevHipVelX = 0;
      prevSpeed = speed;
      prevFacing = facing;
      prevTurnRate = 0;
      prevTwist = torsoTwist;
      prevTwistVel = 0;
      wasGrounded = grounded;
    }

    // 1. World & local kinematic accelerations (clamped against frame hitches)
    const hipVelY = (worldHipY - prevHipY) / stepDt;
    const rawAccY = clamp((hipVelY - prevHipVelY) / stepDt, -42, 48);
    prevHipY = worldHipY;
    prevHipVelY = hipVelY;

    const hipVelX = (localHipX - prevHipX) / stepDt;
    const rawAccX = clamp((hipVelX - prevHipVelX) / stepDt, -18, 18);
    prevHipX = localHipX;
    prevHipVelX = hipVelX;

    // Forward acceleration (>0 accelerating, <0 braking -> forward chest surge!)
    const accFwd = clamp((speed - prevSpeed) / stepDt, -34, 28);
    prevSpeed = speed;

    // Shortest-angle yaw velocity & angular acceleration
    let dYaw = facing - prevFacing;
    dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
    const turnRate = clamp(dYaw / stepDt, -14, 14);
    const turnAcc = clamp((turnRate - prevTurnRate) / stepDt, -65, 65);
    prevFacing = facing;
    prevTurnRate = turnRate;

    // Ribcage counter-twist velocity & acceleration (drives opposing L/R alternating bounce!)
    const twistVel = (torsoTwist - prevTwist) / stepDt;
    const twistAcc = clamp((twistVel - prevTwistVel) / stepDt, -55, 55);
    prevTwist = torsoTwist;
    prevTwistVel = twistVel;

    // Discrete takeoff & landing impulses for dramatic zero-G lift and plush landing bounce
    if (wasGrounded && !grounded) {
      L.vy += 4.6;
      R.vy += 4.4;
      L.vz += 1.8;
      R.vz += 1.7;
    } else if (!wasGrounded && grounded) {
      const impact = 8.2 + 3.4 * sprint;
      L.vy -= impact;
      R.vy -= impact * 0.95;
      L.vz += impact * 0.42;
      R.vz += impact * 0.39;
      L.vx += 2.2;
      R.vx -= 2.1;
    }
    wasGrounded = grounded;

    // Centrifugal lateral force (speed * turnRate) + hip sway inertia
    const latForce = clamp(-0.92 * rawAccX + 0.34 * speed * turnRate + 0.08 * turnAcc, -26, 26);
    // Vertical inertia (-accY) + airborne zero-G float + braking pitch lift + thoracic breathing
    const vertBase = clamp(-0.76 * rawAccY, -34, 34) + 5.8 * air + clamp(-0.32 * accFwd, -9, 11) + 1.35 * breath;
    // Fore-aft inertia (-accFwd surges forward on braking!) + breathing expansion
    const depthBase = clamp(-0.72 * accFwd, -24, 28) + 1.15 * breath + 2.4 * sprint * Math.abs(Math.sin(prevTwist * 4));

    // Sub-step integration at >=120 Hz for unconditional stability and frame-rate invariance
    const subSteps = Math.max(1, Math.min(8, Math.ceil(stepDt * 140)));
    const h = stepDt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      // Opposing L/R chest tangential whip from ribcage twist + turn angular acceleration
      const whip = 0.24 * twistAcc + 0.11 * turnAcc;
      const fLy = vertBase + 0.55 * whip;
      const fRy = vertBase - 0.55 * whip;
      const fLz = depthBase + 0.88 * whip;
      const fRz = depthBase - 0.88 * whip;

      // Medial cleavage cushion coupling: L.x > 0 and R.x < 0 mean both press into the sternum valley
      const squeeze = Math.max(0, L.x - R.x - 0.18);
      const cushion = 28 * squeeze * squeeze;

      // Left breast 3-axis spring-damper + figure-8 cross-coupling
      const ayL = fLy + 0.35 * cushion - 2 * L.zeta * L.wy * L.vy - L.wy * L.wy * L.y;
      const axL = latForce + 2.2 * move - cushion - 0.18 * L.wy * L.vy - 2 * L.zeta * L.wx * L.vx - L.wx * L.wx * L.x;
      const azL = fLz + 0.42 * cushion + 0.22 * L.wy * L.y - 2 * L.zeta * L.wz * L.vz - L.wz * L.wz * L.z;

      // Right breast 3-axis spring-damper + figure-8 cross-coupling
      const ayR = fRy + 0.35 * cushion - 2 * R.zeta * R.wy * R.vy - R.wy * R.wy * R.y;
      const axR = latForce - 2.2 * move + cushion + 0.18 * R.wy * R.vy - 2 * R.zeta * R.wx * R.vx - R.wx * R.wx * R.x;
      const azR = fRz + 0.42 * cushion + 0.22 * R.wy * R.y - 2 * R.zeta * R.wz * R.vz - R.wz * R.wz * R.z;

      L.vy += ayL * h; L.y += L.vy * h;
      L.vx += axL * h; L.x += L.vx * h;
      L.vz += azL * h; L.z += L.vz * h;

      R.vy += ayR * h; R.y += R.vy * h;
      R.vx += axR * h; R.x += R.vx * h;
      R.vz += azR * h; R.z += R.vz * h;
    }

    // Volume-preserving squash & stretch: upward lift or inward cleavage squeeze plumps forward depth
    const squeezeNow = Math.max(0, L.x - R.x);
    inf[idx.vL] = softCap(L.y + 0.045 * breath);
    inf[idx.vR] = softCap(R.y + 0.045 * breath);
    inf[idx.xL] = softCap(L.x + 0.12 * Math.max(0, L.y));
    inf[idx.xR] = softCap(R.x - 0.12 * Math.max(0, R.y));
    inf[idx.zL] = softCap(L.z + 0.18 * Math.max(0, L.y) + 0.16 * squeezeNow);
    inf[idx.zR] = softCap(R.z + 0.18 * Math.max(0, R.y) + 0.16 * squeezeNow);
  };
}

export function createCourier(T, player, load, snow = null) {
  const fallback = player.children.slice();
  const euler = new T.Euler(0, 0, 0, 'XYZ');
  const qDelta = new T.Quaternion();
  const eDelta = new T.Euler(0, 0, 0, 'XYZ');

  let rig = null;
  let time = 0, gaitPhase = 0, move = 0, sprint = 0, air = 0;
  let landDip = 0, landVel = 0, wasGrounded = true;
  let bank = 0, prevFacing = null;

  load('courier').then(({scene, animations = []}) => {
    const joint = name => {
      const node = scene.getObjectByName('Relay' + name);
      if (!node) throw Error('Missing courier joint ' + name);
      return node;
    };
    const torso = joint('Torso');
    // Bind the continuous lining to the same pivots that carry the outer
    // garments. The Blender bones keep their editable rest axes in the GLB.
    const suit = scene.getObjectByName('RelaySuit');
    if (suit?.isSkinnedMesh) {
      scene.updateMatrixWorld(true);
      const pivots = suit.skeleton.bones.map(bone => joint(bone.name.slice(3)));
      suit.bind(new T.Skeleton(pivots));
      suit.frustumCulled = false;
    }
    const sides = ['L', 'R'].map(id => ({
      hem: 'Stride' + id,
      hip: joint('Hip' + id),
      knee: joint('Knee' + id),
      ankle: joint('Ankle' + id),
      toe: scene.getObjectByName('RelayToe' + id),
      arm: joint('Arm' + id),
      elbow: joint('Elbow' + id),
      hand: scene.getObjectByName('RelayHand' + id)
    }));

    let mixer = null;
    const actions = {};
    if (animations.length) {
      mixer = new T.AnimationMixer(scene);
      for (const name of ['Idle', 'Walk', 'Jog', 'Run', 'Jump']) {
        const clip = T.AnimationClip.findByName(animations, name);
        if (clip) {
          const act = mixer.clipAction(clip);
          act.setLoop(T.LoopRepeat, Infinity);
          act.enabled = true;
          act.setEffectiveTimeScale(0);
          act.setEffectiveWeight(name === 'Idle' ? 1 : 0);
          act.play();
          actions[name] = {action: act, duration: clip.duration};
        }
      }
    }

    rig = {
      torso,
      sides,
      mixer,
      actions,
      coatMotion: createCoatMotion(torso),
      bustPhysics: createBustPhysics(torso),
      eyes: joint('Eyes'),
      hips: joint('Pelvis'),
      head: joint('Head'),
      pony: joint('Pony'),
      ponyTip: scene.getObjectByName('RelayPonyTip'),
      scarf: joint('Scarf'),
      scarfTip: scene.getObjectByName('RelayScarfTip'),
      tails: [joint('TailL'), joint('TailR')],
      tailTips: [scene.getObjectByName('RelayTailTipL'), scene.getObjectByName('RelayTailTipR')]
    };
    toon(scene, T, true, snow);
    player.add(scene);
    for (const part of fallback) part.visible = false;
  }).catch(error => {
    rig = null;
    console.warn('Courier unavailable. Using the basic player.', error);
  });

  function addLocalEuler(node, rx, ry, rz) {
    if (!node) return;
    eDelta.set(rx, ry, rz, 'XYZ');
    qDelta.setFromEuler(eDelta);
    node.quaternion.multiply(qDelta);
  }

  return (dt, speed, grounded) => {
    if (!rig) return;
    const {torso, hips, head, sides, pony, ponyTip, scarf, scarfTip, tails, tailTips, mixer, actions} = rig;
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const ease = 1 - Math.exp(-14 * safeDt);
    const smooth = (a, b) => a + ease * (b - a);
    const unit = n => Math.max(0, Math.min(n, 1));
    const smoothstep = (e0, e1, x) => {
      const t = unit((x - e0) / (e1 - e0));
      return t * t * (3 - 2 * t);
    };

    const activeMove = speed > 0.03 ? unit(speed / 2.2) : 0;
    move = speed < 0.02 && move < 0.012 ? 0 : smooth(move, activeMove);
    sprint = smooth(sprint, smoothstep(6.8, 15.8, speed));
    air = smooth(air, grounded ? 0 : 1);
    time += safeDt;

    // Landing knee/pelvis cushion spring
    if (!wasGrounded && grounded) {
      landVel -= 0.62 + 0.28 * sprint;
    }
    wasGrounded = grounded;
    const landAcc = -240 * landDip - 24 * landVel;
    landVel += landAcc * safeDt;
    landDip = Math.max(-0.085, Math.min(0.02, landDip + landVel * safeDt));

    // Turn rate from player.rotation.y for athletic lean & head look-ahead
    const facing = player.rotation.y;
    if (prevFacing === null) prevFacing = facing;
    let dFacing = facing - prevFacing;
    dFacing = Math.atan2(Math.sin(dFacing), Math.cos(dFacing));
    prevFacing = facing;
    const turnRate = safeDt > 1e-4 ? Math.max(-10, Math.min(10, dFacing / safeDt)) : 0;
    bank += (1 - Math.exp(-10 * safeDt)) * (Math.max(-0.18, Math.min(0.18, -turnRate * 0.022 * move)) - bank);

    const stride = move * (1 - air);
    const rest = (1 - move) * (1 - air);
    const breath = Math.sin(2.55 * time);

    if (mixer && actions.Idle && actions.Walk && actions.Jog && actions.Run) {
      // Speed-matched stride cadence (Hz): 1.15 Hz slow walk -> 1.88 Hz 6.4 m/s cruise -> 2.75 Hz 19.5 m/s sprint
      const cadenceHz = (0.95 + 0.26 * Math.min(speed, 3.2) + 0.135 * Math.max(0, Math.min(speed, 7.0) - 3.2)
                        + 0.072 * Math.max(0, Math.min(speed, 20.0) - 7.0)) * (0.25 + 0.75 * move);
      gaitPhase = (gaitPhase + safeDt * cadenceHz * (1 - 0.65 * air)) % 1;

      const groundWeight = 1 - air;
      const wIdle = (1 - move) * groundWeight;
      const jogBlend = smoothstep(2.1, 5.4, speed);
      const runBlend = sprint;
      const locoWeight = move * groundWeight;
      const wWalk = locoWeight * (1 - jogBlend);
      const wJog = locoWeight * jogBlend * (1 - runBlend);
      const wRun = locoWeight * jogBlend * runBlend;
      const wJump = actions.Jump ? air : 0;

      actions.Idle.action.setEffectiveWeight(wIdle);
      actions.Idle.action.time = time % actions.Idle.duration;

      for (const [name, w] of [['Walk', wWalk], ['Jog', wJog], ['Run', wRun]]) {
        const entry = actions[name];
        entry.action.setEffectiveWeight(w);
        entry.action.time = gaitPhase * entry.duration;
      }
      if (actions.Jump) {
        actions.Jump.action.setEffectiveWeight(wJump);
        actions.Jump.action.time = (time * 0.9) % actions.Jump.duration;
      }

      mixer.update(0);

      // Layer biomechanical turn banking, head look-ahead, landing cushion & breeze micro-wave
      hips.position.y += landDip * (1 - air);
      if (Math.abs(bank) > 1e-4) {
        addLocalEuler(hips, 0, 0, bank * 0.45);
        addLocalEuler(torso, 0, -bank * 0.65, bank * 0.85);
      }
      const glance = (1 - move) * Math.tanh(2.8 * Math.sin(time * 1.04));
      addLocalEuler(head, -0.35 * landDip, -bank * 1.25 + 0.055 * glance, 0);

      const gust = Math.sin(time * 3.15) * 0.032;
      const turnWhip = Math.max(-0.22, Math.min(0.22, turnRate * 0.028));
      addLocalEuler(scarf, gust, 0, turnWhip);
      addLocalEuler(scarfTip, gust * 1.35, 0, turnWhip * 1.3);
      addLocalEuler(pony, gust * 0.9, 0, -turnWhip * 0.9);
      addLocalEuler(ponyTip, gust * 1.25, 0, -turnWhip * 1.2);
      for (let k = 0; k < 2; k++) {
        addLocalEuler(tails[k], 0.45 * gust, 0, turnWhip * 0.6);
        addLocalEuler(tailTips[k], 0.7 * gust, 0, turnWhip * 0.85);
      }

      // Landing knee flexion cushion so feet stay naturally absorptive on touchdown
      if (landDip < -0.002 && !air) {
        const kneeBend = landDip * 2.4;
        for (const side of sides) {
          addLocalEuler(side.hip, -kneeBend * 0.48, 0, 0);
          addLocalEuler(side.knee, kneeBend, 0, 0);
          addLocalEuler(side.ankle, -kneeBend * 0.52, 0, 0);
        }
      }

      // Sync Euler rotations on key nodes & drive independent front skirt-hem StrideL / StrideR morphs
      scarf.rotation.setFromQuaternion(scarf.quaternion, 'XYZ');
      const pitchL = euler.setFromQuaternion(sides[0].hip.quaternion, 'XYZ').x;
      const pitchR = euler.setFromQuaternion(sides[1].hip.quaternion, 'XYZ').x;
      const hemDict = hips.morphTargetDictionary;
      if (hemDict) {
        if (stride < 0.015) {
          if (hemDict.StrideL !== undefined) hips.morphTargetInfluences[hemDict.StrideL] = 0;
          if (hemDict.StrideR !== undefined) hips.morphTargetInfluences[hemDict.StrideR] = 0;
        } else {
          const leadL = pitchL >= pitchR && pitchL > 0.11 ? unit((pitchL - 0.11) / 0.42) * stride : 0;
          const leadR = pitchR > pitchL && pitchR > 0.11 ? unit((pitchR - 0.11) / 0.42) * stride : 0;
          if (hemDict.StrideL !== undefined) hips.morphTargetInfluences[hemDict.StrideL] = leadL;
          if (hemDict.StrideR !== undefined) hips.morphTargetInfluences[hemDict.StrideR] = leadR;
        }
      }
    }

    // Eye blink, gaze saccades, and exertion / idle facial expressions
    const beat = time % 7.8;
    const blink = Math.min(Math.abs(beat - 3), Math.abs(beat - 6.48), Math.abs(beat - 6.8));
    const closed = unit((0.108 - blink) / 0.079);
    const {eyes} = rig;
    const blinkWeight = closed * closed * (3 - 2 * closed);
    const glance = (1 - move) * Math.tanh(3 * Math.sin(time * 1.08));
    const smile = rest * (0.44 + 0.18 * breath);
    eyes.morphTargetInfluences[eyes.morphTargetDictionary.Blink] = blinkWeight;
    eyes.material.userData.gaze.set(0.013 * glance, 0.008 * breath);
    head.morphTargetInfluences[head.morphTargetDictionary.Smile] = smile;
    if (head.morphTargetDictionary.Parted !== undefined) {
      head.morphTargetInfluences[head.morphTargetDictionary.Parted] =
        0.11 * rest * Math.max(0, breath) + (0.18 * move + 0.4 * sprint) * (0.81 + 0.19 * breath);
      eyes.morphTargetInfluences[eyes.morphTargetDictionary.BrowLift] =
        (0.47 * glance * glance + 0.3 * air) * (1 - blinkWeight);
      eyes.morphTargetInfluences[eyes.morphTargetDictionary.CheekRaise] = smile * (1 - blinkWeight);
    }

    // Drive 6-DOF DOA / Senran Kagura soft-body bust jiggle physics & jacket lapel inertia
    const torsoTwist = euler.setFromQuaternion(torso.quaternion, 'XYZ').y;
    const worldHipY = player.position.y + hips.position.y;
    rig.bustPhysics(safeDt, {
      worldHipY,
      localHipX: hips.position.x,
      speed,
      grounded,
      facing,
      torsoTwist,
      breath,
      move,
      sprint,
      air
    });
    rig.coatMotion(safeDt, hips.position.y, move, grounded);
  };
}
