// Walks into the rebuilt heritage halls of Neo Sapporo and checks their walls:
// the beer hall, the symphony hall up to its platform, and the palm house.
import assert from 'node:assert/strict';
import {isClear3D, supportY, getOpenWorld} from '../web/interiors.js';
import {Walker} from './walker.mjs';

// Quantum beer hall: west door, centre aisle, round a kettle plinth, back out.
const v = new Walker(612, 0, -420);
v.go([622, -420], [634, -420]).at(.08); assert.equal(v.zone, 'brewery_hall');
v.go([658.85, -420], [658.85, -407], [668, -407]).at(.08); v.go([658.85, -407], [658.85, -420], [634, -420], [612, -420]).at(0);

// Cyber symphony hall: north door, centre aisle, steps to the platform and back.
const h = new Walker(-300, 0, 630);
h.go([-300, 640], [-300, 664]).at(.08); assert.equal(h.zone, 'taisho_hall');
h.go([-300, 670.6]).at(1.3); h.go([-296, 671.5]).at(1.3); h.go([-300, 670.6], [-300, 664], [-300, 641], [-300, 630]).at(0);

// Bio conservatory: straight through both doors.
const p = new Walker(-934, 0, -300);
p.go([-926, -300], [-900, -300]).at(.08); p.go([-900, -304], [-900, -300], [-866, -300]).at(0);

// Walls hold: a flood of the ground outside may enter only through real doors.
const sealed = (name, x0, x1, z0, z1, inside, doors) => {
  const step = .5, seen = new Set(), queue = [[x0, z0]], key = (x, z) => x + ',' + z; seen.add(key(x0, z0));
  while (queue.length) {
    const [x, z] = queue.pop();
    for (const [a, b] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const X = x + a, Z = z + b, k = key(X, Z);
      if (X < x0 || X > x1 || Z < z0 || Z > z1 || seen.has(k) || doors.some(d => X >= d[0] && X <= d[1] && Z >= d[2] && Z <= d[3])) continue;
      if (!isClear3D(X, supportY(X, Z, .5) + .05, Z, .3)) continue;
      seen.add(k); queue.push([X, Z]);
    }
  }
  for (const [x, z] of inside) assert(!seen.has(key(x, z)), `${name}: reached ${x},${z} through a wall`);
  assert(seen.size > 500, name + ': the ground outside is blocked');
};
sealed('museum', -684, -628, -1062, -978, [[-660, -1020], [-672, -1048]], []);
sealed('archive', -1290, -1236, 20, 100, [[-1264, 60], [-1264, 80]], []);
sealed('beer hall', 616, 684, -458, -382, [[640, -420]], [[624, 628, -424, -416]]);
sealed('stores', 736, 812, -462, -378, [[774, -420]], []);
sealed('symphony hall', -338, -262, 626, 690, [[-300, 650]], [[-305, -295, 636, 640]]);
sealed('palm house', -934, -866, -318, -282, [[-900, -302]], [[-927, -925, -302, -298], [-875, -873, -302, -298]]);

const ids = getOpenWorld().debugNotes.map(n => n.id);
for (const id of ['landmark.brewery_hall', 'landmark.taisho_civic_hall']) assert(ids.includes(id), id);
console.log('heritage: 3 halls walked, 6 buildings sealed');
