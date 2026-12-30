// What somebody drinks or eats has to reach their lips, whatever their size and however the head is held; and nothing may be left hanging in the air.
// Needs three.js 0.160.0, like the browser tests.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createMoves} from '../web/pose.js';
const T = await import(pathToFileURL(createRequire(import.meta.url).resolve('three')).href);

/** Bones of a standing figure, `k` times the size of the visitor. */
function figure(k) {
  const bones = {}, add = (name, parent, x, y, z) => { const b = bones[name] = new T.Bone(); b.position.set(x * k, y * k, z * k); if (parent) bones[parent].add(b); return b; };
  add('hips', null, 0, .905, 0); add('spine', 'hips', 0, .095, 0); add('chest', 'spine', 0, .13, 0); add('neck', 'chest', 0, .262, .014); add('head', 'neck', 0, .074, -.01);
  add('mouthL', 'head', -.0145, .0215, -.10); add('mouthR', 'head', .0145, .0215, -.10);
  for (const [side, o] of [['left', -1], ['right', 1]]) {
    add(side + 'Shoulder', 'chest', o * .02, .23, .006); add(side + 'UpperArm', side + 'Shoulder', o * .091, -.018, .002); add(side + 'LowerArm', side + 'UpperArm', o * .235, 0, 0); add(side + 'Hand', side + 'LowerArm', o * .205, 0, 0);
    for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) { add(side + f + 'A', side + 'Hand', o * .088, 0, 0); add(side + f + 'B', side + f + 'A', o * .04, 0, 0); }
    add(side + 'UpperLeg', 'hips', o * .071, -.015, 0); add(side + 'LowerLeg', side + 'UpperLeg', 0, -.414, 0); add(side + 'Foot', side + 'LowerLeg', 0, -.392, 0); add(side + 'Toes', side + 'Foot', 0, -.058, -.076);
  }
  return bones;
}
const GRIPS = {drink: [.074, -.034, -.062], sticks: [.078, -.1325, -.012], hand: [.080, -.040, -.060]};
let most = 0;
for (const size of [.72, .95, 1, 1.09]) for (const sit of [false, true]) for (const look of [-.5, 0, .5]) for (const [act, hold] of [['drink'], ['eat', 'sticks'], ['eat', 'hand']]) {
  const bones = figure(size), pose = createMoves(T)(bones), p = {seed: .3, act, hold, sit, look, drop: .4}, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(); let best = 1;
  for (let k = 0; k < 360; k++) { pose(p, 1 / 60); bones.hips.updateMatrixWorld(true); if (k < 60) continue; a.set(...GRIPS[act === 'drink' ? 'drink' : hold]).applyMatrix4(bones.rightHand.matrixWorld); b.setFromMatrixPosition(bones.mouthL.matrixWorld).add(c.setFromMatrixPosition(bones.mouthR.matrixWorld)).multiplyScalar(.5); best = Math.min(best, a.distanceTo(b)); }
  most = Math.max(most, best); assert(best < .025, `${act} ${hold ?? ''} at size ${size}${sit ? ', sitting' : ''}: ${Math.round(best * 1000)} mm from the lips`);
}
console.log(`Cans, chopsticks and bread reach the lips: ${Math.round(most * 1000)} mm away at most.`);
