// Nobody is held by a wall that is not there: the river can be crossed, warps have room,
// and whoever ends up too close to something walks away from it.
import assert from 'node:assert/strict';
import {OPEN_INTERIOR_SPOTS, getOpenWorld, isClear3D, stepOpenWorldPlayer, supportY} from '../web/interiors.js';
import {CELL, PLACES} from '../web/map.js';
import {CANAL} from '../web/ground.js';
import {LIFE_SPOTS, stopSpots} from '../web/warps.js';
import {BUS_LINES, createBuses} from '../web/bus-line.js';
import {createTramLoop} from '../web/tram-loop.js';
import {DT, Walker} from './walker.mjs';

// Every bridge over the Sosei river, on both pavements and down the middle, both ways.
for (let j = -8; j <= 5; j++) for (const lane of [-6, 0, 6]) {
  const z = j * CELL + lane, west = CANAL.x - 21, east = CANAL.x + 21;
  new Walker(west, 0, z).go([east, z]).at(0); new Walker(east, 0, z).go([west, z]).at(0);
}
// Off the bridges the parapet still holds, above and below.
for (let j = -6; j <= 4; j++) for (const s of [-1, 1]) for (const q of [-30, -4, 20, 38]) {
  const z = (j + .5) * CELL + q;
  assert.ok(!isClear3D(CANAL.x + s * CANAL.half, 0, z, .3), `no railing at the river, ${s} ${z}`);
  assert.ok(!isClear3D(CANAL.x + s * 12.6, CANAL.walk, z, .3) && !isClear3D(CANAL.x + s * 12.6, CANAL.walk + 1.3, z, .3), `one can jump into the river at ${s} ${z}`);
}
// The riverside walk goes on under the bridges.
for (const s of [-1, 1]) new Walker(CANAL.x + s * 14.4, CANAL.walk, 30).go([CANAL.x + s * 14.4, 90]).at(CANAL.walk);

// Every warp of the city map sets one down on its floor with room to walk off.
for (const p of [...PLACES, ...OPEN_INTERIOR_SPOTS, ...LIFE_SPOTS, ...stopSpots()]) {
  const y = p.y ?? 0, name = p.name ?? p.id;
  assert.ok(isClear3D(p.x, y, p.z), `${name}: arrives inside something`);
  assert.ok(Math.abs(supportY(p.x, p.z, y + .1) - y) < .35, `${name}: arrives in the air`);
  let far = 0; for (let k = 0; k < 8; k++) { const w = new Walker(p.x, y, p.z); for (let n = 0; n < 60; n++) w.tick(Math.sin(k * Math.PI / 4) * 3.2 * DT, Math.cos(k * Math.PI / 4) * 3.2 * DT); far = Math.max(far, Math.hypot(w.x - p.x, w.z - p.z)); }
  assert.ok(far > 2, `${name}: cannot walk away, only ${far.toFixed(2)} m`);
}

// Pushed against a railing, one gets out by walking, whichever way one tries.
for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
  const w = new Walker(CANAL.x - CANAL.half - .3, 0, 60); assert.ok(!isClear3D(w.x, w.y, w.z));
  for (let n = 0; n < 60; n++) w.tick(dx * 3 * DT, dz * 3 * DT);
  assert.ok(isClear3D(w.x, w.y, w.z) && w.x < CANAL.x - CANAL.half, 'still held by the railing at ' + w.x);
}

// Nobody walks into the stone under the low end of a flight of stairs.
let flights = 0;
for (const r of getOpenWorld().ramps) {
  const lo = Math.min(r.yStart, r.yEnd), rise = Math.abs(r.yEnd - r.yStart), z = r.axis === 'z'; if (rise < 1.6) continue; flights++;
  for (const h of [1.1, 1.4]) { const k = h / rise, t = r.yStart < r.yEnd ? k : 1 - k, x = z ? (r.minX + r.maxX) / 2 : r.minX + (r.maxX - r.minX) * t, w = z ? r.minZ + (r.maxZ - r.minZ) * t : (r.minZ + r.maxZ) / 2; assert.ok(!isClear3D(x, lo, w, .3), `room under the stairs at ${x.toFixed(1)}, ${lo}, ${w.toFixed(1)}`); }
}

// A bus holds nobody who is not touching it, asked with or without a body size.
const mesh = () => ({position: {set() {}}, rotation: {y: 0}}), loop = createTramLoop([mesh(), mesh()]), {buses} = createBuses({trams: loop.cars});
assert.equal(buses.length, BUS_LINES.reduce((n, l) => n + l.buses, 0));
for (const b of buses) {
  const at = (u, v) => [b.x + u * b.tx - v * b.tz, b.z + u * b.tz + v * b.tx], hits = (u, v, ...r) => loop.contact(b, ...at(u, v), ...r);
  for (const r of [[], [.43]]) {
    for (const [u, v] of [[6, 0], [7.8, 0], [-6, 0], [0, 2], [0, -2], [3, 4]]) assert.equal(hits(u, v, ...r), false, `held ${u}, ${v} from bus ${b.line.id}`);
    for (const [u, v] of [[0, 0], [5.5, 0], [-5.5, 1], [2, 1.5]]) assert.equal(hits(u, v, ...r), true, 'one can walk into a bus');
  }
  // Standing right before the bumper one may still turn and leave.
  const [x, z] = at(5.36 + .44, 0), w = {x, y: 0, z, vy: 0, liftTargetY: null, ridingTrain: null}, blocked = (x, y, z, r) => buses.some(o => loop.contact(o, x, z, r));
  for (let n = 0; n < 60; n++) stepOpenWorldPlayer(w, b.tx * 3 * DT, b.tz * 3 * DT, DT, false, blocked);
  assert.ok(Math.hypot(w.x - x, w.z - z) > 1.5, `held before bus ${b.line.id}`);
}
console.log('Obstacles: bridges, warps, railings and buses let everybody go; ' + flights + ' flights closed below');
