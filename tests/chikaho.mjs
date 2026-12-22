// Run the game's collision solver at 60 Hz, without a browser or a renderer.
import assert from 'node:assert/strict';
import {CHIKAHO_HOLES, CHIKAHO_HOLE_RECTS, getOpenWorld, isClearHorizontal,
  queryLocationZone, stepOpenWorldPlayer} from '../web/interiors.js';

const world = getOpenWorld();
const close = (actual, expected, id) =>
  assert(Math.abs(actual - expected) < 1e-6, id + ': ' + actual + ' != ' + expected);
assert.equal(CHIKAHO_HOLES.length, 6);
assert.equal(new Set(CHIKAHO_HOLES.map(h => h.id)).size, 6);

for (const [i, h] of CHIKAHO_HOLES.entries()) {
  assert.deepEqual(CHIKAHO_HOLE_RECTS[i], [h.minX, h.minZ, h.maxX, h.maxZ]);
  assert(['north','south'].includes(h.dir));
  assert(h.minX >= 9 || h.maxX <= -9, h.id + ': opening overlaps roadway');
  close(h.maxX - h.minX, 5, h.id);
  close(h.maxZ - h.minZ, 24, h.id);
  assert(world.trims.some(t => t.portal === h.id), h.id + ': missing fallback shell');
  assert(world.debugNotes.some(n => n.id === 'chikaho.portal.' + h.id), h.id + ': missing debug pin');

  const sign = h.dir === 'north' ? -1 : 1;
  const top = sign < 0 ? h.maxZ : h.minZ;
  const x = (h.minX + h.maxX) / 2;
  const p = {x, y:0, z:top - sign * 2, vy:0, ridingTrain:null, liftTargetY:null};
  const dt = 1 / 60;
  // Start on the pavement, walk the full ramp and continue under the back
  // wall. Reverse from the same position without resetting the player's Y.
  for (const direction of [1, -1]) {
    const start = p.z;
    for (let walked = 0; walked < 28;) {
      const distance = Math.min(6.4 * dt, 28 - walked);
      stepOpenWorldPlayer(p, 0, direction * sign * distance, dt);
      walked += distance;
      close(p.z, start + direction * sign * walked, h.id);
      close(p.x, x, h.id);
      const depth = Math.max(0, Math.min(24, (p.z - top) * sign)) / 4;
      close(p.y, -depth, h.id);
      close(p.vy, 0, h.id);
    }
    const underground = queryLocationZone(p.x, p.y, p.z)?.id === 'chikaho';
    assert.equal(underground, direction === 1, h.id + ': incorrect floor');
  }
  // Replacing only the rendered shell must leave both retaining walls solid.
  const middle = (h.minZ + h.maxZ) / 2;
  for (const edge of [h.minX, h.maxX]) {
    assert(!isClearHorizontal(edge, -3, middle), h.id + ': missing side wall');
  }
}
console.log('Chikaho: all six sidewalk entrances passed descent, return and side-wall checks.');
