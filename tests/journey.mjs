// Twelve excursions: every town has a station, a way home, a sight and ground to walk on.
import assert from 'node:assert/strict';
import {LINES} from '../web/lines.js';
import {OWN, region} from '../web/regions/index.js';
import {rideRegion, ROUTE, SCENES} from '../web/regions/ride.js';

const towns = {}; for (const id of OWN) towns[id] = await region(id);
assert.deepEqual(Object.keys(towns).sort(), LINES.map(l => l.id).sort(), 'one town for every line');
for (const l of LINES) {
  const r = towns[l.id], {arrive: a, station: s, bounds: [x0, x1, z0, z1]} = r;
  assert.equal(r.id, l.id); assert.equal(r.name, l.town);
  const dry = (x, z, what) => { const y = r.height(x, z); assert.ok(Number.isFinite(y) && (r.sea === null || y > r.sea + .3), `${l.id}: ${what} lies under water`); assert.ok(x > x0 && x < x1 && z > z0 && z < z1, `${l.id}: ${what} is out of bounds`); };
  dry(a.x, a.z, 'arrival'); dry(...s.gate, 'gate');
  for (let k = 0; k <= 20; k++) { const x = a.x + (s.gate[0] - a.x) * k / 20, z = a.z + (s.gate[1] - a.z) * k / 20; assert.ok(Math.abs(r.height(x, z) - r.height(a.x, a.z)) < 1, `${l.id}: a step on the way home`); }
  assert.ok(r.acts?.length && r.acts.every(q => q.label && q.run), `${l.id}: nothing to see`);
  assert.ok(r.hello && r.way);
  for (const t of r.trees(r.height)) assert.ok(Number.isFinite(t.x) && Number.isFinite(t.z));
  // The landscape beside the line repeats, so that it can slide past without a seam.
  assert.ok(ROUTE[l.id].way.length === 8 && ROUTE[l.id].way.at(-1) === 'home' && ROUTE[l.id].way.every(q => SCENES[[q].flat()[0]]), `${l.id} passes through known scenes`);
  const ride = rideRegion(l); for (let k = 0; k < 60; k++) { const x = k * 7.7 - 230, z = (k * 37 % 400) - 200; assert.ok(Math.abs(ride.height(x, z) - ride.height(x + 480, z)) < 1e-6, `${l.id}: a seam at ${x}, ${z}`); }
}
console.log(`${LINES.length} excursions have a town, a way home and something to see.`);
