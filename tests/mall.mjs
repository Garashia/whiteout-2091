import assert from 'node:assert/strict';
import {getOpenWorld, isClear3D, supportY} from '../web/interiors.js';
import {carOf, liftClear} from '../web/lifts.js';
import {FLOORS} from '../web/mall.js';
import {Walker} from './walker.mjs';

// From the square through both rows of doors, then up every escalator.
const v = new Walker(180, 0, -606);
v.go([180, -622]).at(FLOORS[0]); assert.equal(v.zone, 'mall_1f');
const lanes = [[171, 1], [169, -1], [171, 1]];
v.go([171, -632]);
for (let f = 0; f < 3; f++) {
  const [x, north] = lanes[f];
  v.go([x, north > 0 ? -635.7 : -644.4]);
  v.wait(16);
  assert.ok(Math.abs(v.y - FLOORS[f + 1]) < .05, `escalator ${f + 1}F ended at ${v.y.toFixed(2)}, z ${v.z.toFixed(1)}`);
  if (f < 2) v.go([x, v.z + (north > 0 ? -1.4 : 1.4)], [f ? 171 : 169, v.z + (north > 0 ? -1.4 : 1.4)]);
}
assert.equal(v.zone, 'mall_4f');
// Back down on the east side.
v.go([170, -654], [190, -654], [189, -648]);
for (let f = 3; f > 0; f--) {
  const X = f === 2 ? 191 : 189, up = f % 2 === 1;
  v.go([X, up ? -644.4 : -635.7]);
  v.wait(16); v.at(FLOORS[f - 1]);
  if (f > 1) v.go([X, v.z + (up ? 1.4 : -1.4)], [f === 3 ? 191 : 189, v.z + (up ? 1.4 : -1.4)]);
}
assert.equal(v.zone, 'mall_1f');

// The ordinary car serves every floor; the express one goes straight to 38F.
v.go([189, -630.5], [199, -630.5], [199, -657], [180, -657], [180, -659]);
for (const f of [3, 1, 2, 0]) { v.ride('mall_a', f); assert.equal(v.zone, `mall_${f + 1}f`); }
v.go([176.6, -659]);
const seconds = v.ride('jr_lift', 1); v.at(152); assert.equal(v.zone, 'jr_skylobby_38f');
assert.ok(seconds > 14 && seconds < 26, `the express ride took ${seconds.toFixed(1)} s`);
v.go([176.6, -650], [156.5, -650]);
v.go([176.6, -650], [176.6, -659]); v.ride('jr_lift', 0); v.at(FLOORS[0]);

// Nobody falls into the shaft: the landing doors stay shut without a car.
const car = carOf('jr_lift');
v.wait(12); assert.equal(car.door, 0); assert.equal(liftClear(176.6, .08, -660.9, .3), false);

// Every shop can be entered, and every floor can be walked all round.
const {debugNotes} = getOpenWorld(), shops = debugNotes.filter(n => /^mall\.\df\.\d+$/.test(n.id));
assert.ok(shops.length >= 60, `only ${shops.length} shops`);
for (let f = 0; f < 4; f++) {
  const y = FLOORS[f] + .02, start = [180, -656], step = .5, seen = new Set(), queue = [start], key = (x, z) => x.toFixed(1) + ',' + z.toFixed(1);
  seen.add(key(...start));
  while (queue.length) {
    const [x, z] = queue.pop();
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const nx = x + dx, nz = z + dz, k = key(nx, nz);
      if (nx < 119 || nx > 222 || nz < -702 || nz > -618 || seen.has(k) || !isClear3D(nx, y, nz, .45) || Math.abs(supportY(nx, nz, y) - FLOORS[f]) > .05) continue;
      seen.add(k); queue.push([nx, nz]);
    }
  }
  for (const s of shops.filter(s => s.id.startsWith(`mall.${f + 1}f.`))) {
    let area = 0;
    for (const k of seen) { const [x, z] = k.split(',').map(Number); if (Math.abs(x - s.x) < s.w / 2 && Math.abs(z - s.z) < s.d / 2) area += step * step; }
    // Counters that sell to the corridor have no room for customers behind them.
    assert.ok(area > 14 || /対面/.test(s.intent), `${s.title} on ${f + 1}F has only ${area} m2 of reachable floor`);
  }
}
console.log(`mall: ${shops.length} shops, 6 escalators, 3 lifts, 38F in ${seconds.toFixed(1)} s`);
