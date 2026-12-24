// Walks the rebuilt station: free passage, both gate lines, every way up to the
// platforms, the link deck, and a check that the paid side has no other way in.
import assert from 'node:assert/strict';
import {getOpenWorld, isClear3D, supportY} from '../web/interiors.js';
import {Walker} from './walker.mjs';

// South square, free passage, north exit, back in, through the north gates.
const v = new Walker(108, 0, -600);
v.x = 0; v.go([0, -625], [0, -651], [60, -651], [60, -649], [108, -649], [104, -790], [104, -808]).at(0);
v.go([104, -796], [92, -791], [0, -791], [0, -783], [0, -724]).at(.08);
assert.equal(v.zone, 'station_concourse');
v.go([0, -672]).go([0, -684]);

// Up by escalator on each side, down again on the neighbouring lane.
for (const m of [-1, 1]) {
  v.go([m * 38, -686.5], [m * 46.35, -686.5], [m * 46.35, -700]); v.wait(29); v.at(9); assert.equal(v.zone, 'station_mezzanine');
  v.go([m * 46.35, -721], [m * 48.2, -721], [m * 48.2, -716.7]); v.wait(29); v.at(.08);
  v.go([m * 48.2, -697.5], [m * 48.2, -686.5], [m * 38, -686.5]);
}
v.go([46.35, -686.5], [46.35, -700]).wait(29).at(9);
// Platforms by escalator, through a waiting room, down on the other lane.
for (const z of [-744, -780]) {
  v.go([v.x, -724], [3, -724], [3, z + .92], [7.4, z + .92]); v.wait(25); v.at(16.5, .02); assert.equal(v.zone, 'station_platform');
  v.go([23.6, z + .92], [24, z + 3], [31, z + 3], [31, z], [51.5, z], [52.5, z + 3.4], [60, z + 3], [62, z]); v.ride(z === -744 ? 'platform_a' : 'platform_b', 0).toFixed(1); v.at(.08);
  v.ride(z === -744 ? 'platform_a' : 'platform_b', 1); v.at(9);
  v.go([60, z], [60, z === -744 ? -724 : -768.5], [46, z === -744 ? -724 : -768.5], [46, -724]);
}
// Across the link deck into the third floor of the station building.
v.go([60, -724], [89, -724], [89, -706.6], [114, -706.6], [114, -698.8], [122, -698.8]).at(9); assert.equal(v.zone, 'mall_3f');
v.go([114, -698.8], [114, -706.6], [89, -706.6]).at(9);

// Flood the ground floor from the free side with every gate lane shut: the paid
// side must stay dry. Then again with the lanes open: it must fill.
const flood = shut => {
  const step = .5, seen = new Set(), queue = [[0, -650]], key = (x, z) => x + ',' + z; seen.add(key(0, -650));
  while (queue.length) {
    const [x, z] = queue.pop();
    for (const [a, b] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const X = x + a, Z = z + b, k = key(X, Z);
      if (Math.abs(X) > 117 || Z > -619 || Z < -803 || seen.has(k)) continue;
      if (shut && ((Math.abs(Z + 676) < .3 && Math.abs(X) < 14) || (Math.abs(Z + 786) < .3 && Math.abs(X) < 6))) continue;
      if (!isClear3D(X, .1, Z, .3) || Math.abs(supportY(X, Z, .08) - .08) > .05) continue;
      seen.add(k); queue.push([X, Z]);
    }
  }
  return seen;
};
const dry = flood(true), wet = flood(false);
assert.ok(dry.has('108,-790') && dry.has('0,-795'), 'the free side is not one space');
assert.ok(!dry.has('0,-700') && !dry.has('60,-725'), 'there is a way round the gates');
assert.ok(wet.has('0,-700') && wet.has('60,-725') && wet.has('-60,-770'));
const shops = getOpenWorld().debugNotes.filter(n => /^station\.(shop|street|north|east)\./.test(n.id));
for (const s of shops) {
  const area = [...wet].filter(k => { const [x, z] = k.split(',').map(Number); return Math.abs(x - s.x) < s.w / 2 && Math.abs(z - s.z) < s.d / 2; }).length * .25;
  const index = Number(s.id.split('.')[2]);
  assert.ok(area > 9 || s.id.startsWith('station.shop.') && index >= 4, `${s.id} ${s.title} has ${area} m2 of reachable floor`);
}
console.log(`station: ${shops.length} units on 1F, 8 escalators, 2 platform lifts, link deck, sealed paid side`);
