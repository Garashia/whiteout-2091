import {createCoatMotion} from './coat-motion.js';
import {toon} from './toon.js';

export function createCourier(T, player, load, snow = null) {
  const fallback = player.children.slice();
  let rig, cycle = 0, time = 0, move = 0, sprint = 0, air = 0;
  load('courier').then(({scene}) => {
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
    const sides = ['L','R'].map(id => ({
      hem:'Stride'+id, hip:joint('Hip'+id), knee:joint('Knee'+id), ankle:joint('Ankle'+id),
      arm:joint('Arm'+id), elbow:joint('Elbow'+id)
    }));
    rig = {torso, sides, coatMotion:createCoatMotion(torso), eyes:joint('Eyes'), hips:joint('Pelvis'), head:joint('Head'),
      pony:joint('Pony'), scarf:joint('Scarf'), tails:[joint('TailL'),joint('TailR')]};
    toon(scene,T,true,snow);
    player.add(scene);
    for (const part of fallback) part.visible = false;
  }).catch(error => {
    rig = null;
    console.warn('Courier unavailable. Using the basic player.', error);
  });

  return (dt, speed, grounded) => {
    if (!rig) return;
    const {torso, hips, head, sides, pony, scarf, tails} = rig;
    const ease = 1 - Math.exp(-13 * dt);
    const smooth = (a, b) => a + ease * (b - a);
    const unit = n => Math.max(0, Math.min(n, 1));
    move = smooth(move, unit(speed / 2.7));
    sprint = smooth(sprint, unit((speed - 5) / 11));
    air = smooth(air, grounded ? 0 : 1);
    time += dt;
    cycle += dt * (7 + Math.min(4, speed * .9) + sprint * 4.4) * move * (1 - air);
    const stride = move * (1 - air);
    const rest = (1 - move) * (1 - air);
    const sway = Math.sin(cycle);
    const breath = Math.sin(2.6 * time);
    const rotate = Math.cos(cycle) * stride;
    hips.rotation.y = .085 * rotate + .048 * rest;
    hips.position.x = .019 * sway * stride;
    torso.rotation.y = -.19 * rotate - .096 * rest;
    torso.rotation.x = -.012 - .011 * breath - .08 * move - .115 * sprint;
    torso.rotation.z = -.042 * sway * stride + .034 * rest;
    head.rotation.x = -.68 * torso.rotation.x + .02 * Math.sin(time * 1.4);
    head.rotation.y = .08 * rotate + .075 * Math.sin(time * .89) * (1 - move);

    // Shut quickly, hold, then reopen. Idle glances use the same world-side
    // light on both irises and stop when the courier starts moving.
    const beat = time % 7.8;
    const blink = Math.min(Math.abs(beat-3), Math.abs(beat-6.48), Math.abs(beat-6.8));
    const closed = unit((.108-blink) / .079);
    const {eyes} = rig;
    const blinkWeight = closed*closed*(3-2*closed);
    const glance = (1-move)*Math.tanh(3*Math.sin(time*1.08));
    const smile = rest*(.44+.18*breath);
    eyes.morphTargetInfluences[eyes.morphTargetDictionary.Blink] = blinkWeight;
    eyes.material.userData.gaze.set(.013*glance, .008*breath);
    head.morphTargetInfluences[head.morphTargetDictionary.Smile] = smile;
    if (head.morphTargetDictionary.Parted !== undefined) {
      head.morphTargetInfluences[head.morphTargetDictionary.Parted] =
        .11*rest*Math.max(0,breath)+(.18*move+.4*sprint)*(.81+.19*breath);
      eyes.morphTargetInfluences[eyes.morphTargetDictionary.BrowLift] =
        (.47*glance*glance+.3*air)*(1-blinkWeight);
      eyes.morphTargetInfluences[eyes.morphTargetDictionary.CheekRaise] = smile*(1-blinkWeight);
    }
    const flutter = Math.sin(time*3.2) * .04;
    pony.rotation.x = -.075 - .18*move - .26*sprint + .13*air + .058*rotate + flutter;
    pony.rotation.z = -.11*sway + .04*Math.cos(time*1.8);
    scarf.rotation.x = -.11 - .21*move - .29*sprint - .08*rotate + flutter;
    scarf.rotation.z = -.08 + .13*sway + .05*Math.sin(time*2.1);
    for(let k=0;k<2;k++){
      const side = k===0 ? -1 : 1;
      tails[k].rotation.x = -.03 - .18*move - .25*sprint + side*.16*rotate + .4*flutter;
      tails[k].rotation.z = side * (.04+.086*sprint) - .055*sway;
    }

    // Keep the extended foot planted on the plane. Blender pivot offsets
    // include a slight pre-bend at the knee and a heel behind the ankle.
    let support = 0;
    for (let i = 0; i < 2; i++) {
      const side = sides[i], sign = i ? 1 : -1;
      const swing = sign * Math.cos(cycle);
      const lift = Math.max(0, -sign * sway);
      const thigh = .034 + stride * (.16 + swing * (.38 + .18 * sprint)) + air * (.42 + .24 * sign);
      const knee = -.07 - stride * (.13 + lift * (.86 + sprint * .56)) - air * (.81 - sign * .19);
      const foot = -.12 * stride * (1 - swing) - air * .26;
      side.hip.rotation.x = thigh;
      // Allow an older cached GLB without skirt shape keys to keep walking.
      const hem = hips.morphTargetDictionary?.[side.hem];
      if (hem !== undefined) {
        hips.morphTargetInfluences[hem] = unit((thigh - .034) / .72);
      }
      side.knee.rotation.x = knee;
      side.ankle.rotation.x = foot - thigh - knee;
      // Leave room for the curved coat and let the hands settle at
      // different heights. Fade into the existing stride as speed rises.
      side.ankle.rotation.y = -sign * (.16 + .056 * sign) * rest;
      side.arm.rotation.x = -.11 + sign * .038 * rest - swing * stride * (.39 + sprint * .32) - air * .15 * sign;
      side.arm.rotation.z = sign * (.136 + .018 * stride + (.004 + sign * .019) * rest + air * .43);
      side.elbow.rotation.x = .23 + (i ? .185 : -.045) * rest + .017 * breath + stride * (.28 + .58 * sprint - .2 * swing) + air * .36;
      const reach = .395 * Math.cos(thigh) - .014 * Math.sin(thigh)
                  + .407 * Math.cos(thigh + knee) + .026 * Math.sin(thigh + knee)
                  + .103 * Math.cos(foot) - .19 * Math.sin(foot);
      support = Math.max(support, reach);
    }
    hips.position.y = Math.max(.824, support) * (1 - air) + .905 * air;
    rig.coatMotion(dt, hips.position.y, move, grounded);
  };
}
