// Walks into the rebuilt heritage halls of Neo Sapporo and checks their walls:
// the beer hall, the symphony hall up to its platform, the palm house and the
// former government office on both floors.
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

// Former government office: east portal, stair to the landing and both ways up,
// a round of each floor, and out through the west portal.
const o = new Walker(-514, 0, -300);
o.go([-521, -300], [-531, -300]).at(.08); assert.equal(o.zone, 'akarenga_hall');
for (const s of [-1, 1]) {
  // Round one wing below: stair hall, first room, end room and its bay.
  o.go([-528.5, -300], [-531.15, -300 + s * 4.4], [-531.15, -300 + s * 9.1], [-540, -300 + s * 9.1]).at(.08);
  o.go([-537.6, -300 + s * 11.9], [-540, -300 + s * 15], [-540, -300 + s * 17], [-547.4, -300 + s * 17], [-547.4, -300 + s * 19.2], [-547.4, -300 + s * 17]).at(.08);
  o.go([-540, -300 + s * 15], [-537.6, -300 + s * 11.9], [-540, -300 + s * 9.1], [-531.15, -300 + s * 9.1], [-531.15, -300 + s * 4.4], [-528.5, -300]).at(.08);
  // Up the middle, turn on the landing, up the side and through the wing above.
  o.go([-534, -300], [-543, -300]).at(3.23); o.go([-543, -300 + s * 3.78], [-533.5, -300 + s * 3.78]).at(6.38);
  o.go([-531.15, -300 + s * 4.6], [-531.15, -300 + s * 7.4], [-537.6, -300 + s * 11.9], [-540, -300 + s * 15], [-540, -300 + s * 17]).at(6.38);
  o.go([-540, -300 + s * 15], [-537.6, -300 + s * 11.9], [-531.15, -300 + s * 7.4], [-531.15, -300 + s * 3.78], [-534, -300 + s * 3.78], [-543, -300 + s * 3.78]).at(3.23);
  o.go([-543, -300], [-534, -300], [-528.5, -300]).at(.08);
}
o.go([-531.5, -296.5], [-551, -296.5], [-554, -300], [-566, -300]).at(0);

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

sealed('government office', -574, -506, -334, -266, [[-540, -282], [-540, -318], [-531, -300]], [[-523, -521, -302.5, -297.5], [-559, -557, -302.5, -297.5]]);

const ids = getOpenWorld().debugNotes.map(n => n.id);
for (const id of ['landmark.brewery_hall', 'landmark.taisho_civic_hall', 'landmark.akarenga_hall', 'akarenga.stair']) assert(ids.includes(id), id);
console.log('heritage: 4 halls walked, 7 buildings sealed');
